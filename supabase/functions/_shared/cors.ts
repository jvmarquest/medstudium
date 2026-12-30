export interface CorsResult {
  headers: Record<string, string>;
  allowed: boolean;
}

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

const DEFAULT_ALLOWED_ORIGINS = [
  'https://medstudium.vercel.app',
  'https://medstudium.com.br',
  'https://www.medstudium.com.br',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

export function getAllowedOrigins(): string[] {
  const origins = new Set<string>(DEFAULT_ALLOWED_ORIGINS);
  const siteUrl = Deno.env.get('SITE_URL');
  const extra = Deno.env.get('ALLOWED_ORIGINS');

  if (siteUrl) {
    const normalized = normalizeOrigin(siteUrl);
    if (normalized) origins.add(normalized);
  }

  if (extra) {
    for (const part of extra.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) origins.add(normalized);
    }
  }

  return Array.from(origins);
}

export function buildCorsHeaders(req: Request): CorsResult {
  const requestOrigin = req.headers.get('origin');
  const allowedOrigins = getAllowedOrigins();

  // Requisições sem header Origin (server-to-server) são permitidas sem wildcard
  if (!requestOrigin) {
    return {
      allowed: true,
      headers: {
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Vary': 'Origin',
      },
    };
  }

  const normalized = normalizeOrigin(requestOrigin);
  const isAllowed = Boolean(normalized && allowedOrigins.includes(normalized));

  return {
    allowed: isAllowed,
    headers: {
      'Access-Control-Allow-Origin': isAllowed && normalized ? normalized : allowedOrigins[0],
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin',
    },
  };
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function handlePreflightAndMethod(
  req: Request,
  cors: CorsResult,
  expectedMethod: 'POST' = 'POST'
): Response | null {
  if (req.method === 'OPTIONS') {
    if (!cors.allowed) {
      return jsonResponse({ error: 'Origem não permitida.' }, 403, cors.headers);
    }
    return new Response('ok', { status: 204, headers: cors.headers });
  }

  if (!cors.allowed) {
    return jsonResponse({ error: 'Origem não permitida.' }, 403, cors.headers);
  }

  if (req.method !== expectedMethod) {
    return jsonResponse({ error: `Método não permitido. Use ${expectedMethod}.` }, 405, cors.headers);
  }

  return null;
}

export function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function parseJsonBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await req.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getRequiredSiteUrl(): string | null {
  const raw = Deno.env.get('SITE_URL');
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}
