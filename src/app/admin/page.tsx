import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import {
  listClubProposals,
  listIssues,
  listTownHalls,
} from '@/lib/server/queries';
import { AdminConsole } from '@/components/admin/AdminConsole';
import { PageSkeleton } from '@/components/shell/PageSkeleton';

async function AdminContent() {
  await connection();
  const user = await getCurrentUser();
  const issues = listIssues({ currentUserId: user?.id ?? null });
  const proposals = listClubProposals();
  const townHalls = listTownHalls();
  return (
    <AdminConsole
      initialIssues={issues}
      initialProposals={proposals}
      initialTownHalls={townHalls}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
