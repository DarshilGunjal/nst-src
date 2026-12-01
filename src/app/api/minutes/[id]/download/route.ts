import { NextResponse } from 'next/server';
import { getTownHallMinutesDocument } from '@/lib/server/queries';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const doc = getTownHallMinutesDocument(id);
  if (!doc) {
    return NextResponse.json({ error: 'Minutes not yet published.' }, { status: 404 });
  }

  return new Response(doc.content, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${doc.filename}"`,
    },
  });
}
