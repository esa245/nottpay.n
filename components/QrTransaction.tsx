'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Copy,
  Download,
  ImageUp,
  QrCode,
  RefreshCw,
  ScanLine,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { isValidGlobalPhone, normalizePhoneId } from '@/lib/constants';
import type { RecipientLookup } from '@/lib/types';
import { useTelecom } from './TelecomContext';

export function QrCodeCanvas({
  value,
  size = 160,
  color = '#1d1f2b',
  className = '',
}: {
  value: string;
  size?: number;
  color?: string;
  className?: string;
}) {
  const { tr } = useTelecom();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    const safeDark = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#1d1f2b';

    import('qrcode')
      .then((QRCode) => {
        if (cancelled || !canvasRef.current) return;
        QRCode.toCanvas(
          canvasRef.current,
          value,
          {
            width: size * 2,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: {
              dark: safeDark,
              light: '#ffffff',
            },
          },
          (err) => {
            if (err) console.warn('QR canvas error:', err);
          }
        );
      })
      .catch((err) => {
        console.warn('QR module load error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [value, size, color]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`block rounded-xl bg-white ${className}`}
      aria-label={tr('ডিজিটাল লেনদেন QR কোড', 'Digital Payment QR Code')}
    />
  );
}

interface ParsedQrData {
  raw: string;
  phone: string;
  appName?: string;
  refCode?: string;
}

function parseScannedQrPayload(rawText: string): ParsedQrData {
  const trimmed = rawText.trim();
  let phone = '';
  let appName = '';
  let refCode = '';

  if (/^(?:nottpay|mytelecom):\/\//i.test(trimmed) || /^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const qPhone = parsed.searchParams.get('phone') || '';
      if (isValidGlobalPhone(qPhone)) {
        phone = normalizePhoneId(qPhone);
      }
      appName = parsed.searchParams.get('app') || '';
      refCode = parsed.searchParams.get('ref') || '';
    } catch {
      // fall through to regex match
    }
  }

  if (!phone) {
    const match = trimmed.match(/(\+?\d[\d\s-]{5,18}\d)/);
    if (match && isValidGlobalPhone(match[1])) {
      phone = normalizePhoneId(match[1]);
    }
  }

  return {
    raw: trimmed,
    phone,
    appName: appName || undefined,
    refCode: refCode || undefined,
  };
}

function QrScannerPanel({ onClose }: { onClose: () => void }) {
  const { tr, setPrefillNumber, navigate, copyText, toast, lookupUserByPhone } = useTelecom();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraSupported] = useState(
    () =>
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
  );
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanned, setScanned] = useState<ParsedQrData | null>(null);
  const [scannedLookup, setScannedLookup] = useState<{
    phone: string;
    found: RecipientLookup | null;
  } | null>(null);
  const [manualNumber, setManualNumber] = useState('');
  const [scanSession, setScanSession] = useState(0);

  const scannedPhone = scanned?.phone || '';
  useEffect(() => {
    if (!scannedPhone) return;
    let cancelled = false;
    lookupUserByPhone(scannedPhone).then((found) => {
      if (!cancelled) {
        setScannedLookup({ phone: scannedPhone, found });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [scannedPhone, lookupUserByPhone]);

  const scannedUser =
    scannedPhone && scannedLookup?.phone === scannedPhone ? scannedLookup.found : null;

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraBusy(false);
  };

  useEffect(() => {
    if (!cameraSupported || scanned) return;

    let cancelled = false;
    let lastScanAt = 0;

    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setCameraBusy(true);
          setCameraError('');
        }
        return Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          }),
          import('jsqr'),
        ]);
      })
      .then(([stream, jsQrModule]) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const jsQR = jsQrModule.default;
        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        video
          .play()
          .then(() => {
            if (cancelled) return;
            setCameraBusy(false);
            setCameraActive(true);

            const scanLoop = (ts: number) => {
              if (cancelled) return;
              if (ts - lastScanAt >= 160 && video.readyState >= video.HAVE_ENOUGH_DATA) {
                lastScanAt = ts;
                const w = video.videoWidth;
                const h = video.videoHeight;
                if (w > 0 && h > 0) {
                  const canvas = canvasRef.current || document.createElement('canvas');
                  canvasRef.current = canvas;
                  canvas.width = w;
                  canvas.height = h;
                  const ctx = canvas.getContext('2d', { willReadFrequently: true });
                  if (ctx) {
                    ctx.drawImage(video, 0, 0, w, h);
                    const imgData = ctx.getImageData(0, 0, w, h);
                    const code = jsQR(imgData.data, w, h, {
                      inversionAttempts: 'dontInvert',
                    });
                    if (code?.data) {
                      const parsed = parseScannedQrPayload(code.data);
                      stopCamera();
                      setScanned(parsed);
                      toast(tr('QR কোড স্ক্যান সম্পন্ন হয়েছে', 'QR code scanned'), 'ok');
                      return;
                    }
                  }
                }
              }
              rafRef.current = requestAnimationFrame(scanLoop);
            };

            rafRef.current = requestAnimationFrame(scanLoop);
          })
          .catch(() => {
            if (!cancelled) {
              setCameraBusy(false);
              setCameraError('cam_start_failed');
            }
          });
      })
      .catch(() => {
        if (!cancelled) {
          setCameraBusy(false);
          setCameraActive(false);
          setCameraError('cam_perm_failed');
        }
      });

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [cameraSupported, scanned, scanSession, toast, tr]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    try {
      const [jsQrModule, img] = await Promise.all([
        import('jsqr'),
        new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('image_load_failed'));
          image.src = objectUrl;
        }),
      ]);

      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        toast(tr('ছবি পড়া যায়নি', 'Unable to read image'), 'err');
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const code = jsQrModule.default(imgData.data, w, h, {
        inversionAttempts: 'attemptBoth',
      });
      if (!code?.data) {
        toast(tr('এই ছবিতে কোনো QR কোড পাওয়া যায়নি', 'No QR code found in this image'), 'err');
        return;
      }
      stopCamera();
      setScanned(parseScannedQrPayload(code.data));
      toast(tr('QR কোড স্ক্যান সম্পন্ন হয়েছে', 'QR code scanned'), 'ok');
    } catch {
      toast(tr('QR ছবি স্ক্যান করা যায়নি', 'Could not scan QR image'), 'err');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const goWithNumber = (phone: string, target: '#/send' | '#/recharge') => {
    const clean = normalizePhoneId(phone);
    if (!isValidGlobalPhone(phone)) {
      toast(
        tr('সঠিক মোবাইল বা অ্যাকাউন্ট নম্বর দিন', 'Enter a valid phone or account number'),
        'err'
      );
      return;
    }
    stopCamera();
    setPrefillNumber(clean);
    onClose();
    navigate(target);
  };

  const cameraErrMsg =
    cameraError === 'cam_start_failed'
      ? tr(
          'ক্যামেরা চালু করা যায়নি। গ্যালারি থেকে QR ছবি আপলোড করুন।',
          'Could not start camera. Upload a QR image from your gallery instead.'
        )
      : cameraError === 'cam_perm_failed'
      ? tr(
          'ক্যামেরার অনুমতি পাওয়া যায়নি বা ডিভাইসে ক্যামেরা নেই। নিচ থেকে QR ছবি আপলোড করুন।',
          'Camera permission denied or unavailable. Upload a QR image below.'
        )
      : tr(
          'QR কোড স্ক্যান করতে ক্যামেরা চালু করুন অথবা ছবি আপলোড করুন।',
          'Allow camera access or upload a QR photo to scan.'
        );

  if (scanned) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {tr('QR কোড শনাক্ত হয়েছে', 'QR Code Detected')}
          </div>
          {scanned.phone ? (
            <>
              {scannedUser && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{scannedUser.name}</span>
                </div>
              )}
              <div className="font-num mt-1 text-xl font-extrabold text-[var(--text)]">
                {scanned.phone}
              </div>
              {scanned.appName && (
                <div className="mt-0.5 text-xs text-[var(--muted)]">{scanned.appName}</div>
              )}
            </>
          ) : (
            <div className="mt-1.5 break-all rounded-xl bg-[var(--card)] p-2.5 text-xs text-[var(--text)] border border-[var(--line)]">
              {scanned.raw}
            </div>
          )}
        </div>

        {scanned.phone ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => goWithNumber(scanned.phone, '#/send')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-white shadow-sm"
              style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
            >
              <ArrowLeftRight className="h-4 w-4" />
              <span>{tr('সেন্ড মানি', 'Send Money')}</span>
            </button>
            <button
              type="button"
              onClick={() => goWithNumber(scanned.phone, '#/recharge')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--p)] bg-[var(--card)] text-xs font-bold text-[var(--p)]"
            >
              <Smartphone className="h-4 w-4" />
              <span>{tr('রিচার্জ করুন', 'Recharge')}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => copyText(scanned.raw)}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)]"
          >
            <Copy className="h-4 w-4" />
            <span>{tr('তথ্য কপি করুন', 'Copy Text')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setScanned(null);
            setScanSession((s) => s + 1);
          }}
          className="inline-flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-semibold text-[var(--text)]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{tr('আবার স্ক্যান করুন', 'Scan Again')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Camera Viewfinder */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-slate-950 aspect-[4/3] flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
        />

        {cameraActive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-44 w-44 rounded-2xl border border-white/30">
              <span className="absolute -top-0.5 -left-0.5 h-6 w-6 rounded-tl-xl border-t-4 border-l-4 border-[var(--p)]" />
              <span className="absolute -top-0.5 -right-0.5 h-6 w-6 rounded-tr-xl border-t-4 border-r-4 border-[var(--p)]" />
              <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-[var(--p)]" />
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-[var(--p)]" />
            </div>
          </div>
        )}

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white/85">
            {cameraBusy ? (
              <>
                <Camera className="h-8 w-8 animate-pulse text-[var(--p)] mb-2" />
                <p className="text-xs font-medium">{tr('ক্যামেরা চালু হচ্ছে...', 'Starting camera...')}</p>
              </>
            ) : (
              <>
                <CameraOff className="h-8 w-8 text-white/60 mb-2" />
                <p className="text-xs leading-relaxed max-w-[240px]">{cameraErrMsg}</p>
                {cameraSupported && (
                  <button
                    type="button"
                    onClick={() => setScanSession((s) => s + 1)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{tr('পুনরায় চেষ্টা করুন', 'Retry Camera')}</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Gallery QR Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] px-4 text-xs font-bold text-[var(--p)] transition-colors hover:bg-[color-mix(in_srgb,var(--p)_12%,var(--card))]"
      >
        <ImageUp className="h-4 w-4" />
        <span>{tr('গ্যালারি থেকে QR ছবি স্ক্যান করুন', 'Scan QR Image from Gallery')}</span>
      </button>

      {/* Quick Number Input Fallback */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2">
        <div className="text-[11px] font-semibold text-[var(--muted)]">
          {tr('অথবা নম্বর দিয়ে দ্রুত লেনদেন করুন', 'Or enter phone / account number directly')}
        </div>
        <div className="flex gap-2">
          <input
            type="tel"
            maxLength={18}
            value={manualNumber}
            onChange={(e) => setManualNumber(e.target.value)}
            placeholder="+1... / 01XXXXXXXXX"
            className="font-num flex-1 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs outline-none focus:border-[var(--p)]"
          />
          <button
            type="button"
            onClick={() => goWithNumber(manualNumber, '#/send')}
            className="min-h-[40px] rounded-xl px-3 text-xs font-bold text-white whitespace-nowrap"
            style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
          >
            {tr('সেন্ড মানি', 'Send')}
          </button>
          <button
            type="button"
            onClick={() => goWithNumber(manualNumber, '#/recharge')}
            className="min-h-[40px] rounded-xl border border-[var(--p)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--p)] whitespace-nowrap"
          >
            {tr('রিচার্জ', 'Top-Up')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function QrTransactionModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { me, C, tr, copyText, toast } = useTelecom();
  const [tab, setTab] = useState<'scanner' | 'myqr'>('scanner');

  const qrPayload = useMemo(() => {
    const phone = me?.phone || '01700000000';
    const ref = me?.refCode || '';
    const site = C('siteName');
    return `nottpay://pay?app=${encodeURIComponent(site)}&phone=${encodeURIComponent(
      phone
    )}&ref=${encodeURIComponent(ref)}`;
  }, [me?.phone, me?.refCode, C]);

  const primary = C('primaryColor');

  const handleDownload = async () => {
    try {
      const QRCode = await import('qrcode');
      const safeDark = /^#[0-9a-fA-F]{6}$/.test(primary) ? primary : '#1d1f2b';
      const url = await QRCode.toDataURL(qrPayload, {
        width: 512,
        margin: 2,
        color: { dark: safeDark, light: '#ffffff' },
      });
      const link = document.createElement('a');
      link.href = url;
      link.download = `${C('siteName')}-QR-${me?.phone || 'wallet'}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast(tr('QR কোড ডাউনলোড হয়েছে', 'QR code downloaded'), 'ok');
    } catch {
      toast(tr('ডাউনলোড করা যায়নি', 'Download failed'), 'err');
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
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />

            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]">
                  <QrCode className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[var(--text)]">
                    {tr('QR কোড ও স্ক্যানার', 'QR Code & Scanner')}
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    {C('siteName')} {tr('ডিজিটাল লেনদেন', 'Digital Payments')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tr('বন্ধ করুন', 'Close')}
                className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-2xl bg-[var(--bg)] p-1 mb-4">
              <button
                type="button"
                onClick={() => setTab('scanner')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                  tab === 'scanner'
                    ? 'bg-[var(--card)] text-[var(--p)] shadow-xs'
                    : 'text-[var(--muted)]'
                }`}
              >
                <ScanLine className="h-4 w-4" />
                <span>{tr('QR স্ক্যানার', 'QR Scanner')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('myqr')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                  tab === 'myqr'
                    ? 'bg-[var(--card)] text-[var(--p)] shadow-xs'
                    : 'text-[var(--muted)]'
                }`}
              >
                <QrCode className="h-4 w-4" />
                <span>{tr('আমার QR কোড', 'My QR Code')}</span>
              </button>
            </div>

            {tab === 'scanner' ? (
              <QrScannerPanel onClose={onClose} />
            ) : (
              <div className="flex flex-col items-center text-center">
                <div className="relative rounded-3xl bg-white p-3.5 shadow-md ring-1 ring-black/10">
                  <QrCodeCanvas value={qrPayload} size={188} color={primary} />
                </div>

                <div className="mt-3.5">
                  <div className="font-bold text-base text-[var(--text)]">{me?.name}</div>
                  <div className="font-num text-sm font-semibold text-[var(--p)] mt-0.5">
                    {me?.phone}
                  </div>
                  <div className="text-xs text-[var(--muted)] mt-1">
                    {tr('রেফার কোড:', 'Referral Code:')}{' '}
                    <span className="font-num font-semibold">{me?.refCode}</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => me?.phone && copyText(me.phone)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)]"
                  >
                    <Copy className="h-4 w-4" />
                    <span>{tr('নম্বর কপি', 'Copy Number')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    <Download className="h-4 w-4" />
                    <span>{tr('QR সেভ করুন', 'Save QR')}</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
