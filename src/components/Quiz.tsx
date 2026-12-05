import { u } from '../lib/url';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  LEVELS, buildExam, grade, gradeQuestion, shuffle, shuffleChoices, rng, itemCount,
  CLOZE_MARKS, LETTERS, type Answer, type Level, type Question, type QuestionZh,
} from '../lib/quiz';
import { recordResult, load } from '../lib/storage';

export interface StoryRef { slug: string; title: string; zh: string; regions: string[] }
interface Bank { questions: Question[]; stories: Record<string, StoryRef> }

type Mode = 'exam' | 'practice' | 'review';
interface Props { mode: Mode; level?: Level }

const STATEMENT_MARKS = ['ア', 'イ', 'ウ', 'エ', 'オ'];
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

async function fetchBank(): Promise<Bank> {
  const r = await fetch(u('/data/questions.json'));
  if (!r.ok) throw new Error('題庫載入失敗');
  return r.json();
}

export default function Quiz({ mode, level: initialLevel }: Props) {
  const [bank, setBank] = useState<Bank | null>(null);
  const [err, setErr] = useState('');
  const [level, setLevel] = useState<Level>(initialLevel ?? 3);
  const [story, setStory] = useState('');
  const [region, setRegion] = useState('');
  const [phase, setPhase] = useState<'setup' | 'run' | 'done'>('setup');
  const [qs, setQs] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [startAt, setStartAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState<ReturnType<typeof grade> | null>(null);
  // 中文對照：作答時不顯示，交卷後才載入
  const [zh, setZh] = useState<Record<string, QuestionZh> | null>(null);
  const [showZh, setShowZh] = useState(true);
  useEffect(() => {
    if (phase !== 'done' || zh) return;
    fetch(u('/data/questions-zh.json')).then((r) => (r.ok ? r.json() : null)).then((d) => d && setZh(d)).catch(() => {});
  }, [phase, zh]);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchBank().then(setBank).catch((e) => setErr(e.message));
    const p = new URLSearchParams(location.search);
    const l = Number(p.get('level'));
    if (l === 1 || l === 2 || l === 3) setLevel(l);
    if (p.get('story')) setStory(p.get('story')!);
    if (p.get('region')) setRegion(p.get('region')!);
  }, []);

  // 計時
  const limit = LEVELS[level].minutes * 60;
  const elapsed = Math.floor((now - startAt) / 1000);
  const remain = Math.max(0, limit - elapsed);
  useEffect(() => {
    if (phase !== 'run' || mode !== 'exam') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase, mode]);
  useEffect(() => { if (phase === 'run' && mode === 'exam' && remain === 0) submit(); }, [remain, phase]);

  // 離開頁面前提醒（考試中）
  useEffect(() => {
    if (phase !== 'run' || mode !== 'exam') return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    addEventListener('beforeunload', h);
    return () => removeEventListener('beforeunload', h);
  }, [phase, mode]);

  const practicePool = useMemo(() => {
    if (!bank) return [];
    let pool = bank.questions;
    if (mode === 'review') {
      const wrong = load().wrong;
      pool = pool.filter((q) => wrong[q.id] && !wrong[q.id].cleared);
    } else {
      pool = pool.filter((q) => q.levels.includes(level));
      if (story) pool = pool.filter((q) => q.story === story);
      if (region) pool = pool.filter((q) => bank.stories[q.story]?.regions.includes(region));
    }
    return pool;
  }, [bank, mode, level, story, region]);

  const examPreview = useMemo(() => (bank && mode === 'exam' ? buildExam(level, bank.questions, 1) : null), [bank, level, mode]);

  function start() {
    if (!bank) return;
    const seed = Date.now();
    let list: Question[];
    if (mode === 'exam') list = buildExam(level, bank.questions, seed).questions;
    else { const r = rng(seed); list = shuffle(practicePool, r).map((q) => shuffleChoices(q, r)); }
    setQs(list); setIdx(0); setAnswers({}); setRevealed({}); setFlags({}); setResult(null);
    setStartAt(Date.now()); setNow(Date.now()); setPhase('run');
    topRef.current?.scrollIntoView({ block: 'start' });
  }

  function submit() {
    const r = grade(qs, answers);
    const wrongSet = new Set(r.wrongIds);
    recordResult(
      { at: new Date().toISOString(), level, mode: mode === 'exam' ? 'exam' : 'practice', score: r.score, correct: r.correct, total: r.total, seconds: Math.floor((Date.now() - startAt) / 1000) },
      r.wrongIds, qs.filter((q) => !wrongSet.has(q.id)).map((q) => q.id),
    );
    setResult(r); setPhase('done');
    topRef.current?.scrollIntoView({ block: 'start' });
  }

  const q = qs[idx];
  const answered = (x: Question) => {
    const a = answers[x.id];
    return x.type === 'cloze' ? Array.isArray(a) && a.filter((v) => v != null).length === (x.blanks?.length ?? 0) : a != null;
  };
  const choose = (x: Question, v: number, blank?: number) => {
    if (mode !== 'exam' && revealed[x.id]) return;
    setAnswers((s) => {
      if (x.type === 'cloze') {
        const arr = Array.isArray(s[x.id]) ? [...(s[x.id] as number[])] : [];
        arr[blank!] = v;
        return { ...s, [x.id]: arr };
      }
      return { ...s, [x.id]: v };
    });
    if (mode !== 'exam' && x.type !== 'cloze') setRevealed((s) => ({ ...s, [x.id]: true }));
  };

  // 鍵盤：1〜4 選答、←→ 換題
  useEffect(() => {
    if (phase !== 'run' || !q) return;
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey) return;
      const n = Number(e.key);
      if (q.type !== 'cloze' && n >= 1 && n <= (q.choices?.length ?? 0)) choose(q, n - 1);
      else if (e.key === 'ArrowRight' && idx < qs.length - 1) setIdx(idx + 1);
      else if (e.key === 'ArrowLeft' && idx > 0) setIdx(idx - 1);
    };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, [phase, q, idx, qs, revealed]);

  if (err) return <p class="notice">{err}，請重新整理頁面。</p>;
  if (!bank) return <div class="quiz-loading" aria-busy="true">題庫載入中…</div>;

  // ---------- 設定畫面 ----------
  if (phase === 'setup') {
    const L = LEVELS[level];
    const storyOptions = Object.entries(bank.stories).filter(([id]) => bank.questions.some((x) => x.story === id && x.levels.includes(level)));
    return (
      <div class="quiz" ref={topRef}>
        {mode === 'practice' && (
          <div class="level-tabs" role="tablist" aria-label="選擇級別">
            {([3, 2, 1] as Level[]).map((l) => (
              <button type="button" role="tab" aria-selected={level === l} class={level === l ? 'on' : ''} onClick={() => { setLevel(l); setStory(''); }}>{LEVELS[l].name}</button>
            ))}
          </div>
        )}
        {mode === 'exam' && examPreview && (
          <div class="card setup">
            <h2>考試規則</h2>
            <ul>
              <li>正式考試：{L.items} 題、{L.minutes} 分鐘、{L.pass} 分以上合格。</li>
              <li>{L.desc}</li>
              <li>時間到會自動交卷；作答中可以標記題目、跳題。</li>
            </ul>
            {examPreview.items < examPreview.target && (
              <p class="notice">目前題庫只能組出 {examPreview.items} 題（正式為 {examPreview.target} 題），題庫持續增加中。計分仍以 100 分換算。</p>
            )}
            <button class="btn btn-primary" onClick={start} disabled={examPreview.items === 0}>開始作答</button>
          </div>
        )}
        {mode === 'practice' && (
          <div class="card setup">
            <h2>分項練習</h2>
            <p class="muted small">不計時，每答一題立即看解答。</p>
            <div class="setup-filters">
              <label><span>遺產</span>
                <select value={story} onChange={(e) => setStory(e.currentTarget.value)}>
                  <option value="">全部</option>
                  {storyOptions.map(([id, s]) => <option value={id}>#{s.slug} {s.title}</option>)}
                </select>
              </label>
              <label><span>地區</span>
                <select value={region} onChange={(e) => setRegion(e.currentTarget.value)}>
                  <option value="">全部</option>
                  {[['hokkaido', '北海道'], ['tohoku', '東北'], ['kanto', '關東'], ['chubu', '中部'], ['kinki', '近畿'], ['chugoku', '中國地方'], ['shikoku', '四國'], ['kyushu', '九州・沖繩']].map(([k, v]) => <option value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            <p>符合條件：<strong>{practicePool.length}</strong> 題</p>
            <button class="btn btn-primary" onClick={start} disabled={!practicePool.length}>開始練習</button>
          </div>
        )}
        {mode === 'review' && (
          <div class="card setup">
            <h2>錯題重練</h2>
            <p>尚未克服的錯題：<strong>{practicePool.length}</strong> 題。答對後會自動標記為已克服。</p>
            <button class="btn btn-primary" onClick={start} disabled={!practicePool.length}>開始重練</button>
          </div>
        )}
      </div>
    );
  }

  // ---------- 結果畫面 ----------
  if (phase === 'done' && result) {
    const pass = result.score >= LEVELS[level].pass;
    return (
      <div class="quiz" ref={topRef}>
        <div class={`card result ${mode === 'exam' ? (pass ? 'pass' : 'fail') : ''}`}>
          <p class="score"><strong>{result.score}</strong> 分</p>
          <p>答對 {result.correct} / {result.total}・用時 {fmt(Math.floor((Date.now() - startAt) / 1000))}</p>
          {mode === 'exam' && <p class="verdict">{pass ? `合格！（${LEVELS[level].pass} 分以上）` : `未達合格線 ${LEVELS[level].pass} 分`}</p>}
          <div class="row">
            <button class="btn btn-primary" onClick={start}>再來一次</button>
            <button class="btn" onClick={() => setPhase('setup')}>回設定</button>
            {result.wrongIds.length > 0 && <a class="btn" href={u('/review/')}>到錯題本</a>}
          </div>
        </div>
        <div class="review-head">
          <h2>詳解</h2>
          <label class="zh-toggle"><input type="checkbox" checked={showZh} onChange={(e) => setShowZh((e.target as HTMLInputElement).checked)} /> 顯示中文對照{showZh && !zh && '（載入中…）'}</label>
        </div>
        <ol class="review-list">
          {qs.map((x) => {
            const g = gradeQuestion(x, answers[x.id]);
            return (
              <li class={g.correct === g.total ? 'ok' : 'ng'}>
                <QuestionView q={x} answer={answers[x.id]} reveal story={bank.stories[x.story]} zh={showZh ? zh?.[x.id] : undefined} />
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // ---------- 作答畫面 ----------
  const doneCount = qs.filter(answered).length;
  const isRevealed = mode !== 'exam' && (revealed[q.id] || (q.type === 'cloze' && revealed[q.id]));
  return (
    <div class="quiz" ref={topRef}>
      <div class="quiz-bar">
        <span>第 <strong>{idx + 1}</strong> / {qs.length} 題{q.type === 'cloze' && `（${itemCount(q)} 小題）`}</span>
        <span class="progress" aria-hidden="true"><span style={{ width: `${(doneCount / qs.length) * 100}%` }} /></span>
        {mode === 'exam'
          ? <span class={`timer ${remain < 300 ? 'warn' : ''}`} role="timer" aria-label="剩餘時間">⏱ {fmt(remain)}</span>
          : <span class="muted small">已答 {doneCount}</span>}
      </div>

      <div class="card q-card">
        <QuestionView q={q} answer={answers[q.id]} reveal={!!isRevealed} onChoose={(v, b) => choose(q, v, b)} story={bank.stories[q.story]} hideStory={mode === 'exam'} />
        {mode !== 'exam' && q.type === 'cloze' && !revealed[q.id] && (
          <button class="btn btn-sm" disabled={!answered(q)} onClick={() => setRevealed((s) => ({ ...s, [q.id]: true }))}>看解答</button>
        )}
      </div>

      <div class="q-nav">
        <button class="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← 上一題</button>
        {mode === 'exam' && (
          <button class={`btn btn-sm flag ${flags[q.id] ? 'on' : ''}`} aria-pressed={!!flags[q.id]} onClick={() => setFlags((s) => ({ ...s, [q.id]: !s[q.id] }))}>
            {flags[q.id] ? '★ 已標記' : '☆ 標記'}
          </button>
        )}
        {idx < qs.length - 1
          ? <button class="btn btn-primary" onClick={() => setIdx(idx + 1)}>下一題 →</button>
          : <button class="btn btn-primary" onClick={() => {
              const left = qs.length - doneCount;
              if (mode !== 'exam' || !left || confirm(`還有 ${left} 題沒作答，確定要交卷嗎？`)) submit();
            }}>{mode === 'exam' ? '交卷' : '完成'}</button>}
      </div>

      {mode === 'exam' && (
        <details class="navigator" open>
          <summary>題目一覽（已答 {doneCount} / {qs.length}）</summary>
          <div class="nav-grid">
            {qs.map((x, i) => (
              <button type="button" class={`${answered(x) ? 'done' : ''} ${flags[x.id] ? 'flagged' : ''} ${i === idx ? 'cur' : ''}`} onClick={() => setIdx(i)} aria-label={`第 ${i + 1} 題${answered(x) ? '（已答）' : ''}${flags[x.id] ? '（已標記）' : ''}`}>{i + 1}</button>
            ))}
          </div>
          <button class="btn btn-sm" onClick={() => { const left = qs.length - doneCount; if (!left || confirm(`還有 ${left} 題沒作答，確定要交卷嗎？`)) submit(); }}>提前交卷</button>
        </details>
      )}
    </div>
  );
}

interface QVProps { q: Question; answer: Answer; reveal: boolean; onChoose?: (v: number, blank?: number) => void; story?: StoryRef; hideStory?: boolean; zh?: QuestionZh }

const markBlanks = (text: string) => text.split(/(【[①-⑧]】)/).map((part) => /【[①-⑧]】/.test(part) ? <mark>{part.slice(1, 2)}</mark> : part);
// ja 與中文相同（多為專有名詞）時不重複顯示
const Zh = ({ text, block, ja }: { text?: string; block?: boolean; ja?: string }) =>
  text && text !== ja ? (block ? <p class="zh" lang="zh-Hant-TW">{markBlanks(text)}</p> : <span class="zh" lang="zh-Hant-TW">{text}</span>) : null;

function QuestionView({ q, answer, reveal, onChoose, story, hideStory, zh }: QVProps) {
  const choiceState = (i: number, correct: number | undefined, picked: number | undefined) => {
    if (!reveal) return picked === i ? 'picked' : '';
    if (i === correct) return 'correct';
    if (i === picked) return 'wrong';
    return '';
  };
  return (
    <div class="qv">
      {story && !hideStory && <p class="q-story"><a href={u(`/heritage/${story.slug}/`)} target="_blank" rel="noopener">#{story.slug} <span lang="ja">{story.title}</span></a></p>}
      {q.type === 'cloze' ? (
        <>
          <p class="q-prompt" lang="ja">{markBlanks(q.prompt)}</p>
          <Zh text={zh?.p} block />
          {q.blanks!.map((b, bi) => {
            const picked = Array.isArray(answer) ? answer[bi] : undefined;
            return (
              <fieldset class="blank">
                <legend>{CLOZE_MARKS[bi]}</legend>
                <div class="choices" lang="ja">
                  {b.choices.map((c, i) => (
                    <button type="button" class={`choice ${choiceState(i, b.answer, picked)}`} aria-pressed={picked === i} disabled={!onChoose || reveal} onClick={() => onChoose?.(i, bi)}>
                      <span class="key">{LETTERS[i]}</span><span>{c}<Zh text={zh?.b?.[bi]?.[q.blankOrders?.[bi]?.[i] ?? i]} ja={c} /></span>
                    </button>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </>
      ) : (
        <>
          <p class="q-prompt" lang="ja">{q.prompt}</p>
          <Zh text={zh?.p} block />
          {q.type === 'count' && <ol class="statements" lang="ja">{q.statements!.map((s, i) => <li><span class="key">{STATEMENT_MARKS[i]}</span><span>{s}<Zh text={zh?.s?.[i]} /></span></li>)}</ol>}
          <div class="choices" lang="ja">
            {q.choices!.map((c, i) => (
              <button type="button" class={`choice ${choiceState(i, q.answer, answer as number | undefined)}`} aria-pressed={answer === i} disabled={!onChoose || reveal} onClick={() => onChoose?.(i)}>
                <span class="key">{i + 1}</span><span>{c}<Zh text={zh?.c?.[q.order?.[i] ?? i]} ja={c} /></span>
              </button>
            ))}
          </div>
        </>
      )}
      {reveal && (
        <div class="explain">
          <p><strong>{gradeQuestion(q, answer).correct === gradeQuestion(q, answer).total ? '✓ 答對了' : '✗ 答錯了'}</strong></p>
          <p lang="ja">{q.explanation}</p>
          <Zh text={zh?.e} block />
          {story && (
            <p class="small muted">出處：<a href={u(`/heritage/${story.slug}/`)}><span lang="ja">{story.title}</span></a>
              {q.source.page === 'culturalproperties' ? '・構成文化財' : q.source.page === 'story' ? '・ストーリー' : ''}
              {q.source.section && <>「<span lang="ja">{q.source.section}</span>」</>}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
