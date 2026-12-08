// Política de privacidade editável pelo dono (rascunho → publicar, com histórico), servida em /privacidade.
// O texto é marcação simples (## título, "- " lista, parágrafos, links https:// e e-mails): tudo é escapado,
// nada de HTML ou script vindo do painel. Sem versão publicada, vale o texto inicial abaixo, que descreve o
// funcionamento real do site (revisado em 08/12/2026) e não inventa dados da empresa.
import { z } from 'zod';
import { db } from './db';
import { addVersion } from './site';
import { siteOrigin, storeInfo } from './seo';

type Ok = (data: unknown, status?: number) => Response;
type Fail = (status: number, message: string) => Response;
export const PRIVACY_KEY = 'legal.privacy';
export const PRIVACY_DEFAULT_DATE = '2026-12-08T12:00:00.000Z';

export const legalDocSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título').max(120),
  body: z.string().trim().min(200, 'A política está curta demais. Ela precisa explicar os dados tratados e os direitos.').max(30000)
}).strict();
export type LegalDoc = z.infer<typeof legalDocSchema>;
type Stored = { live: (LegalDoc & { publishedAt: string }) | null; draft: LegalDoc | null };

export const PRIVACY_DEFAULT: LegalDoc = {
  title: 'Política de privacidade',
  body: `Esta política explica quais dados pessoais a Acanto Tech trata quando você usa este site, para quê, com base em quê e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, a LGPD).

## Quem é o responsável
A controladora dos dados tratados neste site é a Acanto Tech, CNPJ 68.599.536/0001-09, Rio de Janeiro - RJ.
Canal para assuntos de privacidade: WhatsApp (21) 99168-5763.

## Como o site funciona
O site é uma vitrine digital. Você vê os produtos, escolhe a configuração e, se quiser, segue para o WhatsApp da loja com a sua escolha resumida. O site não processa pagamentos e não conclui vendas: preço final, disponibilidade, pagamento e entrega são combinados diretamente com a equipe pelo WhatsApp.

## Navegar e manifestar interesse sem conta
Você navega, busca, salva favoritos e manifesta interesse sem criar conta e sem informar nome, e-mail ou telefone.
Ao tocar em "Tenho interesse", o site monta uma mensagem com o produto e as opções escolhidas (modelo, cor, configuração, condição, quantidade, forma de pagamento preferida, oferta e preço exibidos e o link do produto) e abre o WhatsApp. A mensagem não leva dados pessoais seus, e só é enviada se você tocar em enviar no próprio WhatsApp.

## Quais dados são tratados
- Dados técnicos de acesso: ao abrir as páginas, o servidor recebe informações como endereço IP, data e hora, página acessada e dados do navegador. Eles são usados para entregar o site, protegê-lo contra abuso (por exemplo, limitar pedidos repetidos em sequência) e corrigir falhas.
- Dados guardados no seu aparelho: favoritos, produtos vistos recentemente e a informação de que a animação de abertura já foi exibida ficam no armazenamento do seu próprio navegador. Sem conta, eles não são enviados ao servidor.
- Conta opcional: se você decidir criar uma conta (com e-mail e senha ou com o Google), tratamos nome, e-mail, a confirmação do e-mail, a senha protegida por hash (ela não fica guardada em texto), os dados da sessão de acesso (incluindo endereço IP e navegador usados) e, se você entrar com o Google, o identificador da sua conta Google. Com a conta, seus favoritos podem ser sincronizados entre aparelhos.
- Conversa no WhatsApp: os dados que você decidir informar na conversa (como nome, telefone, endereço de entrega e dados para a nota fiscal) são tratados para atender o seu pedido.

## Finalidades e bases legais
- Exibir o site, manter sua segurança e prevenir abuso: legítimo interesse (art. 7º, IX, da LGPD).
- Preparar a mensagem de interesse e atender o seu contato: procedimentos preliminares a um contrato, a seu pedido (art. 7º, V).
- Conta opcional e sincronização de favoritos: execução do serviço que você pediu ao criar a conta (art. 7º, V).
- Nota fiscal e obrigações fiscais e de consumo depois de uma venda: cumprimento de obrigação legal (art. 7º, II).
Não usamos seus dados para publicidade e não vendemos dados pessoais.

## Cookies e armazenamento no navegador
Este site não usa cookies de publicidade nem ferramentas de análise de visitas.
- Cookies de sessão: só são criados quando você entra em uma conta, para manter você conectado com segurança. São estritamente necessários para esse acesso.
- Armazenamento local: guarda favoritos, produtos vistos e a preferência da animação de abertura no seu aparelho. Você pode apagá-los a qualquer momento nas configurações do navegador.
Como esses recursos só servem ao funcionamento que você mesmo usa, o site não pede consentimento para eles.

## Conteúdo de outras empresas
- Vídeos do YouTube e do Vimeo: o reprodutor só é carregado quando você toca em reproduzir. No YouTube usamos o modo de privacidade aprimorada (youtube-nocookie.com). Em alguns blocos de vídeo, a imagem de capa é carregada dos servidores do YouTube ao exibir a página.
- WhatsApp e Google: ao abrir o WhatsApp ou entrar com o Google, você passa a usar serviços dessas empresas, que têm políticas de privacidade próprias.

## Com quem os dados são compartilhados
Usamos fornecedores que viabilizam o site e tratam dados por conta da Acanto Tech:
- Railway: hospedagem do site e do banco de dados.
- Cloudflare R2: armazenamento das fotos e vídeos dos produtos (não guarda dados de clientes).
- Resend: envio dos e-mails de confirmação de conta e de redefinição de senha.
- Google: somente se você escolher entrar com o Google.
Depois de uma venda, dados necessários podem ser compartilhados com transportadoras, meios de pagamento e autoridades fiscais, quando a lei exigir.

## Transferência internacional
Alguns desses fornecedores podem tratar dados fora do Brasil. Nesses casos, a transferência ocorre nas hipóteses do art. 33 da LGPD, como a necessária para prestar o serviço que você pediu.

## Por quanto tempo
- Conta: enquanto ela existir. Você pode pedir a exclusão quando quiser.
- Sessão de acesso: expira em até 7 dias.
- Registros usados para limitar pedidos repetidos: guardados como código irreversível (hash) e descartados depois de expirar.
- Registros técnicos da hospedagem: pelo período definido pelo provedor de hospedagem.
- Dados de vendas: pelo prazo exigido pela legislação fiscal e de defesa do consumidor.

## Segurança
Usamos conexão cifrada (HTTPS), senhas protegidas por hash, limite de pedidos repetidos e acesso administrativo com verificação em duas etapas. Nenhum sistema é totalmente imune a falhas; se ocorrer um incidente que possa trazer risco ou dano relevante, os titulares e a Autoridade Nacional de Proteção de Dados (ANPD) serão comunicados, conforme a lei.

## Seus direitos
Você pode pedir, a qualquer momento: confirmação de que tratamos seus dados; acesso aos dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos; portabilidade; informação sobre com quem compartilhamos; e revogação do consentimento, quando ele for a base do tratamento (art. 18 da LGPD).
Para exercer seus direitos, use o canal indicado em "Quem é o responsável". Você também pode apresentar reclamação à ANPD: https://www.gov.br/anpd

## Atualizações desta política
Esta política pode mudar quando o site mudar. A data da última atualização aparece no início da página.`
};

