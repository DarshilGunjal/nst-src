import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { submitTownHallQuestion } from '@/lib/server/queries';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in with your NST email to submit a Town Hall question.' },
      { status: 401 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const question = submitTownHallQuestion(id, user, String(body.question ?? ''));
    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Submission failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
