'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Eye,
  EyeOff,
  MessageCircle,
  Send,
  Shield,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  formatDate,
  formatRelativeActive,
  formatTk,
  isUserOnlineNow,
  resolveUserP2pAccounts,
} from '@/lib/constants';
import { useTelecom } from './TelecomContext';

const QUICK_REPLIES_BN = [
  'ভাই, আপনি কি এখন অনলাইনে আছেন?',
  'পেমেন্ট নম্বরটি দিন প্লিজ',
  'রিয়েল টাকা পাঠিয়েছি, চেক করুন',
  'ব্যালেন্স পেয়েছি, ধন্যবাদ!',
];

const QUICK_REPLIES_EN = [
  'Hi, are you online right now?',
  'Please share your payment account',
  'Payment sent, please check',
  'Balance received, thank you!',
];

export function P2pChatSystemOverlay() {
  const {
    uid,
    lang,
    tr,
    p2pUsers,
    p2pTrades,
    p2pChats,
    activeP2pChatPartner,
    activeP2pMessages,
    p2pInboxOpen,
    setP2pInboxOpen,
    openP2pChatWith,
    closeP2pChat,
    sendP2pMessage,
    resolveP2pTrade,
    liveNotifBanner,
    dismissLiveNotifBanner,
    markNotifRead,
    notifSoundEnabled,
    toggleNotifSound,
    notifPermission,
    requestBrowserNotifs,
    navigate,
    adminPassModalOpen,
    setAdminPassModalOpen,
    verifyAdminPassword,
  } = useTelecom();

  const [draft, setDraft] = useState('');
  const [adminInput, setAdminInput] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [sending, setSending] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const quickReplies = lang === 'bn' ? QUICK_REPLIES_BN : QUICK_REPLIES_EN;

  useEffect(() => {
    if (activeP2pChatPartner) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeP2pChatPartner, activeP2pMessages.length]);

  const partnerSummary = useMemo(
    () =>
      activeP2pChatPartner
        ? p2pUsers.find((u) => u.id === activeP2pChatPartner.uid)
        : undefined,
    [p2pUsers, activeP2pChatPartner]
  );

  const activePartnerUid = activeP2pChatPartner?.uid;
  const pendingTradeWithPartner = useMemo(() => {
    if (!uid || !activePartnerUid) return null;
    return (
      p2pTrades.find(
        (t) =>
          t.status === 'pending' &&
          ((t.requesterUid === uid && t.counterpartyUid === activePartnerUid) ||
            (t.counterpartyUid === uid && t.requesterUid === activePartnerUid))
      ) || null
    );
  }, [p2pTrades, uid, activePartnerUid]);

  const handleSend = async (textToSend?: string) => {
    if (!activeP2pChatPartner) return;
    const msg = (textToSend !== undefined ? textToSend : draft).trim();
    if (!msg || sending) return;
    setSending(true);
    if (textToSend === undefined) {
      setDraft('');
    }
    const ok = await sendP2pMessage(
      activeP2pChatPartner.uid,
      msg,
      activeP2pChatPartner.tradeId || pendingTradeWithPartner?.id
    );
    if (!ok && textToSend === undefined) {
      setDraft(msg);
    }
    setSending(false);
  };

  const handleOpenFromBanner = () => {
    if (!liveNotifBanner) return;
    void markNotifRead(liveNotifBanner.id);
    const partnerUid = liveNotifBanner.fromUid;
    const partnerName = liveNotifBanner.fromName || tr('ইউজার', 'User');
    const partnerPhone = liveNotifBanner.fromPhone || '';
    const tradeId = liveNotifBanner.tradeId;
    dismissLiveNotifBanner();
    navigate('#/');
    openP2pChatWith({
      uid: partnerUid,
      name: partnerName,
      phone: partnerPhone,
      tradeId,
    });
  };

  const isPartnerOnline = partnerSummary ? isUserOnlineNow(partnerSummary) : false;
  const isSellerForPendingTrade = Boolean(
    pendingTradeWithPartner &&
      ((pendingTradeWithPartner.side === 'buy' &&
        pendingTradeWithPartner.counterpartyUid === uid) ||
        (pendingTradeWithPartner.side === 'sell' &&
          pendingTradeWithPartner.requesterUid === uid))
  );

  return (
    <>
      {/* Real-time Floating Incoming Notification Popup */}
      <AnimatePresence>
        {liveNotifBanner && (
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="fixed top-3 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-1.5rem)] max-w-md"
          >
            <div className="glass-card border border-[var(--p)]/45 bg-[var(--card)]/95 p-3.5 shadow-2xl flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
              >
                <BellRing className="h-5 w-5 text-[var(--neon-green)]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[var(--text)] truncate">
                  {liveNotifBanner.title}
                </div>
                <p className="text-xs text-[var(--muted)] line-clamp-2 mt-0.5">
                  {liveNotifBanner.body}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenFromBanner}
                    className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold text-white shadow-xs"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{tr('মেসেজ ও রিপ্লাই', 'Open & Reply')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={dismissLiveNotifBanner}
                    className="rounded-xl border border-[var(--line)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
                  >
                    {tr('পরে দেখব', 'Dismiss')}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissLiveNotifBanner}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="h-7 w-7 shrink-0 flex items-center justify-center rounded-full hover:bg-[var(--bg)] text-[var(--muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* P2P Chat Inbox Modal */}
      <AnimatePresence>
        {p2pInboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setP2pInboxOpen(false)}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[88dvh] overflow-hidden"
            >
              <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[var(--line)]">
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <MessageCircle className="h-5 w-5 text-[var(--p)]" />
                      <span>{tr('P2P মেসেজ ইনবক্স', 'P2P Message Inbox')}</span>
                    </h3>
                    <p className="text-[11px] text-[var(--muted)]">
                      {tr('সেলার ও বায়ারের সাথে সরাসরি কথা বলুন', 'Chat directly with sellers and buyers')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setP2pInboxOpen(false)}
                    aria-label={tr('বন্ধ করুন', 'Close')}
                    className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Quick Notification Controls */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void requestBrowserNotifs()}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      notifPermission === 'granted'
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--p)]/40 bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>
                      {notifPermission === 'granted'
                        ? tr('পুশ নোটিফিকেশন চালু আছে', 'Push Notifications On')
                        : tr('নোটিফিকেশন চালু করুন', 'Enable Notifications')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleNotifSound}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      notifSoundEnabled
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                    }`}
                  >
                    {notifSoundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{notifSoundEnabled ? tr('সাউন্ড চালু', 'Sound On') : tr('সাউন্ড বন্ধ', 'Sound Off')}</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5">
                {p2pChats.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <MessageCircle className="mx-auto h-9 w-9 text-[var(--muted)] opacity-50" />
                    <div className="text-sm font-bold text-[var(--text)]">
                      {tr('এখনো কোনো মেসেজ নেই', 'No messages yet')}
                    </div>
                    <p className="text-xs text-[var(--muted)] max-w-xs mx-auto">
                      {tr(
                        'P2P তালিকার যেকোনো সেলার বা বায়ারের পাশে থাকা "মেসেজ" বাটনে চাপ দিয়ে কথা শুরু করুন।',
                        'Tap "Message" next to any seller or buyer on the P2P board to start chatting.'
                      )}
                    </p>
                  </div>
                ) : (
                  p2pChats.map((thread) => {
                    const otherEntry = Object.entries(thread.participants || {}).find(
                      ([pUid]) => pUid !== uid
                    );
                    const otherUid =
                      otherEntry?.[0] ||
                      thread.chatId.split('_').find((part) => part !== uid) ||
                      '';
                    const remoteUser = p2pUsers.find((u) => u.id === otherUid);
                    const otherName =
                      otherEntry?.[1]?.name || remoteUser?.name || tr('P2P ইউজার', 'P2P User');
                    const otherPhone =
                      otherEntry?.[1]?.phone || remoteUser?.phone || '';
                    const online = remoteUser ? isUserOnlineNow(remoteUser) : false;

                    return (
                      <button
                        key={thread.chatId}
                        type="button"
                        onClick={() =>
                          openP2pChatWith({
                            uid: otherUid,
                            name: otherName,
                            phone: otherPhone,
                            tradeId: thread.tradeId,
                          })
                        }
                        className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                          thread.unreadCount > 0
                            ? 'border-[var(--p)]/50 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]'
                            : 'border-[var(--line)] bg-[var(--bg)] hover:border-[var(--p)]/40'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <div
                            className="h-11 w-11 rounded-2xl text-white font-bold text-base flex items-center justify-center"
                            style={{
                              background: 'linear-gradient(135deg, var(--p), var(--p2))',
                            }}
                          >
                            {otherName.charAt(0).toUpperCase()}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--card)] ${
                              online ? 'bg-[var(--neon-green)]' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[var(--text)] truncate">
                              {otherName}
                            </span>
                            {thread.lastMessageAt ? (
                              <span className="font-num text-[10px] text-[var(--muted)] shrink-0">
                                {formatDate(thread.lastMessageAt, lang)}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-xs text-[var(--muted)] truncate">
                              {thread.lastSenderUid === uid ? tr('আপনি: ', 'You: ') : ''}
                              {thread.lastMessage || tr('কথোপকথন শুরু করুন', 'Start a conversation')}
                            </span>
                            {thread.unreadCount > 0 && (
                              <span className="font-num shrink-0 rounded-full bg-[var(--p)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                {thread.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Direct 1-to-1 P2P Chat Modal */}
      <AnimatePresence>
        {activeP2pChatPartner && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeP2pChat}
            className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col h-[88dvh] sm:h-[82dvh] overflow-hidden"
            >
              {/* Chat Header */}
              <div className="shrink-0 px-4 pt-3.5 pb-3 border-b border-[var(--line)] bg-[var(--card)]">
                <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="h-10 w-10 rounded-2xl text-white font-bold text-base flex items-center justify-center"
                        style={{
                          background: 'linear-gradient(135deg, var(--primary), var(--purple))',
                        }}
                      >
                        {(activeP2pChatPartner.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--card)] ${
                          isPartnerOnline ? 'bg-[var(--neon-green)] animate-pulse' : 'bg-slate-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[var(--text)] truncate">
                        {activeP2pChatPartner.name}
                      </div>
                      <div className="font-num text-[11px] text-[var(--muted)] truncate">
                        {activeP2pChatPartner.phone} ·{' '}
                        {partnerSummary
                          ? formatRelativeActive(partnerSummary, undefined, lang)
                          : tr('P2P মেম্বার', 'P2P Member')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={toggleNotifSound}
                      title={notifSoundEnabled ? tr('সাউন্ড চালু', 'Sound On') : tr('সাউন্ড বন্ধ', 'Sound Off')}
                      className="h-9 w-9 flex items-center justify-center rounded-full border border-[var(--line)] hover:bg-[var(--bg)]"
                    >
                      {notifSoundEnabled ? (
                        <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-[var(--muted)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={closeP2pChat}
                      aria-label={tr('বন্ধ করুন', 'Close')}
                      className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Partner Rate Pill */}
                {partnerSummary && (partnerSummary.p2pSellOpen || partnerSummary.p2pBuyOpen) && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg)] border border-[var(--line)] px-3 py-1.5 text-[11px] overflow-hidden">
                    <span className="font-semibold text-[var(--muted)] min-w-0 [overflow-wrap:anywhere]">
                      {partnerSummary.p2pSellOpen
                        ? tr('সেল রেট', 'Sell Rate')
                        : tr('বাই রেট', 'Buy Rate')}
                      :{' '}
                      <strong className="font-num text-[var(--text)]">
                        {formatTk(partnerSummary.p2pWalletPackage || 1000)} {tr('টাকা', 'TK')} ={' '}
                        {formatTk(partnerSummary.p2pRealPrice || partnerSummary.p2pRate || 1000)}{' '}
                        {tr('রিয়েল টাকা', 'Real Cash')}
                      </strong>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {resolveUserP2pAccounts(partnerSummary).map((acc) => (
                        <span
                          key={acc.id}
                          className="font-num font-bold text-[var(--p)] [overflow-wrap:anywhere]"
                        >
                          {acc.method}: {acc.accountNumber}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pending Trade Strip Inside Chat */}
                {pendingTradeWithPartner && (
                  <div className="mt-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs space-y-2 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300 min-w-0">
                        <Store className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('চলমান P2P ডিল (পেন্ডিং)', 'Active P2P Trade (Pending)')}</span>
                      </div>
                      <span className="font-num font-bold text-[var(--text)] min-w-0 [overflow-wrap:anywhere] text-right">
                        {formatTk(pendingTradeWithPartner.amount)} {tr('টাকা', 'TK')}
                        {pendingTradeWithPartner.realAmount
                          ? ` / ${formatTk(pendingTradeWithPartner.realAmount)} ${tr('রিয়েল টাকা', 'Real Cash')}`
                          : ''}
                      </span>
                    </div>
                    <div className="font-num text-[11px] text-[var(--muted)]">
                      {tr('মাধ্যম:', 'Method:')} {pendingTradeWithPartner.payMethod}
                      {pendingTradeWithPartner.trxId
                        ? ` · TrxID: ${pendingTradeWithPartner.trxId}`
                        : ''}
                    </div>
                    {isSellerForPendingTrade && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={resolvingId === pendingTradeWithPartner.id}
                          onClick={async () => {
                            setResolvingId(pendingTradeWithPartner.id);
                            await resolveP2pTrade(pendingTradeWithPartner.id, 'accept');
                            setResolvingId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{tr('একসেপ্ট ও ব্যালেন্স পাঠান', 'Accept & Release')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === pendingTradeWithPartner.id}
                          onClick={async () => {
                            setResolvingId(pendingTradeWithPartner.id);
                            await resolveP2pTrade(pendingTradeWithPartner.id, 'reject');
                            setResolvingId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{tr('বাতিল', 'Reject')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2.5 bg-[var(--bg)]">
                {activeP2pMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                    <div className="h-12 w-12 rounded-2xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)] flex items-center justify-center">
                      <MessageCircle className="h-6 w-6" />
                    </div>
                    <div className="text-sm font-bold text-[var(--text)]">
                      {tr('কথোপকথন শুরু করুন', 'Start a conversation')}
                    </div>
                    <p className="text-xs text-[var(--muted)] max-w-xs">
                      {tr(
                        'টাকা লেনদেনের আগে বা পরে পেমেন্ট নম্বর, TrxID ও ডেলিভারি নিয়ে সরাসরি কথা বলুন।',
                        'Discuss payment accounts, TrxID, and delivery before or after sending payment.'
                      )}
                    </p>
                  </div>
                ) : (
                  activeP2pMessages.map((m) => {
                    const isMine = m.senderUid === uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow-xs ${
                            isMine
                              ? 'rounded-br-sm text-white'
                              : 'rounded-bl-sm bg-[var(--card)] border border-[var(--line)] text-[var(--text)]'
                          }`}
                          style={
                            isMine
                              ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                              : undefined
                          }
                        >
                          <div className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                            {m.text}
                          </div>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isMine ? 'text-white/80' : 'text-[var(--muted)]'
                            }`}
                          >
                            <span className="font-num">{formatDate(m.createdAt, lang)}</span>
                            {isMine && (
                              <CheckCheck
                                className={`h-3 w-3 ${
                                  m.read ? 'text-[var(--neon-green)]' : 'opacity-70'
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Reply Chips + Input Bar */}
              <div className="shrink-0 border-t border-[var(--line)] bg-[var(--card)] px-3.5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] space-y-2">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSend(qr)}
                      className="shrink-0 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--p)] transition-colors"
                    >
                      {qr}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={tr('মেসেজ লিখুন...', 'Type a message...')}
                    className="flex-1 min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--p)]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label={tr('পাঠান', 'Send')}
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl text-white shadow-md disabled:opacity-50 transition-transform active:scale-95"
                    style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin Password Modal Overlay */}
      <AnimatePresence>
        {adminPassModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAdminPassModalOpen(false)}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[var(--card)] border border-[var(--line)] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)] text-white shadow-md">
                    <Shield className="h-6 w-6 text-[var(--neon-green)]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {tr('এডমিন পাসওয়ার্ড দিন', 'Enter Admin Password')}
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      {tr('প্রোফাইল ছবিতে ৫ বার ক্লিক সফল!', '5 taps on profile verified!')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminPassModalOpen(false)}
                  className="h-8 w-8 rounded-full hover:bg-[var(--bg)] flex items-center justify-center text-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (verifyAdminPassword(adminInput)) {
                    setAdminInput('');
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {tr('গোপন পাসওয়ার্ড (Mdesa1111)', 'Secret Password')}
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPass ? 'text' : 'password'}
                      autoFocus
                      value={adminInput}
                      onChange={(e) => setAdminInput(e.target.value)}
                      placeholder="Mdesa1111"
                      className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] pl-4 pr-11 text-sm outline-none focus:border-[var(--p)] text-[var(--text)] font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] p-1"
                    >
                      {showAdminPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-2xl text-white font-bold text-sm shadow-md transition-transform active:scale-95"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  {tr('এডমিন প্যানেলে প্রবেশ করুন', 'Enter Admin Panel')}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
