import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

const pages = [
  '/',
  '/guides/jazzcash-easypaisa-online-classes/',
  '/guides/monthly-tuition-fees/',
  '/tuition-fee-receipt/',
  '/guides/whatsapp-messages-for-tutors/',
  '/guides/teaching-students-abroad/',
  '/booking-page-without-stripe/',
  '/calendly-alternative/',
  '/about/',
  '/contact/',
  '/privacy/',
  '/terms/',
  '/signup/',
  '/try/',
];
const appPages = [
  '/login/',
  '/forgot/',
  '/book/demo-tutor/',
  '/booking/demo-ZainAli-2/',
];
const tabs = ['today', 'calendar', 'students', 'settings'];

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
      `https://till-paid.vercel.app${path}`
    );
    expect(pick(/property="og:image" content="(.*?)"/)).toBe(
      'https://till-paid.vercel.app/og.png'
    );
    expect(html.match(/<h1/g)?.length, `${path} h1`).toBe(1);
    // The domain has no mailbox: whoever writes there gets no answer.
    expect(html, path).not.toContain('href="mailto:');
    seen.add(title).add(description);
  }
  expect(seen.size).toBe(pages.length * 2);
  for (const path of [
    '/app/',
    '/start/',
    '/login/',
    '/booking/demo-ZainAli-2/',
  ])
    expect(await (await request.get(path)).text(), path).toContain(
      'content="noindex"'
    );
});

async function fits(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth
      ),
      `${name} at ${width}`
    ).toBeLessThanOrEqual(0);
  }
}

for (const path of [...pages, ...appPages]) {
  test(`${path} is accessible and fits every screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await fits(page, path);
    expect(errors).toEqual([]);
  });
}

test('every screen of the app is accessible and fits every screen', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/login/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill('demo@example.com');
  await page.getByLabel('Password', { exact: true }).fill('demo-only-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Payments to check')).toBeVisible();
  for (const tab of tabs) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/app/#${tab}`);
    await expect(page.locator(`a[href="#${tab}"]`).first()).toHaveAttribute(
      'aria-current',
      'page'
    );
    await fits(page, tab);
  }
});

test('there is room to type the page address on every phone', async ({
  page,
}) => {
  await page.goto('/login/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill('demo@example.com');
  await page.getByLabel('Password', { exact: true }).fill('demo-only-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('Payments to check')).toBeVisible();
  await page.goto('/app/#settings');
  for (const width of [320, 390, 480, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const { width: room } = (await page
      .getByLabel('Page address')
      .boundingBox())!;
    expect(room, `at ${width}`).toBeGreaterThan(200);
  }
});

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

test('the timetable takes a booking from held to paid', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Book Tuesday at 7 pm' }).click();
  await expect(page.getByText('Sam wants Tuesday at 7 pm.')).toBeVisible();
  await page.getByRole('button', { name: 'Pay as Sam' }).click();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await expect(
    page.getByText('Tuesday at 7 pm is booked and paid.')
  ).toBeVisible();
});

test('a phone gets sign up, log in and the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign up' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Log in' }).first()
  ).toBeVisible();
  await page.locator('.menu summary').click();
  await page.locator('.menu').getByRole('link', { name: 'Compare' }).click();
  await page.waitForURL('**/calendly-alternative/');
});
