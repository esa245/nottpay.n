'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const msg = error?.message || '';
    if (/ChunkLoadError|Loading chunk/i.test(msg)) {
      try {
        const key = 'nottpay_chunk_recover_ts';
        const now = Date.now();
        const last = Number(sessionStorage.getItem(key) || '0');
        if (now - last > 15000) {
          sessionStorage.setItem(key, String(now));
          window.location.reload();
        }
      } catch {
        // ignore
      }
    }
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--text)]">
      <div className="max-w-md w-full rounded-3xl bg-[var(--card)] border border-[var(--line)] p-6 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold mb-2">Something went wrong</h2>
        <p className="text-sm text-[var(--muted)] mb-5 break-words">
          {error?.message || 'An unexpected error occurred.'}
        </p>
        <button
          type="button"
          onClick={() => {
            reset();
            window.location.reload();
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-transform active:scale-95"
          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reload App</span>
        </button>
      </div>
    </div>
  );
}
