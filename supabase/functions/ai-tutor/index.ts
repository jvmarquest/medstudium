import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildCorsHeaders,
  getBearerToken,
  handlePreflightAndMethod,
  jsonResponse,
  parseJsonBody,
} from "../_shared/cors.ts";

const MAX_TOPIC_LENGTH = 140;
const REQUEST_TIMEOUT_MS = 12_000;
const EDUCATIONAL_DISCLAIMER =
  "\n\n---\n_Aviso educacional (CFM Res. 2.454/2026): conteúdo gerado por IA apenas para apoio aos estudos. Pode conter imprecisões; confira sempre em diretrizes oficiais. Não insira dados pessoais ou identificáveis de pacientes._";

function sanitizeTopic(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_TOPIC_LENGTH);
}

serve(async (req) => {
  const cors = buildCorsHeaders(req);
  const guard = handlePreflightAndMethod(req, cors, 'POST');
  if (guard) return guard;

  try {
    const token = getBearerToken(req);
    if (!token) {
      return jsonResponse({ error: 'Não autorizado.' }, 401, cors.headers);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');

    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'Configuração do servidor indisponível.' }, 500, cors.headers);
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors.headers);
    }

    if (!geminiApiKey) {
      return jsonResponse(
        { error: 'Tutor de IA temporariamente indisponível.' },
        503,
        cors.headers
      );
    }

    const body = await parseJsonBody(req);
    const mode = body?.mode;

    let prompt = '';
    if (mode === 'explanation') {
      const topic = sanitizeTopic(body?.topic);
      if (!topic) {
        return jsonResponse({ error: 'Informe um tema válido.' }, 400, cors.headers);
      }
      prompt = [
        'Você é um tutor socrático de preparação para residência médica no Brasil.',
        'Responda em português do Brasil, de forma concisa (máximo 200 palavras) e exclusivamente educacional.',
        'Não dê diagnóstico individual nem prescrição para pacientes reais. Não inclua HTML bruto.',
        `Tema: "${topic}".`,
        'Estruture em: (1) conceito-chave/fisiopatologia, (2) pista clínica/diferencial e (3) 1 pergunta rápida de revisão ativa para o aluno pensar.',
      ].join(' ');
    } else if (mode === 'study_tips') {
      const perf = Number(body?.performance);
      if (!Number.isFinite(perf) || perf < 0 || perf > 100) {
        return jsonResponse({ error: 'Desempenho deve ser um número entre 0 e 100.' }, 400, cors.headers);
      }
      const rounded = Math.round(perf);
      prompt = `Um estudante de medicina tem precisão geral de ${rounded}% nas revisões. Forneça exatamente 3 dicas curtas, objetivas e saudáveis (sem HTML) em português do Brasil para melhorar retenção de longo prazo sem burnout.`;
    } else {
      return jsonResponse({ error: "Modo inválido. Use 'explanation' ou 'study_tips'." }, 400, cors.headers);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`;
      const response = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: 420,
            temperature: 0.4,
          },
        }),
      });

      if (!response.ok) {
        console.error('[ai-tutor] Gemini API returned status:', response.status);
        return jsonResponse(
          { error: 'Não foi possível gerar resposta do tutor no momento.' },
          502,
          cors.headers
        );
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const text = typeof rawText === 'string' && rawText.trim()
        ? `${rawText.trim()}${EDUCATIONAL_DISCLAIMER}`
        : `Não foi possível gerar a resposta no momento.${EDUCATIONAL_DISCLAIMER}`;

      return jsonResponse({ text }, 200, cors.headers);
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError';
    console.error('[ai-tutor] Error:', isAbort ? 'timeout' : (error instanceof Error ? error.message : 'unknown'));
    return jsonResponse(
      { error: isAbort ? 'Tempo esgotado ao consultar o tutor.' : 'Erro interno ao consultar o tutor.' },
      isAbort ? 504 : 500,
      cors.headers
    );
  }
});
