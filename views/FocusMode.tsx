import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View } from '../types';
import { PageLayout } from '../components/PageLayout';
import { useUser } from '../contexts/UserContext';
import { useToast } from '../components/Toast';
import { recordFocusSession } from '../lib/achievements';
import { supabase } from '../supabase';

interface Props {
  onNavigate: (view: View, themeId?: string) => void;
  onExit: () => void;
}

interface PendingTask {
  id: string;
  title: string;
  subtitle: string;
  completed: boolean;
}

const PRESETS = [
  { id: '25-5', label: '25 / 5', focusMin: 25, breakMin: 5 },
  { id: '50-10', label: '50 / 10', focusMin: 50, breakMin: 10 },
];

const FocusMode: React.FC<Props> = ({ onNavigate, onExit }) => {
  const { profile, session, refreshUserData } = useUser();
  const { showToast } = useToast();
  const handledZeroRef = useRef(false);

  // Contagem regressiva real até profile.data_prova
  const examCountdown = useMemo(() => {
    if (!profile?.data_prova) return null;
    const target = new Date(`${profile.data_prova}T00:00:00`);
    const diff = target.getTime() - Date.now();
    if (isNaN(diff) || diff <= 0) return { days: 0, hours: 0, minutes: 0, past: diff <= 0 };
    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
      minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
      past: false,
    };
  }, [profile?.data_prova]);

  // Pomodoro leve
  const [preset, setPreset] = useState(PRESETS[0]);
  const [isBreak, setIsBreak] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].focusMin * 60);
  const [running, setRunning] = useState(false);

  // Checklist real de temas pendentes/atrasados
  const [tasks, setTasks] = useState<PendingTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);

  useEffect(() => {
    const loadPendingThemes = async () => {
      if (!session?.user) {
        setTasks([]);
        setTasksError(null);
        setLoadingTasks(false);
        return;
      }
      setLoadingTasks(true);
      setTasksError(null);
      try {
        const localDate = new Date();
        localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
        const todayStr = localDate.toISOString().split('T')[0];

        const { data, error } = await supabase
          .from('themes')
          .select('id, nome, especialidade, dificuldade, proxima_revisao')
          .eq('user_id', session.user.id)
          .lte('proxima_revisao', todayStr)
          .order('proxima_revisao', { ascending: true })
          .limit(6);

        if (error) {
          setTasks([]);
          setTasksError('Não foi possível carregar os temas pendentes.');
          showToast('Erro ao carregar temas pendentes no Modo Foco.', 'error');
          return;
        }

        if (data) {
          setTasks(
            data.map((t: any) => ({
              id: t.id,
              title: t.nome,
              subtitle: `${t.especialidade} • ${t.dificuldade}`,
              completed: false,
            }))
          );
        }
      } catch {
        setTasks([]);
        setTasksError('Não foi possível carregar os temas pendentes.');
        showToast('Erro ao carregar temas pendentes no Modo Foco.', 'error');
      } finally {
        setLoadingTasks(false);
      }
    };
    loadPendingThemes();
  }, [session?.user, showToast]);

  useEffect(() => {
    if (secondsLeft > 0) {
      handledZeroRef.current = false;
    }
  }, [secondsLeft]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!running || secondsLeft !== 0 || handledZeroRef.current) return;
    handledZeroRef.current = true;

    const completedFocusMinutes = !isBreak ? preset.focusMin : 0;
    const nextIsBreak = !isBreak;
    setRunning(false);
    setIsBreak(nextIsBreak);
    setSecondsLeft((nextIsBreak ? preset.breakMin : preset.focusMin) * 60);

    if (completedFocusMinutes > 0) {
      recordFocusSession(completedFocusMinutes);
      showToast(
        `Sessão de foco concluída! +${completedFocusMinutes} min registrados.`,
        'success'
      );
      void refreshUserData();
    } else {
      showToast('Pausa finalizada! Pronto para retomar o foco.', 'info');
    }
  }, [running, secondsLeft, isBreak, preset, refreshUserData, showToast]);

  const handleSelectPreset = (nextPreset: typeof PRESETS[number]) => {
    setRunning(false);
    setIsBreak(false);
    setPreset(nextPreset);
    setSecondsLeft(nextPreset.focusMin * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft((isBreak ? preset.breakMin : preset.focusMin) * 60);
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const header = (
    <header className="flex items-center justify-between px-4 sm:px-6 h-16 border-b border-slate-800 bg-background-dark text-white">
      <div className="flex items-center gap-2">
        <span className={`size-2.5 rounded-full ${running ? 'bg-emerald-500' : 'bg-slate-500'}`} aria-hidden="true" />
        <h2 className="text-base sm:text-lg font-bold">Modo Foco</h2>
      </div>
      <button
        type="button"
        onClick={onExit}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-sm font-bold"
      >
        <span>Sair</span>
        <span className="material-symbols-outlined text-lg" aria-hidden="true">logout</span>
      </button>
    </header>
  );

  return (
    <PageLayout header={header}>
      <div className="flex flex-col min-h-full bg-background-dark text-white">
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna esquerda: Timer Pomodoro amplo */}
          <div className="lg:col-span-7 bg-surface-dark rounded-3xl p-6 sm:p-10 border border-border-dark text-center space-y-8 shadow-card-dark">
            <div className="flex items-center justify-center gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-colors border ${
                    preset.id === p.id
                      ? 'bg-primary text-white border-primary shadow-glow-primary'
                      : 'bg-card-dark text-text-secondary border-border-dark hover:border-border-dark-strong'
                  }`}
                >
                  {p.label} min
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-text-muted-dark mb-3">
                {isBreak ? 'Pausa para recuperação' : 'Sessão de foco'}
              </p>
              <div
                aria-live="off"
                className="font-display text-7xl sm:text-8xl font-black tracking-tight tabular-nums text-white"
              >
                {mm}:{ss}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="px-10 py-3.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-sm flex items-center gap-2 shadow-glow-primary transition-colors"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  {running ? 'pause' : 'play_arrow'}
                </span>
                {running ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reiniciar cronômetro"
                className="p-3.5 rounded-xl bg-card-dark hover:bg-surface-highlight text-text-primary-dark border border-border-dark transition-colors"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">restart_alt</span>
              </button>
            </div>
          </div>

          {/* Coluna direita: Contagem regressiva + Checklist */}
          <div className="lg:col-span-5 space-y-6">
          {/* Contagem regressiva real */}
          <div className="w-full bg-surface-dark rounded-2xl p-5 sm:p-6 border border-border-dark">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted-dark">Tempo até a Prova</h3>
              {!profile?.data_prova && (
                <button
                  type="button"
                  onClick={() => onNavigate(View.SETTINGS)}
                  className="text-xs font-bold text-primary-light hover:underline"
                >
                  Definir data
                </button>
              )}
            </div>
            {examCountdown ? (
              <div className="flex gap-3 text-center">
                {[
                  { v: examCountdown.days, l: 'Dias' },
                  { v: examCountdown.hours, l: 'Horas' },
                  { v: examCountdown.minutes, l: 'Mins' },
                ].map((item, i) => (
                  <div key={i} className="flex-1 rounded-xl bg-card-dark border border-border-dark py-3">
                    <span className="font-display text-2xl font-black text-accent tabular-nums block">
                      {String(item.v).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted-dark">{item.l}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-text-muted-dark">Configure a data da sua prova em Configurações para acompanhar a contagem regressiva.</p>
            )}
          </div>

          {/* Checklist real de temas pendentes */}
          <div className="w-full bg-surface-dark rounded-2xl p-5 sm:p-6 border border-border-dark">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold">Temas Pendentes para Hoje</h3>
              <button
                type="button"
                onClick={() => onNavigate(View.REVIEWS)}
                className="text-xs font-bold text-primary-light hover:underline"
              >
                Ver revisões
              </button>
            </div>
            {loadingTasks ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-14 rounded-xl bg-card-dark animate-pulse" />
                ))}
              </div>
            ) : tasksError ? (
              <div role="alert" className="text-center py-4 text-primary-light text-sm">
                {tasksError}
              </div>
            ) : tasks.length === 0 ? (
              <div className="text-center py-4 text-text-muted-dark text-sm">
                Nenhum tema pendente hoje. Excelente ritmo!
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <label
                    key={task.id}
                    className={`flex items-start gap-3 p-3.5 rounded-xl bg-card-dark/80 border border-border-dark cursor-pointer hover:bg-surface-highlight transition-colors ${task.completed ? 'opacity-60' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task.id)}
                      className="mt-1 rounded border-border-dark-strong bg-transparent text-primary focus:ring-primary-light"
                    />
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className={`text-sm font-bold truncate ${task.completed ? 'line-through' : ''}`}>
                        {task.title}
                      </span>
                      <span className="text-xs text-text-muted-dark">{task.subtitle}</span>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
          </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
};

export default FocusMode;
