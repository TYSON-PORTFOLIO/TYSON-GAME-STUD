import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA_SQL } from './schema.js';
import { hashPassword } from '../security/crypto.js';

export const ALL_PERMISSIONS = [
  'dashboard:view',
  'products:manage',
  'services:manage',
  'orders:manage',
  'payments:verify',
  'refunds:process',
  'finance:manage',
  'crm:manage',
  'tickets:manage',
  'customizations:manage',
  'coupons:manage',
  'settings:manage',
  'users:manage',
  'roles:manage',
  'security:view',
  'backups:manage',
  'reports:view',
  'media:manage',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number] | '*';

const DEFAULT_BRAND_SETTINGS = {
  brandName: 'DEVELOP WITH AMAN',
  businessName: 'DEVELOP WITH AMAN',
  tagline: 'Economic Digital Products, Code Plugins & Engineering Solutions',
  brandDescription: 'DIGITAL PRODUCT',
  businessCategory: 'ECONOMIC',
  address: 'PATNA MARINDRIVE',
  contactNumber: '+9180920433236',
  whatsappNumber: '+9180920433236',
  email: 'tysonowner26@gmail.com',
  businessEmail: 'tysonowner26@gmail.com',
  websiteUrl: 'https://www.tyson.com',
  youtubeMainUrl: 'https://www.youtube.com/@DEVELOPWITHAMAN',
  youtubeSecondaryUrl: 'https://youtube.com/@makewithaman-w7r?si=wwC6kDo0jn5BLT2_',
  telegramUrl: 'https://t.me/pluginxpertcode',
  logoUrl: '',
  colors: {
    primary: '#77BEFF',
    secondary: '#3663D8',
    accent: '#00D1FF',
    surface: '#000000',
  },
  hero: {
    badge: 'ECONOMIC DIGITAL COMMERCE • PATNA MARINDRIVE',
    headline: 'High-Value Digital Products Built for Speed & Scale',
    subheadline:
      'Production-ready code plugins, automation kits, UI systems, and custom engineering services from DEVELOP WITH AMAN — priced economically for builders and growing businesses.',
    primaryCta: 'Explore Digital Products',
    secondaryCta: 'Request Custom Build',
  },
  announcementBar: 'Economic Digital Products & Custom Engineering • Patna Marine Drive Studio • Instant License Vault',
  promoBanner: {
    enabled: true,
    badge: 'ECONOMIC BUILDER OFFER',
    title: 'Save 10% on Economic Digital Kits & Bundles',
    subtitle: 'Use verified promo code AMAN10 on orders ₹499+ for instant license key issuance after UPI verification.',
    ctaLabel: 'Shop Digital Catalog',
    ctaLink: '/products',
  },
};

const DEFAULT_PAYMENT_SETTINGS = {
  manualUpiEnabled: true,
  upiId: '8092043236@ybl',
  upiDisplayName: 'DEVELOP WITH AMAN',
  upiQrUrl: '/uploads/owner-upi-qr.png',
  upiInstructions:
    'Pay the exact order total to the verified UPI ID or QR above, enter your 12-digit UTR / Transaction Reference, and optionally attach a screenshot. Access unlocks after authorized payment verification.',
  invoiceAdvanceEnabled: true,
  codEnabled: false,
  gatewayEnabled: false,
  gatewayProvider: '',
};

const DEFAULT_MODULE_SETTINGS = {
  products: true,
  services: true,
  crm: true,
  orders: true,
  projects: true,
  shipping: true,
  inventory: true,
  customizationPortal: true,
  supportTickets: true,
  coupons: true,
  aiAssistant: true,
  analytics: true,
};

const DEFAULT_POLICY_SETTINGS = {
  privacySummary:
    'DEVELOP WITH AMAN collects only essential contact, account, and order verification details required to deliver licensed digital products, services, and customer support. Customer data is never sold to third parties.',
  termsSummary:
    'All digital products are licensed per purchase terms. Redistribution, unauthorized resale, or sharing of private download links or license keys is prohibited.',
  refundSummary:
    'Because digital products grant immediate access to downloadable source code and assets upon verification, refunds apply only to verified duplicate payments or unresolved technical defects reported within 7 days.',
  shippingSummary:
    'Digital products are delivered electronically through your secure Customer Account after payment verification. Custom service deliverables follow agreed milestone schedules.',
};

