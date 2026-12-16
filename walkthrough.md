# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Untrusted Static HTML Assets | `public/assets/aistudio/` | — | Two unused third-party `.htm` files containing external `<script>` tags were stored in the public assets folder and served directly under `/assets/aistudio/`. | High | Fixed | Removed both unused `.htm` files and added server middleware blocking `.htm`, `.html`, `.svg`, and script extensions under `/assets/*`. |
| Missing HTTP Security Headers & CSP | `server.ts` | 175 | Express emitted `X-Powered-By` and lacked Content Security Policy, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and API `no-store` headers. | Medium | Fixed | Disabled `x-powered-by` and added hardened security header middleware (`server/security/headers.ts`) tailored to allow Google Fonts, WebGL, and authorized preview embedding. |
| Missing CORS Allowlist, CSRF & JSON Error Hardening | `server.ts` | 180 | API mutation endpoints lacked `Origin` allowlist checks, CSRF custom-header verification, inquiry topic allowlisting, and safe malformed-JSON error handling. | Medium | Fixed | Added `strictApiOriginAndCsrfMiddleware`, allowlisted inquiry topics, scoped upload body sizes, and sanitized JSON parse errors without exposing stack traces. |
| Hardcoded Email Fallback & Unpinned Relay | `server.ts` | 14 | A personal email address was hardcoded as a fallback literal and external form relay could execute without explicit environment opt-in or outbound host validation. | Medium | Fixed | Moved recipient email strictly to `INQUIRY_RECIPIENT_EMAIL` (`process.env`), gated external relay behind `ENABLE_EXTERNAL_FORM_RELAY=true`, and validated outbound URLs with `validateSafeExternalFetchUrl`. |
| Missing Auth, RBAC, Encrypted Storage & Monitoring | `server/security/*` | — | No authenticated accounts, MFA, password reset, parameterized database store, restricted upload verification, security alert monitoring, or verified backup routine existed. | High | Fixed | Implemented `scrypt` password hashing, AES-256-GCM field encryption, RFC 6238 TOTP MFA, parameterized `node:sqlite` queries, RBAC admin portal (`/admin`), magic-byte upload checks, brute-force/stuffing lockouts, and SQLite backup integrity verification. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password & Token Cryptography | `server/security/crypto.ts` | Passwords use `crypto.scrypt` (`N=16384`) with random 16-byte salts and constant-time comparison; session and reset tokens are stored strictly as SHA-256 hashes; MFA secrets are encrypted at rest with AES-256-GCM. |
| Parameterized Database Layer | `server/security/database.ts` | All queries use prepared SQLite statements (`?` placeholders) with `PRAGMA foreign_keys = ON` and `PRAGMA trusted_schema = OFF`. |
| Access Control & Privilege Escalation Guard | `server/security/routes.ts` | Protected admin routes require valid session authentication, `admin` role membership, and TOTP MFA verification; public sign-up rejects client-supplied privileged roles. |
| SSRF & File Upload Validation | `server/security/validators.ts` | Outbound fetch URLs enforce `https:` against pinned hosts while blocking loopback, private, and cloud metadata IPs; uploads enforce 2 MB limits, extension/MIME checks, magic-byte signatures, and `path.resolve` directory confinement. |
| Attack Monitoring & Backup Recovery | `server/security/monitor.ts`, `server/security/backup.ts` | Tracks failed logins, brute-force account lockouts, credential-stuffing bursts, and privilege escalation probes; creates SQLite snapshots verified with SHA-256 and `PRAGMA integrity_check`. |
| Safe External Navigation | `src/utils/portfolioLogic.ts`, `src/components/FinalAboutAndContact.tsx` | Dynamic links pass through `safeExternalUrl` to allow only `https:`, `http:`, and `tel:` schemes, blocking `javascript:` and `data:` payloads. |

## PoC Verification

### 1. Same-Origin Third-Party HTML Asset Execution
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unused Executable HTML Assets in Public Directory |
| Impact | High |
| Affected File | `public/assets/aistudio/` & `server/security/headers.ts:55` |
| Test Scenario | `GET /assets/aistudio/download_3ad99486.htm` |

