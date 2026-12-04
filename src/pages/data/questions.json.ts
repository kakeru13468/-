import type { APIRoute } from 'astro';
import { allQuestions, heritages } from '../../lib/data';

// 建置時輸出靜態題庫 JSON，測驗元件在瀏覽器載入
export const GET: APIRoute = () => {
  const used = new Set(allQuestions.map((q) => q.story));
  const stories = Object.fromEntries(
    heritages.filter((h) => used.has(h.id)).map((h) => [h.id, { slug: h.slug, title: h.title, zh: h.zh?.title ?? '', regions: h.regions }]),
  );
  return new Response(JSON.stringify({ questions: allQuestions, stories }), { headers: { 'Content-Type': 'application/json' } });
};
