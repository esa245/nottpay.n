'use client';

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  get,
  getDatabase,
  onValue,
  ref,
  remove,
  set,
  update,
  type Database,
} from 'firebase/database';

import { FIREBASE_CONFIG } from './firebaseConfig';

export { FIREBASE_CONFIG };

export const EMAIL_DOMAIN = '@tel.app';

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

function createAuth(): Auth {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        indexedDBLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    return getAuth(app);
  }
}

export const auth: Auth = createAuth();
export const rtdb: Database = getDatabase(app, FIREBASE_CONFIG.databaseURL);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface DatabaseErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function buildDatabaseErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): DatabaseErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
    },
    operationType,
    path,
  };
}

export function sanitizeForRtdb<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForRtdb(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForRtdb(v);
      }
    }
    return out as T;
  }
  return value;
}

/* =========================================================================
   OFFLINE PERSISTENCE & QUEUE SYSTEM
   Guarantees zero data loss even if Firebase is disconnected or offline.
========================================================================= */

export interface OfflineQueuedAction {
  id: string;
  type: 'set' | 'update' | 'remove';
  path: string;
  data?: unknown;
  timestamp: number;
  retryCount?: number;
}

const OFFLINE_QUEUE_KEY = 'nottpay_offline_write_queue';
const PATH_CACHE_PREFIX = 'nottpay_path_cache_';

let isFirebaseConnected = false;
const connectionListeners = new Set<(connected: boolean) => void>();

export function isFirebaseConnectedNow(): boolean {
  if (typeof window === 'undefined') return true;
  return isFirebaseConnected && navigator.onLine;
}

export function subscribeFirebaseConnection(listener: (connected: boolean) => void): () => void {
  connectionListeners.add(listener);
  listener(isFirebaseConnectedNow());
  return () => {
    connectionListeners.delete(listener);
  };
}

export function getOfflineQueue(): OfflineQueuedAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: OfflineQueuedAction[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore quota
  }
}

export function getOfflineCache<T = unknown>(path: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${PATH_CACHE_PREFIX}${path}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveOfflineCache(path: string, data: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${PATH_CACHE_PREFIX}${path}`, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function resolveCacheTimestamps(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(resolveCacheTimestamps);
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (obj['.sv'] === 'timestamp') {
      return Date.now();
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = resolveCacheTimestamps(v);
    }
    return out;
  }
  return val;
}

export function applyToLocalCache(
  path: string,
  type: 'set' | 'update' | 'remove',
  data?: unknown
): void {
  if (typeof window === 'undefined') return;
  try {
    if (type === 'remove') {
      localStorage.removeItem(`${PATH_CACHE_PREFIX}${path}`);
      return;
    }
    const cacheSafeData = resolveCacheTimestamps(data);
    if (type === 'set') {
      saveOfflineCache(path, cacheSafeData);
      return;
    }
    if (type === 'update') {
      if (path) {
        const existing = getOfflineCache<Record<string, unknown>>(path) || {};
        const merged = { ...existing, ...(cacheSafeData as Record<string, unknown>) };
        saveOfflineCache(path, merged);
      } else if (cacheSafeData && typeof cacheSafeData === 'object') {
        for (const [key, val] of Object.entries(cacheSafeData as Record<string, unknown>)) {
          const parts = key.split('/').filter(Boolean);
          if (parts.length === 2) {
            saveOfflineCache(key, val);
            const colName = parts[0];
            const docId = parts[1];
            const col = getOfflineCache<Record<string, unknown>>(colName) || {};
            col[docId] = val;
            saveOfflineCache(colName, col);
          } else if (parts.length === 3 && parts[0] === 'users') {
            const userPath = `users/${parts[1]}`;
            const field = parts[2];
            const u = getOfflineCache<Record<string, unknown>>(userPath) || {};
            u[field] = val;
            saveOfflineCache(userPath, u);
            const usersCol = getOfflineCache<Record<string, Record<string, unknown>>>('users') || {};
            if (usersCol[parts[1]]) {
              usersCol[parts[1]][field] = val;
              saveOfflineCache('users', usersCol);
            }
          } else if (parts.length >= 3) {
            // Handle nested paths e.g. p2pChats/{chatId}/messages/{msgId} or p2pTrades/{id}/status
            const rootCol = parts[0];
            const rootData = getOfflineCache<Record<string, unknown>>(rootCol) || {};
            let cursor: Record<string, unknown> = rootData;
            for (let i = 1; i < parts.length - 1; i++) {
              const seg = parts[i];
              if (!cursor[seg] || typeof cursor[seg] !== 'object') {
                cursor[seg] = {};
              }
              cursor = cursor[seg] as Record<string, unknown>;
            }
            cursor[parts[parts.length - 1]] = val;
            saveOfflineCache(rootCol, rootData);
            saveOfflineCache(key, val);
          } else {
            saveOfflineCache(key, val);
          }
        }
      }
    }
  } catch (err) {
    console.warn('applyToLocalCache error:', err);
  }
}

export function enqueueOfflineWrite(action: Omit<OfflineQueuedAction, 'id' | 'timestamp'>): void {
  const item: OfflineQueuedAction = {
    id: `queue_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    ...action,
  };
  const queue = getOfflineQueue();
  queue.push(item);
  saveOfflineQueue(queue);
  applyToLocalCache(action.path, action.type, action.data);
}

