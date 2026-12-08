// Política de privacidade: texto escapado (sem HTML/JS do painel), rascunho → publicar → histórico → restaurar,
// texto inicial quando nada foi publicado e validação de conteúdo mínimo.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { legalHtml, legalRoute, privacyResponse, publishedPrivacy, PRIVACY_DEFAULT } from '../lib/legal';
import { db } from '../lib/db';

const store = (db as any).__store;
const ok = (d: unknown, status = 200) => Response.json(d, { status });
const fail = (status: number, error: string) => Response.json({ error }, { status });
const audits: string[] = [];
async function call(action: string, body?: unknown) {
  const path = 'admin/legal/privacy' + (action ? '/' + action : '');
  const req = new Request('https://loja.test/api/' + path, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) });
  const r = await legalRoute(path, body === undefined ? 'GET' : 'POST', req, 'dono@loja', ok as any, fail as any, async (a) => { audits.push(a); });
  return { status: r!.status, body: await r!.json() as any };
}
const texto = (extra = '') => '## Dados\n' + 'Tratamos apenas o necessário para responder seu pedido. '.repeat(6) + extra;

beforeEach(() => {
  for (const m of ['siteSetting', 'contentVersion']) void (db as any)[m];
  for (const k of Object.keys(store)) store[k].length = 0; audits.length = 0;
});

test('marcação simples vira HTML seguro: script, atributos e javascript: não passam', () => {
  const html = legalHtml('## Título <b>\nTexto <script>alert(1)</script> e <img src=x onerror=alert(1)>\n- item com https://exemplo.com.br/a?b=1&c=2\n- contato@loja.com\n[x](javascript:alert(1)) javascript:alert(1)');
  assert.ok(!/<script|<img|<b>/.test(html), html);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('<h2>Título &lt;b&gt;</h2>'));
  assert.ok(/<a href="https:\/\/exemplo\.com\.br\/a\?b=1&amp;c=2"[^>]*>/.test(html), 'link https vira link');
  assert.ok(html.includes('href="mailto:contato@loja.com"'));
  assert.ok(!/href="javascript/i.test(html), 'javascript: nunca vira link');
  assert.ok(html.includes('<ul><li>'));
});

test('sem publicação vale o texto inicial; /privacidade renderiza com data e canonical', async () => {
  const pub = await publishedPrivacy();
  assert.equal(pub.isDefault, true); assert.equal(pub.title, PRIVACY_DEFAULT.title);
  const r = await privacyResponse();
  assert.equal(r.status, 200); assert.match(r.headers.get('content-type') || '', /text\/html/);
  const html = await r.text();
  assert.ok(html.includes('Última atualização')); assert.ok(html.includes('rel="canonical"'));
  assert.ok(html.includes('LGPD')); assert.ok(!/\[[A-ZÀ-Ú ]{4,}\]/.test(html), 'sem placeholders entre colchetes');
});

test('rascunho não aparece ao público até publicar; histórico e restauração funcionam', async () => {
  const curto = await call('save', { title: 'Política', body: 'curto demais' });
  assert.equal(curto.status, 400); assert.match(curto.body.error, /curta/);
  assert.equal((await call('save', { title: '', body: texto() })).status, 400);
  assert.equal((await call('publish', {})).status, 400, 'sem rascunho, nada a publicar');

  assert.equal((await call('save', { title: 'Política v1', body: texto('Primeira versão.') })).status, 200);
  assert.equal((await publishedPrivacy()).isDefault, true, 'rascunho não vai ao ar');
  const prev = await call('preview', { title: 'x', body: texto('<script>') });
  assert.equal(prev.status, 200); assert.ok(!prev.body.html.includes('<script>'));

  assert.equal((await call('publish', {})).status, 200, 'publica o rascunho salvo');
  let pub = await publishedPrivacy();
  assert.equal(pub.isDefault, false); assert.equal(pub.title, 'Política v1'); assert.ok(pub.publishedAt);
  assert.ok((await (await privacyResponse()).text()).includes('Primeira versão.'));

  assert.equal((await call('publish', { title: 'Política v2', body: texto('Segunda versão.') })).status, 200);
  const st = await call('');
  assert.equal(st.body.live.title, 'Política v2'); assert.equal(st.body.draft, null);
  assert.ok(st.body.versions.length >= 3);
  const v1 = store.contentVersion.find((v: any) => v.kind === 'privacy' && v.action === 'publish' && JSON.parse(v.payload).title === 'Política v1');
  assert.ok(v1);
  assert.equal((await call('restore', { versionId: v1.id })).status, 200);
  assert.equal((await call('')).body.draft.title, 'Política v1', 'restaura como rascunho');
  assert.equal((await publishedPrivacy()).title, 'Política v2', 'restaurar não publica sozinho');
  assert.equal((await call('discard', {})).status, 200);
  assert.equal((await call('')).body.draft, null);
  assert.equal((await call('restore', { versionId: 'nao-existe' })).status, 404);
  assert.ok(audits.includes('privacy.publish') && audits.includes('privacy.restore'));
});

test('não há rota para apagar a política', async () => {
  assert.equal((await call('delete', {})).status, 404);
});
