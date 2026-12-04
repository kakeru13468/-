// 題目格式、各級出題規則、計分。瀏覽器與建置時共用。

export type Level = 1 | 2 | 3;
export type SourcePage = 'story' | 'culturalproperties' | 'system';

export interface Blank { choices: string[]; answer: number }
export interface Question {
  id: string;
  story: string;                 // storyNNN；制度題用 "system"
  levels: Level[];
  /** single：單選；count：「正確的敘述有幾個」；cloze：文章填空（每個空格算一題） */
  type: 'single' | 'count' | 'cloze';
  prompt: string;
  statements?: string[];         // count 題的各敘述
  choices?: string[];            // single / count
  answer?: number;               // single / count 正解索引
  blanks?: Blank[];              // cloze
  explanation: string;
  source: { page: SourcePage; section?: string };
  /** 執行時：打亂後每個位置對應的原始選項索引（用來對照中文） */
  order?: number[];
  blankOrders?: number[][];
}

/** 中文對照（交卷後才顯示）：p 題幹、c 選項、s 敘述、b 各空格選項、e 解說 */
export interface QuestionZh { p: string; c?: string[]; s?: string[]; b?: string[][]; e: string }

export const LEVELS: Record<Level, {
  name: string; items: number; pass: number; minutes: number; desc: string; stars: number;
}> = {
  3: { name: '3級', items: 70, pass: 60, minutes: 60, stars: 1, desc: '從 104 個故事的「ストーリー」首頁出題，每個故事最多 1 題，三選一。' },
  2: { name: '2級', items: 80, pass: 70, minutes: 60, stars: 2, desc: '從 104 個故事中挑 8 個遺產，各出 10 題；以故事首頁為主，也可能出相關延伸內容。' },
  1: { name: '1級', items: 100, pass: 80, minutes: 60, stars: 3, desc: '故事與構成文化財頁面為中心，加上遺產間的關聯與共通點、日本遺產制度。' },
};

/** 一題實際佔幾個計分項目 */
export const itemCount = (q: Question) => (q.type === 'cloze' ? q.blanks?.length ?? 0 : 1);

// ---- 亂數（可指定種子，方便重現同一份考卷）----
export function rng(seed = Date.now()) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const groupBy = <T,>(arr: T[], key: (t: T) => string) =>
  arr.reduce<Record<string, T[]>>((m, x) => ((m[key(x)] ||= []).push(x), m), {});

/** 依各級規則組一份模擬考卷。題庫不足時盡量湊，並回傳實際計分項目數。 */
export function buildExam(level: Level, bank: Question[], seed?: number) {
  const rand = rng(seed);
  const pool = bank.filter((q) => q.levels.includes(level));
  const target = LEVELS[level].items;
  let picked: Question[] = [];

  if (level === 3) {
    // 每個故事最多 1 題，且只出故事首頁的內容
    const byStory = groupBy(pool.filter((q) => q.source.page === 'story' && q.type === 'single'), (q) => q.story);
    for (const sid of shuffle(Object.keys(byStory), rand).slice(0, target)) {
      picked.push(shuffle(byStory[sid], rand)[0]);
    }
  } else if (level === 2) {
    // 挑 8 個遺產，各湊 10 個計分項目；優先挑題目夠多的遺產
    const byStory = groupBy(pool.filter((q) => q.story !== 'system'), (q) => q.story);
    const sum = (qs: Question[]) => qs.reduce((n, q) => n + itemCount(q), 0);
    const stories = shuffle(Object.keys(byStory), rand).sort((a, b) => Number(sum(byStory[b]) >= 10) - Number(sum(byStory[a]) >= 10));
    for (const sid of stories.slice(0, 8)) {
      let n = 0;
      for (const q of shuffle(byStory[sid], rand)) {
        if (n + itemCount(q) > 10) continue;
        picked.push(q); n += itemCount(q);
        if (n === 10) break;
      }
    }
  } else {
    let n = 0;
    for (const q of shuffle(pool, rand)) {
      if (n + itemCount(q) > target) continue;
      picked.push(q); n += itemCount(q);
      if (n === target) break;
    }
  }
  if (level !== 2) picked = shuffle(picked, rand);
  return { questions: picked.map((q) => shuffleChoices(q, rand)), items: picked.reduce((n, q) => n + itemCount(q), 0), target };
}

/** 打亂單選題與填空題的選項順序（count 題的選項是「1個／2個…」不打亂） */
export function shuffleChoices(q: Question, rand: () => number): Question {
  if (q.type === 'cloze' && q.blanks) {
    const orders = q.blanks.map((b) => shuffle(b.choices.map((_, i) => i), rand));
    return { ...q, blankOrders: orders, blanks: q.blanks.map((b, k) => ({ choices: orders[k].map((i) => b.choices[i]), answer: orders[k].indexOf(b.answer) })) };
  }
  if (q.type !== 'single' || !q.choices || q.answer == null) return q;
  const order = shuffle(q.choices.map((_, i) => i), rand);
  return { ...q, order, choices: order.map((i) => q.choices![i]), answer: order.indexOf(q.answer) };
}

/** 作答：single/count 為選項索引；cloze 為每個空格的選項索引陣列 */
export type Answer = number | number[] | undefined;

export function gradeQuestion(q: Question, a: Answer): { correct: number; total: number } {
  if (q.type === 'cloze') {
    const arr = Array.isArray(a) ? a : [];
    const blanks = q.blanks ?? [];
    return { correct: blanks.filter((b, i) => arr[i] === b.answer).length, total: blanks.length };
  }
  return { correct: a === q.answer ? 1 : 0, total: 1 };
}

export function grade(questions: Question[], answers: Record<string, Answer>) {
  let correct = 0, total = 0;
  const wrongIds: string[] = [];
  for (const q of questions) {
    const r = gradeQuestion(q, answers[q.id]);
    correct += r.correct; total += r.total;
    if (r.correct < r.total) wrongIds.push(q.id);
  }
  return { correct, total, score: total ? Math.round((correct / total) * 100) : 0, wrongIds };
}

export const CLOZE_MARKS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
export const LETTERS = ['a', 'b', 'c', 'd', 'e'];
