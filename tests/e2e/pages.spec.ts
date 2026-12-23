import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

const pages = [
  '/',
  '/guides/jazzcash-easypaisa-online-classes/',
  '/booking-page-without-stripe/',
  '/calendly-alternative/',
  '/about/',
  '/contact/',
  '/privacy/',
  '/terms/',
];
const appPages = ['/app/', '/book/demo-tutor/'];

test('every public page has its own title, description and address', async ({
  request,
}) => {
  const seen = new Set<string>();
  for (const path of pages) {
    const html = await (await request.get(path)).text();
    const pick = (re: RegExp) =>
      html.match(re)?.[1].replace(/&#39;/g, "'") ?? '';
    const title = pick(/<title>(.*?)<\/title>/);
    const description = pick(/name="description" content="(.*?)"/);
    expect(title.length, `${path} title: ${title}`).toBeLessThanOrEqual(62);
    expect(description.length, `${path} description`).toBeGreaterThanOrEqual(
      110
    );
    expect(description.length, `${path} description`).toBeLessThanOrEqual(165);
    expect(pick(/rel="canonical" href="(.*?)"/)).toBe(
      `https://www.nexushq.tech${path}`
    );
    expect(pick(/property="og:image" content="(.*?)"/)).toBe(
      'https://www.nexushq.tech/og.png'
    );
    expect(html.match(/<h1/g)?.length, `${path} h1`).toBe(1);
    seen.add(title).add(description);
  }
  expect(seen.size).toBe(pages.length * 2);
  expect(await (await request.get('/app/')).text()).toContain(
    'content="noindex"'
  );
});

for (const path of [...pages, ...appPages]) {
  test(`${path} is accessible and fits every screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth
        ),
        `${path} at ${width}`
      ).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
}

test('links inside the site all open', async ({ page, request }) => {
  const found = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    for (const href of await page
      .locator('a[href^="/"]')
      .evaluateAll((all) =>
        all.map((a) => a.getAttribute('href')!.split('#')[0])
      ))
      found.add(href);
  }
  for (const href of found)
    expect((await request.get(href)).status(), href).toBe(200);
});

test('the demo goes from pencil to ink', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Book Tuesday at 4 pm' }).click();
  await expect(page.getByText('Sam wants Tuesday at 4 pm')).toBeVisible();
  await page.getByRole('button', { name: "Send Sam's payment" }).click();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await expect(page.getByText('Tuesday at 4 pm is in ink.')).toBeVisible();
});
