// 從 git 歷史（改日文前的 commit）取出中文題目，存成 data/questions-zh.json（id → 中文對照）。
// 用法：node scripts/extract-zh.mjs <commit>（Windows 請用 ~1，不要用 ^）
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const rev = process.argv[2] ?? '74e2c6d~1';
const out = {};
for (const f of fs.readdirSync('data/questions').filter((f) => f.endsWith('.json')).sort()) {
  let qs;
  try { qs = JSON.parse(execSync(`git show ${rev}:data/questions/${f}`, { encoding: 'utf8', maxBuffer: 1 << 26 })); }
  catch { console.warn(`略過 ${f}`); continue; }
  const cur = JSON.parse(fs.readFileSync(`data/questions/${f}`, 'utf8'));
  qs.forEach((q, i) => {
    const c = cur[i];
    if (!c || c.id !== q.id) throw new Error(`${f}: 第 ${i} 題 id 不符`);
    const z = { p: q.prompt, e: q.explanation };
    if (q.choices) z.c = q.choices;
    if (q.statements) z.s = q.statements;
    if (q.blanks) z.b = q.blanks.map((b) => b.choices);
    out[q.id] = z;
  });
}
fs.writeFileSync('data/questions-zh.json', JSON.stringify(out) + '\n');
console.log(`中文對照 ${Object.keys(out).length} 題，${(fs.statSync('data/questions-zh.json').size / 1024).toFixed(0)} KB`);
