import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  buildOtpAuthUri,
  decryptSensitive,
  encryptSensitive,
  generateOpaqueToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
  verifyPassword,
  verifyTotpCode,
} from './crypto.ts';
import type { DbUserRecord, SecurityDatabase, UserRole } from './database.ts';
import {
  ACCOUNT_LOCKOUT_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  type SecurityMonitor,
} from './monitor.ts';
import { createAndVerifyDatabaseBackup } from './backup.ts';
import {
  confineUploadPath,
  detectSuspiciousPayload,
  validateEmail,
  validateImageUploadBuffer,
  validatePasswordStrength,
} from './validators.ts';
import { sanitizeSingleLine } from '../../src/utils/portfolioLogic.ts';

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2-hour session expiration
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15-minute single-use reset token

export interface AuthenticatedRequest extends Request {
  authUser?: DbUserRecord;
  authSession?: {
    id: string;
    mfaVerified: boolean;
    expiresAt: number;
  };
}

function toSafeUserDto(user: DbUserRecord) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    mfaEnabled: Boolean(user.mfa_enabled),
    createdAt: user.created_at,
  };
}

function extractBearerToken(req: Request): string {
  const raw = String(req.headers.authorization || '').trim();
  if (!raw.startsWith('Bearer ')) return '';
  return raw.slice(7).trim();
}

