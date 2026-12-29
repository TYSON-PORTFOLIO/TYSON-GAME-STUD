import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { ALL_PERMISSIONS, type AppPaths } from '../db/database.js';
import { encryptBufferAES256GCM, generateRandomToken, hashPassword } from '../security/crypto.js';
import {
  getClientIp,
  recordAudit,
  recordSecurityEvent,
  requireAuth,
  requirePermission,
  verifyCsrf,
} from '../middleware/security.js';

const ALLOWED_MEDIA_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

const ALLOWED_DIGITAL_EXTS = new Set([
  '.zip',
  '.pdf',
  '.txt',
  '.md',
  '.json',
  '.js',
  '.ts',
  '.tsx',
  '.py',
  '.html',
  '.css',
  '.tar',
  '.gz',
]);

function makeSafeCsvCell(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val);
  // Neutralize CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.map((h) => makeSafeCsvCell(h)).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => makeSafeCsvCell(row[h])).join(','));
  }
  return lines.join('\n');
}

export function createAdminRouter(db: DatabaseSync, paths: AppPaths): Router {
  const router = Router();

  router.use(requireAuth);
  router.use(verifyCsrf);

  const mediaUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, paths.publicUploadsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
        cb(null, `${Date.now()}-${generateRandomToken(6)}${ext}`);
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MEDIA_MIMES.has(file.mimetype)) {
        cb(new Error('Only PNG, JPG, WEBP, or SVG images are allowed.'));
        return;
      }
      cb(null, true);
    },
  });

  const digitalUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, paths.digitalProductsDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
        cb(null, `prod-${Date.now()}-${generateRandomToken(6)}${ext}`);
      },
    }),
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_DIGITAL_EXTS.has(ext)) {
        cb(new Error(`Unsupported digital product extension '${ext}'.`));
        return;
      }
      cb(null, true);
    },
  });

  // 1. Business Overview & BI Analytics
  router.get('/overview', requirePermission(db, 'dashboard:view'), (_req, res) => {
    const revRow = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total_inr ELSE 0 END), 0) as confirmed_revenue,
          COALESCE(SUM(CASE WHEN payment_status = 'pending_verification' THEN total_inr ELSE 0 END), 0) as pending_verification_revenue,
          COALESCE(SUM(CASE WHEN payment_status = 'unpaid' THEN total_inr ELSE 0 END), 0) as unpaid_invoice_total,
          COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN tax_inr ELSE 0 END), 0) as confirmed_tax,
          COUNT(*) as total_orders,
          SUM(CASE WHEN payment_status = 'pending_verification' THEN 1 ELSE 0 END) as pending_upi_count
         FROM orders`
      )
      .get() as Record<string, number>;

    const expRow = db
      .prepare(`SELECT COALESCE(SUM(amount_inr), 0) as total_expenses FROM expenses`)
      .get() as { total_expenses: number };

    const refRow = db
      .prepare(`SELECT COALESCE(SUM(amount_inr), 0) as total_refunded FROM refunds WHERE status = 'processed'`)
      .get() as { total_refunded: number };

    const prodStats = db
      .prepare(
        `SELECT
          COUNT(*) as total_products,
          SUM(CASE WHEN status = 'published' AND is_active = 1 AND is_hidden = 0 THEN 1 ELSE 0 END) as live_products,
          SUM(CASE WHEN status = 'out_of_stock' THEN 1 ELSE 0 END) as out_of_stock_products,
          SUM(CASE WHEN status = 'unpublished' OR is_active = 0 OR is_hidden = 1 THEN 1 ELSE 0 END) as hidden_or_unpublished
         FROM products`
      )
      .get() as Record<string, number>;

    const leadStages = db
      .prepare(`SELECT stage, COUNT(*) as count FROM leads GROUP BY stage`)
      .all();

    const customerCount = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'customer'`
        )
        .get() as { c: number }
    ).c;

    const openTickets = (
      db
        .prepare(`SELECT COUNT(*) as c FROM support_tickets WHERE status IN ('open', 'in_progress')`)
        .get() as { c: number }
    ).c;

    const activeCustomizations = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM customization_requests WHERE status IN ('submitted', 'quoted', 'approved', 'in_progress', 'revision_requested')`
        )
        .get() as { c: number }
    ).c;

    const recentAudit = db
      .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12`)
      .all();

    const lowStockProducts = db
      .prepare(
        `SELECT id, sku, name, stock_qty, status FROM products WHERE stock_qty <= 10 OR status = 'out_of_stock' ORDER BY stock_qty ASC LIMIT 10`
      )
      .all();

    const overdueFollowUps = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM follow_ups WHERE status = 'pending' AND datetime(due_at) < datetime('now')`
        )
        .get() as { c: number }
    ).c;

    const confirmedNetRevenue = Number(
      (revRow.confirmed_revenue - refRow.total_refunded).toFixed(2)
    );
    const estimatedProfit = Number((confirmedNetRevenue - expRow.total_expenses).toFixed(2));

    res.json({
      financials: {
        confirmedRevenueInr: revRow.confirmed_revenue,
        pendingVerificationInr: revRow.pending_verification_revenue,
        unpaidInvoiceInr: revRow.unpaid_invoice_total,
        confirmedTaxInr: revRow.confirmed_tax,
        totalRefundedInr: refRow.total_refunded,
        totalExpensesInr: expRow.total_expenses,
        confirmedNetRevenueInr: confirmedNetRevenue,
        estimatedProfitInr: estimatedProfit,
        isProfitEstimate: true,
      },
      counts: {
        totalOrders: revRow.total_orders,
        pendingUpiCount: revRow.pending_upi_count,
        customerCount,
        openTickets,
        activeCustomizations,
        overdueFollowUps,
        lowStockCount: lowStockProducts.length,
        ...prodStats,
      },
      lowStockProducts,
      leadStages,
      recentAudit,
    });
  });

  // 2. Settings, Brand, Payment Config, Modules, Policies, SEO + Change History
  router.get('/settings', requirePermission(db, 'dashboard:view'), (_req, res) => {
    const rows = db.prepare(`SELECT key, value_json, is_published, updated_at FROM settings`).all() as Array<{
      key: string;
      value_json: string;
      is_published: number;
      updated_at: string;
    }>;
    const settings: Record<string, unknown> = {};
    for (const r of rows) {
      try {
        settings[r.key] = JSON.parse(r.value_json);
      } catch {
        settings[r.key] = {};
      }
    }
    const history = db
      .prepare(`SELECT * FROM settings_history ORDER BY created_at DESC LIMIT 25`)
      .all();
    res.json({ settings, history });
  });

  router.put('/settings/:key', requirePermission(db, 'settings:manage'), (req, res) => {
    const key = String(req.params.key || '');
    if (!['brand', 'payment', 'modules', 'policies', 'seo'].includes(key)) {
      res.status(400).json({ error: 'Unknown settings section.' });
      return;
    }

    const existing = db.prepare(`SELECT value_json FROM settings WHERE key = ?`).get(key) as
      | { value_json: string }
      | undefined;

    const payload = req.body?.value ?? req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Valid JSON settings object required.' });
      return;
    }

    const newJson = JSON.stringify(payload);
    db.prepare(
      `INSERT INTO settings (key, value_json, is_published, updated_by, updated_at)
       VALUES (?, ?, 1, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`
    ).run(key, newJson, req.auth!.user.id);

    db.prepare(
      `INSERT INTO settings_history (setting_key, previous_json, new_json, action, actor_id, actor_email)
       VALUES (?, ?, ?, 'publish', ?, ?)`
    ).run(key, existing?.value_json ?? null, newJson, req.auth!.user.id, req.auth!.user.email);

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: `settings_updated_${key}`,
      entityType: 'settings',
      entityId: key,
      previousValue: existing ? JSON.parse(existing.value_json) : null,
      newValue: payload,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, key, value: payload });
  });

  // 3. Media Library
  router.get('/media', requirePermission(db, 'media:manage'), (_req, res) => {
    const media = db.prepare(`SELECT * FROM media_assets ORDER BY created_at DESC`).all();
    res.json({ media });
  });

  router.post(
    '/media/upload',
    requirePermission(db, 'media:manage'),
    mediaUpload.single('file'),
    (req, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please select an image file to upload.' });
        return;
      }
      const title = String(req.body?.title || req.file.originalname).slice(0, 120);
      const publicUrl = `/uploads/${req.file.filename}`;
      const result = db
        .prepare(
          `INSERT INTO media_assets (title, file_path, public_url, mime_type, file_size, uploaded_by)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(title, req.file.filename, publicUrl, req.file.mimetype, req.file.size, req.auth!.user.id);

      recordAudit(db, {
        actorId: req.auth!.user.id,
        actorEmail: req.auth!.user.email,
        actorRole: req.auth!.user.roleSlug,
        action: 'media_uploaded',
        entityType: 'media_asset',
        entityId: Number(result.lastInsertRowid),
        newValue: { title, publicUrl },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({
        ok: true,
        asset: {
          id: Number(result.lastInsertRowid),
          title,
          public_url: publicUrl,
          mime_type: req.file.mimetype,
          file_size: req.file.size,
        },
      });
    }
  );

  // 4. Categories Management
  router.get('/categories', requirePermission(db, 'products:manage'), (_req, res) => {
    const categories = db
      .prepare(`SELECT * FROM categories ORDER BY sort_order ASC, id ASC`)
      .all();
    res.json({ categories });
  });

  router.post('/categories', requirePermission(db, 'products:manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
      description: z.string().trim().max(300).optional().default(''),
      is_visible: z.boolean().optional().default(true),
      sort_order: z.coerce.number().int().optional().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
      return;
    }
    try {
      const r = db
        .prepare(
          `INSERT INTO categories (name, slug, description, is_visible, sort_order)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          parsed.data.name,
          parsed.data.slug,
          parsed.data.description,
          parsed.data.is_visible ? 1 : 0,
          parsed.data.sort_order
        );
      res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Category slug already exists.' });
    }
  });

  router.patch('/categories/:id/visibility', requirePermission(db, 'products:manage'), (req, res) => {
    const id = Number(req.params.id);
    const isVisible = Boolean(req.body?.is_visible) ? 1 : 0;
    db.prepare(`UPDATE categories SET is_visible = ? WHERE id = ?`).run(isVisible, id);
    res.json({ ok: true });
  });

  // 5. Products & Selling Controls
  router.get('/products', requirePermission(db, 'products:manage'), (_req, res) => {
    const products = db
      .prepare(
        `SELECT p.*, c.name as category_name
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         ORDER BY p.id DESC`
      )
      .all();
    res.json({ products });
  });

  const productSchema = z.object({
    sku: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/),
    short_description: z.string().trim().max(400).default(''),
    description: z.string().trim().max(5000).default(''),
    specifications_json: z.string().optional().default('[]'),
    category_id: z.coerce.number().int().positive().nullable().optional().default(null),
    product_type: z.enum(['digital', 'bundle', 'physical']).default('digital'),
    price_inr: z.coerce.number().min(0),
    sale_price_inr: z.coerce.number().min(0).nullable().optional().default(null),
    tax_percent: z.coerce.number().min(0).max(50).default(18),
    status: z
      .enum(['published', 'draft', 'unpublished', 'out_of_stock', 'coming_soon', 'discontinued'])
      .default('published'),
    is_active: z.boolean().default(true),
    is_featured: z.boolean().default(false),
    is_hidden: z.boolean().default(false),
    min_qty: z.coerce.number().int().min(1).default(1),
    max_qty: z.coerce.number().int().min(1).default(10),
    stock_qty: z.coerce.number().int().min(0).default(999),
    publish_at: z.string().nullable().optional().default(null),
    license_prefix: z.string().trim().max(10).default('DWA'),
    download_limit: z.coerce.number().int().min(1).max(100).default(5),
    access_expiry_days: z.coerce.number().int().min(1).max(3650).default(365),
    preview_color: z.string().trim().default('#38BDF8'),
    version: z.string().trim().default('1.0.0'),
    image_url: z.string().trim().optional().default(''),
  });

  router.post('/products', requirePermission(db, 'products:manage'), (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product fields.' });
      return;
    }
    const d = parsed.data;
    const discountPct =
      d.sale_price_inr !== null && d.price_inr > 0 && d.sale_price_inr < d.price_inr
        ? Math.round(((d.price_inr - d.sale_price_inr) / d.price_inr) * 100)
        : 0;

    try {
      const r = db
        .prepare(
          `INSERT INTO products (
            sku, name, slug, short_description, description, specifications_json, category_id,
            product_type, price_inr, sale_price_inr, discount_percent, tax_percent,
            status, is_active, is_featured, is_hidden, min_qty, max_qty, stock_qty,
            publish_at, license_prefix, download_limit, access_expiry_days,
            preview_color, version, image_url
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          d.sku.toUpperCase(),
          d.name,
          d.slug,
          d.short_description,
          d.description,
          d.specifications_json,
          d.category_id,
          d.product_type,
          d.price_inr,
          d.sale_price_inr,
          discountPct,
          d.tax_percent,
          d.status,
          d.is_active ? 1 : 0,
          d.is_featured ? 1 : 0,
          d.is_hidden ? 1 : 0,
          d.min_qty,
          d.max_qty,
          d.stock_qty,
          d.publish_at,
          d.license_prefix,
          d.download_limit,
          d.access_expiry_days,
          d.preview_color,
          d.version,
          d.image_url
        );

      const id = Number(r.lastInsertRowid);
      recordAudit(db, {
        actorId: req.auth!.user.id,
        actorEmail: req.auth!.user.email,
        actorRole: req.auth!.user.roleSlug,
        action: 'product_created',
        entityType: 'product',
        entityId: id,
        newValue: { sku: d.sku, name: d.name, priceInr: d.price_inr, status: d.status },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(409).json({
        error: err instanceof Error && err.message.includes('UNIQUE')
          ? 'SKU or slug already exists.'
          : 'Unable to create product.',
      });
    }
  });

  router.put('/products/:id', requirePermission(db, 'products:manage'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product update.' });
      return;
    }
    const d = parsed.data;
    const discountPct =
      d.sale_price_inr !== null && d.price_inr > 0 && d.sale_price_inr < d.price_inr
        ? Math.round(((d.price_inr - d.sale_price_inr) / d.price_inr) * 100)
        : 0;

    db.prepare(
      `UPDATE products SET
        sku = ?, name = ?, slug = ?, short_description = ?, description = ?,
        specifications_json = ?, category_id = ?, product_type = ?, price_inr = ?,
        sale_price_inr = ?, discount_percent = ?, tax_percent = ?, status = ?,
        is_active = ?, is_featured = ?, is_hidden = ?, min_qty = ?, max_qty = ?,
        stock_qty = ?, publish_at = ?, license_prefix = ?, download_limit = ?,
        access_expiry_days = ?, preview_color = ?, version = ?, image_url = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      d.sku.toUpperCase(),
      d.name,
      d.slug,
      d.short_description,
      d.description,
      d.specifications_json,
      d.category_id,
      d.product_type,
      d.price_inr,
      d.sale_price_inr,
      discountPct,
      d.tax_percent,
      d.status,
      d.is_active ? 1 : 0,
      d.is_featured ? 1 : 0,
      d.is_hidden ? 1 : 0,
      d.min_qty,
      d.max_qty,
      d.stock_qty,
      d.publish_at,
      d.license_prefix,
      d.download_limit,
      d.access_expiry_days,
      d.preview_color,
      d.version,
      d.image_url,
      id
    );

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'product_updated',
      entityType: 'product',
      entityId: id,
      previousValue: { name: existing.name, status: existing.status, price: existing.price_inr },
      newValue: { name: d.name, status: d.status, price: d.price_inr },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  // Quick Selling Control (Publish / Unpublish / Hide / Out of Stock / Coming Soon / Discontinue)
  router.patch('/products/:id/selling-control', requirePermission(db, 'products:manage'), (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const schema = z.object({
      status: z
        .enum(['published', 'draft', 'unpublished', 'out_of_stock', 'coming_soon', 'discontinued'])
        .optional(),
      is_active: z.boolean().optional(),
      is_hidden: z.boolean().optional(),
      is_featured: z.boolean().optional(),
      stock_qty: z.coerce.number().int().min(0).optional(),
      publish_at: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid selling control parameters.' });
      return;
    }
    const d = parsed.data;

    db.prepare(
      `UPDATE products SET
        status = COALESCE(?, status),
        is_active = COALESCE(?, is_active),
        is_hidden = COALESCE(?, is_hidden),
        is_featured = COALESCE(?, is_featured),
        stock_qty = COALESCE(?, stock_qty),
        publish_at = CASE WHEN ? THEN ? ELSE publish_at END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      d.status ?? null,
      d.is_active === undefined ? null : d.is_active ? 1 : 0,
      d.is_hidden === undefined ? null : d.is_hidden ? 1 : 0,
      d.is_featured === undefined ? null : d.is_featured ? 1 : 0,
      d.stock_qty ?? null,
      d.publish_at !== undefined ? 1 : 0,
      d.publish_at ?? null,
      id
    );

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'product_selling_control_changed',
      entityType: 'product',
      entityId: id,
      previousValue: {
        status: existing.status,
        is_active: existing.is_active,
        is_hidden: existing.is_hidden,
      },
      newValue: d,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  router.post(
    '/products/:id/digital-file',
    requirePermission(db, 'products:manage'),
    digitalUpload.single('file'),
    (req, res) => {
      const id = Number(req.params.id);
      if (!req.file) {
        res.status(400).json({ error: 'Digital product file is required.' });
        return;
      }
      const existing = db.prepare(`SELECT id, digital_file_path FROM products WHERE id = ?`).get(id) as
        | { id: number; digital_file_path: string }
        | undefined;
      if (!existing) {
        fs.unlinkSync(req.file.path);
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      db.prepare(
        `UPDATE products SET digital_file_path = ?, digital_file_name = ?, digital_file_size = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(req.file.filename, req.file.originalname, req.file.size, id);

      recordAudit(db, {
        actorId: req.auth!.user.id,
        actorEmail: req.auth!.user.email,
        actorRole: req.auth!.user.roleSlug,
        action: 'digital_file_attached',
        entityType: 'product',
        entityId: id,
        newValue: { fileName: req.file.originalname, size: req.file.size },
        ipAddress: getClientIp(req),
      });

      res.json({
        ok: true,
        fileName: req.file.originalname,
        fileSize: req.file.size,
      });
    }
  );

  router.delete('/products/:id', requirePermission(db, 'products:manage'), (req, res) => {
    const id = Number(req.params.id);
    const refCount = (
      db.prepare(`SELECT COUNT(*) as c FROM order_items WHERE item_id = ?`).get(id) as { c: number }
    ).c;
    if (refCount > 0) {
      res.status(409).json({
        error:
          'Safeguard blocked deletion: this product appears in historical orders. Unpublish or mark it Discontinued instead to preserve order & invoice integrity.',
      });
      return;
    }
    db.prepare(`DELETE FROM products WHERE id = ?`).run(id);
    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'product_deleted',
      entityType: 'product',
      entityId: id,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  // 6. Services Management
  router.get('/services', requirePermission(db, 'services:manage'), (_req, res) => {
    const services = db.prepare(`SELECT * FROM services ORDER BY sort_order ASC, id DESC`).all();
    res.json({ services });
  });

  router.post('/services', requirePermission(db, 'services:manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(160),
      slug: z.string().trim().min(2).max(160).regex(/^[a-z0-9-]+$/),
      short_description: z.string().trim().max(400).default(''),
      description: z.string().trim().max(4000).default(''),
      deliverables_json: z.string().default('[]'),
      price_inr: z.coerce.number().min(0),
      duration_label: z.string().trim().max(60).default('7 Days'),
      is_published: z.boolean().default(true),
      is_featured: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data.' });
      return;
    }
    const d = parsed.data;
    try {
      const r = db
        .prepare(
          `INSERT INTO services (name, slug, short_description, description, deliverables_json, price_inr, duration_label, is_published, is_featured)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          d.name,
          d.slug,
          d.short_description,
          d.description,
          d.deliverables_json,
          d.price_inr,
          d.duration_label,
          d.is_published ? 1 : 0,
          d.is_featured ? 1 : 0
        );
      res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Service slug already exists.' });
    }
  });

  router.patch('/services/:id', requirePermission(db, 'services:manage'), (req, res) => {
    const id = Number(req.params.id);
    const isPublished =
      req.body?.is_published === undefined ? null : req.body.is_published ? 1 : 0;
    const priceInr = req.body?.price_inr !== undefined ? Number(req.body.price_inr) : null;
    db.prepare(
      `UPDATE services SET
        is_published = COALESCE(?, is_published),
        price_inr = COALESCE(?, price_inr),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(isPublished, priceInr, id);
    res.json({ ok: true });
  });

  // 7. Orders, Manual UPI Verification, Refunds, Expenses
  router.get('/orders', requirePermission(db, 'orders:manage'), (_req, res) => {
    const orders = db
      .prepare(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 200`)
      .all() as Array<Record<string, unknown>>;
    const itemStmt = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`);
    res.json({
      orders: orders.map((o) => ({
        ...o,
        items: itemStmt.all(Number(o.id)),
      })),
    });
  });

  router.post('/orders/:id/verify-payment', requirePermission(db, 'payments:verify'), (req, res) => {
    const id = Number(req.params.id);
    const decision = String(req.body?.decision || '');
    const note = String(req.body?.note || '').slice(0, 300);

    if (!['approve', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }

    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (decision === 'approve') {
      db.prepare(
        `UPDATE orders SET
          payment_status = 'paid',
          order_status = 'delivered',
          shipping_stage = CASE WHEN delivery_method = 'digital_instant' THEN 'delivered' ELSE 'payment_confirmed' END,
          payment_verified_by = ?,
          payment_verified_at = datetime('now'),
          notes = CASE WHEN ? != '' THEN ? ELSE notes END,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(req.auth!.user.id, note, note, id);

      // Log consent-aware notification
      const cust = order.customer_id
        ? (db.prepare(`SELECT whatsapp_opt_in, whatsapp, email FROM users WHERE id = ?`).get(Number(order.customer_id)) as
            | { whatsapp_opt_in: number; whatsapp: string; email: string }
            | undefined)
        : undefined;
      db.prepare(
        `INSERT INTO notification_logs (customer_id, channel, recipient, template_name, message_preview, status)
         VALUES (?, 'whatsapp', ?, 'payment_confirmed', ?, ?)`
      ).run(
        order.customer_id ? Number(order.customer_id) : null,
        cust?.whatsapp || String(order.customer_phone || order.customer_email),
        `Payment confirmed for order ${order.order_number} (₹${order.total_inr}). Digital vault unlocked.`,
        cust && !cust.whatsapp_opt_in ? 'skipped_opt_out' : 'requires_config'
      );
    } else {
      db.prepare(
        `UPDATE orders SET
          payment_status = 'failed',
          order_status = 'cancelled',
          notes = CASE WHEN ? != '' THEN ? ELSE notes END,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(note, note, id);
    }

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: `payment_${decision}d`,
      entityType: 'order',
      entityId: String(order.order_number),
      previousValue: { payment_status: order.payment_status },
      newValue: { payment_status: decision === 'approve' ? 'paid' : 'failed', note },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  router.patch('/orders/:id/status', requirePermission(db, 'orders:manage'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.order_status || '');
    if (!['received', 'processing', 'delivered', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    db.prepare(`UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
      status,
      id
    );
    res.json({ ok: true });
  });

  router.post('/orders/:id/refund', requirePermission(db, 'refunds:process'), (req, res) => {
    const id = Number(req.params.id);
    const reason = String(req.body?.reason || '').trim();
    const confirm = Boolean(req.body?.confirmed);
    if (!confirm || reason.length < 4) {
      res.status(400).json({ error: 'Explicit confirmation and refund reason are required.' });
      return;
    }
    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as
      | { id: number; order_number: string; total_inr: number; payment_status: string }
      | undefined;
    if (!order || order.payment_status !== 'paid') {
      res.status(400).json({ error: 'Only paid orders can be refunded.' });
      return;
    }
    const amount = Math.min(order.total_inr, Number(req.body?.amount_inr || order.total_inr));

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO refunds (order_id, amount_inr, reason, status, processed_by, processed_at)
         VALUES (?, ?, ?, 'processed', ?, datetime('now'))`
      ).run(id, amount, reason, req.auth!.user.id);
      db.prepare(
        `UPDATE orders SET payment_status = 'refunded', order_status = 'refunded', updated_at = datetime('now') WHERE id = ?`
      ).run(id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'order_refunded',
      entityType: 'order',
      entityId: order.order_number,
      newValue: { amount, reason },
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  });

  router.get('/orders/:id/proof', requirePermission(db, 'payments:verify'), (req, res) => {
    const id = Number(req.params.id);
    const order = db.prepare(`SELECT payment_proof_path FROM orders WHERE id = ?`).get(id) as
      | { payment_proof_path: string }
      | undefined;
    if (!order?.payment_proof_path) {
      res.status(404).json({ error: 'No payment proof uploaded for this order.' });
      return;
    }
    const safeName = path.basename(order.payment_proof_path);
    const fullPath = path.resolve(paths.paymentProofsDir, safeName);
    if (!fullPath.startsWith(paths.paymentProofsDir) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Proof file missing.' });
      return;
    }
    res.sendFile(fullPath);
  });

  router.get('/expenses', requirePermission(db, 'finance:manage'), (_req, res) => {
    const expenses = db.prepare(`SELECT * FROM expenses ORDER BY expense_date DESC, id DESC`).all();
    res.json({ expenses });
  });

  router.post('/expenses', requirePermission(db, 'finance:manage'), (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(2).max(160),
      category: z.string().trim().min(2).max(60),
      amount_inr: z.coerce.number().min(0),
      expense_date: z.string().trim().min(8).max(20),
      notes: z.string().trim().max(400).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid expense entry.' });
      return;
    }
    const d = parsed.data;
    const r = db
      .prepare(
        `INSERT INTO expenses (title, category, amount_inr, expense_date, notes, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(d.title, d.category, d.amount_inr, d.expense_date, d.notes, req.auth!.user.id);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  // 8. CRM: Leads & Customers
  router.get('/leads', requirePermission(db, 'crm:manage'), (_req, res) => {
    const leads = db.prepare(`SELECT * FROM leads ORDER BY created_at DESC LIMIT 200`).all();
    res.json({ leads });
  });

  router.patch('/leads/:id', requirePermission(db, 'crm:manage'), (req, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      stage: z.enum(['new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost']).optional(),
      follow_up_at: z.string().nullable().optional(),
      notes: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid lead update.' });
      return;
    }
    const d = parsed.data;
    db.prepare(
      `UPDATE leads SET
        stage = COALESCE(?, stage),
        follow_up_at = COALESCE(?, follow_up_at),
        notes = COALESCE(?, notes),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(d.stage ?? null, d.follow_up_at ?? null, d.notes ?? null, id);
    res.json({ ok: true });
  });

  router.get('/customers', requirePermission(db, 'crm:manage'), (_req, res) => {
    const customers = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.whatsapp, u.segment, u.status, u.created_at,
                COUNT(o.id) as order_count,
                COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN o.total_inr ELSE 0 END), 0) as lifetime_spend_inr
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN orders o ON o.customer_id = u.id
         WHERE r.slug = 'customer'
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      )
      .all();
    res.json({ customers });
  });

  router.get('/customers/:id', requirePermission(db, 'crm:manage'), (req, res) => {
    const id = Number(req.params.id);
    const customer = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.whatsapp, u.segment, u.status, u.created_at
         FROM users u WHERE u.id = ?`
      )
      .get(id);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    const notes = db
      .prepare(
        `SELECT cn.*, a.name as author_name
         FROM customer_notes cn
         LEFT JOIN users a ON a.id = cn.author_id
         WHERE cn.customer_id = ? ORDER BY cn.created_at DESC`
      )
      .all(id);
    const orders = db
      .prepare(
        `SELECT id, order_number, total_inr, payment_status, order_status, created_at
         FROM orders WHERE customer_id = ? ORDER BY created_at DESC`
      )
      .all(id);
    res.json({ customer, notes, orders });
  });

  router.post('/customers/:id/notes', requirePermission(db, 'crm:manage'), (req, res) => {
    const customerId = Number(req.params.id);
    const note = String(req.body?.note || '').trim();
    const interactionType = String(req.body?.interaction_type || 'note');
    if (!note) {
      res.status(400).json({ error: 'Note text is required.' });
      return;
    }
    db.prepare(
      `INSERT INTO customer_notes (customer_id, author_id, interaction_type, note) VALUES (?, ?, ?, ?)`
    ).run(customerId, req.auth!.user.id, interactionType, note);
    res.status(201).json({ ok: true });
  });

  // 9. Customizations, Support Tickets, Coupons
  router.get('/customizations', requirePermission(db, 'customizations:manage'), (_req, res) => {
    const requests = db
      .prepare(`SELECT * FROM customization_requests ORDER BY created_at DESC`)
      .all();
    res.json({ requests });
  });

  router.patch('/customizations/:id', requirePermission(db, 'customizations:manage'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    const quoteAmount = req.body?.quote_amount_inr !== undefined ? Number(req.body.quote_amount_inr) : null;
    const quoteNotes = String(req.body?.quote_notes || '');
    if (!['submitted', 'quoted', 'in_progress', 'completed', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid customization status.' });
      return;
    }
    db.prepare(
      `UPDATE customization_requests SET
        status = ?,
        quote_amount_inr = COALESCE(?, quote_amount_inr),
        quote_notes = CASE WHEN ? != '' THEN ? ELSE quote_notes END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, quoteAmount, quoteNotes, quoteNotes, id);
    res.json({ ok: true });
  });

  router.get('/tickets', requirePermission(db, 'tickets:manage'), (_req, res) => {
    const tickets = db.prepare(`SELECT * FROM support_tickets ORDER BY updated_at DESC`).all() as Array<
      Record<string, unknown>
    >;
    const msgStmt = db.prepare(`SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`);
    res.json({
      tickets: tickets.map((t) => ({ ...t, messages: msgStmt.all(Number(t.id)) })),
    });
  });

  router.post('/tickets/:id/reply', requirePermission(db, 'tickets:manage'), (req, res) => {
    const id = Number(req.params.id);
    const message = String(req.body?.message || '').trim();
    const status = String(req.body?.status || 'waiting_customer');
    if (!message) {
      res.status(400).json({ error: 'Reply cannot be empty.' });
      return;
    }
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, sender_name, message)
       VALUES (?, ?, 'staff', ?, ?)`
    ).run(id, req.auth!.user.id, req.auth!.user.name, message);
    db.prepare(`UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
      status,
      id
    );
    res.json({ ok: true });
  });

  router.get('/coupons', requirePermission(db, 'coupons:manage'), (_req, res) => {
    const coupons = db.prepare(`SELECT * FROM coupons ORDER BY created_at DESC`).all();
    res.json({ coupons });
  });

  router.post('/coupons', requirePermission(db, 'coupons:manage'), (req, res) => {
    const schema = z.object({
      code: z.string().trim().min(3).max(30),
      discount_type: z.enum(['percent', 'flat']),
      discount_value: z.coerce.number().positive(),
      min_order_inr: z.coerce.number().min(0).default(0),
      max_uses: z.coerce.number().int().min(1).default(100),
      expires_at: z.string().nullable().optional().default(null),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon details.' });
      return;
    }
    const d = parsed.data;
    try {
      const r = db
        .prepare(
          `INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, expires_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(d.code.toUpperCase(), d.discount_type, d.discount_value, d.min_order_inr, d.max_uses, d.expires_at);
      res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Coupon code already exists.' });
    }
  });

  router.patch('/coupons/:id/toggle', requirePermission(db, 'coupons:manage'), (req, res) => {
    const id = Number(req.params.id);
    db.prepare(`UPDATE coupons SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  // 10. Staff & RBAC Roles
  router.get('/roles', requirePermission(db, 'roles:manage'), (_req, res) => {
    const roles = db.prepare(`SELECT * FROM roles ORDER BY id ASC`).all();
    res.json({ roles, allPermissions: ALL_PERMISSIONS });
  });

  router.post('/roles', requirePermission(db, 'roles:manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(60),
      slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9_]+$/),
      description: z.string().trim().max(250).default(''),
      permissions: z.array(z.string()).min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid role name, slug, and permissions required.' });
      return;
    }
    const cleanPerms = parsed.data.permissions.filter((p) =>
      (ALL_PERMISSIONS as readonly string[]).includes(p)
    );
    try {
      const r = db
        .prepare(
          `INSERT INTO roles (name, slug, description, permissions_json, is_system) VALUES (?, ?, ?, ?, 0)`
        )
        .run(parsed.data.name, parsed.data.slug, parsed.data.description, JSON.stringify(cleanPerms));
      res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Role slug already exists.' });
    }
  });

  router.get('/staff', requirePermission(db, 'users:manage'), (_req, res) => {
    const staff = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.mfa_enabled, u.status, u.last_login_at,
                r.id as role_id, r.name as role_name, r.slug as role_slug
         FROM users u
         JOIN roles r ON r.id = u.role_id
         ORDER BY u.id ASC`
      )
      .all();
    const roles = db.prepare(`SELECT id, name, slug FROM roles ORDER BY id ASC`).all();
    res.json({ staff, roles });
  });

  router.post('/staff', requirePermission(db, 'users:manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().max(30).optional().default(''),
      password: z.string().min(8).max(128),
      roleId: z.coerce.number().int().positive(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff details.' });
      return;
    }
    try {
      const r = db
        .prepare(
          `INSERT INTO users (name, email, phone, segment, password_hash, role_id, status)
           VALUES (?, ?, ?, 'staff', ?, ?, 'active')`
        )
        .run(
          parsed.data.name,
          parsed.data.email.toLowerCase(),
          parsed.data.phone,
          hashPassword(parsed.data.password),
          parsed.data.roleId
        );
      recordAudit(db, {
        actorId: req.auth!.user.id,
        actorEmail: req.auth!.user.email,
        actorRole: req.auth!.user.roleSlug,
        action: 'staff_created',
        entityType: 'user',
        entityId: Number(r.lastInsertRowid),
        newValue: { email: parsed.data.email, roleId: parsed.data.roleId },
        ipAddress: getClientIp(req),
      });
      res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'Email already exists.' });
    }
  });

  router.patch('/staff/:id', requirePermission(db, 'users:manage'), (req, res) => {
    const id = Number(req.params.id);
    if (id === req.auth!.user.id && req.body?.status === 'suspended') {
      res.status(400).json({ error: 'You cannot suspend your own active owner account.' });
      return;
    }
    const status = req.body?.status ? String(req.body.status) : null;
    const roleId = req.body?.roleId ? Number(req.body.roleId) : null;
    db.prepare(
      `UPDATE users SET
        status = COALESCE(?, status),
        role_id = COALESCE(?, role_id),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, roleId, id);
    res.json({ ok: true });
  });

  // 11. Security Logs, Audit Logs, Sessions
  router.get('/audit-logs', requirePermission(db, 'security:view'), (_req, res) => {
    const logs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150`).all();
    res.json({ logs });
  });

  router.get('/security-events', requirePermission(db, 'security:view'), (_req, res) => {
    const events = db
      .prepare(`SELECT * FROM security_events ORDER BY created_at DESC LIMIT 150`)
      .all();
    res.json({ events });
  });

  // 12. Data Ownership & Portability (CSV / JSON Exports)
  router.get('/export/:entity', requirePermission(db, 'reports:view'), (req, res) => {
    const entity = String(req.params.entity || '');
    const format = String(req.query.format || 'json').toLowerCase();

    let rows: Array<Record<string, unknown>> = [];
    if (entity === 'customers') {
      rows = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.phone, u.whatsapp, u.segment, u.status, u.created_at
           FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'customer'`
        )
        .all() as Array<Record<string, unknown>>;
    } else if (entity === 'orders') {
      rows = db
        .prepare(
          `SELECT id, order_number, invoice_number, customer_name, customer_email,
                  subtotal_inr, discount_inr, tax_inr, total_inr, payment_method,
                  payment_status, order_status, utr_number, created_at
           FROM orders ORDER BY created_at DESC`
        )
        .all() as Array<Record<string, unknown>>;
    } else if (entity === 'products') {
      rows = db
        .prepare(
          `SELECT id, sku, name, slug, product_type, price_inr, sale_price_inr,
                  tax_percent, status, is_active, is_hidden, stock_qty, version
           FROM products ORDER BY id DESC`
        )
        .all() as Array<Record<string, unknown>>;
    } else if (entity === 'leads') {
      rows = db.prepare(`SELECT * FROM leads ORDER BY created_at DESC`).all() as Array<
        Record<string, unknown>
      >;
    } else if (entity === 'services') {
      rows = db.prepare(`SELECT * FROM services ORDER BY id ASC`).all() as Array<
        Record<string, unknown>
      >;
    } else {
      res.status(400).json({ error: 'Invalid export entity.' });
      return;
    }

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: `data_exported_${entity}`,
      entityType: 'export',
      entityId: entity,
      newValue: { format, count: rows.length },
      ipAddress: getClientIp(req),
    });

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="dwa-${entity}.csv"`);
      res.send(toCsv(rows));
      return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="dwa-${entity}.json"`);
    res.json({ entity, exportedAt: new Date().toISOString(), count: rows.length, rows });
  });

  // 13. Backups & Integrity Verification
  router.get('/backups', requirePermission(db, 'backups:manage'), (_req, res) => {
    const files = fs
      .readdirSync(paths.backupsDir)
      .filter((f) => f.endsWith('.db') || f.endsWith('.enc'))
      .map((f) => {
        const st = fs.statSync(path.join(paths.backupsDir, f));
        return { name: f, sizeBytes: st.size, createdAt: st.mtime.toISOString() };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ backups: files });
  });

  router.post('/backups/create', requirePermission(db, 'backups:manage'), (req, res) => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dbBackupName = `backup-${stamp}.db`;
    const dbBackupPath = path.join(paths.backupsDir, dbBackupName);
    const encBackupName = `${dbBackupName}.enc`;
    const encBackupPath = path.join(paths.backupsDir, encBackupName);

    // Safe SQLite snapshot via VACUUM INTO
    const escapedPath = dbBackupPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}'`);

    // Verify integrity of the backup file immediately
    const verifyDb = new DatabaseSync(dbBackupPath, { readOnly: true });
    const checkRow = verifyDb.prepare(`PRAGMA integrity_check`).get() as { integrity_check: string };
    verifyDb.close();

    // Also create AES-256-GCM encrypted backup archive
    const rawBuf = fs.readFileSync(dbBackupPath);
    const encBuf = encryptBufferAES256GCM(rawBuf);
    fs.writeFileSync(encBackupPath, encBuf);

    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'backup_created_and_verified',
      entityType: 'backup',
      entityId: dbBackupName,
      newValue: { integrity: checkRow.integrity_check, encryptedFile: encBackupName },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      ok: true,
      backupFile: dbBackupName,
      encryptedFile: encBackupName,
      integrityCheck: checkRow.integrity_check,
    });
  });

  // 14. Product Variants & Multi-Angle Gallery Management
  router.post('/products/:id/variants', requirePermission(db, 'products:manage'), (req, res) => {
    const productId = Number(req.params.id);
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      sku_suffix: z.string().trim().max(20).default('VAR'),
      price_delta_inr: z.coerce.number().default(0),
      stock_qty: z.coerce.number().int().min(0).default(999),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid variant data.' });
      return;
    }
    const r = db
      .prepare(
        `INSERT INTO product_variants (product_id, name, sku_suffix, price_delta_inr, stock_qty)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(productId, parsed.data.name, parsed.data.sku_suffix, parsed.data.price_delta_inr, parsed.data.stock_qty);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  router.post('/products/:id/images', requirePermission(db, 'products:manage'), (req, res) => {
    const productId = Number(req.params.id);
    const schema = z.object({
      image_url: z.string().trim().min(2).max(400),
      angle_label: z.string().trim().min(2).max(80).default('Detail View'),
      alt_text: z.string().trim().max(200).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid image URL and angle label required.' });
      return;
    }
    const r = db
      .prepare(
        `INSERT INTO product_images (product_id, image_url, angle_label, alt_text)
         VALUES (?, ?, ?, ?)`
      )
      .run(productId, parsed.data.image_url, parsed.data.angle_label, parsed.data.alt_text);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  // 15. CRM Follow-Up Task Scheduler & Reminders
  router.get('/follow-ups', requirePermission(db, 'crm:manage'), (_req, res) => {
    const followUps = db
      .prepare(
        `SELECT f.*, l.name as lead_name, l.email as lead_email, u.name as staff_name,
                CASE WHEN f.status = 'pending' AND datetime(f.due_at) < datetime('now') THEN 1 ELSE 0 END as is_overdue
         FROM follow_ups f
         LEFT JOIN leads l ON l.id = f.lead_id
         LEFT JOIN users u ON u.id = f.assigned_staff_id
         ORDER BY CASE WHEN f.status = 'pending' THEN 0 ELSE 1 END, f.due_at ASC`
      )
      .all();
    res.json({ followUps });
  });

  router.post('/follow-ups', requirePermission(db, 'crm:manage'), (req, res) => {
    const schema = z.object({
      lead_id: z.coerce.number().int().positive().nullable().optional().default(null),
      customer_id: z.coerce.number().int().positive().nullable().optional().default(null),
      title: z.string().trim().min(2).max(160),
      due_at: z.string().trim().min(8).max(40),
      priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
      notes: z.string().trim().max(500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid follow-up.' });
      return;
    }
    const d = parsed.data;
    const r = db
      .prepare(
        `INSERT INTO follow_ups (lead_id, customer_id, assigned_staff_id, title, due_at, priority, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(d.lead_id, d.customer_id, req.auth!.user.id, d.title, d.due_at, d.priority, d.notes);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  router.patch('/follow-ups/:id', requirePermission(db, 'crm:manage'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!['pending', 'completed', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid follow-up status.' });
      return;
    }
    db.prepare(`UPDATE follow_ups SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
      status,
      id
    );
    res.json({ ok: true });
  });

  // 16. Advanced Analytics & Sales/Inventory Reports
  router.get('/reports', requirePermission(db, 'reports:view'), (_req, res) => {
    const periods = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN payment_status = 'paid' AND date(created_at) = date('now') THEN total_inr ELSE 0 END), 0) as daily_revenue,
          COUNT(CASE WHEN date(created_at) = date('now') THEN 1 END) as daily_orders,
          COALESCE(SUM(CASE WHEN payment_status = 'paid' AND datetime(created_at) >= datetime('now', '-7 days') THEN total_inr ELSE 0 END), 0) as weekly_revenue,
          COUNT(CASE WHEN datetime(created_at) >= datetime('now', '-7 days') THEN 1 END) as weekly_orders,
          COALESCE(SUM(CASE WHEN payment_status = 'paid' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now') THEN total_inr ELSE 0 END), 0) as monthly_revenue,
          COUNT(CASE WHEN strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now') THEN 1 END) as monthly_orders,
          COALESCE(SUM(CASE WHEN payment_status = 'paid' AND strftime('%Y', created_at) = strftime('%Y', 'now') THEN total_inr ELSE 0 END), 0) as yearly_revenue,
          COUNT(CASE WHEN strftime('%Y', created_at) = strftime('%Y', 'now') THEN 1 END) as yearly_orders
         FROM orders`
      )
      .get();

    const dailyTrend = db
      .prepare(
        `SELECT date(created_at) as day,
                COUNT(*) as order_count,
                COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total_inr ELSE 0 END), 0) as paid_revenue
         FROM orders
         WHERE datetime(created_at) >= datetime('now', '-14 days')
         GROUP BY date(created_at)
         ORDER BY day ASC`
      )
      .all();

    const bestSellers = db
      .prepare(
        `SELECT oi.item_id as product_id, oi.title, SUM(oi.quantity) as units_sold,
                SUM(CASE WHEN o.payment_status = 'paid' THEN oi.total_inr ELSE 0 END) as paid_sales_inr
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         GROUP BY oi.item_id, oi.title
         ORDER BY units_sold DESC LIMIT 8`
      )
      .all();

    const leadTotals = db
      .prepare(
        `SELECT COUNT(*) as total_leads,
                SUM(CASE WHEN stage = 'won' THEN 1 ELSE 0 END) as won_leads
         FROM leads`
      )
      .get() as { total_leads: number; won_leads: number };

    const inventoryReport = db
      .prepare(
        `SELECT id, sku, name, stock_qty, status, price_inr, sale_price_inr
         FROM products ORDER BY stock_qty ASC LIMIT 30`
      )
      .all();

    res.json({
      periods,
      dailyTrend,
      bestSellers,
      leadConversion: {
        totalLeads: leadTotals.total_leads,
        wonLeads: leadTotals.won_leads,
        conversionRatePercent:
          leadTotals.total_leads > 0
            ? Number(((leadTotals.won_leads / leadTotals.total_leads) * 100).toFixed(1))
            : 0,
      },
      inventoryReport,
    });
  });

  // 17. Reviews & Newsletter Subscribers
  router.get('/reviews', requirePermission(db, 'crm:manage'), (_req, res) => {
    const reviews = db
      .prepare(
        `SELECT r.*, p.name as product_name FROM reviews r JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC`
      )
      .all();
    res.json({ reviews });
  });

  router.patch('/reviews/:id', requirePermission(db, 'crm:manage'), (req, res) => {
    const id = Number(req.params.id);
    const approved = Boolean(req.body?.is_approved) ? 1 : 0;
    db.prepare(`UPDATE reviews SET is_approved = ? WHERE id = ?`).run(approved, id);
    res.json({ ok: true });
  });

  router.get('/newsletter', requirePermission(db, 'crm:manage'), (_req, res) => {
    const subscribers = db
      .prepare(`SELECT * FROM newsletter_subscribers ORDER BY created_at DESC`)
      .all();
    res.json({ subscribers });
  });

  // 18. 9-Stage Order Shipping Tracking & Return Requests
  const SHIPPING_STAGES = [
    'order_placed',
    'payment_confirmed',
    'processing',
    'packing',
    'ready_for_shipment',
    'shipped',
    'in_transit',
    'out_for_delivery',
    'delivered',
  ];

  router.patch('/orders/:id/shipping', requirePermission(db, 'orders:manage'), (req, res) => {
    const id = Number(req.params.id);
    const stage = String(req.body?.shipping_stage || '');
    if (!SHIPPING_STAGES.includes(stage)) {
      res.status(400).json({ error: 'Invalid 9-stage shipping status.' });
      return;
    }
    const courier = String(req.body?.courier_name || '').slice(0, 80);
    const trackingNo = String(req.body?.tracking_number || '').slice(0, 80);
    const trackingUrl = String(req.body?.tracking_url || '').slice(0, 250);
    const eta = String(req.body?.estimated_delivery || '').slice(0, 60);

    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    db.prepare(
      `UPDATE orders SET
        shipping_stage = ?,
        courier_name = ?,
        tracking_number = ?,
        tracking_url = ?,
        estimated_delivery = ?,
        order_status = CASE WHEN ? = 'delivered' THEN 'delivered' ELSE 'processing' END,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(stage, courier, trackingNo, trackingUrl, eta, stage, id);

    db.prepare(
      `INSERT INTO notification_logs (customer_id, channel, recipient, template_name, message_preview, status)
       VALUES (?, 'whatsapp', ?, 'shipping_update', ?, 'requires_config')`
    ).run(
      order.customer_id ? Number(order.customer_id) : null,
      String(order.customer_phone || order.customer_email),
      `Order ${order.order_number} shipping updated to ${stage.replace(/_/g, ' ')}${trackingNo ? ` (Tracking: ${trackingNo})` : ''}.`
    );

    res.json({ ok: true });
  });

  router.get('/returns', requirePermission(db, 'orders:manage'), (_req, res) => {
    const returns = db
      .prepare(
        `SELECT r.*, o.order_number, o.total_inr, u.name as customer_name, u.email as customer_email
         FROM return_requests r
         JOIN orders o ON o.id = r.order_id
         JOIN users u ON u.id = r.customer_id
         ORDER BY r.created_at DESC`
      )
      .all();
    res.json({ returns });
  });

  router.patch('/returns/:id', requirePermission(db, 'orders:manage'), (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    const adminNotes = String(req.body?.admin_notes || '');
    if (!['requested', 'approved', 'rejected', 'completed'].includes(status)) {
      res.status(400).json({ error: 'Invalid return status.' });
      return;
    }
    db.prepare(
      `UPDATE return_requests SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, adminNotes, id);
    res.json({ ok: true });
  });

  // 19. 11-Stage Digital Service Project Management
  const PROJECT_STAGES = [
    'payment_confirmed',
    'onboarding',
    'requirements_collected',
    'work_assigned',
    'development_started',
    'work_in_progress',
    'testing',
    'client_review',
    'revision',
    'completed',
    'delivered',
  ];

  router.get('/projects', requirePermission(db, 'customizations:manage'), (_req, res) => {
    const projects = db
      .prepare(
        `SELECT p.*, c.name as customer_name, c.email as customer_email, s.name as assigned_staff_name
         FROM projects p
         LEFT JOIN users c ON c.id = p.customer_id
         LEFT JOIN users s ON s.id = p.assigned_staff_id
         ORDER BY p.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    const msStmt = db.prepare(`SELECT * FROM project_milestones WHERE project_id = ? ORDER BY id ASC`);
    res.json({
      projects: projects.map((pr) => ({ ...pr, milestones: msStmt.all(Number(pr.id)) })),
    });
  });

  router.post('/projects', requirePermission(db, 'customizations:manage'), (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(2).max(160),
      customer_id: z.coerce.number().int().positive().nullable().optional().default(null),
      order_id: z.coerce.number().int().positive().nullable().optional().default(null),
      assigned_staff_id: z.coerce.number().int().positive().nullable().optional().default(null),
      deadline: z.string().trim().max(40).optional().default(''),
      requirements_summary: z.string().trim().max(2000).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data.' });
      return;
    }
    const d = parsed.data;
    const projectCode = `PRJ-${new Date().getFullYear()}-${generateRandomToken(3).toUpperCase()}`;
    const r = db
      .prepare(
        `INSERT INTO projects (project_code, title, customer_id, order_id, assigned_staff_id, deadline, requirements_summary)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(projectCode, d.title, d.customer_id, d.order_id, d.assigned_staff_id, d.deadline, d.requirements_summary);

    const pid = Number(r.lastInsertRowid);
    db.prepare(
      `INSERT INTO project_milestones (project_id, title, status) VALUES (?, 'Onboarding & Requirements Lock', 'in_progress')`
    ).run(pid);

    res.status(201).json({ ok: true, id: pid, projectCode });
  });

  router.patch('/projects/:id', requirePermission(db, 'customizations:manage'), (req, res) => {
    const id = Number(req.params.id);
    const stage = req.body?.stage ? String(req.body.stage) : null;
    if (stage && !PROJECT_STAGES.includes(stage)) {
      res.status(400).json({ error: 'Invalid 11-stage project stage.' });
      return;
    }
    const progress = req.body?.progress_percent !== undefined ? Math.min(100, Math.max(0, Number(req.body.progress_percent))) : null;
    const assignedStaffId = req.body?.assigned_staff_id !== undefined ? (req.body.assigned_staff_id ? Number(req.body.assigned_staff_id) : null) : undefined;
    const deliverableUrl = req.body?.deliverable_url !== undefined ? String(req.body.deliverable_url) : null;

    db.prepare(
      `UPDATE projects SET
        stage = COALESCE(?, stage),
        progress_percent = COALESCE(?, progress_percent),
        assigned_staff_id = CASE WHEN ? THEN ? ELSE assigned_staff_id END,
        deliverable_url = COALESCE(?, deliverable_url),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(stage, progress, assignedStaffId !== undefined ? 1 : 0, assignedStaffId ?? null, deliverableUrl, id);

    res.json({ ok: true });
  });

  router.post('/projects/:id/milestones', requirePermission(db, 'customizations:manage'), (req, res) => {
    const pid = Number(req.params.id);
    const title = String(req.body?.title || '').trim();
    const dueDate = String(req.body?.due_date || '');
    if (!title) {
      res.status(400).json({ error: 'Milestone title required.' });
      return;
    }
    const r = db
      .prepare(`INSERT INTO project_milestones (project_id, title, due_date, status) VALUES (?, ?, ?, 'client_review')`)
      .run(pid, title, dueDate);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  // 20. Inventory Adjustments, Suppliers & Notification Automation Logs
  router.get('/suppliers', requirePermission(db, 'products:manage'), (_req, res) => {
    const suppliers = db.prepare(`SELECT * FROM suppliers ORDER BY id DESC`).all();
    res.json({ suppliers });
  });

  router.post('/suppliers', requirePermission(db, 'products:manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      contact_person: z.string().trim().max(120).optional().default(''),
      phone: z.string().trim().max(40).optional().default(''),
      email: z.string().trim().max(120).optional().default(''),
      notes: z.string().trim().max(300).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Supplier name is required.' });
      return;
    }
    const d = parsed.data;
    const r = db
      .prepare(`INSERT INTO suppliers (name, contact_person, phone, email, notes) VALUES (?, ?, ?, ?, ?)`)
      .run(d.name, d.contact_person, d.phone, d.email, d.notes);
    res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  router.get('/inventory/logs', requirePermission(db, 'products:manage'), (_req, res) => {
    const logs = db
      .prepare(
        `SELECT l.*, p.name as product_name, p.sku, u.name as actor_name
         FROM inventory_logs l
         JOIN products p ON p.id = l.product_id
         LEFT JOIN users u ON u.id = l.actor_id
         ORDER BY l.created_at DESC LIMIT 100`
      )
      .all();
    res.json({ logs });
  });

  router.post('/inventory/adjust', requirePermission(db, 'products:manage'), (req, res) => {
    const productId = Number(req.body?.product_id);
    const delta = Number(req.body?.change_qty);
    const reason = String(req.body?.reason || 'manual_adjustment').slice(0, 120);
    if (!productId || Number.isNaN(delta) || delta === 0) {
      res.status(400).json({ error: 'Valid product and non-zero quantity change required.' });
      return;
    }
    const prod = db.prepare(`SELECT id, stock_qty FROM products WHERE id = ?`).get(productId) as
      | { id: number; stock_qty: number }
      | undefined;
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const nextQty = Math.max(0, prod.stock_qty + delta);
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?`).run(
        nextQty,
        productId
      );
      db.prepare(
        `INSERT INTO inventory_logs (product_id, change_qty, previous_qty, new_qty, reason, actor_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(productId, delta, prod.stock_qty, nextQty, reason, req.auth!.user.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ ok: true, newQty: nextQty });
  });

  router.get('/notifications', requirePermission(db, 'crm:manage'), (_req, res) => {
    const logs = db.prepare(`SELECT * FROM notification_logs ORDER BY created_at DESC LIMIT 100`).all();
    res.json({ notifications: logs });
  });

  return router;
}
