import { test, expect, type Page } from '@playwright/test';

const slug = () =>
  `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

async function makeCoach(page: Page) {
  const address = slug();
  await page.goto('/app/#new');
  await page.getByLabel('Your name').fill('Test Tutor');
  await page.getByLabel('Email').fill(`${address}@example.com`);
  await page.getByLabel(/Password/).fill('long-enough-1');
  await page.getByRole('button', { name: 'Make my page' }).click();
  await expect(page.getByText('Add at least one session')).toBeVisible();
  await page.getByLabel('Session', { exact: true }).fill('Physics');
  await page.getByLabel('Price').fill('3000');
  for (const day of [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ])
    await page.getByLabel(day, { exact: true }).check();
  await page.getByLabel(/Payment details/).fill('Easypaisa 0300 1111111');
  await page
    .getByLabel(/Meeting link/)
    .fill('https://meet.example.com/physics');
  await page.getByLabel(/Page address/).fill(address);
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(
    page.getByRole('link', { name: new RegExp(address) })
  ).toBeVisible();
  return address;
}

async function book(page: Page, address: string, email = 'sam@example.com') {
  await page.goto(`/book/${address}/`);
  await expect(page.getByRole('radio', { name: 'pm' }).first()).toBeVisible();
  await page.getByRole('radio', { name: 'pm' }).first().check();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /^Hold / }).click();
}

test('a new tutor gets booked and paid', async ({ page, browser }) => {
  const address = await makeCoach(page);
  const student = await (
    await browser.newContext({ timezoneId: 'Asia/Karachi' })
  ).newPage();
  await book(student, address);

  await expect(
    student.getByRole('heading', { name: 'Your time is pencilled in' })
  ).toBeVisible();
  await expect(student.getByText('Easypaisa 0300 1111111')).toBeVisible();
  await expect(student.getByText('meet.example.com')).toHaveCount(0);
  await student.getByLabel(/Transaction ID/).fill('EP 7788');
  await student.getByRole('button', { name: 'I have paid' }).click();
  await expect(
    student.getByRole('heading', { name: 'Payment sent, waiting for a check' })
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText('EP 7788')).toBeVisible();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payments to check' })
  ).toHaveCount(0);

  await student.reload();
  await expect(
    student.getByRole('heading', { name: 'You are booked' })
  ).toBeVisible();
  await expect(
    student.getByRole('link', { name: 'Join the session' })
  ).toHaveAttribute('href', 'https://meet.example.com/physics');

  await page.getByRole('button', { name: 'Clients' }).click();
  await page.getByText('1 confirmed, PKR 3,000 paid').click();
  await page
    .getByPlaceholder('Only you can read this note')
    .fill('Revise vectors');
  await page.getByRole('button', { name: 'Save the note' }).click();
  await expect(page.getByText('Saved')).toBeVisible();
});

test('a time taken a moment ago is refused with fresh times', async ({
  page,
  browser,
}) => {
  const address = await makeCoach(page);
  const [a, b] = await Promise.all(
    [0, 1].map(async () =>
      (await browser.newContext({ timezoneId: 'Asia/Karachi' })).newPage()
    )
  );
  for (const [p, email] of [
    [a, 'a@example.com'],
    [b, 'b@example.com'],
  ] as const) {
    await p.goto(`/book/${address}/`);
    await p.getByRole('radio', { name: 'pm' }).first().check();
    await p.getByLabel('Your name').fill('Sam');
    await p.getByLabel('Email').fill(email);
  }
  const taken = await a.getByRole('button', { name: /^Hold / }).textContent();
  await a.getByRole('button', { name: /^Hold / }).click();
  await expect(
    a.getByRole('heading', { name: 'Your time is pencilled in' })
  ).toBeVisible();
  await b.getByRole('button', { name: /^Hold / }).click();
  await expect(b.getByRole('alert')).toBeVisible();
  await b.getByRole('radio', { name: 'pm' }).first().check();
  await expect(b.getByRole('button', { name: /^Hold / })).not.toHaveText(
    taken!
  );
});

test('wrong password and unknown pages give a clear answer', async ({
  page,
}) => {
  await page.goto('/app/');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel(/Password/).fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  const response = await page.goto('/book/nobody-here-1/');
  expect(response!.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'No booking page here' })
  ).toBeVisible();
});

test('the contact form reaches the API', async ({ page }) => {
  await page.goto('/contact/');
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Subject').fill('Hello');
  await page.getByLabel('Message').fill('Does it work in Dhaka?');
  await page.getByRole('button', { name: 'Send the message' }).click();
  await expect(page.getByText('Sent. We will reply by email.')).toBeVisible();
});
