import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { sanitizeSingleLine, validateContactInquiry } from './src/utils/portfolioLogic.ts';
import { SecurityDatabase } from './server/security/database.ts';
import { SecurityMonitor } from './server/security/monitor.ts';
import {
  blockDangerousStaticAssetsMiddleware,
  securityHeadersMiddleware,
  strictApiOriginAndCsrfMiddleware,
} from './server/security/headers.ts';
import { createSecurityRouter } from './server/security/routes.ts';
import {
  detectSuspiciousPayload,
  validateSafeExternalFetchUrl,
  validateTopic,
} from './server/security/validators.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const RECIPIENT_EMAIL = process.env.INQUIRY_RECIPIENT_EMAIL?.trim() || '';
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const PINNED_RESEND_HOSTS = new Set(['api.resend.com']);
const PINNED_RELAY_HOSTS = new Set(['formsubmit.co']);

// Lightweight in-memory rate limiter per IP (15 requests per 15 minutes)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 2000) {
    for (const [key, entry] of ipHits.entries()) {
      if (entry.resetAt <= now) ipHits.delete(key);
    }
  }
  const current = ipHits.get(ip);
  if (!current || current.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > RATE_MAX_REQUESTS;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function deliverViaSmtp(payload: {
  name: string;
  contact: string;
  topic: string;
  message: string;
}): Promise<boolean> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass || !RECIPIENT_EMAIL) return false;

  const port = Number(process.env.SMTP_PORT) || 465;
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const safeSubject = `[MAGICAL ERA] New Inquiry (${payload.topic}) from ${payload.name}`;
  const textBody = [
    'New portfolio inquiry received on MAGICAL ERA:',
    '',
    `Name: ${payload.name}`,
    `Contact: ${payload.contact}`,
    `Topic: ${payload.topic}`,
    '',
    'Message:',
    payload.message,
  ].join('\n');

  const htmlBody = `
    <div style="font-family:sans-serif;max-width:600px;padding:20px;background:#120C09;color:#F7F1E5;border:1px solid #D4AF37;border-radius:10px;">
      <h2 style="color:#F5D061;margin-top:0;">MAGICAL ERA — New Portfolio Inquiry</h2>
      <p><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
      <p><strong>Contact:</strong> ${escapeHtml(payload.contact)}</p>
      <p><strong>Interest Area:</strong> ${escapeHtml(payload.topic)}</p>
      <hr style="border:none;border-top:1px solid rgba(212,175,55,0.3);margin:16px 0;" />
      <p style="white-space:pre-wrap;">${escapeHtml(payload.message)}</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"MAGICAL ERA Portfolio" <${user}>`,
    to: RECIPIENT_EMAIL,
    subject: safeSubject,
    text: textBody,
    html: htmlBody,
  });

  return true;
}

async function deliverViaResend(payload: {
  name: string;
  contact: string;
  topic: string;
  message: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !RECIPIENT_EMAIL) return false;

  const targetUrl = validateSafeExternalFetchUrl(
    'https://api.resend.com/emails',
    PINNED_RESEND_HOSTS,
  );

  const response = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'MAGICAL ERA <onboarding@resend.dev>',
      to: [RECIPIENT_EMAIL],
      subject: `[MAGICAL ERA] New Inquiry (${payload.topic}) from ${payload.name}`,
      text: `Name: ${payload.name}\nContact: ${payload.contact}\nTopic: ${payload.topic}\n\n${payload.message}`,
    }),
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  });

  return response.ok;
}

