import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  generateBase32Secret,
  generateRandomToken,
  hashPassword,
  hashToken,
  verifyPassword,
  verifyTotpCode,
} from '../security/crypto.js';
import {
  createRateLimiter,
  getClientIp,
  recordAudit,
  recordSecurityEvent,
  requireAuth,
  verifyCsrf,
} from '../middleware/security.js';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().max(30).optional().default(''),
  whatsapp: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(150),
  password: z.string().min(1).max(128),
  totpCode: z.string().trim().optional(),
});

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 20,
    keyPrefix: 'auth',
    db,
  });

  function setSessionCookie(res: import('express').Response, rawToken: string) {
    res.cookie('dwa_session', rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  router.post('/register', authLimiter, (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const customerRole = db.prepare(`SELECT id FROM roles WHERE slug = 'customer'`).get() as { id: number };
    const passwordHash = hashPassword(parsed.data.password);

    const result = db
      .prepare(
        `INSERT INTO users (name, email, phone, whatsapp, segment, password_hash, role_id, status)
         VALUES (?, ?, ?, ?, 'customer', ?, ?, 'active')`
      )
      .run(
        parsed.data.name,
        email,
        parsed.data.phone,
        parsed.data.whatsapp || parsed.data.phone,
        passwordHash,
        customerRole.id
      );

    const userId = Number(result.lastInsertRowid);
    const rawToken = generateRandomToken(32);
    const csrfToken = generateRandomToken(24);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO sessions (user_id, token_hash, csrf_token, mfa_verified, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, 1, ?, ?, ?)`
    ).run(
      userId,
      hashToken(rawToken),
      csrfToken,
      getClientIp(req),
      String(req.headers['user-agent'] || '').slice(0, 250),
      expiresAt
    );

    recordAudit(db, {
      actorId: userId,
      actorEmail: email,
      actorRole: 'customer',
      action: 'customer_registered',
      entityType: 'user',
      entityId: userId,
      ipAddress: getClientIp(req),
    });

    setSessionCookie(res, rawToken);
    res.status(201).json({
      csrfToken,
      user: {
        id: userId,
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        whatsapp: parsed.data.whatsapp || parsed.data.phone,
        roleSlug: 'customer',
        roleName: 'Customer',
        permissions: [],
        mfaEnabled: false,
      },
    });
  });

  router.post('/login', authLimiter, (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const ip = getClientIp(req);

    const user = db
      .prepare(
        `SELECT u.*, r.slug as role_slug, r.name as role_name, r.permissions_json
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.email = ?`
      )
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          phone: string;
          whatsapp: string;
          password_hash: string;
          role_id: number;
          role_slug: string;
          role_name: string;
          permissions_json: string;
          mfa_enabled: number;
          mfa_secret: string;
          status: string;
          failed_login_count: number;
          locked_until: string | null;
        }
      | undefined;

    if (!user) {
      recordSecurityEvent(db, {
        eventType: 'failed_login_unknown_user',
        severity: 'info',
        ipAddress: ip,
        userEmail: email,
        details: 'Login attempt for non-existent email',
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({ error: 'Account is suspended. Contact business administrator.' });
      return;
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      res.status(429).json({
        error: 'Account temporarily locked due to multiple failed attempts. Try again later.',
      });
      return;
    }

    if (!verifyPassword(parsed.data.password, user.password_hash)) {
      const nextCount = user.failed_login_count + 1;
      const lockUntil =
        nextCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      db.prepare(
        `UPDATE users SET failed_login_count = ?, locked_until = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(nextCount, lockUntil, user.id);

      recordSecurityEvent(db, {
        eventType: lockUntil ? 'account_locked_brute_force' : 'failed_login_bad_password',
        severity: lockUntil ? 'high' : 'warning',
        ipAddress: ip,
        userEmail: email,
        details: `Failed login #${nextCount}${lockUntil ? ' — account locked for 15 min' : ''}`,
      });

      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    // Check MFA if enabled
    if (user.mfa_enabled) {
      if (!parsed.data.totpCode) {
        res.status(200).json({ mfaRequired: true });
        return;
      }
      if (!verifyTotpCode(user.mfa_secret, parsed.data.totpCode)) {
        recordSecurityEvent(db, {
          eventType: 'failed_mfa_challenge',
          severity: 'high',
          ipAddress: ip,
          userEmail: email,
          details: 'Invalid 6-digit MFA TOTP code provided during login',
        });
        res.status(401).json({ error: 'Invalid MFA verification code.' });
        return;
      }
    }

    // Reset lockout & create session
    db.prepare(
      `UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?`
    ).run(user.id);

    const rawToken = generateRandomToken(32);
    const csrfToken = generateRandomToken(24);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const sessRes = db.prepare(
      `INSERT INTO sessions (user_id, token_hash, csrf_token, mfa_verified, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, 1, ?, ?, ?)`
    ).run(
      user.id,
      hashToken(rawToken),
      csrfToken,
      ip,
      String(req.headers['user-agent'] || '').slice(0, 250),
      expiresAt
    );

    let permissions: string[] = [];
    try {
      permissions = JSON.parse(user.permissions_json || '[]');
    } catch {
      permissions = [];
    }

    recordAudit(db, {
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role_slug,
      action: 'login_success',
      entityType: 'session',
      entityId: Number(sessRes.lastInsertRowid),
      ipAddress: ip,
    });

    setSessionCookie(res, rawToken);
    res.json({
      mfaRequired: false,
      csrfToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        whatsapp: user.whatsapp || '',
        roleSlug: user.role_slug,
        roleName: user.role_name,
        permissions,
        mfaEnabled: Boolean(user.mfa_enabled),
      },
    });
  });

  router.get('/me', (req, res) => {
    if (!req.auth) {
      res.json({ authenticated: false, user: null, csrfToken: null });
      return;
    }
    res.json({
      authenticated: true,
      csrfToken: req.auth.csrfToken,
      user: req.auth.user,
    });
  });

  router.post('/logout', requireAuth, verifyCsrf, (req, res) => {
    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE id = ?`).run(
      req.auth!.sessionId
    );
    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'logout',
      entityType: 'session',
      entityId: req.auth!.sessionId,
      ipAddress: getClientIp(req),
    });
    res.clearCookie('dwa_session', { path: '/' });
    res.json({ ok: true });
  });

  router.post('/mfa/setup', requireAuth, verifyCsrf, (req, res) => {
    const secret = generateBase32Secret(20);
    db.prepare(`UPDATE users SET mfa_secret = ? WHERE id = ?`).run(secret, req.auth!.user.id);
    const label = encodeURIComponent(`DEVELOP WITH AMAN:${req.auth!.user.email}`);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=DEVELOP%20WITH%20AMAN`;
    res.json({ secret, otpauthUrl });
  });

  router.post('/mfa/enable', requireAuth, verifyCsrf, (req, res) => {
    const code = String(req.body?.code || '');
    const row = db
      .prepare(`SELECT mfa_secret FROM users WHERE id = ?`)
      .get(req.auth!.user.id) as { mfa_secret: string } | undefined;
    if (!row?.mfa_secret || !verifyTotpCode(row.mfa_secret, code)) {
      res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
      return;
    }
    db.prepare(`UPDATE users SET mfa_enabled = 1, updated_at = datetime('now') WHERE id = ?`).run(
      req.auth!.user.id
    );
    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'mfa_enabled',
      entityType: 'user',
      entityId: req.auth!.user.id,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true, mfaEnabled: true });
  });

  router.post('/mfa/disable', requireAuth, verifyCsrf, (req, res) => {
    const password = String(req.body?.password || '');
    const code = String(req.body?.code || '');
    const row = db
      .prepare(`SELECT password_hash, mfa_secret FROM users WHERE id = ?`)
      .get(req.auth!.user.id) as { password_hash: string; mfa_secret: string } | undefined;
    if (!row || !verifyPassword(password, row.password_hash) || !verifyTotpCode(row.mfa_secret, code)) {
      res.status(400).json({ error: 'Valid current password and TOTP code required.' });
      return;
    }
    db.prepare(`UPDATE users SET mfa_enabled = 0, mfa_secret = '', updated_at = datetime('now') WHERE id = ?`).run(
      req.auth!.user.id
    );
    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'mfa_disabled',
      entityType: 'user',
      entityId: req.auth!.user.id,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true, mfaEnabled: false });
  });

  router.get('/sessions', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT id, ip_address, user_agent, expires_at, revoked_at, created_at
         FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
      )
      .all(req.auth!.user.id);
    res.json({ sessions: rows, currentSessionId: req.auth!.sessionId });
  });

  router.post('/sessions/:id/revoke', requireAuth, verifyCsrf, (req, res) => {
    const sid = Number(req.params.id);
    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE id = ? AND user_id = ?`).run(
      sid,
      req.auth!.user.id
    );
    res.json({ ok: true });
  });

  // Change password for logged-in user
  router.post('/change-password', requireAuth, verifyCsrf, (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 8–128 characters.' });
      return;
    }
    const row = db
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(req.auth!.user.id) as { password_hash: string } | undefined;
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(newPassword),
      req.auth!.user.id
    );
    // Revoke other active sessions on password change
    db.prepare(
      `UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND id != ? AND revoked_at IS NULL`
    ).run(req.auth!.user.id, req.auth!.sessionId);
    recordAudit(db, {
      actorId: req.auth!.user.id,
      actorEmail: req.auth!.user.email,
      actorRole: req.auth!.user.roleSlug,
      action: 'password_changed',
      entityType: 'user',
      entityId: req.auth!.user.id,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  // Password Reset Request (never leaks account existence or token in HTTP response)
  router.post('/forgot-password', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    const user = db.prepare(`SELECT id, email FROM users WHERE email = ?`).get(email) as
      | { id: number; email: string }
      | undefined;

    if (user) {
      const rawToken = generateRandomToken(24);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      db.prepare(
        `INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)`
      ).run(user.id, tokenHash, expiresAt);

      recordAudit(db, {
        actorId: user.id,
        actorEmail: user.email,
        actorRole: 'user',
        action: 'password_reset_requested',
        entityType: 'password_reset',
        ipAddress: getClientIp(req),
      });
    }

    res.json({
      ok: true,
      message:
        'If an account exists for that email, a password reset request has been recorded. Contact the administrator or configure SMTP to dispatch email reset links.',
    });
  });

  router.post('/reset-password', authLimiter, (req, res) => {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and new password (8+ chars) required.' });
      return;
    }
    const tokenHash = hashToken(token);
    const row = db
      .prepare(
        `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.email
         FROM password_resets pr
         JOIN users u ON u.id = pr.user_id
         WHERE pr.token_hash = ?`
      )
      .get(tokenHash) as
      | { id: number; user_id: number; expires_at: string; used_at: string | null; email: string }
      | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Invalid or expired reset token.' });
      return;
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE id = ?`).run(row.id);
      db.prepare(
        `UPDATE users SET password_hash = ?, failed_login_count = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?`
      ).run(hashPassword(newPassword), row.user_id);
      db.prepare(
        `UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`
      ).run(row.user_id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    recordAudit(db, {
      actorId: row.user_id,
      actorEmail: row.email,
      actorRole: 'user',
      action: 'password_reset_completed',
      entityType: 'user',
      entityId: row.user_id,
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true, message: 'Password updated. Please sign in with your new password.' });
  });

  return router;
}
