import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// 正式網址確定後改這裡（sitemap、canonical、OG 都會用到）
const SITE = process.env.SITE_URL || 'https://example.com';

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  integrations: [preact(), sitemap()],
  build: { inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
});
