// 把日文改寫套用到既有題目（依順序對應，保留 id、levels、answer、source）。
// 批次格式：{ "001": [ { p, c?, s?, b?, e }, ... ] }；選項順序必須與原題相同。
import fs from 'node:fs';
const batch = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const [num, arr] of Object.entries(batch)) {
  const path = `data/questions/story${num}.json`;
  const qs = JSON.parse(fs.readFileSync(path, 'utf8'));
  if (qs.length !== arr.length) throw new Error(`${num}: 題數不符 ${qs.length} vs ${arr.length}`);
  qs.forEach((q, i) => {
    const j = arr[i];
    const chk = (a, b, what) => { if ((a?.length ?? 0) !== (b?.length ?? 0)) throw new Error(`${q.id}: ${what} 數量不符`); };
    q.prompt = j.p;
    if (q.choices) { chk(q.choices, j.c, 'choices'); q.choices = j.c; }
    if (q.statements) { chk(q.statements, j.s, 'statements'); q.statements = j.s; }
    if (q.blanks) { chk(q.blanks, j.b, 'blanks'); q.blanks.forEach((b, k) => { chk(b.choices, j.b[k], 'blank choices'); b.choices = j.b[k]; }); }
    q.explanation = j.e;
  });
  fs.writeFileSync(path, JSON.stringify(qs, null, 2) + '\n');
  console.log(`story${num}: ${qs.length} 題改為日文`);
}
