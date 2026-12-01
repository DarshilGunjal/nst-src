import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { mergeDuplicateIssues } from '@/lib/server/queries';

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'Forbidden: SRC representative privileges required to merge tickets.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const canonicalId = String(body.canonicalId ?? '');
    const duplicateIds = Array.isArray(body.duplicateIds)
      ? body.duplicateIds.map(String)
      : [];
    const mergeNote = body.mergeNote ? String(body.mergeNote) : undefined;

    const canonical = mergeDuplicateIssues(
      canonicalId,
      duplicateIds,
      user,
      mergeNote
    );
    return NextResponse.json({ issue: canonical });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Merge failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
