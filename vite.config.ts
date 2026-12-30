import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'medstudium-db.json');
const DB_TMP_FILE = path.join(DATA_DIR, 'medstudium-db.json.tmp');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const MAX_BODY_BYTES = 10 * 1024 * 1024;
const MAX_DAILY_BACKUPS = 30;

interface DiskSnapshot {
  version: number;
  updatedAt: string;
  localDb: Record<string, unknown> | null;
  examStrategy: Record<string, unknown> | null;
  mockExams: unknown[] | null;
  skippedToday: Record<string, unknown> | null;
  focusSessions?: unknown[] | null;
}

function getLocalDateStamp(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

function createEmptySnapshot(): DiskSnapshot {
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

function computeStats(snapshot: DiskSnapshot) {
  const db = snapshot.localDb as Record<string, unknown> | null;
  const strategy = snapshot.examStrategy as Record<string, unknown> | null;

  const themes = Array.isArray(db?.themes) ? db.themes.length : 0;
  const reviews = Array.isArray(db?.reviews) ? db.reviews.length : 0;
  const completedLessons = Array.isArray(strategy?.completedLessonIds)
    ? strategy.completedLessonIds.length
    : 0;
  const mockExams = Array.isArray(snapshot.mockExams) ? snapshot.mockExams.length : 0;

  return { themes, reviews, completedLessons, mockExams };
}

function listBackupFiles(): string[] {
  ensureDirs();
  return fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse();
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDirs();
  const serialized = JSON.stringify(data, null, 2);
  const tmpPath = filePath === DB_FILE ? DB_TMP_FILE : `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function writeDailyBackup(snapshot: DiskSnapshot): void {
  ensureDirs();
  const backupFile = path.join(BACKUPS_DIR, `backup-${getLocalDateStamp()}.json`);
  writeJsonAtomic(backupFile, snapshot);

  const backups = listBackupFiles();
  for (const old of backups.slice(MAX_DAILY_BACKUPS)) {
    try {
      fs.unlinkSync(path.join(BACKUPS_DIR, old));
    } catch {
      // ignora erro ao limpar backup antigo
    }
  }
}

function isValidSnapshotObject(candidate: unknown): candidate is Partial<DiskSnapshot> {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false;
  }
  const obj = candidate as Record<string, unknown>;
  if (obj.localDb !== undefined && obj.localDb !== null && (typeof obj.localDb !== 'object' || Array.isArray(obj.localDb))) {
    return false;
  }
  if (obj.examStrategy !== undefined && obj.examStrategy !== null && (typeof obj.examStrategy !== 'object' || Array.isArray(obj.examStrategy))) {
    return false;
  }
  if (obj.mockExams !== undefined && obj.mockExams !== null && !Array.isArray(obj.mockExams)) {
    return false;
  }
  if (obj.skippedToday !== undefined && obj.skippedToday !== null && (typeof obj.skippedToday !== 'object' || Array.isArray(obj.skippedToday))) {
    return false;
  }
  if (obj.focusSessions !== undefined && obj.focusSessions !== null && !Array.isArray(obj.focusSessions)) {
    return false;
  }
  return true;
}

function normalizeSnapshot(raw: Partial<DiskSnapshot>): DiskSnapshot {
  return {
    version: 2,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : new Date().toISOString(),
    localDb: (raw.localDb as Record<string, unknown> | null) ?? null,
    examStrategy: (raw.examStrategy as Record<string, unknown> | null) ?? null,
    mockExams: (raw.mockExams as unknown[] | null) ?? null,
    skippedToday: (raw.skippedToday as Record<string, unknown> | null) ?? null,
    focusSessions: (raw.focusSessions as unknown[] | null) ?? null,
  };
}

function loadOrRecoverSnapshot(): { snapshot: DiskSnapshot; recoveredFromBackup: boolean } {
  ensureDirs();

  if (fs.existsSync(DB_FILE)) {
    try {
      const text = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(text);
      if (isValidSnapshotObject(parsed)) {
        return { snapshot: normalizeSnapshot(parsed), recoveredFromBackup: false };
      }
    } catch {
      // tenta recuperar do backup mais recente
    }

    const backups = listBackupFiles();
    for (const file of backups) {
      try {
        const text = fs.readFileSync(path.join(BACKUPS_DIR, file), 'utf8');
        const parsed = JSON.parse(text);
        if (isValidSnapshotObject(parsed)) {
          const recovered = normalizeSnapshot(parsed);
          writeJsonAtomic(DB_FILE, recovered);
          return { snapshot: recovered, recoveredFromBackup: true };
        }
      } catch {
        // tenta próximo backup
      }
    }
  }

  const initial = createEmptySnapshot();
  writeJsonAtomic(DB_FILE, initial);
  return { snapshot: initial, recoveredFromBackup: false };
}

function isLocalAddress(remoteAddress?: string): boolean {
  if (!remoteAddress) return false;
  return (
    remoteAddress === '127.0.0.1' ||
    remoteAddress === '::1' ||
    remoteAddress === '::ffff:127.0.0.1'
  );
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function attachLocalDbMiddleware(middlewares: {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}): void {
  middlewares.use((req, res, next) => {
    const rawUrl = (req.url || '').split('?')[0];
    if (rawUrl !== '/api/local-db' && rawUrl !== '/api/local-db/health') {
      next();
      return;
    }

    if (!isLocalAddress(req.socket.remoteAddress)) {
      sendJson(res, 403, { ok: false, error: 'Acesso permitido apenas em localhost.' });
      return;
    }

    if (rawUrl === '/api/local-db/health' && req.method === 'GET') {
      try {
        const { snapshot, recoveredFromBackup } = loadOrRecoverSnapshot();
        const stats = computeStats(snapshot);
        const backupsCount = listBackupFiles().length;
        sendJson(res, 200, {
          ok: true,
          dbPath: DB_FILE,
          backupsDir: BACKUPS_DIR,
          lastSavedAt: snapshot.updatedAt,
          backupsCount,
          recoveredFromBackup,
          stats,
        });
      } catch (err: any) {
        sendJson(res, 500, {
          ok: false,
          error: err?.message || 'Erro ao verificar integridade do banco local.',
        });
      }
      return;
    }

    if (rawUrl === '/api/local-db' && req.method === 'GET') {
      try {
        const { snapshot, recoveredFromBackup } = loadOrRecoverSnapshot();
        const stats = computeStats(snapshot);
        const hasUserData =
          stats.themes > 0 ||
          stats.reviews > 0 ||
          stats.completedLessons > 0 ||
          stats.mockExams > 0;
        sendJson(res, 200, {
          ok: true,
          snapshot,
          hasUserData,
          recoveredFromBackup,
          stats,
          backupsCount: listBackupFiles().length,
        });
      } catch (err: any) {
        sendJson(res, 500, {
          ok: false,
          error: err?.message || 'Erro ao carregar banco local.',
        });
      }
      return;
    }

    if (rawUrl === '/api/local-db' && req.method === 'POST') {
      readRequestBody(req)
        .then((body) => {
          const parsed = JSON.parse(body || '{}');
          if (!isValidSnapshotObject(parsed)) {
            sendJson(res, 400, { ok: false, error: 'Estrutura de snapshot inválida.' });
            return;
          }
          const snapshot: DiskSnapshot = normalizeSnapshot({
            ...parsed,
            updatedAt: new Date().toISOString(),
          });
          writeJsonAtomic(DB_FILE, snapshot);
          writeDailyBackup(snapshot);
          const stats = computeStats(snapshot);
          const backupsCount = listBackupFiles().length;
          sendJson(res, 200, {
            ok: true,
            updatedAt: snapshot.updatedAt,
            backupsCount,
            stats,
          });
        })
        .catch((err: any) => {
          if (err?.message === 'PAYLOAD_TOO_LARGE') {
            sendJson(res, 413, { ok: false, error: 'Payload excede limite de 10 MB.' });
            return;
          }
          sendJson(res, 400, {
            ok: false,
            error: err?.message || 'Falha ao salvar snapshot no disco.',
          });
        });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'Método não permitido.' });
  });
}

function localPersistencePlugin(): Plugin {
  return {
    name: 'medstudium-local-persistence',
    configureServer(server) {
      attachLocalDbMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachLocalDbMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(() => {
  return {
    server: {
      port: 3000,
      host: 'localhost',
    },
    plugins: [react(), localPersistencePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
