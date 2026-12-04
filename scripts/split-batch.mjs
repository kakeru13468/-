// 把一批內容（{ "008": { zh: {...}, q: [...] } }）拆成 data/zh 與 data/questions 的個別檔案。
// 題目只寫 prompt/choices 等，id、story 自動補上；正解預設放第一個（出題時會打亂）。
import fs from 'node:fs';
const file = process.argv[2];
const batch = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [num, { zh, q }] of Object.entries(batch)) {
  const id = `story${num}`;
  fs.writeFileSync(`data/zh/${id}.json`, JSON.stringify(zh, null, 2) + '\n');
  const qs = q.map((x, i) => {
    const out = { id: `${num}-${String(i + 1).padStart(2, '0')}`, levels: x.l, type: x.t ?? (x.b ? 'cloze' : x.s ? 'count' : 'single'), prompt: x.p };
    if (x.s) out.statements = x.s;
    if (x.c) { out.choices = x.c; out.answer = x.a ?? 0; }
    if (x.b) out.blanks = x.b.map((c) => ({ choices: c, answer: 0 }));
    out.explanation = x.e;
    out.source = { page: x.pg ?? 'story', ...(x.sec ? { section: x.sec } : {}) };
    return out;
  });
  fs.writeFileSync(`data/questions/${id}.json`, JSON.stringify(qs, null, 2) + '\n');
  console.log(`${id}: ${qs.length} 題`);
}
