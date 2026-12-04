// 檢查題庫格式：id 不重複、正解在範圍內、3級題符合規則、故事存在。
import fs from 'node:fs';
import path from 'node:path';

const qDir = 'data/questions', sDir = 'data/stories';
const stories = new Set(fs.readdirSync(sDir).map((f) => f.replace('.json', '')));
const ids = new Set();
let errors = 0, total = 0;
const err = (f, id, m) => { errors++; console.error(`✗ ${f} ${id}: ${m}`); };

for (const f of fs.readdirSync(qDir).filter((f) => f.endsWith('.json'))) {
  const story = f.replace('.json', '');
  if (story !== 'system' && !stories.has(story)) err(f, '-', `找不到故事 ${story}`);
  let list;
  try { list = JSON.parse(fs.readFileSync(path.join(qDir, f), 'utf8')); } catch (e) { err(f, '-', `JSON 解析失敗：${e.message}`); continue; }
  for (const q of list) {
    total++;
    if (!q.id) { err(f, '?', '缺少 id'); continue; }
    if (ids.has(q.id)) err(f, q.id, 'id 重複');
    ids.add(q.id);
    if (!Array.isArray(q.levels) || !q.levels.length || q.levels.some((l) => ![1, 2, 3].includes(l))) err(f, q.id, 'levels 不正確');
    if (!q.prompt || !q.explanation) err(f, q.id, '缺少題目或解說');
    if (!q.source?.page) err(f, q.id, '缺少出處');
    if (q.type === 'single' || q.type === 'count') {
      if (!Array.isArray(q.choices) || q.choices.length < 2) err(f, q.id, '選項不足');
      else if (!(q.answer >= 0 && q.answer < q.choices.length)) err(f, q.id, '正解超出範圍');
      else if (new Set(q.choices).size !== q.choices.length) err(f, q.id, '選項重複');
      if (q.type === 'count' && (!Array.isArray(q.statements) || q.statements.length < 2)) err(f, q.id, 'count 題缺少敘述');
    } else if (q.type === 'cloze') {
      const marks = (q.prompt.match(/【[①-⑧]】/g) || []).length;
      if (!Array.isArray(q.blanks) || marks !== q.blanks.length) err(f, q.id, `空格數不符（文中 ${marks}，blanks ${q.blanks?.length}）`);
      q.blanks?.forEach((b, i) => { if (!(b.answer >= 0 && b.answer < b.choices.length)) err(f, q.id, `空格 ${i + 1} 正解超出範圍`); });
    } else err(f, q.id, `未知題型 ${q.type}`);
    if (q.levels?.includes(3)) {
      if (q.type !== 'single') err(f, q.id, '3級題必須是單選');
      if (q.source?.page !== 'story') err(f, q.id, '3級題只能出自ストーリー頁');
      if (q.choices?.length !== 3) err(f, q.id, '3級題應為三選一');
    }
  }
}
console.log(`題目 ${total} 題，錯誤 ${errors} 個`);
process.exit(errors ? 1 : 0);