const DEFAULT_SEO_SETTINGS = {
  metaTitle: 'DEVELOP WITH AMAN — Economic Digital Products, Plugins & Web Studio',
  metaDescription:
    'Shop economic digital products, developer plugins, automation kits, and request custom web & software builds from DEVELOP WITH AMAN (Patna Marine Drive).',
  canonicalBase: 'https://www.tyson.com',
};

export interface AppPaths {
  dbPath: string;
  storageRoot: string;
  digitalProductsDir: string;
  paymentProofsDir: string;
  customRefsDir: string;
  publicUploadsDir: string;
  backupsDir: string;
}

export function resolvePaths(customDbPath?: string, customStoragePath?: string): AppPaths {
  const dbPath = path.resolve(customDbPath || process.env.DB_PATH || './data/aman_business_os.db');
  const storageRoot = path.resolve(customStoragePath || process.env.STORAGE_PATH || './storage');
  return {
    dbPath,
    storageRoot,
    digitalProductsDir: path.join(storageRoot, 'private', 'digital-products'),
    paymentProofsDir: path.join(storageRoot, 'private', 'payment-proofs'),
    customRefsDir: path.join(storageRoot, 'private', 'custom-refs'),
    publicUploadsDir: path.join(storageRoot, 'public', 'uploads'),
    backupsDir: path.join(storageRoot, 'backups'),
  };
}

