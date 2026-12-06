'use client';

import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Copy,
  Facebook,
  Link2,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useTelecom } from './TelecomContext';

export function ShareFeedModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { me, C, tr, copyText } = useTelecom();

  const refCode = me?.refCode || '';
  const siteName = C('siteName') || 'NOTTPAY';

  const shareLink = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?ref=${refCode}`;
  }, [refCode]);

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: siteName,
          url: shareLink,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    copyText(shareLink);
  };

  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareLink)}`;
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}`;
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(shareLink)}`;
  const smsUrl = `sms:?body=${encodeURIComponent(shareLink)}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 space-y-4"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Share2 className="h-5 w-5 text-[var(--p)]" />
                <h3 className="text-base font-bold text-[var(--text)]">
                  {tr('শেয়ার', 'Share')}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                aria-label="Share"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-[var(--p)] transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--p)]/14 text-[var(--p)]">
                  <Share2 className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-[var(--text)]">
                  {tr('শেয়ার', 'Share')}
                </span>
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-emerald-500 transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <span className="font-num text-[11px] font-semibold text-[var(--text)]">WhatsApp</span>
              </a>

              <a
                href={fbUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-blue-500 transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  <Facebook className="h-5 w-5" />
                </span>
                <span className="font-num text-[11px] font-semibold text-[var(--text)]">Facebook</span>
              </a>

              <a
                href={tgUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Telegram"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-sky-500 transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                  <Send className="h-5 w-5" />
                </span>
                <span className="font-num text-[11px] font-semibold text-[var(--text)]">Telegram</span>
              </a>

              <a
                href={smsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="SMS"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-amber-500 transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <MessageSquare className="h-5 w-5" />
                </span>
                <span className="font-num text-[11px] font-semibold text-[var(--text)]">SMS</span>
              </a>

              <button
                type="button"
                onClick={() => shareLink && copyText(shareLink)}
                aria-label="Copy Link"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] py-3 hover:border-[var(--p)] transition-colors active:scale-95"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                  <Link2 className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-[var(--text)]">
                  {tr('লিংক', 'Link')}
                </span>
              </button>
            </div>

            {refCode && (
              <button
                type="button"
                onClick={() => copyText(refCode)}
                className="w-full flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-xs font-bold text-[var(--text)] active:scale-[0.98] transition-transform"
              >
                <span className="font-num tracking-[3px] text-sm text-[var(--p)]">{refCode}</span>
                <Copy className="h-4 w-4 text-[var(--muted)]" />
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
