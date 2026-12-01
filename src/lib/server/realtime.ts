import { EventEmitter } from 'node:events';
import type { RealtimeMessage } from '@/lib/types';

declare global {
  var __nstSrcRealtimeBus: EventEmitter | undefined;
}

function getBus(): EventEmitter {
  if (!globalThis.__nstSrcRealtimeBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalThis.__nstSrcRealtimeBus = emitter;
  }
  return globalThis.__nstSrcRealtimeBus;
}

export function broadcastRealtimeEvent(
  type: RealtimeMessage['type'],
  payload: Record<string, unknown> = {}
): void {
  const message: RealtimeMessage = {
    type,
    payload,
    timestamp: new Date().toISOString(),
  };
  getBus().emit('message', message);
}

export function subscribeRealtimeEvents(
  listener: (message: RealtimeMessage) => void
): () => void {
  const bus = getBus();
  bus.on('message', listener);
  return () => {
    bus.off('message', listener);
  };
}
