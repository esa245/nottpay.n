'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Banknote,
  Camera,
  CameraOff,
  CheckCircle2,
  Copy,
  Download,
  Flashlight,
  FlashlightOff,
  ImageUp,
  Loader2,
  QrCode,
  RefreshCw,
  ScanLine,
  Share2,
  ShieldCheck,
  Smartphone,
  SwitchCamera,
  UserCheck,
  X,
} from 'lucide-react';
import {
  formatTk,
  getAdaptiveAmtClass,
  isAgentUser,
  isValidGlobalPhone,
  normalizePhoneId,
} from '@/lib/constants';
import type { RecipientLookup } from '@/lib/types';
import { useTelecom } from './TelecomContext';

interface TorchTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

interface TorchConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
}

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function QrCodeCanvas({
  value,
  size = 180,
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
            errorCorrectionLevel: 'H',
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
  amount?: number;
  note?: string;
}

function parseScannedQrPayload(rawText: string): ParsedQrData {
  const trimmed = rawText.trim();
  let phone = '';
  let appName = '';
  let refCode = '';
  let amount: number | undefined;
  let note = '';

  if (/^(?:nottpay|mytelecom):\/\//i.test(trimmed) || /^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const qPhone = parsed.searchParams.get('phone') || '';
      if (isValidGlobalPhone(qPhone)) {
        phone = normalizePhoneId(qPhone);
      }
      appName = parsed.searchParams.get('app') || '';
      refCode = parsed.searchParams.get('ref') || '';
      note = parsed.searchParams.get('note') || '';
      const qAmt = Number(parsed.searchParams.get('amount') || 0);
      if (Number.isFinite(qAmt) && qAmt > 0) {
        amount = Math.floor(qAmt);
      }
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
    amount,
    note: note || undefined,
  };
}

function QrScannerPanel({ onClose }: { onClose: () => void }) {
  const {
    uid,
    tr,
    setPrefillNumber,
    setPrefillAmount,
    navigate,
    copyText,
    toast,
    lookupUserByPhone,
  } = useTelecom();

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
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState(false);

  const [scanned, setScanned] = useState<ParsedQrData | null>(null);
  const [scannedLookup, setScannedLookup] = useState<{
    phone: string;
    found: RecipientLookup | null;
  } | null>(null);

  const [manualNumber, setManualNumber] = useState('');
  const [manualLookup, setManualLookup] = useState<{
    phone: string;
    found: RecipientLookup | null;
  } | null>(null);
  const [scanSession, setScanSession] = useState(0);

  const scannedPhone = scanned?.phone || '';
  const isResolvingScanned = Boolean(scannedPhone && scannedLookup?.phone !== scannedPhone);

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

  const cleanManualPhone = isValidGlobalPhone(manualNumber)
    ? normalizePhoneId(manualNumber)
    : '';
  useEffect(() => {
    if (!cleanManualPhone) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      lookupUserByPhone(cleanManualPhone).then((found) => {
        if (!cancelled) {
          setManualLookup({ phone: cleanManualPhone, found });
        }
      });
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanManualPhone, lookupUserByPhone]);

  const manualUser =
    cleanManualPhone && manualLookup?.phone === cleanManualPhone ? manualLookup.found : null;
  const isResolvingManual = Boolean(
    cleanManualPhone && manualLookup?.phone !== cleanManualPhone
  );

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
    setTorchSupported(false);
    setTorchOn(false);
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
          setTorchOn(false);
          setTorchSupported(false);
        }
        return Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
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

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
          try {
            const caps = videoTrack.getCapabilities() as TorchTrackCapabilities;
            setTorchSupported(Boolean(caps?.torch));
          } catch {
            setTorchSupported(false);
          }
        }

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
              if (ts - lastScanAt >= 140 && video.readyState >= video.HAVE_ENOUGH_DATA) {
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
                      inversionAttempts: 'attemptBoth',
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
  }, [cameraSupported, scanned, scanSession, facingMode, toast, tr]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const nextTorch = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: nextTorch } as TorchConstraintSet],
      });
      setTorchOn(nextTorch);
    } catch {
      toast(tr('ফ্ল্যাশলাইট চালু করা যায়নি', 'Flashlight unavailable on this device'), 'err');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setGalleryBusy(true);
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
      setGalleryBusy(false);
      URL.revokeObjectURL(objectUrl);
    }
  };

  const goWithNumber = (
    phone: string,
    target: '#/send' | '#/recharge' | '#/cashout',
    amount?: number
  ) => {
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
    setPrefillAmount(amount && amount > 0 ? String(amount) : '');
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
    const requestedAmtStr = scanned.amount ? formatTk(scanned.amount) : '';
    const isSelf = Boolean(scannedUser && scannedUser.id === uid);

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/12 to-emerald-500/5 p-4 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shadow-xs">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            {tr('QR কোড শনাক্ত হয়েছে', 'QR Code Detected')}
          </div>

          {scanned.phone ? (
            <div className="mt-2.5 space-y-1.5">
              {isResolvingScanned ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)]/80 border border-[var(--line)] px-3 py-1 text-[11px] font-semibold text-[var(--muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--p)]" />
                  <span>{tr('অ্যাকাউন্ট যাচাই হচ্ছে...', 'Verifying account...')}</span>
                </div>
              ) : scannedUser ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate max-w-[220px]">{scannedUser.name}</span>
                  {isSelf && (
                    <span className="text-[10px] opacity-80">
                      ({tr('আপনি', 'You')})
                    </span>
                  )}
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)]/90 border border-[var(--line)] px-3 py-1 text-[11px] font-semibold text-[var(--muted)]">
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{tr('সরাসরি মোবাইল নম্বর', 'Direct Phone Number')}</span>
                </div>
              )}

              <div className="font-num text-xl font-extrabold text-[var(--text)] [overflow-wrap:anywhere]">
                {scanned.phone}
              </div>

              {scanned.amount && scanned.amount > 0 && (
                <div className="mx-auto inline-flex flex-col items-center rounded-2xl border border-[var(--p)]/30 bg-[var(--card)] px-4 py-2 shadow-xs">
                  <span className="text-[10px] font-semibold text-[var(--muted)]">
                    {tr('অনুরোধকৃত পরিমাণ', 'Requested Amount')}
                  </span>
                  <span
                    className={`font-num ${getAdaptiveAmtClass(
                      requestedAmtStr,
                      'card'
                    )} font-extrabold text-[var(--p)]`}
                  >
                    {requestedAmtStr}
                  </span>
                </div>
              )}

              {(scanned.appName || scanned.refCode) && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-[11px] text-[var(--muted)]">
                  {scanned.appName && <span>{scanned.appName}</span>}
                  {scanned.appName && scanned.refCode && <span>·</span>}
                  {scanned.refCode && (
                    <span className="font-num">
                      {tr('রেফার:', 'Ref:')} {scanned.refCode}
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-2.5 break-all rounded-2xl bg-[var(--card)] p-3 text-xs text-[var(--text)] border border-[var(--line)] text-left font-num">
              {scanned.raw}
            </div>
          )}
        </div>

        {scanned.phone ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => goWithNumber(scanned.phone, '#/send', scanned.amount)}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-white shadow-sm transition-transform active:scale-[0.98]"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0" />
                <span>{tr('সেন্ড মানি', 'Send Money')}</span>
              </button>
              <button
                type="button"
                onClick={() => goWithNumber(scanned.phone, '#/recharge', scanned.amount)}
                className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--p)] bg-[var(--card)] text-xs font-bold text-[var(--p)] transition-colors hover:bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]"
              >
                <Smartphone className="h-4 w-4 shrink-0" />
                <span>{tr('রিচার্জ করুন', 'Recharge')}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => goWithNumber(scanned.phone, '#/cashout', scanned.amount)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
              >
                <Banknote className="h-4 w-4 shrink-0 text-[var(--p)]" />
                <span>{tr('ক্যাশ আউট', 'Cash Out')}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(scanned.phone)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
              >
                <Copy className="h-4 w-4 shrink-0" />
                <span>{tr('নম্বর কপি', 'Copy Number')}</span>
              </button>
            </div>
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
            setScannedLookup(null);
            setScanSession((s) => s + 1);
          }}
          className="inline-flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--card)] text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{tr('আবার স্ক্যান করুন', 'Scan Again')}</span>
        </button>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Camera Viewfinder */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-slate-950 aspect-[4/3] max-h-[248px] w-full flex items-center justify-center shadow-inner">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
        />

        {cameraActive && (
          <>
            {/* Top Camera Overlay Controls */}
            <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  aria-label={tr('ফ্ল্যাশলাইট', 'Toggle Flashlight')}
                  className={`flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-colors ${
                    torchOn
                      ? 'bg-amber-400 text-slate-950 shadow-md'
                      : 'bg-black/45 text-white hover:bg-black/65'
                  }`}
                >
                  {torchOn ? (
                    <Flashlight className="h-4 w-4" />
                  ) : (
                    <FlashlightOff className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                aria-label={tr('ক্যামেরা পরিবর্তন করুন', 'Switch Camera')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md hover:bg-black/65 transition-colors"
              >
                <SwitchCamera className="h-4 w-4" />
              </button>
            </div>

            {/* Scanning Reticle + Laser Line */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="relative h-40 w-40 rounded-2xl border border-white/25 overflow-hidden bg-white/[0.03]">
                <motion.div
                  animate={{ y: [8, 144, 8] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-x-2 h-0.5 rounded-full bg-[var(--p)] shadow-[0_0_12px_2px_var(--p)]"
                />
                <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-xl border-t-4 border-l-4 border-[var(--p)]" />
                <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-xl border-t-4 border-r-4 border-[var(--p)]" />
                <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-[var(--p)]" />
                <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-[var(--p)]" />
              </div>
              <div className="mt-2.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-xs">
                {tr('ফ্রেমের ভেতর QR কোড ধরুন', 'Align QR code inside the frame')}
              </div>
            </div>
          </>
        )}

        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-white/85">
            {cameraBusy ? (
              <>
                <Camera className="h-8 w-8 animate-pulse text-[var(--p)] mb-2" />
                <p className="text-xs font-medium">
                  {tr('ক্যামেরা চালু হচ্ছে...', 'Starting camera...')}
                </p>
              </>
            ) : (
              <>
                <CameraOff className="h-8 w-8 text-white/60 mb-2" />
                <p className="text-xs leading-relaxed max-w-[250px]">{cameraErrMsg}</p>
                {cameraSupported && (
                  <button
                    type="button"
                    onClick={() => setScanSession((s) => s + 1)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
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
        disabled={galleryBusy}
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_7%,var(--card))] px-4 text-xs font-bold text-[var(--p)] transition-colors hover:bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] disabled:opacity-60"
      >
        {galleryBusy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ImageUp className="h-4 w-4" />
        )}
        <span>
          {galleryBusy
            ? tr('QR ছবি স্ক্যান হচ্ছে...', 'Scanning QR image...')
            : tr('গ্যালারি থেকে QR ছবি স্ক্যান করুন', 'Scan QR Image from Gallery')}
        </span>
      </button>

      {/* Quick Number Input Fallback */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[var(--muted)]">
            {tr('অথবা নম্বর দিয়ে দ্রুত লেনদেন করুন', 'Or enter phone / account number directly')}
          </span>
          {cleanManualPhone && (
            <span className="text-[10px] font-semibold">
              {isResolvingManual ? (
                <span className="text-[var(--muted)]">{tr('যাচাই হচ্ছে...', 'Checking...')}</span>
              ) : manualUser ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <UserCheck className="h-3 w-3" />
                  <span className="truncate max-w-[120px]">{manualUser.name}</span>
                </span>
              ) : null}
            </span>
          )}
        </div>

        <input
          type="tel"
          maxLength={18}
          value={manualNumber}
          onChange={(e) => setManualNumber(e.target.value)}
          placeholder="+880... / 01XXXXXXXXX"
          className="font-num w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 text-xs sm:text-sm outline-none focus:border-[var(--p)]"
        />

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => goWithNumber(manualNumber, '#/send')}
            className="min-h-[38px] rounded-xl px-2 text-xs font-bold text-white whitespace-nowrap shadow-xs"
            style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
          >
            {tr('সেন্ড মানি', 'Send')}
          </button>
          <button
            type="button"
            onClick={() => goWithNumber(manualNumber, '#/recharge')}
            className="min-h-[38px] rounded-xl border border-[var(--p)] bg-[var(--card)] px-2 text-xs font-bold text-[var(--p)] whitespace-nowrap"
          >
            {tr('রিচার্জ', 'Top-Up')}
          </button>
          <button
            type="button"
            onClick={() => goWithNumber(manualNumber, '#/cashout')}
            className="min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2 text-xs font-bold text-[var(--text)] whitespace-nowrap hover:border-[var(--p)]"
          >
            {tr('ক্যাশ আউট', 'Cash Out')}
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
  const isClient = useIsClient();
  const [tab, setTab] = useState<'scanner' | 'myqr'>('scanner');
  const [requestAmount, setRequestAmount] = useState('');
  const [savingPng, setSavingPng] = useState(false);

  const isAgent = isAgentUser(me);
  const siteName = C('siteName') || 'Digital Wallet';
  const primary = C('primaryColor') || '#4f46e5';

  const parsedRequestAmt = useMemo(() => {
    const cleaned = Number(requestAmount);
    if (!Number.isFinite(cleaned) || cleaned <= 0) return 0;
    return Math.min(100000, Math.floor(cleaned));
  }, [requestAmount]);

  const qrPayload = useMemo(() => {
    const phone = me?.phone || '01700000000';
    const ref = me?.refCode || '';
    const params = new URLSearchParams({
      app: siteName,
      phone,
      ref,
    });
    if (parsedRequestAmt > 0) {
      params.set('amount', String(parsedRequestAmt));
    }
    return `nottpay://pay?${params.toString()}`;
  }, [me?.phone, me?.refCode, siteName, parsedRequestAmt]);

  const handleDownloadCard = async () => {
    setSavingPng(true);
    try {
      const QRCode = await import('qrcode');
      const safeDark = /^#[0-9a-fA-F]{6}$/.test(primary) ? primary : '#1d1f2b';

      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 420,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: safeDark, light: '#ffffff' },
      });

      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('qr_image_failed'));
        img.src = qrDataUrl;
      });

      const W = 640;
      const H = 840;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no_ctx');

      // Card outer background
      ctx.fillStyle = '#f4f6fb';
      ctx.fillRect(0, 0, W, H);

      // White card body
      ctx.fillStyle = '#ffffff';
      drawRoundedRectPath(ctx, 28, 28, W - 56, H - 56, 36);
      ctx.fill();

      // Gradient Header
      ctx.save();
      drawRoundedRectPath(ctx, 28, 28, W - 56, 178, 36);
      ctx.clip();
      const grad = ctx.createLinearGradient(28, 28, W - 28, 206);
      grad.addColorStop(0, safeDark);
      grad.addColorStop(1, '#7c3aed');
      ctx.fillStyle = grad;
      ctx.fillRect(28, 28, W - 56, 178);
      ctx.restore();

      // Header text
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '600 18px sans-serif';
      ctx.fillText('DIGITAL PAYMENT QR', W / 2, 76);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px sans-serif';
      ctx.fillText(siteName, W / 2, 122);

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(me?.name || 'Wallet User', W / 2, 162);

      // QR Frame
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 3;
      drawRoundedRectPath(ctx, (W - 390) / 2, 232, 390, 390, 28);
      ctx.fill();
      ctx.stroke();

      ctx.drawImage(qrImg, (W - 350) / 2, 252, 350, 350);

      // Details below QR
      ctx.fillStyle = '#111827';
      ctx.font = '800 30px sans-serif';
      ctx.fillText(me?.phone || '', W / 2, 672);

      if (parsedRequestAmt > 0) {
        ctx.fillStyle = safeDark;
        ctx.font = '700 24px sans-serif';
        ctx.fillText(`Amount: ${formatTk(parsedRequestAmt)}`, W / 2, 714);
      } else {
        ctx.fillStyle = '#6b7280';
        ctx.font = '600 20px sans-serif';
        ctx.fillText(
          me?.refCode ? `Ref Code: ${me.refCode}` : 'Scan to Pay Instantly',
          W / 2,
          714
        );
      }

      ctx.fillStyle = '#9ca3af';
      ctx.font = '500 16px sans-serif';
      ctx.fillText('Scan with app QR scanner to Send Money or Pay', W / 2, 766);

      const finalUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = finalUrl;
      link.download = `${siteName.replace(/\s+/g, '-')}-QR-${me?.phone || 'wallet'}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast(tr('QR কার্ড সেভ হয়েছে', 'QR card downloaded'), 'ok');
    } catch {
      toast(tr('ডাউনলোড করা যায়নি', 'Download failed'), 'err');
    } finally {
      setSavingPng(false);
    }
  };

  const handleShareQr = async () => {
    const shareText = parsedRequestAmt > 0
      ? tr(
          `${siteName} — ${me?.name || ''} (${me?.phone || ''}) কে ${formatTk(parsedRequestAmt)} পাঠান। QR কোড / নম্বর ব্যবহার করুন।`,
          `Pay ${formatTk(parsedRequestAmt)} to ${me?.name || ''} (${me?.phone || ''}) on ${siteName}.`
        )
      : tr(
          `${siteName} — ${me?.name || ''} (${me?.phone || ''}) এর পেমেন্ট নম্বর। রেফার কোড: ${me?.refCode || ''}`,
          `${siteName} payment details for ${me?.name || ''}: ${me?.phone || ''}`
        );

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${siteName} QR`,
          text: shareText,
        });
        return;
      } catch {
        // user dismissed or share unavailable -> fallback to copy
      }
    }
    copyText(me?.phone || shareText);
  };

  if (!isClient) return null;

  const userInitial = (me?.name || 'U').trim().charAt(0).toUpperCase();
  const formattedReqAmt = parsedRequestAmt > 0 ? formatTk(parsedRequestAmt) : '';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            {/* Sticky Header */}
            <div className="sticky top-0 z-10 bg-[var(--card)]/95 backdrop-blur-md px-5 pt-3 pb-3 border-b border-[var(--line)]/60">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--p)_14%,var(--card))] text-[var(--p)]">
                    <QrCode className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-[var(--text)] truncate">
                      {tr('QR কোড ও স্ক্যানার', 'QR Code & Scanner')}
                    </h3>
                    <p className="text-[11px] text-[var(--muted)] truncate">
                      {siteName} · {tr('তাৎক্ষণিক ডিজিটাল পেমেন্ট', 'Instant Digital Payments')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 shrink-0 flex items-center justify-center rounded-full bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Segmented Tabs */}
              <div className="grid grid-cols-2 rounded-2xl bg-[var(--bg)] p-1 mt-3 border border-[var(--line)]/60">
                <button
                  type="button"
                  onClick={() => setTab('scanner')}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                    tab === 'scanner'
                      ? 'bg-[var(--card)] text-[var(--p)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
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
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <QrCode className="h-4 w-4" />
                  <span>{tr('আমার QR কোড', 'My QR Code')}</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {tab === 'scanner' ? (
                <QrScannerPanel onClose={onClose} />
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  {/* Branded Digital Wallet Pay Card */}
                  <div className="overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--bg)] shadow-sm">
                    <div
                      className="px-4 py-3.5 text-white flex items-center justify-between gap-3"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--primary-dark, var(--p)), var(--p), var(--p2))',
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-sm font-extrabold text-white backdrop-blur-xs">
                          {userInitial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm truncate">
                              {me?.name || tr('ওয়ালেট ইউজার', 'Wallet User')}
                            </span>
                            {isAgent && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 shrink-0">
                                <ShieldCheck className="h-3 w-3" />
                                {tr('এজেন্ট', 'Agent')}
                              </span>
                            )}
                          </div>
                          <div className="font-num text-xs text-white/85 truncate">
                            {me?.phone}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-xl bg-white/15 px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase">
                        {siteName}
                      </span>
                    </div>

                    <div className="p-5 flex flex-col items-center text-center bg-gradient-to-b from-white/40 to-transparent dark:from-white/[0.02]">
                      <div className="relative rounded-3xl bg-white p-3.5 shadow-md ring-1 ring-black/8">
                        <QrCodeCanvas value={qrPayload} size={190} color={primary} />
                      </div>

                      {parsedRequestAmt > 0 && (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-[var(--p)]/25 bg-[var(--card)] px-3.5 py-1.5 shadow-xs">
                          <span className="text-[11px] font-semibold text-[var(--muted)]">
                            {tr('নির্ধারিত পরিমাণ:', 'Requested:')}
                          </span>
                          <span
                            className={`font-num ${getAdaptiveAmtClass(
                              formattedReqAmt,
                              'pill'
                            )} font-extrabold text-[var(--p)]`}
                          >
                            {formattedReqAmt}
                          </span>
                        </div>
                      )}

                      <div className="mt-3 text-xs text-[var(--muted)]">
                        {tr('রেফার কোড:', 'Referral Code:')}{' '}
                        <span className="font-num font-bold text-[var(--text)]">
                          {me?.refCode || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Optional Set Amount for Payment Request */}
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold text-[var(--muted)]">
                        {tr(
                          'নির্দিষ্ট টাকা সেট করুন (ঐচ্ছিক ৳)',
                          'Set Request Amount (Optional ৳)'
                        )}
                      </label>
                      {requestAmount && (
                        <button
                          type="button"
                          onClick={() => setRequestAmount('')}
                          className="text-[11px] font-bold text-[var(--p)] hover:underline"
                        >
                          {tr('মুছুন', 'Clear')}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={7}
                        value={requestAmount}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^0-9]/g, '');
                          const num = Number(digits || 0);
                          setRequestAmount(
                            digits ? String(Math.min(100000, num)) : ''
                          );
                        }}
                        placeholder={tr('উদাহরণ: 500', 'e.g. 500')}
                        className="font-num flex-1 min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs sm:text-sm outline-none focus:border-[var(--p)]"
                      />
                      <div className="flex items-center gap-1.5">
                        {[100, 500, 1000].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setRequestAmount(String(amt))}
                            className={`font-num min-h-[36px] rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                              parsedRequestAmt === amt
                                ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                                : 'border-[var(--line)] bg-[var(--card)] text-[var(--text)]'
                            }`}
                          >
                            {amt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => me?.phone && copyText(me.phone)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-2 text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
                    >
                      <Copy className="h-4 w-4 shrink-0" />
                      <span className="truncate">{tr('নম্বর কপি', 'Copy')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareQr}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--p)] bg-[var(--card)] px-2 text-xs font-bold text-[var(--p)] hover:bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] transition-colors"
                    >
                      <Share2 className="h-4 w-4 shrink-0" />
                      <span className="truncate">{tr('শেয়ার', 'Share')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPng}
                      onClick={handleDownloadCard}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-bold text-white shadow-sm disabled:opacity-60"
                      style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                    >
                      {savingPng ? (
                        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      ) : (
                        <Download className="h-4 w-4 shrink-0" />
                      )}
                      <span className="truncate">{tr('সেভ করুন', 'Save QR')}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
