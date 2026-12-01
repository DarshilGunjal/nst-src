import { Suspense } from 'react';
import { connection } from 'next/server';
import { listClubProposals, listClubs } from '@/lib/server/queries';
import { ClubsHub } from '@/components/clubs/ClubsHub';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function ClubsContent() {
  await connection();
  const clubs = listClubs();
  const proposals = listClubProposals();
  return <ClubsHub initialClubs={clubs} initialProposals={proposals} />;
}

export default function ClubsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClubsContent />
    </Suspense>
  );
}
