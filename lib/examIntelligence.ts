import {
  getInitialCompletedLessonIds,
  MEDCOF_BLOCK_INITIAL_PROGRESS,
  MEDCOF_SCHEDULE,
  MEDCOF_TOTAL_BLOCKS,
  type MedcofArea,
  type MedcofLesson,
  type MedcofRelevance,
} from './medcofSchedule.ts';
import { notifyLocalDiskChange } from './localDiskSync.ts';
import { emitStudyMutation } from './studySyncBus.ts';
import {
  computeAdaptiveQuestionDosage,
  type AdaptiveDosageMode,
} from './srs.ts';

export type ExamId = 'SCMBH' | 'FELUMA' | 'PSU-MG';
export type ExamTier = 'S' | 'A' | 'B' | 'C';
export type TargetAccuracy = 80 | 90;
export type ExamDateStatus = 'official' | 'projected';
export type PrevalenceLevel = 'alta' | 'media' | 'baixa' | 'irrelevante';
export type PrevalenceLabel =
  | 'Alta Prevalência'
  | 'Média Prevalência'
  | 'Baixa Prevalência'
  | 'Irrelevante';
export type SimilarityLabel = 'Muito Alta' | 'Alta';

export interface ExamPrevalenceTag {
  examId: ExamId;
  level: PrevalenceLevel;
  label: PrevalenceLabel;
  shortLabel: string;
}

export interface ExamScheduleEntry {
  examId: ExamId;
  organizer: string;
  lastOfficialEdital: string;
  lastOfficialDate: string; // YYYY-MM-DD
  nextOfficialDate: string | null; // YYYY-MM-DD
  projectedNextDate: string; // YYYY-MM-DD
  patternNote: string;
}

export interface ResolvedExamDate {
  examId: ExamId;
  organizer: string;
  lastOfficialEdital: string;
  lastOfficialDate: string;
  nextOfficialDate: string | null;
  projectedNextDate: string;
  patternNote: string;
  effectiveDate: string; // YYYY-MM-DD
  status: ExamDateStatus;
  daysRemaining: number;
}

export interface ResolvedExamCalendar {
  todayISO: string;
  exams: ResolvedExamDate[];
  primaryExam: ResolvedExamDate;
  primaryExamDate: string;
}

export const EXAM_STRATEGY_STORAGE_KEY = 'medstudium_exam_strategy_v2';
const LEGACY_EXAM_STRATEGY_STORAGE_KEY = 'medstudium_exam_strategy_v1';
export const ALL_EXAMS: ExamId[] = ['SCMBH', 'FELUMA', 'PSU-MG'];
export const DEFAULT_DAILY_QUESTION_GOAL = 100;
export const MIN_DAILY_QUESTION_GOAL = 20;
export const MAX_DAILY_QUESTION_GOAL = 300;

export interface ExamTopicStat {
  topicKey: string;
  area: string;
  label: string;
  value: number; // % absoluto ou +% relativo
}

export interface SisterExam {
  name: string;
  acronym: string;
  similarity: number;
}

export interface ExamProfile {
  id: ExamId;
  shortName: string;
  fullName: string;
  difficulty: string;
  top10Absolute: ExamTopicStat[];
  bottom5Absolute: ExamTopicStat[];
  top10RelativeBoost: ExamTopicStat[];
  sisterExams: SisterExam[];
}

export interface CommonSisterExam {
  acronym: string;
  name: string;
  exams: ExamId[];
  similarities: Partial<Record<ExamId, number>>;
  averageSimilarity: number;
  similarityLabel: SimilarityLabel;
  note?: string;
}

export interface CoreCommonTopic {
  topicKey: string;
  area: string;
  label: string;
  incidences: Partial<Record<ExamId, number>>;
  averageIncidence: number;
}

export interface DivergenceAlert {
  topicKey: string;
  area: string;
  label: string;
  lowExams: Array<{ exam: ExamId; value: number }>;
  highExams: Array<{ exam: ExamId; boost?: number; incidence?: number }>;
  summary: string;
}

export interface ExamStrategyState {
  selectedExams: ExamId[];
  currentBlock: number;
  completedLessonIds: string[];
  lessonThemeLinks: Record<string, string>;
  targetAccuracy: TargetAccuracy;
  dailyQuestionGoal: number;
}

export interface StudentThemeRow {
  id: string;
  nome?: string | null;
  especialidade?: string | null;
  grande_area?: string | null;
  taxa_acerto?: number | null;
  dificuldade?: string | null;
  total_questoes?: number | null;
  acertos?: number | null;
  srs_level?: number | null;
  srs_stability?: number | null;
  srs_difficulty?: number | null;
  srs_lapses?: number | null;
  data_estudo_inicial?: string | null;
  proxima_revisao?: string | null;
  ultima_revisao?: string | null;
}

export interface LessonExamMetric {
  exam: ExamId;
  incidence: number;
  boost: number;
  isLow: boolean;
}

export interface EvaluatedLesson {
  id: string;
  block: number;
  title: string;
  area: MedcofArea;
  relevance: MedcofRelevance;
  initialPdfProgress: number;
  matchedTopicKeys: string[];
  primaryTopicLabel: string | null;
  tier: ExamTier;
  tierLabel: string;
  prevalenceLevel: PrevalenceLevel;
  prevalenceLabel: PrevalenceLabel;
  prevalenceShortLabel: string;
  examPrevalenceTags: ExamPrevalenceTag[];
  baseScore: number;
  actionScore: number;
  avgIncidence: number;
  maxIncidence: number;
  avgBoost: number;
  maxBoost: number;
  penalty: number;
  divergenceAlert: boolean;
  divergenceText: string | null;
  examMetrics: LessonExamMetric[];
  questionMultiplier: number;
  suggestedQuestions: number;
  dosageMode: AdaptiveDosageMode;
  dosageLabel: string;
  dosageReason: string;
  posteriorAccuracy: number | null;
  reasons: string[];
  primaryReason: string;
  isCompleted: boolean;
  matchedTheme: StudentThemeRow | null;
  currentAccuracy: number | null;
  gapTo90: number | null;
  isOverdue: boolean;
  masteryFactor: number;
}

export interface BlockSummary {
  block: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  initialPdfProgress: number;
  sTierCount: number;
  aTierCount: number;
  bTierCount: number;
  cTierCount: number;
}

export interface ExamStrategySummary {
  selectedExams: ExamId[];
  currentBlock: number;
  targetAccuracy: TargetAccuracy;
  readinessPercent: number;
  readinessLabel: string;
  readinessByExam: Record<ExamId, number>;
  metaCoveragePercent: number;
  topicsAt90Plus: { count: number; total: number };
  sTierCovered: number;
  sTierTotal: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  gapCount: number;
  lessons: EvaluatedLesson[];
  studyNextQueue: EvaluatedLesson[];
  blockSummaries: BlockSummary[];
  divergenceAlerts: DivergenceAlert[];
  coreCommonTopics: CoreCommonTopic[];
  commonSisterExams: CommonSisterExam[];
}

export interface ThemeExamBadge {
  tier: ExamTier;
  tierLabel: string;
  prevalenceLevel: PrevalenceLevel;
  prevalenceLabel: PrevalenceLabel;
  prevalenceShortLabel: string;
  matchedLessonId: string | null;
  matchedTopicLabel: string | null;
  avgIncidence: number;
  maxBoost: number;
  divergenceAlert: boolean;
  gapTo90: number | null;
  suggestedQuestions: number;
  dosageMode: AdaptiveDosageMode;
  dosageLabel: string;
  dosageReason: string;
  posteriorAccuracy: number | null;
}

// ============================================================================
// 1. DADOS ESTATÍSTICOS REAIS DAS 3 BANCAS (SCMBH, FELUMA, PSU-MG)
// ============================================================================

