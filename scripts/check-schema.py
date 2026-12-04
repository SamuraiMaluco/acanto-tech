#!/usr/bin/env python3
"""Confere se as migrations produzem exatamente o banco que o schema.prisma descreve (SQLite).

Uso: python3 scripts/check-schema.py [banco.db]
Sem argumento, cria um banco vazio temporário e aplica todas as migrations em ordem.
Com argumento, só confere o banco informado (ex.: uma cópia do banco de produção).
Confere tabelas, colunas, tipos, nulabilidade, valores padrão, chaves primárias, índices,
únicos e chaves estrangeiras. Sai com código 1 se houver divergência.
"""
import os, re, sqlite3, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA = os.path.join(ROOT, 'prisma', 'schema.prisma')
MIGS = os.path.join(ROOT, 'prisma', 'migrations')
TYPES = {'String': 'TEXT', 'Int': 'INTEGER', 'Boolean': 'BOOLEAN', 'DateTime': 'DATETIME', 'Float': 'REAL', 'BigInt': 'BIGINT', 'Decimal': 'DECIMAL', 'Bytes': 'BLOB', 'Json': 'JSONB'}


def parse_schema(text):
    models = {}
    for name, body in re.findall(r'^model\s+(\w+)\s*\{(.*?)^\}', text, re.S | re.M):
        cols, idx, uniq, pk, fks = {}, [], [], None, []
        for line in body.splitlines():
            line = line.split('//')[0].strip()
            if not line: continue
            if line.startswith('@@'):
                cols_in = [c.strip() for c in re.search(r'\[([^\]]*)\]', line).group(1).split(',')]
                if line.startswith('@@index'): idx.append(cols_in)
                elif line.startswith('@@unique'): uniq.append(cols_in)
                elif line.startswith('@@id'): pk = cols_in
                continue
            m = re.match(r'(\w+)\s+(\w+)(\[\])?(\?)?\s*(.*)', line)
            if not m: continue
            field, typ, many, opt, attrs = m.groups()
            if typ not in TYPES:  # relação
                r = re.search(r'@relation\(fields:\s*\[([^\]]*)\],\s*references:\s*\[([^\]]*)\](?:,\s*onDelete:\s*(\w+))?', attrs.replace(' ', ' '))
                if r: fks.append((r.group(1).strip(), typ, r.group(2).strip(), (r.group(3) or 'Cascade' if False else r.group(3)) or 'NoAction'))
                continue
            d = re.search(r'@default\((.*?)\)(?:\s|$)', attrs)
            default = None
            if d:
                v = d.group(1)
                default = {'now()': 'CURRENT_TIMESTAMP', 'false': 'false', 'true': 'true'}.get(v, v)
                if default.startswith('"'): default = "'" + default.strip('"') + "'"
                if v in ('cuid()', 'uuid()', 'autoincrement()'): default = None
            cols[field] = {'type': TYPES[typ], 'nullable': bool(opt), 'default': default}
            if '@id' in attrs.split(): pk = [field]
            elif re.search(r'@id\b', attrs): pk = [field]
            if re.search(r'@unique\b', attrs): uniq.append([field])
        models[name] = {'cols': cols, 'idx': idx, 'uniq': uniq, 'pk': pk, 'fks': fks}
    return models


def build_db(path):
    db = sqlite3.connect(path)
    db.execute('PRAGMA foreign_keys = ON')
    for m in sorted(d for d in os.listdir(MIGS) if os.path.isdir(os.path.join(MIGS, d))):
        db.executescript(open(os.path.join(MIGS, m, 'migration.sql'), encoding='utf-8').read())
    db.commit()
    return db


def norm_default(v):
    if v is None: return None
    v = str(v)
    return {'0': '0', 'FALSE': 'false', 'TRUE': 'true'}.get(v.upper() if v.upper() in ('FALSE', 'TRUE') else v, v)


def compare(db, models):
    problems = []
    tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations'")}
    for t in sorted(tables - set(models)): problems.append(f'Tabela {t} existe no banco e não no schema')
    for name, m in models.items():
        if name not in tables: problems.append(f'Tabela {name} não existe no banco'); continue
        info = {r[1]: r for r in db.execute(f'PRAGMA table_info("{name}")')}
        for c in sorted(set(info) - set(m['cols'])): problems.append(f'{name}.{c} existe no banco e não no schema')
        for c, spec in m['cols'].items():
            if c not in info: problems.append(f'{name}.{c} não existe no banco'); continue
            _, _, typ, notnull, dflt, pkpos = info[c]
            if typ.upper() != spec['type']: problems.append(f'{name}.{c}: tipo {typ} no banco, {spec["type"]} no schema')
            if bool(notnull) == spec['nullable'] and not pkpos: problems.append(f'{name}.{c}: nulabilidade diferente (banco {"NOT NULL" if notnull else "NULL"})')
            if norm_default(dflt) != norm_default(spec['default']): problems.append(f'{name}.{c}: padrão {dflt!r} no banco, {spec["default"]!r} no schema')
        pk = [r[1] for r in sorted(info.values(), key=lambda r: r[5]) if r[5]]
        if pk != (m['pk'] or []): problems.append(f'{name}: chave primária {pk} no banco, {m["pk"]} no schema')
        idx = {}
        for _, iname, unique, origin, _ in db.execute(f'PRAGMA index_list("{name}")'):
            if origin == 'pk': continue
            idx[iname] = (bool(unique), [r[2] for r in db.execute(f'PRAGMA index_info("{iname}")')])
        want = {f'{name}_{"_".join(c)}_idx': (False, c) for c in m['idx']}
        want.update({f'{name}_{"_".join(c)}_key': (True, c) for c in m['uniq']})
        for k in sorted(set(want) - set(idx)): problems.append(f'Índice {k} {want[k][1]} não existe no banco')
        for k in sorted(set(idx) - set(want)): problems.append(f'Índice {k} {idx[k][1]} existe no banco e não no schema')
        for k in set(want) & set(idx):
            if want[k] != idx[k]: problems.append(f'Índice {k}: banco {idx[k]}, schema {want[k]}')
        fks = {(r[3], r[2], r[4], r[6]) for r in db.execute(f'PRAGMA foreign_key_list("{name}")')}
        for col, ref, refcol, on_delete in m['fks']:
            od = {'Cascade': 'CASCADE', 'Restrict': 'RESTRICT', 'SetNull': 'SET NULL', 'NoAction': 'NO ACTION'}[on_delete]
            if (col, ref, refcol, od) not in fks: problems.append(f'{name}.{col} → {ref}.{refcol} ON DELETE {od} não existe no banco (banco: {sorted(fks)})')
    return problems


if __name__ == '__main__':
    models = parse_schema(open(SCHEMA, encoding='utf-8').read())
    if len(sys.argv) > 1: db, where = sqlite3.connect(sys.argv[1]), sys.argv[1]
    else:
        where = os.path.join(tempfile.mkdtemp(), 'vazio.db'); db = build_db(where)
    problems = compare(db, models)
    print(f'{len(models)} modelos conferidos em {where}')
    for p in problems: print('  DIVERGÊNCIA:', p)
    print('Nenhuma divergência.' if not problems else f'{len(problems)} divergência(s).')
    sys.exit(1 if problems else 0)
