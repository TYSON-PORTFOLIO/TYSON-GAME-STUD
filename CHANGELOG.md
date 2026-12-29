# Changelog — DEVELOP WITH AMAN Business OS

## [2.0.0] — 2026-12-29 (V5.0 Autonomous Business Ecosystem)
### Added
- **11-Stage Digital Service Project Management:** `projects` and `project_milestones` tables, unique `PRJ-...` IDs, progress %, deadlines, developer assignment, milestone approvals, and Customer Project Tracker in `/account`.
- **9-Stage Order & Shipping Fulfillment + Returns:** Courier, tracking number/link, delivery estimate, 9 shipping stages, and `return_requests` workflow.
- **Inventory & Suppliers:** `suppliers` and `inventory_logs` tables, brand/barcode/weight/MRP fields, and transaction-safe stock adjustments.
- **Advanced Discovery & Merchandising:** Global autocomplete search (`/api/public/search`), price/availability/rating filters, popularity/rating sorting, Related Products, Recently Viewed strip, Product Comparison drawer, New Arrivals & Promo Banner.
- **WhatsApp / Notification Ledger & Opt-Out:** `notification_logs` with consent tracking (`whatsapp_opt_in`).
- **Performance & SEO:** Route-level `React.lazy` code-splitting and dynamic `Organization` + `Product` JSON-LD.

## [1.1.0] — 2026-12-29
### Planned & Added (V3.2 + Reference UX Integration, Excluding EngineHost cPanel)
- Added `product_variants`, `product_images`, `wishlists`, `follow_ups`, `newsletter_subscribers`, `password_resets`, and `reviews` tables.
- Added V3.2 REST endpoints (`/api/products`, `/api/categories`, `/api/orders`, `/api/enquiries`), Request ID tracking (`x-request-id`), and explicit Helmet CSP headers.
- Added Wishlist, Product Variants, Multi-angle Product Gallery visuals, Product Sorting, Announcement Bar, Breadcrumbs, `/categories`, `/gallery`, `/faq`, `/testimonials`, Newsletter with consent, Customer Order Cancellation, and Password Reset.
- Integrated `ALL-DETAILS-DEMO` conversion modules: sticky category sidebar with counts, 3-tier package clarity, Full Ownership & Access Delivery checklist, Copy UPI ID + UPI app deep-link helpers, and Owner Studio card with copyable Telegram handle.
- Added CRM Follow-Up Scheduler with overdue alerts, Sales & Conversion Reports charts, and Low-Stock Alerts in Admin.

## [1.0.0] — 2026-12-29
### Initial Release
- Built DEVELOP WITH AMAN digital commerce storefront, Three.js interactive 3D Product Vault, Customer Account portal, Manual UPI verification, Protected Digital Downloads, RBAC + TOTP MFA, CRM & Admin Control Panel, and automated security/commerce test suite.