export const EXAM_PROFILES: Record<ExamId, ExamProfile> = {
  FELUMA: {
    id: 'FELUMA',
    shortName: 'FELUMA',
    fullName: 'Fundação Educacional Lucas Machado (MG)',
    difficulty: 'Moderado alto',
    top10Absolute: [
      { topicKey: 'sus', area: 'Medicina Preventiva', label: 'SUS', value: 7.71 },
      { topicKey: 'perioperatorio_orl', area: 'Cirurgia Geral', label: 'Perioperatório e ORL', value: 5.02 },
      { topicKey: 'trauma', area: 'Cirurgia Geral', label: 'Trauma e consequências', value: 3.53 },
      { topicKey: 'oncologia_2', area: 'Cirurgia Geral', label: 'Oncologia II (TGI, próstata, pulmão, tireoide)', value: 3.48 },
      { topicKey: 'vigilancia_etica_do', area: 'Medicina Preventiva', label: 'Vigilância, ética, DO e saúde do trabalhador', value: 3.21 },
      { topicKey: 'imunizacao_itu', area: 'Pediatria', label: 'Imunização e ITU pediátrica', value: 3.14 },
      { topicKey: 'oncologia_1_go', area: 'Ginecologia e Obstetrícia', label: 'Oncologia I (mama, ovário, endométrio, colo)', value: 2.99 },
      { topicKey: 'crescimento_desenvolvimento', area: 'Pediatria', label: 'Crescimento, puberdade e desenvolvimento', value: 2.80 },
      { topicKey: 'neonatologia', area: 'Pediatria', label: 'Neonatologia', value: 2.74 },
      { topicKey: 'anticoncepcao_sua_endo', area: 'Ginecologia e Obstetrícia', label: 'Anticoncepção, sangramentos e endometriose', value: 2.67 },
    ],
    bottom5Absolute: [
      { topicKey: 'oftalmologia', area: 'Clínica Médica', label: 'Oftalmologia', value: 0.18 },
      { topicKey: 'intoxicacoes_preventiva', area: 'Medicina Preventiva', label: 'Intoxicações e animais peçonhentos (Prev.)', value: 0.23 },
      { topicKey: 'dor_lombar', area: 'Cirurgia Geral', label: 'Dor lombar (Síndrome álgica 3)', value: 0.24 },
      { topicKey: 'hidroeletrolitico', area: 'Clínica Médica', label: 'Distúrbio hidroeletrolítico e ácido-básico', value: 0.44 },
      { topicKey: 'tosse_cronica', area: 'Clínica Médica', label: 'Tosse crônica', value: 0.48 },
    ],
    top10RelativeBoost: [
      { topicKey: 'hemostasia', area: 'Clínica Médica', label: 'Distúrbios da hemostasia e trombose', value: 150 },
      { topicKey: 'leucemias_pancito', area: 'Clínica Médica', label: 'Leucemias, pancitopenias e linfonodomegalia', value: 67 },
      { topicKey: 'sus', area: 'Medicina Preventiva', label: 'SUS', value: 59 },
      { topicKey: 'tgi_superior', area: 'Cirurgia Geral', label: 'Disfagia, dispepsia e TGI superior', value: 53 },
      { topicKey: 'modificacoes_gravidez', area: 'Ginecologia e Obstetrícia', label: 'Diagnóstico de gravidez e modificações maternas', value: 53 },
      { topicKey: 'exantematicas', area: 'Pediatria', label: 'Doenças exantemáticas', value: 49 },
      { topicKey: 'vitalidade_puerperio', area: 'Ginecologia e Obstetrícia', label: 'Vitalidade fetal, sofrimento, fórcipe e puerpério', value: 36 },
      { topicKey: 'artrites', area: 'Clínica Médica', label: 'Artrites', value: 31 },
      { topicKey: 'imunizacao_itu', area: 'Pediatria', label: 'Imunização e ITU pediátrica', value: 29 },
      { topicKey: 'perioperatorio_orl', area: 'Cirurgia Geral', label: 'Perioperatório e ORL', value: 29 },
    ],
    sisterExams: [
      { name: 'Hospital Oftalmológico de Sorocaba (SP)', acronym: 'HOS', similarity: 90.75 },
      { name: 'Secretaria Municipal de Administração de Macaé (RJ)', acronym: 'SEMAD', similarity: 89.83 },
      { name: 'Faculdade de Medicina do ABC (SP)', acronym: 'ABC', similarity: 89.16 },
      { name: 'Casa de Caridade de Alfenas NSP Socorro (MG)', acronym: 'CCANSPS', similarity: 88.99 },
      { name: 'Hospital das Clínicas da FAMEMA (SP)', acronym: 'FAMEMA', similarity: 88.99 },
      { name: 'Santa Casa de Misericórdia de São Paulo (SP)', acronym: 'SCMSP', similarity: 88.97 },
      { name: 'Hospital Pequeno Príncipe (PR)', acronym: 'HPP', similarity: 88.83 },
      { name: 'Secretaria Estadual de Saúde de Pernambuco (PE)', acronym: 'SES-PE', similarity: 88.75 },
      { name: 'Comissão Estadual de Residência Médica do Amazonas (AM)', acronym: 'CERMAM', similarity: 88.75 },
      { name: 'Universidade do Estado do Pará - Belém (PA)', acronym: 'UEPA-BELÉM', similarity: 88.66 },
    ],
  },
  'PSU-MG': {
    id: 'PSU-MG',
    shortName: 'PSU-MG',
    fullName: 'Processo Seletivo Unificado de Minas Gerais',
    difficulty: 'Elevada',
    top10Absolute: [
      { topicKey: 'perioperatorio_orl', area: 'Cirurgia Geral', label: 'Perioperatório e ORL', value: 5.78 },
      { topicKey: 'sus', area: 'Medicina Preventiva', label: 'SUS', value: 4.08 },
      { topicKey: 'oncologia_1_go', area: 'Ginecologia e Obstetrícia', label: 'Oncologia I (mama, ovário, endométrio, colo)', value: 3.55 },
      { topicKey: 'oncologia_2', area: 'Cirurgia Geral', label: 'Oncologia II (TGI, próstata, pulmão, tireoide)', value: 3.53 },
      { topicKey: 'vigilancia_etica_do', area: 'Medicina Preventiva', label: 'Vigilância, ética, DO e saúde do trabalhador', value: 3.19 },
      { topicKey: 'trauma', area: 'Cirurgia Geral', label: 'Trauma e consequências', value: 3.14 },
      { topicKey: 'doencas_clinicas_gravidez', area: 'Ginecologia e Obstetrícia', label: 'Doenças clínicas na gravidez', value: 3.14 },
      { topicKey: 'crescimento_desenvolvimento', area: 'Pediatria', label: 'Crescimento, puberdade e desenvolvimento', value: 2.82 },
      { topicKey: 'neonatologia', area: 'Pediatria', label: 'Neonatologia', value: 2.74 },
      { topicKey: 'aleitamento_diarreia_ped', area: 'Pediatria', label: 'Aleitamento materno e diarreia aguda', value: 2.57 },
    ],
    bottom5Absolute: [
      { topicKey: 'intoxicacoes_preventiva', area: 'Medicina Preventiva', label: 'Intoxicações e animais peçonhentos (Prev.)', value: 0.24 },
      { topicKey: 'hemostasia', area: 'Clínica Médica', label: 'Distúrbios da hemostasia e trombose', value: 0.25 },
      { topicKey: 'dor_lombar', area: 'Cirurgia Geral', label: 'Dor lombar (Síndrome álgica 3)', value: 0.28 },
      { topicKey: 'oftalmologia', area: 'Clínica Médica', label: 'Oftalmologia', value: 0.35 },
      { topicKey: 'ortopedia', area: 'Cirurgia Geral', label: 'Ortopedia (adulto)', value: 0.45 },
    ],
    top10RelativeBoost: [
      { topicKey: 'hidroeletrolitico', area: 'Clínica Médica', label: 'Distúrbio hidroeletrolítico e ácido-básico', value: 144 },
      { topicKey: 'imunodeficiencias', area: 'Clínica Médica', label: 'Síndromes de imunodeficiência', value: 69 },
      { topicKey: 'leucemias_pancito', area: 'Clínica Médica', label: 'Leucemias, pancitopenias e linfonodomegalia', value: 60 },
      { topicKey: 'ciclo_distopia_iu', area: 'Ginecologia e Obstetrícia', label: 'Ciclo menstrual, distopia e incontinência urinária', value: 53 },
      { topicKey: 'sindromes_febris', area: 'Clínica Médica', label: 'Síndromes febris', value: 49 },
      { topicKey: 'perioperatorio_orl', area: 'Cirurgia Geral', label: 'Perioperatório e ORL', value: 49 },
      { topicKey: 'aleitamento_diarreia_ped', area: 'Pediatria', label: 'Aleitamento materno e diarreia aguda', value: 46 },
      { topicKey: 'cefaleias', area: 'Clínica Médica', label: 'Cefaleias primárias e secundárias', value: 43 },
      { topicKey: 'anemias', area: 'Clínica Médica', label: 'Anemias carenciais e hemolíticas', value: 41 },
      { topicKey: 'hipertensao_porta', area: 'Cirurgia Geral', label: 'Hipertensão porta e insuficiência hepática', value: 34 },
    ],
    sisterExams: [
      { name: 'Hospital Adventista Silvestre (RJ)', acronym: 'HAS', similarity: 89.31 },
      { name: 'Sistema Revalida - INEP (DF)', acronym: 'REVALIDA-INEP', similarity: 88.54 },
      { name: 'Universidade de Ribeirão Preto (SP)', acronym: 'UNAERP', similarity: 88.41 },
      { name: 'HUBFS / João Barros Barreto (PA)', acronym: 'HUBFS-HUJBB', similarity: 88.30 },
      { name: 'Faculdade de Medicina do ABC (SP)', acronym: 'ABC', similarity: 88.29 },
      { name: 'Instituto Fernandes Figueira (RJ)', acronym: 'IFF', similarity: 88.26 },
      { name: 'Secretaria Municipal de Administração de Macaé (RJ)', acronym: 'SEMAD', similarity: 88.19 },
      { name: 'IPSEMG (MG)', acronym: 'IPSEMG', similarity: 88.00 },
      { name: 'Santa Casa de Misericórdia de Ribeirão Preto (SP)', acronym: 'SCMRP', similarity: 87.93 },
      { name: 'Hospital Sírio-Libanês (SP)', acronym: 'HSL-SP', similarity: 87.81 },
    ],
  },
  SCMBH: {
    id: 'SCMBH',
    shortName: 'SCMBH',
    fullName: 'Santa Casa de Misericórdia de Belo Horizonte (MG)',
    difficulty: 'Elevada',
    top10Absolute: [
      { topicKey: 'sus', area: 'Medicina Preventiva', label: 'SUS', value: 6.06 },
      { topicKey: 'vigilancia_etica_do', area: 'Medicina Preventiva', label: 'Vigilância, ética, DO e saúde do trabalhador', value: 4.27 },
      { topicKey: 'doencas_clinicas_gravidez', area: 'Ginecologia e Obstetrícia', label: 'Doenças clínicas na gravidez', value: 3.33 },
      { topicKey: 'perioperatorio_orl', area: 'Cirurgia Geral', label: 'Perioperatório e ORL', value: 3.20 },
      { topicKey: 'oncologia_2', area: 'Cirurgia Geral', label: 'Oncologia II (TGI, próstata, pulmão, tireoide)', value: 3.18 },
      { topicKey: 'estudos_epidemiologicos', area: 'Medicina Preventiva', label: 'Estudos epidemiológicos e epidemiologia clínica', value: 2.95 },
      { topicKey: 'trauma', area: 'Cirurgia Geral', label: 'Trauma e consequências', value: 2.93 },
      { topicKey: 'oncologia_1_go', area: 'Ginecologia e Obstetrícia', label: 'Oncologia I (mama, ovário, endométrio, colo)', value: 2.85 },
      { topicKey: 'ists_go', area: 'Ginecologia e Obstetrícia', label: 'Síndromes de transmissão sexual (GO)', value: 2.60 },
      { topicKey: 'pneumonia_bacterianas', area: 'Clínica Médica', label: 'Pneumonia típica/atípica e infecções bacterianas', value: 2.58 },
    ],
    bottom5Absolute: [
      { topicKey: 'dor_lombar', area: 'Cirurgia Geral', label: 'Dor lombar (Síndrome álgica 3)', value: 0.21 },
      { topicKey: 'intoxicacoes_preventiva', area: 'Medicina Preventiva', label: 'Intoxicações e animais peçonhentos (Prev.)', value: 0.25 },
      { topicKey: 'oftalmologia', area: 'Clínica Médica', label: 'Oftalmologia', value: 0.27 },
      { topicKey: 'ortopedia', area: 'Cirurgia Geral', label: 'Ortopedia (adulto)', value: 0.37 },
      { topicKey: 'leucemias_pancito', area: 'Clínica Médica', label: 'Leucemias, pancitopenias e linfonodomegalia', value: 0.38 },
    ],
    top10RelativeBoost: [
      { topicKey: 'ciclo_distopia_iu', area: 'Ginecologia e Obstetrícia', label: 'Ciclo menstrual, distopia e incontinência urinária', value: 111 },
      { topicKey: 'pneumonia_bacterianas', area: 'Clínica Médica', label: 'Pneumonia típica/atípica e infecções bacterianas', value: 91 },
      { topicKey: 'vasculites_colagenoses', area: 'Clínica Médica', label: 'Vasculites e colagenoses', value: 70 },
      { topicKey: 'sindrome_diarreica_cm', area: 'Clínica Médica', label: 'Síndrome diarreica', value: 63 },
      { topicKey: 'respiratorias_ped', area: 'Pediatria', label: 'Síndromes respiratórias na infância', value: 61 },
      { topicKey: 'artrites', area: 'Clínica Médica', label: 'Artrites', value: 51 },
      { topicKey: 'vitalidade_puerperio', area: 'Ginecologia e Obstetrícia', label: 'Vitalidade fetal, sofrimento, fórcipe e puerpério', value: 47 },
      { topicKey: 'anemias', area: 'Clínica Médica', label: 'Anemias carenciais e hemolíticas', value: 46 },
      { topicKey: 'hemostasia', area: 'Clínica Médica', label: 'Distúrbios da hemostasia e trombose', value: 44 },
      { topicKey: 'tgi_superior', area: 'Cirurgia Geral', label: 'Disfagia, dispepsia e TGI superior', value: 29 },
    ],
    sisterExams: [
      { name: 'Secretaria Municipal de Administração de Macaé (RJ)', acronym: 'SEMAD', similarity: 88.29 },
      { name: 'Faculdade de Medicina do ABC (SP)', acronym: 'ABC', similarity: 88.13 },
      { name: 'Hospital Israelita Albert Einstein (SP)', acronym: 'HIAE', similarity: 88.12 },
      { name: 'Hospital Oftalmológico de Sorocaba (SP)', acronym: 'HOS', similarity: 87.98 },
      { name: 'Hospital Santa Rita de Cássia (ES)', acronym: 'HSRC', similarity: 87.94 },
      { name: 'Hospital Universitário Pedro Ernesto (RJ)', acronym: 'UERJ', similarity: 87.61 },
      { name: 'Fundação Educacional Lucas Machado (MG)', acronym: 'FELUMA', similarity: 87.38 },
      { name: 'Hospital Regional de Presidente Prudente (SP)', acronym: 'HRPP', similarity: 87.34 },
      { name: 'Universidade de Ribeirão Preto (SP)', acronym: 'UNAERP', similarity: 87.17 },
      { name: 'Sistema Revalida - INEP (DF)', acronym: 'REVALIDA-INEP', similarity: 87.12 },
    ],
  },
};

