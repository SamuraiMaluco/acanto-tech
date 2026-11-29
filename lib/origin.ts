// Origem pública da aplicação: fonte única para Better Auth (baseURL, trustedOrigins,
// redirect do Google) e para a verificação de origem (CSRF) das rotas /api.
// Sem dependências, para poder ser testado isoladamente.

function clean(value: string | undefined): string | null {
  if (!value || !value.trim()) return null;
  try {
    const u = new URL(value.trim().includes('://') ? value.trim() : `https://${value.trim()}`);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin;
  } catch { return null; }
}

/** Origem canônica: BETTER_AUTH_URL; senão o domínio público que o Railway injeta; senão localhost em desenvolvimento. */
export function appOrigin(env: Record<string, string | undefined> = process.env): string {
  const explicit = clean(env.BETTER_AUTH_URL);
  if (explicit) return explicit;
  const railway = clean(env.RAILWAY_PUBLIC_DOMAIN);
  if (railway) return railway;
  if (env.NODE_ENV === 'production' && env.NEXT_PHASE !== 'phase-production-build') console.error('[auth] BETTER_AUTH_URL não configurado; usando http://localhost:3000. Configure o domínio público.');
  return 'http://localhost:3000';
}

/** Origens confiáveis: a canônica, o domínio do Railway (se houver domínio próprio também) e TRUSTED_ORIGINS (lista separada por vírgula). */
export function trustedOrigins(env: Record<string, string | undefined> = process.env): string[] {
  const extra = [clean(env.RAILWAY_PUBLIC_DOMAIN), ...(env.TRUSTED_ORIGINS || '').split(',').map(clean)]
    .filter((o): o is string => !!o && (env.NODE_ENV !== 'production' || o.startsWith('https://')));
  return [...new Set([appOrigin(env), ...extra])];
}

/** Verificação de origem para requisições que alteram estado. */
export function isTrustedOrigin(origin: string | null, env: Record<string, string | undefined> = process.env): boolean {
  if (!origin || origin === 'null') return false;
  return trustedOrigins(env).includes(origin);
}

/** Destino interno pós-login: só caminhos relativos conhecidos da loja (sem domínio, sem //). */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string') return '/index.html';
  return /^\/(index\.html)?(\?[\w=&-]{0,80})?(#[pcs]-[a-z0-9-]{1,80})?$/.test(value) ? value : '/index.html';
}
