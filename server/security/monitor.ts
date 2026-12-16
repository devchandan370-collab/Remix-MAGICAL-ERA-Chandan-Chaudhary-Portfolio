import type { SecurityDatabase } from './database.ts';

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;
const STUFFING_WINDOW_MS = 10 * 60 * 1000;
const STUFFING_MAX_FAILURES_PER_IP = 10;
const STUFFING_DISTINCT_EMAIL_THRESHOLD = 3;

interface IpAuthTracker {
  failures: number;
  distinctEmails: Set<string>;
  resetAt: number;
  blockedUntil: number | null;
}

export class SecurityMonitor {
  private readonly db: SecurityDatabase;
  private readonly ipTrackers = new Map<string, IpAuthTracker>();

  constructor(db: SecurityDatabase) {
    this.db = db;
  }

  public isIpAuthBlocked(ip: string): boolean {
    const tracker = this.ipTrackers.get(ip);
    if (!tracker) return false;
    const now = Date.now();
    if (tracker.blockedUntil && tracker.blockedUntil > now) {
      return true;
    }
    if (tracker.resetAt <= now) {
      this.ipTrackers.delete(ip);
    }
    return false;
  }

  public trackFailedAuthAttempt(ip: string, email: string, reason: string): boolean {
    const now = Date.now();
    if (this.ipTrackers.size > 2000) {
      for (const [k, v] of this.ipTrackers.entries()) {
        if (v.resetAt <= now && (!v.blockedUntil || v.blockedUntil <= now)) {
          this.ipTrackers.delete(k);
        }
      }
    }

    let tracker = this.ipTrackers.get(ip);
    if (!tracker || tracker.resetAt <= now) {
      tracker = {
        failures: 0,
        distinctEmails: new Set<string>(),
        resetAt: now + STUFFING_WINDOW_MS,
        blockedUntil: null,
      };
      this.ipTrackers.set(ip, tracker);
    }

    tracker.failures += 1;
    if (email) {
      tracker.distinctEmails.add(email.toLowerCase());
    }

    const isStuffing =
      tracker.distinctEmails.size >= STUFFING_DISTINCT_EMAIL_THRESHOLD &&
      tracker.failures >= 6;
    const isBurst = tracker.failures >= STUFFING_MAX_FAILURES_PER_IP;

    if (isStuffing || isBurst) {
      tracker.blockedUntil = now + ACCOUNT_LOCKOUT_MS;
      this.recordEvent({
        eventType: isStuffing ? 'CREDENTIAL_STUFFING_DETECTED' : 'BRUTE_FORCE_IP_BLOCKED',
        severity: 'critical',
        ip,
        detail: {
          failures: tracker.failures,
          distinctTargets: tracker.distinctEmails.size,
          reason,
        },
      });
      return true;
    }

    this.recordEvent({
      eventType: 'LOGIN_FAILED',
      severity: 'medium',
      ip,
      detail: { email: email.slice(0, 80), reason },
    });
    return false;
  }

  public recordEvent(params: {
    eventType: string;
    severity: 'info' | 'medium' | 'high' | 'critical';
    actorUserId?: string | null;
    ip: string;
    detail: Record<string, unknown>;
  }): void {
    this.db.insertSecurityEvent(params);
    if (params.severity === 'high' || params.severity === 'critical') {
      console.warn(
        `[SECURITY ALERT][${params.severity.toUpperCase()}] ${params.eventType} ip=${params.ip}`,
      );
    }
  }

  public getAdminDashboardSummary(): {
    recentEvents: ReturnType<SecurityDatabase['listSecurityEvents']>;
    highSeverityAlerts: ReturnType<SecurityDatabase['listSecurityEvents']>;
    adminAuditLogs: ReturnType<SecurityDatabase['listAdminAuditLogs']>;
    totalUsers: number;
    totalAdmins: number;
  } {
    const recentEvents = this.db.listSecurityEvents(40);
    const highSeverityAlerts = recentEvents.filter(
      (ev) => ev.severity === 'high' || ev.severity === 'critical',
    );
    const adminAuditLogs = this.db.listAdminAuditLogs(40);

    return {
      recentEvents,
      highSeverityAlerts,
      adminAuditLogs,
      totalUsers: this.db.countUsers(),
      totalAdmins: this.db.countAdmins(),
    };
  }
}