// ============================================================================
// 1B. CALENDÁRIO OFICIAL VERIFICADO E PROJEÇÃO DO PRÓXIMO CICLO
// ============================================================================

export const EXAM_OFFICIAL_CALENDAR: Record<ExamId, ExamScheduleEntry> = {
  FELUMA: {
    examId: 'FELUMA',
    organizer: 'Feluma Concursos',
    lastOfficialEdital: 'Edital nº 019/2026',
    lastOfficialDate: '2026-09-27',
    nextOfficialDate: null,
    projectedNextDate: '2027-09-26',
    patternNote: 'Padrão histórico: último domingo de setembro',
  },
  SCMBH: {
    examId: 'SCMBH',
    organizer: 'IBGP',
    lastOfficialEdital: 'Edital nº 005/2026',
    lastOfficialDate: '2026-11-21',
    nextOfficialDate: null,
    projectedNextDate: '2027-11-20',
    patternNote: 'Padrão histórico: penúltimo sábado de novembro',
  },
  'PSU-MG': {
    examId: 'PSU-MG',
    organizer: 'AREMG',
    lastOfficialEdital: 'PSU-MG 2027',
    lastOfficialDate: '2026-11-22',
    nextOfficialDate: null,
    projectedNextDate: '2027-11-21',
    patternNote: 'Padrão histórico: penúltimo domingo de novembro',
  },
};

function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysFromTodayISO(targetISO: string, todayISO: string): number {
  const t = parseLocalDateISO(targetISO);
  const b = parseLocalDateISO(todayISO);
  if (!t || !b) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round(
    (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) /
    msPerDay
  );
}

/**
 * Resolve automaticamente as datas das provas selecionadas usando os editais oficiais
 * divulgados e projeção transparente do próximo ciclo quando a prova anterior já ocorreu.
 */
export function resolveExamCalendar(
  selectedExams?: ExamId[],
  today: Date = new Date()
): ResolvedExamCalendar {
  const examsToResolve = sanitizeExams(selectedExams);
  const todayISO = formatLocalDateISO(today);

  const exams: ResolvedExamDate[] = examsToResolve.map((examId) => {
    const entry = EXAM_OFFICIAL_CALENDAR[examId];
    let effectiveDate: string;
    let status: ExamDateStatus;

    if (entry.nextOfficialDate && entry.nextOfficialDate >= todayISO) {
      effectiveDate = entry.nextOfficialDate;
      status = 'official';
    } else if (entry.lastOfficialDate >= todayISO) {
      effectiveDate = entry.lastOfficialDate;
      status = 'official';
    } else {
      effectiveDate = entry.projectedNextDate;
      status = 'projected';
    }

    return {
      ...entry,
      effectiveDate,
      status,
      daysRemaining: Math.max(0, diffDaysFromTodayISO(effectiveDate, todayISO)),
    };
  });

  exams.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  const primaryExam = exams[0];

  return {
    todayISO,
    exams,
    primaryExam,
    primaryExamDate: primaryExam.effectiveDate,
  };
}

export function getAutomaticExamDate(
  selectedExams?: ExamId[],
  today: Date = new Date()
): string {
  return resolveExamCalendar(selectedExams, today).primaryExamDate;
}

export const COMMON_SISTER_EXAMS: CommonSisterExam[] = [
  {
    acronym: 'SEMAD',
    name: 'Secretaria Municipal de Administração de Macaé (RJ)',
    exams: ['FELUMA', 'SCMBH', 'PSU-MG'],
    similarities: { FELUMA: 89.83, SCMBH: 88.29, 'PSU-MG': 88.19 },
    averageSimilarity: 88.77,
    similarityLabel: 'Muito Alta',
    note: 'Presente entre as mais parecidas nas 3 bancas MG',
  },
  {
    acronym: 'ABC',
    name: 'Faculdade de Medicina do ABC (SP)',
    exams: ['FELUMA', 'PSU-MG', 'SCMBH'],
    similarities: { FELUMA: 89.16, 'PSU-MG': 88.29, SCMBH: 88.13 },
    averageSimilarity: 88.53,
    similarityLabel: 'Muito Alta',
    note: 'Presente entre as mais parecidas nas 3 bancas MG',
  },
  {
    acronym: 'HOS',
    name: 'Hospital Oftalmológico de Sorocaba (SP)',
    exams: ['FELUMA', 'SCMBH'],
    similarities: { FELUMA: 90.75, SCMBH: 87.98 },
    averageSimilarity: 89.37,
    similarityLabel: 'Muito Alta',
    note: 'Destaque em 2 das 3 bancas (principal referência da FELUMA)',
  },
  {
    acronym: 'REVALIDA-INEP',
    name: 'Sistema Revalida - INEP (DF)',
    exams: ['PSU-MG', 'SCMBH'],
    similarities: { 'PSU-MG': 88.54, SCMBH: 87.12 },
    averageSimilarity: 87.83,
    similarityLabel: 'Alta',
    note: 'Destaque em 2 das 3 bancas (forte referência para PSU-MG)',
  },
  {
    acronym: 'UNAERP',
    name: 'Universidade de Ribeirão Preto (SP)',
    exams: ['PSU-MG', 'SCMBH'],
    similarities: { 'PSU-MG': 88.41, SCMBH: 87.17 },
    averageSimilarity: 87.79,
    similarityLabel: 'Alta',
    note: 'Destaque em 2 das 3 bancas',
  },
  {
    acronym: 'FELUMA↔SCMBH',
    name: 'Referência cruzada interna MG (FELUMA como prova irmã da SCMBH)',
    exams: ['SCMBH', 'FELUMA'],
    similarities: { SCMBH: 87.38 },
    averageSimilarity: 87.38,
    similarityLabel: 'Alta',
    note: 'Use provas antigas da própria trinca como simulado de calibração',
  },
];

