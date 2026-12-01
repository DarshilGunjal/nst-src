import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getIssueById, updateIssueStatusAndResponse } from '@/lib/server/queries';
import type { IssueStatus } from '@/lib/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  const issue = getIssueById(id, user?.id ?? null);
  if (!issue) {
    return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });
  }
  return NextResponse.json({ issue });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'Forbidden: Only the 4 elected SRC representatives can update ticket status or post official responses.' },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const issue = updateIssueStatusAndResponse(id, user, {
      status: body.status ? (String(body.status) as IssueStatus) : undefined,
      adminResponse:
        body.adminResponse !== undefined ? String(body.adminResponse) : undefined,
    });
    return NextResponse.json({ issue });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Update failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
