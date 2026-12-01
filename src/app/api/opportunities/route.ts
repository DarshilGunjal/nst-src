import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { createOpportunity, listOpportunities } from '@/lib/server/queries';
import type { OpportunityDomain } from '@/lib/types';

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({
    opportunities: listOpportunities(user?.id ?? null),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'Forbidden: SRC representative authorization required.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const tags = Array.isArray(body.tags)
      ? body.tags.map(String)
      : String(body.tags ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

    const opportunity = createOpportunity({
      title: String(body.title ?? ''),
      organization: String(body.organization ?? ''),
      domain: String(body.domain ?? 'Competition') as OpportunityDomain,
      deadline: String(body.deadline ?? '2026-12-31'),
      isRolling: Boolean(body.isRolling),
      stipendOrPrize: String(body.stipendOrPrize ?? ''),
      eligibility: String(body.eligibility ?? 'All Cohorts'),
      applyUrl: String(body.applyUrl ?? ''),
      summary: String(body.summary ?? ''),
      tags,
    });
    return NextResponse.json({ opportunity }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to publish opportunity.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
