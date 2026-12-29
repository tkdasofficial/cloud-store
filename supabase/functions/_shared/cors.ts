const DEFAULT_PRODUCTION_ORIGIN = 'https://heavencloudstore.vercel.app';

const PREVIEW_HOST_REGEX =
  /^https:\/\/[a-z0-9.-]+\.(vercel\.app|run\.app|aistudio\.google\.com|scf\.usercontent\.goog|googleusercontent\.com|web\.app|firebaseapp\.com)$/i;

function getExtraAllowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGINS') ?? '';
  if (!raw.trim()) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isAllowedOrigin(origin: string): boolean {
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!normalized) return false;

  if (
    normalized === 'http://localhost:3000' ||
    normalized === 'http://127.0.0.1:3000' ||
    normalized === DEFAULT_PRODUCTION_ORIGIN
  ) {
    return true;
  }

  if (PREVIEW_HOST_REGEX.test(normalized)) {
    return true;
  }

  return getExtraAllowedOrigins().includes(normalized);
}

export function buildCorsHeaders(
  req: Request,
  options: {
    methods: string;
    headers?: string;
    exposeHeaders?: string;
  }
): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = isAllowedOrigin(origin) ? origin : DEFAULT_PRODUCTION_ORIGIN;

  const result: Record<string, string> = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers':
      options.headers ?? 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': options.methods,
    Vary: 'Origin',
  };

  if (options.exposeHeaders) {
    result['Access-Control-Expose-Headers'] = options.exposeHeaders;
  }

  return result;
}
