'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Banknote,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  Facebook,
  Gift,
  Globe,
  HandCoins,
  Headset,
  ImagePlus,
  Languages,
  Lightbulb,
  List,
  Lock,
  LogOut,
  MapPin,
  MessageSquareText,
  Moon,
  Phone,
  Send,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  User,
  Users,
  Wallet,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import {
  formatDate,
  formatTk,
  getAdaptiveAmtClass,
  isAgentPending,
  isAgentUser,
  statusLabel,
  toSafeLink,
  tsMillis,
} from '@/lib/constants';
import type { AppLang, TxItem } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { PWAInstallButton } from './PwaComponents';
import { ScreenshotImage } from './BrandMedia';

function TxIcon({ icon }: { icon: TxItem['icon'] }) {
  const cls = 'h-5 w-5';
  switch (icon) {
    case 'gift':
      return <Gift className={cls} />;
    case 'phone':
      return <Smartphone className={cls} />;
    case 'swap':
      return <ArrowLeftRight className={cls} />;
    case 'cash':
      return <Banknote className={cls} />;
    case 'bulb':
      return <Lightbulb className={cls} />;
    case 'wallet':
      return <Wallet className={cls} />;
    case 'out':
      return <LogOut className={cls} />;
    case 'zap':
    default:
      return <Zap className={cls} />;
  }
}