export const CORE_COMMON_TOPICS: CoreCommonTopic[] = [
  {
    topicKey: 'sus',
    area: 'Medicina Preventiva',
    label: 'SUS (História, Legislação, Financiamento, APS/ESF)',
    incidences: { FELUMA: 7.71, SCMBH: 6.06, 'PSU-MG': 4.08 },
    averageIncidence: 5.95,
  },
  {
    topicKey: 'perioperatorio_orl',
    area: 'Cirurgia Geral',
    label: 'Perioperatório e ORL',
    incidences: { 'PSU-MG': 5.78, FELUMA: 5.02, SCMBH: 3.20 },
    averageIncidence: 4.67,
  },
  {
    topicKey: 'vigilancia_etica_do',
    area: 'Medicina Preventiva',
    label: 'Vigilância em Saúde, Ética, DO e Saúde do Trabalhador',
    incidences: { SCMBH: 4.27, FELUMA: 3.21, 'PSU-MG': 3.19 },
    averageIncidence: 3.56,
  },
  {
    topicKey: 'oncologia_2',
    area: 'Cirurgia Geral',
    label: 'Oncologia II (TGI, próstata, pulmão, tireoide)',
    incidences: { 'PSU-MG': 3.53, FELUMA: 3.48, SCMBH: 3.18 },
    averageIncidence: 3.40,
  },
  {
    topicKey: 'trauma',
    area: 'Cirurgia Geral',
    label: 'Trauma e suas consequências',
    incidences: { FELUMA: 3.53, 'PSU-MG': 3.14, SCMBH: 2.93 },
    averageIncidence: 3.20,
  },
  {
    topicKey: 'oncologia_1_go',
    area: 'Ginecologia e Obstetrícia',
    label: 'Oncologia I GO (mama, ovário, endométrio, colo)',
    incidences: { 'PSU-MG': 3.55, FELUMA: 2.99, SCMBH: 2.85 },
    averageIncidence: 3.13,
  },
];

export const DIVERGENCE_ALERTS: DivergenceAlert[] = [
  {
    topicKey: 'hidroeletrolitico',
    area: 'Clínica Médica',
    label: 'Distúrbio hidroeletrolítico e ácido-básico',
    lowExams: [{ exam: 'FELUMA', value: 0.44 }],
    highExams: [{ exam: 'PSU-MG', boost: 144 }],
    summary: 'Irrelevante na FELUMA, mas Alta Prevalência no PSU-MG',
  },
  {
    topicKey: 'hemostasia',
    area: 'Clínica Médica',
    label: 'Distúrbios da hemostasia e trombose',
    lowExams: [{ exam: 'PSU-MG', value: 0.25 }],
    highExams: [
      { exam: 'FELUMA', boost: 150 },
      { exam: 'SCMBH', boost: 44 },
    ],
    summary: 'Irrelevante no PSU-MG, mas Alta Prevalência na FELUMA e Média na SCMBH',
  },
  {
    topicKey: 'leucemias_pancito',
    area: 'Clínica Médica',
    label: 'Leucemias, pancitopenias e linfonodomegalia',
    lowExams: [{ exam: 'SCMBH', value: 0.38 }],
    highExams: [
      { exam: 'FELUMA', boost: 67 },
      { exam: 'PSU-MG', boost: 60 },
    ],
    summary: 'Irrelevante na SCMBH, mas Alta Prevalência na FELUMA e no PSU-MG',
  },
];

// ============================================================================
// 2. NORMALIZAÇÃO, ALIASES E GUARDRAILS ANTI-FALSO-POSITIVO
// ============================================================================

const STOPWORDS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos',
  'para', 'com', 'por', 'seu', 'sua', 'seus', 'suas', 'ou', 'a', 'o', 'as', 'os',
]);

