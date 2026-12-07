'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  HandCoins,
  Headset,
  MapPin,
  Search,
  Send,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  bestCampaign,
  formatDate,
  formatTk,
  getAdaptiveAmtClass,
  getEffectiveOfferPrice,
  isAgentPending,
  isAgentUser,
  isValidGlobalPhone,
  normalizePhoneId,
  OP_COLORS,
  resolveDepositMethods,
  statusLabel,
  toSafeLink,
} from '@/lib/constants';
import type { Offer } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { LogoBox } from './BrandMedia';
import { GigShowcaseStrip } from './GigsMarketView';

function BecomeAgentPrompt({
  title,
  subtitle,
}: {
  title?: string;
  subtitle?: string;
}) {
  const { me, tr, upgradeToAgent } = useTelecom();
  const isPending = isAgentPending(me);
  const isRejected = me?.agentStatus === 'rejected';

  const resolvedTitle = title || tr('এজেন্ট আবেদন ফরম', 'Agent Application Form');
  const resolvedSubtitle =
    subtitle ||
    tr(
      'এজেন্ট হতে চাইলে আপনার পুরো নাম ও পুরো ঠিকানা দিয়ে আবেদন করুন। এডমিন একসেপ্ট করলে আপনার এজেন্ট অ্যাকাউন্ট সক্রিয় হবে।',
      'Apply with your full name and address to become an Agent. Your account activates once approved by Admin.'
    );

  const [fullName, setFullName] = useState(() => me?.name || '');
  const [fullAddress, setFullAddress] = useState(() => me?.fullAddress || '');
  const [shopName, setShopName] = useState(() => me?.shopName || '');
  const [busy, setBusy] = useState(false);

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await upgradeToAgent({ fullName, fullAddress, shopName });
    setBusy(false);
  };

  if (isPending) {
    return (
      <div className="rounded-3xl bg-[var(--card)] border border-amber-500/40 p-5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[var(--text)]">
                {tr('এজেন্ট আবেদন পেন্ডিং আছে', 'Agent Application Pending')}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                {tr(
                  'এডমিন আপনার তথ্য যাচাই করে একসেপ্ট করলেই আপনি এজেন্ট হয়ে যাবেন।',
                  'Your application is under review. You will become an Agent once approved by Admin.'
                )}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
            {tr('পেন্ডিং', 'Pending')}
          </span>
        </div>

        <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 text-xs space-y-1.5">
          <div>
            <span className="text-[var(--muted)]">{tr('নাম:', 'Name:')} </span>
            <span className="font-bold text-[var(--text)]">{me?.name}</span>
          </div>
          {me?.fullAddress && (
            <div className="flex items-start gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[var(--muted)] shrink-0 mt-0.5" />
              <span className="text-[var(--text)]">{me.fullAddress}</span>
            </div>
          )}
          {me?.shopName && (
            <div>
              <span className="text-[var(--muted)]">{tr('দোকান:', 'Business:')} </span>
              <span className="font-semibold text-[var(--text)]">{me.shopName}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-[var(--card)] border border-amber-500/35 p-5 shadow-sm space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          <Store className="h-6 w-6" />
        </span>
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">{resolvedTitle}</h3>
          <p className="mt-1 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">{resolvedSubtitle}</p>
        </div>
      </div>

      {isRejected && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          {tr(
            'আপনার আগের আবেদনটি বাতিল হয়েছিল। সঠিক নাম ও পুরো ঠিকানা দিয়ে আবার আবেদন করতে পারেন।',
            'Your previous application was declined. Please re-apply with accurate name and full address.'
          )}
        </div>
      )}

      <form onSubmit={handleUpgrade} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
            {tr('আপনার পুরো নাম *', 'Full Name *')}
          </label>
          <input
            type="text"
            required
            maxLength={60}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={tr('আপনার পূর্ণ নাম লিখুন', 'Enter your full name')}
            className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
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
            value={fullAddress}
            onChange={(e) => setFullAddress(e.target.value)}
            placeholder={tr('বাড়ি/গ্রাম, ডাকঘর, থানা/উপজেলা, জেলা', 'Street, City, State/District, Country')}
            className="w-full rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
            {tr('দোকান / এজেন্টের নাম (ঐচ্ছিক)', 'Shop / Business Name (Optional)')}
          </label>
          <input
            type="text"
            maxLength={80}
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder={tr('যেমন: মা টেলিকম এন্ড রিচার্জ পয়েন্ট', 'e.g., City Telecom & Pay Point')}
            className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[46px] rounded-2xl font-bold text-sm text-white shadow-md transition-transform active:scale-[0.98] disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}
        >
          {busy ? tr('জমা হচ্ছে...', 'Submitting...') : tr('এজেন্ট আবেদন জমা দিন', 'Submit Agent Application')}
        </button>
      </form>
    </div>
  );
}

