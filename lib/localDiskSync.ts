// Sincronização automática bidirecional entre localStorage e o banco em disco
// servido localmente pelo Vite (data/medstudium-db.json + backups diários).
// Zero dependências externas para manter compatibilidade com Node 24.

export const MANAGED_STORAGE_KEYS = {
  localDb: 'medstudium_local_db_v1',
  examStrategy: 'medstudium_exam_strategy_v2',
  mockExams: 'medstudium_mock_exams_v1',
  skippedToday: 'medstudium_skipped_today_v1',
  focusSessions: 'medstudium_focus_sessions_v1',
} as const;

export interface DiskSnapshot {
  version: number;
  updatedAt: string;
  localDb: Record<string, unknown> | null;
  examStrategy: Record<string, unknown> | null;
  mockExams: unknown[] | null;
  skippedToday: Record<string, unknown> | null;
  focusSessions?: unknown[] | null;
}

export interface DiskStats {
  themes: number;
  reviews: number;
  completedLessons: number;
  mockExams: number;
}

export interface DiskHealthInfo {
  ok: boolean;
  connected: boolean;
  dbPath?: string;
  backupsDir?: string;
  lastSavedAt?: string;
  backupsCount?: number;
  recoveredFromBackup?: boolean;
  stats?: DiskStats;
  error?: string;
}

let syncTimer: number | null = null;
let hasPendingSync = false;
let beaconRegistered = false;
let diskSyncEnabled = false;

function hasBrowserStorage(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function buildSnapshotFromLocalStorage(): DiskSnapshot {
  if (!hasBrowserStorage()) {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      localDb: null,
      examStrategy: null,
      mockExams: null,
      skippedToday: null,
      focusSessions: null,
    };
  }

  return {
    version: 2,
    updatedAt: new Date().toISOString(),
    localDb: safeParseJson<Record<string, unknown>>(
      window.localStorage.getItem(MANAGED_STORAGE_KEYS.localDb)
    ),
    examStrategy: safeParseJson<Record<string, unknown>>(
      window.localStorage.getItem(MANAGED_STORAGE_KEYS.examStrategy)
    ),
    mockExams: safeParseJson<unknown[]>(
      window.localStorage.getItem(MANAGED_STORAGE_KEYS.mockExams)
    ),
    skippedToday: safeParseJson<Record<string, unknown>>(
      window.localStorage.getItem(MANAGED_STORAGE_KEYS.skippedToday)
    ),
    focusSessions: safeParseJson<unknown[]>(
      window.localStorage.getItem(MANAGED_STORAGE_KEYS.focusSessions)
    ),
  };
}

function computeStatsFromSnapshot(snapshot: DiskSnapshot): DiskStats {
  const db = snapshot.localDb as Record<string, unknown> | null;
  const strategy = snapshot.examStrategy as Record<string, unknown> | null;
  return {
    themes: Array.isArray(db?.themes) ? db.themes.length : 0,
    reviews: Array.isArray(db?.reviews) ? db.reviews.length : 0,
    completedLessons: Array.isArray(strategy?.completedLessonIds)
      ? strategy.completedLessonIds.length
      : 0,
    mockExams: Array.isArray(snapshot.mockExams) ? snapshot.mockExams.length : 0,
  };
}

function hasAnyData(stats: DiskStats): boolean {
  return (
    stats.themes > 0 ||
    stats.reviews > 0 ||
    stats.completedLessons > 0 ||
    stats.mockExams > 0
  );
}

function applySnapshotToLocalStorage(snapshot: DiskSnapshot): void {
  if (!hasBrowserStorage()) return;
  if (snapshot.localDb && typeof snapshot.localDb === 'object') {
    window.localStorage.setItem(
      MANAGED_STORAGE_KEYS.localDb,
      JSON.stringify(snapshot.localDb)
    );
  }
  if (snapshot.examStrategy && typeof snapshot.examStrategy === 'object') {
    window.localStorage.setItem(
      MANAGED_STORAGE_KEYS.examStrategy,
      JSON.stringify(snapshot.examStrategy)
    );
  }
  if (Array.isArray(snapshot.mockExams)) {
    window.localStorage.setItem(
      MANAGED_STORAGE_KEYS.mockExams,
      JSON.stringify(snapshot.mockExams)
    );
  }
  if (snapshot.skippedToday && typeof snapshot.skippedToday === 'object') {
    window.localStorage.setItem(
      MANAGED_STORAGE_KEYS.skippedToday,
      JSON.stringify(snapshot.skippedToday)
    );
  }
  if (Array.isArray(snapshot.focusSessions)) {
    window.localStorage.setItem(
      MANAGED_STORAGE_KEYS.focusSessions,
      JSON.stringify(snapshot.focusSessions)
    );
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 1500
): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

function registerFlushListeners(): void {
  if (beaconRegistered || typeof window === 'undefined') return;
  beaconRegistered = true;

  const flushBeacon = () => {
    if (!hasPendingSync || !diskSyncEnabled) return;
    try {
      const payload = JSON.stringify(buildSnapshotFromLocalStorage());
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/local-db', blob);
        hasPendingSync = false;
      }
    } catch {
      // ignora erro ao descarregar no fechamento da aba
    }
  };

  window.addEventListener('pagehide', flushBeacon);
  window.addEventListener('beforeunload', flushBeacon);
}

