# Security Report — DEVELOP WITH AMAN Business OS

## Controls Implemented & Verified
1. **Password Storage & Brute-Force Protection:** Per-user 16-byte random salt + `crypto.scryptSync` (`timingSafeEqual`). Accounts lock for 15 minutes after 5 failed attempts (`429`).
2. **Session, CSRF & MFA:** `HttpOnly`, `SameSite=Lax` session cookies stored as HMAC-SHA256 hashes in SQLite (`sessions`). State-changing authenticated endpoints enforce `x-csrf-token` (`timingSafeEqual`). Privileged and customer accounts support RFC 6238 6-digit TOTP MFA.
3. **RBAC & IDOR Defense:** Every `/api/admin/*` route verifies granular permissions (`requirePermission`) and logs denied attempts to `audit_logs` and `security_events`. Customer invoices, digital downloads, order cancellations, return requests (`POST /api/customer/orders/:orderNumber/return`), 11-stage project milestones, customizations, and tickets strictly verify `customer_id === req.auth.user.id`.
4. **CSP, Headers & Request Correlation:** `helmet` enforces strict Content Security Policy (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'self'`, Google Fonts & WebGL-safe directives) alongside `x-request-id` tracking.
5. **SQLi, File Upload & CSV Safety:** All SQLite queries use parameterized statements, and inventory stock adjustments run inside `BEGIN IMMEDIATE` / `COMMIT` transactions logged to `inventory_logs`. Digital files, payment proofs, and customization references are stored outside webroot (`storage/private/`) with MIME/extension/size checks and `path.basename` path-traversal guards. CSV exports escape formula prefixes (`=`, `+`, `-`, `@`).
6. **Payment & Notification Integrity:** Server recalculates all item, variant, coupon, and tax amounts. Manual UPI orders remain `pending_verification` with unique UTR enforcement (`idx_orders_unique_utr`) until authorized staff verification. Automated WhatsApp/email dispatches check customer `whatsapp_opt_in` consent and log audit status to `notification_logs`.

## Remaining Hardening Recommendations Before Public Launch
- Set unique 64-char hex values for `SESSION_SECRET` and `BACKUP_ENCRYPTION_KEY`, and change `INIT_OWNER_PASSWORD` in `.env`.
- Terminate HTTPS via Nginx/Caddy/Cloudflare and run with `NODE_ENV=production` so `Secure` cookies are enforced.
- Review `npm audit` findings before public production rollout.
