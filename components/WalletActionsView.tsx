'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Gift,
  Globe,
  HandCoins,
  Loader2,
  Shield,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { ADMIN_EMAIL } from '@/lib/firebaseConfig';
import {
  bestCampaign,
  formatTk,
  getAdaptiveAmtClass,
  getSvcConfig,
  isActiveWindow,
  isAgentUser,
  isValidGlobalPhone,
  normalizePhoneId,
  resolveDepositMethods,
} from '@/lib/constants';
import type { RecipientLookup } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { LogoBox } from './BrandMedia';
import { GigShowcaseStrip } from './GigsMarketView';

function QuickAmountField({
  label,
  value,
  onChange,
  min,
  quickAmounts,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  min: number;
  quickAmounts: number[];
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
        {label}
      </label>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`৳ ${min}+`}
        className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--p)]"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {quickAmounts.map((amt) => (
          <button
            key={amt}
            type="button"
            onClick={() => onChange(String(amt))}
            className="font-num min-h-[34px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3.5 text-xs font-medium text-[var(--text)] hover:border-[var(--p)] hover:text-[var(--p)] transition-colors"
          >
            {amt}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RechargeView() {
  const { me, ops, camps, C, tr, prefillNumber, setPrefillNumber, toast, navigate, setSuccessModal } =
    useTelecom();
  const activeOps = useMemo(() => ops.filter((o) => o.active !== false), [ops]);
  const [selectedOpId, setSelectedOpId] = useState<string>('');
  const [number, setNumber] = useState(() => prefillNumber);
  const [simType, setSimType] = useState<'Prepaid' | 'Postpaid'>('Prepaid');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [apiState, setApiState] = useState<{
    loading: boolean;
    configured: boolean;
    hasKey: boolean;
    hasUrl: boolean;
    reason?: string;
    manualMode: boolean;
  }>({
    loading: true,
    configured: false,
    hasKey: false,
    hasUrl: false,
    manualMode: false,
  });

  const isAdmin =
    (auth.currentUser?.email || '').toLowerCase() === ADMIN_EMAIL || me?.role === 'admin';
  const totalBalance = (Number(me?.balance) || 0) + (Number(me?.bonus) || 0);

  useEffect(() => {
    return () => {
      setPrefillNumber('');
    };
  }, [setPrefillNumber]);

  useEffect(() => {
    let active = true;
    const loadConfig = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token || !active) {
          if (active) setApiState((prev) => ({ ...prev, loading: false }));
          return;
        }
        const res = await fetch('/api/recharge?action=config', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = (await res.json()) as {
          configured?: boolean;
          hasKey?: boolean;
          hasUrl?: boolean;
          reason?: string;
          manualMode?: boolean;
        };
        if (!active) return;
        setApiState({
          loading: false,
          configured: Boolean(data.configured),
          hasKey: Boolean(data.hasKey),
          hasUrl: Boolean(data.hasUrl),
          reason: data.reason,
          manualMode: Boolean(data.manualMode),
        });
      } catch {
        if (active) {
          setApiState((prev) => ({ ...prev, loading: false }));
        }
      }
    };
    void loadConfig();
    return () => {
      active = false;
    };
  }, []);

  const effectiveOpId = selectedOpId || activeOps[0]?.id || '';
  const selectedOp = activeOps.find((o) => o.id === effectiveOpId);
  const minRecharge = Number(C('minRecharge'));
  const numAmount = Number(amount) || 0;
  const cashback = useMemo(
    () =>
      numAmount > 0
        ? bestCampaign(camps, 'recharge', numAmount, { operatorId: effectiveOpId })
        : null,
    [camps, numAmount, effectiveOpId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNum = normalizePhoneId(number);
    if (!isValidGlobalPhone(number)) {
      toast(tr('সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা)', 'Enter a valid mobile number (7-15 digits)'), 'err');
      return;
    }
    if (!(numAmount >= minRecharge)) {
      toast(tr(`সর্বনিম্ন রিচার্জ ${formatTk(minRecharge)}`, `Minimum recharge is ${formatTk(minRecharge)}`), 'err');
      return;
    }
    if (totalBalance < numAmount) {
      toast(tr('পর্যাপ্ত ব্যালেন্স নেই। আগে অ্যাড মানি করুন।', 'Insufficient balance. Please add money first.'), 'err');
      return;
    }

    setBusy(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        toast(tr('আগে লগইন করুন', 'Please sign in first'), 'err');
        setBusy(false);
        return;
      }

      const res = await fetch('/api/recharge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          operatorId: selectedOp?.id || effectiveOpId,
          operatorName: selectedOp?.name || 'Mobile',
          operatorShort: selectedOp?.short || selectedOp?.name || 'Mobile',
          number: cleanNum,
          simType,
          amount: Math.floor(numAmount),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: string;
        trxId?: string;
        cashbackBonus?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        toast(data.error || tr('রিচার্জ ব্যর্থ হয়েছে', 'Recharge failed'), 'err');
        return;
      }

      setPrefillNumber('');
      navigate('#/');
      setSuccessModal({
        title:
          data.status === 'done'
            ? tr('রিচার্জ সফল!', 'Recharge Completed!')
            : tr('রিচার্জ রিকোয়েস্ট সফল!', 'Recharge Requested!'),
        text:
          data.status === 'done'
            ? tr(
                `${cleanNum} নম্বরে ${formatTk(numAmount)} রিচার্জ সম্পন্ন হয়েছে${
                  data.trxId ? ` (TrxID: ${data.trxId})` : ''
                }${data.cashbackBonus ? ` · ${formatTk(data.cashbackBonus)} ক্যাশব্যাক` : ''}।`,
                `Recharged ${formatTk(numAmount)} to ${cleanNum}${
                  data.trxId ? ` (TrxID: ${data.trxId})` : ''
                }${data.cashbackBonus ? ` · ${formatTk(data.cashbackBonus)} cashback` : ''}.`
              )
            : tr(
                `${cleanNum} নম্বরে ${formatTk(numAmount)} রিচার্জ প্রসেসিং এ আছে${
                  data.trxId ? ` (ID: ${data.trxId})` : ''
                }।`,
                `Recharge of ${formatTk(numAmount)} to ${cleanNum} is processing${
                  data.trxId ? ` (ID: ${data.trxId})` : ''
                }.`
              ),
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : tr('রিচার্জ পাঠাতে সমস্যা হয়েছে', 'Failed to send recharge'), 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('মোবাইল রিচার্জ', 'Mobile Recharge')} />

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        {/* Wallet Balance + Live API Status Card */}
        <div
          className="rounded-2xl p-4 text-white shadow-md flex flex-wrap items-center justify-between gap-3 overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))',
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-medium">
              <Wallet className="h-3.5 w-3.5 text-[var(--neon-green)] shrink-0" />
              <span>{tr('আপনার ওয়ালেট ব্যালেন্স', 'Your Wallet Balance')}</span>
            </div>
            {(() => {
              const totalStr = formatTk(totalBalance);
              return (
                <div className={`font-num ${getAdaptiveAmtClass(totalStr, 'card')} font-bold mt-0.5 [overflow-wrap:anywhere] leading-tight`}>
                  {totalStr}
                </div>
              );
            })()}
            <div className="font-num text-[11px] text-white/80 mt-0.5 [overflow-wrap:anywhere]">
              {tr('মেইন', 'Main')}: {formatTk(me?.balance || 0)} · {tr('বোনাস', 'Bonus')}:{' '}
              {formatTk(me?.bonus || 0)}
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1 text-[11px] font-bold">
              <Zap className="h-3.5 w-3.5 text-[var(--neon-green)]" />
              <span>
                {apiState.loading
                  ? tr('লোড হচ্ছে...', 'Loading...')
                  : apiState.configured
                  ? tr('অটো API রিচার্জ', 'Auto API Recharge')
                  : apiState.manualMode
                  ? tr('ম্যানুয়াল রিচার্জ', 'Manual Recharge')
                  : tr('API সেটআপ বাকি', 'API Setup Pending')}
              </span>
            </span>
          </div>
        </div>

        {!apiState.loading && !apiState.configured && !apiState.manualMode && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed text-[var(--text)]">
                <div className="font-bold text-sm">
                  {tr('রিচার্জ প্রোভাইডার API সংযোগ বাকি আছে', 'Recharge Provider API Not Connected')}
                </div>
                <p className="mt-0.5 text-[var(--muted)]">
                  {!apiState.hasKey
                    ? tr(
                        'সার্ভারের Settings -> Secrets-এ RECHARGE_API_KEY এবং এডমিন সেটিংসে প্রোভাইডারের API URL সেট করুন।',
                        'Set RECHARGE_API_KEY in Server Secrets and configure the provider API URL in Admin Settings.'
                      )
                    : apiState.reason === 'invalid_url'
                    ? tr('সঠিক https:// রিচার্জ API URL দিন।', 'Provide a valid https:// recharge API URL.')
                    : tr(
                        'অটো রিচার্জ চালু করতে এডমিন প্যানেল সেটিংস থেকে আপনার রিচার্জ প্রোভাইডার API URL দিন।',
                        'Add your recharge provider API URL in Admin Panel Settings to enable auto top-up.'
                      )}
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('#/admin')}
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl px-3.5 text-xs font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{tr('এডমিন সেটিংসে যান', 'Go to Admin Settings')}</span>
              </button>
            )}
          </div>
        )}

        {activeOps.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-2">
              {tr('অপারেটর', 'Operator')}
            </label>
            <div className="flex flex-wrap gap-2">
              {activeOps.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setSelectedOpId(op.id)}
                  className={`font-num min-h-[38px] rounded-xl border px-4 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    op.id === effectiveOpId
                      ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))]'
                      : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                  }`}
                >
                  {op.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('মোবাইল নম্বর (দেশ কোডসহ বা স্থানীয়)', 'Mobile Number (Local or International)')}
          </label>
          <input
            type="tel"
            maxLength={18}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="+1234567890 / 01XXXXXXXXX"
            className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('ধরন', 'SIM Type')}
          </label>
          <select
            value={simType}
            onChange={(e) => setSimType(e.target.value as 'Prepaid' | 'Postpaid')}
            className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          >
            <option value="Prepaid">{tr('প্রিপেইড', 'Prepaid')}</option>
            <option value="Postpaid">{tr('পোস্টপেইড', 'Postpaid')}</option>
          </select>
        </div>

        <QuickAmountField
          label={tr('রিচার্জের পরিমাণ', 'Recharge Amount')}
          value={amount}
          onChange={setAmount}
          min={minRecharge}
          quickAmounts={[20, 50, 100, 200, 500]}
        />

        {cashback && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 p-3.5 text-white text-sm font-semibold shadow-sm">
            <Gift className="h-5 w-5 shrink-0" />
            <span>
              {cashback.camp.name}: {formatTk(cashback.bonus)} {tr('ক্যাশব্যাক পাবেন', 'cashback reward')}
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy || (!apiState.loading && !apiState.configured && !apiState.manualMode)}
          className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
        >
          {busy ? tr('রিচার্জ পাঠানো হচ্ছে...', 'Sending Recharge...') : tr('রিচার্জ করুন', 'Recharge Now')}
        </button>
      </form>

      <div className="max-w-lg mx-auto px-4 md:px-6 mt-2">
        <GigShowcaseStrip
          defaultCategory="recharge"
          showCategoryTabs={false}
          title={tr('ইউজার মোবাইল রিচার্জ গিগ', 'User Mobile Recharge Gigs')}
          subtitle={tr('অন্যদের থেকে রিচার্জ কিনুন বা নিজের গিগ যোগ করে আয় করুন', 'Order from sellers or add your recharge gig to earn')}
        />
      </div>
    </div>
  );
}