export function AgentBuyView() {
  const { me, cfg, C, deposits, lang, tr, submitDeposit, copyText, toast, navigate, setSuccessModal } =
    useTelecom();
  const isAgent = isAgentUser(me);
  const agentBonusPct = Number(C('agentDepositBonusPercent')) || 0;
  const minAgentBuy = Number(C('agentMinBuy')) || 500;

  const depositMethods = useMemo(() => resolveDepositMethods(cfg), [cfg]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [amount, setAmount] = useState('1000');
  const [fromNum, setFromNum] = useState(() => me?.phone || '');
  const [trxId, setTrxId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const isDirectCash = selectedKey === 'admin_cash';
  const activeMethod = useMemo(() => {
    if (isDirectCash || depositMethods.length === 0) return null;
    return (
      depositMethods.find((m) => m.id === selectedKey) ||
      depositMethods.find((m) => Boolean(m.number)) ||
      depositMethods[0]
    );
  }, [isDirectCash, depositMethods, selectedKey]);

  const numAmount = Number(amount) || 0;
  const estBonus = agentBonusPct > 0 && numAmount > 0 ? Math.floor((numAmount * agentBonusPct) / 100) : 0;

  const targetNum = isDirectCash
    ? C('supportPhone') || tr('এডমিনের সাথে সরাসরি যোগাযোগ করুন', 'Contact Admin directly')
    : activeMethod?.number || '';

  const agentPurchases = useMemo(
    () => deposits.filter((d) => d.isAgentPurchase),
    [deposits]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAgent) {
      toast(tr('আগে এজেন্ট অ্যাকাউন্ট সক্রিয় করুন', 'Activate an Agent account first'), 'err');
      return;
    }
    if (!(numAmount >= minAgentBuy)) {
      toast(
        tr(`এজেন্টের জন্য সর্বনিম্ন ক্রয় ${formatTk(minAgentBuy)}`, `Minimum Agent purchase is ${formatTk(minAgentBuy)}`),
        'err'
      );
      return;
    }

    const cleanFrom = (fromNum.trim() || me?.phone || '').trim();
    if (cleanFrom.length < 4) {
      toast(tr('আপনার সঠিক নম্বর বা অ্যাকাউন্ট দিন', 'Enter a valid sender number, email, or account ID'), 'err');
      return;
    }

    const cleanTrx = isDirectCash
      ? `DIRECT-${Date.now().toString(36).toUpperCase().slice(-6)}`
      : trxId.trim().toUpperCase();

    if (!isDirectCash && cleanTrx.length < 4) {
      toast(tr('সঠিক ট্রানজ্যাকশন আইডি (TrxID) দিন', 'Enter a valid Transaction ID (TrxID)'), 'err');
      return;
    }

    setBusy(true);
    const ok = await submitDeposit({
      amount: numAmount,
      method: isDirectCash ? tr('এডমিন ক্যাশ', 'Admin Cash') : activeMethod?.name || 'bKash',
      from: cleanFrom,
      trxId: cleanTrx,
      isAgentPurchase: true,
      note:
        note.trim() ||
        (me?.shopName
          ? `${tr('এজেন্ট:', 'Agent:')} ${me.shopName}`
          : tr('এজেন্ট ব্যালেন্স ক্রয়', 'Agent Balance Purchase')),
    });
    setBusy(false);

    if (ok) {
      setTrxId('');
      setNote('');
      navigate('#/');
      setSuccessModal({
        title: tr('এজেন্ট টাকা ক্রয় রিকোয়েস্ট জমা!', 'Agent Stock Request Submitted!'),
        text: tr(
          `এডমিন যাচাই করে অনুমোদন করলেই ${formatTk(numAmount)}${
            estBonus > 0 ? ` + ${formatTk(estBonus)} এজেন্ট বোনাস` : ''
          } আপনার ওয়ালেটে যোগ হবে।`,
          `Once approved by Admin, ${formatTk(numAmount)}${
            estBonus > 0 ? ` + ${formatTk(estBonus)} Agent bonus` : ''
          } will be credited to your wallet.`
        ),
      });
    }
  };

  const waUrl = C('linkWhatsapp') ? toSafeLink(C('linkWhatsapp')) : '';
  const tgUrl = C('linkTelegram') ? toSafeLink(C('linkTelegram')) : '';

  return (
    <div className="pb-12">
      <InnerTopBar
        title={tr('এডমিন থেকে টাকা কিনুন', 'Buy Agent Stock')}
        subtitle={
          me?.shopName
            ? `${me.shopName} · ${tr('এজেন্ট পোর্টাল', 'Agent Portal')}`
            : tr('এজেন্ট ব্যালেন্স স্টক', 'Agent Balance Stock')
        }
      />

      <div className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        {!isAgent ? (
          <BecomeAgentPrompt
            title={
              isAgentPending(me)
                ? tr('এজেন্ট আবেদন পেন্ডিং আছে', 'Agent Application Pending')
                : tr('এজেন্ট আবেদন ফরম', 'Agent Application Form')
            }
            subtitle={tr(
              'এডমিন থেকে টাকা কিনতে হলে আপনার পুরো নাম ও ঠিকানা দিয়ে এজেন্ট ফরম পূরণ করুন। এডমিন একসেপ্ট করলেই এই পেজটি চালু হবে।',
              'Submit your full name and address to become an Agent. Once approved, you can purchase stock directly from Admin.'
            )}
          />
        ) : (
          <>
            {/* Agent Bonus Banner */}
            <div
              className="rounded-3xl p-4 text-white shadow-md relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #b45309, #f59e0b)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    <span>{tr('ভেরিফায়েড এজেন্ট', 'Verified Agent')}</span>
                  </div>
                  <div className="mt-1.5 text-base sm:text-lg font-extrabold">
                    {agentBonusPct > 0
                      ? tr(
                          `এডমিন থেকে টাকা কিনলেই +${agentBonusPct}% বোনাস!`,
                          `Get +${agentBonusPct}% Bonus on Agent Stock Purchases!`
                        )
                      : tr('এডমিন থেকে সরাসরি এজেন্ট ব্যালেন্স কিনুন', 'Buy Agent Stock Directly from Admin')}
                  </div>
                  <div className="text-xs text-white/90 mt-0.5 [overflow-wrap:anywhere]">
                    {tr('বর্তমান ব্যালেন্স:', 'Current Balance:')}{' '}
                    <span className="font-num font-bold">{formatTk(me?.balance)}</span>
                  </div>
                </div>
                <HandCoins className="h-10 w-10 text-white/85 shrink-0" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Payment Method */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-2">
                  {tr('পেমেন্ট মাধ্যম বেছে নিন (দেশি/আন্তর্জাতিক)', 'Select Payment System (Local / Global)')}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {depositMethods.map((pm) => {
                    const isActive = !isDirectCash && activeMethod?.id === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setSelectedKey(pm.id)}
                        className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 px-1.5 text-[11px] font-bold transition-all ${
                          isActive
                            ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_9%,var(--card))] -translate-y-0.5'
                            : 'border-[var(--line)] bg-[var(--card)]'
                        }`}
                      >
                        <LogoBox
                          url={pm.logoUrl}
                          name={pm.name}
                          color={pm.color || '#7c3aed'}
                          sizeClass="h-7 w-7"
                          textClass="text-xs"
                          roundedClass="rounded-xl"
                        />
                        <span className="truncate max-w-full">{pm.name}</span>
                        {(pm.countryTag || pm.currencyCode) && (
                          <span className="font-num text-[9px] text-[var(--muted)] truncate max-w-full">
                            {[pm.countryTag, pm.currencyCode].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedKey('admin_cash')}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border py-2.5 px-1 text-[11px] font-bold transition-all ${
                      isDirectCash
                        ? 'border-amber-500 bg-amber-500/10 -translate-y-0.5'
                        : 'border-[var(--line)] bg-[var(--card)]'
                    }`}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl text-xs text-white bg-amber-600">
                      <Headset className="h-3.5 w-3.5" />
                    </span>
                    <span>{tr('সরাসরি', 'Direct')}</span>
                  </button>
                </div>
              </div>

              {/* Admin Target Account */}
              <div className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-3.5 text-sm">
                <div className="text-xs sm:text-sm">
                  {isDirectCash
                    ? tr(
                        'এডমিনের সাথে সরাসরি যোগাযোগ / ক্যাশ পেমেন্ট করে রিকোয়েস্ট পাঠান:',
                        'Contact Admin directly or pay cash and submit the request:'
                      )
                    : activeMethod?.instruction ||
                      tr(
                        `${activeMethod?.name || 'পেমেন্ট'} অ্যাকাউন্টে টাকা পাঠিয়ে নিচের তথ্য দিন:`,
                        `Send funds to the ${activeMethod?.name || 'payment'} account and submit details below:`
                      )}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-num text-base font-bold text-[var(--p)] break-all">
                    {targetNum || tr('এডমিন এখনো অ্যাকাউন্ট সেট করেননি', 'Account not set by Admin yet')}
                  </span>
                  {targetNum && !isDirectCash && (
                    <button
                      type="button"
                      onClick={() => copyText(targetNum)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--p)] px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{tr('কপি', 'Copy')}</span>
                    </button>
                  )}
                </div>
                {(waUrl || tgUrl) && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Headset className="h-3.5 w-3.5" />
                        <span>{tr('এডমিন WhatsApp', 'Admin WhatsApp')}</span>
                      </a>
                    )}
                    {tgUrl && (
                      <a
                        href={tgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{tr('এডমিন Telegram', 'Admin Telegram')}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Stock Amount Packs */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr(`কত টাকা কিনতে চান? (সর্বনিম্ন ${formatTk(minAgentBuy)})`, `Amount to Purchase (Min ${formatTk(minAgentBuy)})`)}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`৳ ${minAgentBuy}+`}
                  className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {[500, 1000, 2000, 5000, 10000, 25000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAmount(String(amt))}
                      className={`font-num min-h-[34px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        Number(amount) === amt
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                      }`}
                    >
                      {formatTk(amt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Breakdown */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 text-sm space-y-1.5 overflow-hidden">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] shrink-0">{tr('ক্রয়ের পরিমাণ', 'Purchase Amount')}</span>
                  <span className="font-num font-bold min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(numAmount)}</span>
                </div>
                <div className="flex justify-between gap-2 text-emerald-600 dark:text-emerald-400">
                  <span className="shrink-0">{tr(`এজেন্ট বোনাস (${agentBonusPct}%)`, `Agent Bonus (${agentBonusPct}%)`)}</span>
                  <span className="font-num font-bold min-w-0 text-right [overflow-wrap:anywhere]">+{formatTk(estBonus)}</span>
                </div>
                <div className="flex justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 text-base font-bold text-[var(--p)]">
                  <span className="shrink-0">{tr('মোট ব্যালেন্স পাবেন', 'Total Credited Balance')}</span>
                  <span className="font-num min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(numAmount + estBonus)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr(
                    'যে অ্যাকাউন্ট / ইমেইল / নম্বর থেকে পাঠিয়েছেন',
                    'Sender Account / Email / Phone Number'
                  )}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={fromNum}
                  onChange={(e) => setFromNum(e.target.value)}
                  placeholder="+1234567890 / email@paypal.com / Account ID"
                  className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              {!isDirectCash && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {tr('ট্রানজ্যাকশন আইডি (TrxID / Reference)', 'Transaction ID (TrxID / Reference)')}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                    placeholder="8N7A6D5E4C"
                    className="font-num uppercase w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr('নোট / রেফারেন্স (ঐচ্ছিক)', 'Note / Reference (Optional)')}
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={tr('যেমন: দোকানের স্টক ব্যালেন্স / সরাসরি কথা হয়েছে', 'e.g., Shop stock balance / confirmed on WhatsApp')}
                  className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {busy
                  ? tr('সাবমিট হচ্ছে...', 'Submitting...')
                  : tr('এডমিনকে টাকা ক্রয় রিকোয়েস্ট পাঠান', 'Submit Agent Purchase Request')}
              </button>
            </form>

            {/* Recent Agent Purchase History */}
            {agentPurchases.length > 0 && (
              <div className="pt-2 space-y-2">
                <h3 className="text-sm font-bold text-[var(--text)]">
                  {tr('সাম্প্রতিক টাকা ক্রয় রিকোয়েস্ট', 'Recent Agent Stock Requests')}
                </h3>
                <div className="divide-y divide-[var(--line)] rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden">
                  {agentPurchases.slice(0, 6).map((d) => (
                    <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs overflow-hidden">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-[var(--text)] [overflow-wrap:anywhere]">
                          {formatTk(d.amount)} · <span className="text-[var(--muted)]">{d.method}</span>
                        </div>
                        <div className="font-num text-[var(--muted)] truncate">
                          {d.trxId} · {formatDate(d.createdAt, lang)}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold shrink-0 ${
                          d.status === 'done'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : d.status === 'rejected'
                            ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {statusLabel(d.status, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function AgentOffersView() {
  const { ops, offers, camps, me, tr, placeOrder, toast, navigate, setSuccessModal } = useTelecom();
  const isAgent = isAgentUser(me);

  const [selectedOp, setSelectedOp] = useState<string>('all');
  const [cat, setCat] = useState<'all' | 'agent' | 'internet' | 'minute' | 'bundle'>('all');
  const [search, setSearch] = useState('');
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [buying, setBuying] = useState(false);

  const activeOps = useMemo(() => ops.filter((o) => o.active !== false), [ops]);
  const opMap = useMemo(() => {
    const m = new Map<string, (typeof ops)[number]>();
    ops.forEach((o) => m.set(o.id, o));
    return m;
  }, [ops]);

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offers.filter((o) => {
      if (o.active === false) return false;
      if (selectedOp !== 'all' && o.operatorId !== selectedOp) return false;
      if (cat === 'agent' && o.audience !== 'agent') return false;
      if (cat !== 'all' && cat !== 'agent' && o.category !== cat) return false;
      if (q) {
        const opName = (opMap.get(o.operatorId)?.name || '').toLowerCase();
        const text = `${o.title} ${o.validityLabel || ''} ${o.tag || ''} ${opName}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [offers, selectedOp, cat, search, opMap]);

  const openOffer = (offer: Offer) => {
    if (offer.audience === 'agent' && !isAgent) {
      toast(
        isAgentPending(me)
          ? tr(
              'আপনার এজেন্ট আবেদন এখনো পেন্ডিং আছে — এডমিন একসেপ্ট করলে নিতে পারবেন',
              'Your Agent application is pending — available once approved'
            )
          : tr(
              'এই এক্সক্লুসিভ অফারটি নিতে আগে এজেন্ট আবেদন ফরম পূরণ করুন',
              'Submit the Agent Application form to unlock this exclusive offer'
            ),
        'err'
      );
      return;
    }
    setSelectedOffer(offer);
    setPhoneInput(me?.phone || '');
    setBuying(false);
  };

  const handleBuyOffer = async () => {
    if (!selectedOffer) return;
    const cleanPhone = normalizePhoneId(phoneInput);
    if (!isValidGlobalPhone(phoneInput)) {
      toast(tr('সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা)', 'Enter a valid mobile number (7-15 digits)'), 'err');
      return;
    }
    const op = opMap.get(selectedOffer.operatorId);
    const effectivePrice = getEffectiveOfferPrice(selectedOffer, isAgent);
    const comm = isAgent && selectedOffer.agentCommission ? Number(selectedOffer.agentCommission) : 0;

    setBuying(true);
    const orderId = await placeOrder({
      amount: effectivePrice,
      data: {
        type: 'offer',
        title: selectedOffer.title,
        operator: op?.name || '',
        number: cleanPhone,
        offerId: selectedOffer.id,
        agentCommission: comm > 0 ? comm : undefined,
        buyerRole: isAgent ? 'agent' : 'user',
      },
    });
    setBuying(false);
    if (orderId) {
      setSelectedOffer(null);
      setSuccessModal({
        title: tr('অফার অর্ডার সফল!', 'Offer Order Placed!'),
        text: tr(
          `${cleanPhone} নম্বরে অফারটি প্রসেসিং এ আছে।${
            comm > 0 ? ` সফল হলে ${formatTk(comm)} এজেন্ট কমিশন পাবেন!` : ''
          }`,
          `Offer for ${cleanPhone} is being processed.${
            comm > 0 ? ` You will earn ${formatTk(comm)} agent commission on completion!` : ''
          }`
        ),
      });
    }
  };

  const effectiveSelectedPrice = selectedOffer ? getEffectiveOfferPrice(selectedOffer, isAgent) : 0;
  const cashback = selectedOffer
    ? bestCampaign(camps, 'recharge', effectiveSelectedPrice, {
        operatorId: selectedOffer.operatorId,
      })
    : null;

  return (
    <div className="pb-12">
      <InnerTopBar
        title={tr('এজেন্ট অফার সমূহ', 'Agent Offers')}
        subtitle={
          isAgent
            ? tr(
                `সব অপারেটরের পাইকারি ড্রাইভ ও এজেন্ট স্পেশাল (${filteredOffers.length}টি)`,
                `Wholesale drives & Agent specials across operators (${filteredOffers.length})`
              )
            : tr('এজেন্টদের জন্য বিশেষ মূল্যছাড় ও ড্রাইভ প্যাক', 'Special wholesale discounts & drive packs for Agents')
        }
      />

      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-4 space-y-4">
        {!isAgent && (
          <BecomeAgentPrompt
            title={tr('এজেন্ট হয়ে পাইকারি রেট ও কমিশন পান', 'Become an Agent for Wholesale Rates & Commission')}
            subtitle={tr(
              'এজেন্ট অ্যাকাউন্ট চালু করলে নিচের প্রতিটি অফারে পাবেন বিশেষ পাইকারি ছাড়, এজেন্ট এক্সক্লুসিভ ড্রাইভ প্যাক ও বাড়তি কমিশন!',
              'Unlock exclusive wholesale discounts, special drive packs, and extra commission on every order!'
            )}
          />
        )}

        {isAgent && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
              <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                {tr(
                  'এজেন্ট রেট সক্রিয়! প্রতিটি অফারে পাচ্ছেন পাইকারি ছাড় ও কমিশন।',
                  'Agent pricing active! Enjoy wholesale rates & commission on every offer.'
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('#/agent-buy')}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{tr('টাকা কিনুন', 'Buy Stock')}</span>
            </button>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('অফার, GB বা মিনিট খুঁজুন (যেমন: 50GB, Robi)...', 'Search offer, GB, or minutes (e.g. 50GB)...')}
            className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] pl-10 pr-4 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        {/* Operator Chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedOp('all')}
            className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              selectedOp === 'all'
                ? 'border-[var(--p)] bg-[var(--p)] text-white'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
            }`}
          >
            {tr('সব অপারেটর', 'All Operators')}
          </button>
          {activeOps.map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => setSelectedOp(op.id)}
              className={`font-num min-h-[36px] rounded-xl border px-3.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                selectedOp === op.id
                  ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
              }`}
            >
              {op.name}
            </button>
          ))}
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: tr('সকল অফার', 'All Offers') },
            { id: 'agent', label: tr('এজেন্ট স্পেশাল', 'Agent Special') },
            { id: 'internet', label: tr('ইন্টারনেট', 'Internet') },
            { id: 'minute', label: tr('মিনিট', 'Minutes') },
            { id: 'bundle', label: tr('বান্ডেল', 'Bundle') },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id as typeof cat)}
              className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                cat === c.id
                  ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))]'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Offer Cards */}
        {filteredOffers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredOffers.map((o, idx) => {
              const op = opMap.get(o.operatorId);
              const effPrice = getEffectiveOfferPrice(o, isAgent);
              const basePrice = Number(o.price) || 0;
              const regPrice = Number(o.regularPrice) || basePrice;
              const savings = Math.max(0, regPrice - effPrice);
              const agentDiscount =
                isAgent && o.agentPrice && o.agentPrice < basePrice ? basePrice - o.agentPrice : 0;

              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => openOffer(o)}
                  className="flex flex-col justify-between rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 text-left hover:border-[var(--p)] shadow-xs transition-all active:scale-[0.99]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LogoBox
                          url={op?.logo}
                          name={op?.name || 'OP'}
                          color={op?.color || OP_COLORS[idx % OP_COLORS.length]}
                          sizeClass="h-9 w-9"
                          roundedClass="rounded-xl"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[var(--muted)] truncate">
                            {op?.name || tr('অপারেটর', 'Operator')}
                            {o.validityLabel ? ` · ${o.validityLabel}` : ''}
                          </div>
                          <div className="font-num font-bold text-sm text-[var(--text)] leading-snug">
                            {o.title}
                          </div>
                        </div>
                      </div>
                      {o.audience === 'agent' && (
                        <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                          {tr('এজেন্ট স্পেশাল', 'Agent Special')}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {o.tag && (
                        <span className="rounded-md bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] px-2 py-0.5 font-semibold text-[var(--p)]">
                          {o.tag}
                        </span>
                      )}
                      {o.agentCommission ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                          <TrendingUp className="h-3 w-3" />
                          <span>{tr('কমিশন', 'Comm.')} +{formatTk(o.agentCommission)}</span>
                        </span>
                      ) : null}
                      {agentDiscount > 0 && (
                        <span className="rounded-md bg-sky-500/12 px-2 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
                          {tr(`এজেন্ট ছাড় ${formatTk(agentDiscount)}`, `Agent Off ${formatTk(agentDiscount)}`)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-dashed border-[var(--line)] flex flex-wrap items-end justify-between gap-2 overflow-hidden">
                    <div className="min-w-0">
                      {regPrice > effPrice && (
                        <div className="font-num text-[11px] text-[var(--muted)] flex items-center gap-1 [overflow-wrap:anywhere]">
                          <Star className="h-3 w-3 text-amber-500 shrink-0" />
                          <span>{tr(`রেগুলার ${formatTk(regPrice)}`, `Regular ${formatTk(regPrice)}`)}</span>
                        </div>
                      )}
                      {savings > 0 && (
                        <div className="font-num text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 [overflow-wrap:anywhere]">
                          {tr(`মোট সাশ্রয় ${formatTk(savings)}`, `Total Save ${formatTk(savings)}`)}
                        </div>
                      )}
                    </div>
                    <div className="text-right min-w-0 max-w-full">
                      {isAgent && o.agentPrice && o.agentPrice < basePrice && (
                        <div className="font-num text-[11px] line-through text-[var(--muted)] [overflow-wrap:anywhere]">
                          {formatTk(basePrice)}
                        </div>
                      )}
                      {(() => {
                        const effStr = formatTk(effPrice);
                        return (
                          <div className={`font-num ${getAdaptiveAmtClass(effStr, 'compact')} font-extrabold text-[var(--p)] [overflow-wrap:anywhere]`}>
                            {effStr}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] py-14 px-6 text-center text-[var(--muted)]">
            <Gift className="mx-auto mb-3 h-11 w-11 opacity-50" />
            <p className="text-sm">{tr('কোনো অফার পাওয়া যায়নি', 'No offers found')}</p>
          </div>
        )}

        <GigShowcaseStrip
          defaultCategory="offer"
          showCategoryTabs={false}
          title={tr('ইউজার ও এজেন্ট অফার গিগ', 'User & Agent Offer Gigs')}
          subtitle={tr('নিজের স্পেশাল অফার গিগ যোগ করে সরাসরি আয় করুন', 'Publish your offer gig to earn directly')}
        />
      </div>

      {/* Purchase Modal */}
      <AnimatePresence>
        {selectedOffer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedOffer(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-num text-lg font-bold text-[var(--text)]">
                    {selectedOffer.title}
                  </h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {opMap.get(selectedOffer.operatorId)?.name}
                    {selectedOffer.validityLabel ? ` · ${selectedOffer.validityLabel}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOffer(null)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {selectedOffer.note && (
                <div className="mt-3 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-3 text-xs">
                  {selectedOffer.note}
                </div>
              )}

              {isAgent && selectedOffer.agentCommission ? (
                <div className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {tr(
                      `অর্ডার সফল হলে ${formatTk(selectedOffer.agentCommission)} এজেন্ট কমিশন পাবেন!`,
                      `Earn ${formatTk(selectedOffer.agentCommission)} agent commission on completion!`
                    )}
                  </span>
                </div>
              ) : null}

              {cashback && (
                <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 p-3 text-white text-sm font-semibold">
                  <Gift className="h-5 w-5 shrink-0" />
                  <span>
                    {cashback.camp.name}:{' '}
                    {tr(`কিনলেই ${formatTk(cashback.bonus)} ক্যাশব্যাক!`, `Get ${formatTk(cashback.bonus)} cashback!`)}
                  </span>
                </div>
              )}

              <div className="mt-4">
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr('কাস্টমার / প্রাপকের মোবাইল নম্বর', 'Customer / Recipient Mobile Number')}
                </label>
                <input
                  type="tel"
                  maxLength={18}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+1234567890 / 01XXXXXXXXX"
                  className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-sm space-y-1.5 overflow-hidden">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] shrink-0">
                    {isAgent && selectedOffer.agentPrice
                      ? tr('এজেন্ট পাইকারি মূল্য', 'Agent Wholesale Price')
                      : tr('অফার মূল্য', 'Offer Price')}
                  </span>
                  <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(effectiveSelectedPrice)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] shrink-0">{tr('আপনার ব্যালেন্স', 'Your Balance')}</span>
                  <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">
                    {formatTk((me?.balance || 0) + (me?.bonus || 0))}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 font-bold text-[var(--p)] text-base">
                  <span className="shrink-0">{tr('মোট পরিশোধ', 'Total Payable')}</span>
                  <span className="font-num min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(effectiveSelectedPrice)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={buying}
                onClick={handleBuyOffer}
                className="mt-4 w-full min-h-[48px] rounded-2xl font-bold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {buying ? tr('প্রসেসিং...', 'Processing...') : tr('এখনই অর্ডার করুন', 'Place Order Now')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
