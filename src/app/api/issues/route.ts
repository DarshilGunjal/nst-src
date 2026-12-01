import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { createIssue, getPortalStats, listIssues } from '@/lib/server/queries';
import type { Batch, IssueDomain, IssueUrgency } from '@/lib/types';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const user = await getCurrentUser();

  const issues = listIssues({
    domain: searchParams.get('domain') ?? undefined,
    batch: searchParams.get('batch') ?? undefined,
    status: searchParams.get('status') ?? undefined,
    search: searchParams.get('search') ?? undefined,
    sort: searchParams.get('sort') === 'newest' ? 'newest' : 'upvotes',
    includeMerged: searchParams.get('includeMerged') === 'true',
    currentUserId: user?.id ?? null,
  });

  return NextResponse.json({
    issues,
    stats: getPortalStats(),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in with your verified NST student email to submit a concern.' },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const issue = createIssue(user, {
      title: String(body.title ?? ''),
      description: String(body.description ?? ''),
      domain: String(body.domain ?? '') as IssueDomain,
      subCategory: String(body.subCategory ?? ''),
      batch: String(body.batch ?? user.batch) as Batch,
      locationTag: body.locationTag ? String(body.locationTag) : undefined,
      urgency: (String(body.urgency ?? 'Standard') as IssueUrgency) || 'Standard',
      isAnonymous: Boolean(body.isAnonymous),
    });

    return NextResponse.json({ issue }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to submit issue.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
