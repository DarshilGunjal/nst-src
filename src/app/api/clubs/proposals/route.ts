import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import {
  createClubProposal,
  listClubProposals,
  updateClubProposalStatus,
} from '@/lib/server/queries';
import type { ClubProposalDTO } from '@/lib/types';

export async function GET() {
  await connection();
  return NextResponse.json({ proposals: listClubProposals() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Sign in with your NST student email to submit a club proposal.' },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const proposal = createClubProposal(user, {
      clubId: body.clubId ? String(body.clubId) : null,
      proposalType: String(body.proposalType ?? 'Collaboration') as ClubProposalDTO['proposalType'],
      title: String(body.title ?? ''),
      summary: String(body.summary ?? ''),
      requestedResources: String(body.requestedResources ?? ''),
    });
    return NextResponse.json({ proposal }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proposal submission failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'SRC Admin authorization required.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = String(body.id ?? '');
    const status = String(body.status ?? 'Pending Review') as ClubProposalDTO['status'];
    updateClubProposalStatus(id, status);
    return NextResponse.json({ ok: true, id, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Proposal update failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
