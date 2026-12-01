import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { createChangelogEntry, listChangelog } from '@/lib/server/queries';
import type { IssueDomain } from '@/lib/types';

export async function GET() {
  await connection();
  return NextResponse.json({ entries: listChangelog() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'Forbidden: Only elected SRC representatives can publish changelog items.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const entry = createChangelogEntry(user, {
      youSaid: String(body.youSaid ?? ''),
      weDid: String(body.weDid ?? ''),
      domain: String(body.domain ?? 'Student Experience & Welfare') as IssueDomain,
      impactMetric: String(body.impactMetric ?? ''),
      linkedTicketsCount: Number(body.linkedTicketsCount ?? 1),
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to publish changelog.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
