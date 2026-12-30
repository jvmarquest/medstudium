import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, isLocalMode } from '../supabase';
import { View } from '../types';
import { Navbar, Header } from '../components/Layout';
import { PageLayout } from '../components/PageLayout';
import { useUser } from '../contexts/UserContext';
import { ModalBase } from '../components/ModalBase';
import { useToast } from '../components/Toast';
import { exportUserData, downloadJsonFile, deleteUserAccount, importFullBackup } from '../lib/lgpd';
import { fetchDiskHealth, syncLocalStorageToDiskNow, type DiskHealthInfo } from '../lib/localDiskSync';
import {
  ALL_EXAMS,
  clearExamStrategy,
  loadExamStrategy,
  MAX_DAILY_QUESTION_GOAL,
  MIN_DAILY_QUESTION_GOAL,
  resolveExamCalendar,
  sanitizeDailyQuestionGoal,
  saveExamStrategy,
  type ExamId,
} from '../lib/examIntelligence';
import { clearCloudStudyData } from '../lib/cloudStudySync';
import { clearMockExams } from '../lib/mockExams';
import { clearFocusSessions } from '../lib/achievements';
import { clearSkippedLessonsToday } from '../lib/guidedStudy';
import { subscribeStudyStoreUpdates } from '../lib/studySyncBus';

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onHistory: () => void;
}

const MAX_SPECIALTIES = 20;
const MAX_SPECIALTY_LENGTH = 50;

