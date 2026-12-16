import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';

export const ALLOWED_INQUIRY_TOPICS = new Set([
  'Web Development',
  'App Development',
  'Coding & Programming',
  'UI/UX Designing',
  'Creative Projects',
]);

const COMMON_WEAK_PASSWORDS = new Set([
  'password123',
  '1234567890',
  'qwerty12345',
  'admin12345',
  'letmein123',
  'welcome123',
]);

export function validateEmail(raw: unknown): { valid: boolean; normalized: string; error?: string } {
  if (typeof raw !== 'string') {
    return { valid: false, normalized: '', error: 'Email address is required.' };
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 5 || normalized.length > 254) {
    return { valid: false, normalized, error: 'Please enter a valid email address.' };
  }
  if (!/^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/.test(normalized)) {
    return { valid: false, normalized, error: 'Please enter a valid email address.' };
  }
  return { valid: true, normalized };
}

export function validatePasswordStrength(raw: unknown): { valid: boolean; error?: string } {
  if (typeof raw !== 'string') {
    return { valid: false, error: 'Password is required.' };
  }
  if (raw.length < 10) {
    return { valid: false, error: 'Password must be at least 10 characters long.' };
  }
  if (raw.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (COMMON_WEAK_PASSWORDS.has(raw.toLowerCase())) {
    return { valid: false, error: 'Please choose a stronger, non-common password.' };
  }
  if (!/[a-z]/.test(raw) || !/[A-Z]/.test(raw) || !/\d/.test(raw) || !/[^A-Za-z0-9]/.test(raw)) {
    return {
      valid: false,
      error: 'Password must include uppercase, lowercase, a number, and a special character.',
    };
  }
  return { valid: true };
}

export function validateTopic(raw: unknown): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (ALLOWED_INQUIRY_TOPICS.has(trimmed)) {
      return trimmed;
    }
  }
  return 'Web Development';
}

function isPrivateOrReservedIp(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, '');
  const version = net.isIP(bare);
  if (version === 4) {
    const octets = bare.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = bare.toLowerCase();
    if (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fe80:') ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:169.254.') ||
      lower.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    return false;
  }
  return false;
}

/**
 * Validates outbound server-side fetch URLs to prevent SSRF attacks.
 */
export function validateSafeExternalFetchUrl(
  rawUrl: string,
  allowedHosts?: ReadonlySet<string>,
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid outbound URL');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Outbound URL must use HTTPS');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Outbound URL must not embed credentials');
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (
    hostLower === 'localhost' ||
    hostLower.endsWith('.local') ||
    hostLower.endsWith('.internal') ||
    isPrivateOrReservedIp(hostLower)
  ) {
    throw new Error('Outbound URL points to a restricted host or private IP range');
  }

  if (allowedHosts && !allowedHosts.has(hostLower)) {
    throw new Error('Outbound URL host is not on the allowlist');
  }

  return parsed;
}

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_SPECS = new Map<string, { ext: '.png' | '.jpg' | '.jpeg' | '.webp'; mimes: Set<string> }>([
  ['.png', { ext: '.png', mimes: new Set(['image/png']) }],
  ['.jpg', { ext: '.jpg', mimes: new Set(['image/jpeg']) }],
  ['.jpeg', { ext: '.jpeg', mimes: new Set(['image/jpeg']) }],
  ['.webp', { ext: '.webp', mimes: new Set(['image/webp']) }],
]);

function detectMagicImageFormat(buf: Buffer): 'png' | 'jpeg' | 'webp' | null {
  if (buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export interface ValidatedUploadResult {
  ok: boolean;
  error?: string;
  storedFilename?: string;
  canonicalMime?: string;
  sha256?: string;
}

export function validateImageUploadBuffer(
  buffer: Buffer,
  originalName: string,
  declaredMime: string,
): ValidatedUploadResult {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'File exceeds the 2 MB maximum upload size.' };
  }

  const baseName = path.basename(originalName || '');
  const ext = path.extname(baseName).toLowerCase();
  const spec = ALLOWED_IMAGE_SPECS.get(ext);
  if (!spec) {
    return { ok: false, error: 'Only PNG, JPG, JPEG, and WebP images are permitted.' };
  }

  const normalizedMime = (declaredMime || '').trim().toLowerCase();
  if (!spec.mimes.has(normalizedMime)) {
    return { ok: false, error: 'Declared MIME type does not match allowed image extension.' };
  }

  // Reject any embedded HTML/SVG/script signatures in header bytes
  const headText = buffer.subarray(0, Math.min(buffer.length, 512)).toString('utf8').toLowerCase();
  if (
    headText.includes('<svg') ||
    headText.includes('<script') ||
    headText.includes('<!doctype') ||
    headText.includes('<html')
  ) {
    return { ok: false, error: 'Executable or markup content is forbidden inside image uploads.' };
  }

  const magic = detectMagicImageFormat(buffer);
  const expectedMagic = ext === '.png' ? 'png' : ext === '.webp' ? 'webp' : 'jpeg';
  if (magic !== expectedMagic) {
    return { ok: false, error: 'File content signature does not match the claimed image format.' };
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const storedFilename = `${crypto.randomUUID()}${spec.ext}`;
  const canonicalMime = expectedMagic === 'png' ? 'image/png' : expectedMagic === 'webp' ? 'image/webp' : 'image/jpeg';

  return {
    ok: true,
    storedFilename,
    canonicalMime,
    sha256,
  };
}

export function confineUploadPath(baseDir: string, filename: string): string {
  const safeName = path.basename(filename);
  if (!safeName || safeName === '.' || safeName === '..') {
    throw new Error('Invalid filename');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, safeName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Path traversal attempt blocked');
  }
  return resolvedTarget;
}

export function detectSuspiciousPayload(input: string): string | null {
  if (!input) return null;
  if (/(<script[\s>]|javascript:|onerror\s*=|onload\s*=)/i.test(input)) {
    return 'xss_probe';
  }
  if (/(\bunion\s+select\b|'\s*or\s*'1'\s*=\s*'1|\bdrop\s+table\b|--\s*$)/i.test(input)) {
    return 'sqli_probe';
  }
  if (/(\.\.[\\/]){2,}/.test(input)) {
    return 'path_traversal_probe';
  }
  return null;
}