/**
 * Envia imediatamente o estado atual do localStorage para data/medstudium-db.json.
 */
export async function syncLocalStorageToDiskNow(): Promise<boolean> {
  if (!hasBrowserStorage()) return false;
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }

  try {
    const payload = buildSnapshotFromLocalStorage();
    const res = await fetchWithTimeout(
      '/api/local-db',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      2500
    );
    if (!res.ok) return false;
    hasPendingSync = false;
    diskSyncEnabled = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Notifica que houve alteração em uma das lojas locais e agenda flush em disco (debounce 250ms).
 * No-op seguro em ambiente Node sem window.
 */
export function notifyLocalDiskChange(): void {
  if (!hasBrowserStorage()) return;
  hasPendingSync = true;
  if (!diskSyncEnabled) return;

  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
  }
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    void syncLocalStorageToDiskNow();
  }, 250);
}

/**
 * Hidrata o localStorage a partir do banco em disco na inicialização do app.
 * Se o navegador tiver dados e o disco estiver vazio, sincroniza do navegador para o disco.
 */
export async function hydrateLocalDiskStorage(): Promise<{
  hydratedFromDisk: boolean;
  connected: boolean;
}> {
  if (!hasBrowserStorage()) {
    return { hydratedFromDisk: false, connected: false };
  }

  registerFlushListeners();

  try {
    const res = await fetchWithTimeout('/api/local-db', { method: 'GET' }, 1500);
    if (!res.ok) {
      return { hydratedFromDisk: false, connected: false };
    }
    const json = (await res.json()) as {
      ok?: boolean;
      snapshot?: DiskSnapshot;
      hasUserData?: boolean;
    };
    if (!json?.ok || !json.snapshot) {
      return { hydratedFromDisk: false, connected: false };
    }

    diskSyncEnabled = true;

    const browserSnapshot = buildSnapshotFromLocalStorage();
    const browserHasData = hasAnyData(computeStatsFromSnapshot(browserSnapshot));
    const diskHasData = Boolean(json.hasUserData);

    const browserEmpty =
      !browserSnapshot.localDb &&
      !browserSnapshot.examStrategy &&
      !browserSnapshot.mockExams;

    if (diskHasData || (browserEmpty && (json.snapshot.localDb || json.snapshot.examStrategy || json.snapshot.mockExams))) {
      applySnapshotToLocalStorage(json.snapshot);
      return { hydratedFromDisk: true, connected: true };
    }

    if (browserHasData && !diskHasData) {
      await syncLocalStorageToDiskNow();
    } else if (!diskHasData && !json.snapshot.localDb && browserSnapshot.localDb) {
      await syncLocalStorageToDiskNow();
    }

    return { hydratedFromDisk: false, connected: true };
  } catch {
    return { hydratedFromDisk: false, connected: false };
  }
}

/**
 * Consulta a integridade atual do banco em disco local.
 */
export async function fetchDiskHealth(): Promise<DiskHealthInfo> {
  if (!hasBrowserStorage()) {
    return { ok: false, connected: false, error: 'Disponível apenas no navegador.' };
  }

  try {
    const res = await fetchWithTimeout('/api/local-db/health', { method: 'GET' }, 2000);
    if (!res.ok) {
      return {
        ok: false,
        connected: false,
        error: 'API de banco local indisponível nesta sessão.',
      };
    }
    const data = await res.json();
    return {
      ok: Boolean(data?.ok),
      connected: true,
      dbPath: data?.dbPath,
      backupsDir: data?.backupsDir,
      lastSavedAt: data?.lastSavedAt,
      backupsCount: typeof data?.backupsCount === 'number' ? data.backupsCount : 0,
      recoveredFromBackup: Boolean(data?.recoveredFromBackup),
      stats: data?.stats,
    };
  } catch {
    return {
      ok: false,
      connected: false,
      error: 'Servidor local de persistência não respondeu.',
    };
  }
}