const Settings: React.FC<Props> = ({ onNavigate, isDarkMode, onToggleTheme, onHistory }) => {
  const { profile, dataVersion, refreshProfile, refreshUserData } = useUser();
  const { showToast } = useToast();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [tempName, setTempName] = useState('');
  const [loading, setLoading] = useState(false);

  const [strategyState, setStrategyState] = useState(() => loadExamStrategy());
  const [dailyGoalDraft, setDailyGoalDraft] = useState(() =>
    String(loadExamStrategy().dailyQuestionGoal)
  );
  const fullCalendar = useMemo(() => resolveExamCalendar(ALL_EXAMS), []);
  const selectedCalendar = useMemo(
    () => resolveExamCalendar(strategyState.selectedExams),
    [strategyState.selectedExams]
  );

  useEffect(() => {
    const sync = () => {
      const next = loadExamStrategy();
      setStrategyState(next);
      setDailyGoalDraft(String(next.dailyQuestionGoal));
    };
    sync();
    return subscribeStudyStoreUpdates(sync);
  }, [dataVersion]);

  const handleSaveDailyGoal = (rawValue: number | string) => {
    const sanitized = sanitizeDailyQuestionGoal(rawValue);
    const nextState = saveExamStrategy({ ...strategyState, dailyQuestionGoal: sanitized });
    setStrategyState(nextState);
    setDailyGoalDraft(String(sanitized));
    showToast(`Meta diária atualizada para ${sanitized} questões/dia!`, 'success');
  };

  const handleToggleTargetExam = async (examId: ExamId) => {
    const current = strategyState.selectedExams;
    if (current.includes(examId) && current.length === 1) {
      showToast('Mantenha pelo menos 1 prova-alvo selecionada.', 'warning');
      return;
    }
    const nextExams = current.includes(examId)
      ? current.filter((e) => e !== examId)
      : [...current, examId];
    const nextCalendar = resolveExamCalendar(nextExams);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      showToast('Sessão expirada. Faça login novamente.', 'error');
      return;
    }

    const { error: prefsError } = await supabase
      .from('user_preferences')
      .update({ data_prova: nextCalendar.primaryExamDate })
      .eq('user_id', user.id);

    if (prefsError) {
      showToast('Erro ao atualizar data da prova. Tente novamente.', 'error');
      return;
    }

    const nextState = saveExamStrategy({ ...strategyState, selectedExams: nextExams });
    setStrategyState(nextState);
    await refreshProfile();
    showToast(
      `Provas-alvo atualizadas! Próxima data: ${new Date(`${nextCalendar.primaryExamDate}T00:00:00`).toLocaleDateString('pt-BR')} (${nextCalendar.primaryExam.examId}).`,
      'success'
    );
  };

  const [specialties, setSpecialties] = useState<string[]>([]);
  const [newSpecialty, setNewSpecialty] = useState('');
  const [addingSpec, setAddingSpec] = useState(false);
  const [specialtyToRemove, setSpecialtyToRemove] = useState<string | null>(null);

  const [isResetting, setIsResetting] = useState(false);

  // LGPD states
  const [exportingData, setExportingData] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Banco local em disco & Restauração de backup
  const [diskHealth, setDiskHealth] = useState<DiskHealthInfo | null>(null);
  const [checkingDisk, setCheckingDisk] = useState(false);
  const [syncingDisk, setSyncingDisk] = useState(false);
  const [pendingBackupData, setPendingBackupData] = useState<Record<string, unknown> | null>(null);
  const [pendingBackupName, setPendingBackupName] = useState('');
  const [restoringBackup, setRestoringBackup] = useState(false);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDiskHealth = async () => {
    if (!isLocalMode) return;
    setCheckingDisk(true);
    try {
      const info = await fetchDiskHealth();
      setDiskHealth(info);
    } finally {
      setCheckingDisk(false);
    }
  };

  useEffect(() => {
    if (isLocalMode) {
      void loadDiskHealth();
    }
  }, []);

  const handleManualDiskSync = async () => {
    setSyncingDisk(true);
    try {
      const ok = await syncLocalStorageToDiskNow();
      await loadDiskHealth();
      if (ok) {
        showToast('Banco local salvo e backup diário atualizado com sucesso!', 'success');
      } else {
        showToast('Não foi possível salvar no disco agora. Verifique se o servidor local está rodando.', 'error');
      }
    } finally {
      setSyncingDisk(false);
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        showToast('Arquivo JSON inválido. Selecione um backup do MedStudium.', 'error');
        return;
      }
      setPendingBackupData(parsed as Record<string, unknown>);
      setPendingBackupName(file.name);
    } catch {
      showToast('Não foi possível ler o arquivo selecionado. Confirme se é um JSON válido.', 'error');
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingBackupData) return;
    setRestoringBackup(true);
    try {
      const stats = await importFullBackup(pendingBackupData);
      setStrategyState(loadExamStrategy());
      await refreshUserData();
      await loadDiskHealth();
      setPendingBackupData(null);
      setPendingBackupName('');
      showToast(
        `Backup restaurado! (${stats.themes} temas, ${stats.reviews} revisões, ${stats.completedLessons} aulas, ${stats.mockExams} simulados).`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Erro ao restaurar backup.', 'error');
    } finally {
      setRestoringBackup(false);
    }
  };

  useEffect(() => {
    if (profile?.nome) {
      setDisplayName(profile.nome);
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user?.user_metadata?.full_name) {
          setDisplayName(session.user.user_metadata.full_name);
        }
      });
    }
  }, [profile]);

  useEffect(() => {
    if (profile?.especialidades) {
      setSpecialties(profile.especialidades);
    }
  }, [profile]);

  const handleEditProfile = () => {
    setTempName(displayName);
    setIsEditingProfile(true);
  };

  const handleAddSpecialty = async () => {
    const cleanSpec = newSpecialty.trim();
    if (!cleanSpec) return;

    if (cleanSpec.length > MAX_SPECIALTY_LENGTH) {
      showToast(`Use no máximo ${MAX_SPECIALTY_LENGTH} caracteres para o nome da área.`, 'warning');
      return;
    }

    if (specialties.length >= MAX_SPECIALTIES) {
      showToast(`Limite máximo de ${MAX_SPECIALTIES} grandes áreas atingido.`, 'warning');
      return;
    }

    if (specialties.some((s) => s.toLowerCase() === cleanSpec.toLowerCase())) {
      showToast('Esta grande área já existe.', 'warning');
      return;
    }

    setAddingSpec(true);
    const previous = specialties;
    const updatedSpecialties = [...specialties, cleanSpec];
    setSpecialties(updatedSpecialties);
    setNewSpecialty('');

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from('user_preferences')
        .update({ especialidades: updatedSpecialties })
        .eq('user_id', user.id);

      if (error) {
        showToast('Erro ao salvar grande área.', 'error');
        setSpecialties(previous);
      } else {
        await refreshProfile();
        showToast('Grande área adicionada.', 'success');
      }
    }
    setAddingSpec(false);
  };

  const executeRemoveSpecialty = async () => {
    if (!specialtyToRemove) return;
    const specToRemove = specialtyToRemove;
    setSpecialtyToRemove(null);

    const previous = specialties;
    const updatedSpecialties = specialties.filter((s) => s !== specToRemove);
    setSpecialties(updatedSpecialties);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from('user_preferences')
        .update({ especialidades: updatedSpecialties })
        .eq('user_id', user.id);

      if (error) {
        showToast('Erro ao remover grande área.', 'error');
        setSpecialties(previous);
      } else {
        await refreshProfile();
        showToast('Grande área removida.', 'info');
      }
    }
  };

  const handleSaveProfile = async () => {
    const cleaned = tempName.trim();
    if (!cleaned) {
      showToast('Informe um nome válido.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: cleaned },
      });
      if (authError) {
        showToast('Erro ao atualizar perfil.', 'error');
        return;
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const { error: prefsError } = await supabase
        .from('user_preferences')
        .upsert({ user_id: user.id, nome: cleaned });

      if (prefsError) {
        showToast('Erro ao salvar nome de exibição.', 'error');
        return;
      }

      setDisplayName(cleaned);
      await refreshProfile();
      setIsEditingProfile(false);
      showToast('Perfil atualizado!', 'success');
    } catch {
      showToast('Erro ao atualizar perfil.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async () => {
    setExportingData(true);
    try {
      const { data, filename } = await exportUserData();
      downloadJsonFile(data, filename);
      showToast('Exportação concluída! O download do arquivo JSON foi iniciado.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível exportar seus dados agora.', 'error');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR') {
      showToast('Digite EXCLUIR para confirmar a exclusão permanente.', 'warning');
      return;
    }

    setDeletingAccount(true);
    try {
      const result = await deleteUserAccount();
      if (!result.success) {
        showToast(result.message || 'Erro ao excluir conta.', 'error');
        return;
      }
      setDeleteStep(0);
      setDeleteConfirmText('');
      showToast(
        result.mode === 'local'
          ? 'Dados locais excluídos com sucesso.'
          : 'Conta e dados pessoais excluídos com sucesso.',
        'success'
      );
      window.location.href = '/';
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível excluir a conta agora.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleResetApp = async () => {
    setLoading(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        showToast('Sessão expirada. Faça login novamente.', 'error');
        return;
      }

      const { error: historyError } = await supabase
        .from('theme_reviews')
        .delete()
        .eq('user_id', user.id);
      if (historyError) throw historyError;

      const { error: reviewsError } = await supabase
        .from('reviews')
        .delete()
        .eq('user_id', user.id);
      if (reviewsError) throw reviewsError;

      const { error: themesError } = await supabase
        .from('themes')
        .delete()
        .eq('user_id', user.id);
      if (themesError) throw themesError;

      const { error: prefsError } = await supabase
        .from('user_preferences')
        .update({ onboarding_completed: false })
        .eq('user_id', user.id);

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ onboarding_completed: false })
        .eq('id', user.id);

      if (prefsError || profileError) throw prefsError || profileError;

      if (!isLocalMode) {
        try {
          await clearCloudStudyData(user.id);
        } catch (cloudErr) {
          if (import.meta.env.DEV) {
            console.warn('[Settings] Falha ao limpar dados de estudo na nuvem:', cloudErr);
          }
          showToast('Progresso principal resetado, mas houve falha ao limpar dados complementares na nuvem.', 'warning');
        }
      }

      clearExamStrategy();
      clearMockExams();
      clearFocusSessions();
      clearSkippedLessonsToday();
      setStrategyState(loadExamStrategy());

      await refreshProfile();
      setIsResetting(false);
      showToast('Progresso resetado. Você pode refazer o onboarding.', 'success');
    } catch {
      showToast('Erro ao resetar progresso. Tente novamente.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRedoOnboarding = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from('user_preferences')
      .update({ onboarding_completed: false })
      .eq('user_id', user.id);

    const { error: profileError } = await supabase
      .from('profiles')
      .update({ onboarding_completed: false })
      .eq('id', user.id);

    if (error || profileError) {
      showToast('Erro ao reiniciar onboarding. Tente novamente.', 'error');
      return;
    }

    await refreshProfile();
    onNavigate(View.ONBOARDING);
  };

  const header = (
    <Header title="Configurações" subtitle="Perfil & Preferências" onHistory={onHistory} />
  );

  return (
    <PageLayout
      header={header}
      activeView={View.SETTINGS}
      onNavigate={onNavigate}
      bottomNav={<Navbar currentView={View.SETTINGS} onNavigate={onNavigate} />}
    >
      <div className="flex flex-col gap-6 p-4 sm:p-6 lg:p-8 max-w-[1360px] mx-auto w-full pb-10">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: Perfil & Provas-Alvo, Grandes Áreas, Banco Local */}
          <div className="xl:col-span-7 space-y-6">
        {/* Perfil */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">Perfil</h3>
          <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="flex items-center justify-between p-4">
              <div className="flex flex-col">
                <p className="font-medium text-slate-900 dark:text-white">Nome de Exibição</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{displayName || 'Não definido'}</p>
              </div>
              <button
                type="button"
                onClick={handleEditProfile}
                className="text-primary-dark dark:text-primary-light text-xs font-bold hover:bg-primary/10 px-3 py-1.5 rounded-lg transition-colors"
              >
                Editar
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink dark:text-[#F5F5F7]">
                    Provas-Alvo &amp; Calendário Oficial
                  </p>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Datas definidas automaticamente pelos editais oficiais e padrão histórico
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light tabular-nums">
                  Alvo: {selectedCalendar.primaryExam.examId} •{' '}
                  {new Date(`${selectedCalendar.primaryExamDate}T00:00:00`).toLocaleDateString('pt-BR')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="group" aria-label="Provas-alvo">
                {fullCalendar.exams.map((entry) => {
                  const active = strategyState.selectedExams.includes(entry.examId);
                  return (
                    <button
                      key={entry.examId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleTargetExam(entry.examId)}
                      className={`text-left p-3 rounded-xl border transition-all space-y-1.5 ${
                        active
                          ? 'border-primary bg-[#FFF1F2]/60 dark:bg-[#300809]/60'
                          : 'border-border-light dark:border-border-dark bg-surface-subtle/50 dark:bg-surface-dark opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-extrabold text-ink dark:text-[#F5F5F7]">
                          {entry.examId}
                        </span>
                        <span
                          className={`material-symbols-outlined text-lg ${
                            active ? 'text-primary-dark dark:text-primary-light filled' : 'text-ink-secondary/50'
                          }`}
                          aria-hidden="true"
                        >
                          {active ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary dark:text-text-muted-dark tabular-nums">
                        {entry.lastOfficialEdital}: {new Date(`${entry.lastOfficialDate}T00:00:00`).toLocaleDateString('pt-BR')}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <strong className="text-xs font-extrabold text-primary-dark dark:text-primary-light tabular-nums">
                          {new Date(`${entry.effectiveDate}T00:00:00`).toLocaleDateString('pt-BR')}
                        </strong>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            entry.status === 'projected'
                              ? 'bg-[#FFFBEB] dark:bg-[#2D2008] text-[#B45309] dark:text-[#FBBF24]'
                              : 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                          }`}
                        >
                          {entry.status === 'projected' ? 'Previsão' : 'Oficial'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink dark:text-[#F5F5F7]">
                    Meta Diária de Questões
                  </p>
                  <p className="text-xs text-ink-secondary dark:text-text-muted-dark">
                    Define o orçamento diário entre revisões (FSRS-5) e novos temas do cronograma
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light tabular-nums">
                  {strategyState.dailyQuestionGoal} questões/dia
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[60, 80, 100, 120, 150].map((preset) => {
                  const active = strategyState.dailyQuestionGoal === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSaveDailyGoal(preset)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border tabular-nums transition-colors ${
                        active
                          ? 'bg-primary text-white border-primary shadow-glow-primary'
                          : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-primary/40'
                      }`}
                    >
                      {preset} q
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 max-w-xs">
                <label htmlFor="daily-goal-input" className="sr-only">
                  Meta diária personalizada de questões
                </label>
                <input
                  id="daily-goal-input"
                  type="number"
                  min={MIN_DAILY_QUESTION_GOAL}
                  max={MAX_DAILY_QUESTION_GOAL}
                  step={5}
                  value={dailyGoalDraft}
                  onChange={(e) => setDailyGoalDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveDailyGoal(dailyGoalDraft);
                  }}
                  className="w-28 h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-primary text-sm font-bold tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSaveDailyGoal(dailyGoalDraft)}
                  className="h-10 px-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-bold transition-colors"
                >
                  Salvar meta
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Grandes Áreas */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">Grandes Áreas</h3>
          <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 p-4 gap-4">
            <div className="flex flex-wrap gap-2">
              {specialties.map((spec) => (
                <div
                  key={spec}
                  className="flex items-center gap-1 pl-3 pr-1 py-1 bg-slate-100 dark:bg-slate-800 rounded-full text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  <span>{spec}</span>
                  <button
                    type="button"
                    onClick={() => setSpecialtyToRemove(spec)}
                    aria-label={`Remover ${spec}`}
                    className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-slate-500 hover:text-red-500 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                  </button>
                </div>
              ))}
              {specialties.length === 0 && (
                <span className="text-slate-500 text-sm italic py-1">Nenhuma grande área cadastrada.</span>
              )}
            </div>

            <div className="h-px bg-slate-100 dark:bg-slate-800 w-full" />

            <div className="flex gap-2">
              <label htmlFor="new-specialty-input" className="sr-only">Adicionar grande área</label>
              <input
                id="new-specialty-input"
                type="text"
                maxLength={MAX_SPECIALTY_LENGTH}
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddSpecialty()}
                placeholder="Adicionar grande área..."
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleAddSpecialty}
                disabled={!newSpecialty.trim() || addingSpec}
                aria-label="Adicionar grande área"
                className="bg-primary hover:bg-primary-dark text-white rounded-lg px-3 py-2 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {addingSpec ? (
                  <span className="material-symbols-outlined text-[20px] animate-spin" aria-hidden="true">progress_activity</span>
                ) : (
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">add</span>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Banco de Dados Local & Backup (somente Modo Local) */}
        {isLocalMode && (
          <section>
            <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2 pt-2">
              Banco de Dados Local &amp; Backup
            </h3>
            <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`size-10 flex items-center justify-center rounded-lg shrink-0 ${
                        diskHealth?.ok && diskHealth.connected
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      }`}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        {diskHealth?.ok && diskHealth.connected ? 'verified_user' : 'storage'}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {checkingDisk
                          ? 'Verificando integridade do banco...'
                          : diskHealth?.ok && diskHealth.connected
                            ? 'Banco em disco íntegro e sincronizado'
                            : 'Salvamento apenas no navegador'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {diskHealth?.ok && diskHealth.connected
                          ? 'Salvo automaticamente em data/medstudium-db.json com backup diário.'
                          : diskHealth?.error || 'Inicie com npm run dev para ativar gravação automática no disco.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleManualDiskSync}
                    disabled={syncingDisk}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary-dark dark:text-primary-light text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    {syncingDisk ? 'Salvando...' : 'Salvar agora'}
                  </button>
                </div>

                {diskHealth?.ok && diskHealth.connected && diskHealth.stats && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 px-3 py-2 text-center">
                      <p className="font-display text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {diskHealth.stats.themes}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Temas</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 px-3 py-2 text-center">
                      <p className="font-display text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {diskHealth.stats.reviews}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Revisões</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 px-3 py-2 text-center">
                      <p className="font-display text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {diskHealth.stats.completedLessons}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Aulas</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 px-3 py-2 text-center">
                      <p className="font-display text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {diskHealth.stats.mockExams}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Simulados</p>
                    </div>
                  </div>
                )}

                {diskHealth?.ok && diskHealth.connected && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Backups diários salvos: <strong className="text-slate-700 dark:text-slate-200">{diskHealth.backupsCount ?? 0}</strong>
                    {diskHealth.lastSavedAt
                      ? ` • Última gravação: ${new Date(diskHealth.lastSavedAt).toLocaleString('pt-BR')}`
                      : ''}
                    {diskHealth.recoveredFromBackup ? ' • Recuperado automaticamente de backup!' : ''}
                  </p>
                )}
              </div>

              <input
                ref={backupFileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleBackupFileSelected}
                className="hidden"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="size-10 flex items-center justify-center rounded-lg bg-primary/10 text-primary-dark dark:text-primary-light">
                    <span className="material-symbols-outlined" aria-hidden="true">upload_file</span>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-slate-900 dark:text-white">Restaurar Backup (JSON)</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Recupere temas, revisões, cronograma e simulados de um arquivo salvo
                    </p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
              </button>
            </div>
          </section>
        )}
          </div>

          {/* Coluna direita: Aparência, Conta, LGPD, Jurídico */}
          <div className="xl:col-span-5 space-y-6">
        {/* Aparência */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">Aparência</h3>
          <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                  <span className="material-symbols-outlined" aria-hidden="true">{isDarkMode ? 'dark_mode' : 'light_mode'}</span>
                </div>
                <p className="font-medium text-slate-900 dark:text-white">Modo Escuro</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDarkMode}
                aria-label="Alternar modo escuro"
                onClick={onToggleTheme}
                className={`w-12 h-6 rounded-full transition-colors relative ${isDarkMode ? 'bg-primary' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-1 size-4 bg-white rounded-full transition-all shadow-sm ${isDarkMode ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Privacidade & Dados (LGPD) */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">
            Privacidade &amp; Dados (LGPD)
          </h3>
          <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={handleExportData}
              disabled={exportingData}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors disabled:opacity-60"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <span className="material-symbols-outlined" aria-hidden="true">download</span>
                </div>
                <div className="text-left">
                  <p className="font-medium text-slate-900 dark:text-white">Exportar meus dados (JSON)</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Baixe gratuitamente perfil, temas, revisões e consentimentos (LGPD art. 18)
                  </p>
                </div>
              </div>
              {exportingData ? (
                <span className="material-symbols-outlined animate-spin text-slate-400" aria-hidden="true">progress_activity</span>
              ) : (
                <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText('');
                setDeleteStep(1);
              }}
              className="flex items-center justify-between p-4 hover:bg-red-50/50 dark:hover:bg-red-900/10 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                  <span className="material-symbols-outlined" aria-hidden="true">person_remove</span>
                </div>
                <div className="text-left">
                  <p className="font-medium text-red-700 dark:text-red-400">Excluir minha conta permanentemente</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Remove sua conta e dados pessoais (sujeito a retenções legais mínimas)
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
            </button>
          </div>
        </section>

        {/* Conta */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">Conta</h3>
          <div className="flex flex-col overflow-hidden rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={handleRedoOnboarding}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-[#FFF1F2] text-primary-dark dark:bg-[#300809] dark:text-primary-light">
                  <span className="material-symbols-outlined" aria-hidden="true">restart_alt</span>
                </div>
                <div className="text-left">
                  <p className="font-medium text-slate-900 dark:text-white">Refazer Onboarding</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Reconfigura prova, áreas e disponibilidade</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
            </button>

            <button
              type="button"
              onClick={() => setIsResetting(true)}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                  <span className="material-symbols-outlined" aria-hidden="true">delete_sweep</span>
                </div>
                <div className="text-left">
                  <p className="font-medium text-amber-700 dark:text-amber-400">Resetar Progresso de Estudo</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Apaga temas e revisões, mantendo sua conta</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
            </button>

            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 flex items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">
                  <span className="material-symbols-outlined" aria-hidden="true">logout</span>
                </div>
                <div className="text-left">
                  <p className="font-medium text-red-600 dark:text-red-400">Sair</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Encerrar sessão</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-slate-400" aria-hidden="true">chevron_right</span>
            </button>
          </div>
        </section>

        {/* Jurídico & Suporte */}
        <section>
          <h3 className="text-slate-500 text-[11px] font-bold uppercase tracking-wider px-2 pb-2">Jurídico &amp; Suporte</h3>
          <div className="rounded-xl bg-white dark:bg-surface-dark shadow-sm border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              <Link to="/termos" className="text-primary-dark dark:text-primary-light hover:underline">Termos de Uso</Link>
              <Link to="/privacidade" className="text-primary-dark dark:text-primary-light hover:underline">Política de Privacidade (LGPD)</Link>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
              <p><strong>Suporte:</strong> [E-MAIL SUPORTE]</p>
              <p><strong>Privacidade / DPO:</strong> [E-MAIL DPO/PRIVACIDADE]</p>
              <p className="pt-2 text-slate-500 dark:text-slate-400">
                Aviso educacional (CFM Res. nº 2.454/2026): plataforma de apoio ao estudo para residência médica. Não substitui orientação médica, diagnóstico ou diretrizes oficiais.
              </p>
              {isLocalMode && (
                <p className="pt-1 text-amber-700 dark:text-amber-300 font-medium">
                  Ambiente atual: Modo Local (dados salvos apenas neste navegador).
                </p>
              )}
            </div>
          </div>
        </section>
          </div>
        </div>

        {/* Modal Editar Perfil */}
        <ModalBase isOpen={isEditingProfile} onClose={() => setIsEditingProfile(false)} title="Editar Perfil">
          <div className="p-6 flex flex-col gap-4">
            <div>
              <label htmlFor="settings-display-name" className="text-xs font-bold text-slate-500 uppercase mb-1 block">Nome Completo</label>
              <input
                id="settings-display-name"
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-lg p-3 outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div className="flex gap-2 justify-end mt-2">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="px-4 py-2 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={loading}
                className="px-4 py-2 bg-primary text-white font-bold rounded-lg hover:bg-primary-dark disabled:opacity-50"
              >
                {loading ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </ModalBase>

        {/* Modal Remover Grande Área */}
        <ModalBase isOpen={Boolean(specialtyToRemove)} onClose={() => setSpecialtyToRemove(null)} title="Remover Grande Área?">
          <div className="p-6 text-center space-y-4">
            <div className="flex items-center justify-center w-12 h-12 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full">
              <span className="material-symbols-outlined text-red-600 dark:text-red-400 text-2xl" aria-hidden="true">delete</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Tem certeza que deseja remover <strong className="text-slate-900 dark:text-white">"{specialtyToRemove}"</strong>?
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSpecialtyToRemove(null)}
                className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={executeRemoveSpecialty}
                className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg"
              >
                Remover
              </button>
            </div>
          </div>
        </ModalBase>

        {/* Modal Resetar Progresso */}
        <ModalBase isOpen={isResetting} onClose={() => setIsResetting(false)} title="Resetar Progresso de Estudo?">
          <div className="p-6 text-center space-y-4">
            <div className="flex items-center justify-center w-12 h-12 mx-auto bg-amber-100 dark:bg-amber-900/30 rounded-full">
              <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-2xl" aria-hidden="true">warning</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Esta ação apaga permanentemente seus temas e revisões, mas mantém sua conta e plano ativos.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsResetting(false)}
                className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleResetApp}
                disabled={loading}
                className="flex-1 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg disabled:opacity-50 flex justify-center"
              >
                {loading ? <span className="material-symbols-outlined animate-spin text-sm" aria-hidden="true">progress_activity</span> : 'Resetar'}
              </button>
            </div>
          </div>
        </ModalBase>

        {/* Modal Multi-etapa Excluir Conta (LGPD Art. 18, VI) */}
        <ModalBase
          isOpen={deleteStep > 0}
          onClose={() => {
            if (!deletingAccount) {
              setDeleteStep(0);
              setDeleteConfirmText('');
            }
          }}
          title={deleteStep === 1 ? 'Excluir Conta Permanentemente?' : 'Confirmação Final'}
        >
          {deleteStep === 1 ? (
            <div className="p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                Ao excluir sua conta, serão removidos de forma <strong>irreversível</strong>:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
                <li>Seu perfil e credenciais de acesso</li>
                <li>Todos os temas, revisões e estatísticas</li>
                <li>Suas preferências e registros de consentimento</li>
              </ul>
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-100">
                <strong>Retenção legal (LGPD art. 16, I):</strong> registros fiscais/de pagamento e logs de acesso a aplicações (6 meses — Marco Civil da Internet) podem ser preservados estritamente pelo prazo exigido em lei.
              </div>
              <p className="text-xs">
                Recomendamos baixar uma cópia em <strong>Exportar meus dados (JSON)</strong> antes de prosseguir.
              </p>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteStep(0)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
                >
                  Continuar
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Para confirmar a exclusão permanente da sua conta, digite <strong className="text-red-600 dark:text-red-400">EXCLUIR</strong> abaixo:
              </p>
              <label htmlFor="delete-confirm-input" className="sr-only">Confirmação de exclusão</label>
              <input
                id="delete-confirm-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="EXCLUIR"
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-red-300 dark:border-red-800 outline-none font-bold text-center tracking-widest uppercase"
              />
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteStep(1)}
                  disabled={deletingAccount}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR'}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold disabled:opacity-50"
                >
                  {deletingAccount ? 'Excluindo...' : 'Excluir Conta'}
                </button>
              </div>
            </div>
          )}
        </ModalBase>

        {/* Modal Confirmar Restauração de Backup */}
        <ModalBase
          isOpen={Boolean(pendingBackupData)}
          onClose={() => {
            if (!restoringBackup) {
              setPendingBackupData(null);
              setPendingBackupName('');
            }
          }}
          title="Restaurar Backup?"
        >
          <div className="p-6 space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Você está prestes a restaurar os dados do arquivo{' '}
              <strong className="text-slate-900 dark:text-white break-all">{pendingBackupName}</strong>.
              Os dados locais atuais serão substituídos pelo conteúdo deste backup e salvos imediatamente no disco.
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPendingBackupData(null);
                  setPendingBackupName('');
                }}
                disabled={restoringBackup}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRestoreBackup}
                disabled={restoringBackup}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold disabled:opacity-50"
              >
                {restoringBackup ? 'Restaurando...' : 'Confirmar Restauração'}
              </button>
            </div>
          </div>
        </ModalBase>
      </div>
    </PageLayout>
  );
};

export default Settings;
