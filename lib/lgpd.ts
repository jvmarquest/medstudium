import { isLocalMode, supabase } from '../supabase';
import { loadExamStrategy, saveExamStrategy } from './examIntelligence';
import { syncLocalStorageToDiskNow } from './localDiskSync';
import { clearMockExams, loadMockExams, saveMockExams, type MockExamEntry } from './mockExams';
import {
  clearFocusSessions,
  loadFocusSessions,
  saveFocusSessions,
  type FocusSessionEntry,
} from './achievements';
import {
  clearLocalAccountData,
  exportLocalAccountData,
  importLocalAccountData,
  LOCAL_ADMIN_ID,
} from './localSupabase';

export const LEGAL_DOCS_VERSION = '2026-12-20';

export type ConsentSource = 'signup' | 'oauth' | 'settings' | 'checkout';

export interface RecordConsentInput {
  termsVersion?: string;
  privacyVersion?: string;
  source: ConsentSource;
  accepted?: boolean;
}

export interface LatestConsent {
  terms_version: string;
  privacy_version: string;
  accepted_at: string;
}

export interface ExportUserDataResult {
  data: Record<string, unknown>;
  filename: string;
}

export interface DeleteAccountResult {
  success: boolean;
  mode: 'online' | 'local';
  message?: string;
}

function buildExportFilename(): string {
  const stamp = new Date().toISOString().split('T')[0];
  return `medstudium-meus-dados-${stamp}.json`;
}

/**
 * Exporta todos os dados pessoais e de estudo do titular (LGPD Art. 18, II e V).
 * Disponível gratuitamente para todos os planos, em modo online e local.
 */
export async function exportUserData(): Promise<ExportUserDataResult> {
  const filename = buildExportFilename();

  if (isLocalMode) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const userId = session?.user?.id || LOCAL_ADMIN_ID;
    return {
      data: {
        backup_version: 2,
        ...exportLocalAccountData(userId),
        exam_strategy: loadExamStrategy(),
        mock_exams: loadMockExams(),
        focus_sessions: loadFocusSessions(),
      },
      filename,
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    throw new Error('Você precisa estar logado para exportar seus dados.');
  }

  const { data, error } = await supabase.functions.invoke('export-user-data', {
    body: {},
  });

  if (error) {
    throw new Error('Não foi possível exportar seus dados agora. Tente novamente em instantes.');
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Resposta inválida ao gerar exportação de dados.');
  }

  if ('error' in data && (data as any).error) {
    throw new Error(String((data as any).error));
  }

  return {
    data: {
      backup_version: 2,
      ...(data as Record<string, unknown>),
      exam_strategy: loadExamStrategy(),
      mock_exams: loadMockExams(),
      focus_sessions: loadFocusSessions(),
    },
    filename,
  };
}

export interface ImportBackupResult {
  themes: number;
  reviews: number;
  completedLessons: number;
  mockExams: number;
}

/**
 * Restaura um backup completo em JSON (aceita exportação LGPD ou snapshot de data/medstudium-db.json).
 */
export async function importFullBackup(raw: unknown): Promise<ImportBackupResult> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Arquivo de backup inválido. Selecione um JSON exportado pelo MedStudium.');
  }

  const obj = raw as Record<string, unknown>;
  const localDbCandidate =
    obj.localDb && typeof obj.localDb === 'object' && !Array.isArray(obj.localDb)
      ? (obj.localDb as Record<string, any>)
      : obj;

  const hasRecognizedSection =
    Array.isArray(localDbCandidate.themes) ||
    Array.isArray(localDbCandidate.reviews) ||
    Boolean(localDbCandidate.profile) ||
    Boolean(localDbCandidate.preferences) ||
    Boolean(obj.examStrategy) ||
    Boolean(obj.exam_strategy) ||
    Array.isArray(obj.mockExams) ||
    Array.isArray(obj.mock_exams) ||
    Array.isArray(obj.focusSessions) ||
    Array.isArray(obj.focus_sessions);

  if (!hasRecognizedSection) {
    throw new Error('O arquivo JSON não contém dados reconhecíveis do MedStudium.');
  }

  importLocalAccountData(localDbCandidate);

  const strategyRaw = (obj.examStrategy ?? obj.exam_strategy) as Record<string, any> | undefined;
  let completedLessons = 0;
  if (strategyRaw && typeof strategyRaw === 'object') {
    const savedStrategy = saveExamStrategy({
      selectedExams: strategyRaw.selectedExams,
      currentBlock: strategyRaw.currentBlock ?? 1,
      completedLessonIds: Array.isArray(strategyRaw.completedLessonIds)
        ? strategyRaw.completedLessonIds
        : [],
      lessonThemeLinks:
        strategyRaw.lessonThemeLinks && typeof strategyRaw.lessonThemeLinks === 'object'
          ? strategyRaw.lessonThemeLinks
          : {},
      targetAccuracy: strategyRaw.targetAccuracy === 80 ? 80 : 90,
    });
    completedLessons = savedStrategy.completedLessonIds.length;
  }

  const mockExamsRaw = (obj.mockExams ?? obj.mock_exams) as MockExamEntry[] | undefined;
  let mockExams = 0;
  if (Array.isArray(mockExamsRaw)) {
    const savedMocks = saveMockExams(mockExamsRaw);
    mockExams = savedMocks.length;
  }

  const focusSessionsRaw = (obj.focusSessions ?? obj.focus_sessions) as
    | FocusSessionEntry[]
    | undefined;
  if (Array.isArray(focusSessionsRaw)) {
    saveFocusSessions(focusSessionsRaw);
  }

  await syncLocalStorageToDiskNow();

  return {
    themes: Array.isArray(localDbCandidate.themes) ? localDbCandidate.themes.length : 0,
    reviews: Array.isArray(localDbCandidate.reviews) ? localDbCandidate.reviews.length : 0,
    completedLessons,
    mockExams,
  };
}