export function StatementView() {
  const { orders, deposits, ledger, lang, tr } = useTelecom();

  const items = useMemo<TxItem[]>(() => {
    const all: TxItem[] = [];

    orders.forEach((o) => {
      const iconMap: Record<string, TxItem['icon']> = {
        offer: 'gift',
        recharge: 'phone',
        sendmoney: 'swap',
        cashout: 'cash',
        service: 'bulb',
        p2p_sell: 'swap',
        gig_buy: 'zap',
      };
      const titleMap: Record<string, string> = {
        recharge: tr('মোবাইল রিচার্জ', 'Mobile Recharge'),
        sendmoney: tr('সেন্ড মানি', 'Send Money'),
        cashout: tr('ক্যাশ আউট', 'Cash Out'),
        p2p_sell: tr('P2P সেল', 'P2P Sell'),
        gig_buy: tr('সার্ভিস গিগ অর্ডার', 'Service Gig Order'),
      };
      all.push({
        id: `ord-${o.id}`,
        t: tsMillis(o.createdAt),
        icon: iconMap[o.type] || 'zap',
        col: '#e5126f',
        title: o.title || titleMap[o.type] || tr('অর্ডার', 'Order'),
        sub: [o.number, o.method].filter(Boolean).join(' · '),
        amt: -(o.total || 0),
        st: o.status || 'pending',
        ts: o.createdAt,
      });
    });

    deposits.forEach((d) => {
      all.push({
        id: `dep-${d.id}`,
        t: tsMillis(d.createdAt),
        icon: 'wallet',
        col: d.isAgentPurchase ? '#d97706' : '#7c3aed',
        title: d.isAgentPurchase
          ? tr('এজেন্ট টাকা ক্রয় (এডমিন)', 'Agent Stock Purchase')
          : tr('অ্যাড মানি', 'Add Money'),
        sub: [d.method, d.trxId].filter(Boolean).join(' · '),
        amt: d.amount || 0,
        st: d.status || 'pending',
        ts: d.createdAt,
      });
    });

    ledger.forEach((l) => {
      const subMap: Record<string, string> = {
        bonus: tr('বোনাস', 'Bonus'),
        refund: tr('রিফান্ড', 'Refund'),
        referral: tr('রেফারেল কমিশন', 'Referral Commission'),
        adjust: tr('এডমিন অ্যাডজাস্ট', 'Admin Adjustment'),
        admin_credit: tr('এডমিন ব্যালেন্স যোগ', 'Admin Money Added'),
        admin_deduct: tr('এডমিন ব্যালেন্স কর্তন', 'Admin Money Deducted'),
        cashback: tr('ক্যাশব্যাক', 'Cashback'),
        transfer_in: tr('ওয়ালেট প্রাপ্তি', 'Wallet Received'),
        agent_bonus: tr('এজেন্ট বোনাস', 'Agent Bonus'),
        agent_commission: tr('এজেন্ট কমিশন', 'Agent Commission'),
        savings_deposit: tr('সেভিংসে জমা', 'Savings Deposit'),
        savings_profit: tr('মাসিক ১৫% সেভিংস লাভ', 'Monthly Savings Profit'),
        savings_withdraw: tr('সেভিংস উত্তোলন', 'Savings Withdrawal'),
        gig_income: tr('সার্ভিস গিগ থেকে আয়', 'Service Gig Income'),
        gig_refund: tr('সার্ভিস গিগ রিফান্ড', 'Service Gig Refund'),
      };
      all.push({
        id: `led-${l.id}`,
        t: tsMillis(l.createdAt),
        icon: l.amount >= 0 ? 'gift' : 'out',
        col: l.amount >= 0 ? '#16a34a' : '#dc2626',
        title: l.note || tr('অ্যাডজাস্টমেন্ট', 'Adjustment'),
        sub: subMap[l.type] || '',
        amt: l.amount || 0,
        st: 'done',
        ts: l.createdAt,
      });
    });

    return all.sort((a, b) => b.t - a.t);
  }, [orders, deposits, ledger, tr]);

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('স্টেটমেন্ট', 'Statement')} />

      <div className="md:px-6 md:pt-4">
        {items.length > 0 ? (
          <div className="divide-y divide-[var(--line)] bg-[var(--card)] md:rounded-2xl md:border md:border-[var(--line)] overflow-hidden">
            {items.map((x) => {
              const statusColor =
                x.st === 'pending'
                  ? 'text-amber-600 dark:text-amber-400'
                  : x.st === 'rejected'
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400';

              return (
                <div key={x.id} className="flex items-center gap-3 px-4 py-3.5 overflow-hidden">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${x.col} 13%, var(--card))`,
                      color: x.col,
                    }}
                  >
                    <TxIcon icon={x.icon} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[var(--text)] truncate">
                        {x.title}
                      </span>
                      {x.st !== 'done' && (
                        <span className={`text-[11px] font-semibold shrink-0 ${statusColor}`}>
                          · {statusLabel(x.st, lang)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--muted)] truncate">
                      {x.sub ? `${x.sub} · ` : ''}
                      {formatDate(x.ts, lang)}
                    </div>
                  </div>

                  {(() => {
                    const amtStr = `${x.amt >= 0 ? '+' : '-'}${formatTk(Math.abs(x.amt))}`;
                    return (
                      <div
                        className={`font-num ${getAdaptiveAmtClass(amtStr, 'compact')} max-w-[46%] text-right [overflow-wrap:anywhere] font-bold shrink-0 ${
                          x.amt >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--text)]'
                        }`}
                      >
                        {amtStr}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center text-[var(--muted)]">
            <List className="mx-auto mb-3 h-11 w-11 opacity-50" />
            <p className="text-sm">{tr('কোনো লেনদেন নেই', 'No transactions yet')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

const SUPPORT_CATEGORIES = [
  { id: 'recharge', bn: 'রিচার্জ সমস্যা', en: 'Recharge Issue' },
  { id: 'deposit', bn: 'অ্যাড মানি / ডিপোজিট', en: 'Add Money / Deposit' },
  { id: 'p2p', bn: 'P2P লেনদেন', en: 'P2P Trading' },
  { id: 'smm', bn: 'SMM প্যানেল', en: 'SMM Panel' },
  { id: 'account', bn: 'অ্যাকাউন্ট / লগইন', en: 'Account / Login' },
  { id: 'other', bn: 'অন্যান্য', en: 'Other' },
] as const;

function ticketStatusLabel(status: string, lang: AppLang): { label: string; cls: string } {
  switch (status) {
    case 'analyzing':
      return {
        label: lang === 'bn' ? 'এনালাইসিস চলছে' : 'Analyzing',
        cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
      };
    case 'resolved':
      return {
        label: lang === 'bn' ? 'সমাধান হয়েছে' : 'Resolved',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      };
    case 'rejected':
      return {
        label: lang === 'bn' ? 'বাতিল' : 'Rejected',
        cls: 'bg-red-500/15 text-red-700 dark:text-red-300',
      };
    default:
      return {
        label: lang === 'bn' ? 'এডমিন রিভিউ অপেক্ষায়' : 'Awaiting Review',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      };
  }
}

function compressScreenshotFile(
  file: File,
  errRead: string,
  errFormat: string,
  errCanvas: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(errRead));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error(errFormat));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error(errCanvas));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        resolve(compressed);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function SupportView() {
  const { C, lang, tr, supportTickets, submitSupportTicket, toast } = useTelecom();

  const [categoryId, setCategoryId] = useState<string>(SUPPORT_CATEGORIES[0].id);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [screenshotData, setScreenshotData] = useState<string>('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  const selectedCategoryObj =
    SUPPORT_CATEGORIES.find((c) => c.id === categoryId) || SUPPORT_CATEGORIES[0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast(
        tr('অনুগ্রহ করে স্ক্রিনশট বা ছবির ফাইল দিন', 'Please select a valid image or screenshot file'),
        'err'
      );
      return;
    }
    setCompressing(true);
    try {
      const dataUrl = await compressScreenshotFile(
        file,
        tr('ছবি পড়া যায়নি', 'Could not read image'),
        tr('সঠিক ছবি ফাইল নির্বাচন করুন', 'Select a valid image file'),
        tr('ক্যানভাস ত্রুটি', 'Canvas processing error')
      );
      setScreenshotData(dataUrl);
      toast(tr('স্ক্রিনশট সংযুক্ত হয়েছে', 'Screenshot attached'), 'ok');
    } catch (err) {
      toast(err instanceof Error ? err.message : tr('ছবি প্রসেস করা যায়নি', 'Failed to process image'), 'err');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await submitSupportTicket({
      category: lang === 'bn' ? selectedCategoryObj.bn : selectedCategoryObj.en,
      subject,
      message,
      screenshotData,
    });
    setSubmitting(false);
    if (ok) {
      setSubject('');
      setMessage('');
      setScreenshotData('');
    }
  };

  const rows = useMemo(() => {
    const phone = C('supportPhone');
    return [
      { key: 'wa', label: 'WhatsApp', href: C('linkWhatsapp'), color: '#16a34a', Icon: Headset },
      { key: 'tg', label: 'Telegram', href: C('linkTelegram'), color: '#229ed9', Icon: Send },
      { key: 'fb', label: 'Facebook', href: C('linkFacebook'), color: '#1877f2', Icon: Facebook },
      {
        key: 'ph',
        label: `${tr('কল করুন', 'Call')} ${phone || ''}`,
        href: phone ? `tel:${phone}` : '',
        color: '#f97316',
        Icon: Phone,
        isTel: true,
      },
      { key: 'web', label: 'Website', href: C('linkWebsite'), color: '#0d9488', Icon: Globe },
    ].filter((r) => Boolean(r.href));
  }, [C, tr]);

  return (
    <div className="pb-12">
      <InnerTopBar title={tr('সাপোর্ট', 'Support')} />

      <div className="max-w-xl mx-auto p-4 md:p-6 space-y-4">
        <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]">
            <Headset className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-[var(--text)]">
            {tr('কীভাবে সাহায্য করতে পারি?', 'How can we help?')}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{C('supportText')}</p>
        </div>

        {/* Screenshot + Problem Submission Form */}
        <form
          onSubmit={handleSubmitTicket}
          className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 sm:p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-5 w-5 text-[var(--p)]" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--text)]">
                {tr('সমস্যার ছবি / স্ক্রিনশট ও বিবরণ পাঠান', 'Submit Issue with Screenshot')}
              </h3>
              <p className="text-[11px] text-[var(--muted)]">
                {tr(
                  'এটি সরাসরি এডমিন প্যানেলে যাবে এবং এডমিন এনালাইসিস করে সমাধান দেবেন',
                  'Goes directly to the Admin Panel for review, analysis, and resolution'
                )}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
              {tr('সমস্যার ধরন নির্বাচন করুন', 'Select Issue Category')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUPPORT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                    categoryId === cat.id
                      ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {lang === 'bn' ? cat.bn : cat.en}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
              {tr('সংক্ষিপ্ত বিষয় (ঐচ্ছিক)', 'Short Subject (Optional)')}
            </label>
            <input
              type="text"
              maxLength={100}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={tr('যেমন: ২০০ টাকা রিচার্জ পেন্ডিং আছে', 'e.g., Recharge pending for 15 minutes')}
              className="w-full min-h-[42px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 text-sm outline-none focus:border-[var(--p)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
              {tr('সমস্যার বিস্তারিত বিবরণ *', 'Issue Details *')}
            </label>
            <textarea
              rows={3}
              required
              maxLength={1200}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={tr(
                'আপনার নম্বর, TrxID বা কী সমস্যা হয়েছে তা বিস্তারিত লিখুন...',
                'Describe your account/number, TrxID, and what went wrong...'
              )}
              className="w-full rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--p)]"
            />
          </div>

          {/* Screenshot Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[var(--muted)]">
              {tr('সমস্যার ছবি / স্ক্রিনশট যোগ করুন', 'Attach Screenshot / Photo')}
            </label>

            {screenshotData ? (
              <div className="rounded-2xl border border-[var(--p)]/40 bg-[var(--bg)] p-3 space-y-2.5">
                <div className="relative overflow-hidden rounded-xl border border-[var(--line)] bg-black/5">
                  <ScreenshotImage
                    src={screenshotData}
                    alt={tr('আপলোড করা স্ক্রিনশট', 'Uploaded screenshot')}
                    className="max-h-60 w-full object-contain mx-auto"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{tr('ছবি পরিবর্তন', 'Change Image')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setScreenshotData('')}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{tr('মুছুন', 'Remove')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--bg)] px-4 py-6 text-center hover:border-[var(--p)] transition-colors">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]">
                  <ImagePlus className="h-5 w-5" />
                </span>
                <div className="text-xs font-bold text-[var(--text)]">
                  {compressing
                    ? tr('স্ক্রিনশট প্রসেস হচ্ছে...', 'Processing screenshot...')
                    : tr('গ্যালারি থেকে স্ক্রিনশট বা ছবি সিলেক্ট করুন', 'Select Screenshot or Photo from Gallery')}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {tr('PNG, JPG, WebP সাপোর্টেড (অটো অপ্টিমাইজড)', 'PNG, JPG, WebP supported (auto-optimized)')}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  disabled={compressing}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || compressing}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl font-bold text-white shadow-md disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
          >
            <Send className="h-4 w-4" />
            <span>
              {submitting
                ? tr('পাঠানো হচ্ছে...', 'Sending...')
                : tr('সমস্যা ও স্ক্রিনশট এডমিনে পাঠান', 'Send Issue & Screenshot to Admin')}
            </span>
          </button>
        </form>

        {/* User's Submitted Tickets & Admin Analysis */}
        {supportTickets.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="px-1 text-sm font-bold text-[var(--text)]">
              {tr(`আমার পাঠানো সমস্যাসমূহ (${supportTickets.length})`, `My Support Tickets (${supportTickets.length})`)}
            </h3>
            {supportTickets.map((t) => {
              const st = ticketStatusLabel(t.status, lang);
              return (
                <div
                  key={t.id}
                  className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-lg bg-[var(--bg)] border border-[var(--line)] px-2 py-0.5 text-[11px] font-bold">
                          {t.category}
                        </span>
                        <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      {t.subject && (
                        <div className="mt-1 font-bold text-sm text-[var(--text)]">
                          {t.subject}
                        </div>
                      )}
                    </div>
                    <span className="font-num text-[11px] text-[var(--muted)] shrink-0">
                      {formatDate(t.createdAt, lang)}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed">
                    {t.message}
                  </p>

                  {t.screenshotData && (
                    <button
                      type="button"
                      onClick={() => setZoomImg(t.screenshotData || null)}
                      className="group relative block overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)]"
                    >
                      <ScreenshotImage
                        src={t.screenshotData}
                        alt={tr('সমস্যার স্ক্রিনশট', 'Issue screenshot')}
                        className="max-h-44 w-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-[10px] font-bold text-white">
                        <ZoomIn className="h-3 w-3" />
                        <span>{tr('বড় করে দেখুন', 'Zoom')}</span>
                      </span>
                    </button>
                  )}

                  {(t.adminAnalysis || t.adminReply) && (
                    <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{tr('এডমিনের এনালাইসিস ও সমাধান', 'Admin Analysis & Resolution')}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed">
                        {t.adminAnalysis || t.adminReply}
                      </p>
                      {t.analyzedAt && (
                        <div className="font-num text-[10px] text-[var(--muted)]">
                          {tr('আপডেট:', 'Updated:')} {formatDate(t.analyzedAt, lang)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Direct Contact Channels */}
        <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden shadow-xs">
          {rows.length > 0 ? (
            rows.map((r) => (
              <a
                key={r.key}
                href={r.isTel ? r.href : toSafeLink(r.href)}
                target={r.isTel ? undefined : '_blank'}
                rel={r.isTel ? undefined : 'noopener noreferrer'}
                className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-[var(--bg)] transition-colors"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${r.color} 14%, var(--card))`,
                    color: r.color,
                  }}
                >
                  <r.Icon className="h-5 w-5" />
                </span>
                <span className="flex-1 text-sm font-semibold text-[var(--text)]">
                  {r.label}
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
              </a>
            ))
          ) : (
            <div className="py-8 px-4 text-center text-xs text-[var(--muted)]">
              {tr('সরাসরি যোগাযোগের লিংক এখনো সেট করা হয়নি', 'Direct support links have not been set yet')}
            </div>
          )}
        </div>
      </div>

      {/* Screenshot Fullscreen Zoom Lightbox */}
      <AnimatePresence>
        {zoomImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomImg(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          >
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              aria-label={tr('বন্ধ করুন', 'Close')}
              className="fixed top-4 right-4 h-10 w-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg"
            >
              <X className="h-5 w-5" />
            </button>
            <div onClick={(e) => e.stopPropagation()} className="max-w-2xl w-full">
              <ScreenshotImage
                src={zoomImg}
                alt={tr('জুম স্ক্রিনশট', 'Zoomed screenshot')}
                className="max-h-[85vh] w-full object-contain rounded-2xl"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ReferView() {
  const { me, refs, ledger, C, tr, copyText, setShareModalOpen } = useTelecom();

  const shareLink = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?ref=${me?.refCode || ''}`;
  }, [me?.refCode]);

  const totalEarn = useMemo(
    () =>
      ledger
        .filter((l) => l.type === 'referral')
        .reduce((sum, l) => sum + (l.amount || 0), 0),
    [ledger]
  );

  const referrerReward = Number(C('referrerReward')) || 0;
  const refSignupBonus = Number(C('refSignupBonus')) || 0;
  const signupBonus = Number(C('signupBonus')) || 0;

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('পার্টনার / রেফার', 'Partner / Refer')} />

      <div className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        <div
          className="relative overflow-hidden rounded-3xl p-6 text-center text-white shadow-lg"
          style={{ background: 'linear-gradient(135deg, #1e1b4b, #4f46e5)' }}
        >
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
          <p className="relative z-10 text-sm text-white/90">
            {tr('বন্ধুকে ইনভাইট করুন, আর্ন করুন', 'Invite Friends, Earn Rewards')}
          </p>
          <div className="relative z-10 my-2.5 font-num text-3xl font-bold tracking-[5px]">
            {me?.refCode || '---'}
          </div>
          <div className="relative z-10 flex flex-wrap justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-sm active:scale-95 transition-transform"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{tr('শেয়ার', 'Share')}</span>
            </button>
            <button
              type="button"
              onClick={() => me?.refCode && copyText(me.refCode)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-sm active:scale-95 transition-transform"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{tr('কোড কপি', 'Copy Code')}</span>
            </button>
            <button
              type="button"
              onClick={() => shareLink && copyText(shareLink)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/20 border border-white/30 px-4 py-2 text-xs font-bold text-white shadow-sm active:scale-95 transition-transform"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{tr('লিংক কপি', 'Copy Link')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 sm:p-4 text-center shadow-xs flex flex-col items-center justify-center">
            <div className={`w-full font-num ${getAdaptiveAmtClass(String(refs.length), 'card')} font-bold text-[var(--p)] [overflow-wrap:anywhere] leading-tight`}>
              {refs.length}
            </div>
            <div className="mt-1 text-xs text-[var(--muted)]">{tr('মোট রেফার', 'Total Referrals')}</div>
          </div>
          {(() => {
            const earnStr = formatTk(totalEarn);
            return (
              <div className="min-w-0 overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 sm:p-4 text-center shadow-xs flex flex-col items-center justify-center">
                <div className={`w-full font-num ${getAdaptiveAmtClass(earnStr, 'card')} font-bold text-[var(--p)] [overflow-wrap:anywhere] leading-tight`}>
                  {earnStr}
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">{tr('মোট রেফার আয়', 'Total Earned')}</div>
              </div>
            );
          })()}
        </div>

        <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-2 text-xs sm:text-sm shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/8 px-3 py-2">
            <span className="text-[var(--text)] min-w-0">{tr('শেয়ার বোনাস', 'Referrer')}</span>
            <b className="font-num text-emerald-600 dark:text-emerald-400 [overflow-wrap:anywhere] text-right">{formatTk(referrerReward)}</b>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-indigo-500/8 px-3 py-2">
            <span className="text-[var(--text)] min-w-0">{tr('রেফার কোডে অ্যাক্টিভ', 'With Code')}</span>
            <b className="font-num text-indigo-600 dark:text-indigo-400 [overflow-wrap:anywhere] text-right">{formatTk(refSignupBonus)}</b>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg)] px-3 py-2">
            <span className="text-[var(--muted)] min-w-0">{tr('কোড ছাড়া অ্যাক্টিভ', 'Without Code')}</span>
            <b className="font-num text-[var(--text)] [overflow-wrap:anywhere] text-right">{formatTk(signupBonus)}</b>
          </div>
        </div>

        <div className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-4 text-xs sm:text-sm">
          {tr(
            'আপনার রেফার করা ইউজার প্রতিবার রিচার্জ/অফার কিনলে আপনি ',
            'Earn '
          )}
          <b className="font-num">{C('refCommissionPercent')}%</b>
          {tr(
            ' কমিশন পাবেন (ওয়ালেটে জমা হবে)।',
            ' commission directly in your wallet every time your referred user recharges or buys an offer.'
          )}
        </div>
      </div>
    </div>
  );
}

export function MyUsersView() {
  const { refs, lang, tr, navigate } = useTelecom();

  const sorted = useMemo(
    () => [...refs].sort((a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt)),
    [refs]
  );

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('মাই ইউজার', 'My Users')} />

      <div className="md:px-6 md:pt-4">
        {sorted.length > 0 ? (
          <div className="divide-y divide-[var(--line)] bg-[var(--card)] md:rounded-2xl md:border md:border-[var(--line)] overflow-hidden">
            {sorted.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3.5">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'color-mix(in srgb, #06b6d4 14%, var(--card))',
                    color: '#06b6d4',
                  }}
                >
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-[var(--text)] truncate">
                    {r.name}
                  </div>
                  <div className="font-num text-xs text-[var(--muted)]">
                    {r.phone} · {formatDate(r.createdAt, lang)}
                  </div>
                </div>
                {Number(r.rewardAmount) > 0 && (
                  <span className="font-num text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0 max-w-[44%] text-right [overflow-wrap:anywhere]">
                    +{formatTk(r.rewardAmount)}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-16 px-6 text-center text-[var(--muted)]">
            <Users className="mx-auto mb-3 h-11 w-11 opacity-50" />
            <p className="text-sm mb-4">
              {tr('এখনো কেউ আপনার কোডে জয়েন করেনি', 'No users have joined with your referral code yet')}
            </p>
            <button
              type="button"
              onClick={() => navigate('#/refer')}
              className="inline-flex min-h-[44px] items-center justify-center rounded-2xl px-6 font-bold text-sm text-white shadow-md"
              style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
            >
              {tr('রেফার কোড দেখুন', 'View Referral Code')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProfileView() {
  const {
    me,
    C,
    lang,
    setLang,
    tr,
    theme,
    toggleTheme,
    navigate,
    updateUserName,
    changeUserPassword,
    upgradeToAgent,
    logoutUser,
    toast,
    formatCurr,
    handleProfileAvatarClick,
    setShareModalOpen,
    pendingGigSellerOrdersCount,
  } = useTelecom();

  const isAgent = isAgentUser(me);
  const isPending = isAgentPending(me);
  const [modal, setModal] = useState<'none' | 'name' | 'pass' | 'agent'>('none');
  const [newName, setNewName] = useState('');
  const [agentNameInput, setAgentNameInput] = useState('');
  const [agentAddressInput, setAgentAddressInput] = useState('');
  const [shopInput, setShopInput] = useState('');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [saving, setSaving] = useState(false);

  const openNameModal = () => {
    setNewName(me?.name || '');
    setModal('name');
  };

  const openPassModal = () => {
    setOldPass('');
    setNewPass('');
    setModal('pass');
  };

  const openAgentModal = () => {
    setAgentNameInput(me?.name || '');
    setAgentAddressInput(me?.fullAddress || '');
    setShopInput(me?.shopName || '');
    setModal('agent');
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    await updateUserName(newName);
    setSaving(false);
    setModal('none');
  };

  const handleUpgradeAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await upgradeToAgent({
      fullName: agentNameInput,
      fullAddress: agentAddressInput,
      shopName: shopInput,
    });
    setSaving(false);
    if (ok) setModal('none');
  };

  const handleSavePass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      toast(tr('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', 'New password must be at least 6 characters'), 'err');
      return;
    }
    setSaving(true);
    try {
      await changeUserPassword(oldPass, newPass);
      setModal('none');
    } catch {
      toast(tr('বর্তমান পাসওয়ার্ড ভুল বা নতুনটি ছোট', 'Current password incorrect or new password too short'), 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-10">
      <div
        className="relative overflow-hidden px-4 pt-8 pb-16 text-center text-white rounded-b-[34px] md:rounded-3xl md:mx-6 md:mt-4"
        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
      >
        <div className="pointer-events-none absolute -right-14 -top-20 h-48 w-48 rounded-full bg-white/12" />
        <div className="pointer-events-none absolute -left-12 -bottom-16 h-36 w-36 rounded-full bg-white/8" />

        <button
          type="button"
          onClick={handleProfileAvatarClick}
          aria-label={tr('প্রোফাইল ছবি', 'Profile picture')}
          className="relative z-10 mx-auto mb-2.5 flex h-19 w-19 items-center justify-center rounded-full bg-white text-[var(--p)] text-3xl font-bold border-4 border-white/75 shadow-lg transition-transform active:scale-95 cursor-pointer select-none"
        >
          {(me?.name || 'U').charAt(0).toUpperCase()}
        </button>
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
          <h2 className="font-num text-xl font-bold">{me?.name || ''}</h2>
          {isAgent && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 text-amber-950 px-2.5 py-0.5 text-[11px] font-extrabold shadow-xs">
              <BadgeCheck className="h-3.5 w-3.5" />
              <span>{tr('এজেন্ট অ্যাকাউন্ট', 'Agent Account')}</span>
            </span>
          )}
          {isPending && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/25 text-white px-2.5 py-0.5 text-[11px] font-bold">
              <Clock className="h-3.5 w-3.5" />
              <span>{tr('এজেন্ট পেন্ডিং', 'Agent Pending')}</span>
            </span>
          )}
        </div>
        {isAgent && me?.shopName && (
          <p className="relative z-10 text-xs font-semibold text-white/95 mt-0.5">{me.shopName}</p>
        )}
        <p className="relative z-10 font-num text-sm text-white/90">{me?.phone || ''}</p>
      </div>

      <div className="max-w-xl mx-auto px-4 -mt-10 relative z-20 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {(() => {
            const balStr = formatCurr(me?.balance);
            const bonusStr = formatCurr(me?.bonus);
            return (
              <>
                <div className="min-w-0 overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 sm:p-4 text-center shadow-sm flex flex-col items-center justify-center">
                  <div className={`w-full font-num ${getAdaptiveAmtClass(balStr, 'card')} font-bold text-[var(--p)] [overflow-wrap:anywhere] leading-tight`}>
                    {balStr}
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted)]">{tr('মেইন ব্যালেন্স', 'Main Balance')}</div>
                </div>
                <div className="min-w-0 overflow-hidden rounded-2xl bg-[var(--card)] border border-[var(--line)] p-3.5 sm:p-4 text-center shadow-sm flex flex-col items-center justify-center">
                  <div className={`w-full font-num ${getAdaptiveAmtClass(bonusStr, 'card')} font-bold text-[var(--p)] [overflow-wrap:anywhere] leading-tight`}>
                    {bonusStr}
                  </div>
                  <div className="mt-1 text-xs text-[var(--muted)]">{tr('বোনাস ওয়ালেট', 'Bonus Wallet')}</div>
                </div>
              </>
            );
          })()}
        </div>

        <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden shadow-xs">
          {isAgent ? (
            <>
              <button
                type="button"
                onClick={() => navigate('#/agent-buy')}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <HandCoins className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{tr('এডমিন থেকে টাকা কিনুন', 'Buy Agent Stock')}</div>
                  <div className="text-xs text-[var(--muted)]">
                    {tr(
                      `+${C('agentDepositBonusPercent') || 2}% বোনাসসহ এজেন্ট ব্যালেন্স স্টক`,
                      `Agent stock with +${C('agentDepositBonusPercent') || 2}% bonus`
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
              </button>

              <button
                type="button"
                onClick={() => navigate('#/agent-offers')}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold">{tr('এজেন্ট অফার সমূহ', 'Agent Offers')}</div>
                  <div className="text-xs text-[var(--muted)]">
                    {tr('পাইকারি ড্রাইভ প্যাক ও বিশেষ কমিশন', 'Wholesale drive packs & commission')}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
              </button>
            </>
          ) : isPending ? (
            <div className="px-4 py-3.5 bg-amber-500/5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    <Clock className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-amber-800 dark:text-amber-200">
                      {tr('এজেন্ট আবেদন পেন্ডিং আছে', 'Agent Application Pending')}
                    </div>
                    <div className="text-xs text-[var(--muted)]">
                      {tr('এডমিন অনুমোদন করলে এজেন্ট হয়ে যাবেন', 'Waiting for Admin approval')}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                  {tr('পেন্ডিং', 'Pending')}
                </span>
              </div>
              {me?.fullAddress && (
                <div className="flex items-start gap-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] px-3 py-2 text-xs text-[var(--muted)]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{me.fullAddress}</span>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openAgentModal}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-amber-500/5 transition-colors"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                <Store className="h-5 w-5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-amber-700 dark:text-amber-300">
                  {tr('এজেন্ট ফরম (এজেন্ট হোন)', 'Become an Agent')}
                </div>
                <div className="text-xs text-[var(--muted)]">
                  {tr('আপনার নাম ও পুরো ঠিকানা দিয়ে এজেন্টের জন্য আবেদন করুন', 'Apply with your full name & address')}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-amber-500" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('#/gigs')}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, #8b5cf6 14%, var(--card))',
                color: '#8b5cf6',
              }}
            >
              <BriefcaseBusiness className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{tr('সার্ভিস গিগ ও ইনকাম', 'Service Gigs & Income')}</span>
                {pendingGigSellerOrdersCount > 0 && (
                  <span className="font-num rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                    {pendingGigSellerOrdersCount}
                  </span>
                )}
              </div>
              <div className="font-num text-xs text-[var(--muted)] truncate">
                {tr('মোট আয়:', 'Earned:')} {formatCurr(me?.gigEarnedTotal || 0)} · {tr('রিচার্জ, অফার, গেম ও গিফট গিগ', 'Recharge, Offers, Game & Gift Gigs')}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </button>

          <button
            type="button"
            onClick={openNameModal}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, #4f46e5 14%, var(--card))',
                color: '#4f46e5',
              }}
            >
              <Edit3 className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold">{tr('নাম পরিবর্তন', 'Edit Name')}</div>
              <div className="text-xs text-[var(--muted)] truncate">{me?.name || ''}</div>
            </div>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </button>

          <button
            type="button"
            onClick={openPassModal}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, #f59e0b 14%, var(--card))',
                color: '#f59e0b',
              }}
            >
              <Lock className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-semibold">{tr('পাসওয়ার্ড পরিবর্তন', 'Change Password')}</span>
            <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
          </button>

          <div className="flex w-full items-center gap-3.5 px-4 py-3.5 hover:bg-[var(--bg)] transition-colors">
            <button
              type="button"
              onClick={() => navigate('#/refer')}
              className="flex flex-1 min-w-0 items-center gap-3.5 text-left"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'color-mix(in srgb, #16a34a 14%, var(--card))',
                  color: '#16a34a',
                }}
              >
                <Share2 className="h-5 w-5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">{tr('রেফার কোড', 'Referral Code')}</div>
                <div className="font-num text-xs text-[var(--muted)]">{me?.refCode || ''}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              aria-label={tr('শেয়ার', 'Share')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-400 active:scale-95 transition-transform shrink-0"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>

          {/* Language Selector Row */}
          <div className="flex w-full items-center gap-3.5 px-4 py-3.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, #0ea5e9 14%, var(--card))',
                color: '#0ea5e9',
              }}
            >
              <Languages className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold">{tr('ভাষা / Language', 'Language / ভাষা')}</div>
              <div className="text-xs text-[var(--muted)]">
                {lang === 'bn' ? 'বাংলা সক্রিয়' : 'English Active'}
              </div>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--line)] bg-[var(--bg)] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  lang === 'en' ? 'bg-[var(--p)] text-white shadow-xs' : 'text-[var(--muted)]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  lang === 'bn' ? 'bg-[var(--p)] text-white shadow-xs' : 'text-[var(--muted)]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-[var(--bg)] transition-colors"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, #64748b 14%, var(--card))',
                color: '#64748b',
              }}
            >
              <Moon className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-semibold">{tr('ডার্ক মোড', 'Dark Mode')}</span>
            <span
              className={`relative h-6 w-11 rounded-full transition-colors ${
                theme === 'dark' ? 'bg-[var(--p)]' : 'bg-[var(--line)]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-all ${
                  theme === 'dark' ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={logoutUser}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left text-red-600 dark:text-red-400 hover:bg-red-500/5 transition-colors"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/12 text-red-500">
              <LogOut className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-semibold">{tr('লগআউট', 'Log Out')}</span>
          </button>
        </div>

        <PWAInstallButton variant="profile" />

        <p className="text-center text-xs text-[var(--muted)] pt-2">{C('siteName')}</p>
      </div>

      {/* Profile Action Modals */}
      <AnimatePresence>
        {modal !== 'none' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModal('none')}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">
                  {modal === 'name'
                    ? tr('নাম পরিবর্তন', 'Edit Name')
                    : modal === 'agent'
                    ? tr('এজেন্ট আবেদন ফরম', 'Agent Application Form')
                    : tr('পাসওয়ার্ড পরিবর্তন', 'Change Password')}
                </h3>
                <button
                  type="button"
                  onClick={() => setModal('none')}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {modal === 'name' ? (
                <form onSubmit={handleSaveName} className="space-y-4">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={tr('আপনার নাম', 'Your Full Name')}
                    className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[48px] rounded-2xl font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    {saving ? tr('সেভ হচ্ছে...', 'Saving...') : tr('সেভ করুন', 'Save Changes')}
                  </button>
                </form>
              ) : modal === 'agent' ? (
                <form onSubmit={handleUpgradeAgent} className="space-y-3.5">
                  <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                    {tr(
                      'আপনার পুরো নাম ও পুরো ঠিকানা দিয়ে এজেন্ট আবেদন করুন। আবেদন পেন্ডিং থাকবে এবং এডমিন একসেপ্ট করলেই আপনি এজেন্ট হবেন।',
                      'Submit your full name and address to apply as an Agent. Admin will review and activate your Agent status.'
                    )}
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('আপনার পুরো নাম *', 'Full Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={agentNameInput}
                      onChange={(e) => setAgentNameInput(e.target.value)}
                      placeholder={tr('পূর্ণ নাম লিখুন', 'Enter full name')}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('পুরো ঠিকানা *', 'Full Address *')}
                    </label>
                    <textarea
                      rows={2}
                      required
                      maxLength={220}
                      value={agentAddressInput}
                      onChange={(e) => setAgentAddressInput(e.target.value)}
                      placeholder={tr('বাড়ি/গ্রাম, ডাকঘর, থানা/উপজেলা, জেলা', 'Street, City, State/District, Country')}
                      className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('দোকান / বিজনেসের নাম (ঐচ্ছিক)', 'Shop / Business Name (Optional)')}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={shopInput}
                      onChange={(e) => setShopInput(e.target.value)}
                      placeholder={tr('যেমন: মা টেলিকম এন্ড রিচার্জ', 'e.g., Global Telecom Point')}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[48px] rounded-2xl font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}
                  >
                    {saving ? tr('জমা হচ্ছে...', 'Submitting...') : tr('এজেন্ট আবেদন জমা দিন', 'Submit Agent Application')}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSavePass} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('বর্তমান পাসওয়ার্ড', 'Current Password')}
                    </label>
                    <input
                      type="password"
                      required
                      value={oldPass}
                      onChange={(e) => setOldPass(e.target.value)}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('নতুন পাসওয়ার্ড', 'New Password')}
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      required
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[48px] rounded-2xl font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    {saving ? tr('অপেক্ষা করুন...', 'Please wait...') : tr('পরিবর্তন করুন', 'Update Password')}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
