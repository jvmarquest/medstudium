import React, { useEffect, useMemo, useState } from 'react';
import { ModalBase } from '../ModalBase';
import { useToast } from '../Toast';
import {
  addMockExam,
  updateMockExam,
  type AddMockExamInput,
  type MockExamAreaBreakdown,
  type MockExamEntry,
  type MockExamKind,
} from '../../lib/mockExams';
import type { ExamId, TargetAccuracy } from '../../lib/examIntelligence';
import type { MedcofArea } from '../../lib/medcofSchedule';

interface MockExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingExam?: MockExamEntry | null;
  preset?: Partial<AddMockExamInput> | null;
  targetAccuracy?: TargetAccuracy;
  onSaved: (entry: MockExamEntry) => void;
}

const MEDCOF_AREAS: MedcofArea[] = [
  'Clínica Médica',
  'Cirurgia Geral',
  'Ginecologia e Obstetrícia',
  'Pediatria',
  'Medicina Preventiva',
];

const QUESTION_PRESETS = [50, 75, 100, 120];

const INSTITUTION_CHIPS: Array<{
  label: string;
  institution: string;
  kind: MockExamKind;
  examId?: ExamId;
}> = [
  { label: 'FELUMA', institution: 'FELUMA', kind: 'prova_antiga', examId: 'FELUMA' },
  { label: 'SCMBH', institution: 'SCMBH', kind: 'prova_antiga', examId: 'SCMBH' },
  { label: 'PSU-MG', institution: 'PSU-MG', kind: 'prova_antiga', examId: 'PSU-MG' },
  { label: 'Simulado MedCof', institution: 'MedCof', kind: 'simulado' },
  { label: 'Prova Irmã', institution: '', kind: 'prova_antiga' },
  { label: 'Outra', institution: '', kind: 'simulado' },
];

const getTodayISO = (): string => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().split('T')[0];
};

type AreaInputs = Record<MedcofArea, { total: string; correct: string }>;

const emptyAreaInputs = (): AreaInputs => ({
  'Clínica Médica': { total: '', correct: '' },
  'Cirurgia Geral': { total: '', correct: '' },
  'Ginecologia e Obstetrícia': { total: '', correct: '' },
  Pediatria: { total: '', correct: '' },
  'Medicina Preventiva': { total: '', correct: '' },
});

const toAreaInputs = (breakdown?: MockExamAreaBreakdown): AreaInputs => {
  const base = emptyAreaInputs();
  if (!breakdown) return base;
  for (const area of MEDCOF_AREAS) {
    const score = breakdown[area];
    if (score) {
      base[area] = {
        total: String(score.total),
        correct: String(score.correct),
      };
    }
  }
  return base;
};

