import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import type { SecurityDatabase } from './database.ts';
import { confineUploadPath } from './validators.ts';

export interface BackupVerificationResult {
  ok: boolean;
  backupFilename: string;
  byteSize: number;
  sha256: string;
  integrityCheck: string;
  verifiedUserCount: number;
}

export async function createAndVerifyDatabaseBackup(
  securityDb: SecurityDatabase,
  backupDir?: string,
): Promise<BackupVerificationResult> {
  if (securityDb.dbPath === ':memory:') {
    throw new Error('Cannot snapshot an in-memory database to disk without a file path');
  }

  const targetDir = path.resolve(backupDir || path.join(path.dirname(securityDb.dbPath), 'backups'));
  fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFilename = `security-backup-${stamp}-${crypto.randomBytes(4).toString('hex')}.db`;
  const resolvedBackupPath = confineUploadPath(targetDir, backupFilename);

  await backup(securityDb.db, resolvedBackupPath);

  const fileBytes = fs.readFileSync(resolvedBackupPath);
  const sha256 = crypto.createHash('sha256').update(fileBytes).digest('hex');

  // Verify recovery by opening the backup in read-only isolation and running integrity checks
  const verifyConn = new DatabaseSync(resolvedBackupPath, { readOnly: true });
  try {
    const checkRow = verifyConn.prepare('PRAGMA integrity_check').get() as {
      integrity_check?: string;
    };
    const integrityCheck = String(checkRow?.integrity_check || 'unknown');
    if (integrityCheck.toLowerCase() !== 'ok') {
      throw new Error(`Backup integrity check failed: ${integrityCheck}`);
    }

    const userRow = verifyConn.prepare('SELECT COUNT(*) AS count FROM users').get() as {
      count: number;
    };
    const verifiedUserCount = Number(userRow?.count || 0);

    // Keep only the 5 most recent backups to limit disk growth
    const allBackups = fs
      .readdirSync(targetDir)
      .filter((name) => name.startsWith('security-backup-') && name.endsWith('.db'))
      .sort()
      .reverse();
    for (const stale of allBackups.slice(5)) {
      const stalePath = confineUploadPath(targetDir, stale);
      fs.rmSync(stalePath, { force: true });
    }

    return {
      ok: true,
      backupFilename,
      byteSize: fileBytes.length,
      sha256,
      integrityCheck,
      verifiedUserCount,
    };
  } finally {
    verifyConn.close();
  }
}
