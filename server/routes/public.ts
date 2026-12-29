import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { createRateLimiter, getClientIp, recordAudit } from '../middleware/security.js';

function getSettingJson<T>(db: DatabaseSync, key: string, fallback: T): T {
  const row = db.prepare(`SELECT value_json FROM settings WHERE key = ?`).get(key) as
    | { value_json: string }
    | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().max(30).optional().default(''),
  whatsapp: z.string().trim().max(30).optional().default(''),
  interestType: z.enum(['general', 'product', 'service', 'customization']).optional().default('general'),
  interestRef: z.string().trim().max(150).optional().default(''),
  message: z.string().trim().min(5).max(2000),
  source: z.string().trim().max(50).optional().default('website_contact'),
});

export function createPublicRouter(db: DatabaseSync): Router {
  const router = Router();

  const publicWriteLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 40,
    keyPrefix: 'public_write',
    db,
  });

  router.get('/bootstrap', (_req, res) => {
    const brand = getSettingJson(db, 'brand', {});
    const paymentRaw = getSettingJson<Record<string, unknown>>(db, 'payment', {});
    const modules = getSettingJson(db, 'modules', {});
    const policies = getSettingJson(db, 'policies', {});
    const seo = getSettingJson(db, 'seo', {});

    // Expose ONLY safe public payment display fields
    const payment = {
      manualUpiEnabled: Boolean(paymentRaw.manualUpiEnabled),
      upiId: String(paymentRaw.upiId || ''),
      upiDisplayName: String(paymentRaw.upiDisplayName || 'DEVELOP WITH AMAN'),
      upiQrUrl: String(paymentRaw.upiQrUrl || ''),
      upiInstructions: String(paymentRaw.upiInstructions || ''),
      invoiceAdvanceEnabled: Boolean(paymentRaw.invoiceAdvanceEnabled),
      codEnabled: Boolean(paymentRaw.codEnabled),
      gatewayEnabled: Boolean(paymentRaw.gatewayEnabled && process.env.PAYMENT_GATEWAY_KEY_ID),
      gatewayProvider: paymentRaw.gatewayEnabled ? String(paymentRaw.gatewayProvider || '') : '',
    };

    const categories = db
      .prepare(
        `SELECT c.id, c.name, c.slug, c.parent_id, c.description, c.sort_order,
                COUNT(p.id) as product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
           AND p.is_active = 1 AND p.is_hidden = 0
           AND p.status IN ('published', 'out_of_stock', 'coming_soon')
           AND (p.publish_at IS NULL OR p.publish_at <= datetime('now'))
         WHERE c.is_visible = 1
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.id ASC`
      )
      .all();

    res.json({ brand, payment, modules, policies, seo, categories });
  });

  router.get('/categories', (_req, res) => {
    const categories = db
      .prepare(
        `SELECT c.id, c.name, c.slug, c.parent_id, c.description, c.sort_order,
                COUNT(p.id) as product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
           AND p.is_active = 1 AND p.is_hidden = 0
           AND p.status IN ('published', 'out_of_stock', 'coming_soon')
         WHERE c.is_visible = 1
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.id ASC`
      )
      .all();
    res.json({ categories });
  });

  router.get('/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      res.json({ products: [], services: [], categories: [] });
      return;
    }
    const like = `%${q}%`;
    const products = db
      .prepare(
        `SELECT id, name, slug, sku, price_inr, sale_price_inr, image_url, status
         FROM products
         WHERE is_active = 1 AND is_hidden = 0 AND status IN ('published', 'out_of_stock', 'coming_soon')
           AND (LOWER(name) LIKE ? OR LOWER(short_description) LIKE ? OR LOWER(sku) LIKE ?)
         LIMIT 6`
      )
      .all(like, like, like);
    const services = db
      .prepare(
        `SELECT id, name, slug, price_inr, duration_label
         FROM services
         WHERE is_published = 1 AND (LOWER(name) LIKE ? OR LOWER(short_description) LIKE ?)
         LIMIT 4`
      )
      .all(like, like);
    const categories = db
      .prepare(
        `SELECT id, name, slug FROM categories WHERE is_visible = 1 AND LOWER(name) LIKE ? LIMIT 4`
      )
      .all(like);
    res.json({ products, services, categories });
  });

  router.get('/products', (req, res) => {
    const search = String(req.query.q || '').trim().toLowerCase();
    const categorySlug = String(req.query.category || '').trim();
    const featuredOnly = req.query.featured === '1';
    const inStockOnly = req.query.inStock === '1';
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const minRating = req.query.minRating ? Number(req.query.minRating) : null;
    const sort = String(req.query.sort || 'featured');

    const rows = db
      .prepare(
        `SELECT
          p.id, p.sku, p.name, p.slug, p.short_description, p.description, p.specifications_json,
          p.category_id, c.name as category_name, c.slug as category_slug,
          p.product_type, p.price_inr, p.sale_price_inr, p.discount_percent, p.tax_percent,
          p.status, p.is_featured, p.min_qty, p.max_qty, p.stock_qty,
          p.download_limit, p.access_expiry_days, p.preview_color, p.version, p.image_url,
          p.brand, p.weight_label, p.mrp_inr, p.created_at,
          COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id AND r.is_approved = 1), 0) as avg_rating,
          (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.is_approved = 1) as review_count,
          COALESCE((SELECT SUM(oi.quantity) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.item_id = p.id AND o.payment_status = 'paid'), 0) as sold_count
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.is_active = 1
           AND p.is_hidden = 0
           AND p.status IN ('published', 'out_of_stock', 'coming_soon')
           AND (p.publish_at IS NULL OR p.publish_at <= datetime('now'))
           AND (p.category_id IS NULL OR c.is_visible = 1)
         ORDER BY p.is_featured DESC, p.id DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows.filter((p) => {
      if (featuredOnly && !p.is_featured) return false;
      if (categorySlug && p.category_slug !== categorySlug) return false;
      if (inStockOnly && (p.status !== 'published' || Number(p.stock_qty) <= 0)) return false;
      const eff = Number(p.sale_price_inr ?? p.price_inr);
      if (minPrice !== null && !Number.isNaN(minPrice) && eff < minPrice) return false;
      if (maxPrice !== null && !Number.isNaN(maxPrice) && eff > maxPrice) return false;
      if (minRating !== null && !Number.isNaN(minRating) && Number(p.avg_rating || 0) < minRating) return false;
      if (search) {
        const hay = `${p.name} ${p.short_description} ${p.sku} ${p.category_name || ''} ${p.brand || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sort === 'price_asc') {
      filtered.sort(
        (a, b) =>
          Number(a.sale_price_inr ?? a.price_inr) - Number(b.sale_price_inr ?? b.price_inr)
      );
    } else if (sort === 'price_desc') {
      filtered.sort(
        (a, b) =>
          Number(b.sale_price_inr ?? b.price_inr) - Number(a.sale_price_inr ?? a.price_inr)
      );
    } else if (sort === 'newest') {
      filtered.sort((a, b) => Number(b.id) - Number(a.id));
    } else if (sort === 'popularity') {
      filtered.sort((a, b) => Number(b.sold_count || 0) - Number(a.sold_count || 0));
    } else if (sort === 'rating') {
      filtered.sort((a, b) => Number(b.avg_rating || 0) - Number(a.avg_rating || 0));
    }

    res.json({ products: filtered });
  });

  router.get('/products/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const product = db
      .prepare(
        `SELECT
          p.id, p.sku, p.name, p.slug, p.short_description, p.description, p.specifications_json,
          p.category_id, c.name as category_name, c.slug as category_slug,
          p.product_type, p.price_inr, p.sale_price_inr, p.discount_percent, p.tax_percent,
          p.status, p.is_featured, p.min_qty, p.max_qty, p.stock_qty,
          p.download_limit, p.access_expiry_days, p.preview_color, p.version, p.image_url,
          p.digital_file_name, p.digital_file_size, p.created_at
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.slug = ?
           AND p.is_active = 1
           AND p.is_hidden = 0
           AND p.status IN ('published', 'out_of_stock', 'coming_soon')
           AND (p.publish_at IS NULL OR p.publish_at <= datetime('now'))
           AND (p.category_id IS NULL OR c.is_visible = 1)`
      )
      .get(slug) as Record<string, unknown> | undefined;

    if (!product) {
      res.status(404).json({ error: 'Product not found or currently unavailable.' });
      return;
    }

    let bundleItems: unknown[] = [];
    if (product.product_type === 'bundle') {
      bundleItems = db
        .prepare(
          `SELECT p.id, p.name, p.slug, p.version, p.price_inr, b.quantity
           FROM product_bundle_items b
           JOIN products p ON p.id = b.child_product_id
           WHERE b.bundle_product_id = ? AND p.is_active = 1 AND p.is_hidden = 0`
        )
        .all(Number(product.id));
    }

    const variants = db
      .prepare(
        `SELECT id, name, sku_suffix, price_delta_inr, stock_qty, is_default
         FROM product_variants WHERE product_id = ? ORDER BY is_default DESC, id ASC`
      )
      .all(Number(product.id));

    const images = db
      .prepare(
        `SELECT id, image_url, angle_label, alt_text, sort_order
         FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC`
      )
      .all(Number(product.id));

    const reviews = db
      .prepare(
        `SELECT id, customer_name, rating, comment, is_verified_purchase, created_at
         FROM reviews WHERE product_id = ? AND is_approved = 1 ORDER BY created_at DESC LIMIT 20`
      )
      .all(Number(product.id));

    const relatedProducts = db
      .prepare(
        `SELECT id, sku, name, slug, short_description, price_inr, sale_price_inr,
                tax_percent, status, preview_color, version, image_url
         FROM products
         WHERE id != ? AND is_active = 1 AND is_hidden = 0 AND status = 'published'
         ORDER BY CASE WHEN category_id = ? THEN 0 ELSE 1 END, is_featured DESC
         LIMIT 3`
      )
      .all(Number(product.id), product.category_id ? Number(product.category_id) : 0);

    res.json({ product, bundleItems, variants, images, reviews, relatedProducts });
  });

  router.get('/services', (_req, res) => {
    const services = db
      .prepare(
        `SELECT id, name, slug, short_description, description, deliverables_json,
                price_inr, duration_label, is_featured, sort_order
         FROM services
         WHERE is_published = 1
         ORDER BY sort_order ASC, id ASC`
      )
      .all();
    res.json({ services });
  });

  const handleLeadCreate = (req: import('express').Request, res: import('express').Response) => {
    const parsed = leadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required fields.' });
      return;
    }

    const d = parsed.data;
    const customerId = req.auth?.user.id ?? null;

    const result = db
      .prepare(
        `INSERT INTO leads (
          customer_id, name, email, phone, whatsapp, source, stage,
          interest_type, interest_ref, message
        ) VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?)`
      )
      .run(
        customerId,
        d.name,
        d.email.toLowerCase(),
        d.phone,
        d.whatsapp || d.phone,
        d.source,
        d.interestType,
        d.interestRef,
        d.message
      );

    recordAudit(db, {
      actorId: customerId,
      actorEmail: d.email.toLowerCase(),
      actorRole: req.auth?.user.roleSlug || 'visitor',
      action: 'lead_submitted',
      entityType: 'lead',
      entityId: Number(result.lastInsertRowid),
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      ok: true,
      leadId: Number(result.lastInsertRowid),
      message: 'Enquiry received. Our team will contact you shortly via email or WhatsApp.',
    });
  };

  router.post('/leads', publicWriteLimiter, handleLeadCreate);
  router.post('/enquiries', publicWriteLimiter, handleLeadCreate);

  router.post('/newsletter', publicWriteLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const consent = Boolean(req.body?.consent);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!consent) {
      res.status(400).json({ error: 'Please check the consent box to subscribe.' });
      return;
    }
    db.prepare(
      `INSERT INTO newsletter_subscribers (email, consent_given, consent_at, status)
       VALUES (?, 1, datetime('now'), 'active')
       ON CONFLICT(email) DO UPDATE SET consent_given = 1, status = 'active', consent_at = datetime('now')`
    ).run(email);
    res.status(201).json({ ok: true, message: 'Subscribed to DEVELOP WITH AMAN updates.' });
  });

  router.get('/reviews', (_req, res) => {
    const reviews = db
      .prepare(
        `SELECT r.id, r.product_id, p.name as product_name, p.slug as product_slug,
                r.customer_name, r.rating, r.comment, r.is_verified_purchase, r.created_at
         FROM reviews r
         JOIN products p ON p.id = r.product_id
         WHERE r.is_approved = 1
         ORDER BY r.created_at DESC LIMIT 50`
      )
      .all();
    res.json({ reviews });
  });

  router.post('/coupons/validate', publicWriteLimiter, (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code) {
      res.status(400).json({ error: 'Enter a coupon code.' });
      return;
    }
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

    if (!coupon) {
      res.status(404).json({ error: 'Invalid or inactive coupon code.' });
      return;
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (coupon.used_count >= coupon.max_uses) {
      res.status(400).json({ error: 'This coupon has reached its usage limit.' });
      return;
    }
    if (subtotal < coupon.min_order_inr) {
      res.status(400).json({
        error: `Minimum order of ₹${coupon.min_order_inr} required for coupon ${coupon.code}.`,
      });
      return;
    }

    const discountInr =
      coupon.discount_type === 'percent'
        ? Number(((subtotal * coupon.discount_value) / 100).toFixed(2))
        : Math.min(subtotal, coupon.discount_value);

    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discount_type,
      discountValue: coupon.discount_value,
      discountInr,
    });
  });

  // Grounded AI Business Assistant (reads only live authorized catalog & brand settings)
  router.post('/assistant', publicWriteLimiter, (req, res) => {
    const query = String(req.body?.message || '').trim();
    if (!query || query.length > 500) {
      res.status(400).json({ error: 'Please ask a concise question (under 500 characters).' });
      return;
    }

    const q = query.toLowerCase();
    const brand = getSettingJson<Record<string, string>>(db, 'brand', {});
    const payment = getSettingJson<Record<string, unknown>>(db, 'payment', {});
    const policies = getSettingJson<Record<string, string>>(db, 'policies', {});

    const products = db
      .prepare(
        `SELECT name, slug, short_description, price_inr, sale_price_inr, status, product_type
         FROM products
         WHERE is_active = 1 AND is_hidden = 0 AND status IN ('published', 'out_of_stock', 'coming_soon')`
      )
      .all() as Array<{
      name: string;
      slug: string;
      short_description: string;
      price_inr: number;
      sale_price_inr: number | null;
      status: string;
      product_type: string;
    }>;

    const services = db
      .prepare(
        `SELECT name, price_inr, duration_label, short_description
         FROM services WHERE is_published = 1`
      )
      .all() as Array<{
      name: string;
      price_inr: number;
      duration_label: string;
      short_description: string;
    }>;

    // Match specific product or service mentioned
    const matchedProducts = products.filter(
      (p) => q.includes(p.name.toLowerCase()) || p.name.toLowerCase().split(' ').some((w) => w.length > 4 && q.includes(w))
    );
    const matchedServices = services.filter(
      (s) => q.includes(s.name.toLowerCase()) || s.name.toLowerCase().split(' ').some((w) => w.length > 4 && q.includes(w))
    );

    const lines: string[] = [];

    const wantsContact = q.includes('contact') || q.includes('phone') || q.includes('whatsapp') || q.includes('address') || q.includes('email') || q.includes('telegram') || q.includes('youtube');
    const wantsPayment = q.includes('upi') || q.includes('pay') || q.includes('checkout') || q.includes('payment');

    if (wantsContact) {
      lines.push(
        `Verified contact channels for ${brand.brandName || 'DEVELOP WITH AMAN'}:`,
        `• Location: ${brand.address || 'PATNA MARINDRIVE'}`,
        `• Phone / WhatsApp: ${brand.whatsappNumber || '+9180920433236'}`,
        `• Email: ${brand.businessEmail || 'tysonowner26@gmail.com'}`,
        `• Telegram: ${brand.telegramUrl || 'https://t.me/pluginxpertcode'}`,
        `• YouTube: ${brand.youtubeMainUrl || 'https://www.youtube.com/@DEVELOPWITHAMAN'}`
      );
    }
    if (wantsPayment) {
      const modes: string[] = [];
      if (payment.manualUpiEnabled) {
        modes.push(
          payment.upiId
            ? `Manual UPI (UPI ID: ${String(payment.upiId)} — submit UTR for owner verification)`
            : `Manual UPI (awaiting owner UPI ID configuration in Admin)`
        );
      }
      if (payment.invoiceAdvanceEnabled) {
        modes.push('Invoice / Advance Request');
      }
      if (payment.codEnabled) {
        modes.push('Cash on Delivery (COD)');
      }
      if (payment.gatewayEnabled) {
        modes.push('Online Payment Gateway');
      }
      lines.push(
        `Enabled payment methods: ${modes.length ? modes.join(', ') : 'None configured yet'}.`,
        `Note: Digital product downloads unlock after authorized payment verification.`
      );
    }
    if (!wantsContact && !wantsPayment) {
      if (q.includes('refund') || q.includes('policy') || q.includes('privacy') || q.includes('terms') || q.includes('delivery') || q.includes('download')) {
        lines.push(
          `Delivery & Policy Summary:`,
          `• Digital Delivery: ${policies.shippingSummary || 'Delivered via your Customer Account after payment verification.'}`,
          `• Refunds: ${policies.refundSummary || 'Applies to duplicate payments or unresolved technical defects within 7 days.'}`
        );
      } else if (matchedProducts.length > 0) {
        lines.push(`Matching live products in our catalog:`);
        for (const p of matchedProducts.slice(0, 3)) {
          const effPrice = p.sale_price_inr ?? p.price_inr;
          lines.push(`• ${p.name} — ₹${effPrice} (${p.status.replace('_', ' ')}): ${p.short_description}`);
        }
      } else if (matchedServices.length > 0) {
        lines.push(`Matching live services:`);
        for (const s of matchedServices.slice(0, 3)) {
          lines.push(`• ${s.name} — ₹${s.price_inr} (${s.duration_label}): ${s.short_description}`);
        }
      } else if (q.includes('product') || q.includes('price') || q.includes('catalog') || q.includes('kit') || q.includes('plugin') || q.includes('bundle')) {
        lines.push(`We currently have ${products.length} published digital offerings:`);
        for (const p of products.slice(0, 5)) {
          const effPrice = p.sale_price_inr ?? p.price_inr;
          lines.push(`• ${p.name} — ₹${effPrice} [${p.status}]`);
        }
      } else if (q.includes('service') || q.includes('custom') || q.includes('build')) {
        lines.push(`Available engineering services (${services.length}):`);
        for (const s of services) {
          lines.push(`• ${s.name} — ₹${s.price_inr} (${s.duration_label})`);
        }
        lines.push(`You can also request tailored website/plugin changes in our Customization Portal (/customize).`);
      } else {
        lines.push(
          `Welcome to ${brand.brandName || 'DEVELOP WITH AMAN'} (${brand.businessCategory || 'ECONOMIC'} ${brand.brandDescription || 'DIGITAL PRODUCT'}).`,
          `I can answer verified questions about our ${products.length} live digital products, ${services.length} services, payment/UPI verification, policies, or contact details.`,
          `For specific custom requirements or order-specific help, please message us on WhatsApp (${brand.whatsappNumber || '+9180920433236'}) or open a Support Ticket in your Customer Account.`
        );
      }
    }

    res.json({
      reply: lines.join('\n'),
      groundedSourceCount: products.length + services.length,
    });
  });

  return router;
}
