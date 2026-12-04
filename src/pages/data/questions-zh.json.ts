import type { APIRoute } from 'astro';
import zh from '../../../data/questions-zh.json';

// 題目的中文對照，只在交卷後的詳解畫面才載入
export const GET: APIRoute = () => new Response(JSON.stringify(zh), { headers: { 'Content-Type': 'application/json' } });
