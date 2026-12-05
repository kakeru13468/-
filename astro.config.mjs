import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// 正式網址確定後改這裡（sitemap、canonical、OG 都會用到）
const SITE = process.env.SITE_URL || 'https://example.com';
// 部署在子路徑時設定（GitHub Pages 專案網站為 /repo 名稱），本機開發不用設
const BASE = process.env.BASE_PATH || '/';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [preact(), sitemap()],
  build: { inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
});
