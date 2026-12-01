import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { createCampusEvent, listEvents } from '@/lib/server/queries';
import type { Batch, EventCategory } from '@/lib/types';

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ events: listEvents(user?.id ?? null) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'src_admin') {
    return NextResponse.json(
      { error: 'Forbidden: SRC representative authorization required to publish campus events.' },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const event = createCampusEvent({
      title: String(body.title ?? ''),
      category: String(body.category ?? 'Club Activity') as EventCategory,
      organizer: String(body.organizer ?? 'Student Representative Council'),
      batchScope: String(body.batchScope ?? 'All Cohorts') as Batch | 'All Cohorts',
      startAt: String(body.startAt ?? ''),
      endAt: String(body.endAt ?? body.startAt ?? ''),
      venue: String(body.venue ?? ''),
      description: String(body.description ?? ''),
      registrationRequired: Boolean(body.registrationRequired),
    });
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to create event.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
