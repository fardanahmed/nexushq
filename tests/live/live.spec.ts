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
