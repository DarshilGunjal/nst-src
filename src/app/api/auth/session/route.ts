import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  createSessionForUser,
  getAllowedNstDomains,
  getCurrentUser,
  getPersonaUsers,
  getUserById,
  isValidNstEmail,
  issueOtpChallenge,
  revokeCurrentSession,
  verifyOtpChallenge,
} from '@/lib/server/auth';
import type { Batch } from '@/lib/types';

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({
    user,
    personas: getPersonaUsers(),
    allowedDomains: getAllowedNstDomains(),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? '');

    if (action === 'request_otp') {
      const email = String(body.email ?? '').trim().toLowerCase();
      if (!isValidNstEmail(email)) {
        return NextResponse.json(
          {
            error: `Access restricted to verified NST emails (${getAllowedNstDomains().map((d) => `@${d}`).join(', ')}).`,
          },
          { status: 403 }
        );
      }

      const name = String(body.name ?? '');
      const batch = (String(body.batch ?? 'Turing') as Batch) || 'Turing';
      const hostelBlock = body.hostelBlock ? String(body.hostelBlock) : undefined;

      const { code, expiresAt } = issueOtpChallenge({
        email,
        name,
        batch,
        hostelBlock,
      });

      return NextResponse.json({
        ok: true,
        email,
        expiresAt,
        // Localhost preview code for zero-SMTP verification testing
        devPreviewCode: process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_OTP_PREVIEW !== 'false' ? code : undefined,
      });
    }

    if (action === 'verify_otp') {
      const email = String(body.email ?? '');
      const code = String(body.code ?? '');
      const user = verifyOtpChallenge(email, code);
      const { cookieValue, expiresAt } = await createSessionForUser(user.id);

      const response = NextResponse.json({ user });
      response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        expires: expiresAt,
      });
      return response;
    }

    if (action === 'persona') {
      const userId = String(body.userId ?? '');
      const user = getUserById(userId);
      if (!user) {
        return NextResponse.json({ error: 'Persona not found.' }, { status: 404 });
      }
      const { cookieValue, expiresAt } = await createSessionForUser(user.id);
      const response = NextResponse.json({ user });
      response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        expires: expiresAt,
      });
      return response;
    }

    return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  await revokeCurrentSession();
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
