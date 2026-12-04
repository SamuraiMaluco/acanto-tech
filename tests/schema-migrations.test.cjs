// Regressão do erro P2022 em produção: o fake-prisma dos testes aceita qualquer campo, então
// uma coluna declarada no schema.prisma sem migration correspondente passava despercebida.
// Aqui as migrations são aplicadas num SQLite real em memória e cada campo escalar de cada
// model precisa existir como coluna, com a mesma obrigatoriedade.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); } catch { DatabaseSync = null; }

const root = path.join(__dirname, '..');
const scalar = new Set(['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes']);

function parseSchema() {
  const src = fs.readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
  const enums = new Set([...src.matchAll(/^enum\s+(\w+)/gm)].map((m) => m[1]));
  const models = {};
  for (const m of src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const fields = {};
    for (const line of m[2].split('\n')) {
      const f = line.trim().match(/^(\w+)\s+(\w+)(\[\])?(\?)?/);
      if (!f || line.trim().startsWith('@@') || line.trim().startsWith('//')) continue;
      if (!scalar.has(f[2]) && !enums.has(f[2])) continue; // relação
      if (f[3]) continue; // lista
      const mapped = line.match(/@map\("([^"]+)"\)/);
      fields[mapped ? mapped[1] : f[1]] = { optional: Boolean(f[4]) };
    }
    const tableMap = m[2].match(/@@map\("([^"]+)"\)/);
    models[tableMap ? tableMap[1] : m[1]] = fields;
  }
  return models;
}

test('migrations criam todas as colunas declaradas no schema.prisma', { skip: !DatabaseSync && 'node:sqlite indisponível' }, () => {
  const db = new DatabaseSync(':memory:');
  const dir = path.join(root, 'prisma/migrations');
  for (const name of fs.readdirSync(dir).sort()) {
    const file = path.join(dir, name, 'migration.sql');
    if (fs.existsSync(file)) db.exec(fs.readFileSync(file, 'utf8'));
  }
  const problems = [];
  for (const [table, fields] of Object.entries(parseSchema())) {
    const cols = db.prepare(`PRAGMA table_info("${table}")`).all();
    if (!cols.length) { problems.push(`tabela ${table} ausente`); continue; }
    const byName = new Map(cols.map((c) => [c.name, c]));
    for (const [name, { optional }] of Object.entries(fields)) {
      const col = byName.get(name);
      if (!col) problems.push(`${table}.${name} sem migration`);
      else if (Boolean(col.notnull) === optional) problems.push(`${table}.${name} com obrigatoriedade diferente`);
    }
    for (const c of cols) if (!(c.name in fields)) problems.push(`${table}.${c.name} existe no banco mas não no schema`);
  }
  assert.deepStrictEqual(problems, []);
});
