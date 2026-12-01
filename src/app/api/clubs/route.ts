import { connection } from 'next/server';
import { NextResponse } from 'next/server';
import { listClubProposals, listClubs } from '@/lib/server/queries';

export async function GET() {
  await connection();
  return NextResponse.json({
    clubs: listClubs(),
    proposals: listClubProposals(),
  });
}
