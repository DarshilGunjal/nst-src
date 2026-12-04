import { connection } from 'next/server';
import { subscribeRealtimeEvents } from '@/lib/server/realtime';
import type { RealtimeMessage } from '@/lib/types';

export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const safeClose = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        if (serverlessRefreshTimer) clearTimeout(serverlessRefreshTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      const sendRaw = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          safeClose();
        }
      };

      const send = (msg: RealtimeMessage) => {
        sendRaw(`data: ${JSON.stringify(msg)}\n\n`);
      };

      // Instruct EventSource clients to reconnect cleanly after 2.5s
      sendRaw('retry: 2500\n\n');
      send({
        type: 'connected',
        payload: { channel: 'nst-src-live' },
        timestamp: new Date().toISOString(),
      });

      const unsubscribe = subscribeRealtimeEvents(send);

      const heartbeat = setInterval(() => {
        sendRaw(': keepalive\n\n');
      }, 15000);

      // End serverless SSE connections cleanly at 45s before Vercel's 300s task timeout
      const serverlessRefreshTimer = isServerless
        ? setTimeout(() => {
            safeClose();
          }, 45000)
        : null;

      request.signal.addEventListener('abort', safeClose);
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
