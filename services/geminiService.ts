import { isLocalMode, supabase } from '../supabase';

const MAX_TOPIC_LENGTH = 140;

const EDUCATIONAL_NOTICE =
  'Aviso educacional: conteúdo de apoio aos estudos (não substitui orientação médica, diagnóstico ou diretrizes oficiais). Não insira dados pessoais ou identificáveis de pacientes.';

function sanitizeTopic(raw: string): string {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TOPIC_LENGTH);
}

/**
 * Consulta explicação resumida via Edge Function autenticada (`ai-tutor`).
 * Nunca expõe chaves da API Gemini no cliente.
 */
export const getMedicalExplanation = async (topic: string): Promise<string> => {
  const safeTopic = sanitizeTopic(topic);
  if (!safeTopic) {
    return 'Informe um tema válido para consultar o tutor.';
  }

  if (isLocalMode) {
    return `Tutor de IA indisponível no Modo Local (requer servidor online).\n\n${EDUCATIONAL_NOTICE}`;
  }

  try {
    const { data, error } = await supabase.functions.invoke('ai-tutor', {
      body: {
        mode: 'explanation',
        topic: safeTopic,
      },
    });

    if (error || !data?.text) {
      return `Não foi possível gerar a explicação no momento. Tente novamente em instantes.\n\n${EDUCATIONAL_NOTICE}`;
    }

    return String(data.text);
  } catch {
    return `Erro ao conectar com o tutor. Verifique sua conexão e tente novamente.\n\n${EDUCATIONAL_NOTICE}`;
  }
};

/**
 * Gera dicas curtas de estudo baseadas no desempenho via Edge Function autenticada (`ai-tutor`).
 */
export const getStudyTips = async (performance: number): Promise<string> => {
  const safePerf = Number.isFinite(performance)
    ? Math.max(0, Math.min(100, Math.round(performance)))
    : 0;

  if (isLocalMode) {
    return 'Dica: revise seus temas prioritários em blocos curtos e respeite seus dias de descanso.';
  }

  try {
    const { data, error } = await supabase.functions.invoke('ai-tutor', {
      body: {
        mode: 'study_tips',
        performance: safePerf,
      },
    });

    if (error || !data?.text) {
      return 'Mantenha o ritmo de revisões espaçadas e foque nos temas com menor taxa de acerto.';
    }

    return String(data.text);
  } catch {
    return 'Mantenha o ritmo de revisões espaçadas e faça pausas regulares.';
  }
};