#### How It Was Fixed
Deleted the unused `.htm` files from `public/assets/aistudio/` and added `blockDangerousStaticAssetsMiddleware` to reject `.htm`, `.html`, `.svg`, `.js`, and `.mjs` requests under `/assets/*`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /assets/aistudio/download_3ad99486.htm` | Enters Express middleware chain |
| 2 | Reaches `blockDangerousStaticAssetsMiddleware` (`server/security/headers.ts:58`) | Matches `/assets/` prefix and `.htm` suffix |
| 3 | Logs security event and returns HTTP `404` JSON error | **Handled Safely** |

#### Conclusion
**Fix Verified** - Third-party HTML and script files can no longer be served or executed from the static assets path.

---

### 2. Privilege Escalation & Unauthorized Admin Access
#### Summary
| Field | Value |
|---|---|
| Issue Type | Role Manipulation & Missing MFA Access Check |
| Impact | High |
| Affected File | `server/security/routes.ts:79` |
| Test Scenario | `POST /api/auth/register` with `{"role": "admin"}` and `GET /api/admin/overview` before MFA verification |

#### How It Was Fixed
Public registration blocks non-`user` role fields and logs a `CRITICAL` security alert; admin endpoints enforce `requireAuth`, `requireRole('admin')`, and `requireMfaVerified`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload `{"role": "admin"}` reaches `POST /api/auth/register` (`server/security/routes.ts:190`) | Detected at role guard |
| 2 | `monitor.recordEvent('PRIVILEGE_ESCALATION_BLOCKED')` runs (`server/security/routes.ts:192`) | Returns `403` and logs alert |
| 3 | Unverified admin session requests `GET /api/admin/overview` (`server/security/routes.ts:386`) | Blocked at `requireMfaVerified` with `403` |

#### Conclusion
**Fix Verified** - Neither self-registered accounts nor partially authenticated admin sessions can access administrative controls.

---

### 3. Malicious File Upload & Path Traversal
#### Summary
| Field | Value |
|---|---|
| Issue Type | Disguised Script Upload & Directory Traversal |
| Impact | High |
| Affected File | `server/security/validators.ts:138` & `server/security/routes.ts:404` |
| Test Scenario | Upload `../../evil.png` containing `<script>alert(1)</script>` with `mimeType: "image/png"` |

#### How It Was Fixed
Added `validateImageUploadBuffer` (size cap, extension/MIME check, HTML/SVG header scan, and magic-byte verification) alongside `confineUploadPath` directory boundary checks.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Decoded buffer reaches `validateImageUploadBuffer` (`server/security/validators.ts:169`) | Header text contains `<script` and lacks PNG magic bytes |
| 2 | Upload rejected before any filesystem write (`server/security/routes.ts:420`) | Returns `400` and logs `UPLOAD_REJECTED` |
| 3 | Valid PNG files receive UUID filenames verified by `confineUploadPath` (`server/security/validators.ts:207`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Executable or script payloads disguised as images are rejected before touching disk, and stored filenames cannot escape the upload directory.

---

### 4. Brute-Force & SQL Injection Defense
#### Summary
| Field | Value |
|---|---|
| Issue Type | Credential Brute-Force & Query Injection |
| Impact | High |
| Affected File | `server/security/database.ts:154` & `server/security/routes.ts:238` |
| Test Scenario | 5 consecutive failed logins against an existing account and `' OR '1'='1` login input |

#### How It Was Fixed
Parameterized prepared statements treat SQL metacharacters strictly as literal strings, while `SecurityMonitor` and `SecurityDatabase` lock accounts after 5 failed attempts and block credential-stuffing IP bursts.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Prepared SQL query (`SELECT * FROM users WHERE email = ? LIMIT 1`) binds input safely | Injection input treated as plain string |
| 2 | Repeated wrong passwords increment `failed_attempts` (`server/security/database.ts:192`) | Sets `locked_until` on 5th failure |
| 3 | 6th login attempt hits lock check (`server/security/routes.ts:261`) | Returns `423` Locked and logs alert |

#### Conclusion
**Fix Verified** - Parameterized queries prevent injection and automated lockout halts brute-force and stuffing attacks.
