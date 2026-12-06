'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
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
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-white">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-white/10 p-6 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold mb-2">Something went wrong</h2>
          <p className="text-sm text-slate-300 mb-5 break-words">
            {error?.message || 'Unable to load the application.'}
          </p>
          <button
            type="button"
            onClick={() => {
              reset();
              window.location.reload();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reload App</span>
          </button>
        </div>
      </body>
    </html>
  );
}
