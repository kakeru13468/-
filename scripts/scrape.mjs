// 從日本遺産ポータルサイト抓取 104 個故事的基本資料、ストーリー本文、構成文化財。
// 原始 HTML 快取在 data/raw/（不進版控），解析結果寫到 data/stories/storyNNN.json。
// 限速：每次請求間隔 1.5 秒；已快取的頁面不會重抓（加 --refresh 可強制重抓）。
import { parse } from 'node-html-parser';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://japan-heritage.bunka.go.jp';
const RAW = 'data/raw';
const OUT = 'data/stories';
const DELAY = 1500;
const REFRESH = process.argv.includes('--refresh');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, cacheName) {
  const file = path.join(RAW, cacheName);
  if (!REFRESH) {
    try { return await fs.readFile(file, 'utf8'); } catch {}
  }
  let html;
  for (let attempt = 1; ; attempt++) {
    await sleep(DELAY * attempt);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; heritage-study-site data collection; low-rate)' } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      html = await res.text();
      break;
    } catch (e) {
      if (attempt >= 4) throw e;
      console.warn(`重試 ${attempt}：${url}（${e.message}）`);
    }
  }
  await fs.writeFile(file, html);
  return html;
}

const clean = (s) => s
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;/g, "'")
  .split('\n').map((l) => l.trim()).join('\n')
  .replace(/\n{3,}/g, '\n\n').trim();

const texts = (root, sel) => root.querySelectorAll(sel).map((e) => clean(e.innerHTML)).filter(Boolean);

function parseList(html) {
  const root = parse(html);
  const items = [];
  for (const a of root.querySelectorAll('a.over')) {
    const href = a.getAttribute('href') || '';
    const m = href.match(/stories\/story(\d+)\/$/);
    if (!m) continue;
    const id = `story${m[1]}`;
    if (items.some((i) => i.id === id)) continue;
    items.push({
      id,
      num: Number(m[1]),
      title: clean(a.querySelector('.st')?.innerHTML || ''),
      subtitle: clean(a.querySelector('.wrp_txt_logo .txt')?.innerHTML || ''),
      themes: texts(a, 'ul.theme .hidden'),
      periods: texts(a, 'ul.period li'),
      prefectures: texts(a, 'ul.prefecture li'),
    });
  }
  return items;
}

function parseStory(html) {
  const root = parse(html);
  const lead = clean(root.querySelector('.con_intro .box_int .txt')?.innerHTML || '');
  const sections = [];
  const sto = root.querySelector('.con_story .box_sto');
  let cur = null;
  if (sto) {
    // 依序走訪：h4 開新段落，.txt 內文併入目前段落
    const walk = (node) => {
      for (const c of node.childNodes) {
        if (c.nodeType !== 1) continue;
        const tag = c.tagName?.toLowerCase();
        const cls = c.getAttribute?.('class') || '';
        if (tag === 'h4') { cur = { heading: clean(c.innerHTML), text: '' }; sections.push(cur); }
        else if (cls.split(' ').includes('txt')) {
          const t = clean(c.innerHTML);
          if (t) { if (!cur) { cur = { heading: '', text: '' }; sections.push(cur); } cur.text += (cur.text ? '\n\n' : '') + t; }
        } else if (cls.includes('tbl')) { /* 相關連結表，略過 */ }
        else walk(c);
      }
    };
    walk(sto);
  }
  const captions = root.querySelectorAll('#js-introSlider .slide > span').map((e) => clean(e.innerHTML));
  return { lead, sections, captions };
}

function parseCulturalProperties(html) {
  // 部分頁面 HTML 不完整，改用每個文化財連結逐一解析
  const i = html.indexOf('class="con_cultural"');
  const part = i >= 0 ? html.slice(i, html.indexOf('</main>', i)) : html;
  const re = /<a href="(\/ja\/culturalproperties\/result\/\d+\/)" class="over">([\s\S]*?)<\/a>/g;
  const out = [];
  for (const m of part.matchAll(re)) {
    const a = parse(m[2]);
    out.push({
      name: clean(a.querySelector('.st em')?.innerHTML || ''),
      kana: clean(a.querySelector('.st span')?.innerHTML || ''),
      status: clean(a.querySelector('.status')?.innerHTML || ''),
      location: clean(a.querySelector('.spot')?.innerHTML || ''),
      url: BASE + m[1],
    });
  }
  return out;
}

await fs.mkdir(RAW, { recursive: true });
await fs.mkdir(OUT, { recursive: true });
const list = parseList(await get(`${BASE}/ja/stories/`, 'list.html'));
console.log(`故事數：${list.length}`);
const fetchedAt = new Date().toISOString().slice(0, 10);
for (const s of list) {
  if (ONLY && !ONLY.includes(s.id)) continue;
  const url = `${BASE}/ja/stories/${s.id}/`;
  const story = parseStory(await get(url, `${s.id}.html`));
  const cps = parseCulturalProperties(await get(`${url}culturalproperties/`, `${s.id}_cp.html`));
  const data = { ...s, sourceUrl: url, fetchedAt, ...story, culturalProperties: cps };
  await fs.writeFile(path.join(OUT, `${s.id}.json`), JSON.stringify(data, null, 2) + '\n');
  console.log(`${s.id} ${s.title}：${story.sections.length} 段、構成文化財 ${cps.length}`);
}