export function normalizeText(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[()[\]{}:;,./!?'"“”‘’–—-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeSignificant(raw?: string | null): string[] {
  return normalizeText(raw)
    .split(' ')
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

interface AliasRule {
  topicKey: string;
  label: string;
  allowedAreas?: MedcofArea[];
  keywords: string[];
  exclude?: string[];
}

const TOPIC_ALIAS_RULES: AliasRule[] = [
  {
    topicKey: 'sus',
    label: 'SUS',
    allowedAreas: ['Medicina Preventiva'],
    keywords: [
      'historia principios sus',
      'legislacao sus',
      'financiamento sus',
      'redes atencao saude',
      'atencao primaria saude',
      'estrategia saude familia',
      'financiamento aps',
      'ferramentas aps',
      'diabetes sus',
      'determinacao social processo saude',
      'niveis prevencao',
      'saude privada suplementar judicializacao',
      'atencao saude populacoes especificas',
    ],
  },
  {
    topicKey: 'vigilancia_etica_do',
    label: 'Vigilância, Ética, DO e Trabalho',
    allowedAreas: ['Medicina Preventiva', 'Pediatria'],
    keywords: [
      'vigilancia saude',
      'declaracao obito',
      'etica medica',
      'etica pediatria',
      'telessaude publicidade medica',
      'saude trabalhador',
      'acidente trabalho',
      'pneumoconioses',
      'resoa',
      'registro saude orientado',
      'metodo clinico centrado pessoa',
    ],
  },
  {
    topicKey: 'estudos_epidemiologicos',
    label: 'Estudos epidemiológicos',
    allowedAreas: ['Medicina Preventiva'],
    keywords: [
      'estudos epidemiologicos',
      'estudos transversais',
      'estudos longitudinais',
      'coorte caso controle',
      'ensaios clinicos',
      'revisao sistematica metanalise',
      'medicina baseada evidencias',
      'testes diagnosticos',
      'indicadores saude',
      'medidas associacao',
      'associacao causalidade',
      'rastreamentos',
      'significancia estatistica',
    ],
  },
  {
    topicKey: 'perioperatorio_orl',
    label: 'Perioperatório e ORL',
    allowedAreas: ['Cirurgia Geral', 'Clínica Médica', 'Pediatria'],
    keywords: [
      'pre operatorio',
      'remit pos operatorio',
      'perioperatorio',
      'nutricao perioperatoria',
      'anestesiologia',
      'anestesicos locais',
      'cicatrizacao lesoes pressao',
      'otologia',
      'rinologia',
      'bucofaringolaringologia',
      'otites perda auditiva',
      'rinites afeccoes laringe',
    ],
  },
  {
    topicKey: 'trauma',
    label: 'Trauma e consequências',
    allowedAreas: ['Cirurgia Geral', 'Pediatria'],
    keywords: [
      'introducao trauma',
      'trauma vias aereas',
      'trauma medidas auxiliares',
      'trauma populacoes especiais',
      'trauma torax',
      'trauma urologico',
      'trauma abdominal',
      'trauma musculoesqueletico',
      'trauma pescoco',
      'trauma pelve',
      'trauma raquimedular',
      'trauma cranioencefalico',
      'trauma encerramento',
      'trauma vascular',
      'traumatismo cranioencefalico',
      'politrauma',
      'queimaduras',
      'choque ressuscitacao hemostatica',
    ],
  },
  {
    topicKey: 'oncologia_2',
    label: 'Oncologia II',
    allowedAreas: ['Cirurgia Geral'],
    keywords: [
      'cancer esofago',
      'cancer estomago',
      'outras neoplasias gastricas',
      'cancer colorretal',
      'adenocarcinoma pancreas',
      'carcinoma hepatocelular',
      'metastases hepaticas',
      'cancer pulmao',
      'cabeca pescoco tireoide',
      'uro oncologia',
      'oncocirurgia',
      'cec cabeca pescoco',
      'cancer pele nao melanoma',
    ],
  },
  {
    topicKey: 'oncologia_1_go',
    label: 'Oncologia I (GO)',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: [
      'cancer mama',
      'propedeutica mamaria',
      'principais sintomas mastologia',
      'classificacao lesoes benignas mastologia',
      'cancer colo utero',
      'cancer ovario',
      'tumores anexiais',
      'cancer endometrio',
      'hiperplasia endometrial',
    ],
  },
  {
    topicKey: 'anticoncepcao_sua_endo',
    label: 'Anticoncepção, sangramentos e endometriose',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: ['anticoncepcao', 'sangramento uterino anormal', 'endometriose'],
  },
  {
    topicKey: 'ciclo_distopia_iu',
    label: 'Ciclo menstrual, distopia e incontinência urinária',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: [
      'fisiologia menstrual',
      'amenorreia',
      'prolapso genital',
      'incontinencia urinaria',
      'propedeutica uroginecologia',
      'sindrome climaterica',
      'terapia hormonal',
    ],
  },
  {
    topicKey: 'doencas_clinicas_gravidez',
    label: 'Doenças clínicas na gravidez',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: [
      'sindromes hipertensivas gestacao',
      'diabetes gestacao',
      'infeccoes gravidez',
      'cardiopatias gravidez',
      'outras intercorrencias clinicas gestacao',
      'doenca hemolitica perinatal',
    ],
  },
  {
    topicKey: 'modificacoes_gravidez',
    label: 'Diagnóstico de gravidez e modificações maternas',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: ['modificacoes organismo materno', 'assistencia pre natal', 'ultrassonografia obstetricia'],
  },
  {
    topicKey: 'vitalidade_puerperio',
    label: 'Vitalidade fetal, sofrimento e puerpério',
    allowedAreas: ['Ginecologia e Obstetrícia'],
    keywords: [
      'avaliacao vitalidade fetal',
      'sofrimento fetal agudo',
      'sofrimento fetal cronico',
      'puerperio',
      'hemorragia pos parto',
      'assistencia parto',
      'restricao crescimento intrauterino',
    ],
  },
  {
    topicKey: 'ists_go',
    label: 'Síndromes de transmissão sexual (GO)',
    allowedAreas: ['Ginecologia e Obstetrícia', 'Clínica Médica'],
    keywords: [
      'corrimentos vaginais',
      'doenca inflamatoria pelvica',
      'ulceras genitais',
      'doencas vulva vagina',
      'sifilis',
    ],
  },
  {
    topicKey: 'imunizacao_itu',
    label: 'Imunização e ITU pediátrica',
    allowedAreas: ['Pediatria'],
    keywords: ['vacinacao pediatria', 'infeccao trato urinario itu pediatria'],
  },
  {
    topicKey: 'crescimento_desenvolvimento',
    label: 'Crescimento, puberdade e desenvolvimento',
    allowedAreas: ['Pediatria'],
    keywords: [
      'crescimento baixa estatura',
      'desenvolvimento infantil',
      'puberdade',
      'desnutricao vitaminas',
      'nutrologia pediatria',
      'obesidade sindrome metabolica',
    ],
  },
  {
    topicKey: 'neonatologia',
    label: 'Neonatologia',
    allowedAreas: ['Pediatria'],
    keywords: [
      'reanimacao neonatal',
      'ictericia colestase neonatal',
      'triagens neonatais',
      'disturbios metabolicos neonatais',
      'outras doencas neonatais',
      'sepse neonatal',
      'desconforto respiratorio neonatal',
      'nutricao pre termo',
      'infeccoes congenitas',
    ],
  },
  {
    topicKey: 'aleitamento_diarreia_ped',
    label: 'Aleitamento materno e diarreia aguda',
    allowedAreas: ['Pediatria'],
    keywords: ['aleitamento materno', 'diarreia aguda', 'alimentacao infantil'],
  },
  {
    topicKey: 'exantematicas',
    label: 'Doenças exantemáticas',
    allowedAreas: ['Pediatria'],
    keywords: ['doencas exantematicas'],
  },
  {
    topicKey: 'respiratorias_ped',
    label: 'Síndromes respiratórias na infância',
    allowedAreas: ['Pediatria'],
    keywords: [
      'pneumonias pediatria',
      'bronquiolite coqueluche',
      'infeccoes vias aereas superiores',
      'asma pediatria',
      'fibrose cistica',
    ],
  },
  {
    topicKey: 'hidroeletrolitico',
    label: 'Distúrbio hidroeletrolítico e ácido-básico',
    allowedAreas: ['Clínica Médica'],
    keywords: [
      'gasometria arterial',
      'disturbios sodio',
      'disturbios potassio',
      'outros disturbios hidroeletroliticos',
    ],
  },
  {
    topicKey: 'hemostasia',
    label: 'Distúrbios da hemostasia e trombose',
    allowedAreas: ['Clínica Médica', 'Pediatria', 'Cirurgia Geral'],
    keywords: [
      'coagulacao hemostasia',
      'hemostasia disturbios hemorragicos',
      'trombose venosa profunda',
      'tromboembolismo pulmonar',
      'tromboelastograma',
    ],
  },
  {
    topicKey: 'leucemias_pancito',
    label: 'Leucemias, pancitopenias e linfonodomegalia',
    allowedAreas: ['Clínica Médica'],
    keywords: ['oncohematologia', 'avaliacao global hemograma'],
  },
  {
    topicKey: 'anemias',
    label: 'Anemias carenciais e hemolíticas',
    allowedAreas: ['Clínica Médica', 'Pediatria'],
    keywords: [
      'anemias hipoproliferativas',
      'anemias hemoliticas',
      'anemia falciforme',
      'anemia ferropriva talassemia',
    ],
  },
  {
    topicKey: 'artrites',
    label: 'Artrites',
    allowedAreas: ['Clínica Médica', 'Pediatria'],
    keywords: [
      'artrites microcristalinas',
      'introducao artrites artrite reumatoide',
      'espondiloartrites',
      'artrite idiopatica juvenil',
      'osteoartrite',
    ],
  },
  {
    topicKey: 'vasculites_colagenoses',
    label: 'Vasculites e colagenoses',
    allowedAreas: ['Clínica Médica'],
    keywords: [
      'vasculites',
      'lupus eritematoso sistemico',
      'esclerose sistemica',
      'miopatias autoimunes',
      'doenca sjogren',
    ],
  },
  {
    topicKey: 'pneumonia_bacterianas',
    label: 'Pneumonia e grandes síndromes bacterianas',
    allowedAreas: ['Clínica Médica'],
    keywords: [
      'pneumonia adquirida comunidade',
      'antibioticos',
      'infeccoes nosocomiais',
      'tuberculose',
    ],
  },
  {
    topicKey: 'sindrome_diarreica_cm',
    label: 'Síndrome diarreica',
    allowedAreas: ['Clínica Médica'],
    keywords: ['diarreia agudas colite pseudomembranosa', 'diarreias cronicas'],
  },
  {
    topicKey: 'tgi_superior',
    label: 'Disfagia, dispepsia e TGI superior',
    allowedAreas: ['Clínica Médica', 'Cirurgia Geral'],
    keywords: [
      'dispepsia drge',
      'ulcera peptica pylori',
      'disfagia acalasia',
      'disfagia esofagite eosinofilica',
      'hernias hiato',
    ],
  },
  {
    topicKey: 'hipertensao_porta',
    label: 'Hipertensão porta e insuficiência hepática',
    allowedAreas: ['Clínica Médica', 'Cirurgia Geral'],
    keywords: ['cirrose hepatica', 'doencas hepaticas cbp cep hai', 'figado perdidos'],
  },
  {
    topicKey: 'imunodeficiencias',
    label: 'Síndromes de imunodeficiência',
    allowedAreas: ['Clínica Médica', 'Pediatria'],
    keywords: ['hiv doencas oportunistas', 'hiv pediatria', 'imunodeficiencias pediatra'],
  },
  {
    topicKey: 'sindromes_febris',
    label: 'Síndromes febris',
    allowedAreas: ['Clínica Médica', 'Pediatria'],
    keywords: [
      'febre sinais localizatorios',
      'arboviroses',
      'ictericias febris febre maculosa',
      'doencas virais pandemicas',
    ],
  },
  {
    topicKey: 'cefaleias',
    label: 'Cefaleias',
    allowedAreas: ['Clínica Médica'],
    keywords: ['cefaleias'],
  },
  // --- Guardrails de Baixa Incidência (áreas estritamente separadas!) ---
  {
    topicKey: 'oftalmologia',
    label: 'Oftalmologia',
    allowedAreas: ['Clínica Médica'],
    keywords: ['oftalmologia generalista'],
    exclude: ['oftalmopediatria'],
  },
  {
    topicKey: 'ortopedia',
    label: 'Ortopedia (adulto)',
    allowedAreas: ['Cirurgia Geral'],
    keywords: ['ortopedia'],
    exclude: ['ortopedia pediatrica'],
  },
  {
    topicKey: 'intoxicacoes_preventiva',
    label: 'Intoxicações e animais peçonhentos (Preventiva)',
    allowedAreas: ['Medicina Preventiva'],
    keywords: ['intoxicacoes perda auditiva', 'intoxicacoes animais peconhentos'],
    exclude: ['intoxicacoes exogenas', 'peconhentos raiva tetano'],
  },
  {
    topicKey: 'dor_lombar',
    label: 'Dor lombar',
    allowedAreas: ['Cirurgia Geral', 'Clínica Médica'],
    keywords: ['dor lombar', 'lombalgia'],
  },
  {
    topicKey: 'tosse_cronica',
    label: 'Tosse crônica',
    allowedAreas: ['Clínica Médica'],
    keywords: ['tosse cronica'],
  },
];

function stripStopwords(raw?: string | null): string {
  return normalizeText(raw)
    .split(' ')
    .filter((token) => token.length > 0 && !STOPWORDS.has(token))
    .join(' ');
}

function matchTopicKeysForLesson(lesson: Pick<MedcofLesson, 'title' | 'area'>): string[] {
  const normTitle = stripStopwords(lesson.title);
  const matched = new Set<string>();

  for (const rule of TOPIC_ALIAS_RULES) {
    if (rule.allowedAreas && !rule.allowedAreas.includes(lesson.area)) {
      continue;
    }
    if (rule.exclude && rule.exclude.some((ex) => normTitle.includes(stripStopwords(ex)))) {
      continue;
    }
    if (rule.keywords.some((kw) => normTitle.includes(stripStopwords(kw)))) {
      matched.add(rule.topicKey);
    }
  }

  return Array.from(matched);
}

// Lookup index pré-calculado por banca para velocidade O(1)
const EXAM_TOPIC_INDEX: Record<
  ExamId,
  { abs: Map<string, number>; boost: Map<string, number>; low: Set<string> }
> = (() => {
  const idx = {} as Record<
    ExamId,
    { abs: Map<string, number>; boost: Map<string, number>; low: Set<string> }
  >;
  for (const examId of ALL_EXAMS) {
    const profile = EXAM_PROFILES[examId];
    const abs = new Map<string, number>();
    const boost = new Map<string, number>();
    const low = new Set<string>();

    for (const s of profile.top10Absolute) abs.set(s.topicKey, s.value);
    for (const s of profile.top10RelativeBoost) boost.set(s.topicKey, s.value);
    for (const s of profile.bottom5Absolute) low.add(s.topicKey);

    idx[examId] = { abs, boost, low };
  }
  return idx;
})();

const TOPIC_LABEL_MAP = new Map<string, string>();
for (const r of TOPIC_ALIAS_RULES) TOPIC_LABEL_MAP.set(r.topicKey, r.label);

// ============================================================================
// 3. PERSISTÊNCIA LOCAL (medstudium_exam_strategy_v2 + fallback em memória)
// ============================================================================

const memoryStore = new Map<string, string>();

const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignora indisponibilidade de storage
    }
    return memoryStore.has(key) ? memoryStore.get(key)! : null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // ignora indisponibilidade de storage
    }
    memoryStore.set(key, value);
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // ignora indisponibilidade de storage
    }
    memoryStore.delete(key);
  },
};

export function sanitizeDailyQuestionGoal(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DAILY_QUESTION_GOAL;
  return Math.min(MAX_DAILY_QUESTION_GOAL, Math.max(MIN_DAILY_QUESTION_GOAL, Math.round(n)));
}

export function createDefaultExamStrategyState(): ExamStrategyState {
  return {
    selectedExams: [...ALL_EXAMS],
    currentBlock: 1,
    completedLessonIds: [],
    lessonThemeLinks: {},
    targetAccuracy: 90,
    dailyQuestionGoal: DEFAULT_DAILY_QUESTION_GOAL,
  };
}

