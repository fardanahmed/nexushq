import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';

// On Vercel the address is set for the project, on your own computer it comes from .env.
if (existsSync('.env')) process.loadEnvFile();
const api = process.env.PUBLIC_BACKEND_API_URL;

export default defineConfig({
  // The one place where the address stands. Pages, sitemap, robots.txt, receipts and the daily check read it from here.
  site: 'https://till-paid.vercel.app',
  trailingSlash: 'ignore',
  integrations: [
    react(),
    sitemap({ filter: (page) => !/\/(app|login|forgot|start)\//.test(page) }),
  ],
  adapter: vercel(),
  // The tutor's sign-in is kept in the browser, so only our own scripts may run and talk to our own API.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src 'self' ${api ? new URL(api).origin : ''}`,
        "img-src 'self' data: blob:",
        "form-action 'self'",
        // On the booking pages this replaces the header from vercel.json, so what stands there is said again.
        "base-uri 'self'",
        "object-src 'none'",
      ],
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  // Keep the space between inline words on separate lines; Astro 7 drops it by default.
  compressHTML: true,
  redirects: { '/features': '/', '/pricing': '/' },
});
