import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export type UserRole = 'user' | 'admin';

export interface DbUserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password_hash: string;
  mfa_enabled: number;
  mfa_secret_enc: string | null;
  mfa_last_step: number | null;
  failed_attempts: number;
  locked_until: number | null;
  created_at: number;
  updated_at: number;
}

export interface DbSessionRecord {
  id: string;
  user_id: string;
  token_hash: string;
  mfa_verified: number;
  ip: string;
  user_agent: string;
  expires_at: number;
  revoked_at: number | null;
  created_at: number;
}

export interface DbSecurityEventRecord {
  id: string;
  event_type: string;
  severity: 'info' | 'medium' | 'high' | 'critical';
  actor_user_id: string | null;
  ip: string;
  detail_json: string;
  created_at: number;
}

export interface DbAdminAuditRecord {
  id: string;
  admin_user_id: string;
  action: string;
  target: string;
  metadata_json: string;
  ip: string;
  created_at: number;
}

export class SecurityDatabase {
  public readonly db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath?: string) {
    const resolvedPath =
      dbPath === ':memory:'
        ? ':memory:'
        : path.resolve(dbPath || path.join(process.cwd(), '.data', 'security.db'));

    if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true, mode: 0o700 });
    }

    this.dbPath = resolvedPath;
    this.db = new DatabaseSync(resolvedPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA trusted_schema = OFF;
      ${this.dbPath === ':memory:' ? '' : 'PRAGMA journal_mode = WAL;'}

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
        password_hash TEXT NOT NULL,
        mfa_enabled INTEGER NOT NULL DEFAULT 0,
        mfa_secret_enc TEXT,
        mfa_last_step INTEGER,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        mfa_verified INTEGER NOT NULL DEFAULT 0,
        ip TEXT NOT NULL,
        user_agent TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS password_resets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        used_at INTEGER,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS security_events (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('info', 'medium', 'high', 'critical')),
        actor_user_id TEXT,
        ip TEXT NOT NULL,
        detail_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id TEXT PRIMARY KEY,
        admin_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        metadata_json TEXT NOT NULL,
        ip TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS uploaded_assets (
        id TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        stored_filename TEXT NOT NULL UNIQUE,
        original_filename TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
      CREATE INDEX IF NOT EXISTS idx_events_created_at ON security_events(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_created_at ON admin_audit_logs(created_at DESC);
    `);
  }

  public countAdmins(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
      .get() as { count: number };
    return Number(row?.count || 0);
  }

  public countUsers(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    return Number(row?.count || 0);
  }

  public findUserByEmail(email: string): DbUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
      .get(email.trim().toLowerCase()) as DbUserRecord | undefined;
    return row ?? null;
  }

  public findUserById(userId: string): DbUserRecord | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
      .get(userId) as DbUserRecord | undefined;
    return row ?? null;
  }

  public createUser(params: {
    email: string;
    name: string;
    role: UserRole;
    passwordHash: string;
    mfaEnabled?: boolean;
    mfaSecretEnc?: string | null;
  }): DbUserRecord {
    const now = Date.now();
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO users (
          id, email, name, role, password_hash, mfa_enabled, mfa_secret_enc,
          mfa_last_step, failed_attempts, locked_until, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL, ?, ?)`,
      )
      .run(
        id,
        params.email.trim().toLowerCase(),
        params.name.trim(),
        params.role,
        params.passwordHash,
        params.mfaEnabled ? 1 : 0,
        params.mfaSecretEnc ?? null,
        now,
        now,
      );
    const created = this.findUserById(id);
    if (!created) throw new Error('Failed to persist user record');
    return created;
  }

  public recordFailedLogin(userId: string, maxAttempts: number, lockDurationMs: number): {
    failedAttempts: number;
    lockedUntil: number | null;
  } {
    const user = this.findUserById(userId);
    if (!user) return { failedAttempts: 0, lockedUntil: null };
    const now = Date.now();
    const failedAttempts = user.failed_attempts + 1;
    const lockedUntil = failedAttempts >= maxAttempts ? now + lockDurationMs : user.locked_until;
    this.db
      .prepare('UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?')
      .run(failedAttempts, lockedUntil, now, userId);
    return { failedAttempts, lockedUntil };
  }

  public resetFailedLogins(userId: string): void {
    this.db
      .prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?')
      .run(Date.now(), userId);
  }

  public setUserMfaSecret(userId: string, mfaSecretEnc: string, enabled: boolean): void {
    this.db
      .prepare(
        'UPDATE users SET mfa_secret_enc = ?, mfa_enabled = ?, mfa_last_step = NULL, updated_at = ? WHERE id = ?',
      )
      .run(mfaSecretEnc, enabled ? 1 : 0, Date.now(), userId);
  }

  public updateUserMfaLastStep(userId: string, step: number): void {
    this.db
      .prepare('UPDATE users SET mfa_last_step = ?, updated_at = ? WHERE id = ?')
      .run(step, Date.now(), userId);
  }

  public updateUserPassword(userId: string, newPasswordHash: string): void {
    const now = Date.now();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?',
        )
        .run(newPasswordHash, now, userId);
      // Revoke all active sessions on password change/reset
      this.db
        .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
        .run(now, userId);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public createSession(params: {
    userId: string;
    tokenHash: string;
    mfaVerified: boolean;
    ip: string;
    userAgent: string;
    ttlMs: number;
  }): DbSessionRecord {
    const now = Date.now();
    const id = crypto.randomUUID();
    const expiresAt = now + params.ttlMs;
    this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, mfa_verified, ip, user_agent, expires_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      )
      .run(
        id,
        params.userId,
        params.tokenHash,
        params.mfaVerified ? 1 : 0,
        params.ip.slice(0, 128),
        params.userAgent.slice(0, 256),
        expiresAt,
        now,
      );
    const row = this.db
      .prepare('SELECT * FROM sessions WHERE id = ?')
      .get(id) as unknown as DbSessionRecord;
    return row;
  }

  public findValidSessionByTokenHash(tokenHash: string): {
    session: DbSessionRecord;
    user: DbUserRecord;
  } | null {
    const now = Date.now();
    const session = this.db
      .prepare(
        'SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ? LIMIT 1',
      )
      .get(tokenHash, now) as DbSessionRecord | undefined;
    if (!session) return null;

    const user = this.findUserById(session.user_id);
    if (!user) return null;

    return { session, user };
  }

  public markSessionMfaVerified(sessionId: string): void {
    this.db.prepare('UPDATE sessions SET mfa_verified = 1 WHERE id = ?').run(sessionId);
  }

  public revokeSessionByTokenHash(tokenHash: string): void {
    this.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
      .run(Date.now(), tokenHash);
  }

  public createPasswordReset(userId: string, tokenHash: string, ttlMs: number): void {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`,
      )
      .run(crypto.randomUUID(), userId, tokenHash, now + ttlMs, now);
  }

  public consumePasswordResetToken(tokenHash: string): string | null {
    const now = Date.now();
    const row = this.db
      .prepare(
        'SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? LIMIT 1',
      )
      .get(tokenHash, now) as { id: string; user_id: string } | undefined;
    if (!row) return null;

    const result = this.db
      .prepare('UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL')
      .run(now, row.id);
    if (result.changes === 0) return null;
    return row.user_id;
  }

  public insertSecurityEvent(params: {
    eventType: string;
    severity: 'info' | 'medium' | 'high' | 'critical';
    actorUserId?: string | null;
    ip: string;
    detail: Record<string, unknown>;
  }): void {
    this.db
      .prepare(
        `INSERT INTO security_events (id, event_type, severity, actor_user_id, ip, detail_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        crypto.randomUUID(),
        params.eventType,
        params.severity,
        params.actorUserId ?? null,
        params.ip.slice(0, 128),
        JSON.stringify(params.detail),
        Date.now(),
      );
  }

  public listSecurityEvents(limit = 50): DbSecurityEventRecord[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    return this.db
      .prepare('SELECT * FROM security_events ORDER BY created_at DESC LIMIT ?')
      .all(safeLimit) as unknown as DbSecurityEventRecord[];
  }

  public insertAdminAuditLog(params: {
    adminUserId: string;
    action: string;
    target: string;
    metadata: Record<string, unknown>;
    ip: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO admin_audit_logs (id, admin_user_id, action, target, metadata_json, ip, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        crypto.randomUUID(),
        params.adminUserId,
        params.action,
        params.target,
        JSON.stringify(params.metadata),
        params.ip.slice(0, 128),
        Date.now(),
      );
  }

  public listAdminAuditLogs(limit = 50): DbAdminAuditRecord[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    return this.db
      .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT ?')
      .all(safeLimit) as unknown as DbAdminAuditRecord[];
  }

  public insertUploadedAsset(params: {
    ownerUserId: string;
    storedFilename: string;
    originalFilename: string;
    mimeType: string;
    byteSize: number;
    sha256: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO uploaded_assets (id, owner_user_id, stored_filename, original_filename, mime_type, byte_size, sha256, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        crypto.randomUUID(),
        params.ownerUserId,
        params.storedFilename,
        params.originalFilename.slice(0, 200),
        params.mimeType,
        params.byteSize,
        params.sha256,
        Date.now(),
      );
  }

  public close(): void {
    this.db.close();
  }
}
