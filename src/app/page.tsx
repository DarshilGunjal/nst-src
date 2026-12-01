import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getPortalStats, listIssues } from '@/lib/server/queries';
import { IssueTrackerHub } from '@/components/issues/IssueTrackerHub';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function HomeContent() {
  await connection();
  const user = await getCurrentUser();
  const issues = listIssues({ currentUserId: user?.id ?? null });
  const stats = getPortalStats();
  return <IssueTrackerHub initialIssues={issues} initialStats={stats} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