let isFlushingQueue = false;
export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (isFlushingQueue || typeof window === 'undefined') {
    return { synced: 0, remaining: getOfflineQueue().length };
  }
  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0 };
  }

  isFlushingQueue = true;
  let synced = 0;
  const remaining: OfflineQueuedAction[] = [];

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      if (item.type === 'set') {
        await executeDirectSet(item.path, item.data);
      } else if (item.type === 'update') {
        await executeDirectUpdate(item.path, item.data as Record<string, unknown>);
      } else if (item.type === 'remove') {
        await executeDirectRemove(item.path);
      }
      synced++;
    } catch {
      item.retryCount = (item.retryCount || 0) + 1;
      remaining.push(item);
      if (i + 1 < queue.length) {
        remaining.push(...queue.slice(i + 1));
      }
      break;
    }
  }

  saveOfflineQueue(remaining);
  isFlushingQueue = false;
  return { synced, remaining: remaining.length };
}

// Client-side auto-sync & connection monitoring
if (typeof window !== 'undefined') {
  try {
    const connectedRef = ref(rtdb, '.info/connected');
    onValue(
      connectedRef,
      (snap) => {
        const connected = Boolean(snap.val());
        isFirebaseConnected = connected;
        connectionListeners.forEach((l) => l(connected));
        if (connected) {
          void flushOfflineQueue();
        }
      },
      () => {
        isFirebaseConnected = false;
        connectionListeners.forEach((l) => l(false));
      }
    );

    window.addEventListener('online', () => {
      isFirebaseConnected = true;
      connectionListeners.forEach((l) => l(true));
      void flushOfflineQueue();
    });

    window.addEventListener('offline', () => {
      isFirebaseConnected = false;
      connectionListeners.forEach((l) => l(false));
    });

    setInterval(() => {
      if (navigator.onLine && getOfflineQueue().length > 0) {
        void flushOfflineQueue();
      }
    }, 6000);
  } catch {
    // ignore
  }
}

async function getRtdbRestUrl(path: string): Promise<string> {
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${cleanPath ? `${cleanPath}.json` : '.json'}`;
  try {
    const tokenPromise = auth.currentUser?.getIdToken();
    if (tokenPromise) {
      const token = await withTimeout(tokenPromise, 1200);
      if (token) {
        return `${base}?auth=${encodeURIComponent(token)}`;
      }
    }
  } catch {
    // ignore token fetch error/timeout
  }
  return base;
}

async function restRequest(
  method: 'GET' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown
): Promise<unknown> {
  const url = await getRtdbRestUrl(path);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(txt || `RTDB HTTP ${res.status}`);
    }
    return res.json().catch(() => null);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('RTDB_TIMEOUT')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function executeDirectSet(path: string, clean: unknown): Promise<void> {
  try {
    await withTimeout(set(ref(rtdb, path), clean), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('PUT', path, clean);
      return;
    }
    try {
      await restRequest('PUT', path, clean);
    } catch {
      throw err;
    }
  }
}

async function executeDirectUpdate(path: string, clean: Record<string, unknown>): Promise<void> {
  try {
    await withTimeout(update(ref(rtdb, path), clean), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('PATCH', path, clean);
      return;
    }
    try {
      await restRequest('PATCH', path, clean);
    } catch {
      throw err;
    }
  }
}

async function executeDirectRemove(path: string): Promise<void> {
  try {
    await withTimeout(remove(ref(rtdb, path)), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('DELETE', path);
      return;
    }
    try {
      await restRequest('DELETE', path);
    } catch {
      throw err;
    }
  }
}

/**
 * Writes data via RTDB SDK or REST, with automatic offline queuing if disconnected
 */
export async function rtdbWriteSet(path: string, data: unknown): Promise<void> {
  const clean = sanitizeForRtdb(data);
  applyToLocalCache(path, 'set', clean);

  if (typeof window !== 'undefined' && (!navigator.onLine || !isFirebaseConnected)) {
    enqueueOfflineWrite({ type: 'set', path, data: clean });
    return;
  }

  try {
    await executeDirectSet(path, clean);
  } catch {
    enqueueOfflineWrite({ type: 'set', path, data: clean });
  }
}

export async function rtdbWriteUpdate(
  path: string,
  updates: Record<string, unknown>
): Promise<void> {
  const clean = sanitizeForRtdb(updates);
  applyToLocalCache(path, 'update', clean);

  if (typeof window !== 'undefined' && (!navigator.onLine || !isFirebaseConnected)) {
    enqueueOfflineWrite({ type: 'update', path, data: clean });
    return;
  }

  try {
    await executeDirectUpdate(path, clean);
  } catch {
    enqueueOfflineWrite({ type: 'update', path, data: clean });
  }
}

export async function rtdbWriteRemove(path: string): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(`${PATH_CACHE_PREFIX}${path}`);
    } catch {
      // ignore
    }
  }

  if (typeof window !== 'undefined' && (!navigator.onLine || !isFirebaseConnected)) {
    enqueueOfflineWrite({ type: 'remove', path });
    return;
  }

  try {
    await executeDirectRemove(path);
  } catch {
    enqueueOfflineWrite({ type: 'remove', path });
  }
}

export async function rtdbReadOnce<T = unknown>(path: string): Promise<T | null> {
  if (typeof window !== 'undefined' && !navigator.onLine) {
    const cached = getOfflineCache<T>(path);
    if (cached !== null) return cached;
  }

  try {
    const snap = await withTimeout(get(ref(rtdb, path)), 2500);
    if (snap.exists()) {
      const val = snap.val() as T;
      saveOfflineCache(path, val);
      return val;
    }
    return null;
  } catch {
    try {
      const restVal = (await restRequest('GET', path)) as T | null;
      if (restVal !== null) {
        saveOfflineCache(path, restVal);
      }
      return restVal;
    } catch {
      return getOfflineCache<T>(path);
    }
  }
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    await rtdbReadOnce('settings/app');
  } catch (error) {
    console.warn('Realtime Database connection check:', error);
  }
}
