import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_EMAIL, FIREBASE_CONFIG } from '@/lib/firebaseConfig';
import type { AppSettings, OrderRecord, SmmServiceItem, UserProfile } from '@/lib/types';

interface VerifiedUser {
  uid: string;
  email: string;
  idToken: string;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  // IPv4 literal check
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  // IPv6 private/link-local
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
    return true;
  }
  return false;
}

function validateSmmApiUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function verifyFirebaseBearer(req: NextRequest): Promise<VerifiedUser | null> {
  const authHeader = req.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const idToken = match[1].trim();
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

async function rtdbGet<T>(path: string, idToken: string): Promise<T | null> {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${clean ? `${clean}.json` : '.json'}`;
  const res = await fetch(`${base}?auth=${encodeURIComponent(idToken)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return (await res.json()) as T | null;
}

async function rtdbPatch(path: string, updates: Record<string, unknown>, idToken: string): Promise<boolean> {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${clean ? `${clean}.json` : '.json'}`;
  const res = await fetch(`${base}?auth=${encodeURIComponent(idToken)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
    cache: 'no-store',
  });
  return res.ok;
}

async function callSmmProvider<T>(
  apiUrl: string,
  apiKey: string,
  params: Record<string, string | number>
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const body = new URLSearchParams();
  body.set('key', apiKey);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, String(v));
  }

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: body.toString(),
      cache: 'no-store',
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: `SMM প্যানেল থেকে সঠিক JSON রেসপন্স পাওয়া যায়নি (${res.status})` };
    }
    if (parsed && typeof parsed === 'object' && 'error' in parsed && (parsed as { error?: unknown }).error) {
      return { ok: false, error: String((parsed as { error: unknown }).error) };
    }
    if (!res.ok) {
      return { ok: false, error: `SMM API HTTP ${res.status}` };
    }
    return { ok: true, data: parsed as T };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'SMM সার্ভার সংযোগ ব্যর্থ' };
  }
}

async function resolveSmmConfig(idToken: string): Promise<{
  apiKey: string;
  apiUrl: string | null;
  usdRate: number;
  markupPercent: number;
  extraPer1k: number;
  missingReason?: 'missing_key' | 'missing_url' | 'invalid_url';
}> {
  const apiKey = (process.env.SMM_API_KEY || '').trim();
  const settings = await rtdbGet<AppSettings>('settings/app', idToken);
  const rawUrl = (process.env.SMM_API_URL || settings?.smmApiUrl || '').trim();
  const usdRate = Math.max(0.01, Number(settings?.smmUsdRate) || 120);
  const markupPercent = Math.max(0, Number(settings?.smmMarkupPercent) || 0);
  const hasExtraField = settings?.smmExtraPer1k !== undefined && settings?.smmExtraPer1k !== null;
  const extraPer1k = hasExtraField ? Math.max(0, Number(settings?.smmExtraPer1k) || 0) : 5;

  if (!apiKey) {
    return { apiKey: '', apiUrl: null, usdRate, markupPercent, extraPer1k, missingReason: 'missing_key' };
  }
  if (!rawUrl) {
    return { apiKey, apiUrl: null, usdRate, markupPercent, extraPer1k, missingReason: 'missing_url' };
  }
  const validUrl = validateSmmApiUrl(rawUrl);
  if (!validUrl) {
    return { apiKey, apiUrl: null, usdRate, markupPercent, extraPer1k, missingReason: 'invalid_url' };
  }
  return { apiKey, apiUrl: validUrl, usdRate, markupPercent, extraPer1k };
}

function mapRawServices(
  rawList: unknown,
  usdRate: number,
  markupPercent: number,
  extraPer1k: number
): SmmServiceItem[] {
  if (!Array.isArray(rawList)) return [];
  const mult = usdRate * (1 + markupPercent / 100);
  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const providerRate = Math.max(0, Number(item.rate) || 0);
      const bdtRate = Number((providerRate * mult + extraPer1k).toFixed(2));
      return {
        service: String(item.service ?? ''),
        name: String(item.name ?? 'SMM সার্ভিস'),
        category: String(item.category ?? 'General'),
        rate: bdtRate,
        providerRate,
        min: Math.max(1, Number(item.min) || 10),
        max: Math.max(1, Number(item.max) || 10000),
        refill: Boolean(item.refill),
        cancel: Boolean(item.cancel),
        dripfeed: Boolean(item.dripfeed),
        type: item.type ? String(item.type) : undefined,
      };
    })
    .filter((s) => s.service.length > 0 && s.rate > 0);
}