export function initDatabase(customDbPath?: string, customStoragePath?: string): {
  db: DatabaseSync;
  paths: AppPaths;
} {
  const paths = resolvePaths(customDbPath, customStoragePath);
  for (const dir of [
    path.dirname(paths.dbPath),
    paths.digitalProductsDir,
    paths.paymentProofsDir,
    paths.customRefsDir,
    paths.publicUploadsDir,
    paths.backupsDir,
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(paths.dbPath);
  db.exec(SCHEMA_SQL);
  applySchemaUpgrades(db);

  seedInitialData(db, paths);
  return { db, paths };
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function applySchemaUpgrades(db: DatabaseSync) {
  ensureColumn(db, 'orders', 'shipping_address', "TEXT DEFAULT ''");
  ensureColumn(db, 'orders', 'delivery_method', "TEXT DEFAULT 'digital_instant'");
  ensureColumn(db, 'orders', 'shipping_stage', "TEXT DEFAULT 'order_placed'");
  ensureColumn(db, 'orders', 'courier_name', "TEXT DEFAULT ''");
  ensureColumn(db, 'orders', 'tracking_number', "TEXT DEFAULT ''");
  ensureColumn(db, 'orders', 'tracking_url', "TEXT DEFAULT ''");
  ensureColumn(db, 'orders', 'estimated_delivery', "TEXT DEFAULT ''");
  ensureColumn(db, 'order_items', 'variant_name', "TEXT DEFAULT ''");
  ensureColumn(db, 'products', 'brand', "TEXT DEFAULT 'DEVELOP WITH AMAN'");
  ensureColumn(db, 'products', 'barcode', "TEXT DEFAULT ''");
  ensureColumn(db, 'products', 'weight_label', "TEXT DEFAULT 'Digital'");
  ensureColumn(db, 'products', 'mrp_inr', 'REAL DEFAULT 0');
  ensureColumn(db, 'users', 'whatsapp_opt_in', 'INTEGER NOT NULL DEFAULT 1');

  // Upgrade existing orders table CHECK constraint to allow 'cod' safely if needed
  const ddlRow = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'`)
    .get() as { sql: string } | undefined;
  if (ddlRow && !ddlRow.sql.includes("'cod'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE orders_v32 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT NOT NULL UNIQUE,
        customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_phone TEXT NOT NULL DEFAULT '',
        subtotal_inr REAL NOT NULL,
        discount_inr REAL NOT NULL DEFAULT 0,
        tax_inr REAL NOT NULL DEFAULT 0,
        total_inr REAL NOT NULL,
        coupon_code TEXT DEFAULT '',
        payment_method TEXT NOT NULL CHECK (payment_method IN ('manual_upi', 'invoice_advance', 'cod', 'gateway')),
        payment_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (payment_status IN ('unpaid', 'pending_verification', 'paid', 'failed', 'refunded')),
        order_status TEXT NOT NULL DEFAULT 'received' CHECK (order_status IN ('received', 'processing', 'delivered', 'cancelled', 'refunded')),
        utr_number TEXT DEFAULT '',
        payment_proof_path TEXT DEFAULT '',
        payment_verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        payment_verified_at TEXT,
        invoice_number TEXT NOT NULL UNIQUE,
        notes TEXT DEFAULT '',
        shipping_address TEXT DEFAULT '',
        delivery_method TEXT DEFAULT 'digital_instant',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO orders_v32 (
        id, order_number, customer_id, customer_name, customer_email, customer_phone,
        subtotal_inr, discount_inr, tax_inr, total_inr, coupon_code,
        payment_method, payment_status, order_status, utr_number, payment_proof_path,
        payment_verified_by, payment_verified_at, invoice_number, notes,
        shipping_address, delivery_method, created_at, updated_at
      )
      SELECT
        id, order_number, customer_id, customer_name, customer_email, customer_phone,
        subtotal_inr, discount_inr, tax_inr, total_inr, coupon_code,
        payment_method, payment_status, order_status, utr_number, payment_proof_path,
        payment_verified_by, payment_verified_at, invoice_number, notes,
        COALESCE(shipping_address, ''), COALESCE(delivery_method, 'digital_instant'), created_at, updated_at
      FROM orders;
      DROP TABLE orders;
      ALTER TABLE orders_v32 RENAME TO orders;
      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_unique_utr ON orders(utr_number) WHERE utr_number IS NOT NULL AND utr_number != '';
      CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at);
      COMMIT;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function seedInitialData(db: DatabaseSync, paths: AppPaths) {
  // 1. Seed default settings if absent
  const upsertSetting = db.prepare(
    `INSERT OR IGNORE INTO settings (key, value_json, is_published) VALUES (?, ?, 1)`
  );
  upsertSetting.run('brand', JSON.stringify(DEFAULT_BRAND_SETTINGS));
  upsertSetting.run('payment', JSON.stringify(DEFAULT_PAYMENT_SETTINGS));
  upsertSetting.run('modules', JSON.stringify(DEFAULT_MODULE_SETTINGS));
  upsertSetting.run('policies', JSON.stringify(DEFAULT_POLICY_SETTINGS));
  upsertSetting.run('seo', JSON.stringify(DEFAULT_SEO_SETTINGS));

  // 2. Seed RBAC roles
  const roleCount = (db.prepare(`SELECT COUNT(*) as c FROM roles`).get() as { c: number }).c;
  if (roleCount === 0) {
    const insertRole = db.prepare(
      `INSERT INTO roles (name, slug, description, permissions_json, is_system) VALUES (?, ?, ?, ?, 1)`
    );
    insertRole.run('Business Owner', 'owner', 'Full unrestricted business ownership and security control', JSON.stringify(['*']));
    insertRole.run('Super Administrator', 'super_admin', 'Full system administration and configuration', JSON.stringify(['*']));
    insertRole.run(
      'Administrator',
      'admin',
      'Day-to-day website, product, order, and CRM administration',
      JSON.stringify([
        'dashboard:view',
        'products:manage',
        'services:manage',
        'orders:manage',
        'payments:verify',
        'crm:manage',
        'tickets:manage',
        'customizations:manage',
        'coupons:manage',
        'settings:manage',
        'reports:view',
        'media:manage',
      ])
    );
    insertRole.run(
      'Product Manager',
      'product_manager',
      'Manage digital products, bundles, selling controls, and categories',
      JSON.stringify(['dashboard:view', 'products:manage', 'services:manage', 'media:manage'])
    );
    insertRole.run(
      'Sales & CRM Manager',
      'sales_manager',
      'Manage leads, customer pipelines, quotes, and coupons',
      JSON.stringify(['dashboard:view', 'crm:manage', 'customizations:manage', 'coupons:manage', 'reports:view'])
    );
    insertRole.run(
      'Finance Manager',
      'finance_manager',
      'Verify UPI payments, manage refunds, expenses, and financial reports',
      JSON.stringify(['dashboard:view', 'orders:manage', 'payments:verify', 'refunds:process', 'finance:manage', 'reports:view'])
    );
    insertRole.run(
      'Customer Support',
      'support',
      'Handle support tickets, customer profiles, and order lookups',
      JSON.stringify(['dashboard:view', 'tickets:manage', 'crm:manage'])
    );
    insertRole.run('Customer', 'customer', 'Registered storefront customer account', JSON.stringify([]));
  }

  // 3. Seed Initial Owner Account ONLY if zero users exist
  const userCount = (db.prepare(`SELECT COUNT(*) as c FROM users`).get() as { c: number }).c;
  if (userCount === 0) {
    const ownerRole = db.prepare(`SELECT id FROM roles WHERE slug = 'owner'`).get() as { id: number };
    const ownerEmail = (process.env.INIT_OWNER_EMAIL || 'tysonowner26@gmail.com').toLowerCase().trim();
    const ownerPassword = process.env.INIT_OWNER_PASSWORD || 'AmanOwner@2026!ChangeMe';
    db.prepare(
      `INSERT INTO users (name, email, phone, whatsapp, segment, password_hash, role_id, status)
       VALUES (?, ?, ?, ?, 'owner', ?, ?, 'active')`
    ).run('Aman (Owner)', ownerEmail, '+9180920433236', '+9180920433236', hashPassword(ownerPassword), ownerRole.id);
  }

  // 4. Seed Categories, Starter Digital Products & Services ONLY if categories are empty
  const catCount = (db.prepare(`SELECT COUNT(*) as c FROM categories`).get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare(
      `INSERT INTO categories (name, slug, description, is_visible, sort_order) VALUES (?, ?, ?, 1, ?)`
    );
    const catPlugins = Number(insertCat.run('Code Plugins & Extensions', 'plugins', 'Production-ready plugins and developer extensions', 1).lastInsertRowid);
    const catKits = Number(insertCat.run('Economic SaaS & UI Kits', 'saas-ui-kits', 'Affordable full-stack templates and UI systems', 2).lastInsertRowid);
    const catAuto = Number(insertCat.run('Automation & Bots', 'automation-bots', 'Workflow scripts, Telegram & API automation packs', 3).lastInsertRowid);
    const catBundles = Number(insertCat.run('Economic Bundles', 'bundles', 'Multi-product bundles for maximum cost efficiency', 4).lastInsertRowid);

    // Generate authentic starter digital artifact files in private storage so downloads work immediately
    const createStarterArtifact = (filename: string, title: string, sku: string) => {
      const target = path.join(paths.digitalProductsDir, filename);
      if (!fs.existsSync(target)) {
        const content = [
          `DEVELOP WITH AMAN — Licensed Digital Product Package`,
          `Product: ${title}`,
          `SKU: ${sku}`,
          `Vendor: DEVELOP WITH AMAN (PATNA MARINDRIVE)`,
          `Support Email: tysonowner26@gmail.com | Telegram: https://t.me/pluginxpertcode`,
          `---`,
          `Quickstart Guide:`,
          `1. Verify your license key inside your Customer Account portal.`,
          `2. Extract or import the module into your workspace.`,
          `3. Contact +9180920433236 (WhatsApp) or open a Support Ticket for custom setup.`,
          ``,
        ].join('\n');
        fs.writeFileSync(target, content, 'utf8');
      }
      return {
        filePath: filename,
        fileName: filename,
        fileSize: fs.statSync(target).size,
      };
    };

    const p1File = createStarterArtifact('pluginxpert-core-kit-v1.txt', 'PluginXpert Modular Core Kit', 'DWA-PLG-001');
    const p2File = createStarterArtifact('economic-saas-starter-v2.txt', 'Economic SaaS Launchpad (Auth + Billing)', 'DWA-SAS-002');
    const p3File = createStarterArtifact('telegram-crm-bridge-v1.txt', 'Telegram & WhatsApp Lead Bridge Script', 'DWA-AUT-003');
    const p4File = createStarterArtifact('aman-all-access-bundle-v1.txt', 'Aman Economic Creator All-in-One Bundle', 'DWA-BND-004');

    const insertProd = db.prepare(`
      INSERT INTO products (
        sku, name, slug, short_description, description, specifications_json, category_id,
        product_type, price_inr, sale_price_inr, discount_percent, tax_percent,
        status, is_active, is_featured, is_hidden, min_qty, max_qty, stock_qty,
        digital_file_path, digital_file_name, digital_file_size, license_prefix,
        download_limit, access_expiry_days, preview_color, version
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, 5, 999, ?, ?, ?, ?, 5, 365, ?, ?)
    `);

    const p1Id = Number(
      insertProd.run(
        'DWA-PLG-001',
        'PluginXpert Modular Core Kit',
        'pluginxpert-modular-core-kit',
        'Lightweight plugin architecture with hook registry, role guards, and CLI generator.',
        'Built for developers who want extensible plugin ecosystems without heavy framework lock-in. Includes TypeScript hook dispatcher, permission middleware, and starter examples.',
        JSON.stringify([
          { label: 'Format', value: 'TypeScript / ESM Package' },
          { label: 'License', value: 'Single Commercial Project' },
          { label: 'Updates', value: '12 Months Included' },
        ]),
        catPlugins,
        'digital',
        799,
        499,
        38,
        18,
        'published',
        1,
        1,
        p1File.filePath,
        p1File.fileName,
        p1File.fileSize,
        'PLGX',
        '#38BDF8',
        '1.4.0'
      ).lastInsertRowid
    );

    const p2Id = Number(
      insertProd.run(
        'DWA-SAS-002',
        'Economic SaaS Launchpad Kit',
        'economic-saas-launchpad-kit',
        'Complete React + SQLite starter with RBAC auth, invoice PDF template, and clean UI.',
        'An economic, low-overhead SaaS boilerplate designed to run on a single VPS without expensive cloud database fees. Includes auth, session security, and responsive dashboard layouts.',
        JSON.stringify([
          { label: 'Stack', value: 'React 19 + Node + SQLite' },
          { label: 'Deployment', value: 'Single VPS / Docker Ready' },
          { label: 'Documentation', value: 'Step-by-Step Setup Guide' },
        ]),
        catKits,
        'digital',
        1499,
        999,
        33,
        18,
        'published',
        1,
        1,
        p2File.filePath,
        p2File.fileName,
        p2File.fileSize,
        'SAAS',
        '#6366F1',
        '2.1.0'
      ).lastInsertRowid
    );

    const p3Id = Number(
      insertProd.run(
        'DWA-AUT-003',
        'Telegram Lead & Webhook Bridge',
        'telegram-lead-webhook-bridge',
        'Route website enquiries, order alerts, and support updates directly to your Telegram channel.',
        'Clean Node.js webhook microservice with retry queue, signature verification, and structured alert formatting for small digital businesses.',
        JSON.stringify([
          { label: 'Runtime', value: 'Node.js 20+' },
          { label: 'Security', value: 'HMAC Webhook Verification' },
          { label: 'Setup Time', value: 'Under 10 Minutes' },
        ]),
        catAuto,
        'digital',
        599,
        399,
        33,
        18,
        'published',
        1,
        1,
        p3File.filePath,
        p3File.fileName,
        p3File.fileSize,
        'AUTO',
        '#10B981',
        '1.2.0'
      ).lastInsertRowid
    );

    const bundleId = Number(
      insertProd.run(
        'DWA-BND-004',
        'Economic Builder All-in-One Bundle',
        'economic-builder-bundle',
        'Includes PluginXpert Core, Economic SaaS Launchpad, and Telegram Lead Bridge at bundle savings.',
        'Best-value digital bundle combining all core DEVELOP WITH AMAN developer kits in one unified license.',
        JSON.stringify([
          { label: 'Included Kits', value: '3 Digital Products' },
          { label: 'Savings', value: 'Over 40% Bundle Value' },
          { label: 'Priority Support', value: 'Telegram + Ticket Queue' },
        ]),
        catBundles,
        'bundle',
        2897,
        1599,
        45,
        18,
        'published',
        1,
        1,
        p4File.filePath,
        p4File.fileName,
        p4File.fileSize,
        'BUND',
        '#F59E0B',
        '1.0.0'
      ).lastInsertRowid
    );

    const insertBundleItem = db.prepare(
      `INSERT INTO product_bundle_items (bundle_product_id, child_product_id, quantity) VALUES (?, ?, 1)`
    );
    insertBundleItem.run(bundleId, p1Id);
    insertBundleItem.run(bundleId, p2Id);
    insertBundleItem.run(bundleId, p3Id);

    // Seed starter Services
    const insertService = db.prepare(`
      INSERT INTO services (
        name, slug, short_description, description, deliverables_json,
        price_inr, duration_label, is_published, is_featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
    `);

    insertService.run(
      'Custom Plugin Engineering',
      'custom-plugin-engineering',
      'Bespoke plugin, extension, or API integration tailored to your existing platform.',
      'Designed by DEVELOP WITH AMAN (PluginXpertCode) for businesses needing reliable, secure custom plugins without agency overhead.',
      JSON.stringify([
        'Architecture & security review',
        'Clean documented source code',
        'Unit & integration verification',
        '7-day post-delivery bug fix support',
      ]),
      2499,
      '5–7 Business Days',
      1
    );

    insertService.run(
      'Economic Business Website & CRM Setup',
      'economic-business-website-crm',
      'Complete custom website deployment, branding setup, and owner CRM training.',
      'End-to-end setup for digital creators and local businesses wanting an affordable, high-trust web presence and admin control panel.',
      JSON.stringify([
        'Custom brand & color configuration',
        'Interactive 3D showcase customization',
        'Admin & CRM onboarding session',
        'SEO & sitemap setup guidance',
      ]),
      4999,
      '7–12 Business Days',
      2
    );

    insertService.run(
      '1-on-1 Architecture & Automation Consultation',
      'architecture-automation-consultation',
      '60-minute technical deep dive on digital product launch, automation, or security.',
      'Direct consultation via WhatsApp/Video from Patna Marine Drive studio to plan your stack, pricing, or automation pipeline.',
      JSON.stringify([
        '60-minute live strategy session',
        'Written technical action blueprint',
        'Recommended stack & cost breakdown',
      ]),
      799,
      '60 Minutes',
      3
    );

    // Seed starter Coupon
    db.prepare(
      `INSERT OR IGNORE INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, is_active)
       VALUES ('AMAN10', 'percent', 10, 499, 500, 1)`
    ).run();
  }

  // 5. Seed studio product visuals & default variants if absent
  const imgMap: Record<string, string> = {
    'pluginxpert-modular-core-kit': '/assets/products/pluginxpert-front.svg',
    'economic-saas-launchpad-kit': '/assets/products/saas-launchpad.svg',
    'telegram-lead-webhook-bridge': '/assets/products/telegram-bridge.svg',
    'economic-builder-bundle': '/assets/products/economic-bundle.svg',
  };

  for (const [slug, url] of Object.entries(imgMap)) {
    db.prepare(`UPDATE products SET image_url = ? WHERE slug = ? AND (image_url IS NULL OR image_url = '')`).run(
      url,
      slug
    );
  }

  const varCount = (db.prepare(`SELECT COUNT(*) as c FROM product_variants`).get() as { c: number }).c;
  if (varCount === 0) {
    const prods = db.prepare(`SELECT id, name FROM products`).all() as Array<{ id: number; name: string }>;
    const insVar = db.prepare(
      `INSERT INTO product_variants (product_id, name, sku_suffix, price_delta_inr, stock_qty, is_default) VALUES (?, ?, ?, ?, 999, ?)`
    );
    const insImg = db.prepare(
      `INSERT INTO product_images (product_id, image_url, angle_label, alt_text, sort_order) VALUES (?, ?, ?, ?, ?)`
    );
    for (const p of prods) {
      insVar.run(p.id, 'Single Commercial License', 'STD', 0, 1);
      insVar.run(p.id, 'Agency Multi-Project License', 'AGY', 400, 0);
      const prodFull = db.prepare(`SELECT image_url FROM products WHERE id = ?`).get(p.id) as { image_url: string };
      if (prodFull?.image_url) {
        insImg.run(p.id, prodFull.image_url, 'Studio Front View', `${p.name} Studio Preview`, 1);
        insImg.run(p.id, '/assets/products/saas-launchpad.svg', 'Architecture & Dashboard Layer', `${p.name} Architecture Layer`, 2);
      }
    }
  }
}
