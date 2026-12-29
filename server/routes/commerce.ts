import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import type { AppPaths } from '../db/database.js';
import { generateLicenseKey, generateRandomToken } from '../security/crypto.js';
import {
  getClientIp,
  hasPermission,
  recordAudit,
  recordSecurityEvent,
  requireAuth,
  verifyCsrf,
} from '../middleware/security.js';

const ALLOWED_PROOF_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_REF_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

function makeSafeUpload(destDir: string, allowedMimes: Set<string>, maxBytes = 5 * 1024 * 1024) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, destDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
        cb(null, `${Date.now()}-${generateRandomToken(8)}${ext}`);
      },
    }),
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        cb(new Error('Unsupported file type uploaded.'));
        return;
      }
      cb(null, true);
    },
  });
}

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        variantId: z.coerce.number().int().positive().nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1)
    .max(25),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(30).optional().default(''),
  shippingAddress: z.string().trim().max(400).optional().default(''),
  deliveryMethod: z.enum(['digital_instant', 'standard_delivery', 'express_delivery']).optional().default('digital_instant'),
  couponCode: z.string().trim().max(40).optional().default(''),
  paymentMethod: z.enum(['manual_upi', 'invoice_advance', 'cod', 'gateway']),
  utrNumber: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

export function createCommerceRouter(db: DatabaseSync, paths: AppPaths): Router {
  const router = Router();
  const proofUpload = makeSafeUpload(paths.paymentProofsDir, ALLOWED_PROOF_MIMES, 5 * 1024 * 1024);
  const customRefUpload = makeSafeUpload(paths.customRefsDir, ALLOWED_REF_MIMES, 5 * 1024 * 1024);

  const handleCheckout = (req: import('express').Request, res: import('express').Response) => {
      const cleanupProof = () => {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      };

      let rawBody = req.body;
      if (typeof req.body?.items === 'string') {
        try {
          rawBody = { ...req.body, items: JSON.parse(req.body.items) };
        } catch {
          cleanupProof();
          res.status(400).json({ error: 'Malformed items payload.' });
          return;
        }
      }

      const parsed = checkoutSchema.safeParse(rawBody);
      if (!parsed.success) {
        cleanupProof();
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout payload.' });
        return;
      }

      const d = parsed.data;
      const paymentSettingRow = db.prepare(`SELECT value_json FROM settings WHERE key = 'payment'`).get() as
        | { value_json: string }
        | undefined;
      const paymentSettings = paymentSettingRow ? JSON.parse(paymentSettingRow.value_json) : {};

      if (d.paymentMethod === 'gateway') {
        cleanupProof();
        res.status(400).json({
          error: 'Online payment gateway is not configured. Use Manual UPI or Invoice Request.',
        });
        return;
      }
      if (d.paymentMethod === 'manual_upi') {
        if (!paymentSettings.manualUpiEnabled || !String(paymentSettings.upiId || '').trim()) {
          cleanupProof();
          res.status(400).json({ error: 'Manual UPI is not configured by the store owner yet.' });
          return;
        }
        const cleanUtr = d.utrNumber.replace(/\s+/g, '').toUpperCase();
        if (!/^[A-Z0-9]{6,32}$/.test(cleanUtr)) {
          cleanupProof();
          res.status(400).json({
            error: 'Valid UTR / Transaction Reference (6–32 alphanumeric characters) is required for Manual UPI.',
          });
          return;
        }
        const dupUtr = db
          .prepare(`SELECT id FROM orders WHERE utr_number = ?`)
          .get(cleanUtr);
        if (dupUtr) {
          cleanupProof();
          recordSecurityEvent(db, {
            eventType: 'duplicate_utr_submission',
            severity: 'warning',
            ipAddress: getClientIp(req),
            userEmail: req.auth!.user.email,
            details: `Attempted reuse of UTR ${cleanUtr}`,
          });
          res.status(409).json({
            error: 'This UTR / Transaction Reference has already been submitted on another order.',
          });
          return;
        }
        d.utrNumber = cleanUtr;
      } else if (d.paymentMethod === 'invoice_advance' && !paymentSettings.invoiceAdvanceEnabled) {
        cleanupProof();
        res.status(400).json({ error: 'Invoice / Advance mode is disabled.' });
        return;
      } else if (d.paymentMethod === 'cod' && !paymentSettings.codEnabled) {
        cleanupProof();
        res.status(400).json({ error: 'Cash on Delivery (COD) is not enabled by the store owner.' });
        return;
      }

      // Verify and price every product strictly server-side
      const lineItems: Array<{
        productId: number;
        title: string;
        variantName: string;
        unitPrice: number;
        quantity: number;
        taxPercent: number;
        lineTotal: number;
        licensePrefix: string;
        downloadLimit: number;
        accessExpiryDays: number;
      }> = [];

      let subtotal = 0;
      let totalTax = 0;

      for (const reqItem of d.items) {
        const prod = db
          .prepare(
            `SELECT p.*, c.is_visible as category_visible
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             WHERE p.id = ?`
          )
          .get(reqItem.productId) as
          | {
              id: number;
              name: string;
              price_inr: number;
              sale_price_inr: number | null;
              tax_percent: number;
              status: string;
              is_active: number;
              is_hidden: number;
              publish_at: string | null;
              min_qty: number;
              max_qty: number;
              stock_qty: number;
              license_prefix: string;
              download_limit: number;
              access_expiry_days: number;
              category_visible: number | null;
            }
          | undefined;

        if (!prod) {
          cleanupProof();
          res.status(404).json({ error: `Product #${reqItem.productId} does not exist.` });
          return;
        }
        if (
          prod.status !== 'published' ||
          !prod.is_active ||
          prod.is_hidden ||
          (prod.category_visible !== null && !prod.category_visible) ||
          (prod.publish_at && new Date(prod.publish_at).getTime() > Date.now())
        ) {
          cleanupProof();
          res.status(400).json({
            error: `'${prod.name}' is currently not available for purchase (${prod.status}).`,
          });
          return;
        }
        if (reqItem.quantity < prod.min_qty || reqItem.quantity > prod.max_qty) {
          cleanupProof();
          res.status(400).json({
            error: `'${prod.name}' requires quantity between ${prod.min_qty} and ${prod.max_qty}.`,
          });
          return;
        }
        if (prod.stock_qty < reqItem.quantity) {
          cleanupProof();
          res.status(400).json({ error: `'${prod.name}' does not have enough stock.` });
          return;
        }

        let variantName = '';
        let variantDelta = 0;
        if (reqItem.variantId) {
          const variant = db
            .prepare(`SELECT id, name, price_delta_inr, stock_qty FROM product_variants WHERE id = ? AND product_id = ?`)
            .get(reqItem.variantId, prod.id) as
            | { id: number; name: string; price_delta_inr: number; stock_qty: number }
            | undefined;
          if (!variant) {
            cleanupProof();
            res.status(400).json({ error: `Invalid edition/variant selected for '${prod.name}'.` });
            return;
          }
          if (variant.stock_qty < reqItem.quantity) {
            cleanupProof();
            res.status(400).json({ error: `'${prod.name} (${variant.name})' does not have enough stock.` });
            return;
          }
          variantName = variant.name;
          variantDelta = variant.price_delta_inr;
        }

        const baseUnit = prod.sale_price_inr !== null && prod.sale_price_inr >= 0 ? prod.sale_price_inr : prod.price_inr;
        const unitPrice = Math.max(0, baseUnit + variantDelta);
        const lineSubtotal = Number((unitPrice * reqItem.quantity).toFixed(2));
        subtotal += lineSubtotal;

        lineItems.push({
          productId: prod.id,
          title: variantName ? `${prod.name} — ${variantName}` : prod.name,
          variantName,
          unitPrice,
          quantity: reqItem.quantity,
          taxPercent: prod.tax_percent,
          lineTotal: lineSubtotal,
          licensePrefix: prod.license_prefix,
          downloadLimit: prod.download_limit,
          accessExpiryDays: prod.access_expiry_days,
        });
      }

      // Apply coupon if present
      let discountInr = 0;
      let appliedCoupon = '';
      if (d.couponCode) {
        const code = d.couponCode.toUpperCase();
        const coupon = db
          .prepare(`SELECT * FROM coupons WHERE code = ? AND is_active = 1`)
          .get(code) as
          | {
              id: number;
              code: string;
              discount_type: 'percent' | 'flat';
              discount_value: number;
              min_order_inr: number;
              max_uses: number;
              used_count: number;
              expires_at: string | null;
            }
          | undefined;
        if (
          !coupon ||
          (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) ||
          coupon.used_count >= coupon.max_uses ||
          subtotal < coupon.min_order_inr
        ) {
          cleanupProof();
          res.status(400).json({ error: `Coupon '${code}' is invalid or ineligible for this order.` });
          return;
        }
        discountInr =
          coupon.discount_type === 'percent'
            ? Number(((subtotal * coupon.discount_value) / 100).toFixed(2))
            : Math.min(subtotal, coupon.discount_value);
        appliedCoupon = coupon.code;
      }

      const taxableBase = Math.max(0, subtotal - discountInr);
      // Proportional tax calculation
      for (const li of lineItems) {
        const weight = subtotal > 0 ? li.lineTotal / subtotal : 0;
        const discountedLine = Math.max(0, li.lineTotal - discountInr * weight);
        totalTax += Number(((discountedLine * li.taxPercent) / 100).toFixed(2));
      }
      totalTax = Number(totalTax.toFixed(2));
      const totalInr = Number((taxableBase + totalTax).toFixed(2));

      const suffix = generateRandomToken(3).toUpperCase();
      const orderNumber = `DWA-${new Date().getFullYear()}-${suffix}`;
      const invoiceNumber = `INV-${new Date().getFullYear()}-${suffix}`;
      const paymentStatus = d.paymentMethod === 'manual_upi' ? 'pending_verification' : 'unpaid';
      const proofFileName = req.file ? req.file.filename : '';

      try {
        db.exec('BEGIN IMMEDIATE');

        const orderRes = db
          .prepare(
            `INSERT INTO orders (
              order_number, customer_id, customer_name, customer_email, customer_phone,
              subtotal_inr, discount_inr, tax_inr, total_inr, coupon_code,
              payment_method, payment_status, order_status, utr_number, payment_proof_path,
              invoice_number, notes, shipping_address, delivery_method
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            req.auth!.user.id,
            d.customerName,
            req.auth!.user.email,
            d.customerPhone || req.auth!.user.phone,
            subtotal,
            discountInr,
            totalTax,
            totalInr,
            appliedCoupon,
            d.paymentMethod,
            paymentStatus,
            d.utrNumber,
            proofFileName,
            invoiceNumber,
            d.notes,
            d.shippingAddress,
            d.deliveryMethod
          );

        const orderId = Number(orderRes.lastInsertRowid);
        const insertItem = db.prepare(
          `INSERT INTO order_items (
            order_id, item_type, item_id, title, variant_name, unit_price_inr, quantity,
            tax_percent, total_inr, license_key, download_count, download_limit, access_expires_at
          ) VALUES (?, 'product', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        );
        const decStock = db.prepare(
          `UPDATE products SET stock_qty = stock_qty - ?, updated_at = datetime('now') WHERE id = ? AND stock_qty >= ?`
        );

        for (const li of lineItems) {
          const decRes = decStock.run(li.quantity, li.productId, li.quantity);
          if (decRes.changes === 0) {
            throw new Error(`Insufficient stock for ${li.title}`);
          }
          const expiresAt = new Date(
            Date.now() + li.accessExpiryDays * 24 * 60 * 60 * 1000
          ).toISOString();
          insertItem.run(
            orderId,
            li.productId,
            li.title,
            li.variantName,
            li.unitPrice,
            li.quantity,
            li.taxPercent,
            li.lineTotal,
            generateLicenseKey(li.licensePrefix),
            li.downloadLimit,
            expiresAt
          );
        }

        if (appliedCoupon) {
          db.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE code = ?`).run(
            appliedCoupon
          );
        }

        db.exec('COMMIT');

        recordAudit(db, {
          actorId: req.auth!.user.id,
          actorEmail: req.auth!.user.email,
          actorRole: req.auth!.user.roleSlug,
          action: 'order_created',
          entityType: 'order',
          entityId: orderNumber,
          newValue: { totalInr, paymentMethod: d.paymentMethod, paymentStatus },
          ipAddress: getClientIp(req),
        });

        res.status(201).json({
          ok: true,
          order: {
            id: orderId,
            orderNumber,
            invoiceNumber,
            subtotalInr: subtotal,
            discountInr,
            taxInr: totalTax,
            totalInr,
            paymentMethod: d.paymentMethod,
            paymentStatus,
            orderStatus: 'received',
          },
        });
      } catch (err) {
        db.exec('ROLLBACK');
        cleanupProof();
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to place order.',
        });
      }
    };

  router.post(
    '/orders/checkout',
    requireAuth,
    verifyCsrf,
    proofUpload.single('paymentProof'),
    handleCheckout
  );
  router.post(
    '/orders',
    requireAuth,
    verifyCsrf,
    proofUpload.single('paymentProof'),
    handleCheckout
  );

  // Customer Order History (+ V3.2 GET /api/orders alias)
  const getCustomerOrders = (req: import('express').Request, res: import('express').Response) => {
      const orders = db
      .prepare(
        `SELECT id, order_number, invoice_number, subtotal_inr, discount_inr, tax_inr, total_inr,
                coupon_code, payment_method, payment_status, order_status, utr_number,
                shipping_address, delivery_method, shipping_stage, courier_name,
                tracking_number, tracking_url, estimated_delivery, created_at, updated_at
         FROM orders
         WHERE customer_id = ?
         ORDER BY created_at DESC`
      )
      .all(req.auth!.user.id) as Array<Record<string, unknown>>;

    const itemStmt = db.prepare(
      `SELECT oi.id, oi.item_id, oi.title, oi.variant_name, oi.unit_price_inr, oi.quantity, oi.total_inr,
              oi.license_key, oi.download_count, oi.download_limit, oi.access_expires_at,
              p.digital_file_name, p.version
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.item_id
       WHERE oi.order_id = ?`
    );

    const enriched = orders.map((ord) => {
      const rawItems = itemStmt.all(Number(ord.id)) as Array<Record<string, unknown>>;
      const isPaid = ord.payment_status === 'paid';
      return {
        ...ord,
        // Never expose active license keys until payment is verified/paid!
        items: rawItems.map((it) => ({
          ...it,
          license_key: isPaid ? it.license_key : 'PENDING-PAYMENT-VERIFICATION',
          downloadUnlocked: isPaid && Boolean(it.digital_file_name),
        })),
      };
    });

    res.json({ orders: enriched });
  };

  router.get('/customer/orders', requireAuth, getCustomerOrders);
  router.get('/orders', requireAuth, getCustomerOrders);

  // Customer Order Cancellation (only before verification/paid)
  router.post('/customer/orders/:orderNumber/cancel', requireAuth, verifyCsrf, (req, res) => {
    const orderNumber = String(req.params.orderNumber || '');
    const order = db
      .prepare(`SELECT * FROM orders WHERE order_number = ? AND customer_id = ?`)
      .get(orderNumber, req.auth!.user.id) as
      | { id: number; payment_status: string; order_status: string; coupon_code: string }
      | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.payment_status === 'paid' || order.order_status === 'delivered' || order.order_status === 'cancelled') {
      res.status(400).json({ error: 'This order cannot be cancelled in its current state.' });
      return;
    }

    const items = db
      .prepare(`SELECT item_id, quantity FROM order_items WHERE order_id = ?`)
      .all(order.id) as Array<{ item_id: number; quantity: number }>;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `UPDATE orders SET order_status = 'cancelled', payment_status = 'failed', updated_at = datetime('now') WHERE id = ?`
      ).run(order.id);
      const incStock = db.prepare(`UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?`);
      for (const it of items) {
        incStock.run(it.quantity, it.item_id);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'order_cancelled_by_customer',
      entityType: 'order',
      entityId: orderNumber,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  // Customer Wishlist
  const listWishlist = (req: import('express').Request, res: import('express').Response) => {
    const items = db
      .prepare(
        `SELECT w.product_id, w.created_at, p.name, p.slug, p.sku, p.price_inr, p.sale_price_inr,
                p.tax_percent, p.status, p.preview_color, p.image_url, p.min_qty, p.max_qty
         FROM wishlists w
         JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ? AND p.is_active = 1 AND p.is_hidden = 0
         ORDER BY w.created_at DESC`
      )
      .all(req.auth!.user.id);
    res.json({ wishlist: items });
  };
  router.get('/customer/wishlist', requireAuth, listWishlist);
  router.get('/wishlist', requireAuth, listWishlist);

  const addWishlist = (req: import('express').Request, res: import('express').Response) => {
    const productId = Number(req.body?.productId || req.params.productId);
    if (!productId) {
      res.status(400).json({ error: 'Valid productId required.' });
      return;
    }
    db.prepare(`INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)`).run(
      req.auth!.user.id,
      productId
    );
    res.status(201).json({ ok: true });
  };
  router.post('/customer/wishlist', requireAuth, verifyCsrf, addWishlist);
  router.post('/wishlist', requireAuth, verifyCsrf, addWishlist);

  const removeWishlist = (req: import('express').Request, res: import('express').Response) => {
    const productId = Number(req.params.productId);
    db.prepare(`DELETE FROM wishlists WHERE user_id = ? AND product_id = ?`).run(
      req.auth!.user.id,
      productId
    );
    res.json({ ok: true });
  };
  router.delete('/customer/wishlist/:productId', requireAuth, verifyCsrf, removeWishlist);
  router.delete('/wishlist/:productId', requireAuth, verifyCsrf, removeWishlist);

  // Verified Buyer Reviews
  router.post('/customer/reviews', requireAuth, verifyCsrf, (req, res) => {
    const schema = z.object({
      productId: z.coerce.number().int().positive(),
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().min(5).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review.' });
      return;
    }
    const verifiedOrder = db
      .prepare(
        `SELECT o.id FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE o.customer_id = ? AND o.payment_status = 'paid' AND oi.item_id = ?
         LIMIT 1`
      )
      .get(req.auth!.user.id, parsed.data.productId) as { id: number } | undefined;

    if (!verifiedOrder) {
      res.status(403).json({
        error: 'Only customers with a verified paid purchase of this product can leave a verified review.',
      });
      return;
    }

    const r = db
      .prepare(
        `INSERT INTO reviews (product_id, customer_id, order_id, customer_name, rating, comment, is_verified_purchase, is_approved)
         VALUES (?, ?, ?, ?, ?, ?, 1, 1)`
      )
      .run(
        parsed.data.productId,
        req.auth!.user.id,
        verifiedOrder.id,
        req.auth!.user.name,
        parsed.data.rating,
        parsed.data.comment
      );

    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  // Invoice Data (Strict IDOR guard)
  router.get('/customer/orders/:orderNumber/invoice', requireAuth, (req, res) => {
    const orderNumber = String(req.params.orderNumber || '');
    const order = db
      .prepare(`SELECT * FROM orders WHERE order_number = ?`)
      .get(orderNumber) as Record<string, unknown> | undefined;

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const isOwnerOrStaff =
      order.customer_id === req.auth!.user.id || hasPermission(req.auth!.user, 'orders:manage');
    if (!isOwnerOrStaff) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(Number(order.id));
    const brandRow = db.prepare(`SELECT value_json FROM settings WHERE key = 'brand'`).get() as
      | { value_json: string }
      | undefined;
    const brand = brandRow ? JSON.parse(brandRow.value_json) : {};

    res.json({ order, items, brand });
  });

  // Protected Digital Product Download
  router.get('/customer/downloads/:orderItemId', requireAuth, (req, res) => {
    const itemId = Number(req.params.orderItemId);
    const row = db
      .prepare(
        `SELECT oi.*, o.customer_id, o.payment_status, o.order_number,
                p.digital_file_path, p.digital_file_name
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN products p ON p.id = oi.item_id
         WHERE oi.id = ?`
      )
      .get(itemId) as
      | {
          id: number;
          order_id: number;
          customer_id: number;
          payment_status: string;
          order_number: string;
          download_count: number;
          download_limit: number;
          access_expires_at: string | null;
          digital_file_path: string;
          digital_file_name: string;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Download item not found.' });
      return;
    }

    const allowed =
      row.customer_id === req.auth!.user.id || hasPermission(req.auth!.user, 'orders:manage');
    if (!allowed) {
      recordSecurityEvent(db, {
        eventType: 'unauthorized_digital_download_attempt',
        severity: 'high',
        ipAddress: getClientIp(req),
        userEmail: req.auth!.user.email,
        details: `Attempted unauthorized download of order_item #${itemId}`,
      });
      res.status(403).json({ error: 'You do not own this licensed download.' });
      return;
    }

    if (row.payment_status !== 'paid') {
      res.status(403).json({
        error: 'Payment is not yet verified. Digital download unlocks once verified.',
      });
      return;
    }

    if (row.access_expires_at && new Date(row.access_expires_at).getTime() <= Date.now()) {
      res.status(403).json({ error: 'Download access period has expired.' });
      return;
    }

    if (row.download_count >= row.download_limit) {
      res.status(403).json({ error: 'Maximum download limit reached for this license.' });
      return;
    }

    const safeFileName = path.basename(row.digital_file_path || '');
    const fullPath = path.resolve(paths.digitalProductsDir, safeFileName);
    if (!safeFileName || !fullPath.startsWith(paths.digitalProductsDir) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Digital package file is not attached yet. Contact support.' });
      return;
    }

    db.prepare(`UPDATE order_items SET download_count = download_count + 1 WHERE id = ?`).run(row.id);

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'digital_product_downloaded',
      entityType: 'order_item',
      entityId: row.id,
      newValue: { orderNumber: row.order_number, downloadCount: row.download_count + 1 },
      ipAddress: getClientIp(req),
    });

    res.download(fullPath, row.digital_file_name || safeFileName);
  });

  // Customization Marketplace & Client Portal
  router.get('/customer/customizations', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT * FROM customization_requests WHERE customer_id = ? ORDER BY created_at DESC`
      )
      .all(req.auth!.user.id);
    res.json({ requests: rows });
  });

  router.post(
    '/customer/customizations',
    requireAuth,
    verifyCsrf,
    customRefUpload.single('referenceFile'),
    (req, res) => {
      const schema = z.object({
        projectName: z.string().trim().min(2).max(150),
        targetSection: z.string().trim().min(2).max(100),
        description: z.string().trim().min(10).max(3000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid customization request.' });
        return;
      }

      const requestNumber = `CST-${new Date().getFullYear()}-${generateRandomToken(3).toUpperCase()}`;
      const result = db
        .prepare(
          `INSERT INTO customization_requests (
            request_number, customer_id, customer_name, customer_email,
            project_name, target_section, description, reference_file_path, reference_file_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          requestNumber,
          req.auth!.user.id,
          req.auth!.user.name,
          req.auth!.user.email,
          parsed.data.projectName,
          parsed.data.targetSection,
          parsed.data.description,
          req.file ? req.file.filename : '',
          req.file ? req.file.originalname : ''
        );

      res.status(201).json({
        ok: true,
        id: Number(result.lastInsertRowid),
        requestNumber,
      });
    }
  );

  router.post('/customer/customizations/:id/decision', requireAuth, verifyCsrf, (req, res) => {
    const id = Number(req.params.id);
    const decision = String(req.body?.decision || '');
    if (!['approved', 'rejected', 'revision_requested'].includes(decision)) {
      res.status(400).json({ error: 'Invalid decision.' });
      return;
    }

    const row = db
      .prepare(`SELECT * FROM customization_requests WHERE id = ? AND customer_id = ?`)
      .get(id, req.auth!.user.id) as { id: number; status: string; revision_count: number } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Customization request not found.' });
      return;
    }

    const nextRev = decision === 'revision_requested' ? row.revision_count + 1 : row.revision_count;
    db.prepare(
      `UPDATE customization_requests
       SET status = ?, revision_count = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(decision, nextRev, id);

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: `customization_${decision}`,
      entityType: 'customization_request',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, status: decision });
  });

  // Customer Support Tickets
  router.get('/customer/tickets', requireAuth, (req, res) => {
    const tickets = db
      .prepare(`SELECT * FROM support_tickets WHERE customer_id = ? ORDER BY updated_at DESC`)
      .all(req.auth!.user.id) as Array<Record<string, unknown>>;

    const msgStmt = db.prepare(
      `SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`
    );
    const enriched = tickets.map((t) => ({
      ...t,
      messages: msgStmt.all(Number(t.id)),
    }));
    res.json({ tickets: enriched });
  });

  router.post('/customer/tickets', requireAuth, verifyCsrf, (req, res) => {
    const schema = z.object({
      subject: z.string().trim().min(4).max(160),
      category: z.enum(['technical', 'billing', 'license', 'general']).default('technical'),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
      message: z.string().trim().min(5).max(3000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid ticket details.' });
      return;
    }

    const ticketNumber = `TKT-${new Date().getFullYear()}-${generateRandomToken(3).toUpperCase()}`;
    const resTkt = db
      .prepare(
        `INSERT INTO support_tickets (ticket_number, customer_id, customer_email, subject, category, priority)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        ticketNumber,
        req.auth!.user.id,
        req.auth!.user.email,
        parsed.data.subject,
        parsed.data.category,
        parsed.data.priority
      );

    const ticketId = Number(resTkt.lastInsertRowid);
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, sender_name, message)
       VALUES (?, ?, 'customer', ?, ?)`
    ).run(ticketId, req.auth!.user.id, req.auth!.user.name, parsed.data.message);

    res.status(201).json({ ok: true, id: ticketId, ticketNumber });
  });

  router.post('/customer/tickets/:id/reply', requireAuth, verifyCsrf, (req, res) => {
    const id = Number(req.params.id);
    const message = String(req.body?.message || '').trim();
    if (!message || message.length > 3000) {
      res.status(400).json({ error: 'Reply message is required.' });
      return;
    }
    const ticket = db
      .prepare(`SELECT id FROM support_tickets WHERE id = ? AND customer_id = ?`)
      .get(id, req.auth!.user.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, sender_name, message)
       VALUES (?, ?, 'customer', ?, ?)`
    ).run(id, req.auth!.user.id, req.auth!.user.name, message);
    db.prepare(`UPDATE support_tickets SET status = 'open', updated_at = datetime('now') WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  // Customer Digital Service Projects & Milestones
  router.get('/customer/projects', requireAuth, (req, res) => {
    const projects = db
      .prepare(
        `SELECT p.*, u.name as assigned_staff_name
         FROM projects p
         LEFT JOIN users u ON u.id = p.assigned_staff_id
         WHERE p.customer_id = ?
         ORDER BY p.updated_at DESC`
      )
      .all(req.auth!.user.id) as Array<Record<string, unknown>>;

    const msStmt = db.prepare(
      `SELECT * FROM project_milestones WHERE project_id = ? ORDER BY id ASC`
    );
    res.json({
      projects: projects.map((pr) => ({
        ...pr,
        milestones: msStmt.all(Number(pr.id)),
      })),
    });
  });

  router.post('/customer/projects/:id/milestones/:mid/approve', requireAuth, verifyCsrf, (req, res) => {
    const pid = Number(req.params.id);
    const mid = Number(req.params.mid);
    const proj = db
      .prepare(`SELECT id FROM projects WHERE id = ? AND customer_id = ?`)
      .get(pid, req.auth!.user.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    db.prepare(
      `UPDATE project_milestones SET client_approved = 1, status = 'approved' WHERE id = ? AND project_id = ?`
    ).run(mid, pid);
    res.json({ ok: true });
  });

  // Customer Order Return Request
  router.post('/customer/orders/:orderNumber/return', requireAuth, verifyCsrf, (req, res) => {
    const orderNumber = String(req.params.orderNumber || '');
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 5) {
      res.status(400).json({ error: 'Please provide a brief return reason (min 5 characters).' });
      return;
    }
    const order = db
      .prepare(`SELECT id, payment_status FROM orders WHERE order_number = ? AND customer_id = ?`)
      .get(orderNumber, req.auth!.user.id) as { id: number; payment_status: string } | undefined;
    if (!order || order.payment_status !== 'paid') {
      res.status(400).json({ error: 'Returns can only be requested on paid orders.' });
      return;
    }
    const r = db
      .prepare(`INSERT INTO return_requests (order_id, customer_id, reason) VALUES (?, ?, ?)`)
      .run(order.id, req.auth!.user.id, reason);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  // Customer WhatsApp Opt-In Preferences
  router.get('/customer/preferences', requireAuth, (req, res) => {
    const row = db
      .prepare(`SELECT whatsapp_opt_in FROM users WHERE id = ?`)
      .get(req.auth!.user.id) as { whatsapp_opt_in: number } | undefined;
    res.json({ whatsappOptIn: Boolean(row?.whatsapp_opt_in ?? 1) });
  });

  router.patch('/customer/preferences', requireAuth, verifyCsrf, (req, res) => {
    const optIn = Boolean(req.body?.whatsappOptIn) ? 1 : 0;
    db.prepare(`UPDATE users SET whatsapp_opt_in = ?, updated_at = datetime('now') WHERE id = ?`).run(
      optIn,
      req.auth!.user.id
    );
    res.json({ ok: true, whatsappOptIn: Boolean(optIn) });
  });

  return router;
}
