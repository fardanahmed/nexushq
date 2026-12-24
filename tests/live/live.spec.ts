import { test, expect } from '@playwright/test';

const API = 'https://nexushq-backend.vercel.app/api';

test('the API and its database answer', async ({ request }) => {
  expect((await request.get(`${API}/ready`)).status()).toBe(204);
  expect((await request.get(`${API}/coaches/nobody-here`)).status()).toBe(404);
  expect((await request.get(`${API}/coach/bookings`)).status()).toBe(401);
});

test('a visitor can try a booking and reach sign-up', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Book Tuesday at 7 pm' }).click();
  await page.getByRole('button', { name: 'Pay as Sam' }).click();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await expect(
    page.getByText('Tuesday at 7 pm is booked and paid.')
  ).toBeVisible();
  await page.getByRole('link', { name: 'Sign up', exact: true }).click();
  await expect(page.getByLabel('Your name')).toBeEditable();
  expect(errors).toEqual([]);
});

test('unknown addresses say so', async ({ page }) => {
  expect((await page.goto('/book/nobody-here/'))!.status()).toBe(404);
  await page.goto('/booking/not-a-token/');
  await expect(page.getByText('Booking not found')).toBeVisible();
});

test('files are cached, pages cannot be framed, visits are counted', async ({
  request,
}) => {
  const home = await request.get('/');
  expect(home.headers()['x-frame-options']).toBe('DENY');
  const font = (await home.text()).match(/\/_astro\/[^"]+\.woff2/)![0];
  expect((await request.get(font)).headers()['cache-control']).toContain(
    'immutable'
  );
  const counter = await request.get('/_vercel/insights/script.js');
  expect(counter.status()).toBe(200);
  expect(counter.headers()['content-type']).toContain('javascript');
});

test('our own scripts run, a planted one does not', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) blocked.push(m.text());
  });
  for (const path of ['/', '/tuition-fee-receipt/', '/signup/', '/try/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(blocked).toEqual([]);
  const ran = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.name = "planted"';
    document.body.append(script);
    return window.name === 'planted';
  });
  expect(ran).toBe(false);
});

// The whole way through, on a test account that deletes itself after a day.
test('a student books, pays, and the tutor confirms', async ({
  page,
  browser,
}) => {
  await page.goto('/try/');
  await page.getByRole('button', { name: 'Open a test account' }).click();
  await expect(page.getByText('This is a test account')).toBeVisible();
  await page.goto('/app/#settings');
  const address = await page.getByLabel('Page address').inputValue();

  const sam = await (await browser.newContext()).newPage();
  await sam.goto(`/book/${address}/`);
  await sam.getByRole('radio', { name: /Maths lesson/ }).check();
  await sam.locator('.month input:not(:disabled)').last().check();
  await sam.getByRole('radio', { name: /am|pm/ }).first().check();
  await sam.getByLabel('Your name').fill('Live Check');
  await sam.getByLabel('Email').fill('check@example.com');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await sam.getByLabel(/Transaction ID/).fill('LIVE 0001');
  await sam.getByRole('button', { name: 'I have paid' }).click();
  await expect(
    sam.getByRole('heading', { name: /being checked/ })
  ).toBeVisible();

  await page.goto('/app/');
  await page
    .locator('.check', { hasText: 'LIVE 0001' })
    .getByRole('button', { name: 'Payment received' })
    .click();
  await expect(page.getByText('Live Check is confirmed')).toBeVisible();
  await sam.reload();
  await expect(
    sam.getByRole('heading', { name: 'You are booked' })
  ).toBeVisible();
});
