import type { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { hashToken } from '../security/crypto.js';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  segment: string;
  roleId: number;
  roleSlug: string;
  roleName: string;
  permissions: string[];
  mfaEnabled: boolean;
  status: string;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: number;
  csrfToken: string;
  mfaVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function recordAudit(
  db: DatabaseSync,
  params: {
    actorId?: number | null;
    actorEmail?: string;
    actorRole?: string;
    action: string;
    entityType: string;
    entityId?: string | number;
    previousValue?: unknown;
    newValue?: unknown;
    status?: 'success' | 'denied' | 'error';
    ipAddress?: string;
    reason?: string;
  }
) {
  try {
    db.prepare(
      `INSERT INTO audit_logs (
        actor_id, actor_email, actor_role, action, entity_type, entity_id,
        previous_value_json, new_value_json, status, ip_address, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.actorId ?? null,
      params.actorEmail ?? 'anonymous',
      params.actorRole ?? 'guest',
      params.action,
      params.entityType,
      params.entityId !== undefined ? String(params.entityId) : '',
      params.previousValue !== undefined ? JSON.stringify(params.previousValue) : null,
      params.newValue !== undefined ? JSON.stringify(params.newValue) : null,
      params.status ?? 'success',
      params.ipAddress ?? '',
      params.reason ?? ''
    );
  } catch {
    // Audit write must never crash primary handler
  }
}

export function recordSecurityEvent(
  db: DatabaseSync,
  params: {
    eventType: string;
    severity?: 'info' | 'warning' | 'high' | 'critical';
    ipAddress?: string;
    userEmail?: string;
    details: string;
  }
) {
  try {
    db.prepare(
      `INSERT INTO security_events (event_type, severity, ip_address, user_email, details)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      params.eventType,
      params.severity ?? 'info',
      params.ipAddress ?? '',
      params.userEmail ?? '',
      params.details
    );
  } catch {
    // Non-fatal
  }
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  db?: DatabaseSync;
}) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const recent = (hits.get(key) || []).filter((t) => t > cutoff);

    if (recent.length >= options.maxRequests) {
      if (options.db) {
        recordSecurityEvent(options.db, {
          eventType: 'rate_limit_exceeded',
          severity: 'warning',
          ipAddress: ip,
          details: `Rate limit exceeded on ${options.keyPrefix} (${req.method} ${req.path})`,
        });
      }
      res.status(429).json({
        error: 'Too many requests. Please wait before trying again.',
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) {
      for (const [k, v] of hits.entries()) {
        if (v.every((t) => t <= cutoff)) hits.delete(k);
      }
    }
    next();
  };
}

export function createAuthMiddleware(db: DatabaseSync) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const rawToken = req.cookies?.dwa_session;
    if (!rawToken || typeof rawToken !== 'string') {
      next();
      return;
    }

    const tokenHash = hashToken(rawToken);
    const row = db
      .prepare(
        `SELECT
          s.id as session_id, s.csrf_token, s.mfa_verified, s.expires_at, s.revoked_at,
          u.id as user_id, u.name, u.email, u.phone, u.whatsapp, u.segment, u.mfa_enabled, u.status as user_status,
          r.id as role_id, r.slug as role_slug, r.name as role_name, r.permissions_json
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as
      | {
          session_id: number;
          csrf_token: string;
          mfa_verified: number;
          expires_at: string;
          revoked_at: string | null;
          user_id: number;
          name: string;
          email: string;
          phone: string;
          whatsapp: string;
          segment: string;
          mfa_enabled: number;
          user_status: string;
          role_id: number;
          role_slug: string;
          role_name: string;
          permissions_json: string;
        }
      | undefined;

    if (!row || row.revoked_at || row.user_status !== 'active') {
      next();
      return;
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      next();
      return;
    }

    let permissions: string[] = [];
    try {
      permissions = JSON.parse(row.permissions_json || '[]');
    } catch {
      permissions = [];
    }

    req.auth = {
      sessionId: row.session_id,
      csrfToken: row.csrf_token,
      mfaVerified: Boolean(row.mfa_verified),
      user: {
        id: row.user_id,
        name: row.name,
        email: row.email,
        phone: row.phone || '',
        whatsapp: row.whatsapp || '',
        segment: row.segment || 'standard',
        roleId: row.role_id,
        roleSlug: row.role_slug,
        roleName: row.role_name,
        permissions,
        mfaEnabled: Boolean(row.mfa_enabled),
        status: row.user_status,
      },
    };
    next();
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

export function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const headerToken = req.headers['x-csrf-token'];
  if (typeof headerToken !== 'string' || headerToken.length !== req.auth.csrfToken.length) {
    res.status(403).json({ error: 'Invalid or missing CSRF token.' });
    return;
  }
  const valid = crypto.timingSafeEqual(
    Buffer.from(headerToken),
    Buffer.from(req.auth.csrfToken)
  );
  if (!valid) {
    res.status(403).json({ error: 'CSRF validation failed.' });
    return;
  }
  next();
}

export function hasPermission(user: AuthUser, perm: string): boolean {
  if (user.permissions.includes('*')) return true;
  return user.permissions.includes(perm);
}

export function requirePermission(db: DatabaseSync, perm: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasPermission(req.auth.user, perm)) {
      recordAudit(db, {
        actorId: req.auth.user.id,
        actorEmail: req.auth.user.email,
        actorRole: req.auth.user.roleSlug,
        action: `unauthorized_${perm}`,
        entityType: 'access_control',
        status: 'denied',
        ipAddress: getClientIp(req),
        reason: `Missing required permission: ${perm}`,
      });
      recordSecurityEvent(db, {
        eventType: 'unauthorized_admin_access',
        severity: 'high',
        ipAddress: getClientIp(req),
        userEmail: req.auth.user.email,
        details: `Denied access to ${req.method} ${req.originalUrl} (missing ${perm})`,
      });
      res.status(403).json({
        error: `Forbidden: requires '${perm}' permission.`,
      });
      return;
    }
    next();
  };
}