export function createSecurityRouter(options: {
  db: SecurityDatabase;
  monitor: SecurityMonitor;
  uploadDir?: string;
}) {
  const { db, monitor } = options;
  const uploadDir = path.resolve(
    options.uploadDir || path.join(path.dirname(db.dbPath === ':memory:' ? path.join(process.cwd(), '.data', 'security.db') : db.dbPath), 'uploads'),
  );
  const router = express.Router();

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const found = db.findValidSessionByTokenHash(hashToken(rawToken));
    if (!found) {
      res.status(401).json({ ok: false, error: 'Session is invalid or expired.' });
      return;
    }
    req.authUser = found.user;
    req.authSession = {
      id: found.session.id,
      mfaVerified: Boolean(found.session.mfa_verified),
      expiresAt: found.session.expires_at,
    };
    next();
  };

  const requireRole =
    (role: UserRole) => (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.authUser || req.authUser.role !== role) {
        monitor.recordEvent({
          eventType: 'UNAUTHORIZED_ADMIN_ACCESS_ATTEMPT',
          severity: 'high',
          actorUserId: req.authUser?.id ?? null,
          ip: req.ip || 'unknown',
          detail: { path: req.path, requiredRole: role, actualRole: req.authUser?.role ?? 'none' },
        });
        res.status(403).json({ ok: false, error: 'Forbidden: insufficient permissions.' });
        return;
      }
      next();
    };

  const requireMfaVerified = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser?.mfa_enabled || !req.authSession?.mfaVerified) {
      res.status(403).json({
        ok: false,
        mfaRequired: true,
        error: 'Multi-factor authentication verification is required for administrator access.',
      });
      return;
    }
    next();
  };

  // 1. First-run admin claim status (boolean only)
  router.get('/auth/bootstrap-status', (_req: Request, res: Response) => {
    res.json({ ok: true, hasAdmin: db.countAdmins() > 0 });
  });

  // 2. First-run atomic admin claim (locks permanently once claimed)
  router.post('/auth/bootstrap-admin', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (db.countAdmins() > 0) {
      res.status(409).json({ ok: false, error: 'Administrator account has already been claimed.' });
      return;
    }

    const expectedBootstrap = process.env.ADMIN_BOOTSTRAP_TOKEN?.trim();
    const providedBootstrap =
      typeof req.body?.bootstrapToken === 'string' ? req.body.bootstrapToken.trim() : '';
    if (expectedBootstrap && providedBootstrap !== expectedBootstrap) {
      monitor.recordEvent({
        eventType: 'ADMIN_BOOTSTRAP_INVALID_TOKEN',
        severity: 'high',
        ip,
        detail: {},
      });
      res.status(403).json({ ok: false, error: 'Invalid administrator setup token.' });
      return;
    }

    const emailCheck = validateEmail(req.body?.email);
    const passwordCheck = validatePasswordStrength(req.body?.password);
    const name = sanitizeSingleLine(typeof req.body?.name === 'string' ? req.body.name : '', 80);

    if (!emailCheck.valid || !passwordCheck.valid || name.length < 2) {
      res.status(400).json({
        ok: false,
        error: emailCheck.error || passwordCheck.error || 'Please provide a valid name (min 2 chars).',
      });
      return;
    }

    if (db.findUserByEmail(emailCheck.normalized)) {
      res.status(409).json({ ok: false, error: 'An account with that email already exists.' });
      return;
    }

    const passwordHash = await hashPassword(String(req.body.password));
    const totpSecret = generateTotpSecret();
    const encryptedSecret = encryptSensitive(totpSecret);

    const adminUser = db.createUser({
      email: emailCheck.normalized,
      name,
      role: 'admin',
      passwordHash,
      mfaEnabled: true,
      mfaSecretEnc: encryptedSecret,
    });

    const rawSessionToken = generateOpaqueToken(32);
    db.createSession({
      userId: adminUser.id,
      tokenHash: hashToken(rawSessionToken),
      mfaVerified: false,
      ip,
      userAgent: String(req.headers['user-agent'] || ''),
      ttlMs: SESSION_TTL_MS,
    });

    monitor.recordEvent({
      eventType: 'ADMIN_BOOTSTRAPPED',
      severity: 'info',
      actorUserId: adminUser.id,
      ip,
      detail: { email: adminUser.email },
    });

    res.status(201).json({
      ok: true,
      token: rawSessionToken,
      mfaRequired: true,
      mfaEnrollment: {
        secret: totpSecret,
        otpauthUri: buildOtpAuthUri(adminUser.email, totpSecret),
      },
      user: toSafeUserDto(adminUser),
    });
  });

  // 3. Public registration (strictly least-privilege 'user' role, blocks privilege escalation)
  router.post('/auth/register', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    if (typeof body.role === 'string' && body.role.toLowerCase() !== 'user') {
      monitor.recordEvent({
        eventType: 'PRIVILEGE_ESCALATION_BLOCKED',
        severity: 'critical',
        ip,
        detail: { attemptedRole: String(body.role).slice(0, 40) },
      });
      res.status(403).json({ ok: false, error: 'Cannot self-assign privileged roles.' });
      return;
    }

    const emailCheck = validateEmail(body.email);
    const passwordCheck = validatePasswordStrength(body.password);
    const name = sanitizeSingleLine(typeof body.name === 'string' ? body.name : '', 80);

    const probe = detectSuspiciousPayload(`${name} ${String(body.email || '')}`);
    if (probe) {
      monitor.recordEvent({
        eventType: 'SUSPICIOUS_INPUT_PROBE',
        severity: 'high',
        ip,
        detail: { probe, endpoint: '/api/auth/register' },
      });
    }

    if (!emailCheck.valid || !passwordCheck.valid || name.length < 2) {
      res.status(400).json({
        ok: false,
        error: emailCheck.error || passwordCheck.error || 'Please provide a valid name (min 2 chars).',
      });
      return;
    }

    if (db.findUserByEmail(emailCheck.normalized)) {
      res.status(409).json({ ok: false, error: 'Unable to register with this email address.' });
      return;
    }

    const passwordHash = await hashPassword(String(body.password));
    const user = db.createUser({
      email: emailCheck.normalized,
      name,
      role: 'user',
      passwordHash,
      mfaEnabled: false,
    });

    monitor.recordEvent({
      eventType: 'USER_REGISTERED',
      severity: 'info',
      actorUserId: user.id,
      ip,
      detail: { role: 'user' },
    });

    res.status(201).json({
      ok: true,
      user: toSafeUserDto(user),
    });
  });

  // 4. Login with scrypt verification + brute-force lockout + credential stuffing block
  router.post('/auth/login', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (monitor.isIpAuthBlocked(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many failed authentication attempts from this IP. Please try again later.',
      });
      return;
    }

    const emailCheck = validateEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!emailCheck.valid || !password) {
      res.status(400).json({ ok: false, error: 'Email and password are required.' });
      return;
    }

    const user = db.findUserByEmail(emailCheck.normalized);
    if (!user) {
      monitor.trackFailedAuthAttempt(ip, emailCheck.normalized, 'unknown_account');
      res.status(401).json({ ok: false, error: 'Invalid credentials.' });
      return;
    }

    if (user.locked_until && user.locked_until > Date.now()) {
      monitor.recordEvent({
        eventType: 'LOCKED_ACCOUNT_LOGIN_ATTEMPT',
        severity: 'high',
        actorUserId: user.id,
        ip,
        detail: { lockedUntil: user.locked_until },
      });
      res.status(423).json({
        ok: false,
        error: 'Account temporarily locked due to repeated failed attempts.',
      });
      return;
    }

    const passwordMatches = await verifyPassword(password, user.password_hash);
    if (!passwordMatches) {
      const failure = db.recordFailedLogin(user.id, MAX_FAILED_LOGIN_ATTEMPTS, ACCOUNT_LOCKOUT_MS);
      monitor.trackFailedAuthAttempt(ip, emailCheck.normalized, 'bad_password');
      if (failure.lockedUntil && failure.lockedUntil > Date.now()) {
        monitor.recordEvent({
          eventType: 'BRUTE_FORCE_LOCKOUT',
          severity: 'high',
          actorUserId: user.id,
          ip,
          detail: { failedAttempts: failure.failedAttempts },
        });
      }
      res.status(401).json({ ok: false, error: 'Invalid credentials.' });
      return;
    }

    db.resetFailedLogins(user.id);

    const rawToken = generateOpaqueToken(32);
    const mfaRequired = Boolean(user.mfa_enabled) || user.role === 'admin';
    db.createSession({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      mfaVerified: !mfaRequired,
      ip,
      userAgent: String(req.headers['user-agent'] || ''),
      ttlMs: SESSION_TTL_MS,
    });

    monitor.recordEvent({
      eventType: 'LOGIN_SUCCESS',
      severity: 'info',
      actorUserId: user.id,
      ip,
      detail: { role: user.role, mfaPending: mfaRequired },
    });

    res.json({
      ok: true,
      token: rawToken,
      mfaRequired,
      user: toSafeUserDto(user),
    });
  });

  // 5. MFA setup & TOTP verification
  router.post('/auth/mfa/setup', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const secret = generateTotpSecret();
    db.setUserMfaSecret(user.id, encryptSensitive(secret), false);
    res.json({
      ok: true,
      secret,
      otpauthUri: buildOtpAuthUri(user.email, secret),
    });
  });

  router.post('/auth/mfa/verify', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const session = req.authSession!;
    const ip = req.ip || 'unknown';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';

    if (!user.mfa_secret_enc) {
      res.status(400).json({ ok: false, error: 'MFA is not initialized for this account.' });
      return;
    }

    let secret = '';
    try {
      secret = decryptSensitive(user.mfa_secret_enc);
    } catch {
      res.status(500).json({ ok: false, error: 'Unable to verify MFA secret.' });
      return;
    }

    const result = verifyTotpCode(secret, code, user.mfa_last_step);
    if (!result.valid || result.matchedStep === null) {
      monitor.recordEvent({
        eventType: 'MFA_FAILED',
        severity: 'high',
        actorUserId: user.id,
        ip,
        detail: { role: user.role },
      });
      res.status(401).json({ ok: false, error: 'Invalid or already-used verification code.' });
      return;
    }

    if (!user.mfa_enabled) {
      db.setUserMfaSecret(user.id, user.mfa_secret_enc, true);
    }
    db.updateUserMfaLastStep(user.id, result.matchedStep);
    db.markSessionMfaVerified(session.id);

    monitor.recordEvent({
      eventType: 'MFA_VERIFIED',
      severity: 'info',
      actorUserId: user.id,
      ip,
      detail: { role: user.role },
    });

    res.json({ ok: true, mfaVerified: true });
  });

  // 6. Password reset request & confirmation (non-enumerating + single-use SHA-256 token)
  router.post('/auth/password-reset/request', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    const emailCheck = validateEmail(req.body?.email);
    if (!emailCheck.valid) {
      res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
      return;
    }

    const user = db.findUserByEmail(emailCheck.normalized);
    if (user) {
      const rawResetToken = generateOpaqueToken(32);
      db.createPasswordReset(user.id, hashToken(rawResetToken), PASSWORD_RESET_TTL_MS);
      monitor.recordEvent({
        eventType: 'PASSWORD_RESET_REQUESTED',
        severity: 'medium',
        actorUserId: user.id,
        ip,
        detail: {},
      });
      // Never return reset tokens over HTTP in production; in real deployments dispatch via email transporter
    }

    res.json({
      ok: true,
      message: 'If an account matches that email, password reset instructions have been issued.',
    });
  });

  router.post('/auth/password-reset/confirm', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const passwordCheck = validatePasswordStrength(req.body?.newPassword);
    if (!rawToken || !passwordCheck.valid) {
      res.status(400).json({
        ok: false,
        error: passwordCheck.error || 'Valid reset token and strong new password are required.',
      });
      return;
    }

    const userId = db.consumePasswordResetToken(hashToken(rawToken));
    if (!userId) {
      monitor.recordEvent({
        eventType: 'PASSWORD_RESET_INVALID_TOKEN',
        severity: 'high',
        ip,
        detail: {},
      });
      res.status(400).json({ ok: false, error: 'Reset token is invalid or expired.' });
      return;
    }

    const newHash = await hashPassword(String(req.body.newPassword));
    db.updateUserPassword(userId, newHash);

    monitor.recordEvent({
      eventType: 'PASSWORD_RESET_COMPLETED',
      severity: 'info',
      actorUserId: userId,
      ip,
      detail: {},
    });

    res.json({ ok: true, message: 'Password updated and existing sessions revoked.' });
  });

  // 7. Session identity & logout
  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      ok: true,
      user: toSafeUserDto(req.authUser!),
      mfaVerified: req.authSession!.mfaVerified,
      expiresAt: req.authSession!.expiresAt,
    });
  });

  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawToken = extractBearerToken(req);
    if (rawToken) {
      db.revokeSessionByTokenHash(hashToken(rawToken));
    }
    res.json({ ok: true });
  });

  // 8. Admin-only RBAC + MFA endpoints
  router.get(
    '/admin/overview',
    requireAuth,
    requireRole('admin'),
    requireMfaVerified,
    (req: AuthenticatedRequest, res: Response) => {
      const ip = req.ip || 'unknown';
      db.insertAdminAuditLog({
        adminUserId: req.authUser!.id,
        action: 'VIEW_SECURITY_OVERVIEW',
        target: 'security_dashboard',
        metadata: {},
        ip,
      });

      const summary = monitor.getAdminDashboardSummary();
      res.json({ ok: true, summary });
    },
  );

  // 9. Restricted File Upload Endpoint (Admin + MFA + MIME + Extension + Size + Magic-Byte + Path Confinement)
  router.post(
    '/admin/assets/upload',
    requireAuth,
    requireRole('admin'),
    requireMfaVerified,
    (req: AuthenticatedRequest, res: Response) => {
      const ip = req.ip || 'unknown';
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
      const contentBase64 =
        typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';

      if (!contentBase64 || contentBase64.length > 3_000_000) {
        res.status(400).json({ ok: false, error: 'Invalid or oversized upload payload.' });
        return;
      }

      const buffer = Buffer.from(contentBase64, 'base64');
      const check = validateImageUploadBuffer(buffer, filename, mimeType);
      if (!check.ok || !check.storedFilename || !check.canonicalMime || !check.sha256) {
        monitor.recordEvent({
          eventType: 'UPLOAD_REJECTED',
          severity: 'high',
          actorUserId: req.authUser!.id,
          ip,
          detail: { filename: filename.slice(0, 80), mimeType, reason: check.error },
        });
        res.status(400).json({ ok: false, error: check.error });
        return;
      }

      fs.mkdirSync(uploadDir, { recursive: true, mode: 0o700 });
      const targetPath = confineUploadPath(uploadDir, check.storedFilename);
      fs.writeFileSync(targetPath, buffer, { mode: 0o600 });

      db.insertUploadedAsset({
        ownerUserId: req.authUser!.id,
        storedFilename: check.storedFilename,
        originalFilename: path.basename(filename),
        mimeType: check.canonicalMime,
        byteSize: buffer.length,
        sha256: check.sha256,
      });

      db.insertAdminAuditLog({
        adminUserId: req.authUser!.id,
        action: 'UPLOAD_ASSET',
        target: check.storedFilename,
        metadata: { byteSize: buffer.length, mimeType: check.canonicalMime, sha256: check.sha256 },
        ip,
      });

      res.status(201).json({
        ok: true,
        asset: {
          storedFilename: check.storedFilename,
          mimeType: check.canonicalMime,
          byteSize: buffer.length,
          sha256: check.sha256,
        },
      });
    },
  );

  // 10. Database Backup & Recovery Integrity Verification Endpoint (Admin + MFA)
  router.post(
    '/admin/backups/verify',
    requireAuth,
    requireRole('admin'),
    requireMfaVerified,
    async (req: AuthenticatedRequest, res: Response) => {
      const ip = req.ip || 'unknown';
      try {
        const result = await createAndVerifyDatabaseBackup(db);
        db.insertAdminAuditLog({
          adminUserId: req.authUser!.id,
          action: 'CREATE_AND_VERIFY_BACKUP',
          target: result.backupFilename,
          metadata: {
            byteSize: result.byteSize,
            sha256: result.sha256,
            integrityCheck: result.integrityCheck,
            verifiedUserCount: result.verifiedUserCount,
          },
          ip,
        });
        monitor.recordEvent({
          eventType: 'BACKUP_VERIFIED',
          severity: 'info',
          actorUserId: req.authUser!.id,
          ip,
          detail: { filename: result.backupFilename, integrityCheck: result.integrityCheck },
        });
        res.json({ ok: true, backup: result });
      } catch (err) {
        res.status(500).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Backup verification failed.',
        });
      }
    },
  );

  return router;
}
