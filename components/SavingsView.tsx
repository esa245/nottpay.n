'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Clock,
  PiggyBank,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { calcSavingsAccrued, formatDate, formatTk, getAdaptiveAmtClass } from '@/lib/constants';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';

export function SavingsView() {
  const {
    me,
    C,
    ledger,
    lang,
    tr,
    navigate,
    toast,
    depositToSavings,
    claimSavingsProfit,
    withdrawFromSavings,
  } = useTelecom();

  const [tab, setTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [depositAmt, setDepositAmt] = useState('');
  const [withdrawAmt, setWithdrawAmt] = useState('');
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const monthlyRate = Math.max(0, Number(C('savingsMonthlyRate')) || 15);
  const minSavings = Math.max(10, Number(C('savingsMinAmount')) || 100);
  const mainWallet = Number(me?.balance) || 0;

  const stats = useMemo(
    () => calcSavingsAccrued(me, monthlyRate, nowMs),
    [me, monthlyRate, nowMs]
  );

  const previewPrincipal =
    tab === 'deposit' && (Number(depositAmt) || 0) > 0
      ? Number(depositAmt) || 0
      : stats.principal > 0
      ? stats.principal
      : 1000;

  const monthlyGainPreview = Number(((previewPrincipal * monthlyRate) / 100).toFixed(2));

  const savingsHistory = useMemo(
    () =>
      ledger.filter(
        (l) =>
          l.type === 'savings_deposit' ||
          l.type === 'savings_profit' ||
          l.type === 'savings_withdraw'
      ),
    [ledger]
  );

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.floor(Number(depositAmt) || 0);
    if (amt < minSavings) {
      toast(tr(`সর্বনিম্ন জমা ${formatTk(minSavings)}`, `Minimum savings deposit is ${formatTk(minSavings)}`), 'err');
      return;
    }
    if (amt > mainWallet) {
      toast(
        tr('মেইন ওয়ালেটে পর্যাপ্ত টাকা নেই। আগে অ্যাড মানি করুন।', 'Insufficient Main Wallet balance. Please Add Money first.'),
        'err'
      );
      return;
    }
    setBusy(true);
    const ok = await depositToSavings(amt);
    setBusy(false);
    if (ok) {
      setDepositAmt('');
    }
  };

  const handleClaimProfit = async () => {
    setBusy(true);
    await claimSavingsProfit();
    setBusy(false);
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(withdrawAmt) || 0;
    if (!(amt > 0) || amt > stats.principal) {
      toast(tr('সঠিক উত্তোলনের পরিমাণ দিন', 'Enter a valid withdrawal amount'), 'err');
      return;
    }
    setBusy(true);
    const ok = await withdrawFromSavings(amt, false);
    setBusy(false);
    if (ok) {
      setWithdrawAmt('');
    }
  };

  const handleWithdrawAll = async () => {
    if (stats.principal <= 0) return;
    setBusy(true);
    const ok = await withdrawFromSavings(stats.principal, true);
    setBusy(false);
    if (ok) {
      setWithdrawAmt('');
    }
  };

  return (
    <div className="pb-12">
      <InnerTopBar
        title={tr(`সেভিংস সেক্টর (${monthlyRate}% মাসিক)`, `Savings Vault (${monthlyRate}% Monthly)`)}
      />

      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-4 space-y-4">
        {/* Hero Savings Vault Card */}
        <div
          className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg"
          style={{
            background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))',
          }}
        >
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full opacity-35 blur-2xl"
            style={{ background: 'var(--neon-green)' }}
          />
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center gap-2 text-xs text-white/85 font-medium">
                  <PiggyBank className="h-4 w-4 text-[var(--neon-green)] shrink-0" />
                  <span>{tr('সেভিংসে আপনার মোট জমানো টাকা', 'Total Savings Principal')}</span>
                </div>
                {(() => {
                  const principalStr = formatTk(stats.principal);
                  return (
                    <div className={`font-num ${getAdaptiveAmtClass(principalStr, 'hero')} font-extrabold tracking-tight mt-1 [overflow-wrap:anywhere] leading-tight`}>
                      {principalStr}
                    </div>
                  );
                })()}
              </div>

              <span className="bonus-card inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold shadow-sm shrink-0">
                <TrendingUp className="h-3.5 w-3.5 text-[#008E3E]" />
                <span>{tr(`মাসিক +${monthlyRate}% হারে বৃদ্ধি`, `+${monthlyRate}% / mo Growth`)}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(() => {
                const liveStr = `+৳${stats.rawProfit.toFixed(4)}`;
                const monthlyStr = `+${formatTk(stats.monthlyGain)}`;
                return (
                  <>
                    <div className="min-w-0 overflow-hidden rounded-2xl bg-white/12 p-3">
                      <div className="text-[11px] text-white/75">{tr('চলমান অর্জিত লাভ', 'Live Accrued Profit')}</div>
                      <div className={`font-num ${getAdaptiveAmtClass(liveStr, 'compact')} font-bold text-[var(--neon-green)] mt-0.5 [overflow-wrap:anywhere] leading-tight`}>
                        {liveStr}
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-2xl bg-white/12 p-3">
                      <div className="text-[11px] text-white/75">
                        {tr(`সম্ভাব্য মাসিক লাভ (${monthlyRate}%)`, `Est. Monthly (${monthlyRate}%)`)}
                      </div>
                      <div className={`font-num ${getAdaptiveAmtClass(monthlyStr, 'compact')} font-bold mt-0.5 [overflow-wrap:anywhere] leading-tight`}>
                        {monthlyStr}
                      </div>
                    </div>
                  </>
                );
              })()}
              <div className="col-span-2 sm:col-span-1 min-w-0 overflow-hidden rounded-2xl bg-white/12 p-3">
                <div className="text-[11px] text-white/75">{tr('দৈনিক আয় / মোট ক্লেইম', 'Daily / Total Claimed')}</div>
                <div className="font-num text-xs font-bold mt-1 [overflow-wrap:anywhere] leading-tight">
                  +{formatTk(stats.dailyGain)}/{tr('দিন', 'day')} · {tr('মোট', 'Total')} {formatTk(me?.savingsTotalEarned || 0)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="font-num text-xs text-white/85 min-w-0 [overflow-wrap:anywhere]">
                {tr('মেইন ওয়ালেট ব্যালেন্স:', 'Main Wallet Balance:')} <strong>{formatTk(mainWallet)}</strong>
              </div>
              <div className="flex items-center gap-2">
                {stats.liveProfit >= 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClaimProfit()}
                    className="bonus-card inline-flex items-center gap-1.5 min-h-[38px] rounded-xl px-3.5 text-xs font-extrabold shadow-md transition-transform active:scale-95"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#008E3E]" />
                    <span>
                      {tr(
                        `লাভ তুলুন (${formatTk(Math.floor(stats.rawProfit * 100) / 100)})`,
                        `Claim Profit (${formatTk(Math.floor(stats.rawProfit * 100) / 100)})`
                      )}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('#/deposit')}
                  className="inline-flex items-center gap-1 min-h-[38px] rounded-xl bg-white/18 px-3 text-xs font-bold text-white hover:bg-white/25"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>{tr('অ্যাড মানি', 'Add Money')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--card)] border border-[var(--line)] p-1.5">
          <button
            type="button"
            onClick={() => setTab('deposit')}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'deposit' ? 'text-white shadow-sm' : 'text-[var(--muted)]'
            }`}
            style={
              tab === 'deposit'
                ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                : undefined
            }
          >
            <ArrowDownLeft className="h-4 w-4" />
            <span>{tr('টাকা জমা রাখুন', 'Deposit to Savings')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('withdraw')}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'withdraw' ? 'text-white shadow-sm' : 'text-[var(--muted)]'
            }`}
            style={
              tab === 'withdraw'
                ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                : undefined
            }
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>{tr('টাকা উত্তোলন করুন', 'Withdraw Savings')}</span>
          </button>
        </div>

        {tab === 'deposit' ? (
          <form onSubmit={handleDeposit} className="glass-card p-4 sm:p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                {tr(`সেভিংসে রাখার পরিমাণ (সর্বনিম্ন ${formatTk(minSavings)})`, `Deposit Amount (Min ${formatTk(minSavings)})`)}
              </label>
              <input
                type="number"
                required
                min={minSavings}
                value={depositAmt}
                onChange={(e) => setDepositAmt(e.target.value)}
                placeholder={`৳ ${minSavings}+`}
                className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--purple)]"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[100, 500, 1000, 5000, 10000].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setDepositAmt(String(q))}
                    className="font-num min-h-[34px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 text-xs font-bold hover:border-[var(--purple)]"
                  >
                    ৳{q}
                  </button>
                ))}
              </div>
            </div>

            {/* 15% Monthly Projection */}
            <div className="bonus-card rounded-2xl p-3.5 sm:p-4 space-y-2.5 overflow-hidden">
              <div className="flex items-start gap-2 text-xs font-extrabold text-[#17152A]">
                <Calculator className="h-4 w-4 text-[#008E3E] shrink-0 mt-0.5" />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {tr(
                    `${formatTk(previewPrincipal)} রাখলে মাসিক ${monthlyRate}% হারে আনুমানিক লাভ:`,
                    `Projected returns on ${formatTk(previewPrincipal)} at ${monthlyRate}% / month:`
                  )}
                </span>
              </div>
              {(() => {
                const m1 = `+${formatTk(monthlyGainPreview)}`;
                const m6 = `+${formatTk(Number((monthlyGainPreview * 6).toFixed(2)))}`;
                const y1 = `+${formatTk(Number((monthlyGainPreview * 12).toFixed(2)))}`;
                return (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="min-w-0 overflow-hidden rounded-xl bg-white/75 p-2 sm:p-2.5 flex flex-col items-center justify-center">
                      <div className="text-[11px] font-semibold text-[#17152A]/75">{tr('১ মাসে', '1 Month')}</div>
                      <div className={`w-full font-num ${getAdaptiveAmtClass(m1, 'compact')} font-extrabold text-[#008E3E] [overflow-wrap:anywhere] leading-tight mt-0.5`}>
                        {m1}
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-xl bg-white/75 p-2 sm:p-2.5 flex flex-col items-center justify-center">
                      <div className="text-[11px] font-semibold text-[#17152A]/75">{tr('৬ মাসে', '6 Months')}</div>
                      <div className={`w-full font-num ${getAdaptiveAmtClass(m6, 'compact')} font-extrabold text-[#008E3E] [overflow-wrap:anywhere] leading-tight mt-0.5`}>
                        {m6}
                      </div>
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-xl bg-white/75 p-2 sm:p-2.5 flex flex-col items-center justify-center">
                      <div className="text-[11px] font-semibold text-[#17152A]/75">{tr('১ বছরে', '1 Year')}</div>
                      <div className={`w-full font-num ${getAdaptiveAmtClass(y1, 'compact')} font-extrabold text-[#008E3E] [overflow-wrap:anywhere] leading-tight mt-0.5`}>
                        {y1}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
            >
              {busy ? tr('প্রসেস হচ্ছে...', 'Processing...') : tr('সেভিংসে টাকা রাখুন', 'Deposit to Savings')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleWithdraw} className="glass-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 text-xs overflow-hidden">
              <span className="text-[var(--muted)] min-w-0">{tr('উত্তোলনযোগ্য মূল টাকা + চলমান লাভ', 'Withdrawable Principal + Profit')}</span>
              <span className="font-num font-bold text-sm text-[var(--text)] [overflow-wrap:anywhere] text-right">
                {formatTk(stats.principal)} + {formatTk(stats.liveProfit)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                {tr('কত মূল টাকা মেইন ওয়ালেটে তুলবেন?', 'Principal amount to withdraw to Main Wallet')}
              </label>
              <input
                type="number"
                required
                min={1}
                max={Math.max(1, stats.principal)}
                value={withdrawAmt}
                onChange={(e) => setWithdrawAmt(e.target.value)}
                placeholder={tr('পরিমাণ লিখুন', 'Enter amount')}
                className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--purple)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="submit"
                disabled={busy || stats.principal <= 0}
                className="min-h-[46px] rounded-2xl font-bold text-sm text-white shadow-md disabled:opacity-55"
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
              >
                {busy ? tr('অপেক্ষা করুন...', 'Please wait...') : tr('মূল টাকা তুলুন', 'Withdraw Principal')}
              </button>
              <button
                type="button"
                disabled={busy || stats.principal <= 0}
                onClick={() => void handleWithdrawAll()}
                className="bonus-card min-h-[46px] rounded-2xl font-extrabold text-sm shadow-md disabled:opacity-55"
              >
                {tr('মূল + লাভ সব তুলুন', 'Withdraw Principal + Profit')}
              </button>
            </div>
          </form>
        )}

        {/* Recent Savings History */}
        <div className="glass-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--line)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
              <Clock className="h-4 w-4 text-[var(--purple)]" />
              <span>{tr('সেভিংস লেনদেন ইতিহাস', 'Savings History')}</span>
            </div>
            <span className="font-num text-xs text-[var(--muted)]">
              {tr(`${savingsHistory.length}টি`, `${savingsHistory.length} items`)}
            </span>
          </div>

          {savingsHistory.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-[var(--muted)]">
              {tr(
                `এখনো কোনো সেভিংস লেনদেন হয়নি। ওপরে টাকা রেখে মাসিক ${monthlyRate}% লাভ শুরু করুন!`,
                `No savings transactions yet. Deposit above to start earning ${monthlyRate}% monthly!`
              )}
            </div>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {savingsHistory.slice(0, 15).map((item) => {
                const isDeposit = item.type === 'savings_deposit';
                const isProfit = item.type === 'savings_profit';
                return (
                  <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 overflow-hidden">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-xs sm:text-sm text-[var(--text)] truncate">
                        {item.note || tr('সেভিংস', 'Savings')}
                      </div>
                      <div className="font-num text-[11px] text-[var(--muted)] mt-0.5">
                        {formatDate(item.createdAt, lang)}
                      </div>
                    </div>
                    <div
                      className={`font-num text-sm font-bold shrink-0 max-w-[46%] text-right [overflow-wrap:anywhere] ${
                        isProfit
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isDeposit
                          ? 'text-[var(--purple)]'
                          : 'text-[var(--text)]'
                      }`}
                    >
                      {item.amount > 0 ? `+${formatTk(item.amount)}` : formatTk(Math.abs(item.amount))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
