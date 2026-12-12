/**
 * File:    uml-from-source.js
 * Author:  Jessica Ottor
 * Version: 2.0 (Iteration 2)
 * Purpose: Reverse engineering. Reads the source code and writes a UML class
 *          diagram in Graphviz DOT format:
 *            - every database table in src/db.js becomes a class with its
 *              real fields and types; REFERENCES become associations
 *            - every module in src/ becomes a class with its functions and
 *              the API routes it defines
 *          Run:  node tools/uml-from-source.js > docs/uml-from-source.dot
 *          Draw: dot -Tpng docs/uml-from-source.dot -o docs/uml-from-source.png
 */
const fs = require('fs');
const path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

/* ---------- 1. Tables -> entity classes ---------- */
const schema = src('db.js').match(/const SCHEMA = `([\s\S]*?)`;/)[1];
const tables = [];
for (const m of schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\);/g)) {
  const fields = [], refs = [];
  for (const raw of m[2].split('\n')) {
    const line = raw.replace(/--.*$/, '').trim().replace(/,$/, '');
    const f = line.match(/^(\w+)\s+(INTEGER|TEXT|DATETIME|DATE)/);
    if (!f) continue;
    fields.push(`${f[1]}: ${f[2]}`);
    const r = line.match(/REFERENCES (\w+)\(/);
    if (r) refs.push({ field: f[1], to: r[1] });
  }
  tables.push({ name: m[1], fields, refs });
}

/* ---------- 2. Modules -> control classes (functions + routes) ---------- */
function moduleInfo(file) {
  const code = src(file);
  const fns = [...code.matchAll(/^\s*(?:async\s+)?function\s+(\w+)\s*\(/gm)].map(m => `${m[1]}()`);
  const arrows = [...code.matchAll(/^\s*const\s+(\w+)\s*=\s*(?:async\s*)?\(?[\w,\s]*\)?\s*=>/gm)].map(m => `${m[1]}()`);
  const routes = [...code.matchAll(/app\.(get|post|put|delete)\('([^']+)'/g)].map(m => `${m[1].toUpperCase()} ${m[2]}`);
  return { file, ops: [...new Set([...fns, ...arrows])], routes };
}
const modules = ['app.js', 'db.js', 'seed.js'].map(moduleInfo);

/* ---------- 3. Write DOT ---------- */
const esc = s => s.replace(/[{}<>|]/g, c => '\\' + c);
const cls = s => s.charAt(0).toUpperCase() + s.slice(1);
const out = [];
out.push('digraph UML {', '  rankdir=TB; nodesep=0.35; ranksep=0.6;',
  '  node [shape=record, fontname="Helvetica", fontsize=10];',
  '  edge [fontname="Helvetica", fontsize=9, arrowhead=none];',
  '  label="UML class diagram generated from source code (src/db.js, src/app.js, src/seed.js)"; labelloc=t; fontname="Helvetica-Bold";');
out.push('  subgraph cluster_data { label="Entity classes (database tables)"; style=rounded; color="#888888";');
for (const t of tables) out.push(`    ${t.name} [label="{${cls(t.name)}|${t.fields.map(f => '- ' + esc(f)).join('\\l')}\\l}"];`);
out.push('  }');
out.push('  subgraph cluster_code { label="Control classes (modules)"; style=rounded; color="#888888";');
for (const m of modules) {
  const body = m.ops.map(o => '+ ' + esc(o)).concat(m.routes.map(r => '+ ' + esc(r))).join('\\l');
  out.push(`    mod_${m.file.replace('.js', '')} [label="{\\<\\<module\\>\\> ${m.file}|${body}\\l}"];`);
}
out.push('  }');
for (const t of tables) for (const r of t.refs) out.push(`  ${r.to} -> ${t.name} [taillabel="1", headlabel="*", label="${r.field}"];`);
out.push('  mod_app -> mod_db [style=dashed, arrowhead=open, label="uses"];', '  mod_seed -> mod_db [style=dashed, arrowhead=open, label="uses"];', '}');
console.log(out.join('\n'));
