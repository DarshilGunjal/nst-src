import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/server/db';
import { BATCHES, type Batch, type PublicUser } from '@/lib/types';

export const SESSION_COOKIE_NAME = 'nst_src_session';

const DEFAULT_ALLOWED_DOMAINS = [
  'adypu.edu.in',
  'nst.adypu.edu.in',
  'newtonschool.co',
  'nst.edu.in',
];

function getSessionSecret(): string {
  return (
    process.env.SRC_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    'nst-src-2026-2030-local-signing-key'
  );
}

export function getAllowedNstDomains(): string[] {
  const raw = process.env.NST_ALLOWED_DOMAINS;
  if (!raw) return DEFAULT_ALLOWED_DOMAINS;
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

export function isValidNstEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const match = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(normalized);
  if (!match) return false;
  const domain = match[1];
  return getAllowedNstDomains().some(
    (allowed) => domain === allowed || domain.endsWith(`.${allowed}`)
  );
}

export function getAuthorAuditHash(userId: string): string {
  return crypto
    .createHash('sha256')
    .update(`nst-audit:${userId}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(sessionId)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySignedSessionCookie(cookieValue: string): string | null {
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(sessionId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return sessionId;
}

function rowToPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    batch: String(row.batch) as Batch,
    role: row.role === 'src_admin' ? 'src_admin' : 'student',
    portfolioTitle: row.portfolio_title ? String(row.portfolio_title) : null,
    hostelBlock: row.hostel_block ? String(row.hostel_block) : null,
  };
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;

  const sessionId = verifySignedSessionCookie(raw);
  if (!sessionId) return null;

  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT u.id, u.email, u.name, u.batch, u.role, u.portfolio_title, u.hostel_block, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
    `
    )
    .get(sessionId);

  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    return null;
  }

  return rowToPublicUser(row);
}

export async function createSessionForUser(userId: string): Promise<{
  cookieValue: string;
  expiresAt: Date;
}> {
  const db = getDb();
  const sessionId = `ses_${crypto.randomBytes(20).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  db.prepare(
    'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(sessionId, userId, expiresAt.toISOString(), new Date().toISOString());

  return {
    cookieValue: signSessionId(sessionId),
    expiresAt,
  };
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return;
  const sessionId = verifySignedSessionCookie(raw);
  if (!sessionId) return;
  getDb().prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export function issueOtpChallenge(params: {
  email: string;
  name: string;
  batch: Batch;
  hostelBlock?: string;
}): { code: string; expiresAt: string } {
  const email = params.email.trim().toLowerCase();
  if (!isValidNstEmail(email)) {
    throw new Error(
      `Only verified NST student emails (${getAllowedNstDomains().join(', ')}) are permitted.`
    );
  }
  const safeBatch = BATCHES.includes(params.batch) ? params.batch : 'Turing';
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 1000 * 60 * 10).toISOString();

  const db = getDb();
  db.prepare(
    `
    INSERT INTO auth_challenges (email, code, pending_name, pending_batch, pending_hostel, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET
      code = excluded.code,
      pending_name = excluded.pending_name,
      pending_batch = excluded.pending_batch,
      pending_hostel = excluded.pending_hostel,
      expires_at = excluded.expires_at
  `
  ).run(
    email,
    code,
    params.name.trim() || email.split('@')[0].replace('.', ' '),
    safeBatch,
    params.hostelBlock?.trim() || null,
    expiresAt
  );

  return { code, expiresAt };
}

export function verifyOtpChallenge(emailInput: string, codeInput: string): PublicUser {
  const email = emailInput.trim().toLowerCase();
  if (!isValidNstEmail(email)) {
    throw new Error('Unauthorized email domain.');
  }

  const db = getDb();
  const challenge = db
    .prepare('SELECT * FROM auth_challenges WHERE email = ?')
    .get(email);

  if (!challenge) {
    throw new Error('No pending verification code found for this NST email.');
  }
  if (new Date(String(challenge.expires_at)).getTime() <= Date.now()) {
    db.prepare('DELETE FROM auth_challenges WHERE email = ?').run(email);
    throw new Error('Verification code expired. Request a new 6-digit code.');
  }
  if (String(challenge.code) !== codeInput.trim()) {
    throw new Error('Invalid 6-digit verification code.');
  }

  db.prepare('DELETE FROM auth_challenges WHERE email = ?').run(email);

  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (existing) {
    return rowToPublicUser(existing);
  }

  const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO users (id, email, name, batch, role, portfolio_title, hostel_block, created_at)
    VALUES (?, ?, ?, ?, 'student', NULL, ?, ?)
  `
  ).run(
    userId,
    email,
    String(challenge.pending_name),
    String(challenge.pending_batch),
    challenge.pending_hostel ? String(challenge.pending_hostel) : null,
    now
  );

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!created) {
    throw new Error('Failed to create student profile.');
  }
  return rowToPublicUser(created);
}

export function getPersonaUsers(): PublicUser[] {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT id, email, name, batch, role, portfolio_title, hostel_block
      FROM users
      WHERE id IN ('usr_stu_1', 'usr_stu_2', 'usr_stu_3', 'usr_admin_1', 'usr_admin_2', 'usr_admin_3', 'usr_admin_4')
      ORDER BY CASE WHEN role = 'src_admin' THEN 1 ELSE 0 END, batch ASC
    `
    )
    .all();
  return rows.map(rowToPublicUser);
}

export function getUserById(userId: string): PublicUser | null {
  const row = getDb()
    .prepare(
      'SELECT id, email, name, batch, role, portfolio_title, hostel_block FROM users WHERE id = ?'
    )
    .get(userId);
  return row ? rowToPublicUser(row) : null;
}
