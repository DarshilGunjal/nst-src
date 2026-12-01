import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { toggleIssueUpvote } from '@/lib/server/queries';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Sign in with an NST student email to upvote issues.' },
      { status: 401 }
    );
  }

  try {
    const { id } = await context.params;
    const result = toggleIssueUpvote(id, user.id);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upvote failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
