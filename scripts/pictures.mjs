// Makes every picture that shows the name: icons, share picture, app pictures. Run it after a change of the look:
// start the API with its demo tutor (pnpm dev:memory) and the site (pnpm dev), then `node scripts/pictures.mjs`.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import config from '../astro.config.mjs';

const SITE = 'http://localhost:4321';
const svg = readFileSync('public/favicon.svg', 'utf8');
const mark = svg.replace(/<rect width="40".*?\/>/, '');
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
});

// Icons. A phone cuts its own shape out of the full square, so there the mark is smaller.
const icon = async (path, size, html, omitBackground = false) => {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(
    `<style>body{margin:0;display:grid;place-items:center;height:100vh}svg{display:block;width:100%}</style>${html}`
  );
  await page.screenshot({ path, omitBackground });
  await page.close();
};
const full = `<style>body{background:#1f5eff}svg{width:80%}</style>${mark}`;
await icon('public/icon-192.png', 192, svg, true);
await icon('public/icon-512.png', 512, svg, true);
await icon('public/icon-maskable-512.png', 512, full);
await icon('public/apple-touch-icon.png', 180, full);
// Android shows only the outline of this one, in its own colour.
await icon(
  'public/badge-96.png',
  96,
  mark
    .replace(/viewBox=".*?"/, 'viewBox="5 6.250 30 30"')
    .replace(/#ffc233/g, '#fff'),
  true
);

const open = async (path, options) => {
  const context = await browser.newContext({
    timezoneId: 'Asia/Karachi',
    reducedMotion: 'reduce',
    ...options,
  });
  const page = await context.newPage();
  await page.goto(SITE + path);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  return page;
};

// The picture shown when somebody shares a link: the first screen, without its buttons.
const share = await open('/', { viewport: { width: 1200, height: 630 } });
await share.evaluate((logo) => {
  const hero = document.querySelector('.hero');
  document.body.replaceChildren(hero);
  hero
    .querySelectorAll('.starts, .free, .scene > :not(.stage)')
    .forEach((e) => e.remove());
  hero
    .querySelector('h1')
    .insertAdjacentHTML('beforebegin', `<p class="name">${logo}Till Paid</p>`);
  const style = document.createElement('style');
  style.textContent = `
    .hero { --sun-at: 76% 45%; --sun-size: 245px; --mint-at: 47% 88%; --mint-size: 95px; --sky-at: 97% 84%; --sky-size: 120px }
    .hero, .hero .wrap { height: 630px; padding: 0; margin: 0; max-width: none; width: 1200px }
    .hero .wrap { grid-template-columns: 540px 1fr; gap: 0; padding-left: 56px }
    .hero h1 { font-size: 72px; margin: 26px 0 0 }
    .hero .lede { font-size: 25px; line-height: 1.5; margin: 24px 0 0 }
    .name { display: flex; align-items: center; gap: 14px; margin: 0; color: #0f1b3d; font: 700 34px 'Gabarito Variable' }
    .name svg { width: 52px }
    .scene { --cell: 86px }`;
  document.head.append(style);
}, svg);
await share.waitForTimeout(500);
await share.screenshot({ path: 'public/og.png' });

// The app, with the students of the demo tutor.
const shots = {
  'src/assets/app-wide.png': {
    viewport: { width: 1240, height: 800 },
    deviceScaleFactor: 2,
  },
  '.github/home.png': {
    viewport: { width: 1200, height: 760 },
    deviceScaleFactor: 1.5,
  },
  'src/assets/app-phone.png': {
    viewport: { width: 390, height: 780 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};
for (const [path, options] of Object.entries(shots)) {
  const page = await open('/login/', options);
  await page.getByLabel('Email').fill('demo@example.com');
  await page.getByLabel('Password', { exact: true }).fill('demo-only-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByText('Payments to check').waitFor();
  // The address people see, not the one of this computer.
  await page.evaluate((host) => {
    for (const a of document.querySelectorAll('a'))
      if (a.textContent.startsWith('localhost'))
        a.textContent = a.textContent.replace(/^[^/]*/, host);
  }, new URL(config.site).host);
  // Last, because it changes the demo tutor's lessons: the phone right after a payment was confirmed.
  if (options.isMobile) {
    await page
      .getByRole('button', { name: 'Payment received' })
      .first()
      .click();
    await page.locator('.toast', { hasText: 'received' }).waitFor();
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path });
}
await browser.close();
