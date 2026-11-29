// Autenticação: reproduz o "Invalid callbackURL" do Railway e prova a correção com as opções reais do projeto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { authOptions } from '../lib/auth-options';
import { appOrigin, trustedOrigins, isTrustedOrigin, safeReturnPath } from '../lib/origin';

const RAILWAY = 'acanto-tech-production.up.railway.app';
const prodEnv = { NODE_ENV: 'production', RAILWAY_PUBLIC_DOMAIN: RAILWAY, BETTER_AUTH_SECRET: 's'.repeat(40), GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gsecret' };
const mails: string[] = [];
function make(env: Record<string, string>) {
  const o: any = authOptions(memoryAdapter({ user: [], session: [], account: [], verification: [] }), async (_to, _s, url) => { mails.push(url); }, env);
  o.logger = { disabled: true }; o.rateLimit = { enabled: false };
  return betterAuth(o);
}
const post = (auth: any, path: string, body: unknown, origin = 'https://' + RAILWAY, cookie?: string) =>
  auth.handler(new Request('https://' + RAILWAY + '/api/auth' + path, { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) }));

test('origem: sem BETTER_AUTH_URL, o domínio do Railway é a origem canônica', () => {
  assert.equal(appOrigin(prodEnv), 'https://' + RAILWAY);
  assert.deepEqual(trustedOrigins({ ...prodEnv, BETTER_AUTH_URL: 'https://acantotech.com.br' }), ['https://acantotech.com.br', 'https://' + RAILWAY]);
  assert.ok(!trustedOrigins({ ...prodEnv, TRUSTED_ORIGINS: 'http://inseguro.com' }).includes('http://inseguro.com'), 'http não entra em produção');
  assert.ok(isTrustedOrigin('https://' + RAILWAY, prodEnv));
  assert.ok(!isTrustedOrigin('https://evil.example', prodEnv));
  assert.ok(!isTrustedOrigin(null, prodEnv));
});

test('destino pós-login só aceita caminhos internos da loja', () => {
  assert.equal(safeReturnPath('/index.html#p-iphone-17'), '/index.html#p-iphone-17');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil', '/admin.html', 'javascript:alert(1)', '/index.html#<x>']) assert.equal(safeReturnPath(bad), '/index.html', bad);
});

test('Google: callback relativo é aceito e o redirect_uri usa o domínio público', async () => {
  const auth = make(prodEnv);
  const r = await post(auth, '/sign-in/social', { provider: 'google', callbackURL: '/index.html#p-iphone-17', errorCallbackURL: '/index.html?login=erro' });
  assert.equal(r.status, 200, await r.clone().text());
  const url = new URL((await r.json()).url);
  assert.equal(url.hostname, 'accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://' + RAILWAY + '/api/auth/callback/google');
});

test('callback externo continua bloqueado (proteção contra open redirect preservada)', async () => {
  const r = await post(make(prodEnv), '/sign-in/social', { provider: 'google', callbackURL: 'https://evil.example/' });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).code, 'INVALID_CALLBACK_URL');
});

test('origem não confiável com cookie é recusada (CSRF preservado)', async () => {
  const r = await post(make(prodEnv), '/sign-in/social', { provider: 'google', callbackURL: '/index.html' }, 'https://evil.example', 'x=1');
  assert.equal(r.status, 403);
});

test('cadastro e verificação por e-mail com destino relativo', async () => {
  const auth = make(prodEnv);
  const r = await post(auth, '/sign-up/email', { name: 'Ana', email: 'ana@exemplo.com', password: 'senha-forte-123', callbackURL: '/index.html#p-iphone-17' });
  assert.equal(r.status, 200, await r.clone().text());
  const link = mails.at(-1)!;
  assert.ok(link.startsWith('https://' + RAILWAY + '/api/auth/verify-email'), link);
  assert.equal(new URL(link).searchParams.get('callbackURL'), '/index.html#p-iphone-17');
  const login = await post(auth, '/sign-in/email', { email: 'ana@exemplo.com', password: 'senha-forte-123', callbackURL: '/index.html' });
  assert.equal(login.status, 403, 'e-mail não verificado continua bloqueado');
});

test('recuperação de senha com redirectTo relativo', async () => {
  const auth = make(prodEnv);
  await post(auth, '/sign-up/email', { name: 'Bia', email: 'bia@exemplo.com', password: 'senha-forte-123', callbackURL: '/index.html' });
  const r = await post(auth, '/request-password-reset', { email: 'bia@exemplo.com', redirectTo: '/reset.html' });
  assert.equal(r.status, 200, await r.clone().text());
});