async function deliverViaRelay(payload: {
  name: string;
  contact: string;
  topic: string;
  message: string;
}): Promise<{ ok: boolean; activationNeeded: boolean }> {
  if (process.env.ENABLE_EXTERNAL_FORM_RELAY !== 'true' || !RECIPIENT_EMAIL) {
    return { ok: false, activationNeeded: false };
  }

  const targetUrl = validateSafeExternalFetchUrl(
    `https://formsubmit.co/ajax/${encodeURIComponent(RECIPIENT_EMAIL)}`,
    PINNED_RELAY_HOSTS,
  );
  const referer = process.env.APP_URL?.trim() || 'https://magicalera.dev';

  const response = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Referer: referer,
      Origin: referer,
      'User-Agent': 'MAGICAL-ERA-Portfolio/1.0',
    },
    body: JSON.stringify({
      name: payload.name,
      contact: payload.contact,
      topic: payload.topic,
      message: payload.message,
      _subject: `[MAGICAL ERA] New Inquiry from ${payload.name}`,
      _template: 'table',
      _captcha: 'false',
    }),
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  });

  if (!response.ok) {
    return { ok: false, activationNeeded: false };
  }

  const data = (await response.json().catch(() => null)) as {
    success?: string | boolean;
    message?: string;
  } | null;

  const msg = String(data?.message || '').toLowerCase();
  const activationNeeded = msg.includes('activation') || msg.includes('confirm');
  const ok = data?.success === true || data?.success === 'true';

  return { ok, activationNeeded };
}

async function createServer() {
  const securityDb = new SecurityDatabase();
  const monitor = new SecurityMonitor(securityDb);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware(IS_PRODUCTION));
  app.use(blockDangerousStaticAssetsMiddleware(monitor));

  // Larger JSON body limit scoped strictly to authenticated admin file upload endpoint
  app.use('/api/admin/assets/upload', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '32kb' }));

  // Handle malformed JSON safely without leaking Express stack traces
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ ok: false, error: 'Malformed JSON request body.' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ ok: false, error: 'Request payload exceeds size limit.' });
      return;
    }
    next(err);
  });

  app.use('/api', strictApiOriginAndCsrfMiddleware(monitor, IS_PRODUCTION));
  app.use('/api', createSecurityRouter({ db: securityDb, monitor }));

  app.post('/api/inquiry', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      monitor.recordEvent({
        eventType: 'INQUIRY_RATE_LIMITED',
        severity: 'medium',
        ip: clientIp,
        detail: {},
      });
      res.status(429).json({
        ok: false,
        error: 'Too many inquiries sent recently. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    const rawInput = {
      name: typeof body.name === 'string' ? body.name : '',
      contact: typeof body.contact === 'string' ? body.contact : '',
      topic: validateTopic(body.topic),
      message: typeof body.message === 'string' ? body.message : '',
    };

    const probe = detectSuspiciousPayload(
      `${rawInput.name} ${rawInput.contact} ${rawInput.message}`,
    );
    if (probe) {
      monitor.recordEvent({
        eventType: 'SUSPICIOUS_INPUT_PROBE',
        severity: 'high',
        ip: clientIp,
        detail: { probe, endpoint: '/api/inquiry' },
      });
    }

    const validation = validateContactInquiry(rawInput);
    if (!validation.valid) {
      res.status(400).json({ ok: false, errors: validation.errors });
      return;
    }

    const cleanPayload = {
      name: sanitizeSingleLine(rawInput.name, 120),
      contact: sanitizeSingleLine(rawInput.contact, 160),
      topic: rawInput.topic,
      message: rawInput.message
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
        .slice(0, 2000),
    };

    try {
      const sentSmtp = await deliverViaSmtp(cleanPayload);
      if (sentSmtp) {
        res.status(200).json({
          ok: true,
          delivered: true,
          message: 'Your inquiry has been sent directly.',
        });
        return;
      }

      const sentResend = await deliverViaResend(cleanPayload);
      if (sentResend) {
        res.status(200).json({
          ok: true,
          delivered: true,
          message: 'Your inquiry has been sent directly.',
        });
        return;
      }

      const relayResult = await deliverViaRelay(cleanPayload);
      if (relayResult.ok) {
        res.status(200).json({
          ok: true,
          delivered: true,
          message: relayResult.activationNeeded
            ? 'Inquiry submitted. First-time email activation has been dispatched.'
            : 'Your inquiry has been sent directly.',
        });
        return;
      }

      res.status(502).json({
        ok: false,
        error: 'Unable to dispatch email right now. Please try again or reach out by phone.',
      });
    } catch (err) {
      console.error('Inquiry email delivery error:', err instanceof Error ? err.message : 'unknown');
      res.status(502).json({
        ok: false,
        error: 'Email service is temporarily unavailable. Please reach out via phone or Instagram.',
      });
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'Endpoint not found' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny', index: 'index.html' }));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAGICAL ERA server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
