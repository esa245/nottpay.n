'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Gift, Sparkles, Star, TrendingUp, X } from 'lucide-react';
import {
  bestCampaign,
  formatTk,
  getAdaptiveAmtClass,
  getEffectiveOfferPrice,
  getOfferCatLabel,
  isAgentUser,
  isValidGlobalPhone,
  normalizePhoneId,
  OFFER_CATEGORIES,
  OP_COLORS,
} from '@/lib/constants';
import type { Offer } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { LogoBox } from './BrandMedia';
import { GigShowcaseStrip } from './GigsMarketView';

export function OffersOperatorGrid() {
  const { ops, offers, me, navigate, tr } = useTelecom();
  const isAgent = isAgentUser(me);
  const activeOps = useMemo(() => ops.filter((o) => o.active !== false), [ops]);
  const agentOfferCount = useMemo(
    () => offers.filter((o) => o.active !== false && (o.audience === 'agent' || Boolean(o.agentPrice))).length,
    [offers]
  );

  return (
    <div className="pb-10">
      <InnerTopBar
        title={tr('স্পেশাল অফার', 'Hot Offers')}
        subtitle={tr('আপনার পছন্দের অপারেটর বেছে নিন', 'Choose your preferred operator')}
      />

      <div className="px-4 md:px-6 -mt-6 relative z-10 space-y-4">
        {/* Agent & Drive Offers Hub Banner */}
        <button
          type="button"
          onClick={() => navigate('#/agent-offers')}
          className="w-full rounded-3xl p-4 text-left text-white shadow-md flex items-center justify-between gap-3 transition-transform active:scale-[0.99]"
          style={{
            background: isAgent
              ? 'linear-gradient(135deg, #b45309, #f59e0b)'
              : 'linear-gradient(135deg, var(--p), var(--p2))',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20">
              <Sparkles className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold truncate">
                {isAgent
                  ? tr('এজেন্ট স্পেশাল ও পাইকারি অফার', 'Agent Special & Wholesale Offers')
                  : tr('সব এজেন্ট ও ড্রাইভ অফার একসাথে দেখুন', 'Explore All Agent & Drive Offers')}
              </div>
              <div className="text-xs text-white/90 truncate">
                {tr(
                  `${agentOfferCount}টি বিশেষ অফার · পাইকারি রেট ও কমিশন সুবিধা`,
                  `${agentOfferCount} special offers · Wholesale rates & commission`
                )}
              </div>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </button>

        {activeOps.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {activeOps.map((o, i) => (
              <button
                key={o.id}
                type="button"
                onClick={() => navigate(`#/offers/${o.id}`)}
                className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--card)] border border-[var(--line)] px-2 py-5 text-center shadow-sm hover:shadow-md transition-all active:scale-95"
              >
                <LogoBox
                  url={o.logo}
                  name={o.name}
                  color={o.color || OP_COLORS[i % OP_COLORS.length]}
                  sizeClass="h-12 w-12"
                />
                <span className="font-num text-xs sm:text-sm font-semibold text-[var(--text)] truncate max-w-full">
                  {o.name}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] py-16 px-6 text-center text-[var(--muted)]">
            <Gift className="mx-auto mb-3 h-11 w-11 opacity-50" />
            <p className="text-sm font-medium">{tr('এখনো কোনো অপারেটর নেই', 'No operators available yet')}</p>
          </div>
        )}

        <GigShowcaseStrip
          defaultCategory="offer"
          showCategoryTabs={false}
          title={tr('ইউজার স্পেশাল অফার গিগ', 'User Special Offer Gigs')}
          subtitle={tr('অন্যান্য ইউজারদের ড্রাইভ অফার বা নিজের অফার গিগ যোগ করে আয় করুন', 'Order user special offers or add your own offer gig')}
        />
      </div>
    </div>
  );
}

export function OfferListView({ operatorId }: { operatorId: string }) {
  const { ops, offers, camps, me, lang, tr, placeOrder, toast, navigate, setSuccessModal } =
    useTelecom();
  const isAgent = isAgentUser(me);
  const [cat, setCat] = useState<string>('all');
  const [validity, setValidity] = useState<string>('all');
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [buying, setBuying] = useState(false);

  const operator = useMemo(
    () => ops.find((o) => o.id === operatorId),
    [ops, operatorId]
  );

  const allOpOffers = useMemo(
    () =>
      offers.filter((o) => {
        if (o.operatorId !== operatorId || o.active === false) return false;
        if (!isAgent && o.audience === 'agent') return false;
        if (isAgent && o.audience === 'user') return false;
        return true;
      }),
    [offers, operatorId, isAgent]
  );

  const hiddenAgentOfferCount = useMemo(
    () =>
      isAgent
        ? 0
        : offers.filter((o) => o.operatorId === operatorId && o.active !== false && o.audience === 'agent').length,
    [offers, operatorId, isAgent]
  );

  const validities = useMemo(
    () => Array.from(new Set(allOpOffers.map((o) => o.validityLabel).filter(Boolean) as string[])),
    [allOpOffers]
  );

  const filteredOffers = useMemo(
    () =>
      allOpOffers.filter(
        (o) =>
          (cat === 'all' || o.category === cat) &&
          (validity === 'all' || o.validityLabel === validity)
      ),
    [allOpOffers, cat, validity]
  );

  if (!operator) {
    return (
      <div>
        <InnerTopBar title={tr('অফার', 'Offers')} backTo="#/offers" />
        <div className="py-16 px-6 text-center text-[var(--muted)]">
          <Gift className="mx-auto mb-3 h-11 w-11 opacity-50" />
          <p>{tr('অপারেটর পাওয়া যায়নি', 'Operator not found')}</p>
        </div>
      </div>
    );
  }

  const openOffer = (offer: Offer) => {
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
    const effectivePrice = getEffectiveOfferPrice(selectedOffer, isAgent);
    const comm = isAgent && selectedOffer.agentCommission ? Number(selectedOffer.agentCommission) : 0;

    setBuying(true);
    const orderId = await placeOrder({
      amount: effectivePrice,
      data: {
        type: 'offer',
        title: selectedOffer.title,
        operator: operator.name || '',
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
        title: tr('অর্ডার সফল!', 'Order Successful!'),
        text: tr(
          `আপনার অফারটি প্রসেসিং এ আছে।${
            comm > 0 ? ` সফল হলে ${formatTk(comm)} এজেন্ট কমিশন পাবেন!` : ' কিছুক্ষণের মধ্যে অ্যাক্টিভ হবে।'
          }`,
          `Your offer order is being processed.${
            comm > 0 ? ` You will earn ${formatTk(comm)} agent commission on completion!` : ' It will be activated shortly.'
          }`
        ),
      });
    }
  };

  const selectedPrice = selectedOffer ? getEffectiveOfferPrice(selectedOffer, isAgent) : 0;
  const cashback = selectedOffer
    ? bestCampaign(camps, 'recharge', selectedPrice, { operatorId: selectedOffer.operatorId })
    : null;

  return (
    <div className="pb-10">
      <InnerTopBar title={tr('অফার বেছে নিন', 'Select Offer')} backTo="#/offers" />

      {/* Category Tabs */}
      <div className="sticky top-14 z-20 flex bg-[var(--card)] border-b border-[var(--line)] overflow-x-auto no-scrollbar md:mx-6">
        {OFFER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`relative flex-1 min-h-[46px] px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              cat === c.id ? 'text-[var(--p)]' : 'text-[var(--text)] hover:text-[var(--p)]'
            }`}
          >
            {getOfferCatLabel(c.id, lang)}
            {cat === c.id && (
              <span className="absolute left-3 right-3 bottom-0 h-[3px] rounded-t-full bg-[var(--p)]" />
            )}
          </button>
        ))}
      </div>

      {/* Validity Filter Bar */}
      {validities.length > 0 && (
        <div className="flex gap-2 px-4 py-3 bg-[var(--bg)] border-b border-[var(--line)] overflow-x-auto no-scrollbar md:mx-6">
          <button
            type="button"
            onClick={() => setValidity('all')}
            className={`min-h-[34px] rounded-lg px-3.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              validity === 'all'
                ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] font-semibold'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
            }`}
          >
            {tr('সকল মেয়াদ', 'All Validities')}
          </button>
          {validities.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setValidity(v)}
              className={`font-num min-h-[34px] rounded-lg px-3.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                validity === v
                  ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] font-semibold'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      )}

      {/* Offer Rows */}
      <div className="md:px-6 md:pt-4 space-y-3">
        {hiddenAgentOfferCount > 0 && (
          <button
            type="button"
            onClick={() => navigate('#/agent-offers')}
            className="mx-4 md:mx-0 w-[calc(100%-2rem)] md:w-full flex items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-left text-xs font-bold text-amber-800 dark:text-amber-200"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {tr(
                  `এই অপারেটরে আরও ${hiddenAgentOfferCount}টি এক্সক্লুসিভ এজেন্ট অফার ও পাইকারি রেট আছে`,
                  `${hiddenAgentOfferCount} more exclusive Agent offers & wholesale rates available`
                )}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        )}

        {filteredOffers.length > 0 ? (
          <div className="divide-y divide-[var(--line)] bg-[var(--card)] md:rounded-2xl md:border md:border-[var(--line)] overflow-hidden">
            {filteredOffers.map((o) => {
              const effPrice = getEffectiveOfferPrice(o, isAgent);
              const regPrice = o.regularPrice || o.price;
              const savings = regPrice > effPrice ? regPrice - effPrice : 0;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => openOffer(o)}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--p)_4%,var(--card))] active:bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]"
                >
                  <LogoBox
                    url={operator.logo}
                    name={operator.name}
                    sizeClass="h-9 w-9"
                    roundedClass="rounded-xl"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-num font-semibold text-sm sm:text-base text-[var(--text)] leading-snug">
                        {o.title}
                      </span>
                      {o.audience === 'agent' && (
                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          {tr('এজেন্ট স্পেশাল', 'Agent Special')}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                      {o.regularPrice ? (
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3 text-amber-500" />
                          <span className="font-num">
                            {tr(`রেগুলার মূল্য: ${formatTk(o.regularPrice)}`, `Regular: ${formatTk(o.regularPrice)}`)}
                          </span>
                        </span>
                      ) : null}
                      {o.validityLabel ? (
                        <span>
                          {o.regularPrice ? '· ' : ''}
                          {o.validityLabel}
                        </span>
                      ) : null}
                      {o.tag ? (
                        <span className="font-semibold text-[var(--p)]">
                          {(o.regularPrice || o.validityLabel) ? '· ' : ''}
                          {o.tag}
                        </span>
                      ) : null}
                      {isAgent && o.agentCommission ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          · <TrendingUp className="h-3 w-3" /> +{formatTk(o.agentCommission)} {tr('কমিশন', 'Comm.')}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="text-right shrink-0 max-w-[44%] [overflow-wrap:anywhere]">
                    {isAgent && o.agentPrice && o.agentPrice < o.price && (
                      <div className="font-num text-[11px] line-through text-[var(--muted)]">
                        {formatTk(o.price)}
                      </div>
                    )}
                    {(() => {
                      const effStr = formatTk(effPrice);
                      return (
                        <div className={`font-num ${getAdaptiveAmtClass(effStr, 'compact')} font-bold text-[var(--p)]`}>
                          {effStr}
                        </div>
                      );
                    })()}
                    {savings > 0 && (
                      <div className="font-num text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {tr(`সাশ্রয় ${formatTk(savings)}`, `Save ${formatTk(savings)}`)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center text-[var(--muted)]">
            <Gift className="mx-auto mb-3 h-11 w-11 opacity-50" />
            <p className="text-sm">{tr('এই ক্যাটাগরিতে কোনো অফার নেই', 'No offers in this category')}</p>
          </div>
        )}

        <div className="px-4 md:px-0 pt-2">
          <GigShowcaseStrip
            defaultCategory="offer"
            showCategoryTabs={false}
            title={tr('ইউজার স্পেশাল অফার গিগ', 'User Special Offer Gigs')}
            subtitle={tr('নিজের ড্রাইভ অফার গিগ যোগ করে ইনকাম করুন', 'Publish your own offer gig to earn')}
          />
        </div>
      </div>

      {/* Purchase Bottom Sheet */}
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
                    {operator.name}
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
                <div className="mt-3 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] p-3 text-xs sm:text-sm">
                  {selectedOffer.note}
                </div>
              )}

              {cashback && (
                <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 p-3 text-white text-sm font-semibold">
                  <Gift className="h-5 w-5 shrink-0" />
                  <span>
                    {cashback.camp.name}: {tr(`কিনলেই ${formatTk(cashback.bonus)} ক্যাশব্যাক!`, `Get ${formatTk(cashback.bonus)} cashback!`)}
                  </span>
                </div>
              )}

              <div className="mt-4">
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {operator.name || tr('মোবাইল', 'Mobile')} {tr('নম্বর', 'Number')}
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
                  <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(selectedPrice)}</span>
                </div>
                {isAgent && selectedOffer.agentCommission ? (
                  <div className="flex justify-between gap-2 text-emerald-600 dark:text-emerald-400">
                    <span className="shrink-0">{tr('এজেন্ট কমিশন (সফল হলে)', 'Agent Commission (on success)')}</span>
                    <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">+{formatTk(selectedOffer.agentCommission)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] shrink-0">{tr('আপনার ব্যালেন্স', 'Your Balance')}</span>
                  <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">
                    {formatTk((me?.balance || 0) + (me?.bonus || 0))}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 font-bold text-[var(--p)] text-base">
                  <span className="shrink-0">{tr('মোট পরিশোধ', 'Total Payable')}</span>
                  <span className="font-num min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(selectedPrice)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={buying}
                onClick={handleBuyOffer}
                className="mt-4 w-full min-h-[48px] rounded-2xl font-bold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {buying ? tr('প্রসেসিং...', 'Processing...') : tr('অফারটি কিনুন', 'Buy Offer')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
