# DEVELOP WITH AMAN — Universal AI Business OS

Complete full-stack **Digital Product & Economic Commerce Platform**, **Real Interactive 3D WebGL Vault**, **Customer Portal**, **CRM Dashboard**, and **RBAC Admin Control Panel** built for **DEVELOP WITH AMAN** (`PATNA MARINDRIVE`).

## Business Details Configured
- **Brand / Business Name:** DEVELOP WITH AMAN
- **Description / Category:** DIGITAL PRODUCT • ECONOMI
- **Phone / WhatsApp:** `+9180920433236`
- **Email:** `tysonowner26@gmail.com`
- **Channels:** YouTube (`@DEVELOPWITHAMAN` & `@makewithaman-w7r`), Telegram (`https://t.me/pluginxpertcode`), Website (`https://www.tyson.com`)

## Technology Stack
- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons, **Three.js** (`OrbitControls` + WebGL raycasting)
- **Backend:** Node.js v26+, Express 5, TypeScript, Zod validation, Helmet, Cookie-Parser, Multer
- **Database:** Built-in `node:sqlite` (`DatabaseSync`) with WAL mode, foreign keys, and parameterized SQL queries
- **Security:** `scrypt` password hashing, HMAC-SHA256 `HttpOnly` session cookies, double-submit CSRF protection, RFC 6238 TOTP MFA, brute-force account lockout, rate limiting, private file storage outside webroot, immutable audit & security logs, AES-256-GCM encrypted SQLite backups.

## Local Installation & Run Instructions
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env` and set strong random hex strings for `SESSION_SECRET` and `BACKUP_ENCRYPTION_KEY`, plus your initial owner password (`INIT_OWNER_PASSWORD`).
3. **Run development servers (Frontend Vite `:5173` + Backend API `:4000`):**
   ```bash
   npm run dev
   ```
4. **Build and run production bundle:**
   ```bash
   npm run build
   npm start
   ```
5. **Run automated security & commerce verification tests:**
   ```bash
   npm test
   ```

## Production Hosting Requirements
- **Runtime:** Node.js 22.13+ or 24+/26+ (with `node:sqlite` support)
- **Process Manager:** PM2 or systemd behind Nginx/Caddy reverse proxy with HTTPS (Let's Encrypt TLS)
- **Storage:** Persistent disk volume for `./data/` (SQLite DB) and `./storage/` (private digital products, proofs, and encrypted backups)
- **Deployment Boundary:** This project is delivered ready for local testing and owner-controlled production deployment; no DNS or live server changes were executed automatically.
