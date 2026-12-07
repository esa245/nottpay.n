'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  Gamepad2,
  Gift,
  Globe,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  formatDate,
  formatTk,
  getAdaptiveAmtClass,
  getGigCategoryMeta,
  GIG_CATEGORIES,
  GIG_DELIVERY_TIMES,
  isUserOnlineNow,
} from '@/lib/constants';
import type { GigCategory, GigOrder, UserGig } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';

function GigCategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: GigCategory | string;
  className?: string;
}) {
  switch (category) {
    case 'recharge':
      return <Smartphone className={className} />;
    case 'offer':
      return <Gift className={className} />;
    case 'game':
      return <Gamepad2 className={className} />;
    case 'gift':
      return <Tag className={className} />;
    default:
      return <BriefcaseBusiness className={className} />;
  }
}

/* =========================================================================
   CREATE / EDIT GIG MODAL
========================================================================= */
function GigFormModal({
  open,
  onClose,
  initialCategory = 'recharge',
  editingGig = null,
}: {
  open: boolean;
  onClose: () => void;
  initialCategory?: GigCategory;
  editingGig?: UserGig | null;
}) {
  const { lang, tr, createUserGig, updateUserGig } = useTelecom();

  const startCat: GigCategory = editingGig?.category || initialCategory;
  const startMeta = getGigCategoryMeta(startCat);

  const [category, setCategory] = useState<GigCategory>(startCat);
  const [subBrand, setSubBrand] = useState<string>(editingGig?.subBrand || startMeta.brands[0]);
  const [title, setTitle] = useState<string>(editingGig?.title || '');
  const [price, setPrice] = useState<string>(editingGig ? String(editingGig.price) : '');
  const [realCashAmount, setRealCashAmount] = useState<string>(
    editingGig?.realCashAmount ? String(editingGig.realCashAmount) : ''
  );
  const [regularPrice, setRegularPrice] = useState<string>(
    editingGig?.regularPrice ? String(editingGig.regularPrice) : ''
  );
  const [deliveryTime, setDeliveryTime] = useState<string>(editingGig?.deliveryTime || '15 min');
  const [inputLabel, setInputLabel] = useState<string>(
    editingGig?.inputLabel || (lang === 'bn' ? startMeta.defaultInputBn : startMeta.defaultInputEn)
  );
  const [tag, setTag] = useState<string>(editingGig?.tag || '');
  const [description, setDescription] = useState<string>(editingGig?.description || '');
  const [busy, setBusy] = useState(false);

  const meta = getGigCategoryMeta(category);

  const handleCategoryPick = (nextCat: GigCategory) => {
    setCategory(nextCat);
    const nextMeta = getGigCategoryMeta(nextCat);
    if (!editingGig) {
      setSubBrand(nextMeta.brands[0]);
      setInputLabel(lang === 'bn' ? nextMeta.defaultInputBn : nextMeta.defaultInputEn);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    let ok = false;
    const parsedRealCash = Number(realCashAmount) > 0 ? Math.floor(Number(realCashAmount)) : undefined;
    if (editingGig) {
      ok = await updateUserGig(editingGig.id, {
        category,
        subBrand,
        title: title.trim(),
        price: Math.floor(Number(price) || 0),
        realCashAmount: parsedRealCash ?? 0,
        regularPrice: Number(regularPrice) > Number(price) ? Math.floor(Number(regularPrice)) : undefined,
        deliveryTime,
        inputLabel: inputLabel.trim(),
        tag: tag.trim() || undefined,
        description: description.trim() || undefined,
      });
    } else {
      const id = await createUserGig({
        category,
        subBrand,
        title,
        price: Number(price) || 0,
        realCashAmount: parsedRealCash,
        regularPrice: Number(regularPrice) || undefined,
        deliveryTime,
        inputLabel,
        tag,
        description,
      });
      ok = Boolean(id);
    }
    setBusy(false);
    if (ok) {
      onClose();
    }
  };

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
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-[var(--text)]">
                  {editingGig
                    ? tr('সার্ভিস গিগ এডিট করুন', 'Edit Service Gig')
                    : tr('নতুন সার্ভিস গিগ তৈরি করুন', 'Create Service Gig')}
                </h3>
                <p className="text-xs text-[var(--muted)] mt-0.5">
                  {tr(
                    'অর্ডার ডেলিভারি দিয়ে সরাসরি মেইন ব্যালেন্সে ১০০% আয় করুন',
                    'Earn 100% directly into your main balance upon delivery'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)] shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Category Selection */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr('সার্ভিস ক্যাটাগরি নির্বাচন করুন', 'Service Category')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GIG_CATEGORIES.map((c) => {
                    const active = category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleCategoryPick(c.id)}
                        className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-bold text-left transition-all ${
                          active
                            ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--text)]'
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${c.color} 15%, var(--card))`,
                            color: c.color,
                          }}
                        >
                          <GigCategoryIcon category={c.id} className="h-4 w-4" />
                        </span>
                        <span className="truncate">{lang === 'bn' ? c.bn : c.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Brand / Operator / Game / Card */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr('ব্র্যান্ড / অপারেটর / গেমের নাম', 'Brand / Operator / Game Name')}
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {meta.brands.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSubBrand(b)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        subBrand === b
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={subBrand}
                  onChange={(e) => setSubBrand(e.target.value)}
                  placeholder={tr('যেমন: Free Fire / Grameenphone / Google Play', 'e.g. Free Fire / GP / Google Play')}
                  className="w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              {/* Gig Title */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('গিগের শিরোনাম *', 'Gig Title *')}
                </label>
                <input
                  type="text"
                  required
                  maxLength={90}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr(
                    category === 'recharge'
                      ? 'যেমন: সব সিমে ১০০৳ তাৎক্ষণিক রিচার্জ'
                      : category === 'offer'
                      ? 'যেমন: GP ৪০ জিবি + ৫০০ মিনিট ৩০ দিন অফার'
                      : category === 'game'
                      ? 'যেমন: Free Fire ৫২০ ডায়মন্ড ইনস্ট্যান্ট টপ-আপ'
                      : 'যেমন: Google Play $10 গিফট কার্ড রিডিম কোড',
                    'e.g. Instant 520 Diamonds / 40GB Special Offer'
                  )}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              {/* Price, Real Cash Exchange & Previous Price */}
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2.5">
                <div className="text-xs font-bold text-[var(--text)]">
                  {tr('টাকা ও রিয়েল টাকা রেট সেট করুন', 'Set TK & Real Cash Value')}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                      {tr('কত টাকা (৳) *', 'TK Amount (৳) *')}
                    </label>
                    <input
                      type="number"
                      min={5}
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="1000"
                      className="font-num w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                      {tr('বিনিময়ে রিয়েল টাকা (৳)', 'Real Cash Given (৳)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={realCashAmount}
                      onChange={(e) => setRealCashAmount(e.target.value)}
                      placeholder="950"
                      className="font-num w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                </div>
                {Number(price) > 0 && Number(realCashAmount) > 0 && (
                  <div className="bonus-card rounded-xl px-3 py-1.5 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2">
                    <span>{tr('বিনিময় রেট:', 'Exchange Rate:')}</span>
                    <span className="font-num [overflow-wrap:anywhere]">
                      {formatTk(Number(price))} {tr('টাকা', 'TK')} ⇄ {formatTk(Number(realCashAmount))}{' '}
                      {tr('রিয়েল টাকা', 'Real Cash')}
                    </span>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                    {tr('পূর্বের মূল্য (ঐচ্ছিক ৳)', 'Previous Price (Optional)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={regularPrice}
                    onChange={(e) => setRegularPrice(e.target.value)}
                    placeholder="1200"
                    className="font-num w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
              </div>

              {/* Delivery Time & Buyer Input Label */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('ডেলিভারি সময়', 'Delivery Time')}
                  </label>
                  <select
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  >
                    {GIG_DELIVERY_TIMES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'bn' ? d.bn : d.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('ক্রেতার থেকে কী তথ্য লাগবে?', 'Buyer Input Label')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={inputLabel}
                    onChange={(e) => setInputLabel(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
              </div>

              {/* Tag & Description */}
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('বিস্তারিত / শর্তাবলি (ঐচ্ছিক)', 'Details / Terms (Optional)')}
                </label>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={tr('৫-১০ মিনিটে নিরাপদ ও দ্রুত ডেলিভারি', 'Fast & safe delivery guaranteed')}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('ট্যাগ (ঐচ্ছিক)', 'Short Tag (Optional)')}
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder={tr('যেমন: Instant / Best Rate / 24/7', 'e.g. Instant / Best Rate')}
                  className="w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-2xl font-bold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {busy
                  ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
                  : editingGig
                  ? tr('গিগ আপডেট করুন', 'Save Changes')
                  : tr('সার্ভিস গিগ প্রকাশ করুন', 'Publish Service Gig')}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* =========================================================================
   BUY GIG MODAL
========================================================================= */
function BuyGigModal({
  gig,
  onClose,
}: {
  gig: UserGig | null;
  onClose: () => void;
}) {
  const { me, uid, lang, tr, formatCurr, orderUserGig, openP2pChatWith, setSuccessModal } =
    useTelecom();
  const [targetInput, setTargetInput] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (!gig) return null;

  const meta = getGigCategoryMeta(gig.category);
  const totalBal = (Number(me?.balance) || 0) + (Number(me?.bonus) || 0);
  const isOwner = gig.sellerUid === uid;
  const priceStr = formatCurr(gig.price);
  const balStr = formatCurr(totalBal);

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const id = await orderUserGig({
      gigId: gig.id,
      targetInput,
      buyerNote,
    });
    setBusy(false);
    if (id) {
      setTargetInput('');
      setBuyerNote('');
      onClose();
      setSuccessModal({
        title: tr('গিগ অর্ডার সম্পন্ন!', 'Gig Order Placed!'),
        text: tr(
          `${gig.sellerName}-এর কাছে "${gig.title}" অর্ডার পাঠানো হয়েছে। সেলার ডেলিভারি দিলেই স্টেটমেন্ট ও নোটিফিকেশনে আপডেট পাবেন।`,
          `Your order for "${gig.title}" was sent to ${gig.sellerName}. You will receive a notification once delivered.`
        ),
      });
    }
  };

  return (
    <AnimatePresence>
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
          className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[90vh] overflow-y-auto"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: `color-mix(in srgb, ${meta.color} 15%, var(--card))`,
                  color: meta.color,
                }}
              >
                <GigCategoryIcon category={gig.category} className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[var(--muted)]">
                  {lang === 'bn' ? meta.bn : meta.en} · {gig.subBrand}
                </div>
                <h3 className="text-base font-bold text-[var(--text)] leading-snug">
                  {gig.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('বন্ধ করুন', 'Close')}
              className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)] shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text)] truncate">
                <span>{gig.sellerName}</span>
                {gig.sellerIsAgent && <BadgeCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
              </div>
              <div className="font-num text-[11px] text-[var(--muted)]">
                {tr('ডেলিভারি:', 'Delivery:')} {gig.deliveryTime} · {gig.completedCount || 0}{' '}
                {tr('সম্পন্ন', 'completed')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                openP2pChatWith({
                  uid: gig.sellerUid,
                  name: gig.sellerName,
                  phone: gig.sellerPhone,
                });
              }}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{tr('চ্যাট', 'Chat')}</span>
            </button>
          </div>

          {gig.description && (
            <div className="mt-3 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] p-3 text-xs text-[var(--muted)] leading-relaxed">
              {gig.description}
            </div>
          )}

          <form onSubmit={handleOrder} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                {gig.inputLabel} *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder={gig.inputLabel}
                className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                {tr('সেলারের জন্য নোট (ঐচ্ছিক)', 'Note for Seller (Optional)')}
              </label>
              <input
                type="text"
                maxLength={180}
                value={buyerNote}
                onChange={(e) => setBuyerNote(e.target.value)}
                placeholder={tr('অতিরিক্ত তথ্য থাকলে লিখুন', 'Any extra instructions')}
                className="w-full min-h-[42px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
              />
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-sm space-y-1.5 overflow-hidden">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] shrink-0">{tr('আপনার ব্যালেন্স', 'Your Balance')}</span>
                <span className="font-num font-semibold min-w-0 text-right [overflow-wrap:anywhere]">
                  {balStr}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-t border-dashed border-[var(--line)] pt-2 font-bold text-[var(--p)]">
                <span className="shrink-0">{tr('মোট পরিশোধ (টাকা)', 'Total Payable (TK)')}</span>
                <span className={`font-num ${getAdaptiveAmtClass(priceStr, 'compact')} min-w-0 text-right [overflow-wrap:anywhere]`}>
                  {priceStr}
                </span>
              </div>
              {Number(gig.realCashAmount) > 0 && (
                <div className="flex justify-between gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <span className="shrink-0">{tr('বিনিময়ে রিয়েল টাকা', 'Real Cash Value')}</span>
                  <span className="font-num min-w-0 text-right [overflow-wrap:anywhere]">
                    {formatCurr(Number(gig.realCashAmount))} {tr('রিয়েল টাকা', 'Real Cash')}
                  </span>
                </div>
              )}
            </div>

            {isOwner ? (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3 text-center text-xs font-semibold text-amber-700 dark:text-amber-300">
                {tr('এটি আপনার নিজের তৈরি সার্ভিস গিগ।', 'This is your own service gig.')}
              </div>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-2xl font-bold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {busy
                  ? tr('অর্ডার পাঠানো হচ্ছে...', 'Placing Order...')
                  : tr(`${priceStr} দিয়ে অর্ডার করুন`, `Order for ${priceStr}`)}
              </button>
            )}
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* =========================================================================
   DELIVER GIG ORDER MODAL (For Seller to enter proof & claim funds)
========================================================================= */
function DeliverGigModal({
  order,
  onClose,
}: {
  order: GigOrder | null;
  onClose: () => void;
}) {
  const { tr, formatCurr, resolveGigOrder } = useTelecom();
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);

  if (!order) return null;

  const amtStr = formatCurr(order.amount);

  const handleAction = async (action: 'done' | 'rejected') => {
    setBusy(true);
    const ok = await resolveGigOrder(order.id, action, proof);
    setBusy(false);
    if (ok) {
      setProof('');
      onClose();
    }
  };

  return (
    <AnimatePresence>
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
          className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-[var(--text)]">
              {tr('অর্ডার ডেলিভারি করুন', 'Deliver Gig Order')}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('বন্ধ করুন', 'Close')}
              className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3.5 text-xs space-y-1.5 mb-4">
            <div className="font-bold text-sm text-[var(--text)]">{order.gigTitle}</div>
            <div>
              <span className="text-[var(--muted)]">{tr('ক্রেতা:', 'Buyer:')} </span>
              <span className="font-semibold text-[var(--text)]">{order.buyerName}</span>
            </div>
            <div>
              <span className="text-[var(--muted)]">{tr('নম্বর / আইডি:', 'Target ID:')} </span>
              <span className="font-num font-bold text-[var(--p)] select-all">{order.targetInput}</span>
            </div>
            {order.buyerNote && (
              <div>
                <span className="text-[var(--muted)]">{tr('নোট:', 'Note:')} </span>
                <span className="text-[var(--text)]">{order.buyerNote}</span>
              </div>
            )}
            <div className="pt-1 font-bold text-emerald-600 dark:text-emerald-400">
              {tr('ডেলিভারি দিলে আপনি পাবেন:', 'You will earn on delivery:')} +{amtStr}
              {Number(order.realCashAmount) > 0 && (
                <span className="ml-1.5 text-[11px] text-[var(--p)]">
                  · ({tr('রিয়েল টাকা:', 'Real Cash:')} {formatCurr(Number(order.realCashAmount))})
                </span>
              )}
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
              {tr('ডেলিভারি প্রুফ / গিফট কার্ড কোড / TrxID (ঐচ্ছিক)', 'Delivery Proof / Card Code / TrxID (Optional)')}
            </label>
            <input
              type="text"
              maxLength={180}
              value={proof}
              onChange={(e) => setProof(e.target.value)}
              placeholder={tr('যেমন: রিচার্জ সফল বা গিফট কার্ড কোড', 'e.g. Redeem code or TrxID')}
              className="font-num w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('rejected')}
              className="min-h-[46px] rounded-2xl border border-red-500/40 bg-red-500/10 text-xs font-bold text-red-700 dark:text-red-300 transition-transform active:scale-95 disabled:opacity-60"
            >
              {tr('বাতিল ও রিফান্ড', 'Reject & Refund')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction('done')}
              className="min-h-[46px] rounded-2xl text-xs font-bold text-white shadow-md transition-transform active:scale-95 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #008E3E, #00C853)' }}
            >
              {busy ? tr('প্রসেস হচ্ছে...', 'Completing...') : tr('ডেলিভারি ও আয় নিন', 'Deliver & Earn')}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* =========================================================================
   REUSABLE GIG SHOWCASE STRIP (Used Everywhere: Home, Recharge, Offers, Game, Gift)
========================================================================= */
export function GigShowcaseStrip({
  defaultCategory = 'all',
  title,
  subtitle,
  maxItems = 6,
  showCategoryTabs = true,
  className = '',
}: {
  defaultCategory?: GigCategory | 'all';
  title?: string;
  subtitle?: string;
  maxItems?: number;
  showCategoryTabs?: boolean;
  className?: string;
}) {
  const {
    uid,
    userGigs,
    p2pUsers,
    pendingGigSellerOrdersCount,
    lang,
    tr,
    formatCurr,
    navigate,
  } = useTelecom();

  const [catFilter, setCatFilter] = useState<GigCategory | 'all'>(defaultCategory);
  const [buyTarget, setBuyTarget] = useState<UserGig | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const sellerOnlineMap = useMemo(() => {
    const map = new Map<string, boolean>();
    p2pUsers.forEach((u) => {
      map.set(u.id, isUserOnlineNow(u));
    });
    return map;
  }, [p2pUsers]);

  const activeCategory: GigCategory | 'all' =
    defaultCategory !== 'all' && !showCategoryTabs ? defaultCategory : catFilter;

  const visibleGigs = useMemo(() => {
    return userGigs
      .filter((g) => g.active !== false && (activeCategory === 'all' || g.category === activeCategory))
      .slice(0, maxItems);
  }, [userGigs, activeCategory, maxItems]);

  const resolvedTitle =
    title ||
    tr('ইউজার সার্ভিস গিগ ও ইনকাম', 'User Service Gigs & Income');
  const resolvedSub =
    subtitle ||
    tr(
      'রিচার্জ, স্পেশাল অফার, গেম টপ-আপ ও গিফট কার্ড গিগ',
      'User-offered Recharge, Offers, Game Top-Up & Gift Card Gigs'
    );

  const createDefaultCat: GigCategory =
    activeCategory === 'all' ? 'recharge' : activeCategory;

  return (
    <section className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[var(--text)] truncate">{resolvedTitle}</h2>
            {pendingGigSellerOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('#/gigs')}
                className="font-num rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white shrink-0"
              >
                {pendingGigSellerOrdersCount} {tr('নতুন অর্ডার', 'orders')}
              </button>
            )}
          </div>
          <p className="text-xs text-[var(--muted)] truncate">{resolvedSub}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-transform active:scale-95"
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{tr('গিগ যোগ করুন', 'Add Gig')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(activeCategory === 'all' ? '#/gigs' : `#/gigs/${activeCategory}`)}
            className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-bold text-[var(--p)]"
          >
            <span>{tr('সব দেখুন', 'View All')}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showCategoryTabs && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[34px] rounded-xl px-3 text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
              activeCategory === 'all'
                ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--muted)]'
            }`}
          >
            {tr('সকল গিগ', 'All Gigs')}
          </button>
          {GIG_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`inline-flex items-center gap-1.5 min-h-[34px] rounded-xl px-3 text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                activeCategory === c.id
                  ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--muted)]'
              }`}
            >
              <GigCategoryIcon category={c.id} className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? c.bn : c.en}</span>
            </button>
          ))}
        </div>
      )}

      {visibleGigs.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleGigs.map((g) => {
            const meta = getGigCategoryMeta(g.category);
            const priceStr = formatCurr(g.price);
            const isOnline = sellerOnlineMap.get(g.sellerUid);
            const isMine = g.sellerUid === uid;

            return (
              <div
                key={g.id}
                className="glass-card p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden hover:border-[var(--p)]/45 transition-colors"
              >
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${meta.color} 14%, var(--card))`,
                        color: meta.color,
                      }}
                    >
                      <GigCategoryIcon category={g.category} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 text-[11px] text-[var(--muted)]">
                        <span className="font-semibold text-[var(--text)] truncate max-w-[110px]">
                          {g.subBrand}
                        </span>
                        <span>·</span>
                        <span>{g.deliveryTime}</span>
                        {g.tag && (
                          <>
                            <span>·</span>
                            <span className="font-bold text-[var(--p)]">{g.tag}</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[var(--text)] leading-snug line-clamp-2 mt-0.5">
                        {g.title}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 max-w-[44%] [overflow-wrap:anywhere]">
                    {g.regularPrice && g.regularPrice > g.price && (
                      <div className="font-num text-[10px] line-through text-[var(--muted)]">
                        {formatCurr(g.regularPrice)}
                      </div>
                    )}
                    <div className={`font-num ${getAdaptiveAmtClass(priceStr, 'compact')} font-extrabold text-[var(--p)]`}>
                      {priceStr}
                    </div>
                    {Number(g.realCashAmount) > 0 && (
                      <div className="font-num text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        ⇄ {formatCurr(Number(g.realCashAmount))} {tr('রিয়েল টাকা', 'Real Cash')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)] text-xs">
                  <div className="min-w-0 flex items-center gap-1.5 text-[var(--muted)]">
                    <span className="truncate font-semibold text-[var(--text)]">
                      {g.sellerName}
                    </span>
                    {g.sellerIsAgent && <BadgeCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                    {isOnline && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        · {tr('সক্রিয়', 'Active')}
                      </span>
                    )}
                  </div>

                  {isMine ? (
                    <button
                      type="button"
                      onClick={() => navigate('#/gigs')}
                      className="shrink-0 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-[11px] font-bold text-[var(--text)]"
                    >
                      {tr('আমার গিগ', 'My Gig')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setBuyTarget(g)}
                      className="shrink-0 rounded-xl px-3.5 py-1.5 text-[11px] font-bold text-white shadow-xs transition-transform active:scale-95"
                      style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                    >
                      {tr('কিনুন', 'Order')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card p-5 text-center space-y-2.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]">
            <BriefcaseBusiness className="h-5 w-5" />
          </div>
          <div className="text-sm font-bold text-[var(--text)]">
            {tr(
              'এই ক্যাটাগরিতে আপনার প্রথম গিগ প্রকাশ করুন ও আয় করুন!',
              'Publish the first service gig in this category & start earning!'
            )}
          </div>
          <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
            {tr(
              'মোবাইল রিচার্জ, স্পেশাল অফার, গেম টপ-আপ বা গিফট কার্ড সার্ভিস গিগ এড করলে সব ইউজার অর্ডার করতে পারবে এবং ডেলিভারি দিয়ে সরাসরি টাকা ইনকাম করতে পারবেন।',
              'Add Mobile Recharge, Special Offer, Game Top-Up, or Gift Card gigs so any user can order and pay straight into your wallet.'
            )}
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm"
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
          >
            <Plus className="h-4 w-4" />
            <span>{tr('এখনই গিগ তৈরি করুন', 'Create Your First Gig')}</span>
          </button>
        </div>
      )}

      <BuyGigModal gig={buyTarget} onClose={() => setBuyTarget(null)} />
      <GigFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        initialCategory={createDefaultCat}
      />
    </section>
  );
}

/* =========================================================================
   GIG-FIRST / SITE-SERVICE SWITCHER BAR
========================================================================= */
export function useInitialServiceMode(): 'gigs' | 'site' {
  const [mode] = useState<'gigs' | 'site'>(() => {
    if (typeof window !== 'undefined' && window.location.hash.includes('mode=site')) {
      return 'site';
    }
    return 'gigs';
  });
  return mode;
}

export function ServiceGigModeBar({
  mode,
  onChangeMode,
  gigCount,
  gigLabel,
  siteLabel,
  className = '',
}: {
  mode: 'gigs' | 'site';
  onChangeMode: (next: 'gigs' | 'site') => void;
  gigCount?: number;
  gigLabel?: string;
  siteLabel?: string;
  className?: string;
}) {
  const { tr } = useTelecom();

  return (
    <div
      className={`rounded-2xl border border-[var(--line)] bg-[var(--card)] p-1.5 grid grid-cols-2 gap-1.5 shadow-xs ${className}`}
    >
      <button
        type="button"
        onClick={() => onChangeMode('gigs')}
        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-bold transition-all ${
          mode === 'gigs'
            ? 'text-white shadow-sm'
            : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
        }`}
        style={
          mode === 'gigs'
            ? { background: 'linear-gradient(135deg, var(--p), var(--p2))' }
            : undefined
        }
      >
        <BriefcaseBusiness className="h-4 w-4 shrink-0" />
        <span className="truncate">{gigLabel || tr('ইউজার গিগ সেবা', 'User Gigs')}</span>
        {typeof gigCount === 'number' && (
          <span
            className={`font-num rounded-full px-1.5 py-0.5 text-[10px] font-extrabold shrink-0 ${
              mode === 'gigs'
                ? 'bg-white/25 text-white'
                : 'bg-[var(--bg)] text-[var(--p)]'
            }`}
          >
            {gigCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={() => onChangeMode('site')}
        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-bold transition-all ${
          mode === 'site'
            ? 'text-white shadow-sm'
            : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--bg)]'
        }`}
        style={
          mode === 'site'
            ? { background: 'linear-gradient(135deg, var(--p), var(--p2))' }
            : undefined
        }
      >
        <Globe className="h-4 w-4 shrink-0" />
        <span className="truncate">{siteLabel || tr('সাইটের সেবা', 'Site Service')}</span>
      </button>
    </div>
  );
}

/* =========================================================================
   FULL GIG MARKETPLACE VIEW (#/gigs & Locked Category Pages)
========================================================================= */
export function GigsMarketView({
  initialCategory = 'all',
  lockedCategory,
}: {
  initialCategory?: GigCategory | 'all';
  lockedCategory?: GigCategory;
}) {
  const {
    uid,
    me,
    userGigs,
    gigOrders,
    pendingGigSellerOrdersCount,
    p2pUsers,
    lang,
    tr,
    formatCurr,
    updateUserGig,
    deleteUserGig,
    openP2pChatWith,
    navigate,
  } = useTelecom();

  const initialMode = useInitialServiceMode();
  const [hubMode, setHubMode] = useState<'gigs' | 'site'>(() =>
    lockedCategory ? 'gigs' : initialMode
  );
  const [mainTab, setMainTab] = useState<'market' | 'my_gigs' | 'orders'>(
    pendingGigSellerOrdersCount > 0 ? 'orders' : 'market'
  );
  const [catFilter, setCatFilter] = useState<GigCategory | 'all'>(
    lockedCategory || initialCategory
  );
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingGig, setEditingGig] = useState<UserGig | null>(null);
  const [buyTarget, setBuyTarget] = useState<UserGig | null>(null);
  const [deliverTarget, setDeliverTarget] = useState<GigOrder | null>(null);

  const effectiveCatFilter: GigCategory | 'all' = lockedCategory || catFilter;

  const sellerOnlineMap = useMemo(() => {
    const map = new Map<string, boolean>();
    p2pUsers.forEach((u) => map.set(u.id, isUserOnlineNow(u)));
    return map;
  }, [p2pUsers]);

  const myGigs = useMemo(
    () =>
      userGigs.filter(
        (g) => g.sellerUid === uid && (!lockedCategory || g.category === lockedCategory)
      ),
    [userGigs, uid, lockedCategory]
  );

  const incomingSellerOrders = useMemo(
    () => gigOrders.filter((o) => o.sellerUid === uid),
    [gigOrders, uid]
  );

  const outgoingBuyerOrders = useMemo(
    () => gigOrders.filter((o) => o.buyerUid === uid),
    [gigOrders, uid]
  );

  const marketGigs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return userGigs.filter((g) => {
      if (g.active === false) return false;
      if (effectiveCatFilter !== 'all' && g.category !== effectiveCatFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subBrand.toLowerCase().includes(q) ||
        g.sellerName.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    });
  }, [userGigs, effectiveCatFilter, search]);

  const totalGigIncome = Number(me?.gigEarnedTotal) || 0;
  const totalGigDone = Number(me?.gigOrdersDone) || 0;
  const incomeStr = formatCurr(totalGigIncome);
  const activeGigsCount = useMemo(
    () =>
      userGigs.filter(
        (g) => g.active !== false && (!lockedCategory || g.category === lockedCategory)
      ).length,
    [userGigs, lockedCategory]
  );

  const lockedMeta = lockedCategory ? getGigCategoryMeta(lockedCategory) : null;
  const pageTitle = lockedMeta
    ? lang === 'bn'
      ? `${lockedMeta.bn} গিগ`
      : `${lockedMeta.en} Gigs`
    : tr('গিগ দেওয়ার ও নেওয়ার সাইট', 'Service Gig Marketplace');
  const pageSub = lockedMeta
    ? tr('গিগ থেকে সেবা নিন অথবা নিজে গিগ দিয়ে আয় করুন', 'Order Gigs or Publish Your Own to Earn')
    : tr('আগে ইউজার গিগ সেবা পাবেন · চাইলে সাইটের সেবাও নিতে পারবেন', 'User Gigs First · Switch to Site Services Anytime');

  const siteServicesList = [
    {
      title: tr('মোবাইল রিচার্জ (সাইট সেবা)', 'Mobile Recharge (Site Service)'),
      desc: tr('সরাসরি সাইট থেকে যেকোনো মোবাইল নম্বরে রিচার্জ করুন', 'Direct site recharge to any mobile number'),
      route: '#/recharge?mode=site',
      color: '#16a34a',
      Icon: Smartphone,
    },
    {
      title: tr('স্পেশাল অফার (সাইট সেবা)', 'Special Offers (Site Service)'),
      desc: tr('সাইটের সব অপারেটরের ইন্টারনেট, মিনিট ও বান্ডেল অফার', 'Site internet, minute & bundle offers by operator'),
      route: '#/offers?mode=site',
      color: '#ec4899',
      Icon: Gift,
    },
    {
      title: tr('গিফট কার্ড (সাইট সেবা)', 'Gift Card (Site Service)'),
      desc: tr('সরাসরি সাইটের মাধ্যমে গিফট কার্ড রিকোয়েস্ট পাঠান', 'Submit direct site gift card requests'),
      route: '#/svc/gift?mode=site',
      color: '#0ea5e9',
      Icon: Tag,
    },
    {
      title: tr('SMM প্যানেল (সাইট সেবা)', 'SMM Panel (Site Service)'),
      desc: tr('সোশ্যাল মিডিয়া সার্ভিস ও সরাসরি অর্ডার', 'Social media services & direct ordering'),
      route: '#/smm',
      color: '#f59e0b',
      Icon: Zap,
    },
  ];

  return (
    <div className="pb-12">
      <InnerTopBar title={pageTitle} subtitle={pageSub} />

      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-4">
        {!lockedCategory && (
          <ServiceGigModeBar
            mode={hubMode}
            onChangeMode={setHubMode}
            gigCount={activeGigsCount}
            gigLabel={tr('ইউজার গিগ (আগে)', 'User Gigs (First)')}
            siteLabel={tr('সাইটের সেবা', 'Site Services')}
          />
        )}

        {hubMode === 'site' && !lockedCategory ? (
          <div className="space-y-3">
            <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--text)]">
                  {tr('সাইটের সরাসরি সেবাসমূহ', 'Direct Site Services')}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {tr(
                    'যেকোনো সেবায় ট্যাপ করে সরাসরি সাইট থেকে অর্ডার করুন',
                    'Tap any service below to order directly from the site'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHubMode('gigs')}
                className="rounded-xl border border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
              >
                {tr('ইউজার গিগে ফিরুন', 'Back to Gigs')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {siteServicesList.map((s) => (
                <button
                  key={s.route}
                  type="button"
                  onClick={() => navigate(s.route)}
                  className="glass-card p-4 flex items-center justify-between gap-3 text-left hover:border-[var(--p)] transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${s.color} 15%, var(--card))`,
                        color: s.color,
                      }}
                    >
                      <s.Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--text)] truncate">
                        {s.title}
                      </div>
                      <div className="text-xs text-[var(--muted)] line-clamp-2 mt-0.5">
                        {s.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--muted)]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
        {/* Seller Income & Create CTA Banner */}
        <div
          className="rounded-3xl p-4 sm:p-5 text-white shadow-lg overflow-hidden"
          style={{ background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/85">
                <TrendingUp className="h-4 w-4 text-[var(--neon-green)] shrink-0" />
                <span>{tr('আপনার গিগ থেকে মোট আয়', 'Total Gig Earnings')}</span>
              </div>
              <div className={`font-num ${getAdaptiveAmtClass(incomeStr, 'hero')} font-extrabold [overflow-wrap:anywhere] leading-tight`}>
                {incomeStr}
              </div>
              <div className="font-num text-xs text-white/85 flex flex-wrap gap-x-3 gap-y-0.5">
                <span>{tr(`আমার গিগ: ${myGigs.length}টি`, `My Gigs: ${myGigs.length}`)}</span>
                <span>·</span>
                <span>{tr(`সম্পন্ন অর্ডার: ${totalGigDone}টি`, `Completed: ${totalGigDone}`)}</span>
                {pendingGigSellerOrdersCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="font-bold text-[var(--neon-green)]">
                      {tr(`পেন্ডিং ডেলিভারি: ${pendingGigSellerOrdersCount}টি`, `Pending Delivery: ${pendingGigSellerOrdersCount}`)}
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingGig(null);
                setFormOpen(true);
              }}
              className="shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-white text-[var(--primary)] px-4 py-3 text-sm font-extrabold shadow-md transition-transform active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>{tr('নতুন গিগ এড করুন', 'Add New Gig')}</span>
            </button>
          </div>
        </div>

        {/* Main Workspace Tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-1">
          <button
            type="button"
            onClick={() => setMainTab('market')}
            className={`min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors ${
              mainTab === 'market'
                ? 'bg-[var(--p)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {tr('সকল গিগ', 'Browse Gigs')} ({activeGigsCount})
          </button>
          <button
            type="button"
            onClick={() => setMainTab('my_gigs')}
            className={`min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors ${
              mainTab === 'my_gigs'
                ? 'bg-[var(--p)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {tr('আমার গিগ', 'My Gigs')} ({myGigs.length})
          </button>
          <button
            type="button"
            onClick={() => setMainTab('orders')}
            className={`min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 ${
              mainTab === 'orders'
                ? 'bg-[var(--p)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <span>{tr('অর্ডার', 'Orders')}</span>
            {pendingGigSellerOrdersCount > 0 && (
              <span className="font-num rounded-full bg-rose-600 text-white px-1.5 py-0.5 text-[10px] font-extrabold">
                {pendingGigSellerOrdersCount}
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: BROWSE MARKET */}
        {mainTab === 'market' && (
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tr(
                    'রিচার্জ, অফার, Free Fire, Google Play বা সেলার খুঁজুন...',
                    'Search Recharge, Offers, Free Fire, Gift Card or Seller...'
                  )}
                  className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] pl-10 pr-4 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>
            </div>

            {!lockedCategory && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                    effectiveCatFilter === 'all'
                      ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                      : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                  }`}
                >
                  {tr('সব ক্যাটাগরি', 'All Categories')}
                </button>
                {GIG_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatFilter(c.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-xl px-3.5 text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                      effectiveCatFilter === c.id
                        ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                        : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                    }`}
                  >
                    <GigCategoryIcon category={c.id} className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? c.bn : c.en}</span>
                  </button>
                ))}
              </div>
            )}

            {marketGigs.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {marketGigs.map((g) => {
                  const meta = getGigCategoryMeta(g.category);
                  const priceStr = formatCurr(g.price);
                  const isMine = g.sellerUid === uid;
                  const isOnline = sellerOnlineMap.get(g.sellerUid);

                  return (
                    <div
                      key={g.id}
                      className="glass-card p-4 flex flex-col justify-between gap-3 overflow-hidden"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                              style={{
                                backgroundColor: `color-mix(in srgb, ${meta.color} 15%, var(--card))`,
                                color: meta.color,
                              }}
                            >
                              <GigCategoryIcon category={g.category} className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-[var(--text)] truncate">
                                {g.subBrand}
                              </div>
                              <div className="text-[10px] text-[var(--muted)] truncate">
                                {lang === 'bn' ? meta.bn : meta.en}
                              </div>
                            </div>
                          </div>
                          {g.tag && (
                            <span className="rounded-lg bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] px-2 py-0.5 text-[10px] font-bold text-[var(--p)] shrink-0">
                              {g.tag}
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-bold text-[var(--text)] leading-snug line-clamp-2">
                          {g.title}
                        </h3>

                        {g.description && (
                          <p className="text-xs text-[var(--muted)] line-clamp-2">
                            {g.description}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-[var(--line)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-bold text-[var(--text)] truncate">
                              <span>{g.sellerName}</span>
                              {g.sellerIsAgent && <BadgeCheck className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                            </div>
                            <div className="font-num text-[11px] text-[var(--muted)]">
                              {g.deliveryTime} · {g.completedCount || 0} {tr('সেল', 'sold')}
                              {isOnline ? ` · ${tr('সক্রিয়', 'Active')}` : ''}
                            </div>
                          </div>

                          <div className="text-right shrink-0 max-w-[46%] [overflow-wrap:anywhere]">
                            {g.regularPrice && g.regularPrice > g.price && (
                              <div className="font-num text-[10px] line-through text-[var(--muted)]">
                                {formatCurr(g.regularPrice)}
                              </div>
                            )}
                            <div className={`font-num ${getAdaptiveAmtClass(priceStr, 'compact')} font-extrabold text-[var(--p)]`}>
                              {priceStr}
                            </div>
                            {Number(g.realCashAmount) > 0 && (
                              <div className="font-num text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                ⇄ {formatCurr(Number(g.realCashAmount))} {tr('রিয়েল টাকা', 'Real Cash')}
                              </div>
                            )}
                          </div>
                        </div>

                        {isMine ? (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGig(g);
                                setFormOpen(true);
                              }}
                              className="min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)]"
                            >
                              {tr('এডিট করুন', 'Edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setMainTab('my_gigs')}
                              className="min-h-[38px] rounded-xl bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-xs font-bold text-[var(--p)]"
                            >
                              {tr('আমার গিগ', 'Manage')}
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openP2pChatWith({
                                  uid: g.sellerUid,
                                  name: g.sellerName,
                                  phone: g.sellerPhone,
                                })
                              }
                              aria-label={tr('চ্যাট', 'Chat')}
                              className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--p)]"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setBuyTarget(g)}
                              className="flex-1 min-h-[40px] rounded-xl text-xs font-bold text-white shadow-sm transition-transform active:scale-95"
                              style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                            >
                              {tr('সার্ভিস অর্ডার করুন', 'Order Service')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-card py-14 px-6 text-center space-y-3">
                <Sparkles className="mx-auto h-10 w-10 text-[var(--p)] opacity-75" />
                <div className="text-base font-bold text-[var(--text)]">
                  {tr('এখনো কোনো গিগ পাওয়া যায়নি', 'No service gigs found yet')}
                </div>
                <p className="text-xs text-[var(--muted)] max-w-sm mx-auto">
                  {tr(
                    'আপনি নিজেই মোবাইল রিচার্জ, স্পেশাল অফার, গেম টপ-আপ বা গিফট কার্ড গিগ যোগ করে আয় শুরু করুন।',
                    'Publish your own Mobile Recharge, Special Offer, Game Top-Up, or Gift Card gig to earn.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGig(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-xs font-bold text-white shadow-md"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{tr('গিগ তৈরি করুন', 'Create a Gig')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY GIGS */}
        {mainTab === 'my_gigs' && (
          <div className="space-y-3">
            {myGigs.length > 0 ? (
              myGigs.map((g) => {
                const meta = getGigCategoryMeta(g.category);
                const priceStr = formatCurr(g.price);
                const earnedStr = formatCurr(g.earnedTotal || 0);
                return (
                  <div
                    key={g.id}
                    className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${meta.color} 15%, var(--card))`,
                          color: meta.color,
                        }}
                      >
                        <GigCategoryIcon category={g.category} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[var(--text)]">
                            {g.title}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              g.active
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {g.active ? tr('চালু', 'Active') : tr('বন্ধ', 'Paused')}
                          </span>
                        </div>
                        <div className="font-num text-xs text-[var(--muted)] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 [overflow-wrap:anywhere]">
                          <span>{lang === 'bn' ? meta.bn : meta.en}</span>
                          <span>·</span>
                          <span>{g.subBrand}</span>
                          <span>·</span>
                          <strong className="text-[var(--p)]">{priceStr}</strong>
                          <span>·</span>
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {tr('আয়:', 'Earned:')} {earnedStr} ({g.completedCount || 0})
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void updateUserGig(g.id, { active: !g.active })}
                        aria-label={g.active ? tr('পজ করুন', 'Pause') : tr('চালু করুন', 'Resume')}
                        className="flex h-10 px-3 items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)]"
                      >
                        {g.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{g.active ? tr('পজ', 'Pause') : tr('চালু', 'Start')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGig(g);
                          setFormOpen(true);
                        }}
                        aria-label={tr('এডিট', 'Edit')}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[var(--p)]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteUserGig(g.id)}
                        aria-label={tr('মুছুন', 'Delete')}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="glass-card py-14 px-6 text-center space-y-3">
                <BriefcaseBusiness className="mx-auto h-10 w-10 text-[var(--p)] opacity-75" />
                <div className="text-base font-bold text-[var(--text)]">
                  {tr('আপনার কোনো গিগ নেই', 'You have no gigs yet')}
                </div>
                <p className="text-xs text-[var(--muted)] max-w-sm mx-auto">
                  {tr(
                    'আপনার পছন্দের রেটে রিচার্জ, স্পেশাল অফার, গেম টপ-আপ বা গিফট কার্ড গিগ যোগ করে প্রতিদিন আয় করুন।',
                    'Add Recharge, Offers, Game Top-Up, or Gift Card gigs at your own price to earn daily.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGig(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-5 py-2.5 text-xs font-bold text-white shadow-md"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{tr('প্রথম গিগ যোগ করুন', 'Add Your First Gig')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ORDERS & DELIVERIES */}
        {mainTab === 'orders' && (
          <div className="space-y-5">
            {/* Incoming Orders to Deliver (Seller) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-emerald-600" />
                  <span>{tr('আসা অর্ডার (ডেলিভারি দিয়ে টাকা নিন)', 'Incoming Orders (Deliver to Earn)')}</span>
                </h3>
                <span className="font-num text-xs font-semibold text-[var(--muted)]">
                  {incomingSellerOrders.length}
                </span>
              </div>

              {incomingSellerOrders.length > 0 ? (
                <div className="space-y-2.5">
                  {incomingSellerOrders.map((o) => {
                    const amtStr = formatCurr(o.amount);
                    return (
                      <div key={o.id} className="glass-card p-4 space-y-2.5 overflow-hidden">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-[var(--text)]">{o.gigTitle}</div>
                            <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                              {tr('ক্রেতা:', 'Buyer:')} <strong className="text-[var(--text)]">{o.buyerName}</strong> ·{' '}
                              <span className="text-[var(--p)] font-bold select-all">{o.targetInput}</span>
                            </div>
                            {o.buyerNote && (
                              <div className="text-xs text-[var(--muted)] mt-0.5">
                                {tr('নোট:', 'Note:')} {o.buyerNote}
                              </div>
                            )}
                            {o.deliveryProof && (
                              <div className="font-num text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                                {tr('প্রুফ:', 'Proof:')} {o.deliveryProof}
                              </div>
                            )}
                            <div className="text-[11px] text-[var(--muted)] mt-0.5">
                              {formatDate(o.createdAt, lang)}
                            </div>
                          </div>

                          <div className="text-right shrink-0 max-w-[40%] [overflow-wrap:anywhere]">
                            <div className={`font-num ${getAdaptiveAmtClass(amtStr, 'compact')} font-extrabold text-emerald-600 dark:text-emerald-400`}>
                              +{amtStr}
                            </div>
                            <div className="mt-0.5 text-[11px] font-bold">
                              {o.status === 'pending' ? (
                                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                  <Clock className="h-3 w-3" /> {tr('পেন্ডিং', 'Pending')}
                                </span>
                              ) : o.status === 'done' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3 w-3" /> {tr('সম্পন্ন', 'Completed')}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                                  <XCircle className="h-3 w-3" /> {tr('বাতিল', 'Rejected')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--line)]">
                          <button
                            type="button"
                            onClick={() =>
                              openP2pChatWith({
                                uid: o.buyerUid,
                                name: o.buyerName,
                                phone: o.buyerPhone,
                                tradeId: o.id,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-bold text-[var(--p)]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{tr('ক্রেতার সাথে চ্যাট', 'Chat Buyer')}</span>
                          </button>

                          {o.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => setDeliverTarget(o)}
                              className="flex-1 min-h-[38px] rounded-xl px-4 text-xs font-bold text-white shadow-sm"
                              style={{ background: 'linear-gradient(135deg, #008E3E, #00C853)' }}
                            >
                              {tr('ডেলিভারি দিন ও টাকা নিন', 'Deliver & Claim Income')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="glass-card p-6 text-center text-xs text-[var(--muted)]">
                  {tr('আপনার গিগে এখনো কোনো অর্ডার আসেনি', 'No incoming gig orders yet')}
                </div>
              )}
            </section>

            {/* Outgoing Purchased Orders (Buyer) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4 text-[var(--p)]" />
                  <span>{tr('আমার কেনা গিগ অর্ডার', 'My Purchased Gig Orders')}</span>
                </h3>
                <span className="font-num text-xs font-semibold text-[var(--muted)]">
                  {outgoingBuyerOrders.length}
                </span>
              </div>

              {outgoingBuyerOrders.length > 0 ? (
                <div className="space-y-2.5">
                  {outgoingBuyerOrders.map((o) => {
                    const amtStr = formatCurr(o.amount);
                    return (
                      <div key={o.id} className="glass-card p-4 space-y-2 overflow-hidden">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-[var(--text)]">{o.gigTitle}</div>
                            <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                              {tr('সেলার:', 'Seller:')} <strong className="text-[var(--text)]">{o.sellerName}</strong> ·{' '}
                              <span>{o.targetInput}</span>
                            </div>
                            {o.deliveryProof && (
                              <div className="mt-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1.5 font-num text-xs font-semibold text-emerald-700 dark:text-emerald-300 select-all">
                                {tr('ডেলিভারি তথ্য / কোড:', 'Delivery / Code:')} {o.deliveryProof}
                              </div>
                            )}
                            <div className="text-[11px] text-[var(--muted)] mt-0.5">
                              {formatDate(o.createdAt, lang)}
                            </div>
                          </div>

                          <div className="text-right shrink-0 max-w-[40%] [overflow-wrap:anywhere]">
                            <div className={`font-num ${getAdaptiveAmtClass(amtStr, 'compact')} font-bold text-[var(--text)]`}>
                              -{amtStr}
                            </div>
                            <div className="mt-0.5 text-[11px] font-bold">
                              {o.status === 'pending' ? (
                                <span className="text-amber-600 dark:text-amber-400">{tr('প্রসেসিং', 'Pending')}</span>
                              ) : o.status === 'done' ? (
                                <span className="text-emerald-600 dark:text-emerald-400">{tr('ডেলিভারি সফল', 'Delivered')}</span>
                              ) : (
                                <span className="text-red-600 dark:text-red-400">{tr('রিফান্ড হয়েছে', 'Refunded')}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[var(--line)]">
                          <button
                            type="button"
                            onClick={() =>
                              openP2pChatWith({
                                uid: o.sellerUid,
                                name: o.sellerName,
                                phone: o.sellerPhone,
                                tradeId: o.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{tr('সেলারের সাথে চ্যাট', 'Chat Seller')}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="glass-card p-6 text-center text-xs text-[var(--muted)]">
                  {tr('আপনি এখনো কোনো গিগ অর্ডার করেননি', 'You have not ordered any gigs yet')}
                </div>
              )}
            </section>
          </div>
        )}
          </>
        )}
      </div>

      <GigFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingGig(null);
        }}
        initialCategory={effectiveCatFilter === 'all' ? 'recharge' : effectiveCatFilter}
        editingGig={editingGig}
      />
      <BuyGigModal gig={buyTarget} onClose={() => setBuyTarget(null)} />
      <DeliverGigModal order={deliverTarget} onClose={() => setDeliverTarget(null)} />
    </div>
  );
}