export function SendMoneyView({ kind }: { kind: 'send' | 'cash' }) {
  const {
    uid,
    C,
    tr,
    prefillNumber,
    setPrefillNumber,
    lookupUserByPhone,
    transferToUser,
    toast,
    navigate,
    setSuccessModal,
  } = useTelecom();
  const isCash = kind === 'cash';
  const minAmount = Number(C(isCash ? 'minCash' : 'minSend'));

  const [number, setNumber] = useState(() => (isCash ? '' : prefillNumber));
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [lookupState, setLookupState] = useState<{
    phone: string;
    found: RecipientLookup | null;
  } | null>(null);

  useEffect(() => {
    return () => {
      setPrefillNumber('');
    };
  }, [setPrefillNumber]);

  const normalizedNum = normalizePhoneId(number);
  const isValidPhone = isValidGlobalPhone(number);

  const isChecking = isValidPhone && lookupState?.phone !== normalizedNum;
  const lookupDone = isValidPhone && lookupState?.phone === normalizedNum;
  const recipient = lookupDone ? lookupState.found : null;

  useEffect(() => {
    if (!isValidPhone) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      lookupUserByPhone(normalizedNum).then((found) => {
        if (!cancelled) {
          setLookupState({ phone: normalizedNum, found });
        }
      });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isValidPhone, normalizedNum, lookupUserByPhone]);

  const numAmount = Number(amount) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValidPhone) {
      toast(tr('সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা)', 'Enter a valid phone number (7-15 digits)'), 'err');
      return;
    }
    if (isChecking) {
      toast(tr('প্রাপকের তথ্য যাচাই হচ্ছে, একটু অপেক্ষা করুন', 'Verifying recipient, please wait'), 'err');
      return;
    }
    if (!recipient) {
      toast(tr('এই নম্বরে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি', 'No registered account found for this number'), 'err');
      return;
    }
    if (recipient.id === uid) {
      toast(tr('নিজের নম্বরে লেনদেন করা যাবে না', 'You cannot transfer to your own account'), 'err');
      return;
    }
    if (recipient.blocked) {
      toast(tr('প্রাপকের অ্যাকাউন্টটি ব্লক করা আছে', 'Recipient account is blocked'), 'err');
      return;
    }
    if (!(numAmount >= minAmount)) {
      toast(tr(`সর্বনিম্ন ${formatTk(minAmount)}`, `Minimum ${formatTk(minAmount)}`), 'err');
      return;
    }

    setBusy(true);
    const res = await transferToUser({
      recipientPhone: normalizedNum,
      amount: numAmount,
      note,
      txType: isCash ? 'cashout' : 'sendmoney',
    });
    setBusy(false);

    if (res) {
      setPrefillNumber('');
      navigate('#/');
      setSuccessModal({
        title: isCash ? tr('ক্যাশ আউট সফল!', 'Cash Out Successful!') : tr('সেন্ড মানি সফল!', 'Send Money Successful!'),
        text: tr(
          `${res.recipientName}-এর ওয়ালেটে ${formatTk(numAmount)} তাৎক্ষণিক পৌঁছে গেছে।`,
          `${formatTk(numAmount)} arrived instantly in ${res.recipientName}'s wallet.`
        ),
      });
    }
  };

  return (
    <div className="pb-10">
      <InnerTopBar title={isCash ? tr('ক্যাশ আউট', 'Cash Out') : tr('সেন্ড মানি', 'Send Money')} />

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        <div className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-3.5 text-xs sm:text-sm">
          {isCash
            ? tr(
                'নিবন্ধিত ইউজার বা এজেন্টের মোবাইল নম্বর দিলে অটো নাম দেখাবে এবং তাৎক্ষণিক ক্যাশ আউট সম্পন্ন হবে।',
                'Enter a registered agent or user phone number to verify their name and complete instant cash out.'
              )
            : tr(
                'নিবন্ধিত ইউজারের মোবাইল নম্বর তুললেই অটো নাম দেখাবে এবং এডমিন অনুমোদন ছাড়াই সাথে সাথে টাকা পৌঁছে যাবে।',
                'Enter a registered user phone number to auto-verify their name and send funds instantly.'
              )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {isCash
              ? tr('এজেন্ট / প্রাপকের মোবাইল নম্বর', 'Agent / Recipient Phone Number')
              : tr('প্রাপকের মোবাইল নম্বর', 'Recipient Phone Number')}
          </label>
          <input
            type="tel"
            maxLength={18}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="+1234567890 / 01XXXXXXXXX"
            className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          />

          {isValidPhone && (
            <div className="mt-2.5">
              {isChecking && (
                <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--p)] shrink-0" />
                  <span>{tr('প্রাপকের অ্যাকাউন্ট অটো যাচাই হচ্ছে...', 'Verifying recipient account...')}</span>
                </div>
              )}

              {lookupDone && recipient && recipient.id === uid && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{tr('এটি আপনার নিজের নম্বর — অন্য ইউজারের নম্বর দিন', 'This is your own number — enter another account')}</span>
                </div>
              )}

              {lookupDone && recipient && recipient.id !== uid && recipient.blocked && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {tr(
                      `প্রাপকের অ্যাকাউন্টটি (${recipient.name}) ব্লক করা আছে`,
                      `Recipient account (${recipient.name}) is blocked`
                    )}
                  </span>
                </div>
              )}

              {lookupDone && recipient && recipient.id !== uid && !recipient.blocked && (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                      <UserCheck className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{tr('নিবন্ধিত অ্যাকাউন্ট · অটো ভেরিফায়েড', 'Registered Account · Auto Verified')}</span>
                      </div>
                      <div className="text-sm font-extrabold truncate">
                        {tr('প্রাপকের নাম:', 'Recipient:')} {recipient.name}
                      </div>
                      <div className="font-num text-[11px] opacity-80">{recipient.phone}</div>
                    </div>
                  </div>
                </div>
              )}

              {lookupDone && !recipient && (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{tr('এই নম্বরে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি', 'No registered account found for this number')}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <QuickAmountField
          label={tr('পরিমাণ', 'Amount')}
          value={amount}
          onChange={setAmount}
          min={minAmount}
          quickAmounts={[100, 500, 1000, 2000]}
        />

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
          </label>
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tr('উদাহরণ: বাজার খরচ / ধন্যবাদ', 'e.g. Payment / Thank you')}
            className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 text-sm space-y-1.5 overflow-hidden">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--muted)] shrink-0">{tr('পরিমাণ', 'Amount')}</span>
            <span className="font-num font-bold min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(numAmount)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--muted)] shrink-0">{tr('ফি', 'Fee')}</span>
            <span className="font-num font-bold min-w-0 text-right [overflow-wrap:anywhere]">{tr('৳0 (অটো ফ্রি)', '৳0 (Instant Free)')}</span>
          </div>
          <div className="flex justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 text-base font-bold text-[var(--p)]">
            <span className="shrink-0">{tr('মোট কাটা হবে', 'Total Deducted')}</span>
            <span className="font-num min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(numAmount)}</span>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || isChecking}
          className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
        >
          {busy
            ? tr('অপেক্ষা করুন...', 'Processing...')
            : isCash
            ? tr('সাথে সাথে ক্যাশ আউট করুন', 'Instant Cash Out')
            : tr('সাথে সাথে সেন্ড মানি করুন', 'Send Money Instantly')}
        </button>
      </form>
    </div>
  );
}

