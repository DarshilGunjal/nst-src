import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { listChangelog, listTownHalls } from '@/lib/server/queries';

export async function GET() {
  await connection();
  return NextResponse.json({
    townHalls: listTownHalls(),
    changelog: listChangelog(),
  });
}
