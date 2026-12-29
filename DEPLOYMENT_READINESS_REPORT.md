# Deployment Readiness Report — DEVELOP WITH AMAN (Node.js Stack)

## Target Environment
- **Runtime:** Node.js v22.13+ / v26+ (built-in `node:sqlite` support, zero native C++ DB compilation required)
- **Process Hosting:** Node.js VPS / Cloud VM / Docker with PM2 or systemd behind HTTPS reverse proxy (Nginx or Caddy)
- **Note:** EngineHost cPanel / PHP / MySQL deployment components were excluded per owner instruction.

- **Architecture Highlights (V5.0):** React 19 + `React.lazy` code-split routes, Vite 7 production bundle (`dist/assets/`), Three.js WebGL `ThreeProductVault`, Express 5 API + SQLite `node:sqlite` (`projects`, `project_milestones`, `suppliers`, `inventory_logs`, `notification_logs`, `return_requests`, and core commerce/CRM tables).

## Pre-Production Checklist
1. Copy `.env.example` to `.env` and populate `SESSION_SECRET`, `BACKUP_ENCRYPTION_KEY`, `APP_ORIGIN`, and `INIT_OWNER_PASSWORD`.
2. Build production client & server bundles:
   ```bash
   npm install
   npm run build
   npm test
   ```
3. Start production server:
   ```bash
   NODE_ENV=production npm start
   ```
4. Sign in at `/account`, enable 2FA/MFA, change initial password, and configure your verified UPI ID & QR code in `/admin` → **Brand, UPI & Website**.
5. Verify `/api/health`, `/sitemap.xml`, `/robots.txt`, and create an initial encrypted backup in `/admin`.