export async function GET(req: NextRequest) {
  const user = await verifyFirebaseBearer(req);
  if (!user) {
    return NextResponse.json({ error: 'অননুমোদিত অ্যাক্সেস — আগে লগইন করুন' }, { status: 401 });
  }

  const action = req.nextUrl.searchParams.get('action') || 'services';
  const cfg = await resolveSmmConfig(user.idToken);

  if (!cfg.apiUrl || !cfg.apiKey) {
    return NextResponse.json({
      configured: false,
      reason: cfg.missingReason || 'missing_url',
      services: [],
    });
  }

  if (action === 'provider_balance') {
    const profile = await rtdbGet<UserProfile>(`users/${user.uid}`, user.idToken);
    const isAdmin = user.email === ADMIN_EMAIL || profile?.role === 'admin';
    if (!isAdmin) {
      return NextResponse.json({ error: 'শুধুমাত্র এডমিন দেখতে পারবেন' }, { status: 403 });
    }
    const res = await callSmmProvider<{ balance?: string | number; currency?: string }>(
      cfg.apiUrl,
      cfg.apiKey,
      { action: 'balance' }
    );
    if (!res.ok) {
      return NextResponse.json({ configured: true, error: res.error }, { status: 502 });
    }
    return NextResponse.json({
      configured: true,
      balance: res.data?.balance ?? '0',
      currency: res.data?.currency ?? 'USD',
    });
  }

  if (action === 'status') {
    const orderId = (req.nextUrl.searchParams.get('orderId') || '').trim();
    if (!orderId) {
      return NextResponse.json({ error: 'অর্ডার আইডি দিন' }, { status: 400 });
    }
    const orderDoc = await rtdbGet<OrderRecord>(`orders/${orderId}`, user.idToken);
    if (!orderDoc || orderDoc.uid !== user.uid || !orderDoc.smmOrderId) {
      return NextResponse.json({ error: 'SMM অর্ডার পাওয়া যায়নি' }, { status: 404 });
    }

    const res = await callSmmProvider<{
      status?: string;
      start_count?: string;
      remains?: string;
      charge?: string;
    }>(cfg.apiUrl, cfg.apiKey, {
      action: 'status',
      order: orderDoc.smmOrderId,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error || 'স্ট্যাটাস পাওয়া যায়নি' }, { status: 502 });
    }

    const rawStatus = String(res.data?.status || 'Pending');
    const lower = rawStatus.toLowerCase();
    const mappedStatus =
      lower === 'completed'
        ? 'done'
        : lower === 'canceled' || lower === 'cancelled' || lower === 'refunded'
        ? 'rejected'
        : 'pending';

    await rtdbPatch(
      `orders/${orderId}`,
      {
        smmStatus: rawStatus,
        smmStartCount: res.data?.start_count ? String(res.data.start_count) : undefined,
        smmRemains: res.data?.remains ? String(res.data.remains) : undefined,
        status: mappedStatus,
      },
      user.idToken
    );

    return NextResponse.json({
      status: rawStatus,
      mappedStatus,
      startCount: res.data?.start_count || '0',
      remains: res.data?.remains || '0',
    });
  }

  // Default: fetch live services
  const res = await callSmmProvider<unknown[]>(cfg.apiUrl, cfg.apiKey, {
    action: 'services',
  });
  if (!res.ok) {
    return NextResponse.json({ configured: true, error: res.error, services: [] }, { status: 502 });
  }
  const services = mapRawServices(res.data, cfg.usdRate, cfg.markupPercent, cfg.extraPer1k);
  return NextResponse.json({
    configured: true,
    services,
    syncedAt: Date.now(),
  });
}