/* ------------------------------------------------------------------ marcação simples → HTML escapado */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Escapa e só então transforma endereços https:// e e-mails em links (nada do texto vira HTML). */
function inline(s: string) {
  return esc(s).replace(/https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g, u => `<a href="${u}" rel="noopener" target="_blank">${u}</a>`)
    .replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, m => `<a href="mailto:${m}">${m}</a>`);
}
export function legalHtml(body: string): string {
  const out: string[] = []; let list: string[] = [];
  const flush = () => { if (list.length) { out.push('<ul>' + list.map(li => `<li>${inline(li)}</li>`).join('') + '</ul>'); list = []; } };
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('## ')) { flush(); out.push(`<h2>${inline(line.slice(3))}</h2>`); continue; }
    if (line.startsWith('- ')) { list.push(line.slice(2)); continue; }
    flush(); out.push(`<p>${inline(line)}</p>`);
  }
  flush();
  return out.join('\n');
}

/* ------------------------------------------------------------------ dados */
async function load(): Promise<Stored> {
  const r = await db.siteSetting.findUnique({ where: { key: PRIVACY_KEY } }).catch(() => null);
  try {
    const v = r ? JSON.parse(r.value) : null;
    const live = v?.live && legalDocSchema.safeParse({ title: v.live.title, body: v.live.body }).success && typeof v.live.publishedAt === 'string' ? v.live : null;
    const draft = v?.draft && legalDocSchema.safeParse(v.draft).success ? v.draft : null;
    return { live, draft };
  } catch { return { live: null, draft: null }; }
}
async function save(s: Stored) { const value = JSON.stringify(s); await db.siteSetting.upsert({ where: { key: PRIVACY_KEY }, create: { key: PRIVACY_KEY, value }, update: { value } }); }
/** O que está publicado (ou o texto inicial). */
export async function publishedPrivacy() {
  const s = await load();
  return s.live ? { ...s.live, isDefault: false } : { ...PRIVACY_DEFAULT, publishedAt: PRIVACY_DEFAULT_DATE, isDefault: true };
}

