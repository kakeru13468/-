import { u } from '../lib/url';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { HeritageIndexItem } from '../lib/data';
import { REGIONS, PERIODS, THEMES_ZH, periodZh, type RegionKey } from '../lib/regions';

type SortKey = 'num' | 'north' | 'era' | 'yearNew' | 'yearOld' | 'cps';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'num', label: '依認定編號' },
  { key: 'north', label: '地區（由北往南）' },
  { key: 'era', label: '年代（由古到今）' },
  { key: 'yearNew', label: '認定年度（新→舊）' },
  { key: 'yearOld', label: '認定年度（舊→新）' },
  { key: 'cps', label: '構成文化財數量' },
];

interface Props { items: HeritageIndexItem[] }

export default function HeritageExplorer({ items }: Props) {
  const [region, setRegion] = useState<RegionKey | ''>('');
  const [period, setPeriod] = useState('');
  const [theme, setTheme] = useState('');
  const [year, setYear] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('num');

  // 從網址帶入條件（例：/heritage/?region=kinki&sort=era）
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setRegion((p.get('region') as RegionKey) || '');
    setPeriod(p.get('period') || '');
    setTheme(p.get('theme') || '');
    setYear(p.get('year') || '');
    setQ(p.get('q') || '');
    setSort((p.get('sort') as SortKey) || 'num');
  }, []);
  useEffect(() => {
    const p = new URLSearchParams();
    if (region) p.set('region', region);
    if (period) p.set('period', period);
    if (theme) p.set('theme', theme);
    if (year) p.set('year', year);
    if (q) p.set('q', q);
    if (sort !== 'num') p.set('sort', sort);
    const s = p.toString();
    history.replaceState(null, '', s ? `?${s}` : location.pathname);
  }, [region, period, theme, year, q, sort]);

  const years = useMemo(() => [...new Set(items.map((i) => i.year))].sort(), [items]);
  const periods = useMemo(() => PERIODS.filter((p) => items.some((i) => i.periods.includes(p.ja))), [items]);
  const themes = useMemo(() => Object.keys(THEMES_ZH).filter((t) => items.some((i) => i.themes.includes(t))), [items]);

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    const out = items.filter((i) =>
      (!region || i.regions.includes(region)) &&
      (!period || i.periods.includes(period)) &&
      (!theme || i.themes.includes(theme)) &&
      (!year || String(i.year) === year) &&
      (!kw || [i.title, i.subtitle, i.zh, ...i.prefs, i.slug].join(' ').toLowerCase().includes(kw)));
    const by: Record<SortKey, (a: HeritageIndexItem, b: HeritageIndexItem) => number> = {
      num: (a, b) => a.num - b.num,
      north: (a, b) => a.north - b.north || a.num - b.num,
      era: (a, b) => a.era - b.era || a.num - b.num,
      yearNew: (a, b) => b.year - a.year || a.num - b.num,
      yearOld: (a, b) => a.year - b.year || a.num - b.num,
      cps: (a, b) => b.cps - a.cps || a.num - b.num,
    };
    return out.sort(by[sort]);
  }, [items, region, period, theme, year, q, sort]);

  const reset = () => { setRegion(''); setPeriod(''); setTheme(''); setYear(''); setQ(''); };
  const filtered = region || period || theme || year || q;

  return (
    <div class="explorer">
      <form class="filters card" onSubmit={(e) => e.preventDefault()} role="search" aria-label="篩選遺產">
        <label class="f-q">
          <span>關鍵字</span>
          <input type="search" value={q} placeholder="名稱、都道府縣、編號…" onInput={(e) => setQ(e.currentTarget.value)} />
        </label>
        <label>
          <span>地區</span>
          <select value={region} onChange={(e) => setRegion(e.currentTarget.value as RegionKey)}>
            <option value="">全部</option>
            {REGIONS.map((r) => <option value={r.key}>{r.zh}</option>)}
          </select>
        </label>
        <label>
          <span>年代</span>
          <select value={period} onChange={(e) => setPeriod(e.currentTarget.value)}>
            <option value="">全部</option>
            {periods.map((p) => <option value={p.ja}>{p.zh}</option>)}
          </select>
        </label>
        <label>
          <span>主題</span>
          <select value={theme} onChange={(e) => setTheme(e.currentTarget.value)}>
            <option value="">全部</option>
            {themes.map((t) => <option value={t}>{THEMES_ZH[t]}</option>)}
          </select>
        </label>
        <label>
          <span>認定年度</span>
          <select value={year} onChange={(e) => setYear(e.currentTarget.value)}>
            <option value="">全部</option>
            {years.map((y) => <option value={y}>{y} 年度</option>)}
          </select>
        </label>
        <label>
          <span>排序</span>
          <select value={sort} onChange={(e) => setSort(e.currentTarget.value as SortKey)}>
            {SORTS.map((s) => <option value={s.key}>{s.label}</option>)}
          </select>
        </label>
      </form>

      <p class="count" aria-live="polite">
        共 <strong>{list.length}</strong> 個遺產
        {filtered && <button type="button" class="linkish" onClick={reset}>清除條件</button>}
      </p>

      {list.length === 0 ? (
        <p class="muted">沒有符合條件的遺產，請放寬條件。</p>
      ) : (
        <ul class="h-list">
          {list.map((i) => (
            <li key={i.id}>
              <a class="h-card" href={u(`/heritage/${i.slug}/`)}>
                <span class="h-num">#{i.slug}</span>
                <span class="h-title" lang="ja">{i.title}</span>
                {i.zh && <span class="h-zh">{i.zh}</span>}
                <span class="h-meta">
                  <span>{i.prefs.join('・')}</span>
                  <span>{i.year} 年度認定</span>
                </span>
                <span class="tags">
                  {i.periods.map((p) => <span class="tag">{periodZh(p)}</span>)}
                  {i.q > 0 && <span class="tag tag-accent">{i.q} 題</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
