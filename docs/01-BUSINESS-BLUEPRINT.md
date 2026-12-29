# Business Analysis & Architecture Blueprint — DEVELOP WITH AMAN

## 1. Business Profile (Supplied Input)
- **Brand / Business Name:** DEVELOP WITH AMAN
- **Brand Description:** DIGITAL PRODUCT
- **Business Category:** ECONOMIC (Value-focused, accessible, high-ROI digital products & developer commerce)
- **Address:** PATNA MARINDRIVE
- **Contact / WhatsApp:** +9180920433236
- **Email / Business Email:** tysonowner26@gmail.com
- **Channels:**
  - YouTube (Main): https://www.youtube.com/@DEVELOPWITHAMAN
  - YouTube (Secondary): https://youtube.com/@makewithaman-w7r?si=wwC6kDo0jn5BLT2_
  - Telegram: https://t.me/pluginxpertcode
  - Website: https://www.tyson.com

## 2. Business Analysis & Strategic Positioning
- **Business Model:** Hybrid Digital Product Commerce + Custom Plugin/Web Development Services targeted at developers, creators, agencies, and startups seeking **economic (cost-effective, high-value)** digital solutions.
- **Core Offerings:**
  - **Digital Products:** Code plugins, SaaS starter kits, automation scripts, UI component packs, e-books/developer guides, and economic product bundles with instant license keys and protected downloads.
  - **Services & Customizations:** Custom plugin engineering (`pluginxpertcode`), website setup, API/automation integration, and client customization requests via the Client Portal.
- **Customer Journey:**
  1. Discover brand & inspect the interactive **3D Digital Product & Code Vault** on the Home page.
  2. Browse economic digital products (`/products`) or custom services (`/services`).
  3. Ask the grounded **AI Business Assistant** about pricing, licenses, or policies.
  4. Register/Login (`/account`), add products to Cart (`/cart`), apply coupons, and complete Checkout (`/checkout`) via owner-configured Manual UPI (pending verification) or Invoice/Advance request.
  5. Track orders, download licensed digital files securely, request customizations (`/customize`), or open support tickets (`/account`).
  6. Business Owner manages everything via the **CRM & Admin Control Panel** (`/admin`).

## 3. Sitemap & Page Architecture
1. `/` — Home (Hero + Mandatory Interactive 3D Showcase, Economic Value Pillars, Featured Products, Services Preview, Community Channels, FAQ)
2. `/products` — Digital Products & Bundles Catalog (search, category/tier filters, live availability)
3. `/products/:slug` — Product Detail (Interactive 3D Inspector, specs, licensing, min/max qty, Add to Cart)
4. `/services` — Services & Packages (packages, duration, deliverables, direct Lead/Enquiry capture)
5. `/customize` — Customization Marketplace & Client Portal (submit change requests, view quotes, approve/reject)
6. `/about` — About DEVELOP WITH AMAN & Patna Marine Drive Studio
7. `/contact` — Contact, WhatsApp/Telegram/YouTube channels, Lead Capture Form
8. `/cart` & `/checkout` — Cart, Coupon application, Manual UPI / Pay-by-Invoice checkout
9. `/account` — Customer Portal (Orders, Protected Digital Downloads + License Keys, Customizations, Support Tickets)
10. `/privacy`, `/terms`, `/refund-policy`, `/shipping-policy` — Legal & Digital Delivery Policies
11. `/admin` — Mandatory CRM Dashboard & Admin Control Panel (RBAC + MFA + Audit Logs + 16-point Contextual Help on every module)

## 4. Technology Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Three.js (genuine WebGL 3D rendering)
- **Backend:** Node.js v26 + Express + TypeScript (`tsx`)
- **Database:** Built-in `node:sqlite` (`DatabaseSync`) with SQL migrations, foreign keys, indexes, and parameterized queries
- **Security:** `scrypt` password hashing, HMAC-SHA256 signed `HttpOnly` session cookies, optional TOTP MFA (RFC 6238), CSRF protection, Helmet security headers, strict rate limiting, private file storage outside webroot, immutable audit & security logs.
