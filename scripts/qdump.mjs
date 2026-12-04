// 以精簡格式輸出題目，供改寫成日文時閱讀：node scripts/qdump.mjs 001 002 ...
import fs from 'node:fs';
for (const n of process.argv.slice(2)) {
  const qs = JSON.parse(fs.readFileSync(`data/questions/story${n}.json`, 'utf8'));
  console.log(`# ${n}`);
  for (const q of qs) {
    const o = { p: q.prompt };
    if (q.statements) o.s = q.statements;
    if (q.choices) o.c = q.choices;
    if (q.answer) o.a = q.answer;
    if (q.blanks) o.b = q.blanks.map((b) => b.choices);
    if (q.blanks?.some((b) => b.answer)) o.ba = q.blanks.map((b) => b.answer);
    o.e = q.explanation;
    console.log(JSON.stringify(o));
  }
}
