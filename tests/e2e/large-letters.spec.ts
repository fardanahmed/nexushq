import { test, expect, type Page } from '@playwright/test';

// Many phones are set to large letters. This is the browser's own setting at 200 %.
test.use({
  launchOptions: { args: ['--blink-settings=defaultFontSize=32'] },
  viewport: { width: 390, height: 844 },
});

// Nothing sticks out of the page, and no text runs down one letter per line.
const readable = (page: Page, where: string) =>
  expect
    .poll(
      () =>
        page.evaluate(() => {
          const wide = document.documentElement.scrollWidth - innerWidth;
          const thin = [
            ...document.querySelectorAll('main b, main p, main span, dialog b'),
          ].filter((e) => {
            const { width, height } = e.getBoundingClientRect();
            return (
              !e.closest('.sr-only, [aria-hidden=true]') &&
              e.textContent!.trim().length > 4 &&
              width > 0 &&
              width < 80 &&
              height > width * 4
            );
          });
          return [wide, ...thin.map((e) => e.textContent)];
        }),
      { message: where }
    )
    .toEqual([0]);

test('with large letters a student can still book', async ({ page }) => {
  await page.goto('/');
  await readable(page, 'home');
  await page.goto('/book/demo-tutor/');
  await page.waitForLoadState('networkidle');
  await readable(page, 'lessons');
  await page.getByRole('radio', { name: /Maths/ }).first().check();
  await page.locator('.month input:not(:disabled)').last().check();
  await page.getByRole('radio', { name: /am|pm/ }).first().check();
  await readable(page, 'details');
  await page.goto('/booking/demo-ZainAli-2/');
  await expect(page.locator('.stages')).toBeVisible();
  await readable(page, 'payment');
});

test('with large letters a tutor can read every screen', async ({ page }) => {
  await page.goto('/try/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /test account/i }).click();
  await expect(page.locator('.tiles')).toBeVisible();
  for (const tab of ['today', 'calendar', 'students', 'settings']) {
    await page.goto(`/app/#${tab}`);
    await expect(page.locator(`a[href="#${tab}"]`).first()).toHaveAttribute(
      'aria-current',
      'page'
    );
    await readable(page, tab);
  }
});