export async function POST(req: NextRequest) {
  const user = await verifyFirebaseBearer(req);
  if (!user) {
    return NextResponse.json({ error: 'অননুমোদিত অ্যাক্সেস — আগে লগইন করুন' }, { status: 401 });
  }

  let body: { serviceId?: string; link?: string; quantity?: number };
  try {
    body = (await req.json()) as { serviceId?: string; link?: string; quantity?: number };
  } catch {
    return NextResponse.json({ error: 'সঠিক JSON ডাটা পাঠান' }, { status: 400 });
  }

  const serviceId = String(body.serviceId || '').trim();
  const link = String(body.link || '').trim().slice(0, 300);
  const quantity = Math.floor(Number(body.quantity) || 0);

  if (!serviceId) {
    return NextResponse.json({ error: 'সার্ভিস নির্বাচন করুন' }, { status: 400 });
  }
  if (!link || /\s/.test(link) || /^javascript:/i.test(link)) {
    return NextResponse.json({ error: 'সঠিক প্রোফাইল বা পোস্ট লিংক দিন' }, { status: 400 });
  }
  if (!(quantity > 0)) {
    return NextResponse.json({ error: 'সঠিক পরিমাণ (Quantity) দিন' }, { status: 400 });
  }

  const cfg = await resolveSmmConfig(user.idToken);
  if (!cfg.apiUrl || !cfg.apiKey) {
    return NextResponse.json(
      { error: 'SMM API এখনো কনফিগার করা হয়নি — এডমিন সেটিংস থেকে API URL ও Secrets-এ API Key দিন' },
      { status: 400 }
    );
  }

  // Verify service & authoritative server-side price
  const servicesRes = await callSmmProvider<unknown[]>(cfg.apiUrl, cfg.apiKey, {
    action: 'services',
  });
  if (!servicesRes.ok) {
    return NextResponse.json({ error: servicesRes.error || 'সার্ভিস লোড ব্যর্থ' }, { status: 502 });
  }
  const services = mapRawServices(servicesRes.data, cfg.usdRate, cfg.markupPercent, cfg.extraPer1k);
  const targetSvc = services.find((s) => s.service === serviceId);
  if (!targetSvc) {
    return NextResponse.json({ error: 'নির্বাচিত SMM সার্ভিসটি পাওয়া যায়নি' }, { status: 404 });
  }
  if (quantity < targetSvc.min || quantity > targetSvc.max) {
    return NextResponse.json(
      { error: `পরিমাণ ${targetSvc.min} থেকে ${targetSvc.max}-এর মধ্যে হতে হবে` },
      { status: 400 }
    );
  }

  const totalCost = Math.max(1, Number(((targetSvc.rate * quantity) / 1000).toFixed(2)));

  // Check user's RTDB wallet balance
  const profile = await rtdbGet<UserProfile>(`users/${user.uid}`, user.idToken);
  if (!profile) {
    return NextResponse.json({ error: 'ইউজার প্রোফাইল পাওয়া যায়নি' }, { status: 404 });
  }
  if (profile.blocked) {
    return NextResponse.json({ error: 'আপনার অ্যাকাউন্ট ব্লক করা আছে' }, { status: 403 });
  }

  const mainBal = Number(profile.balance) || 0;
  const bonusBal = Number(profile.bonus) || 0;
  if (mainBal + bonusBal < totalCost) {
    return NextResponse.json(
      { error: `পর্যাপ্ত ব্যালেন্স নেই (প্রয়োজন ৳${totalCost})। আগে অ্যাড মানি করুন।` },
      { status: 400 }
    );
  }

  const useBonus = Number(Math.min(bonusBal, totalCost).toFixed(2));
  const useMain = Number((totalCost - useBonus).toFixed(2));
  const orderId = `smm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const deducted = await rtdbPatch(
    '',
    {
      [`users/${user.uid}/balance`]: Number((mainBal - useMain).toFixed(2)),
      [`users/${user.uid}/bonus`]: Number((bonusBal - useBonus).toFixed(2)),
      [`users/${user.uid}/lastTx`]: orderId,
      [`users/${user.uid}/lastActiveAt`]: Date.now(),
      [`users/${user.uid}/activityCount`]: (Number(profile.activityCount) || 0) + 1,
      [`orders/${orderId}`]: {
        uid: user.uid,
        type: 'service',
        sub: 'smm',
        title: `SMM: ${targetSvc.name.slice(0, 100)}`,
        number: link,
        amount: totalCost,
        fee: 0,
        total: totalCost,
        paidBonus: useBonus,
        paidMain: useMain,
        smmServiceId: targetSvc.service,
        smmQuantity: quantity,
        smmStatus: 'Submitting',
        status: 'pending',
        createdAt: Date.now(),
      },
    },
    user.idToken
  );

  if (!deducted) {
    return NextResponse.json({ error: 'ব্যালেন্স কাটতে সমস্যা হয়েছে' }, { status: 500 });
  }

  // Place real order on SMM Provider API
  const addRes = await callSmmProvider<{ order?: string | number }>(cfg.apiUrl, cfg.apiKey, {
    action: 'add',
    service: targetSvc.service,
    link,
    quantity,
  });

  if (!addRes.ok || !addRes.data?.order) {
    // Refund user cleanly on provider error
    await rtdbPatch(
      '',
      {
        [`users/${user.uid}/balance`]: mainBal,
        [`users/${user.uid}/bonus`]: bonusBal,
        [`orders/${orderId}/status`]: 'rejected',
        [`orders/${orderId}/smmStatus`]: addRes.error || 'Failed',
      },
      user.idToken
    );
    return NextResponse.json(
      { error: addRes.error || 'SMM অর্ডার প্রসেস করা যায়নি — টাকা ফেরত দেওয়া হয়েছে' },
      { status: 502 }
    );
  }

  const smmOrderId = String(addRes.data.order);
  await rtdbPatch(
    `orders/${orderId}`,
    {
      smmOrderId,
      smmStatus: 'Pending',
    },
    user.idToken
  );

  return NextResponse.json({
    ok: true,
    orderId,
    smmOrderId,
    totalCost,
    newBalance: Number((mainBal - useMain + (bonusBal - useBonus)).toFixed(2)),
  });
}
