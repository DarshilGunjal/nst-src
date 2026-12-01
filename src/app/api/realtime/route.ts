import { connection } from 'next/server';
import { subscribeRealtimeEvents } from '@/lib/server/realtime';
import type { RealtimeMessage } from '@/lib/types';

export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (msg: RealtimeMessage) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(msg)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      send({
        type: 'connected',
        payload: { channel: 'nst-src-live' },
        timestamp: new Date().toISOString(),
      });

      const unsubscribe = subscribeRealtimeEvents(send);
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': keepalive\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      request.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
