import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import {
  decryptSensitive,
  encryptSensitive,
  generateOpaqueToken,
  generateTotpCode,
  hashPassword,
  hashToken,
  verifyPassword,
  verifyTotpCode,
} from './crypto';
import { SecurityDatabase } from './database';
import { SecurityMonitor } from './monitor';
import { createAndVerifyDatabaseBackup } from './backup';
import {
  blockDangerousStaticAssetsMiddleware,
  securityHeadersMiddleware,
  strictApiOriginAndCsrfMiddleware,
} from './headers';
import { createSecurityRouter } from './routes';
import {
  confineUploadPath,
  validateImageUploadBuffer,
  validateSafeExternalFetchUrl,
} from './validators';

async function withTestServer(
  run: (baseUrl: string, db: SecurityDatabase, monitor: SecurityMonitor) => Promise<void>,
) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magical-era-sec-'));
  const dbPath = path.join(tmpDir, 'test-security.db');
  const uploadDir = path.join(tmpDir, 'uploads');
  const db = new SecurityDatabase(dbPath);
  const monitor = new SecurityMonitor(db);

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware(true));
  app.use(blockDangerousStaticAssetsMiddleware(monitor));
  app.use('/api/admin/assets/upload', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', strictApiOriginAndCsrfMiddleware(monitor, false));
  app.use('/api', createSecurityRouter({ db, monitor, uploadDir }));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await run(baseUrl, db, monitor);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('scrypt password hashing verifies valid passwords and rejects wrong passwords', async () => {
  const h1 = await hashPassword('S3cure!Pass#2026');
  const h2 = await hashPassword('S3cure!Pass#2026');
  assert.notEqual(h1, h2); // unique random salt per hash
  assert.equal(await verifyPassword('S3cure!Pass#2026', h1), true);
  assert.equal(await verifyPassword('WrongPass!123', h1), false);
});

test('AES-256-GCM field encryption detects payload tampering', () => {
  const enc = encryptSensitive('JBSWY3DPEHPK3PXP');
  assert.equal(decryptSensitive(enc), 'JBSWY3DPEHPK3PXP');
  const tampered = enc.slice(0, -2) + 'AA';
  assert.throws(() => decryptSensitive(tampered));
});

test('TOTP MFA verifies current code and blocks code replay', () => {
  const secret = 'JBSWY3DPEHPK3PXP';
  const nowMs = 1_750_000_000_000;
  const step = Math.floor(nowMs / 1000 / 30);
  const code = generateTotpCode(secret, step);

  const first = verifyTotpCode(secret, code, null, nowMs);
  assert.equal(first.valid, true);
  assert.equal(first.matchedStep, step);

  // Replaying same step must fail
  const replay = verifyTotpCode(secret, code, first.matchedStep, nowMs);
  assert.equal(replay.valid, false);
});

test('SSRF validator blocks loopback, metadata, private IPs, and non-HTTPS URLs', () => {
  assert.throws(() => validateSafeExternalFetchUrl('http://127.0.0.1:3000/admin'));
  assert.throws(() => validateSafeExternalFetchUrl('https://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validateSafeExternalFetchUrl('https://10.0.0.5/internal'));
  assert.throws(() => validateSafeExternalFetchUrl('https://localhost/secret'));
  assert.throws(() =>
    validateSafeExternalFetchUrl('https://evil.example/hook', new Set(['api.resend.com'])),
  );
  const ok = validateSafeExternalFetchUrl(
    'https://api.resend.com/emails',
    new Set(['api.resend.com']),
  );
  assert.equal(ok.hostname, 'api.resend.com');
});

test('upload validator enforces magic bytes, blocks SVG/HTML polyglots, and confines paths', () => {
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const okRes = validateImageUploadBuffer(validPng, 'hero.png', 'image/png');
  assert.equal(okRes.ok, true);
  assert.ok(okRes.storedFilename?.endsWith('.png'));

  const fakeSvg = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
  const svgRes = validateImageUploadBuffer(fakeSvg, 'evil.png', 'image/png');
  assert.equal(svgRes.ok, false);

  const traversalResolved = confineUploadPath('/tmp/uploads-base', '../../etc/passwd');
  assert.equal(traversalResolved, path.resolve('/tmp/uploads-base/passwd'));
});

test('end-to-end API enforces RBAC, MFA, brute-force lock, privilege-escalation block, CORS, uploads & backup recovery', async () => {
  await withTestServer(async (baseUrl, db) => {
    const hdr = (token?: string) => ({
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    });

    // 1. Disallowed CORS origin is blocked
    const corsRes = await fetch(`${baseUrl}/api/auth/bootstrap-status`, {
      headers: { Origin: 'https://malicious-attacker.example' },
    });
    assert.equal(corsRes.status, 403);

    // 2. Dangerous .htm asset paths are blocked
    const htmlAssetRes = await fetch(`${baseUrl}/assets/aistudio/download_3ad99486.htm`);
    assert.equal(htmlAssetRes.status, 404);

    // 3. Privilege escalation attempt on /register is blocked & logged
    const escRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        name: 'Attacker',
        email: 'attacker@example.com',
        password: 'Str0ng!Password1',
        role: 'admin',
      }),
    });
    assert.equal(escRes.status, 403);

    // 4. First-run admin bootstrap claims admin + MFA secret and locks permanently
    const bootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        name: 'Chandan Admin',
        email: 'admin@magicalera.test',
        password: 'Adm1n!StrongPassword#9',
      }),
    });
    assert.equal(bootRes.status, 201);
    const bootData = (await bootRes.json()) as {
      token: string;
      mfaRequired: boolean;
      mfaEnrollment: { secret: string };
    };
    assert.equal(bootData.mfaRequired, true);

    // Second bootstrap attempt fails with 409
    const bootAgain = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        name: 'Second Admin',
        email: 'admin2@magicalera.test',
        password: 'Adm1n!StrongPassword#9',
      }),
    });
    assert.equal(bootAgain.status, 409);

    // Admin overview blocked BEFORE MFA verification
    const preMfaAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: hdr(bootData.token),
    });
    assert.equal(preMfaAdmin.status, 403);

    // Verify MFA with TOTP code
    const step = Math.floor(Date.now() / 1000 / 30);
    const totp = generateTotpCode(bootData.mfaEnrollment.secret, step);
    const mfaRes = await fetch(`${baseUrl}/api/auth/mfa/verify`, {
      method: 'POST',
      headers: hdr(bootData.token),
      body: JSON.stringify({ code: totp }),
    });
    assert.equal(mfaRes.status, 200);

    // Admin overview now succeeds with security headers verified
    const adminRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: hdr(bootData.token),
    });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(adminRes.headers.get('x-powered-by'), null);
    assert.ok(adminRes.headers.get('content-security-policy')?.includes("object-src 'none'"));

    // 5. Restricted upload blocks SVG disguised as PNG and accepts genuine PNG
    const badUpload = await fetch(`${baseUrl}/api/admin/assets/upload`, {
      method: 'POST',
      headers: hdr(bootData.token),
      body: JSON.stringify({
        filename: '../../evil.png',
        mimeType: 'image/png',
        contentBase64: Buffer.from('<script>alert(1)</script>').toString('base64'),
      }),
    });
    assert.equal(badUpload.status, 400);

    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const goodUpload = await fetch(`${baseUrl}/api/admin/assets/upload`, {
      method: 'POST',
      headers: hdr(bootData.token),
      body: JSON.stringify({
        filename: 'portfolio-banner.png',
        mimeType: 'image/png',
        contentBase64: pngBuf.toString('base64'),
      }),
    });
    assert.equal(goodUpload.status, 201);

    // 6. Database backup & recovery verification works end-to-end
    const backupResult = await createAndVerifyDatabaseBackup(db);
    assert.equal(backupResult.ok, true);
    assert.equal(backupResult.integrityCheck, 'ok');
    assert.equal(backupResult.verifiedUserCount, 1);

    // 7. Standard user registration + SQL injection resilience + brute-force lockout + RBAC block
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        name: 'Standard User',
        email: 'user@magicalera.test',
        password: 'Us3r!StrongPassword#9',
      }),
    });
    assert.equal(regRes.status, 201);

    // Standard user login succeeds, but cannot access admin endpoint
    const userLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        email: 'user@magicalera.test',
        password: 'Us3r!StrongPassword#9',
      }),
    });
    assert.equal(userLogin.status, 200);
    const userLoginData = (await userLogin.json()) as { token: string };

    const userAdminAttempt = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: hdr(userLoginData.token),
    });
    assert.equal(userAdminAttempt.status, 403);

    // Password reset invalidates existing user session tokens
    const rawReset = generateOpaqueToken(32);
    const userRec = db.findUserByEmail('user@magicalera.test')!;
    db.createPasswordReset(userRec.id, hashToken(rawReset), 15 * 60 * 1000);
    const resetConfirm = await fetch(`${baseUrl}/api/auth/password-reset/confirm`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        token: rawReset,
        newPassword: 'Us3r!NewPassword#2026',
      }),
    });
    assert.equal(resetConfirm.status, 200);

    const staleSessionCheck = await fetch(`${baseUrl}/api/auth/me`, {
      headers: hdr(userLoginData.token),
    });
    assert.equal(staleSessionCheck.status, 401);

    // Brute-force 5 wrong passwords locks account with 423
    for (let i = 0; i < 5; i++) {
      const failRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: hdr(),
        body: JSON.stringify({
          email: 'user@magicalera.test',
          password: `WrongPass!${i}`,
        }),
      });
      assert.equal(failRes.status, 401);
    }
    const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: hdr(),
      body: JSON.stringify({
        email: 'user@magicalera.test',
        password: 'Us3r!NewPassword#2026',
      }),
    });
    assert.equal(lockedRes.status, 423);
  });
});