function sanitizeExams(raw: unknown): ExamId[] {
  if (!Array.isArray(raw)) return [...ALL_EXAMS];
  const valid = raw.filter((e): e is ExamId => ALL_EXAMS.includes(e as ExamId));
  return valid.length > 0 ? Array.from(new Set(valid)) : [...ALL_EXAMS];
}

export function loadExamStrategy(): ExamStrategyState {
  const defaults = createDefaultExamStrategyState();
  const raw = safeStorage.getItem(EXAM_STRATEGY_STORAGE_KEY);
  if (!raw) {
    const legacyRaw = safeStorage.getItem(LEGACY_EXAM_STRATEGY_STORAGE_KEY);
    if (legacyRaw) {
      try {
        const legacy = JSON.parse(legacyRaw);
        if (legacy && typeof legacy === 'object') {
          const currentBlock = Number(legacy.currentBlock);
          const migrated: ExamStrategyState = {
            selectedExams: sanitizeExams(legacy.selectedExams),
            currentBlock:
              Number.isFinite(currentBlock) && currentBlock >= 1 && currentBlock <= MEDCOF_TOTAL_BLOCKS
                ? Math.floor(currentBlock)
                : defaults.currentBlock,
            completedLessonIds: [],
            lessonThemeLinks:
              legacy.lessonThemeLinks && typeof legacy.lessonThemeLinks === 'object'
                ? (legacy.lessonThemeLinks as Record<string, string>)
                : {},
            targetAccuracy: legacy.targetAccuracy === 80 ? 80 : 90,
            dailyQuestionGoal: sanitizeDailyQuestionGoal(legacy.dailyQuestionGoal),
          };
          saveExamStrategy(migrated);
          safeStorage.removeItem(LEGACY_EXAM_STRATEGY_STORAGE_KEY);
          return migrated;
        }
      } catch {
        // ignora erro ao ler estado legado
      }
      safeStorage.removeItem(LEGACY_EXAM_STRATEGY_STORAGE_KEY);
    }
    return defaults;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const currentBlock = Number(parsed.currentBlock);
    const targetAccuracy: TargetAccuracy = parsed.targetAccuracy === 80 ? 80 : 90;

    return {
      selectedExams: sanitizeExams(parsed.selectedExams),
      currentBlock:
        Number.isFinite(currentBlock) && currentBlock >= 1 && currentBlock <= MEDCOF_TOTAL_BLOCKS
          ? Math.floor(currentBlock)
          : defaults.currentBlock,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? Array.from(new Set(parsed.completedLessonIds.filter((x: unknown): x is string => typeof x === 'string')))
        : [],
      lessonThemeLinks:
        parsed.lessonThemeLinks && typeof parsed.lessonThemeLinks === 'object'
          ? (parsed.lessonThemeLinks as Record<string, string>)
          : {},
      targetAccuracy,
      dailyQuestionGoal: sanitizeDailyQuestionGoal(parsed.dailyQuestionGoal),
    };
  } catch {
    return defaults;
  }
}

export function saveExamStrategy(nextState: ExamStrategyState): ExamStrategyState {
  const normalized: ExamStrategyState = {
    selectedExams: sanitizeExams(nextState.selectedExams),
    currentBlock: Math.min(MEDCOF_TOTAL_BLOCKS, Math.max(1, Math.floor(nextState.currentBlock || 1))),
    completedLessonIds: Array.from(new Set(nextState.completedLessonIds || [])),
    lessonThemeLinks: { ...(nextState.lessonThemeLinks || {}) },
    targetAccuracy: nextState.targetAccuracy === 80 ? 80 : 90,
    dailyQuestionGoal: sanitizeDailyQuestionGoal(nextState.dailyQuestionGoal),
  };
  safeStorage.setItem(EXAM_STRATEGY_STORAGE_KEY, JSON.stringify(normalized));
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'examStrategy', type: 'save' });
  return normalized;
}

export function clearExamStrategy(): void {
  safeStorage.removeItem(EXAM_STRATEGY_STORAGE_KEY);
  safeStorage.removeItem(LEGACY_EXAM_STRATEGY_STORAGE_KEY);
  notifyLocalDiskChange();
  emitStudyMutation({ store: 'examStrategy', type: 'clear' });
}

export function toggleLessonCompleted(lessonId: string): ExamStrategyState {
  const state = loadExamStrategy();
  const set = new Set(state.completedLessonIds);
  if (set.has(lessonId)) set.delete(lessonId);
  else set.add(lessonId);
  return saveExamStrategy({ ...state, completedLessonIds: Array.from(set) });
}

export function linkLessonToTheme(lessonId: string, themeId: string): ExamStrategyState {
  const state = loadExamStrategy();
  return saveExamStrategy({
    ...state,
    lessonThemeLinks: {
      ...state.lessonThemeLinks,
      [lessonId]: themeId,
    },
  });
}

export function resetScheduleProgress(): ExamStrategyState {
  const state = loadExamStrategy();
  return saveExamStrategy({
    ...state,
    completedLessonIds: [],
  });
}

// ============================================================================
// 4. MATCHING AULA MEDCOF ↔ TEMA SRS DO ALUNO
// ============================================================================

function normalizeAreaName(raw?: string | null): string {
  const n = normalizeText(raw);
  if (n.includes('ginecologia') || n.includes('obstetricia')) return 'Ginecologia e Obstetrícia';
  if (n.includes('preventiva')) return 'Medicina Preventiva';
  if (n.includes('pediatria')) return 'Pediatria';
  if (n.includes('cirurgia')) return 'Cirurgia Geral';
  if (n.includes('clinica')) return 'Clínica Médica';
  return String(raw || '').trim();
}

export function matchThemeToLesson(
  theme: StudentThemeRow,
  lessons: MedcofLesson[] = MEDCOF_SCHEDULE,
  lessonThemeLinks: Record<string, string> = {}
): MedcofLesson | null {
  if (!theme?.id) return null;

  // 1. Link explícito salvo quando o usuário clicou em "Adicionar ao SRS"
  for (const [lessonId, linkedThemeId] of Object.entries(lessonThemeLinks)) {
    if (linkedThemeId === theme.id) {
      const found = lessons.find((l) => l.id === lessonId);
      if (found) return found;
    }
  }

  const themeNorm = normalizeText(theme.nome);
  if (!themeNorm) return null;
  const themeArea = normalizeAreaName(theme.grande_area);

  // 2. Match exato por título normalizado
  const exact = lessons.find(
    (l) => normalizeText(l.title) === themeNorm && (!themeArea || l.area === themeArea)
  );
  if (exact) return exact;

  // 3. Sobreposição de tokens significativos (>= 0.7) dentro da mesma grande área
  const themeTokens = tokenizeSignificant(theme.nome);
  if (themeTokens.length === 0) return null;
  const themeTokenSet = new Set(themeTokens);

  let best: { lesson: MedcofLesson; score: number } | null = null;
  for (const lesson of lessons) {
    if (themeArea && lesson.area !== themeArea) continue;
    const lessonTokens = tokenizeSignificant(lesson.title);
    if (lessonTokens.length === 0) continue;

    let overlap = 0;
    for (const tk of lessonTokens) {
      if (themeTokenSet.has(tk)) overlap += 1;
    }
    if (overlap === 0) continue;

    const minSize = Math.min(themeTokens.length, lessonTokens.length);
    const ratio = overlap / minSize;
    if (ratio >= 0.7 && (!best || ratio > best.score)) {
      best = { lesson, score: ratio };
    }
  }

  return best?.lesson ?? null;
}

function findMatchedThemeForLesson(
  lesson: MedcofLesson,
  themes: StudentThemeRow[],
  lessonThemeLinks: Record<string, string>
): StudentThemeRow | null {
  const linkedId = lessonThemeLinks[lesson.id];
  if (linkedId) {
    const exactLinked = themes.find((t) => t.id === linkedId);
    if (exactLinked) return exactLinked;
  }

  const lessonNorm = normalizeText(lesson.title);
  const exact = themes.find(
    (t) => normalizeText(t.nome) === lessonNorm && (!t.grande_area || normalizeAreaName(t.grande_area) === lesson.area)
  );
  if (exact) return exact;

  const lessonTokens = tokenizeSignificant(lesson.title);
  if (lessonTokens.length === 0) return null;
  const lessonTokenSet = new Set(lessonTokens);

  let best: { theme: StudentThemeRow; score: number } | null = null;
  for (const theme of themes) {
    if (theme.grande_area && normalizeAreaName(theme.grande_area) !== lesson.area) continue;
    const tTokens = tokenizeSignificant(theme.nome);
    if (tTokens.length === 0) continue;
    let overlap = 0;
    for (const tk of tTokens) {
      if (lessonTokenSet.has(tk)) overlap += 1;
    }
    if (overlap === 0) continue;
    const ratio = overlap / Math.min(lessonTokens.length, tTokens.length);
    if (ratio >= 0.7 && (!best || ratio > best.score)) {
      best = { theme, score: ratio };
    }
  }

  return best?.theme ?? null;
}

// ============================================================================
// 5. MOTOR PRINCIPAL: SCORE ROTA 90%, TIERS & PRONTIDÃO
// ============================================================================

const RELEVANCE_SCORE: Record<MedcofRelevance, number> = {
  Diamante: 18,
  Alta: 13,
  Média: 8,
  Geral: 6,
  Baixa: 3,
};

const RELEVANCE_READINESS_WEIGHT: Record<MedcofRelevance, number> = {
  Diamante: 2.5,
  Alta: 1.5,
  Média: 1.0,
  Geral: 0.8,
  Baixa: 0.3,
};

const TIER_LABEL: Record<ExamTier, PrevalenceLabel> = {
  S: 'Alta Prevalência',
  A: 'Média Prevalência',
  B: 'Baixa Prevalência',
  C: 'Irrelevante',
};