export const MockExamModal: React.FC<MockExamModalProps> = ({
  isOpen,
  onClose,
  editingExam = null,
  preset = null,
  targetAccuracy = 90,
  onSaved,
}) => {
  const { showToast } = useToast();

  const [kind, setKind] = useState<MockExamKind>('prova_antiga');
  const [institution, setInstitution] = useState('FELUMA');
  const [selectedChip, setSelectedChip] = useState('FELUMA');
  const [examId, setExamId] = useState<ExamId | undefined>('FELUMA');
  const [year, setYear] = useState<string>(String(new Date().getFullYear()));
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [totalQuestions, setTotalQuestions] = useState('100');
  const [correctAnswers, setCorrectAnswers] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [showAreas, setShowAreas] = useState(false);
  const [areaInputs, setAreaInputs] = useState<AreaInputs>(emptyAreaInputs);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const source = editingExam ?? preset ?? null;
    const nextKind: MockExamKind = source?.kind ?? 'prova_antiga';
    const nextInst = source?.institution ?? 'FELUMA';
    const nextExamId = source?.examId;

    setKind(nextKind);
    setInstitution(nextInst);
    setExamId(nextExamId);

    if (nextExamId === 'FELUMA' || nextInst === 'FELUMA') setSelectedChip('FELUMA');
    else if (nextExamId === 'SCMBH' || nextInst === 'SCMBH') setSelectedChip('SCMBH');
    else if (nextExamId === 'PSU-MG' || nextInst === 'PSU-MG') setSelectedChip('PSU-MG');
    else if (nextInst.toLowerCase().includes('medcof')) setSelectedChip('Simulado MedCof');
    else if (nextKind === 'prova_antiga') setSelectedChip('Prova Irmã');
    else setSelectedChip('Outra');

    setYear(source?.year ? String(source.year) : String(new Date().getFullYear()));
    setTitle(source?.title ?? '');
    setDate(source?.date ?? getTodayISO());
    setTotalQuestions(source?.totalQuestions ? String(source.totalQuestions) : '100');
    setCorrectAnswers(
      source && typeof source.correctAnswers === 'number' ? String(source.correctAnswers) : ''
    );
    setDurationMinutes(source?.durationMinutes ? String(source.durationMinutes) : '');
    setNotes(source?.notes ?? '');
    setAreaInputs(toAreaInputs(source?.areaBreakdown));
    setShowAreas(Boolean(source?.areaBreakdown && Object.keys(source.areaBreakdown).length > 0));
    setFormError(null);
  }, [isOpen, editingExam, preset]);

  const parsedTotal = parseInt(totalQuestions, 10);
  const parsedCorrect = parseInt(correctAnswers, 10);

  const livePreview = useMemo(() => {
    if (
      totalQuestions === '' ||
      correctAnswers === '' ||
      isNaN(parsedTotal) ||
      isNaN(parsedCorrect) ||
      parsedTotal <= 0 ||
      parsedCorrect < 0 ||
      parsedCorrect > parsedTotal
    ) {
      return null;
    }
    const accuracy = Math.round((parsedCorrect / parsedTotal) * 100);
    const delta = accuracy - targetAccuracy;
    return { accuracy, delta, reached: accuracy >= targetAccuracy };
  }, [totalQuestions, correctAnswers, parsedTotal, parsedCorrect, targetAccuracy]);

  const handleChipClick = (chip: (typeof INSTITUTION_CHIPS)[number]) => {
    setSelectedChip(chip.label);
    setKind(chip.kind);
    setExamId(chip.examId);
    if (chip.institution) {
      setInstitution(chip.institution);
      if (!editingExam && (!title || title.startsWith('Prova ') || title.startsWith('Simulado '))) {
        const yr = year.trim();
        setTitle(
          chip.kind === 'simulado'
            ? `Simulado Semanal ${chip.institution}${yr ? ` ${yr}` : ''}`
            : `Prova ${chip.institution}${yr ? ` ${yr}` : ''}`
        );
      }
    } else if (chip.label === 'Prova Irmã' || chip.label === 'Outra') {
      if (institution === 'FELUMA' || institution === 'SCMBH' || institution === 'PSU-MG' || institution === 'MedCof') {
        setInstitution('');
      }
    }
  };

  const handleAreaChange = (area: MedcofArea, field: 'total' | 'correct', value: string) => {
    setAreaInputs((prev) => ({
      ...prev,
      [area]: { ...prev[area], [field]: value },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanedInst = institution.trim();
    if (!cleanedInst) {
      setFormError('Informe a instituição ou nome da prova.');
      return;
    }
    if (isNaN(parsedTotal) || parsedTotal <= 0) {
      setFormError('Informe um total de questões maior que zero.');
      return;
    }
    if (isNaN(parsedCorrect) || parsedCorrect < 0 || parsedCorrect > parsedTotal) {
      setFormError('Os acertos devem estar entre 0 e o total de questões.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Informe uma data válida.');
      return;
    }

    const parsedYear = year.trim() ? parseInt(year.trim(), 10) : undefined;
    if (parsedYear !== undefined && (isNaN(parsedYear) || parsedYear < 1990 || parsedYear > 2100)) {
      setFormError('Informe um ano válido (1990–2100).');
      return;
    }

    const parsedDuration = durationMinutes.trim() ? parseInt(durationMinutes.trim(), 10) : undefined;
    if (parsedDuration !== undefined && (isNaN(parsedDuration) || parsedDuration <= 0)) {
      setFormError('Informe uma duração válida em minutos.');
      return;
    }

    const areaBreakdown: MockExamAreaBreakdown = {};
    let hasArea = false;
    for (const area of MEDCOF_AREAS) {
      const tRaw = areaInputs[area].total.trim();
      const cRaw = areaInputs[area].correct.trim();
      if (!tRaw && !cRaw) continue;
      const t = parseInt(tRaw, 10);
      const c = parseInt(cRaw, 10);
      if (isNaN(t) || t <= 0 || isNaN(c) || c < 0 || c > t) {
        setFormError(`Verifique os valores informados em ${area}.`);
        return;
      }
      areaBreakdown[area] = { total: t, correct: c };
      hasArea = true;
    }

    const defaultTitle =
      kind === 'simulado'
        ? `Simulado ${cleanedInst}${parsedYear ? ` ${parsedYear}` : ''}`
        : `${cleanedInst}${parsedYear ? ` ${parsedYear}` : ''}`;

    const payload: AddMockExamInput = {
      kind,
      institution: cleanedInst,
      examId:
        examId ||
        (cleanedInst.toUpperCase() === 'FELUMA'
          ? 'FELUMA'
          : cleanedInst.toUpperCase() === 'SCMBH'
            ? 'SCMBH'
            : cleanedInst.toUpperCase() === 'PSU-MG'
              ? 'PSU-MG'
              : undefined),
      year: parsedYear,
      title: title.trim() || defaultTitle,
      date,
      totalQuestions: parsedTotal,
      correctAnswers: parsedCorrect,
      durationMinutes: parsedDuration,
      notes: notes.trim() || undefined,
      areaBreakdown: hasArea ? areaBreakdown : undefined,
    };

    try {
      const saved = editingExam
        ? updateMockExam(editingExam.id, payload)
        : addMockExam(payload);

      if (!saved) {
        setFormError('Não foi possível encontrar o registro para atualizar.');
        return;
      }

      showToast(
        editingExam
          ? `Registro atualizado (${saved.accuracy}% de acerto).`
          : `Simulado registrado! Nota: ${saved.accuracy}%.`,
        'success'
      );
      onSaved(saved);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar registro.');
    }
  };

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title={editingExam ? 'Editar Simulado / Prova' : 'Registrar Simulado ou Prova'}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
        {/* Tipo: Prova Antiga | Simulado Semanal */}
        <div
          role="group"
          aria-label="Tipo de avaliação"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark"
        >
          {[
            { id: 'prova_antiga' as const, label: 'Prova Antiga' },
            { id: 'simulado' as const, label: 'Simulado Semanal' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={kind === opt.id}
              onClick={() => setKind(opt.id)}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                kind === opt.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-ink-secondary dark:text-text-secondary hover:text-ink dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Chips rápidos de instituição */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-ink-secondary dark:text-text-secondary">
            Instituição / Banca
          </p>
          <div className="flex flex-wrap gap-1.5">
            {INSTITUTION_CHIPS.map((chip) => {
              const active = selectedChip === chip.label;
              return (
                <button
                  key={chip.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleChipClick(chip)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light border-primary/45'
                      : 'bg-surface-subtle dark:bg-surface-highlight text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark hover:border-border-dark-strong'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="sm:col-span-2">
              <label htmlFor="mock-inst" className="sr-only">
                Nome da instituição
              </label>
              <input
                id="mock-inst"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ex: FELUMA, SEMAD, MedCof..."
                className="w-full h-10 px-3 rounded-xl text-sm bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
              />
            </div>
            <div>
              <label htmlFor="mock-year" className="sr-only">
                Ano ou edição
              </label>
              <input
                id="mock-year"
                type="number"
                min={1990}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="Ano"
                className="w-full h-10 px-3 rounded-xl text-sm tabular-nums bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
              />
            </div>
          </div>
        </div>

        {/* Título + Data */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="mock-title"
              className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1"
            >
              Título (opcional)
            </label>
            <input
              id="mock-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: PSU-MG 2026 Acesso Direto"
              className="w-full h-10 px-3 rounded-xl text-sm bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
            />
          </div>
          <div>
            <label
              htmlFor="mock-date"
              className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1"
            >
              Data
            </label>
            <input
              id="mock-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl text-sm tabular-nums bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
            />
          </div>
        </div>

        {/* Questões & Acertos + Live Preview */}
        <div className="rounded-2xl p-4 bg-surface-subtle/60 dark:bg-surface-dark border border-border-light dark:border-border-dark space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-ink dark:text-[#F5F5F7]">
              Desempenho na Prova
            </span>
            <div className="flex items-center gap-1">
              {QUESTION_PRESETS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setTotalQuestions(String(q))}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums border transition-colors ${
                    totalQuestions === String(q)
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-light dark:bg-card-dark text-ink-secondary dark:text-text-secondary border-border-light dark:border-border-dark'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="mock-total"
                className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1"
              >
                Total de questões
              </label>
              <input
                id="mock-total"
                type="number"
                min={1}
                inputMode="numeric"
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
                className="w-full h-12 px-3 text-center text-lg font-extrabold tabular-nums rounded-xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
              />
            </div>
            <div>
              <label
                htmlFor="mock-correct"
                className="block text-xs font-bold text-[#047857] dark:text-[#34D399] mb-1"
              >
                Acertos
              </label>
              <input
                id="mock-correct"
                type="number"
                min={0}
                max={isNaN(parsedTotal) ? undefined : parsedTotal}
                inputMode="numeric"
                value={correctAnswers}
                onChange={(e) => setCorrectAnswers(e.target.value)}
                placeholder="Ex: 82"
                className="w-full h-12 px-3 text-center text-lg font-extrabold tabular-nums rounded-xl bg-surface-light dark:bg-card-dark border border-border-light dark:border-border-dark focus:border-[#059669] outline-none text-[#047857] dark:text-[#34D399]"
              />
            </div>
          </div>

          {livePreview && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-light/70 dark:border-border-dark text-xs tabular-nums">
              <div className="flex items-center gap-2">
                <span className="text-ink-secondary dark:text-text-muted-dark">Nota:</span>
                <strong
                  className={`font-display text-lg font-extrabold ${
                    livePreview.reached
                      ? 'text-[#047857] dark:text-[#34D399]'
                      : 'text-primary-dark dark:text-primary-light'
                  }`}
                >
                  {livePreview.accuracy}%
                </strong>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold ${
                  livePreview.reached
                    ? 'bg-[#ECFDF5] dark:bg-[#0B2922] text-[#047857] dark:text-[#34D399]'
                    : 'bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light'
                }`}
              >
                {livePreview.reached
                  ? `Meta ${targetAccuracy}% atingida!`
                  : `Faltam ${Math.abs(livePreview.delta)} pts p/ ${targetAccuracy}%`}
              </span>
            </div>
          )}
        </div>

        {/* Detalhamento opcional por Grande Área */}
        <div className="rounded-xl border border-border-light dark:border-border-dark overflow-hidden">
          <button
            type="button"
            aria-expanded={showAreas}
            onClick={() => setShowAreas((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-ink dark:text-[#F5F5F7] bg-surface-subtle/40 dark:bg-surface-dark hover:bg-surface-subtle dark:hover:bg-surface-highlight/50 transition-colors"
          >
            <span>Detalhar acertos por Grande Área (opcional)</span>
            <span
              className={`material-symbols-outlined text-lg text-ink-secondary dark:text-text-muted-dark transition-transform ${
                showAreas ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            >
              expand_more
            </span>
          </button>

          {showAreas && (
            <div className="p-3.5 space-y-2.5 bg-surface-light dark:bg-card-dark border-t border-border-light dark:border-border-dark">
              <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-ink-secondary dark:text-text-muted-dark px-1">
                <span className="col-span-6">Grande Área</span>
                <span className="col-span-3 text-center">Total</span>
                <span className="col-span-3 text-center">Acertos</span>
              </div>
              {MEDCOF_AREAS.map((area) => (
                <div key={area} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-6 text-xs font-semibold text-ink dark:text-[#F5F5F7] truncate">
                    {area}
                  </span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`Total de questões em ${area}`}
                    value={areaInputs[area].total}
                    onChange={(e) => handleAreaChange(area, 'total', e.target.value)}
                    placeholder="—"
                    className="col-span-3 h-9 px-2 text-center text-xs font-bold tabular-nums rounded-lg bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`Acertos em ${area}`}
                    value={areaInputs[area].correct}
                    onChange={(e) => handleAreaChange(area, 'correct', e.target.value)}
                    placeholder="—"
                    className="col-span-3 h-9 px-2 text-center text-xs font-bold tabular-nums rounded-lg bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-[#059669] outline-none text-[#047857] dark:text-[#34D399]"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Duração e Observações */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="mock-duration"
              className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1"
            >
              Duração (min)
            </label>
            <input
              id="mock-duration"
              type="number"
              min={1}
              inputMode="numeric"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="Ex: 240"
              className="w-full h-10 px-3 rounded-xl text-sm tabular-nums bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="mock-notes"
              className="block text-xs font-bold text-ink-secondary dark:text-text-secondary mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="mock-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Faltou tempo no final, revisar Preventiva"
              className="w-full h-10 px-3 rounded-xl text-sm bg-surface-subtle dark:bg-surface-dark border border-border-light dark:border-border-dark focus:border-primary outline-none text-ink dark:text-[#F5F5F7]"
            />
          </div>
        </div>

        {formError && (
          <p
            role="alert"
            className="text-xs font-bold text-primary-dark dark:text-primary-light bg-[#FFF1F2] dark:bg-[#300809]/60 border border-primary/30 rounded-xl px-3 py-2"
          >
            {formError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-light dark:border-border-dark">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-ink-secondary dark:text-text-secondary hover:bg-surface-subtle dark:hover:bg-surface-highlight transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-display font-bold text-xs shadow-glow-primary transition-colors"
          >
            {editingExam ? 'Salvar alterações' : 'Salvar resultado'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
};
