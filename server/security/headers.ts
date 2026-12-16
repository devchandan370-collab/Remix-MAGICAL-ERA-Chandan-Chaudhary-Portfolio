import type { NextFunction, Request, Response } from 'express';
import type { SecurityMonitor } from './monitor.ts';

function normalizeOrigin(origin: string): string {
  try {
    return new URL(origin).origin.toLowerCase();
  } catch {
    return '';
  }
}

export function buildAllowedOrigins(req: Request, isProduction: boolean): Set<string> {
  const allowed = new Set<string>();

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    const norm = normalizeOrigin(appUrl);
    if (norm) allowed.add(norm);
  }

  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || String(req.headers.host || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();

  if (host) {
    allowed.add(`${proto}://${host}`.toLowerCase());
    allowed.add(`https://${host}`.toLowerCase());
    if (!isProduction) {
      allowed.add(`http://${host}`.toLowerCase());
    }
  }

  if (!isProduction) {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }

  return allowed;
}

export function securityHeadersMiddleware(isProduction: boolean) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

    // Enforce HSTS whenever served over HTTPS or behind TLS proxy in production
    const isHttps =
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '')
        .toLowerCase()
        .includes('https');
    if (isHttps || isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }

    // Content Security Policy preserving Google Fonts, Three.js shaders/WebGL, and AI Studio preview iframe
    const csp = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "media-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://*.google.com",
    ].join('; ');
    res.setHeader('Content-Security-Policy', csp);

    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }

    next();
  };
}

export function blockDangerousStaticAssetsMiddleware(monitor: SecurityMonitor) {
  return (req: Request, res: Response, next: NextFunction) => {
    const cleanPath = req.path.toLowerCase();
    if (
      cleanPath.startsWith('/assets/') &&
      (cleanPath.endsWith('.htm') ||
        cleanPath.endsWith('.html') ||
        cleanPath.endsWith('.svg') ||
        cleanPath.endsWith('.js') ||
        cleanPath.endsWith('.mjs'))
    ) {
      monitor.recordEvent({
        eventType: 'RESTRICTED_STATIC_ASSET_REQUESTED',
        severity: 'medium',
        ip: req.ip || 'unknown',
        detail: { path: req.path },
      });
      res.status(404).json({ ok: false, error: 'Asset not found' });
      return;
    }
    next();
  };
}

export function strictApiOriginAndCsrfMiddleware(
  monitor: SecurityMonitor,
  isProduction: boolean,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigins = buildAllowedOrigins(req, isProduction);
    const originHeader = req.headers.origin ? normalizeOrigin(String(req.headers.origin)) : '';

    if (originHeader) {
      if (!allowedOrigins.has(originHeader)) {
        monitor.recordEvent({
          eventType: 'CORS_ORIGIN_BLOCKED',
          severity: 'high',
          ip: req.ip || 'unknown',
          detail: { origin: originHeader, path: req.path, method: req.method },
        });
        res.status(403).json({ ok: false, error: 'Origin not permitted' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With',
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (isMutation) {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (contentType && !contentType.includes('application/json')) {
        res.status(415).json({ ok: false, error: 'Content-Type must be application/json' });
        return;
      }

      // CSRF protection: verify either trusted Origin or explicit non-simple header (Authorization / X-Requested-With)
      const hasBearer = String(req.headers.authorization || '').startsWith('Bearer ');
      const hasCustomHeader = Boolean(req.headers['x-requested-with']);
      if (!originHeader && !hasBearer && !hasCustomHeader) {
        monitor.recordEvent({
          eventType: 'CSRF_HEADER_MISSING',
          severity: 'medium',
          ip: req.ip || 'unknown',
          detail: { path: req.path, method: req.method },
        });
        res.status(403).json({ ok: false, error: 'Missing required CSRF protection header' });
        return;
      }
    }

    next();
  };
}
