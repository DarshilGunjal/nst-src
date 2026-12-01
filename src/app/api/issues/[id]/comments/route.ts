import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { addIssueComment } from '@/lib/server/queries';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Sign in with your NST email to join the thread.' },
      { status: 401 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const comment = addIssueComment(id, user, {
      body: String(body.body ?? ''),
      isAnonymous: Boolean(body.isAnonymous),
    });
    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Comment failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