/* ------------------------------------------------------------------ página pública */
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
export function legalPage(doc: { title: string; body: string; publishedAt: string }, opts: { storeName: string; origin: string; preview?: boolean }) {
  const title = `${doc.title} — ${opts.storeName}`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(`Como a ${opts.storeName} trata dados pessoais neste site, com base na LGPD.`)}">
  ${opts.preview ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(opts.origin)}/privacidade">`}
  <meta name="theme-color" content="#0b0b0d">
  <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="/icons/icon-32.png" type="image/png" sizes="32x32">
  <link rel="icon" href="/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>
  <main class="wrap doc">
    <p><a href="/">← Voltar para a loja</a></p>
    <h1>${esc(doc.title)}</h1>
    <p class="doc-date">Última atualização: ${esc(fmtDate(doc.publishedAt))}</p>
${legalHtml(doc.body)}
  </main>
</body>
</html>`;
}
export async function privacyResponse(): Promise<Response> {
  const doc = await publishedPrivacy(), store = storeInfo();
  return new Response(legalPage(doc, { storeName: store.name, origin: siteOrigin() }), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}

/* ------------------------------------------------------------------ painel */
export async function legalRoute(p: string, method: string, req: Request, actor: string, ok: Ok, fail: Fail, audit: (a: string, r: string) => Promise<void>): Promise<Response | null> {
  if (!p.startsWith('admin/legal/privacy')) return null;
  const action = p.slice('admin/legal/privacy'.length).replace(/^\//, '');
  if (method === 'GET' && !action) {
    const s = await load(), pub = await publishedPrivacy();
    const versions = (await db.contentVersion.findMany({ where: { kind: 'privacy', refId: 'privacy' }, orderBy: { createdAt: 'desc' }, take: 40 })).map((v: any) => ({ id: v.id, action: v.action, createdAt: v.createdAt }));
    return ok({ live: pub, draft: s.draft, versions, defaults: PRIVACY_DEFAULT });
  }
  if (method !== 'POST') return fail(405, 'Método não permitido');
  const b = await req.json().catch(() => ({}));
  const s = await load();
  const parse = (x: unknown): LegalDoc | Response => { const r = legalDocSchema.safeParse(x); return r.success ? r.data : fail(400, r.error.issues[0]?.message || 'Confira o título e o texto'); };
  if (action === 'preview') { const d = parse(b); if (d instanceof Response) return d; return ok({ html: legalHtml(d.body) }); }
  if (action === 'save') {
    const d = parse(b); if (d instanceof Response) return d; s.draft = d; await save(s);
    await addVersion('privacy' as any, 'privacy', 'draft', d, actor); await audit('privacy.draft', 'privacy');
    return ok({ ok: true, draft: d });
  }
  if (action === 'publish') {
    if (!(b && b.title) && !s.draft) return fail(400, 'Não há rascunho para publicar');
    const d = parse(b && b.title ? b : s.draft); if (d instanceof Response) return d;
    const live = { ...d, publishedAt: new Date().toISOString() };
    await save({ live, draft: null });
    await addVersion('privacy' as any, 'privacy', 'publish', d, actor); await audit('privacy.publish', 'privacy');
    return ok({ ok: true, live });
  }
  if (action === 'discard') { s.draft = null; await save(s); await audit('privacy.discard', 'privacy'); return ok({ ok: true }); }
  if (action === 'restore') {
    if (typeof b.versionId !== 'string' || b.versionId.length > 40) return fail(400, 'Versão inválida');
    const v = await db.contentVersion.findUnique({ where: { id: b.versionId } });
    if (!v || v.kind !== 'privacy') return fail(404, 'Versão não encontrada');
    const d = legalDocSchema.parse(JSON.parse(v.payload)); s.draft = d; await save(s);
    await addVersion('privacy' as any, 'privacy', 'restore', d, actor); await audit('privacy.restore', 'privacy');
    return ok({ ok: true, draft: d });
  }
  return fail(404, 'Rota não encontrada');
}
