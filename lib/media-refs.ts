// Onde cada mídia é usada. Varre tudo o que pode citar /api/media/<id> e devolve, por mídia, a lista de
// lugares em linguagem simples. "block" = impede a exclusão (a loja ou um rascunho mostraria imagem
// quebrada); "warn" = só informa (versões antigas do histórico: restaurar uma delas já recusa mídia
// inexistente, então a loja pública nunca quebra por isso).
import { db } from './db';
import { SETTINGS_KEY } from './commerce';
import { cutoutMap } from './product-photos';

export type MediaRef = { label: string; block: boolean; kind: 'produto' | 'site' | 'promocao' | 'configuracao' | 'conteudo' | 'versao-tratada' | 'historico'; productId?: string; cat?: string; color?: string; product?: string };
const RE = /\/api\/media\/([a-f0-9-]{36})/g;
const idsIn = (text: string | null | undefined) => { const out = new Set<string>(); if (text) for (const m of text.matchAll(RE)) out.add(m[1]); return out; };
const nameOf = (raw: string | null | undefined, fallback: string) => { try { const v = JSON.parse(raw || '{}'); return String(v.name || v.title || fallback); } catch { return fallback; } };
const SETTING_LABEL: Record<string, string> = {
  [SETTINGS_KEY]: 'Topo da loja (carrossel, navegação rápida)',
  'home.editor.working': 'Rascunho do editor do site',
  'products.removed': 'Produto excluído que ainda pode ser restaurado'
};

export async function referenceIndex(): Promise<Map<string, MediaRef[]>> {
  const map = new Map<string, MediaRef[]>();
  const add = (id: string, ref: MediaRef) => { const l = map.get(id) || []; if (!l.some(r => r.label === ref.label)) l.push(ref); map.set(id, l); };
  const [products, sections, promos, settings, blocks, versions, media] = await Promise.all([
    db.product.findMany(), db.siteSection.findMany(), db.promotion.findMany(), db.siteSetting.findMany(), db.contentBlock.findMany(),
    db.contentVersion.findMany({ select: { kind: true, refId: true, payload: true } }), db.media.findMany({ where: { sourceId: { not: null } }, select: { id: true, sourceId: true } })
  ]);
  for (const p of products as any[]) {
    const colors: any[] = (() => { try { return JSON.parse(p.colors || '[]'); } catch { return []; } })();
    const who = { productId: p.id, cat: p.cat, product: p.name };
    colors.forEach((c, i) => { const m = typeof c[2] === 'string' && c[2].match(/([a-f0-9-]{36})$/); if (m) add(m[1], { kind: 'produto', block: true, ...who, color: String(c[0] || i + 1), label: `Produto “${p.name}” · cor ${c[0] || i + 1}${p.archivedAt ? ' (arquivado)' : ''}` }); });
    for (const id of idsIn(p.gallery)) add(id, { kind: 'produto', block: true, ...who, label: `Produto “${p.name}” · galeria${p.archivedAt ? ' (arquivado)' : ''}` });
    for (const id of idsIn(p.extra)) add(id, { kind: 'produto', block: true, ...who, label: `Produto “${p.name}”` });
  }
  // Versão sem fundo escolhida automaticamente para as prateleiras que pedem "foto sem fundo, quando houver".
  // Só informa (excluir não quebra a loja: a prateleira volta para a foto principal), mas aparece antes de
  // substituir para o dono saber o alcance.
  const live = (products as any[]).filter(p => p.published && !p.archivedAt), auto = await cutoutMap(live);
  for (const p of live) for (const [src, cut] of auto) {
    if (!(p.colors || '').includes(src) && !(p.gallery || '').includes(src)) continue;
    const id = cut.split('/').pop()!;
    add(id, { kind: 'site', block: false, productId: p.id, cat: p.cat, product: p.name, label: `Prateleiras com foto sem fundo · “${p.name}” (escolha automática)` });
  }
  for (const s of sections as any[]) {
    const n = nameOf(s.live || s.draft, s.id);
    for (const id of idsIn(s.live)) add(id, { kind: 'site', block: true, label: `Espaço do site “${n}” (publicado)` });
    for (const id of idsIn(s.draft)) if (!idsIn(s.live).has(id)) add(id, { kind: 'site', block: true, label: `Espaço do site “${n}” (rascunho)` });
  }
  for (const p of promos as any[]) {
    const n = nameOf(p.live || p.draft, p.id);
    for (const id of idsIn(p.live)) add(id, { kind: 'promocao', block: true, label: `Promoção ou campanha “${n}” (publicada)` });
    for (const id of idsIn(p.draft)) if (!idsIn(p.live).has(id)) add(id, { kind: 'promocao', block: true, label: `Promoção ou campanha “${n}” (rascunho)` });
  }
  for (const st of settings as any[]) for (const id of idsIn(st.value)) add(id, { kind: 'configuracao', block: true, label: SETTING_LABEL[st.key] || `Configuração “${st.key}”` });
  for (const b of blocks as any[]) for (const id of idsIn(b.payload)) add(id, { kind: 'conteudo', block: true, label: `Conteúdo “${nameOf(b.payload, b.id)}”${b.published ? ' (publicado)' : ' (rascunho)'}` });
  for (const m of media as any[]) add(m.sourceId, { kind: 'versao-tratada', block: true, label: 'Original de uma foto sem fundo (exclua a versão tratada antes)' });
  const hist = new Map<string, number>();
  for (const v of versions as any[]) for (const id of idsIn(v.payload)) hist.set(id, (hist.get(id) || 0) + 1);
  for (const [id, n] of hist) add(id, { kind: 'historico', block: false, label: `Histórico de versões (${n}); restaurar essas versões pedirá outra foto` });
  return map;
}
export const blocking = (refs: MediaRef[] | undefined) => (refs || []).filter(r => r.block);
