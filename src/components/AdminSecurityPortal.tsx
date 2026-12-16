import React, { useEffect, useState } from 'react';
import { safeExternalUrl } from '../utils/portfolioLogic';

interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  mfaEnabled: boolean;
}

interface SecurityEventItem {
  id: string;
  event_type: string;
  severity: string;
  ip: string;
  created_at: number;
}

interface AdminAuditItem {
  id: string;
  action: string;
  target: string;
  ip: string;
  created_at: number;
}

interface AdminOverviewSummary {
  recentEvents: SecurityEventItem[];
  highSeverityAlerts: SecurityEventItem[];
  adminAuditLogs: AdminAuditItem[];
  totalUsers: number;
  totalAdmins: number;
}

export const AdminSecurityPortal: React.FC = () => {
  // Token kept strictly in React memory (never localStorage or sessionStorage)
  const [token, setToken] = useState<string>('');
  const [user, setUser] = useState<SafeUser | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'login' | 'bootstrap' | 'register' | 'reset'>('login');

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaEnrollment, setMfaEnrollment] = useState<{ secret: string; otpauthUri: string } | null>(
    null,
  );
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [overview, setOverview] = useState<AdminOverviewSummary | null>(null);
  const [backupMessage, setBackupMessage] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');

  const apiHeaders = (authToken?: string): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    const activeToken = authToken ?? token;
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    return headers;
  };

  const refreshBootstrapStatus = async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status', {
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      const data = (await res.json()) as { ok?: boolean; hasAdmin?: boolean };
      if (data.ok) {
        const claimed = Boolean(data.hasAdmin);
        setHasAdmin(claimed);
        if (!claimed) setMode('bootstrap');
      }
    } catch {
      setErrorMessage('Unable to reach authentication service.');
    }
  };

  useEffect(() => {
    void refreshBootstrapStatus();
  }, []);

  const loadAdminOverview = async (activeToken: string) => {
    const res = await fetch('/api/admin/overview', {
      headers: apiHeaders(activeToken),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      summary?: AdminOverviewSummary;
    };
    if (res.ok && data.ok && data.summary) {
      setOverview(data.summary);
      setErrorMessage('');
    } else if (data.error) {
      setErrorMessage(data.error);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    const res = await fetch('/api/auth/bootstrap-admin', {
      method: 'POST',
      headers: apiHeaders(''),
      body: JSON.stringify({ email, name, password, bootstrapToken }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      token?: string;
      user?: SafeUser;
      mfaRequired?: boolean;
      mfaEnrollment?: { secret: string; otpauthUri: string };
    };
    if (!res.ok || !data.ok || !data.token || !data.user) {
      setErrorMessage(data.error || 'Failed to claim administrator account.');
      return;
    }
    setToken(data.token);
    setUser(data.user);
    setMfaRequired(Boolean(data.mfaRequired));
    setMfaEnrollment(data.mfaEnrollment ?? null);
    setHasAdmin(true);
    setStatusMessage('Administrator claimed. Enter the 6-digit authenticator code to unlock admin access.');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: apiHeaders(''),
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      token?: string;
      user?: SafeUser;
      mfaRequired?: boolean;
    };
    if (!res.ok || !data.ok || !data.token || !data.user) {
      setErrorMessage(data.error || 'Sign-in failed.');
      return;
    }
    setToken(data.token);
    setUser(data.user);
    setMfaRequired(Boolean(data.mfaRequired));
    setPassword('');
    if (!data.mfaRequired && data.user.role === 'admin') {
      await loadAdminOverview(data.token);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: apiHeaders(''),
      body: JSON.stringify({ email, name, password }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMessage(data.error || 'Registration failed.');
      return;
    }
    setStatusMessage('Account registered with standard user permissions. You may now sign in.');
    setMode('login');
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const res = await fetch('/api/auth/mfa/verify', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({ code: mfaCode }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string; mfaVerified?: boolean };
    if (!res.ok || !data.ok) {
      setErrorMessage(data.error || 'MFA verification failed.');
      return;
    }
    setMfaRequired(false);
    setMfaEnrollment(null);
    setMfaCode('');
    setStatusMessage('MFA verified.');
    if (user?.role === 'admin') {
      await loadAdminOverview(token);
    }
  };

  const handlePasswordResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const res = await fetch('/api/auth/password-reset/request', {
      method: 'POST',
      headers: apiHeaders(''),
      body: JSON.stringify({ email }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMessage(data.error || 'Password reset request failed.');
      return;
    }
    setStatusMessage(data.message || 'Reset request processed.');
  };

  const handlePasswordResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const res = await fetch('/api/auth/password-reset/confirm', {
      method: 'POST',
      headers: apiHeaders(''),
      body: JSON.stringify({ token: resetToken, newPassword }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMessage(data.error || 'Password reset confirmation failed.');
      return;
    }
    setStatusMessage(data.message || 'Password updated.');
    setResetToken('');
    setNewPassword('');
    setMode('login');
  };

  const handleVerifyBackup = async () => {
    setBackupMessage('');
    const res = await fetch('/api/admin/backups/verify', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({}),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      backup?: {
        backupFilename: string;
        integrityCheck: string;
        verifiedUserCount: number;
      };
    };
    if (!res.ok || !data.ok || !data.backup) {
      setBackupMessage(data.error || 'Backup verification failed.');
      return;
    }
    setBackupMessage(
      `Backup ${data.backup.backupFilename} created & verified (integrity: ${data.backup.integrityCheck}, accounts: ${data.backup.verifiedUserCount}).`,
    );
    await loadAdminOverview(token);
  };

  const handleFileCheckUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('');
    if (file.size > 2 * 1024 * 1024) {
      setUploadStatus('Rejected: exceeds 2 MB limit.');
      return;
    }
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const contentBase64 = btoa(binary);
    const res = await fetch('/api/admin/assets/upload', {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        contentBase64,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      asset?: { storedFilename: string; mimeType: string; byteSize: number };
    };
    if (!res.ok || !data.ok || !data.asset) {
      setUploadStatus(`Blocked: ${data.error || 'Upload validation failed.'}`);
      return;
    }
    setUploadStatus(
      `Stored safely as ${data.asset.storedFilename} (${data.asset.mimeType}, ${data.asset.byteSize} bytes).`,
    );
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({}),
      }).catch(() => {});
    }
    setToken('');
    setUser(null);
    setMfaRequired(false);
    setOverview(null);
    setMfaEnrollment(null);
  };

  return (
    <div className="min-h-screen bg-[#02040d] text-[#EDEDED] px-4 py-12 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between border-b border-[#38BDF8]/25 pb-6">
          <div>
            <p className="font-mono-tabular text-xs uppercase tracking-[0.16em] text-[#38BDF8]">
              MAGICAL ERA · Protected Portal
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#EDEDED]">
              Administrator Security Console
            </h1>
          </div>
          <a
            href={safeExternalUrl('https://localhost') === '#' ? '/' : '/'}
            className="btn-editorial-outline rounded-full px-4 py-2 text-xs font-medium"
          >
            Back to Portfolio
          </a>
        </div>

        {statusMessage && (
          <div className="mt-6 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-3 text-sm text-[#E0F2FE]">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="mt-6 rounded-xl border border-[#FF2E7E]/50 bg-[#FF2E7E]/15 px-4 py-3 text-sm text-[#FFE4EE]">
            {errorMessage}
          </div>
        )}

        {!user && (
          <div className="mt-8 rounded-2xl border border-[#38BDF8]/25 bg-[#040710] p-6 sm:p-8">
            <div className="flex flex-wrap gap-2 mb-6">
              {hasAdmin === false && (
                <button
                  type="button"
                  onClick={() => setMode('bootstrap')}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'bootstrap'
                      ? 'bg-[#38BDF8] text-black'
                      : 'border border-white/20 text-white/80'
                  }`}
                >
                  First-Run Admin Setup
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'login' ? 'bg-[#38BDF8] text-black' : 'border border-white/20 text-white/80'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#38BDF8] text-black'
                    : 'border border-white/20 text-white/80'
                }`}
              >
                Register Account
              </button>
              <button
                type="button"
                onClick={() => setMode('reset')}
                className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
                  mode === 'reset' ? 'bg-[#38BDF8] text-black' : 'border border-white/20 text-white/80'
                }`}
              >
                Reset Password
              </button>
            </div>

            {mode === 'bootstrap' && (
              <form onSubmit={handleBootstrapAdmin} className="space-y-4">
                <p className="text-sm text-[#CBD5EA]">
                  Claim the initial administrator account. This setup locks permanently once completed.
                </p>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Administrator Name"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Administrator Email"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Strong Password (10+ chars, upper, lower, number, symbol)"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  value={bootstrapToken}
                  onChange={(e) => setBootstrapToken(e.target.value)}
                  placeholder="Setup Token (if configured in ADMIN_BOOTSTRAP_TOKEN)"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <button type="submit" className="btn-editorial-primary rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer">
                  Claim Administrator Account
                </button>
              </form>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <button type="submit" className="btn-editorial-primary rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer">
                  Sign In
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Strong Password"
                  className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                />
                <button type="submit" className="btn-editorial-primary rounded-full px-6 py-2.5 text-sm font-semibold cursor-pointer">
                  Register User Account
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <div className="space-y-6">
                <form onSubmit={handlePasswordResetRequest} className="space-y-3">
                  <p className="text-xs uppercase tracking-wider text-[#38BDF8]">
                    Step 1 · Request Single-Use Reset Token
                  </p>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Account Email"
                    className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                  />
                  <button type="submit" className="btn-editorial-outline rounded-full px-5 py-2 text-xs font-medium cursor-pointer">
                    Send Reset Request
                  </button>
                </form>

                <form onSubmit={handlePasswordResetConfirm} className="space-y-3 border-t border-white/15 pt-5">
                  <p className="text-xs uppercase tracking-wider text-[#FF4D94]">
                    Step 2 · Confirm Reset Token
                  </p>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Reset Token"
                    className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                  />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New Strong Password"
                    className="w-full rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white"
                  />
                  <button type="submit" className="btn-editorial-primary rounded-full px-5 py-2 text-xs font-semibold cursor-pointer">
                    Update Password
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {user && mfaRequired && (
          <div className="mt-8 rounded-2xl border border-[#FF4D94]/30 bg-[#040710] p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#EDEDED]">
              Multi-Factor Authentication Required
            </h2>
            {mfaEnrollment && (
              <div className="rounded-xl border border-[#38BDF8]/30 bg-black p-4 text-xs space-y-2">
                <p className="text-[#38BDF8]">Add this TOTP secret to your Authenticator app:</p>
                <p className="font-mono-tabular break-all text-white">{mfaEnrollment.secret}</p>
              </div>
            )}
            <form onSubmit={handleVerifyMfa} className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="6-digit TOTP code"
                className="rounded-xl border border-white/20 bg-black px-4 py-2.5 text-sm text-white font-mono-tabular"
              />
              <button type="submit" className="btn-editorial-primary rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer">
                Verify Code
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-editorial-outline rounded-full px-4 py-2.5 text-xs cursor-pointer"
              >
                Sign Out
              </button>
            </form>
          </div>
        )}

        {user && !mfaRequired && (
          <div className="mt-8 space-y-6">
            <div className="flex items-center justify-between rounded-2xl border border-[#38BDF8]/25 bg-[#040710] p-6">
              <div>
                <p className="font-mono-tabular text-xs uppercase text-[#38BDF8]">
                  Authenticated · Role: {user.role}
                </p>
                <p className="mt-1 text-lg font-semibold text-white">
                  {user.name} ({user.email})
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-editorial-outline rounded-full px-4 py-2 text-xs cursor-pointer"
              >
                Sign Out
              </button>
            </div>

            {user.role === 'admin' && overview && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/15 bg-[#040710] p-5">
                    <p className="text-xs uppercase text-[#38BDF8]">Accounts</p>
                    <p className="mt-1 text-2xl font-bold">{overview.totalUsers}</p>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-[#040710] p-5">
                    <p className="text-xs uppercase text-[#FF4D94]">Security Alerts</p>
                    <p className="mt-1 text-2xl font-bold">{overview.highSeverityAlerts.length}</p>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-[#040710] p-5">
                    <p className="text-xs uppercase text-[#38BDF8]">Admin Audit Entries</p>
                    <p className="mt-1 text-2xl font-bold">{overview.adminAuditLogs.length}</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/15 bg-[#040710] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h3 className="font-display text-lg font-bold">
                      Database Backup &amp; Recovery Verification
                    </h3>
                    <button
                      type="button"
                      onClick={handleVerifyBackup}
                      className="btn-editorial-primary rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Run Verified Backup
                    </button>
                  </div>
                  {backupMessage && <p className="text-xs text-[#38BDF8]">{backupMessage}</p>}
                </div>

                <div className="rounded-2xl border border-white/15 bg-[#040710] p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold">
                    Restricted Image Upload Verification (PNG / JPG / WebP ≤ 2 MB)
                  </h3>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={handleFileCheckUpload}
                    className="block text-xs text-[#CBD5EA]"
                  />
                  {uploadStatus && <p className="text-xs text-[#FF4D94]">{uploadStatus}</p>}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