/**
 * Dispara download seguro de um objeto JSON no navegador.
 */
export function downloadJsonFile(data: unknown, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Download disponível apenas no navegador.');
  }

  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exclui definitivamente a conta e os dados pessoais do usuário (LGPD Art. 18, VI).
 * No Modo Local, limpa os dados do armazenamento local e encerra a sessão.
 */
export async function deleteUserAccount(): Promise<DeleteAccountResult> {
  if (isLocalMode) {
    try {
      await supabase.auth.signOut();
    } catch {
      // prossegue com limpeza local
    }
    clearMockExams();
    clearFocusSessions();
    clearLocalAccountData();
    return {
      success: true,
      mode: 'local',
      message: 'Dados locais removidos deste navegador.',
    };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    throw new Error('Você precisa estar logado para excluir sua conta.');
  }

  const { data, error } = await supabase.functions.invoke('delete-account', {
    body: { confirm: true },
  });

  if (error) {
    throw new Error('Não foi possível excluir sua conta agora. Tente novamente ou contate o suporte.');
  }

  if (!data || (typeof data === 'object' && 'success' in data && !(data as any).success)) {
    const serverMsg =
      data && typeof data === 'object' && 'error' in data && (data as any).error
        ? String((data as any).error)
        : 'Falha ao confirmar a exclusão da conta.';
    throw new Error(serverMsg);
  }

  clearMockExams();
  clearFocusSessions();

  try {
    await supabase.auth.signOut();
  } catch {
    // conta já foi removida no servidor
  }

  return {
    success: true,
    mode: 'online',
    message:
      'Conta excluída permanentemente. Registros obrigatórios por lei (fiscal/Marco Civil) podem ser mantidos pelo prazo legal mínimo.',
  };
}

/**
 * Registra evidência de consentimento/aceite dos Termos e Política de Privacidade (LGPD Art. 8º, §2º).
 */
export async function recordUserConsent(input: RecordConsentInput): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return;
  }

  const now = new Date().toISOString();
  const termsVersion = input.termsVersion || LEGAL_DOCS_VERSION;
  const privacyVersion = input.privacyVersion || LEGAL_DOCS_VERSION;
  const accepted = input.accepted !== false;

  const { error } = await supabase.from('user_consents').insert({
    user_id: session.user.id,
    terms_version: termsVersion,
    privacy_version: privacyVersion,
    source: input.source,
    accepted,
    accepted_at: now,
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 240) : null,
  });

  if (error) {
    console.warn('[LGPD] Não foi possível registrar consentimento no momento:', error.message);
  }
}

/**
 * Consulta o último aceite registrado para o usuário autenticado.
 */
export async function getLatestConsent(): Promise<LatestConsent | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return null;
  }

  const { data, error } = await supabase
    .from('user_consents')
    .select('terms_version, privacy_version, accepted_at')
    .eq('user_id', session.user.id)
    .eq('accepted', true)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    terms_version: String(data.terms_version),
    privacy_version: String(data.privacy_version),
    accepted_at: String(data.accepted_at),
  };
}