export function tierToPrevalence(tier: ExamTier): {
  level: PrevalenceLevel;
  label: PrevalenceLabel;
  shortLabel: string;
} {
  if (tier === 'S') return { level: 'alta', label: 'Alta Prevalência', shortLabel: 'Alta' };
  if (tier === 'A') return { level: 'media', label: 'Média Prevalência', shortLabel: 'Média' };
  if (tier === 'B') return { level: 'baixa', label: 'Baixa Prevalência', shortLabel: 'Baixa' };
  return { level: 'irrelevante', label: 'Irrelevante', shortLabel: 'Irrel.' };
}

function getPrevalenceFromLevel(level: PrevalenceLevel): {
  label: PrevalenceLabel;
  shortLabel: string;
} {
  if (level === 'alta') return { label: 'Alta Prevalência', shortLabel: 'Alta' };
  if (level === 'media') return { label: 'Média Prevalência', shortLabel: 'Média' };
  if (level === 'baixa') return { label: 'Baixa Prevalência', shortLabel: 'Baixa' };
  return { label: 'Irrelevante', shortLabel: 'Irrel.' };
}

const TIER_RANK: Record<ExamTier, number> = { S: 4, A: 3, B: 2, C: 1 };

function parseLocalDateISO(raw?: string | null): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const datePart = raw.trim().split('T')[0];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function isDateBeforeToday(raw: string | null | undefined, today: Date): boolean {
  const parsed = parseLocalDateISO(raw);
  if (!parsed) return false;
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return parsed.getTime() < startToday.getTime();
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function getReadinessLabel(percent: number): string {
  if (percent >= 95) return 'Alta prontidão';
  if (percent >= 85) return 'Rumo à meta';
  if (percent >= 70) return 'Zona competitiva';
  if (percent >= 40) return 'Construção';
  return 'Início da jornada';
}

function evaluateLessonForExams(
  lesson: MedcofLesson,
  selectedExams: ExamId[],
  currentBlock: number,
  completedSet: Set<string>,
  themes: StudentThemeRow[],
  lessonThemeLinks: Record<string, string>,
  today: Date,
  targetAccuracy: TargetAccuracy = 90
): EvaluatedLesson {
  const matchedTopicKeys = matchTopicKeysForLesson(lesson);
  const examMetrics: LessonExamMetric[] = [];

  let sumInc = 0;
  let maxInc = 0;
  let sumBoost = 0;
  let maxBoost = 0;
  let topAbsCount = 0;
  let highBoostCount = 0;
  let lowCount = 0;

  for (const examId of selectedExams) {
    const idx = EXAM_TOPIC_INDEX[examId];
    let incidence = 0;
    let boost = 0;
    let isLow = false;

    for (const key of matchedTopicKeys) {
      const a = idx.abs.get(key) || 0;
      const b = idx.boost.get(key) || 0;
      if (a > incidence) incidence = a;
      if (b > boost) boost = b;
      if (idx.low.has(key)) isLow = true;
    }

    if (incidence > 0) topAbsCount += 1;
    if (boost > 0 || incidence > 0) highBoostCount += 1;
    if (isLow) lowCount += 1;

    sumInc += incidence;
    if (incidence > maxInc) maxInc = incidence;
    sumBoost += boost;
    if (boost > maxBoost) maxBoost = boost;

    examMetrics.push({ exam: examId, incidence, boost, isLow });
  }

  const examCount = Math.max(1, selectedExams.length);
  const avgIncidence = sumInc / examCount;
  const avgBoost = sumBoost / examCount;

  // (a) Incidência absoluta (0..32)
  const scoreAbs = Math.round(Math.min(32, (0.65 * avgIncidence + 0.35 * maxInc) * 6.0));
  // (b) Diferencial vs média nacional (0..18)
  const scoreBoost = Math.round(Math.min(18, (0.55 * avgBoost + 0.45 * maxBoost) * 0.2));
  // (c) Relevância MedCof (3..18)
  const scoreRel = RELEVANCE_SCORE[lesson.relevance];
  // (d) Penalidade de baixa incidência com proteção de divergência
  const divergenceAlert = highBoostCount > 0 && lowCount > 0;
  let penalty = 0;
  if (!divergenceAlert && lowCount > 0) {
    penalty = lowCount === examCount ? -15 : -8;
  }

  const baseScore = clamp(scoreAbs + scoreBoost + scoreRel + penalty, 0, 68);

  // Classificação de Tier MG (estável, independe do desempenho individual)
  let tier: ExamTier;
  if (
    baseScore >= 42 ||
    (examCount >= 2 && topAbsCount >= 2) ||
    (examCount === 1 && maxInc >= 3.0) ||
    avgIncidence >= 2.5
  ) {
    tier = 'S';
  } else if (
    (penalty <= -8 && !divergenceAlert) ||
    (lesson.relevance === 'Baixa' && scoreAbs === 0 && scoreBoost === 0)
  ) {
    tier = 'C';
  } else if (baseScore >= 24 || highBoostCount >= 1 || lesson.relevance === 'Diamante') {
    tier = 'A';
  } else {
    tier = 'B';
  }

  // Match com tema cadastrado no SRS do aluno
  const matchedTheme = findMatchedThemeForLesson(lesson, themes, lessonThemeLinks);
  const isCompleted = completedSet.has(lesson.id);
  const totalQ = matchedTheme ? Math.max(0, Math.round(matchedTheme.total_questoes || 0)) : 0;
  const correctQ = matchedTheme
    ? Math.min(totalQ, Math.max(0, Math.round(matchedTheme.acertos || 0)))
    : 0;
  const currentAccuracy =
    totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : matchedTheme && typeof matchedTheme.taxa_acerto === 'number' ? Math.round(matchedTheme.taxa_acerto) : null;
  const isOverdue = matchedTheme ? isDateBeforeToday(matchedTheme.proxima_revisao, today) : false;
  const gapTo90 = totalQ > 0 && currentAccuracy !== null ? Math.max(0, targetAccuracy - currentAccuracy) : null;

  // (e) Proximidade do Bloco MedCof (0..12)
  const blockDiff = lesson.block - currentBlock;
  let scoreBlock = 0;
  if (blockDiff === 0) scoreBlock = 12;
  else if (blockDiff < 0 && Math.abs(blockDiff) <= 3 && !isCompleted) scoreBlock = 10;
  else if (blockDiff === 1) scoreBlock = 6;
  else if (blockDiff <= -4 && !isCompleted) scoreBlock = 5;
  else if (blockDiff >= 2 && blockDiff <= 4) scoreBlock = 2;

  // (f) Gap individual para 90% (dinâmico)
  let scoreGap = 0;
  if (!matchedTheme) {
    scoreGap = tier === 'S' ? 16 : tier === 'A' ? 12 : tier === 'B' ? 6 : 1;
  } else if (totalQ > 0 && currentAccuracy !== null) {
    if (currentAccuracy >= 90) {
      scoreGap = isOverdue ? 6 : -18;
    } else if (currentAccuracy >= 85) {
      scoreGap = 7 + (isOverdue ? 4 : 0);
    } else if (currentAccuracy >= 75) {
      scoreGap = 12 + (isOverdue ? 4 : 0);
    } else if (currentAccuracy >= 60) {
      scoreGap = 16 + (isOverdue ? 4 : 0);
    } else {
      scoreGap = 20;
    }
  } else {
    scoreGap = (tier === 'S' || tier === 'A' ? 10 : 5) + (isOverdue ? 4 : 0);
  }
  scoreGap = clamp(scoreGap, -18, 20);

  const actionScore = clamp(Math.round(baseScore + scoreBlock + scoreGap), 0, 100);

  const prevalence = tierToPrevalence(tier);

  // Dosagem adaptativa de questões via Maestria Bayesiana Beta-Binomial
  const adaptiveDosage = computeAdaptiveQuestionDosage({
    prevalenceLevel: prevalence.level,
    totalQuestions: totalQ,
    correctQuestions: correctQ,
    recentAccuracy: currentAccuracy,
    targetAccuracy,
    srsStability: matchedTheme?.srs_stability ?? null,
    srsLapses: matchedTheme?.srs_lapses ?? 0,
    isOverdue,
    maxBoost,
  });
  const questionMultiplier = adaptiveDosage.questionMultiplier;
  const suggestedQuestions = adaptiveDosage.suggestedQuestions;

  // Motivos legíveis (SEM % de prevalência, +% ou siglas S/A/B/C/Score!)
  const reasons: string[] = [];
  if (topAbsCount > 0) {
    const names = examMetrics.filter((m) => m.incidence > 0).map((m) => m.exam).join(', ');
    reasons.push(`Muito cobrado em ${names}`);
  } else if (maxBoost > 0) {
    const names = examMetrics.filter((m) => m.boost > 0).map((m) => m.exam).join(', ');
    reasons.push(`Destaque acima da média em ${names}`);
  }
  if (divergenceAlert) {
    reasons.push('Importância varia entre as bancas selecionadas');
  }
  if (totalQ > 0 && currentAccuracy !== null && currentAccuracy < targetAccuracy) {
    reasons.push(`Acerto atual ${currentAccuracy}% — meta ${targetAccuracy}%`);
  } else if (matchedTheme && isOverdue) {
    reasons.push('Revisão atrasada no cronograma pessoal');
  }
  if (reasons.length === 0) {
    reasons.push(`Bloco ${lesson.block} • ${lesson.relevance}`);
  }

  // Tags qualitativas por banca (zero %!)
  const examPrevalenceTags: ExamPrevalenceTag[] = examMetrics.map((m) => {
    let level: PrevalenceLevel;
    if (m.isLow) {
      level = 'irrelevante';
    } else if (m.incidence >= 2.5 || m.boost >= 50) {
      level = 'alta';
    } else if (m.incidence > 0 || m.boost > 0) {
      level = 'media';
    } else if (lesson.relevance === 'Diamante') {
      level = 'media';
    } else if (lesson.relevance === 'Baixa') {
      level = 'irrelevante';
    } else {
      level = 'baixa';
    }
    const mapped = getPrevalenceFromLevel(level);
    return {
      examId: m.exam,
      level,
      label: mapped.label,
      shortLabel: mapped.shortLabel,
    };
  });

  let divergenceText: string | null = null;
  if (divergenceAlert) {
    const lows = examMetrics.filter((m) => m.isLow).map((m) => m.exam);
    const highTags = examPrevalenceTags.filter((t) => t.level === 'alta' || t.level === 'media');
    const lowPart =
      lows.length === 1
        ? `Irrelevante em ${lows[0]}`
        : `Irrelevante em ${lows.join(' e ')}`;
    const highPart = highTags
      .map((t) => `${t.label} em ${t.examId}`)
      .join(' e ');
    divergenceText = highPart ? `${lowPart}, mas ${highPart}` : lowPart;
  }

  // Fator de domínio para Índice de Prontidão (PDF sem questões = máx 0.25!)
  let masteryFactor = 0;
  if (matchedTheme && totalQ >= 5 && currentAccuracy !== null) {
    masteryFactor = Math.min(1, currentAccuracy / 90);
    if (isOverdue) masteryFactor *= 0.85;
  } else if (matchedTheme && totalQ >= 1 && currentAccuracy !== null) {
    masteryFactor = 0.6 * Math.min(1, currentAccuracy / 90);
  } else if (isCompleted) {
    masteryFactor = 0.25;
  }

  const primaryTopicLabel = matchedTopicKeys.length > 0 ? TOPIC_LABEL_MAP.get(matchedTopicKeys[0]) || null : null;

  return {
    id: lesson.id,
    block: lesson.block,
    title: lesson.title,
    area: lesson.area,
    relevance: lesson.relevance,
    initialPdfProgress: lesson.initialPdfProgress,
    matchedTopicKeys,
    primaryTopicLabel,
    tier,
    tierLabel: TIER_LABEL[tier],
    prevalenceLevel: prevalence.level,
    prevalenceLabel: prevalence.label,
    prevalenceShortLabel: prevalence.shortLabel,
    examPrevalenceTags,
    baseScore,
    actionScore,
    avgIncidence: Number(avgIncidence.toFixed(2)),
    maxIncidence: Number(maxInc.toFixed(2)),
    avgBoost: Math.round(avgBoost),
    maxBoost: Math.round(maxBoost),
    penalty,
    divergenceAlert,
    divergenceText,
    examMetrics,
    questionMultiplier,
    suggestedQuestions,
    dosageMode: adaptiveDosage.mode,
    dosageLabel: adaptiveDosage.label,
    dosageReason: adaptiveDosage.reason,
    posteriorAccuracy: adaptiveDosage.posteriorAccuracy,
    reasons,
    primaryReason: reasons[0],
    isCompleted,
    matchedTheme,
    currentAccuracy,
    gapTo90,
    isOverdue,
    masteryFactor,
  };
}

function computeReadinessPercent(evaluated: EvaluatedLesson[]): number {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const item of evaluated) {
    const w =
      1 +
      item.avgIncidence * 4 +
      item.avgBoost * 0.05 +
      RELEVANCE_READINESS_WEIGHT[item.relevance];
    weightedSum += w * item.masteryFactor;
    totalWeight += w;
  }
  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
}

