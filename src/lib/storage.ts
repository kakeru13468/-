// 學習紀錄存在瀏覽器 localStorage，可匯出／匯入 JSON 檔。
import type { Level } from './quiz';

const KEY = 'jhk:v1';

export interface ExamRecord { at: string; level: Level; mode: 'exam' | 'practice'; score: number; correct: number; total: number; seconds: number }
export interface WrongEntry { count: number; last: string; cleared?: boolean }
export interface Store { history: ExamRecord[]; wrong: Record<string, WrongEntry> }

const empty = (): Store => ({ history: [], wrong: {} });

export function load(): Store {
  if (typeof localStorage === 'undefined') return empty();
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return empty(); }
}
export function save(s: Store) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 容量不足或隱私模式時略過 */ }
}

export function recordResult(rec: ExamRecord, wrongIds: string[], rightIds: string[]) {
  const s = load();
  s.history = [rec, ...s.history].slice(0, 200);
  for (const id of wrongIds) {
    const w = s.wrong[id] ?? { count: 0, last: '' };
    s.wrong[id] = { count: w.count + 1, last: rec.at };
  }
  // 錯題本裡的題目答對了就標記為已克服
  for (const id of rightIds) if (s.wrong[id]) s.wrong[id] = { ...s.wrong[id], cleared: true };
  save(s);
}

export function exportFile() {
  const blob = new Blob([JSON.stringify(load(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `日本遺產練習紀錄-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function importFile(file: File) {
  const data = JSON.parse(await file.text()) as Partial<Store>;
  if (!Array.isArray(data.history) || typeof data.wrong !== 'object') throw new Error('檔案格式不正確');
  const cur = load();
  const seen = new Set(cur.history.map((h) => h.at));
  save({
    history: [...cur.history, ...data.history.filter((h) => !seen.has(h.at))].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200),
    wrong: { ...data.wrong, ...cur.wrong },
  });
}
