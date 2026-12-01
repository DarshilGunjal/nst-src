import { Suspense } from 'react';
import { connection } from 'next/server';
import { listChangelog, listTownHalls } from '@/lib/server/queries';
import { TownHallHub } from '@/components/town-hall/TownHallHub';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function TownHallContent() {
  await connection();
  const townHalls = listTownHalls();
  const changelog = listChangelog();
  return (
    <TownHallHub
      initialTownHalls={townHalls}
      initialChangelog={changelog}
    />
  );
}

export default function TownHallPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TownHallContent />
    </Suspense>
  );
}
