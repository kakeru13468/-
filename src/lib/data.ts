// 建置時讀取 data/ 下的 JSON，整理成頁面使用的資料。
import meta from '../../data/meta.json';
import { regionOfPref, PREF_ORDER, periodIndex, REGIONS, type RegionKey } from './regions';
import type { Question } from './quiz';

export interface CulturalProperty { name: string; kana: string; status: string; location: string; url: string }
export interface StorySection { heading: string; text: string }
export interface RawStory {
  id: string; num: number; title: string; subtitle: string;
  themes: string[]; periods: string[]; prefectures: string[];
  sourceUrl: string; fetchedAt: string; lead: string;
  sections: StorySection[]; captions: string[]; culturalProperties: CulturalProperty[];
}
/** 本站撰寫的繁體中文內容（data/zh/storyNNN.json） */
export interface ZhContent {
  title: string;            // 中文譯名
  summary: string;          // 中文導讀（依官方內容改寫）
  points?: string[];        // 3 級重點：故事首頁必記事項
  points2?: string[];       // 2 級延伸重點
  points1?: string[];       // 1 級：構成文化財、跨遺產關聯
  related?: string[];       // 有共通點的其他遺產 id
}
export interface Heritage extends RawStory {
  year: number;             // 認定年度（會計年度）
  regions: RegionKey[];
  zh?: ZhContent;
  questionCount: number;
  slug: string;             // 網址用，例：061
}

const rawMods = import.meta.glob<RawStory>('../../data/stories/*.json', { eager: true, import: 'default' });
const zhMods = import.meta.glob<ZhContent>('../../data/zh/*.json', { eager: true, import: 'default' });
const qMods = import.meta.glob<Question[]>('../../data/questions/*.json', { eager: true, import: 'default' });

const fileId = (p: string) => p.split('/').pop()!.replace('.json', '');

export function certYear(id: string, num: number): number {
  const o = (meta.overrides as Record<string, number>)[id];
  if (o) return o;
  for (const [a, b, y] of meta.ranges) if (num >= a && num <= b) return y;
  return 0;
}

const zhById = Object.fromEntries(Object.entries(zhMods).map(([p, v]) => [fileId(p), v]));
export const allQuestions: Question[] = Object.entries(qMods)
  .flatMap(([p, qs]) => qs.map((q) => ({ ...q, story: q.story || fileId(p) })));

export const heritages: Heritage[] = Object.values(rawMods)
  .map((s) => ({
    ...s,
    slug: String(s.num).padStart(3, '0'),
    year: certYear(s.id, s.num),
    regions: [...new Set(s.prefectures.map(regionOfPref).filter(Boolean))] as RegionKey[],
    zh: zhById[s.id],
    questionCount: allQuestions.filter((q) => q.story === s.id).length,
  }))
  .sort((a, b) => a.num - b.num);

export const heritageById = (id: string) => heritages.find((h) => h.id === id);

/** 總覽頁用的輕量索引（送到瀏覽器） */
export const heritageIndex = heritages.map((h) => ({
  id: h.id, slug: h.slug, num: h.num, title: h.title, subtitle: h.subtitle, zh: h.zh?.title ?? '',
  prefs: h.prefectures, regions: h.regions, periods: h.periods, themes: h.themes, year: h.year,
  cps: h.culturalProperties.length, q: h.questionCount,
  north: Math.min(...h.prefectures.map((p) => { const i = PREF_ORDER.indexOf(p); return i < 0 ? 99 : i; })),
  era: Math.min(...h.periods.map(periodIndex)),
}));
export type HeritageIndexItem = (typeof heritageIndex)[number];

export const regionLabel = (k: RegionKey) => REGIONS.find((r) => r.key === k)?.zh ?? k;
export const prefZh = (p: string) => p.replace(/県$/, '縣').replace('静岡', '靜岡').replace('広島', '廣島').replace('徳島', '德島').replace('鹿児島', '鹿兒島').replace('沖縄', '沖繩').replace('神奈川縣', '神奈川縣');
