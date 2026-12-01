import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';

export async function GET() {
  await connection();
  const row = getDb().prepare('SELECT COUNT(*) AS count FROM issues').get();
  return NextResponse.json({
    ok: true,
    service: 'nst-src-portal',
    issuesCount: Number(row?.count ?? 0),
    timestamp: new Date().toISOString(),
  });
}
