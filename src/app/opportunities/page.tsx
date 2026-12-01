import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { listOpportunities } from '@/lib/server/queries';
import { OpportunitiesHub } from '@/components/opportunities/OpportunitiesHub';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function OpportunitiesContent() {
  await connection();
  const user = await getCurrentUser();
  const opportunities = listOpportunities(user?.id ?? null);
  return <OpportunitiesHub initialOpportunities={opportunities} />;
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OpportunitiesContent />
    </Suspense>
  );
}
