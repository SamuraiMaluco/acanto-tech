// Cliente Prisma em memória, SOMENTE para testes e para o servidor de simulação.
// Implementa o subconjunto de operações usado por lib/site.ts e lib/site-routes.ts.
const DEFAULTS = {
  siteSection: () => ({ live: null, position: 0, hidden: false, publishedAt: null }),
  promotion: () => ({ live: null, position: 0, publishedAt: null }),
  contentVersion: () => ({}),
  media: () => ({ kind: 'image', mime: 'image/webp', size: 0, rev: 0 }),
  storageOrphan: () => ({}),
  product: () => ({ published: false, available: true, featured: false, position: 0, badge: '', gallery: '[]', videoId: '' }),
  audit: () => ({}), category: () => ({}), contentBlock: () => ({ published: false })
};
let seq = 0;
const tick = (() => { let t = Date.now(); return () => new Date(++t); })();
function match(row, where = {}) {
  return Object.entries(where).every(([k, cond]) => {
    const v = row[k];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(v);
      if ('not' in cond) return cond.not === null ? v !== null && v !== undefined : v !== cond.not;
      if ('lt' in cond) return v < cond.lt;
      if ('gt' in cond) return v > cond.gt;
      return false;
    }
    if (cond === null) return v === null || v === undefined; // como no Prisma: campo opcional ausente = null
    return v === cond;
  });
}
function sort(rows, orderBy) {
  const list = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
  return rows.sort((a, b) => { for (const o of list) { const [k, dir] = Object.entries(o)[0]; const x = a[k], y = b[k]; if (x < y) return dir === 'asc' ? -1 : 1; if (x > y) return dir === 'asc' ? 1 : -1; } return 0; });
}
const pick = (row, select) => (select ? Object.fromEntries(Object.keys(select).filter(k => select[k]).map(k => [k, row[k]])) : { ...row });
function model(name, store) {
  const rows = store[name] || (store[name] = []);
  const api = {
    async findMany({ where, orderBy, take, skip = 0, select } = {}) { let r = sort(rows.filter(x => match(x, where)), orderBy).slice(skip); if (take !== undefined) r = r.slice(0, take); return r.map(x => pick(x, select)); },
    async findUnique({ where, select }) { const r = rows.find(x => match(x, where)); return r ? pick(r, select) : null; },
    async findFirst(args = {}) { return (await api.findMany({ ...args, take: 1 }))[0] || null; },
    async count({ where } = {}) { return rows.filter(x => match(x, where)).length; },
    async aggregate({ _max }) { const out = {}; for (const k of Object.keys(_max)) { const vals = rows.map(r => r[k]).filter(v => v !== null && v !== undefined); out[k] = vals.length ? Math.max(...vals) : null; } return { _max: out }; },
    async create({ data }) { const now = tick(); const r = { ...(DEFAULTS[name] ? DEFAULTS[name]() : {}), createdAt: now, updatedAt: now, ...data }; if (!r.id) r.id = 'v' + (++seq).toString(36).padStart(6, '0'); rows.push(r); return { ...r }; },
    async update({ where, data }) { const r = rows.find(x => match(x, where)); if (!r) throw Object.assign(new Error('Record not found'), { code: 'P2025' }); Object.assign(r, applyOps(r, data), { updatedAt: tick() }); return { ...r }; },
    async updateMany({ where, data }) { let n = 0; for (const r of rows) if (match(r, where)) { Object.assign(r, data, { updatedAt: tick() }); n++; } return { count: n }; },
    async upsert({ where, create, update }) { const r = rows.find(x => match(x, where)); return r ? api.update({ where, data: update }) : api.create({ data: create }); },
    async delete({ where }) { const i = rows.findIndex(x => match(x, where)); if (i < 0) throw new Error('Record not found'); return rows.splice(i, 1)[0]; },
    async deleteMany({ where } = {}) { let n = 0; for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i], where)) { rows.splice(i, 1); n++; } return { count: n }; }
  };
  return api;
}
// { campo: { increment: n } } como no Prisma (limites de taxa).
function applyOps(row, data) { const out = {}; for (const [k, v] of Object.entries(data || {})) out[k] = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && 'increment' in v ? (row[k] || 0) + v.increment : v; return out; }
const shared = globalThis.__acantoFakeStore || (globalThis.__acantoFakeStore = {});
export class PrismaClient {
  constructor() {
    return new Proxy({}, {
      get: (_, prop) => {
        if (prop === '$transaction') return async (arg) => Array.isArray(arg) ? Promise.all(arg) : arg(this);
        if (prop === '$executeRawUnsafe' || prop === '$disconnect') return async () => {};
        if (prop === '__store') return shared;
        if (typeof prop !== 'string' || prop === 'then') return undefined;
        return model(prop, shared);
      }
    });
  }
}
