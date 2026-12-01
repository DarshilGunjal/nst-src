import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { listEvents } from '@/lib/server/queries';
import { CalendarHub } from '@/components/calendar/CalendarHub';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function CalendarContent() {
  await connection();
  const user = await getCurrentUser();
  const events = listEvents(user?.id ?? null);
  return <CalendarHub initialEvents={events} />;
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CalendarContent />
    </Suspense>
  );
}
