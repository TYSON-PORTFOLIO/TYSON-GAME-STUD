import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { initDatabase, type AppPaths } from './db/database.js';
import { createAuthMiddleware, createRateLimiter } from './middleware/security.js';
import { createAuthRouter } from './routes/auth.js';
import { createPublicRouter } from './routes/public.js';
import { createCommerceRouter } from './routes/commerce.js';
import { createAdminRouter } from './routes/admin.js';

export interface AppInstance {
  app: express.Express;
  db: DatabaseSync;
  paths: AppPaths;
}

export function createApp(options?: {
  dbPath?: string;
  storagePath?: string;
}): AppInstance {
  const { db, paths } = initDatabase(options?.dbPath, options?.storagePath);
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const reqId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
    res.setHeader('x-request-id', reqId);
    next();
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'self'"],
          baseUri: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Global API rate limiting
  const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 240,
    keyPrefix: 'api_global',
    db,
  });
  app.use('/api', apiLimiter);

  // Attach authenticated session context if cookie present
  app.use(createAuthMiddleware(db));

  // Public uploaded media assets (logos, UPI QR, previews) with tracked fallback for default QR
  app.use('/uploads', express.static(paths.publicUploadsDir, { maxAge: '7d' }));
  app.get('/uploads/owner-upi-qr.png', (_req, res, next) => {
    const fallbackQr = path.resolve('public', 'assets', 'owner-upi-qr.png');
    if (fs.existsSync(fallbackQr)) {
      res.sendFile(fallbackQr);
      return;
    }
    next();
  });

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    try {
      const row = db.prepare('SELECT 1 as ok').get() as { ok: number };
      res.json({ status: 'healthy', database: row.ok === 1 ? 'connected' : 'error' });
    } catch {
      res.status(500).json({ status: 'unhealthy' });
    }
  });

  // Dynamic SEO Sitemap & Robots
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: /sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (_req, res) => {
    const seoRow = db.prepare(`SELECT value_json FROM settings WHERE key = 'seo'`).get() as
      | { value_json: string }
      | undefined;
    const base =
      (seoRow ? JSON.parse(seoRow.value_json).canonicalBase : '') || 'https://www.tyson.com';
    const cleanBase = base.replace(/\/+$/, '');
    const products = db
      .prepare(
        `SELECT slug, updated_at FROM products WHERE is_active = 1 AND is_hidden = 0 AND status IN ('published','out_of_stock','coming_soon')`
      )
      .all() as Array<{ slug: string; updated_at: string }>;

    const staticUrls = [
      '/',
      '/products',
      '/categories',
      '/services',
      '/gallery',
      '/customize',
      '/testimonials',
      '/faq',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/refund-policy',
      '/shipping-policy',
    ];

    const urlTags = [
      ...staticUrls.map((u) => `<url><loc>${cleanBase}${u}</loc></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${cleanBase}/products/${p.slug}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`
      ),
    ].join('');

    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlTags}</urlset>`);
  });

  // Public studio product assets fallback
  const publicAssetsDir = path.resolve('public', 'assets');
  if (fs.existsSync(publicAssetsDir)) {
    app.use('/assets', express.static(publicAssetsDir, { maxAge: '7d' }));
  }

  // API Routers
  const publicRouter = createPublicRouter(db);
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/public', publicRouter);
  // V3.2 Standard REST aliases
  app.use('/api', publicRouter);
  app.use('/api', createCommerceRouter(db, paths));
  app.use('/api/admin', createAdminRouter(db, paths));

  // Production static SPA serving when dist/ exists
  const distDir = path.resolve('dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Safe error handler (never leaks stack traces to clients)
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    const status = message.includes('Unsupported') || message.includes('Only PNG') ? 400 : 500;
    res.status(status).json({ error: status === 400 ? message : 'Internal server error.' });
  });

  return { app, db, paths };
}
