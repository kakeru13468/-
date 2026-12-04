import { useState } from 'preact/hooks';
import { load, save, exportFile, importFile } from '../lib/storage';
import { LEVELS } from '../lib/quiz';

const fmtTime = (s: number) => `${Math.floor(s / 60)} 分 ${s % 60} 秒`;

export default function History() {
  const [store, setStore] = useState(load());
  const [msg, setMsg] = useState('');
  const wrongOpen = Object.values(store.wrong).filter((w) => !w.cleared).length;
  const wrongDone = Object.values(store.wrong).filter((w) => w.cleared).length;

  const onImport = async (e: Event) => {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try { await importFile(f); setStore(load()); setMsg('匯入完成，請重新整理頁面以更新錯題數。'); }
    catch (er) { setMsg((er as Error).message); }
  };
  const clearAll = () => {
    if (!confirm('確定要清除這個瀏覽器裡的所有學習紀錄與錯題嗎？此動作無法復原。')) return;
    save({ history: [], wrong: {} }); setStore(load()); setMsg('已清除。');
  };

  return (
    <div>
      <p>錯題：未克服 <strong>{wrongOpen}</strong> 題・已克服 {wrongDone} 題</p>
      {store.history.length === 0 ? <p class="muted">還沒有作答紀錄。</p> : (
        <div class="table-wrap">
          <table>
            <thead><tr><th>日期</th><th>類型</th><th>分數</th><th>答對</th><th>用時</th></tr></thead>
            <tbody>
              {store.history.slice(0, 30).map((h) => (
                <tr>
                  <td>{new Date(h.at).toLocaleString('zh-TW', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>{LEVELS[h.level].name}{h.mode === 'exam' ? '模擬考' : '練習'}</td>
                  <td><strong style={{ color: h.mode === 'exam' ? (h.score >= LEVELS[h.level].pass ? 'var(--ok)' : 'var(--ng)') : undefined }}>{h.score}</strong></td>
                  <td>{h.correct} / {h.total}</td>
                  <td>{fmtTime(h.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
        <button class="btn btn-sm" onClick={exportFile}>匯出紀錄</button>
        <label class="btn btn-sm">匯入紀錄<input type="file" accept="application/json" class="sr-only" onChange={onImport} /></label>
        <button class="btn btn-sm" onClick={clearAll}>清除全部</button>
      </div>
      {msg && <p class="small" role="status">{msg}</p>}
    </div>
  );
}
