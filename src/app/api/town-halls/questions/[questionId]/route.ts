import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { updateTownHallQuestionStatus } from '@/lib/server/queries';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ questionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'SRC Admin authorization required.' },
      { status: 403 }
    );
  }

  try {
    const { questionId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const status = body.status === 'Addressed' ? 'Addressed' : 'Queued';
    updateTownHallQuestionStatus(questionId, status);
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Update failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
