import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../dist-server/app.js';
import { generateTotpCode, hashToken } from '../dist-server/security/crypto.js';

function createTempPaths() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dwa-test-'));
  return {
    root,
    dbPath: path.join(root, 'test.db'),
    storagePath: path.join(root, 'storage'),
  };
}

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
    this.csrfToken = null;
  }

  async req(method, pathname, body = null, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (this.cookies.size > 0) {
      headers['Cookie'] = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }
    if (this.csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method) && !('x-csrf-token' in headers)) {
      headers['x-csrf-token'] = this.csrfToken;
    }

    let payload;
    if (body !== null && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    } else if (body instanceof FormData) {
      payload = body;
    }

    const res = await fetch(`${this.baseUrl}${pathname}`, {
      method,
      headers,
      body: payload,
    });

    const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const sc of setCookie) {
      const [pair] = sc.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const k = pair.slice(0, eq).trim();
        const v = pair.slice(eq + 1).trim();
        if (v === '') this.cookies.delete(k);
        else this.cookies.set(k, v);
      }
    }

    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (data && typeof data === 'object' && 'csrfToken' in data && data.csrfToken) {
      this.csrfToken = data.csrfToken;
    }
    return { status: res.status, data, headers: res.headers };
  }
}

test('DEVELOP WITH AMAN — Full Security, RBAC, Selling Controls, UPI & Backup Verification', async (t) => {
  const tmp = createTempPaths();
  const { app, db } = createApp({ dbPath: tmp.dbPath, storagePath: tmp.storagePath });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  t.after(() => {
    db.close();
    server.close();
    fs.rmSync(tmp.root, { recursive: true, force: true });
  });

  const owner = new CookieClient(baseUrl);
  const customer = new CookieClient(baseUrl);
  const anon = new CookieClient(baseUrl);

  // 1. Health & Brand Bootstrap + CSP & Request ID headers
  const health = await anon.req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'connected');
  assert.ok(health.headers.get('x-request-id'));
  assert.ok(health.headers.get('content-security-policy'));

  // V3.2 REST Aliases
  const v32Prods = await anon.req('GET', '/api/products?sort=price_asc');
  assert.equal(v32Prods.status, 200);
  assert.ok(v32Prods.data.products.length >= 4);
  const v32Cats = await anon.req('GET', '/api/categories');
  assert.equal(v32Cats.status, 200);
  assert.ok(v32Cats.data.categories.length >= 4);

  const boot = await anon.req('GET', '/api/public/bootstrap');
  assert.equal(boot.status, 200);
  assert.equal(boot.data.brand.brandName, 'DEVELOP WITH AMAN');
  assert.equal(boot.data.brand.address, 'PATNA MARINDRIVE');
  assert.equal(boot.data.brand.whatsappNumber, '+9180920433236');

  // 2. Unauthenticated Admin Access Blocked
  const unauthAdmin = await anon.req('GET', '/api/admin/overview');
  assert.equal(unauthAdmin.status, 401);

  // 3. Customer Registration & Privilege Escalation Block
  const regRes = await customer.req('POST', '/api/auth/register', {
    name: '=cmd|test', // Also tests CSV formula neutralization later
    email: 'buyer@example.com',
    phone: '+919999988888',
    password: 'StrongPassword#2026',
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.data.user.roleSlug, 'customer');

  const custTryAdmin = await customer.req('GET', '/api/admin/overview');
  assert.equal(custTryAdmin.status, 403);

  // 4. Owner Login & CSRF Protection Check
  const ownerLogin = await owner.req('POST', '/api/auth/login', {
    email: 'tysonowner26@gmail.com',
    password: 'AmanOwner@2026!ChangeMe',
  });
  assert.equal(ownerLogin.status, 200);
  assert.equal(ownerLogin.data.user.roleSlug, 'owner');

  // Missing CSRF must return 403
  const missingCsrf = await owner.req(
    'POST',
    '/api/admin/coupons',
    { code: 'NOCSRF', discount_type: 'percent', discount_value: 5 },
    { 'x-csrf-token': 'invalid-csrf' }
  );
  assert.equal(missingCsrf.status, 403);

  // 5. MFA Setup, Enable & Login Verification
  const mfaSetup = await owner.req('POST', '/api/auth/mfa/setup', {});
  assert.equal(mfaSetup.status, 200);
  const code = generateTotpCode(mfaSetup.data.secret);
  const mfaEnable = await owner.req('POST', '/api/auth/mfa/enable', { code });
  assert.equal(mfaEnable.status, 200);

  const owner2 = new CookieClient(baseUrl);
  const mfaChallenge = await owner2.req('POST', '/api/auth/login', {
    email: 'tysonowner26@gmail.com',
    password: 'AmanOwner@2026!ChangeMe',
  });
  assert.equal(mfaChallenge.data.mfaRequired, true);
  const mfaPass = await owner2.req('POST', '/api/auth/login', {
    email: 'tysonowner26@gmail.com',
    password: 'AmanOwner@2026!ChangeMe',
    totpCode: generateTotpCode(mfaSetup.data.secret),
  });
  assert.equal(mfaPass.status, 200);

  // 6. Owner Configures UPI ID & Tests Manual UPI + Duplicate UTR Prevention
  const pubProds = await anon.req('GET', '/api/public/products');
  assert.ok(pubProds.data.products.length >= 3);
  const firstProd = pubProds.data.products[0];

  await owner.req('PUT', '/api/admin/settings/payment', {
    value: {
      manualUpiEnabled: true,
      upiId: 'aman@okaxis',
      upiDisplayName: 'DEVELOP WITH AMAN',
      upiQrUrl: '',
      upiInstructions: 'Submit 12-digit UTR',
      invoiceAdvanceEnabled: true,
      gatewayEnabled: false,
    },
  });

  // Customer places Manual UPI order
  const orderRes = await customer.req('POST', '/api/orders/checkout', {
    items: [{ productId: firstProd.id, quantity: 1 }],
    customerName: 'Test Buyer',
    customerPhone: '+919999988888',
    paymentMethod: 'manual_upi',
    utrNumber: 'UTR456789123456',
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.paymentStatus, 'pending_verification');

  // Duplicate UTR must be rejected with 409
  const dupUtrRes = await customer.req('POST', '/api/orders/checkout', {
    items: [{ productId: firstProd.id, quantity: 1 }],
    customerName: 'Test Buyer',
    paymentMethod: 'manual_upi',
    utrNumber: 'UTR456789123456',
  });
  assert.equal(dupUtrRes.status, 409);

  // Customer cannot download before admin verifies funds
  const custOrdersBefore = await customer.req('GET', '/api/customer/orders');
  const orderItemId = custOrdersBefore.data.orders[0].items[0].id;
  assert.equal(custOrdersBefore.data.orders[0].items[0].downloadUnlocked, false);
  const blockedDl = await customer.req('GET', `/api/customer/downloads/${orderItemId}`);
  assert.equal(blockedDl.status, 403);

  // Owner verifies payment -> Download unlocks!
  const verifyRes = await owner.req(
    'POST',
    `/api/admin/orders/${orderRes.data.order.id}/verify-payment`,
    { decision: 'approve', note: 'Credited in bank' }
  );
  assert.equal(verifyRes.status, 200);

  const allowedDl = await customer.req('GET', `/api/customer/downloads/${orderItemId}`);
  assert.equal(allowedDl.status, 200);
  assert.ok(String(allowedDl.data).includes('DEVELOP WITH AMAN'));

  // 7. Safeguarded Product Deletion & Selling Controls Enforcement
  const delBlocked = await owner.req('DELETE', `/api/admin/products/${firstProd.id}`);
  assert.equal(delBlocked.status, 409);

  const unpubRes = await owner.req(
    'PATCH',
    `/api/admin/products/${firstProd.id}/selling-control`,
    { status: 'unpublished' }
  );
  assert.equal(unpubRes.status, 200);

  const directFetchUnpub = await anon.req('GET', `/api/public/products/${firstProd.slug}`);
  assert.equal(directFetchUnpub.status, 404);

  const checkoutUnpub = await customer.req('POST', '/api/orders/checkout', {
    items: [{ productId: firstProd.id, quantity: 1 }],
    customerName: 'Test Buyer',
    paymentMethod: 'invoice_advance',
  });
  assert.equal(checkoutUnpub.status, 400);

  // 8. CRM Lead + CSV Formula Neutralization + Backup Integrity
  const leadRes = await anon.req('POST', '/api/public/leads', {
    name: 'Patna Client',
    email: 'client@patna.in',
    phone: '+918888877777',
    message: 'Need custom plugin development',
  });
  assert.equal(leadRes.status, 201);

  const csvExport = await owner.req('GET', '/api/admin/export/customers?format=csv');
  assert.equal(csvExport.status, 200);
  assert.ok(String(csvExport.data).includes("'=cmd|test"));

  const backupRes = await owner.req('POST', '/api/admin/backups/create', {});
  assert.equal(backupRes.status, 201);
  assert.equal(backupRes.data.integrityCheck, 'ok');

  // 9. Brute-Force Lockout Check
  for (let i = 0; i < 5; i++) {
    await anon.req('POST', '/api/auth/login', {
      email: 'buyer@example.com',
      password: 'WrongPassword123',
    });
  }
  const lockedRes = await anon.req('POST', '/api/auth/login', {
    email: 'buyer@example.com',
    password: 'StrongPassword#2026',
  });
  assert.equal(lockedRes.status, 429);

  // 10. V3.2 Features: Newsletter Consent, Wishlist, Verified Reviews, Order Cancel + Stock Restore, Follow-Ups & Reports
  const nlNoConsent = await anon.req('POST', '/api/public/newsletter', {
    email: 'news@example.com',
    consent: false,
  });
  assert.equal(nlNoConsent.status, 400);
  const nlOk = await anon.req('POST', '/api/public/newsletter', {
    email: 'news@example.com',
    consent: true,
  });
  assert.equal(nlOk.status, 201);

  const secondProd = v32Prods.data.products.find((p) => p.id !== firstProd.id);
  const prodDetail = await anon.req('GET', `/api/public/products/${secondProd.slug}`);
  assert.equal(prodDetail.status, 200);
  assert.ok(prodDetail.data.variants.length >= 2);
  assert.ok(prodDetail.data.images.length >= 2);

  // Wishlist add/list/delete
  const wishAdd = await customer.req('POST', '/api/customer/wishlist', { productId: secondProd.id });
  assert.equal(wishAdd.status, 201);
  const wishList = await customer.req('GET', '/api/customer/wishlist');
  assert.equal(wishList.data.wishlist.length, 1);

  // Verified review blocked before purchase, allowed for firstProd (paid)
  const unverifiedRev = await customer.req('POST', '/api/customer/reviews', {
    productId: secondProd.id,
    rating: 5,
    comment: 'Should fail without paid order',
  });
  assert.equal(unverifiedRev.status, 403);

  const verifiedRev = await customer.req('POST', '/api/customer/reviews', {
    productId: firstProd.id,
    rating: 5,
    comment: 'Verified purchase quality check!',
  });
  assert.equal(verifiedRev.status, 201);

  // Order creation with Variant + Cancel Order restores stock
  const stockBefore = secondProd.stock_qty;
  const invOrder = await customer.req('POST', '/api/orders', {
    items: [{ productId: secondProd.id, variantId: prodDetail.data.variants[0].id, quantity: 2 }],
    customerName: 'Cancel Test Buyer',
    paymentMethod: 'invoice_advance',
  });
  assert.equal(invOrder.status, 201);
  const cancelRes = await customer.req(
    'POST',
    `/api/customer/orders/${invOrder.data.order.orderNumber}/cancel`,
    {}
  );
  assert.equal(cancelRes.status, 200);
  const afterCancelDetail = await anon.req('GET', `/api/public/products/${secondProd.slug}`);
  assert.equal(afterCancelDetail.data.product.stock_qty, stockBefore);

  // CRM Follow-Ups & Analytics Reports
  const fuRes = await owner.req('POST', '/api/admin/follow-ups', {
    title: 'Call Patna Client',
    due_at: '2026-12-30T10:00:00Z',
    priority: 'high',
  });
  assert.equal(fuRes.status, 201);
  const repRes = await owner.req('GET', '/api/admin/reports');
  assert.equal(repRes.status, 200);
  assert.ok('periods' in repRes.data && 'leadConversion' in repRes.data);

  // 11. V5.0 Features: Global Search, Catalog Filters, Suppliers & Inventory Logs,
  //     11-Stage Projects + Milestones, 9-Stage Shipping + Return Requests, Preferences + Notifications
  const searchRes = await anon.req('GET', '/api/public/search?q=Suite');
  assert.equal(searchRes.status, 200);
  assert.ok(Array.isArray(searchRes.data.products));
  assert.ok(Array.isArray(searchRes.data.services));
  assert.ok(Array.isArray(searchRes.data.categories));

  const filteredProds = await anon.req(
    'GET',
    '/api/public/products?minPrice=100&maxPrice=25000&inStock=1&sort=popularity'
  );
  assert.equal(filteredProds.status, 200);
  assert.ok(filteredProds.data.products.length >= 1);

  const supRes = await owner.req('POST', '/api/admin/suppliers', {
    name: 'Patna Cloud Distributors',
    contact_person: 'Aman Desk',
    phone: '+9180920433236',
    email: 'supplier@patna.local',
  });
  assert.equal(supRes.status, 201);

  const invAdj = await owner.req('POST', '/api/admin/inventory/adjust', {
    product_id: secondProd.id,
    change_qty: 5,
    reason: 'supplier_restock',
  });
  assert.equal(invAdj.status, 200);
  assert.equal(invAdj.data.newQty, stockBefore + 5);

  const invLogs = await owner.req('GET', '/api/admin/inventory/logs');
  assert.equal(invLogs.status, 200);
  assert.ok(invLogs.data.logs.some((l) => l.reason === 'supplier_restock'));

  const custProfile = await customer.req('GET', '/api/auth/me');
  const custId = custProfile.data.user.id;
  const projCreate = await owner.req('POST', '/api/admin/projects', {
    title: 'Custom Enterprise Plugin Suite',
    customer_id: custId,
    deadline: '2026-12-31',
    requirements_summary: 'Full 11-stage tracked build',
  });
  assert.equal(projCreate.status, 201);

  const projUpdate = await owner.req('PATCH', `/api/admin/projects/${projCreate.data.id}`, {
    stage: 'client_review',
    progress_percent: 70,
  });
  assert.equal(projUpdate.status, 200);

  const msCreate = await owner.req('POST', `/api/admin/projects/${projCreate.data.id}/milestones`, {
    title: 'API Integration Preview',
  });
  assert.equal(msCreate.status, 201);

  const custProjs = await customer.req('GET', '/api/customer/projects');
  assert.equal(custProjs.status, 200);
  assert.ok(custProjs.data.projects.some((p) => p.id === projCreate.data.id && p.stage === 'client_review'));

  const msApprove = await customer.req(
    'POST',
    `/api/customer/projects/${projCreate.data.id}/milestones/${msCreate.data.id}/approve`,
    {}
  );
  assert.equal(msApprove.status, 200);

  const shipRes = await owner.req('PATCH', `/api/admin/orders/${orderRes.data.order.id}/shipping`, {
    shipping_stage: 'in_transit',
    courier_name: 'BlueDart Digital Dispatch',
    tracking_number: 'BD123456789',
  });
  assert.equal(shipRes.status, 200);

  const retReq = await customer.req(
    'POST',
    `/api/customer/orders/${orderRes.data.order.orderNumber}/return`,
    { reason: 'Need license transfer to alternate workspace' }
  );
  assert.equal(retReq.status, 201);

  const retList = await owner.req('GET', '/api/admin/returns');
  assert.equal(retList.status, 200);
  assert.ok(retList.data.returns.length >= 1);

  const retPatch = await owner.req('PATCH', `/api/admin/returns/${retReq.data.id}`, {
    status: 'approved',
    admin_notes: 'License re-issued',
  });
  assert.equal(retPatch.status, 200);

  const prefRes = await customer.req('PATCH', '/api/customer/preferences', { whatsappOptIn: false });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.data.whatsappOptIn, false);

  const notifRes = await owner.req('GET', '/api/admin/notifications');
  assert.equal(notifRes.status, 200);
  assert.ok(Array.isArray(notifRes.data.notifications) && notifRes.data.notifications.length >= 1);

  // Password Reset Token Flow
  const rawResetTok = 'test-reset-token-123456';
  db.prepare(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES ((SELECT id FROM users WHERE email = 'buyer@example.com'), ?, ?)`
  ).run(hashToken(rawResetTok), new Date(Date.now() + 600000).toISOString());
  const resetRes = await anon.req('POST', '/api/auth/reset-password', {
    token: rawResetTok,
    newPassword: 'ResetPassword#2026',
  });
  assert.equal(resetRes.status, 200);
});
