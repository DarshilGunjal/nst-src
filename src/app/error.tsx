'use client';

import React, { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('NST SRC Portal Error:', error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto my-12 border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-8 space-y-4">
      <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
        PORTAL RECOVERY · {error.digest ? `DIGEST ${error.digest}` : 'RUNTIME'}
      </div>
      <h2 className="font-display text-2xl font-extrabold tracking-tight">
        Unable to Render View
      </h2>
      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
        {error.message || 'An unexpected server error occurred while loading campus governance records.'}
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex items-center gap-2 bg-[var(--ink)] text-[var(--bg)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] px-4 py-2.5 font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reload View
      </button>
    </div>
  );
}