export function computeExamStrategy(input: {
  themes: StudentThemeRow[];
  selectedExams?: ExamId[];
  currentBlock?: number;
  completedLessonIds?: string[];
  lessonThemeLinks?: Record<string, string>;
  targetAccuracy?: TargetAccuracy;
  today?: Date;
  lessons?: MedcofLesson[];
}): ExamStrategySummary {
  const today = input.today ?? new Date();
  const selectedExams = sanitizeExams(input.selectedExams);
  const currentBlock = clamp(Math.floor(input.currentBlock ?? 1), 1, MEDCOF_TOTAL_BLOCKS);
  const targetAccuracy: TargetAccuracy = input.targetAccuracy === 80 ? 80 : 90;
  const completedSet = new Set(input.completedLessonIds ?? getInitialCompletedLessonIds());
  const lessonThemeLinks = input.lessonThemeLinks ?? {};
  const themes = Array.isArray(input.themes) ? input.themes : [];
  const sourceLessons = input.lessons ?? MEDCOF_SCHEDULE;

  const evaluated = sourceLessons.map((lesson) =>
    evaluateLessonForExams(
      lesson,
      selectedExams,
      currentBlock,
      completedSet,
      themes,
      lessonThemeLinks,
      today,
      targetAccuracy
    )
  );

  const readinessPercent = computeReadinessPercent(evaluated);

  // Prontidão individual por banca (sempre calculada para as 3!)
  const readinessByExam = {} as Record<ExamId, number>;
  for (const examId of ALL_EXAMS) {
    const perExam = sourceLessons.map((lesson) =>
      evaluateLessonForExams(
        lesson,
        [examId],
        currentBlock,
        completedSet,
        themes,
        lessonThemeLinks,
        today,
        targetAccuracy
      )
    );
    readinessByExam[examId] = computeReadinessPercent(perExam);
  }

  const sTierLessons = evaluated.filter((l) => l.tier === 'S');
  const saLessons = evaluated.filter((l) => l.tier === 'S' || l.tier === 'A');
  const sTierCovered = sTierLessons.filter(
    (l) => l.isCompleted || (l.matchedTheme !== null && (l.matchedTheme.total_questoes || 0) > 0)
  ).length;
  const saTested = saLessons.filter(
    (l) => l.matchedTheme !== null && (l.matchedTheme.total_questoes || 0) > 0
  ).length;
  const topicsAt90Count = saLessons.filter(
    (l) =>
      l.matchedTheme !== null &&
      (l.matchedTheme.total_questoes || 0) > 0 &&
      l.currentAccuracy !== null &&
      l.currentAccuracy >= 90
  ).length;

  const gapCount = saLessons.filter(
    (l) => !l.matchedTheme || (l.matchedTheme.total_questoes || 0) === 0 || (l.currentAccuracy ?? 0) < 90
  ).length;

  const studyNextQueue = evaluated
    .slice()
    .sort((a, b) => {
      if (b.actionScore !== a.actionScore) return b.actionScore - a.actionScore;
      if (TIER_RANK[b.tier] !== TIER_RANK[a.tier]) return TIER_RANK[b.tier] - TIER_RANK[a.tier];
      const gapA = a.gapTo90 ?? (a.matchedTheme ? 15 : 25);
      const gapB = b.gapTo90 ?? (b.matchedTheme ? 15 : 25);
      if (gapB !== gapA) return gapB - gapA;
      if (a.block !== b.block) return a.block - b.block;
      return a.title.localeCompare(b.title, 'pt-BR');
    });

  // Resumo por bloco 1..26
  const blockSummaries: BlockSummary[] = [];
  for (let b = 1; b <= MEDCOF_TOTAL_BLOCKS; b++) {
    const inBlock = evaluated.filter((l) => l.block === b);
    const done = inBlock.filter((l) => l.isCompleted).length;
    blockSummaries.push({
      block: b,
      totalLessons: inBlock.length,
      completedLessons: done,
      progressPercent: inBlock.length > 0 ? Math.round((done / inBlock.length) * 100) : 0,
      initialPdfProgress: MEDCOF_BLOCK_INITIAL_PROGRESS[b] ?? 0,
      sTierCount: inBlock.filter((l) => l.tier === 'S').length,
      aTierCount: inBlock.filter((l) => l.tier === 'A').length,
      bTierCount: inBlock.filter((l) => l.tier === 'B').length,
      cTierCount: inBlock.filter((l) => l.tier === 'C').length,
    });
  }

  return {
    selectedExams,
    currentBlock,
    targetAccuracy,
    readinessPercent,
    readinessLabel: getReadinessLabel(readinessPercent),
    readinessByExam,
    metaCoveragePercent: saLessons.length > 0 ? Math.round((saTested / saLessons.length) * 100) : 0,
    topicsAt90Plus: { count: topicsAt90Count, total: saLessons.length },
    sTierCovered,
    sTierTotal: sTierLessons.length,
    completedLessonsCount: evaluated.filter((l) => l.isCompleted).length,
    totalLessonsCount: evaluated.length,
    gapCount,
    lessons: evaluated,
    studyNextQueue,
    blockSummaries,
    divergenceAlerts: DIVERGENCE_ALERTS,
    coreCommonTopics: CORE_COMMON_TOPICS,
    commonSisterExams: COMMON_SISTER_EXAMS,
  };
}

export function getThemeExamBadge(
  theme: StudentThemeRow,
  selectedExams: ExamId[] = ALL_EXAMS,
  lessons: MedcofLesson[] = MEDCOF_SCHEDULE,
  lessonThemeLinks: Record<string, string> = {},
  targetAccuracy: TargetAccuracy = 90
): ThemeExamBadge | null {
  const matchedLesson = matchThemeToLesson(theme, lessons, lessonThemeLinks);
  if (!matchedLesson) return null;

  const evaluated = evaluateLessonForExams(
    matchedLesson,
    sanitizeExams(selectedExams),
    1,
    new Set(),
    [theme],
    { [matchedLesson.id]: theme.id },
    new Date(),
    targetAccuracy
  );

  return {
    tier: evaluated.tier,
    tierLabel: evaluated.tierLabel,
    prevalenceLevel: evaluated.prevalenceLevel,
    prevalenceLabel: evaluated.prevalenceLabel,
    prevalenceShortLabel: evaluated.prevalenceShortLabel,
    matchedLessonId: matchedLesson.id,
    matchedTopicLabel: evaluated.primaryTopicLabel,
    avgIncidence: evaluated.avgIncidence,
    maxBoost: evaluated.maxBoost,
    divergenceAlert: evaluated.divergenceAlert,
    gapTo90: evaluated.gapTo90,
    suggestedQuestions: evaluated.suggestedQuestions,
    dosageMode: evaluated.dosageMode,
    dosageLabel: evaluated.dosageLabel,
    dosageReason: evaluated.dosageReason,
    posteriorAccuracy: evaluated.posteriorAccuracy,
  };
}
