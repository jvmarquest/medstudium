// Barramento leve de sincronização e notificação entre stores locais de estudo
// e a camada de nuvem (Supabase). ZERO imports externos para manter total
// compatibilidade com testes Node 24 (--experimental-strip-types).

export type StudyStoreMutation =
  | { store: 'examStrategy' | 'skippedToday'; type: 'save' | 'clear' }
  | { store: 'mockExams'; type: 'upsert'; entry: any }
  | { store: 'mockExams'; type: 'delete'; id: string }
  | { store: 'mockExams'; type: 'replaceAll'; entries: any[] }
  | { store: 'mockExams'; type: 'clear' }
  | { store: 'focusSessions'; type: 'upsert'; entry: any }
  | { store: 'focusSessions'; type: 'replaceAll'; entries: any[] }
  | { store: 'focusSessions'; type: 'clear' };

export type StudyCloudSyncHandler = (mutation: StudyStoreMutation) => void;
export type StudyStoreUpdateListener = () => void;

let cloudSyncHandler: StudyCloudSyncHandler | null = null;
let suppressDepth = 0;
const updateListeners = new Set<StudyStoreUpdateListener>();

function notifyListeners(): void {
  for (const listener of updateListeners) {
    try {
      listener();
    } catch (err) {
      console.warn('[StudySyncBus] Erro ao notificar listener:', err);
    }
  }
}

export function registerStudyCloudSyncHandler(fn: StudyCloudSyncHandler | null): void {
  cloudSyncHandler = fn;
}

export function runWithoutCloudSync<T>(fn: () => T): T {
  suppressDepth += 1;
  try {
    return fn();
  } finally {
    suppressDepth = Math.max(0, suppressDepth - 1);
  }
}

export function emitStudyMutation(mutation: StudyStoreMutation): void {
  if (suppressDepth > 0) return;

  if (cloudSyncHandler) {
    try {
      cloudSyncHandler(mutation);
    } catch (err) {
      console.warn('[StudySyncBus] Erro ao processar mutação de sync:', err);
    }
  }

  notifyListeners();
}

export function emitStudyHydrated(): void {
  notifyListeners();
}

export function subscribeStudyStoreUpdates(listener: StudyStoreUpdateListener): () => void {
  updateListeners.add(listener);
  return () => {
    updateListeners.delete(listener);
  };
}