export function DepositView() {
  const { me, cfg, camps, C, tr, submitDeposit, copyText, toast, navigate, setSuccessModal } =
    useTelecom();
  const isAgent = isAgentUser(me);

  const depositMethods = useMemo(() => resolveDepositMethods(cfg), [cfg]);

  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [fromNum, setFromNum] = useState('');
  const [trxId, setTrxId] = useState('');
  const [busy, setBusy] = useState(false);

  const activeMethod = useMemo(() => {
    if (depositMethods.length === 0) return null;
    return (
      depositMethods.find((m) => m.id === selectedMethodId) ||
      depositMethods.find((m) => Boolean(m.number)) ||
      depositMethods[0]
    );
  }, [depositMethods, selectedMethodId]);

  const liveDepositCamps = useMemo(
    () => camps.filter((c) => c.type === 'deposit' && isActiveWindow(c)),
    [camps]
  );

  const targetNum = activeMethod?.number || '';
  const minDeposit = Number(C('minDeposit'));
  const numAmount = Number(amount) || 0;

  const depositBonus = useMemo(() => {
    if (!(numAmount > 0)) return null;
    return (
      bestCampaign(camps, 'deposit', numAmount, { method: activeMethod?.id }) ||
      bestCampaign(camps, 'deposit', numAmount, { method: activeMethod?.name })
    );
  }, [camps, numAmount, activeMethod]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod) {
      toast(tr('এই মুহূর্তে কোনো পেমেন্ট সিস্টেম চালু নেই', 'No payment system is currently active'), 'err');
      return;
    }
    if (!(numAmount >= minDeposit)) {
      toast(tr(`সর্বনিম্ন অ্যাড মানি ${formatTk(minDeposit)}`, `Minimum add money is ${formatTk(minDeposit)}`), 'err');
      return;
    }
    const cleanFrom = fromNum.trim();
    if (cleanFrom.length < 3) {
      toast(
        tr('যে নম্বর, ইমেইল বা অ্যাকাউন্ট থেকে পাঠিয়েছেন সেটি দিন', 'Enter the sender phone, email, or account ID'),
        'err'
      );
      return;
    }
    const cleanTrx = trxId.trim().toUpperCase();
    if (cleanTrx.length < 4) {
      toast(tr('সঠিক ট্রানজ্যাকশন আইডি (TrxID) দিন', 'Enter a valid Transaction ID (TrxID)'), 'err');
      return;
    }

    setBusy(true);
    const ok = await submitDeposit({
      amount: numAmount,
      method: activeMethod.name,
      from: cleanFrom,
      trxId: cleanTrx,
    });
    setBusy(false);

    if (ok) {
      navigate('#/');
      setSuccessModal({
        title: tr('অ্যাড মানি রিকোয়েস্ট জমা', 'Add Money Request Submitted'),
        text: tr('যাচাই শেষে ব্যালেন্সে টাকা যোগ হবে।', 'Balance will be credited after admin verification.'),
      });
    }
  };

  const gridColsClass =
    depositMethods.length <= 2
      ? 'grid-cols-2'
      : depositMethods.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('অ্যাড মানি', 'Add Money')} />

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        {isAgent && (
          <button
            type="button"
            onClick={() => navigate('#/agent-buy')}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-left transition-colors hover:border-amber-500"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300">
                <HandCoins className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                  {tr(
                    `এজেন্ট হিসেবে এডমিন থেকে টাকা কিনুন (+${C('agentDepositBonusPercent') || 2}% বোনাস)`,
                    `Buy Agent Balance from Admin (+${C('agentDepositBonusPercent') || 2}% Bonus)`
                  )}
                </div>
                <div className="text-[11px] text-[var(--muted)] truncate">
                  {tr('এজেন্ট স্টক ক্রয় পেজে যেতে এখানে ট্যাপ করুন', 'Tap here to open Agent Stock Purchase')}
                </div>
              </div>
            </div>
          </button>
        )}

        {liveDepositCamps.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 p-3.5 text-white text-sm font-semibold shadow-sm"
          >
            <Gift className="h-5 w-5 shrink-0" />
            <span>
              {c.name} — {c.valueType === 'fixed' ? formatTk(c.value) : `${c.value}%`}{' '}
              {tr('বোনাস', 'Bonus')}
              {c.minAmount ? ` (${tr('সর্বনিম্ন', 'Min')} ${formatTk(c.minAmount)})` : ''}
            </span>
          </div>
        ))}

        {depositMethods.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-5 text-center text-xs text-[var(--muted)]">
            {tr(
              'এডমিন এখনো কোনো অ্যাড মানি পেমেন্ট সিস্টেম চালু করেননি। অনুগ্রহ করে পরে চেষ্টা করুন।',
              'No Add Money payment system has been enabled by Admin yet. Please try again later.'
            )}
          </div>
        ) : (
          <>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-2">
                {tr(
                  `পেমেন্ট সিস্টেম নির্বাচন করুন (${depositMethods.length}টি)`,
                  `Select Payment System (${depositMethods.length})`
                )}
              </label>
              <div className={`grid ${gridColsClass} gap-2`}>
                {depositMethods.map((pm) => {
                  const isActive = activeMethod?.id === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedMethodId(pm.id)}
                      className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 px-2 text-xs font-bold transition-all ${
                        isActive
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] shadow-sm -translate-y-0.5'
                          : 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--p)]/40'
                      }`}
                    >
                      <LogoBox
                        url={pm.logoUrl}
                        name={pm.name}
                        color={pm.color || '#7c3aed'}
                        sizeClass="h-9 w-9"
                        textClass="text-sm"
                        roundedClass="rounded-xl"
                      />
                      <span className="truncate max-w-full">{pm.name}</span>
                      {pm.accountType && (
                        <span className="text-[10px] font-medium text-[var(--muted)] truncate max-w-full">
                          {pm.accountType}
                        </span>
                      )}
                      {(pm.countryTag || pm.currencyCode) && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--bg)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--p)] truncate max-w-full">
                          <Globe className="h-2.5 w-2.5 shrink-0" />
                          <span>{[pm.countryTag, pm.currencyCode].filter(Boolean).join(' · ')}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeMethod && (
              <div className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-3.5 text-sm space-y-2">
                <div className="flex items-center gap-2.5">
                  <LogoBox
                    url={activeMethod.logoUrl}
                    name={activeMethod.name}
                    color={activeMethod.color || '#7c3aed'}
                    sizeClass="h-9 w-9"
                    textClass="text-sm"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text)] flex flex-wrap items-center gap-1.5">
                      <span>
                        {activeMethod.name}
                        {activeMethod.accountType ? ` (${activeMethod.accountType})` : ''}
                      </span>
                      {(activeMethod.countryTag || activeMethod.currencyCode) && (
                        <span className="rounded-md bg-[var(--card)] border border-[var(--line)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--p)]">
                          {[activeMethod.countryTag, activeMethod.currencyCode].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {activeMethod.instruction ||
                        tr(
                          'নিচের নম্বর / অ্যাকাউন্টে টাকা পাঠিয়ে ট্রানজ্যাকশন আইডি দিন।',
                          'Send funds to the account below and enter your Transaction ID.'
                        )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-num text-base sm:text-lg font-bold text-[var(--p)] break-all">
                    {targetNum || tr('এডমিন এখনো নম্বর সেট করেননি', 'Admin has not set an account yet')}
                  </span>
                  {targetNum && (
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
              </div>
            )}
          </>
        )}

        <QuickAmountField
          label={tr('টাকার পরিমাণ', 'Amount')}
          value={amount}
          onChange={setAmount}
          min={minDeposit}
          quickAmounts={[100, 500, 1000, 2000]}
        />

        {depositBonus && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 p-3.5 text-white text-sm font-semibold shadow-sm">
            <Gift className="h-5 w-5 shrink-0" />
            <span>
              {tr(
                `এখন অ্যাড করলে ${formatTk(depositBonus.bonus)} বোনাস পাবেন! (${depositBonus.camp.name})`,
                `Get ${formatTk(depositBonus.bonus)} bonus now! (${depositBonus.camp.name})`
              )}
            </span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('যে নম্বর / ইমেইল / অ্যাকাউন্ট থেকে পাঠিয়েছেন', 'Sender Phone / Email / Account ID')}
          </label>
          <input
            type="text"
            maxLength={60}
            value={fromNum}
            onChange={(e) => setFromNum(e.target.value)}
            placeholder={tr('নম্বর / PayPal ইমেইল / পেমেন্ট আইডি', 'Phone / PayPal email / Account ID')}
            className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('ট্রানজ্যাকশন আইডি / রেফারেন্স (TrxID)', 'Transaction ID / Reference (TrxID)')}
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

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
        >
          {busy ? tr('অপেক্ষা করুন...', 'Submitting...') : tr('সাবমিট করুন', 'Submit Deposit')}
        </button>
      </form>
    </div>
  );
}

export function ServiceView({ serviceKey }: { serviceKey: 'bill' | 'game' | 'gift' }) {
  const { lang, tr, placeOrder, toast, navigate, setSuccessModal } = useTelecom();
  const sv = getSvcConfig(serviceKey, lang);

  const [subType, setSubType] = useState<string>(sv.types[0]);
  const [account, setAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const effectiveSubType = (sv.types as readonly string[]).includes(subType)
    ? subType
    : sv.types[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAcc = account.trim();
    const numAmount = Number(amount);
    if (!cleanAcc) {
      toast(tr('অ্যাকাউন্ট/আইডি দিন', 'Enter account or ID'), 'err');
      return;
    }
    if (!(numAmount >= 10)) {
      toast(tr('সঠিক পরিমাণ দিন (সর্বনিম্ন ৳১০)', 'Enter a valid amount (min ৳10)'), 'err');
      return;
    }

    setBusy(true);
    const id = await placeOrder({
      amount: numAmount,
      data: {
        type: 'service',
        sub: sv.sub,
        title: `${sv.t} - ${effectiveSubType}`,
        number: cleanAcc,
        note: note.trim().slice(0, 200),
      },
    });
    setBusy(false);

    if (id) {
      navigate('#/');
      setSuccessModal({
        title: tr('রিকোয়েস্ট সফল', 'Request Submitted'),
        text: tr('আপনার রিকোয়েস্ট প্রসেসিং এ আছে।', 'Your request is being processed.'),
      });
    }
  };

  return (
    <div className="pb-10">
      <InnerTopBar title={sv.t} />

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto p-4 md:p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('ধরন', 'Category / Type')}
          </label>
          <select
            value={effectiveSubType}
            onChange={(e) => setSubType(e.target.value)}
            className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          >
            {sv.types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {sv.acc}
          </label>
          <input
            type="text"
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        <QuickAmountField
          label={tr('টাকার পরিমাণ', 'Amount')}
          value={amount}
          onChange={setAmount}
          min={10}
          quickAmounts={[100, 200, 500, 1000]}
        />

        <div>
          <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
            {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
          </label>
          <textarea
            rows={2}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
        >
          {busy ? tr('অপেক্ষা করুন...', 'Submitting...') : tr('রিকোয়েস্ট পাঠান', 'Submit Request')}
        </button>
      </form>

      {(serviceKey === 'game' || serviceKey === 'gift') && (
        <div className="max-w-lg mx-auto px-4 md:px-6 mt-2">
          <GigShowcaseStrip
            defaultCategory={serviceKey}
            showCategoryTabs={false}
            title={
              serviceKey === 'game'
                ? tr('ইউজার গেম টপ-আপ গিগসমূহ', 'User Game Top-Up Gigs')
                : tr('ইউজার গিফট কার্ড গিগসমূহ', 'User Gift Card Gigs')
            }
            subtitle={
              serviceKey === 'game'
                ? tr('প্লেয়ারদের দেওয়া গেম টপ-আপ গিগ বা নিজের গিগ যোগ করে আয় করুন', 'Buy from sellers or publish your Game Top-Up gig')
                : tr('ইউজারদের দেওয়া গিফট কার্ড গিগ বা নিজের গিগ যোগ করে আয় করুন', 'Buy from sellers or publish your Gift Card gig')
            }
          />
        </div>
      )}
    </div>
  );
}
