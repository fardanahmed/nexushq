import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // The address visitors end up on: nexushq.tech redirects to www.
  site: 'https://www.nexushq.tech',
  trailingSlash: 'ignore',
  integrations: [
    react(),
    sitemap({ filter: (page) => !/\/(app|login|forgot|start)\//.test(page) }),
  ],
  adapter: vercel(),
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  // Keep the space between inline words on separate lines; Astro 7 drops it by default.
  compressHTML: true,
  redirects: { '/features': '/', '/pricing': '/' },
});
