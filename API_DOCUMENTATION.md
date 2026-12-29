# API Documentation — DEVELOP WITH AMAN Business OS

All endpoints live under `/api` and return JSON (unless downloading files or CSV exports). State-changing authenticated routes require the `dwa_session` `HttpOnly` cookie and matching `x-csrf-token` header. Every response includes an `x-request-id` header.

## 1. Health & Public Storefront
- `GET /api/health` — Returns `{ status, database }` without leaking secrets or paths.
- `GET /api/public/bootstrap` — Returns safe `brand` (including `announcementBar` and `promoBanner`), `payment` (no secrets), `modules` (`projects`, `shipping`, `inventory`, `aiAssistant`, etc.), `policies`, `seo`, and visible `categories` with live product counts.
- `GET /api/public/search?q=` — Global autocomplete across published products, services, and visible categories.
- `GET /api/products` & `GET /api/public/products` — Supports `?q=`, `?category=`, `?featured=1`, `?inStock=1`, `?minPrice=`, `?maxPrice=`, `?minRating=`, `?sort=featured|price_asc|price_desc|newest|popularity|rating`. Includes `avg_rating`, `review_count`, and `sold_count`.
- `GET /api/public/products/:slug` — Returns product details, `bundleItems`, `variants`, `images`, approved `reviews`, and `relatedProducts` (`404` if unpublished/hidden).
- `GET /api/categories` — Lists visible categories with product counts.
- `GET /api/public/services` — Lists published service packages.
- `POST /api/enquiries` & `POST /api/public/leads` — Captures website enquiries into CRM `leads`.
- `POST /api/public/coupons/validate` — Validates coupon eligibility against subtotal.
- `POST /api/public/newsletter` — Subscribes email with required explicit `consent: true`.
- `GET /api/public/reviews` — Lists approved verified-buyer product reviews.
- `POST /api/public/assistant` — Grounded AI assistant querying live DB catalog, services, and policies.

## 2. Authentication & Security
- `POST /api/auth/register` — Creates customer account (always assigns `customer` role).
- `POST /api/auth/login` — Verifies `scrypt` password + lockout + TOTP MFA challenge; sets `dwa_session` cookie & returns `csrfToken`.
- `GET /api/auth/me` — Returns current session user, permissions, and `csrfToken`.
- `POST /api/auth/logout` — Revokes active session in DB and clears cookie.
- `POST /api/auth/mfa/setup`, `/enable`, `/disable` — RFC 6238 TOTP MFA management.
- `POST /api/auth/change-password`, `/forgot-password`, `/reset-password` — Password management and token-based reset.
- `GET /api/auth/sessions`, `POST /api/auth/sessions/:id/revoke` — Session inspection and revocation.

## 3. Commerce, Wishlist & Customer Portal
- `POST /api/orders` & `POST /api/orders/checkout` — Server-side price/variant/coupon/tax calculation, product availability check, optional proof upload, duplicate UTR prevention, and stock decrement inside a SQLite transaction.
- `GET /api/orders` & `GET /api/customer/orders` — Authenticated customer order history (license keys masked until `payment_status === 'paid'`).
- `POST /api/customer/orders/:orderNumber/cancel` — Cancels unpaid/unverified orders and restores stock.
- `GET /api/customer/orders/:orderNumber/invoice` — Owner-guarded invoice JSON.
- `GET /api/customer/downloads/:orderItemId` — Verifies ownership, `paid` status, expiry, and download quota before streaming private file.
- `GET/POST/DELETE /api/customer/wishlist/:productId?` (and `/api/wishlist`) — Customer wishlist CRUD.
- `POST /api/customer/reviews` — Verified-buyer-only review submission.
- `GET /api/customer/projects` & `POST /api/customer/projects/:id/milestones/:mid/approve` — Client 11-stage digital service project tracker and milestone approval.
- `POST /api/customer/orders/:orderNumber/return` — Paid-order return request submission.
- `GET/PATCH /api/customer/preferences` — Customer WhatsApp notification opt-in preferences.
- `GET/POST /api/customer/customizations` & `POST /api/customer/customizations/:id/decision` — Client customization briefs and quote approvals.
- `GET/POST /api/customer/tickets` & `POST /api/customer/tickets/:id/reply` — Support ticket threads.

## 4. Admin & CRM Control Panel (`/api/admin/*`)
Protected by `requireAuth`, `verifyCsrf`, and `requirePermission`:
- `GET /api/admin/overview` — Financials (Confirmed vs Pending separated), low-stock alerts, overdue follow-ups, lead stages, recent audit logs.
- `GET /api/admin/reports` — Daily/Weekly/Monthly/Yearly sales, 14-day trend, best-selling products, lead conversion rate, and inventory report.
- `GET/PUT /api/admin/settings/:key` — Live brand, promo banner, announcement bar, payment/UPI/COD, policy, and module configuration with history.
- `GET/POST/PUT/PATCH/DELETE /api/admin/products*` — Full catalog CRUD, quick selling controls, private digital file upload, variants, and gallery images.
- `PATCH /api/admin/orders/:id/shipping` & `GET/PATCH /api/admin/returns*` — 9-stage fulfillment tracking and return request moderation.
- `GET/POST/PATCH /api/admin/projects*` & `POST /api/admin/projects/:id/milestones` — 11-stage digital service project lifecycle management.
- `GET/POST /api/admin/suppliers`, `GET /api/admin/inventory/logs`, `POST /api/admin/inventory/adjust`, `GET /api/admin/notifications` — Suppliers directory, transactional stock audit logs, and notification automation logs.
- `GET/POST/PATCH /api/admin/services*`, `/categories*`, `/orders*`, `/expenses`, `/leads*`, `/customers*`, `/follow-ups*`, `/customizations*`, `/tickets*`, `/coupons*`, `/reviews*`, `/newsletter`.
- `GET/POST/PATCH /api/admin/staff*`, `/roles*`, `/audit-logs`, `/security-events`, `/export/:entity`, `/backups/create`.
