import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Browser, type Page } from '@playwright/test';
import { createECDH } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { changes } from '../../src/lib/abroad';

const PASSWORD = 'long-enough-1';

// Signs up and goes through the three setup steps, the way a new tutor does.
async function makeCoach(page: Page) {
  const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign up', exact: true }).click();
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill(`Tutor ${id}`);
  await page.getByLabel('Email').fill(`${id}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  const code = (await page.getByLabel('Your recovery code').textContent())!;
  await page.getByRole('button', { name: /^I saved it/ }).click();
  await page.getByLabel('Lesson', { exact: true }).fill('Physics');
  await page.getByLabel(/^Price/).fill('3000');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const day of ['Saturday', 'Sunday'])
    await page.getByLabel(day, { exact: true }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel(/payment details/).fill('Easypaisa 0300 1111111');
  await page
    .getByLabel(/Meeting link/)
    .fill('https://meet.example.com/physics');
  await page.getByRole('button', { name: 'Make my page' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your page is ready' })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Open my app' }).click();
  await expect(
    page.getByRole('heading', { name: 'Next lessons' })
  ).toBeVisible();
  return { email: `${id}@example.com`, address: `tutor-${id}`, code };
}

const student = async (browser: Browser) =>
  (await browser.newContext({ timezoneId: 'Asia/Karachi' })).newPage();

async function pick(page: Page, address: string, email: string) {
  await page.goto(`/book/${address}/`);
  // The last open day is always far enough ahead.
  await page.locator('.month input:not(:disabled)').last().check();
  await page.getByRole('radio', { name: 'pm' }).first().check();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Email').fill(email);
}

test('a new tutor signs up, gets booked and gets paid', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const sam = await student(browser);
  await pick(sam, address, 'sam@example.com');
  await sam.getByRole('button', { name: /^Hold / }).click();

  await expect(
    sam.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  await expect(sam.getByText('Easypaisa 0300 1111111')).toBeVisible();
  await expect(sam.getByRole('link', { name: 'Join the lesson' })).toHaveCount(
    0
  );
  await sam.getByLabel(/Transaction ID/).fill('EP 7788');
  await sam.getByRole('button', { name: 'I have paid' }).click();
  await expect(
    sam.getByRole('heading', { name: /being checked/ })
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText('Look for ID EP 7788')).toBeVisible();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await expect(page.getByText('Sam is confirmed')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Payments to check' })
  ).toHaveCount(0);
  // The student's visit was counted, the tutor's own were not.
  await expect(
    page.locator('.tiles div', { hasText: 'Page visits' }).locator('dd')
  ).toHaveText('1');

  await sam.reload();
  await expect(
    sam.getByRole('heading', { name: 'You are booked' })
  ).toBeVisible();
  await expect(
    sam.getByRole('link', { name: 'Join the lesson' })
  ).toHaveAttribute('href', 'https://meet.example.com/physics');

  // The lesson in the student's own calendar, and in the tutor's until the link is stopped.
  const file = await sam
    .getByRole('link', { name: 'iPhone or Outlook' })
    .getAttribute('href');
  expect(await (await page.request.get(file!)).text()).toContain(', Physics');
  await page.goto('/app/#settings');
  await page.getByRole('button', { name: 'Make a calendar link' }).click();
  const link = page.getByLabel('Your calendar link');
  const feed = (await link.textContent())!;
  expect(await (await page.request.get(feed)).text()).toContain(
    'SUMMARY:Sam\\, Physics'
  );
  await expect(
    page.getByRole('link', { name: 'Add to Google Calendar' })
  ).toHaveAttribute('href', /cid=webcal%3A%2F%2F.+\.ics$/);
  await page.getByRole('button', { name: 'Stop the link' }).click();
  await expect(link).toHaveCount(0);
  expect((await page.request.get(feed)).status()).toBe(404);

  await page.getByRole('link', { name: 'Students' }).click();
  await page.getByText('PKR 3,000 paid').click();
  await page.getByRole('button', { name: /Physics/ }).click();
  await page.getByLabel('Your note').fill('Revise vectors');
  await page.getByRole('button', { name: 'Save the note' }).click();
  await expect(page.getByText('Note saved')).toBeVisible();
});

test('Home counts every lesson of a full day', async ({ page }) => {
  await makeCoach(page);
  // 7 in the morning in Karachi, with eight lessons from 8 am.
  await page.clock.setFixedTime('2027-01-05T02:00:00Z');
  await page.route('**/api/coach/bookings', (route) =>
    route.fulfill({
      json: {
        items: Array.from({ length: 8 }, (_, i) => ({
          _id: String(i),
          token: String(i),
          title: 'Physics',
          minutes: 60,
          price: 3000,
          currency: 'PKR',
          start: `2027-01-05T${String(3 + i).padStart(2, '0')}:00:00.000Z`,
          status: 'confirmed',
          holdUntil: null,
          reference: '',
          note: '',
          createdAt: '2027-01-01T00:00:00.000Z',
          client: { name: `Student ${i}`, email: '', phone: '' },
        })),
      },
    })
  );
  await page.reload();
  await expect(page.getByText('8 more lessons today.')).toBeVisible();
  await expect(page.locator('.day .row-btn')).toHaveCount(6);
});

test('a booking page that lost its connection recovers by itself', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const sam = await student(browser);
  await pick(sam, address, 'sam@example.com');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await expect(
    sam.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  const look = () =>
    sam.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await sam.route('**/api/bookings/**', (route) => route.abort());
  await look();
  await expect(sam.getByRole('alert')).toContainText('Could not reach');
  await sam.unroute('**/api/bookings/**');
  await look();
  await expect(sam.getByRole('alert')).toHaveCount(0);
});

test('a student cancels after paying, and the tutor settles it', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const sam = await student(browser);
  await pick(sam, address, 'sam@example.com');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await sam.getByLabel(/Transaction ID/).fill('EP 7788');
  await sam.getByRole('button', { name: 'I have paid' }).click();
  await expect(
    sam.getByRole('heading', { name: /being checked/ })
  ).toBeVisible();
  await sam.getByRole('button', { name: 'Cancel this booking' }).click();
  await sam.getByRole('button', { name: 'Cancel the booking' }).click();
  await expect(
    sam.getByText('You sent a payment with ID EP 7788')
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Cancelled after payment' })
  ).toBeVisible();
  await expect(page.getByText('If payment EP 7788 reached you')).toBeVisible();
  await page.getByRole('button', { name: 'It is settled' }).click();
  await expect(page.getByText('Settled with Sam')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cancelled after payment' })
  ).toHaveCount(0);
});

test('a booking whose answer got lost is sent again and is the same booking', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const sam = await student(browser);
  await pick(sam, address, 'sam@example.com');
  // The API books, and the connection breaks before the answer is here.
  await sam.route(
    '**/api/coaches/*/bookings',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 }
  );
  const hold = sam.getByRole('button', { name: /^Hold / });
  await hold.click();
  await expect(sam.getByText('Could not reach NexusHQ.')).toBeVisible();
  await hold.click();
  await expect(
    sam.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText('Sam', { exact: true })).toHaveCount(1);
});

test('a time taken a moment ago is refused with fresh times', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const [a, b] = await Promise.all([student(browser), student(browser)]);
  await pick(a, address, 'a@example.com');
  await pick(b, address, 'b@example.com');
  const taken = await a.getByRole('button', { name: /^Hold / }).textContent();
  await a.getByRole('button', { name: /^Hold / }).click();
  await expect(
    a.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  await b.getByRole('button', { name: /^Hold / }).click();
  await expect(b.getByRole('alert')).toBeVisible();
  await b.getByRole('radio', { name: 'pm' }).first().check();
  await expect(b.getByRole('button', { name: /^Hold / })).not.toHaveText(
    taken!
  );
});

test('the tutor adds a weekly lesson, moves one and takes a day off', async ({
  page,
  browser,
}) => {
  test.slow(); // The longest walk: 12 s alone, over 30 s on a busy computer.
  const { address } = await makeCoach(page);
  await page.getByRole('link', { name: 'Calendar' }).click();
  await page.getByRole('button', { name: 'The week after' }).click();
  await page.getByRole('button', { name: 'Add a lesson', exact: true }).click();
  await page.getByLabel('Student', { exact: true }).fill('Hira');
  await page.getByLabel('Time', { exact: true }).fill('17:00');
  await page.getByLabel('Repeat').selectOption('3');
  await page.getByLabel('Already paid').check();
  await page.getByRole('button', { name: 'Add 3 lessons' }).click();
  const lesson = page.getByRole('button', { name: /^Hira, Physics/ });
  await expect(lesson).toHaveAccessibleName(/5:00 pm, Confirmed/);

  await lesson.click();
  await page.getByRole('button', { name: 'Move to another time' }).click();
  await page.getByLabel('New time').fill('18:00');
  await page.getByRole('button', { name: 'Move the lesson' }).click();
  await expect(
    page.getByText('Lesson moved. Tell your student.')
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include('dialog').analyze()).violations.map(
      (v) => v.id
    )
  ).toEqual([]);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(lesson).toHaveAccessibleName(/6:00 pm, Confirmed/);

  // The next two weeks are Hira's at five already.
  await page.getByRole('button', { name: 'Add a lesson', exact: true }).click();
  await page.getByLabel('Student', { exact: true }).fill('Omar');
  await page.getByLabel('Time', { exact: true }).fill('17:00');
  await page.getByLabel('Repeat').selectOption('4');
  await page.getByRole('button', { name: 'Add 4 lessons' }).click();
  const some = page.getByRole('dialog', { name: 'Some times were not free' });
  await expect(some.getByRole('listitem')).toHaveCount(2);
  await expect(some.getByRole('listitem').first()).toContainText('5:00 pm');
  await some.getByRole('button', { name: 'Done' }).click();
  await expect(
    page.getByRole('button', { name: /^Omar, Physics/ })
  ).toHaveCount(1);

  const sam = await student(browser);
  await sam.goto(`/book/${address}/`);
  const last = sam.locator('.month input:not(:disabled)').last();
  const day = await last.getAttribute('aria-label');
  await page.getByRole('link', { name: 'Settings' }).click();
  const date = new Date(`${day} 12:00 UTC ${new Date().getUTCFullYear()}`);
  if (date.getTime() < Date.now())
    date.setUTCFullYear(date.getUTCFullYear() + 1);
  await page
    .getByLabel('Date', { exact: true })
    .fill(date.toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Add a day off' }).click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved')).toBeVisible();
  await sam.reload();
  await expect(
    sam.locator('.month input:not(:disabled)').last()
  ).not.toHaveAttribute('aria-label', day!);
});

test('the tutor changes the password, logs out and in, and deletes the account', async ({
  page,
}) => {
  const { email, address } = await makeCoach(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Change the password' }).click();
  await page.getByLabel('Your current password').fill(PASSWORD);
  await page.getByLabel(/^New password/).fill('another-one-2');
  await page.getByRole('button', { name: 'Change the password' }).click();
  await expect(page.getByText(/Password changed/)).toBeVisible();
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Log out' })
    .click();

  await page.waitForURL('**/login/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
  await page.getByLabel('Password', { exact: true }).fill('another-one-2');
  await page.getByRole('button', { name: 'Log in' }).click();

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Delete the account' }).click();
  await page.getByLabel('Your current password').fill('another-one-2');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await page.waitForURL('**/login/');
  expect((await page.goto(`/book/${address}/`))!.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'No booking page here' })
  ).toBeVisible();
});

test('the app and setup send people without an account to the right page', async ({
  page,
}) => {
  await page.goto('/app/');
  await page.waitForURL('**/login/');
  await page.goto('/start/');
  await page.waitForURL('**/signup/');
});

test('the contact form reaches the API, also when it is sent too early', async ({
  page,
}) => {
  // The page's own script takes its time, like on a slow connection.
  let ready = () => {};
  const held = new Promise<void>((done) => (ready = done));
  await page.route(/contact\.astro/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/contact/', { waitUntil: 'commit' });
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Subject').fill('Hello');
  await page.getByLabel('Message').fill('Does it work in Dhaka?');
  await page.locator('footer').waitFor();
  await page.getByRole('button', { name: 'Send the message' }).click();
  await expect(page).toHaveURL(/contact\/$/);
  ready();
  await expect(page.getByText('Sent. We will reply by email.')).toBeVisible();
});

test('a tutor marks a lesson that the student missed', async ({ page }) => {
  await page.goto('/try/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /test account/i }).click();
  await expect(page.locator('.tiles')).toBeVisible();
  await page.goto('/app/#students');
  const student = page.locator('details.student', { hasText: 'Sana Tariq' });
  await student.locator('summary').click();
  const missed = student.locator('.pill', { hasText: 'Missed' });
  await expect(missed).toHaveCount(1);

  // The older lesson of the two. She was not there either.
  await student.locator('.row-btn').last().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Did not come' }).click();
  await expect(sheet.locator('.pill')).toHaveText('Did not come');
  await expect(missed).toHaveCount(2);
  await sheet.getByRole('button', { name: 'They did come' }).click();
  await expect(sheet.locator('.pill')).toHaveText('Confirmed');
  await expect(missed).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Close' }).click();

  // The make-up lesson: the missed one moves to a new time.
  await student.locator('.row-btn').first().click();
  await expect(sheet.getByText('For a make-up lesson')).toBeVisible();
  await sheet.getByRole('button', { name: 'Move to another time' }).click();
  const day = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  await sheet.getByLabel('New date').fill(day);
  await sheet.getByLabel('New time').fill('21:00');
  await sheet.getByRole('button', { name: 'Move the lesson' }).click();
  await expect(sheet.locator('.pill')).toHaveText('Confirmed');
  await expect(missed).toHaveCount(0);
  // A lesson that has not begun cannot be missed.
  await expect(sheet.getByRole('button', { name: 'Did not come' })).toHaveCount(
    0
  );
});

test('a parent with two children gets one reminder', async ({ page }) => {
  await makeCoach(page);
  await page.goto('/app/#students');
  for (const [name, phone, fee] of [
    ['Bilal Ahmed', '0300 1234567', '12000'],
    ['Hira Malik', '', '9000'],
    ['Sana Ahmed', '+92 300 1234567', '10000'],
  ]) {
    await page.getByRole('button', { name: 'Add a monthly student' }).click();
    await page.getByLabel('Student', { exact: true }).fill(name);
    await page.getByLabel(/WhatsApp number/).fill(phone);
    await page.getByLabel('Fee a month').fill(fee);
    await page.getByLabel('Due on the').selectOption('1');
    await page.getByRole('button', { name: 'Add the student' }).click();
    await expect(page.getByText(`${name} is on your list`)).toBeVisible();
  }
  await page.goto('/app/#today');
  const due = page.getByRole('region', { name: 'Monthly fees to collect' });
  // The children stand together, and only the first has the button.
  await expect(due.locator('b.big')).toHaveText([
    'Bilal Ahmed',
    'Sana Ahmed',
    'Hira Malik',
  ]);
  await expect(due.getByRole('link', { name: /Remind/ })).toHaveCount(2);
  await expect(due.getByText('In the reminder for Bilal Ahmed')).toBeVisible();
  const both = due.getByRole('link', {
    name: /Remind Bilal Ahmed and Sana Ahmed/,
  });
  const link = new URL((await both.getAttribute('href'))!);
  expect(link.pathname).toBe('/923001234567');
  expect(link.searchParams.get('text')).toMatch(
    /^Hi, the fees for Bilal Ahmed and Sana Ahmed are PKR 22,000 together\.\n\nBilal Ahmed, \w+: PKR 12,000\nSana Ahmed, \w+: PKR 10,000\n\nYou can pay here:\n/
  );
  // One has paid: the other one's reminder is about them alone.
  await due.getByRole('button', { name: /received from Bilal/ }).click();
  await expect(due.locator('b.big')).toHaveText(['Hira Malik', 'Sana Ahmed']);
  const alone = due.getByRole('link', { name: /Remind Sana Ahmed/ });
  expect(
    new URL((await alone.getAttribute('href'))!).searchParams.get('text')
  ).toMatch(/^Hi Sana Ahmed, the fee for \w+ is PKR 10,000\./);
});

test('a tutor collects a monthly fee and adds a lesson it covers', async ({
  page,
}) => {
  await makeCoach(page);
  await page.goto('/app/#students');
  await page.getByRole('button', { name: 'Add a monthly student' }).click();
  await page.getByLabel('Student', { exact: true }).fill('Bilal Ahmed');
  await page.getByLabel(/WhatsApp number/).fill('0300 1234567');
  await page.getByLabel('Fee a month').fill('12000');
  await page.getByLabel('Due on the').selectOption('1');
  await page.getByLabel('First month').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add the student' }).click();
  await expect(page.getByText('Bilal Ahmed is on your list')).toBeVisible();

  // Last month and this one are owed. The reminder says so and goes to the right number.
  await page.goto('/app/#today');
  const due = page.getByRole('region', { name: 'Monthly fees to collect' });
  await expect(due.getByText(/PKR\s24,000 for/)).toBeVisible();
  const link = new URL(
    (await due.getByRole('link', { name: /Remind/ }).getAttribute('href'))!
  );
  expect(link.pathname).toBe('/923001234567');
  expect(link.searchParams.get('text')).toMatch(
    /^Hi Bilal Ahmed, the fees for \w+ and \w+ are PKR 24,000\.\n\nYou can pay here:\nEasypaisa 0300 1111111$/
  );
  await due.getByRole('button', { name: /received/ }).click();
  await expect(due.getByText(/PKR\s12,000 for/)).toBeVisible();
  // The bar has the receipt for the right month, and a way back.
  const bar = page.getByRole('status').filter({ hasText: 'PKR' });
  await expect(bar).toContainText('Bilal Ahmed has paid for');
  expect(
    await bar.getByRole('link', { name: 'Send a receipt' }).getAttribute('href')
  ).toContain('wa.me/923001234567?text=Received%20PKR%2012%2C000%20from');
  await bar.getByRole('button', { name: 'Undo' }).click();
  await expect(due.getByText(/PKR\s24,000 for/)).toBeVisible();
  await expect(page.getByText('Not paid after all')).toBeVisible();
  await due.getByRole('button', { name: /received/ }).click();
  await expect(due.getByText(/PKR\s12,000 for/)).toBeVisible();
  await due.getByRole('button', { name: /received/ }).click();
  await expect(due).toHaveCount(0);
  await expect(
    page.locator('.tiles div', { hasText: 'Paid for' }).locator('dd')
  ).toHaveText(/PKR\s12,000/);

  await page.getByRole('button', { name: 'Add a lesson' }).click();
  await page.getByLabel('Student', { exact: true }).fill('bilal ahmed');
  await expect(page.getByLabel('Covered by the monthly fee')).toBeChecked();
  await page.locator('input[name="date"]').fill('2027-12-01');
  await page.getByRole('button', { name: 'Add the lesson' }).click();
  await page.getByRole('button', { name: /bilal ahmed/ }).click();
  await expect(page.getByText(/covered by the monthly fee/)).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  // A wrong tick can be undone, and a student can be taken off the list.
  await page.goto('/app/#students');
  const row = page.locator('button.person', { hasText: 'Bilal Ahmed' });
  await row.click();
  await page.getByRole('button', { name: 'Make a receipt' }).click();
  // On a phone the sheet stands on the bottom edge.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page
        .getByRole('dialog')
        .evaluate((d) => Math.round(d.getBoundingClientRect().bottom))
    )
    .toBe(844);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    page.getByRole('img', { name: /^Received PKR 12,000 from Bilal Ahmed/ })
  ).toBeVisible();
  expect(
    await page
      .getByRole('link', { name: 'Send as text on WhatsApp' })
      .getAttribute('href')
  ).toContain(
    'wa.me/923001234567?text=Received%20PKR%2012%2C000%20from%20Bilal%20Ahmed%20for%20'
  );
  await page.getByRole('button', { name: 'Close' }).click();
  await row.click();
  await page.getByRole('checkbox', { checked: true }).first().uncheck();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Stop the monthly fee' }).click();
  await page.getByRole('button', { name: 'Stop the fee' }).click();
  await expect(page.getByText('Bilal Ahmed is off the list')).toBeVisible();
  await expect(row).toHaveCount(0);
});

test('a visitor opens a test account, checks a payment and books a time', async ({
  page,
  browser,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look around first' }).click();
  await expect(page.getByText('This is a test account')).toBeVisible();
  await page.getByRole('button', { name: 'Payment received' }).first().click();
  // A wrong tap is taken back, and the payment waits to be checked again. The second tap finds no button.
  const undo = page.getByRole('button', { name: 'Undo' });
  await undo.click();
  await expect(undo).toHaveCount(0, { timeout: 200 });
  await expect(page.getByText('Not paid after all')).toBeVisible();
  await expect(page.getByText('Payments to check')).toBeVisible();
  await page.getByRole('button', { name: 'Payment received' }).first().click();
  await expect(page.getByText('Payments to check')).toBeHidden();

  await page.goto('/app/#settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Account' })).toBeHidden();
  const address = await page.getByLabel(/address/i).inputValue();

  const sam = await student(browser);
  await sam.goto(`/book/${address}/`);
  await expect(sam.getByText('Do not send money')).toBeVisible();
  await sam.getByRole('radio', { name: /Maths lesson/ }).check();
  await sam.locator('.month input:not(:disabled)').last().check();
  await sam.getByRole('radio', { name: 'pm' }).first().check();
  await sam.getByLabel('Your name').fill('Sam');
  await sam.getByLabel('Email').fill('sam@example.com');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await expect(sam.getByRole('heading', { name: /held/ })).toBeVisible();
  await expect(sam.getByText('Do not send money')).toBeVisible();

  // A signed-in tutor keeps their own account.
  await page.goto('/try/');
  await page.getByRole('button', { name: 'Open a test account' }).click();
  await page.goto('/app/#settings');
  await expect(page.getByLabel(/address/i)).toHaveValue(address);

  await page.getByRole('link', { name: 'Create your own page' }).click();
  await expect(
    page.getByRole('heading', { name: 'Create your page' })
  ).toBeVisible();
});

test('the sign-up page shows the address the page will get', async ({
  page,
}) => {
  await page.goto('/signup/');
  await page.waitForLoadState('networkidle');
  const shown = page.locator('.gate-side .address');
  await page.getByLabel('Your name').fill('Zoë Khan');
  await expect(shown).toHaveText('nexushq.tech/book/zoe-khan');
  // Cut after 30 letters, and never at a dash.
  await page.getByLabel('Your name').fill('Muhammad Abdur Rahman Siddiqi Khan');
  await expect(shown).toHaveText(
    'nexushq.tech/book/muhammad-abdur-rahman-siddiqi'
  );
});

test('what someone taps or types before the script is ready still counts', async ({
  page,
}) => {
  // Holds the page's own script back until ready() is called, like a slow connection.
  const hold = async (name: string) => {
    let ready = () => {};
    const gate = new Promise<void>((done) => (ready = done));
    await page.route(new RegExp(`/${name}\\.`), async (route) => {
      await gate;
      await route.continue();
    });
    return () => ready();
  };
  const bookingReady = await hold('BookingPage');
  await page.goto('/book/demo-tutor/', { waitUntil: 'commit' });
  await page.getByRole('radio', { name: /Maths lesson/ }).check();
  await expect(page.locator('.month')).toBeHidden();
  bookingReady();
  await expect(page.locator('.month')).toBeVisible();

  const signUpReady = await hold('Gate');
  await page.goto('/signup/', { waitUntil: 'commit' });
  await page.getByLabel('Your name').fill('Bilal Ahmed');
  signUpReady();
  await expect(page.getByText('nexushq.tech/book/bilal-ahmed')).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveValue('Bilal Ahmed');

  const logInReady = await hold('Gate');
  await page.goto('/login/', { waitUntil: 'commit' });
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password', { exact: true }).fill('not-a-password');
  await page.waitForLoadState('domcontentloaded');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/login/);
  logInReady();
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
});

test('a visitor makes a fee receipt, and what was typed early stays', async ({
  page,
}) => {
  // Hold the page's scripts back, as a slow phone does.
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/ReceiptMaker/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/tuition-fee-receipt/', { waitUntil: 'commit' });
  await page.getByLabel('Your name or academy').fill('Ayesha Khan');
  release();

  const picture = page.getByRole('img', { name: /receipt|Received/ });
  await expect(picture).toHaveAttribute(
    'aria-label',
    'An example of a fee receipt'
  );
  await expect(page.getByLabel('What the fee is for')).toHaveValue(/ 20\d\d$/);
  await expect(page.getByLabel('Your name or academy')).toHaveValue(
    'Ayesha Khan'
  );

  // Nothing leaves while a field is empty. The first empty one is shown.
  await page.getByRole('button', { name: 'Save as a picture' }).click();
  await expect(page.getByLabel('Student', { exact: true })).toBeFocused();

  await page.getByLabel('Student', { exact: true }).fill('محمد علی');
  await page.getByLabel('What the fee is for').fill('January 2027');
  await page.getByLabel('Amount').fill('12000');
  await page.getByLabel('Paid by').selectOption('Easypaisa');
  await page.getByLabel('Date').fill('2027-01-05');
  await page.getByLabel(/Transaction ID/).fill('4471 9203');
  await expect(picture).toHaveAttribute(
    'aria-label',
    'Received PKR 12,000 from محمد علی for January 2027, by Easypaisa, transaction ID 4471 9203. 5 January 2027. Thank you, Ayesha Khan.'
  );
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as a picture' }).click();
  expect((await saving).suggestedFilename()).toBe('receipt-محمد-علی.png');

  // The next receipt starts with the tutor's name.
  await page.reload();
  await expect(page.getByLabel('Your name or academy')).toHaveValue(
    'Ayesha Khan'
  );
});

test('the messages for tutors carry the name and the fee', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/guides/whatsapp-messages-for-tutors/');
  // The example's account must not be copied as if it were real.
  await page
    .getByRole('button', { name: 'Copy in Roman Urdu: A few days before' })
    .click();
  await expect(page.getByLabel('Student')).toBeFocused();
  await expect(page.getByText('Copied')).toHaveCount(0);
  await page.getByLabel('Student').fill('Hira');
  await page.getByLabel('Fee', { exact: true }).fill('PKR 9,000');
  await page.getByLabel('Month').fill('March');
  const late = 'in Roman Urdu: When it is late';
  await page.getByRole('button', { name: `Copy ${late}` }).click();
  await expect(
    page.getByRole('button', { name: `Copied ${late}` })
  ).toBeVisible();
  const text =
    'Assalam o alaikum. Hira ki March ki fee (PKR 9,000) abhi tak nahi mili. Agar bhej di hai to transaction ID bhej dein.';
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  const link = new URL(
    (await page
      .getByRole('link', { name: `Open in WhatsApp ${late}` })
      .getAttribute('href'))!
  );
  expect(link.searchParams.get('text')).toBe(text);

  await page.getByRole('radio', { name: 'English' }).check();
  await expect(page.getByText("I have not received Hira's fee")).toBeVisible();
  await expect(page.getByText('abhi tak nahi mili')).toBeHidden();
});

test('an old browser that blocks storage still shows every page', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const old = await student(browser);
  const errors: string[] = [];
  old.on('pageerror', (e) => errors.push(e.message));
  await old.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
    // @ts-expect-error: missing before Chrome 99 and Safari 16
    delete CanvasRenderingContext2D.prototype.roundRect;
  });
  await old.goto('/tuition-fee-receipt/');
  await old.getByLabel('Your name or academy').fill('Ayesha Khan');
  await old.getByLabel('Student').fill('Bilal');
  await old.getByLabel('Amount').fill('0.4');
  const picture = old.getByRole('img', { name: /receipt|Received/ });
  await expect(picture).toHaveAccessibleName('An example of a fee receipt');
  await old.getByLabel('Amount').fill('9000');
  await expect(picture).toHaveAccessibleName(/^Received PKR 9,000 from Bilal/);
  const saved = old.waitForEvent('download');
  await old.getByRole('button', { name: 'Save as a picture' }).click();
  expect((await saved).suggestedFilename()).toBe('receipt-Bilal.png');

  // Signing up cannot work here, so no account is made and no recovery code gets lost.
  let sent = 0;
  old.on('request', (r) => {
    if (r.url().endsWith('/auth/register')) sent++;
  });
  await old.goto('/signup/');
  await old.getByLabel('Your name').fill('Old Phone');
  await old.getByLabel('Email').fill('old-phone@example.com');
  await old.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await old.getByRole('button', { name: 'Sign up' }).click();
  await expect(old.getByRole('alert')).toContainText('Allow cookies');
  expect(sent).toBe(0);

  await pick(old, address, 'old@example.com');
  await old.getByRole('button', { name: /^Hold / }).click();
  await expect(
    old.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('a student in London keeps the hour and pays in pounds', async ({
  page,
}) => {
  await makeCoach(page);
  // Two lessons before the next clock change in the UK and two after it.
  const soon = new Date(Date.now() + 15 * 86_400_000);
  const change = [0, 1]
    .flatMap((n) => changes('Europe/London', soon.getUTCFullYear() + n))
    .find((d) => new Date(d) > soon)!;
  const first = new Date(Date.parse(change) - 13 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await page.getByRole('button', { name: 'Add a lesson' }).click();
  await page.getByLabel('Student', { exact: true }).fill('Amelia');
  await page.getByLabel('Date', { exact: true }).fill(first);
  await page.getByLabel('Time', { exact: true }).fill('12:00');
  await page.getByLabel('Repeat').selectOption('4');
  await page.getByLabel(/When clocks change/).selectOption('Europe/London');
  await page.getByRole('button', { name: 'Add 4 lessons' }).click();
  await expect(page.getByText('4 lessons added for Amelia')).toBeVisible();

  await page.getByRole('link', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'Add a monthly student' }).click();
  await page.getByLabel('Student', { exact: true }).fill('Amelia');
  await page.getByLabel('Fee a month').fill('40');
  await page.getByLabel('Currency').selectOption('GBP');
  await page.getByRole('button', { name: 'Add the student' }).click();
  await expect(page.getByText(/GBP\s40 a month/)).toBeVisible();

  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as a sheet' }).click();
  const sheet = await readFile((await (await saved).path())!, 'utf8');
  const hours = [...sheet.matchAll(/,(\d\d):00,Amelia/g)].map((m) => +m[1]);
  // Newest first. The tutor's own clock does not change on the same day.
  expect(hours).toHaveLength(4);
  expect(hours[0]).toBe(hours[1]);
  expect(hours[2]).toBe(hours[3]);
  expect(Math.abs(hours[0] - hours[3])).toBe(1);
});

test('a forgotten password is replaced with the saved code, once', async ({
  page,
}) => {
  const { email, code } = await makeCoach(page);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Log out' })
    .click();
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await page.waitForLoadState('networkidle');
  const renew = async (typed: string, password: string) => {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Recovery code').fill(typed);
    await page.getByLabel('New password').fill(password);
    await page.getByRole('button', { name: 'Set the password' }).click();
  };
  await renew('AAAA-AAAA-AAAA-AAAA', 'brand-new-22');
  await expect(page.getByRole('alert')).toContainText('do not belong together');
  // People type it back in small letters and with spaces.
  await renew(code.toLowerCase().replaceAll('-', ' '), 'brand-new-22');
  const next = (await page.getByLabel('Your recovery code').textContent())!;
  expect(next).not.toBe(code);
  await page.getByRole('button', { name: /^I saved it/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Next lessons' })
  ).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Make a new recovery code' }).click();
  await page.getByLabel('Your current password').fill('brand-new-22');
  await page.getByRole('button', { name: 'Make the code' }).click();
  await expect(page.getByLabel('Your recovery code')).not.toHaveText(next);
  await page.getByRole('button', { name: 'I saved it' }).click();
  await expect(page.getByRole('button', { name: 'Save settings' })).toHaveCount(
    0
  );
});

test('the recovery code fits large letters, and a refused copy says so', async ({
  page,
}) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  );
  await page.goto('/signup/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Your name').fill('Large Letters');
  await page.getByLabel('Email').fill(`large${Date.now()}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByRole('button', { name: 'Copy the code' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not copy');
  await expect(page.getByRole('button', { name: /^I saved it/ })).toHaveClass(
    /line/
  );
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
});

test('settings left open on a phone do not bring back old ones', async ({
  page,
}) => {
  const { email } = await makeCoach(page);
  await page.goto('/app/#settings');
  const teach = page.getByLabel('What you teach');
  await expect(teach).toBeVisible();

  // The same tutor on a computer.
  const api = `http://localhost:${process.env.NEXUSHQ_API_PORT ?? 5000}/api`;
  const login = await page.request.post(`${api}/auth/login`, {
    data: { email, password: PASSWORD },
  });
  const headers = { Authorization: `Bearer ${(await login.json()).token}` };
  const profile = async () =>
    (await page.request.get(`${api}/coach/profile`, { headers })).json();
  const change = await page.request.put(`${api}/coach/profile`, {
    headers,
    data: { ...(await profile()), payInstructions: 'Meezan Bank 0101' },
  });
  expect(change.status()).toBe(200);

  // Typed while the calendar link is made: both stay.
  await page.getByRole('button', { name: 'Make a calendar link' }).click();
  await teach.fill('Physics for O Level');
  await expect(page.getByLabel('Your calendar link')).toBeVisible();
  await expect(teach).toHaveValue('Physics for O Level');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved')).toBeVisible();
  expect(await profile()).toMatchObject({
    headline: 'Physics for O Level',
    payInstructions: 'Meezan Bank 0101',
  });
  await expect(page.getByLabel(/payment details/)).toHaveValue(
    'Meezan Bank 0101'
  );

  // The bottom menu fits a small phone with large letters.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const menu = page.getByRole('navigation', { name: 'Your page' });
  expect(
    await menu.evaluate((nav) => nav.scrollWidth - nav.clientWidth)
  ).toBeLessThanOrEqual(0);
});

test('a student books with only a WhatsApp number', async ({
  page,
  browser,
}) => {
  const { address } = await makeCoach(page);
  const sam = await student(browser);
  await pick(sam, address, '');
  await sam.getByLabel('WhatsApp number').fill('12345');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await expect(sam.getByRole('alert')).toContainText('10 to 15 digits');
  // Urdu digits and the invisible marks of a phone's contact list.
  await sam.getByLabel('WhatsApp number').fill('\u202a۰۳۰۰.۱۲۳۴۵۶۷\u202c');
  await sam.getByRole('button', { name: /^Hold / }).click();
  await expect(
    sam.getByRole('heading', { name: /Your time is held/ })
  ).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Sam/ }).first().click();
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /WhatsApp/ })
  ).toHaveAttribute('href', /wa\.me\/923001234567/);
  await page.getByRole('button', { name: 'Close' }).click();

  // The same number written another way is the same student.
  await page.getByRole('button', { name: 'Add a lesson' }).click();
  await page.getByLabel('Student', { exact: true }).fill('Sam');
  await page.getByLabel(/WhatsApp number/).fill('+92 300 1234567');
  await page.locator('input[name="date"]').fill('2027-12-01');
  await page.getByRole('button', { name: 'Add the lesson' }).click();
  await expect(page.getByText('Sam is on your calendar')).toBeVisible();
  await page.goto('/app/#students');
  await expect(page.locator('details.student')).toHaveCount(1);
  await expect(page.locator('details.student .row-btn')).toHaveCount(2);
});

test('on a phone an empty day says so and leads to the next lesson', async ({
  page,
}) => {
  await makeCoach(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const soon = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10);
  await page.goto('/app/#calendar');
  await page.getByRole('button', { name: 'Add a lesson', exact: true }).click();
  await page.getByLabel('Student', { exact: true }).fill('Noor');
  await page.getByLabel('Date', { exact: true }).fill(soon);
  await page.getByRole('button', { name: 'Add the lesson' }).click();
  await expect(page.getByText('Noor is on your calendar')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /^No lessons on/ })
  ).toBeVisible();
  await expect(page.locator('.cal')).toBeHidden();
  await page.locator('.cal-empty').getByRole('button').click();
  await expect(page.getByRole('button', { name: /^Noor, / })).toBeVisible();
  await expect(page.getByText(/^No lessons on/)).toHaveCount(0);
});

test('one lesson on three days a week for four weeks', async ({ page }) => {
  await makeCoach(page);
  const at = (n: number) => new Date(Date.now() + (9 + n) * 86_400_000);
  const name = (n: number) =>
    at(n).toLocaleDateString('en-GB', {
      weekday: 'long',
      timeZone: 'Asia/Karachi',
    });
  await page.getByRole('button', { name: 'Add a lesson', exact: true }).click();
  await page.getByLabel('Student', { exact: true }).fill('Zoya');
  await page
    .getByLabel('Date', { exact: true })
    .fill(at(0).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }));
  await page.getByLabel('Time', { exact: true }).fill('17:00');
  await page.getByLabel('Repeat').selectOption('4');
  await expect(page.getByLabel(name(0), { exact: true })).toBeChecked();
  for (const n of [4, 2])
    await page.getByLabel(name(n), { exact: true }).check();
  // Another first day keeps the other days as they were chosen.
  const date = page.getByLabel('Date', { exact: true });
  const first = await date.inputValue();
  await date.fill(
    at(1).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' })
  );
  for (const n of [1, 2, 4])
    await expect(page.getByLabel(name(n), { exact: true })).toBeChecked();
  await expect(page.getByLabel(name(0), { exact: true })).not.toBeChecked();
  await date.fill('');
  await date.fill(first);
  for (const n of [0, 2, 4])
    await expect(page.getByLabel(name(n), { exact: true })).toBeChecked();
  await page.getByLabel('Already paid').check();
  await page.getByRole('button', { name: 'Add 12 lessons' }).click();
  const last = at(25).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Karachi',
  });
  await expect(
    page.getByText(`12 lessons added for Zoya, the last on ${last}`)
  ).toBeVisible();
  await page.goto('/app/#students');
  await expect(page.locator('.person', { hasText: 'Zoya' })).toContainText(
    '12 lessons'
  );
});

// Browsers in tests have no push service, so this plays its part.
const pushService = (p256dh: string) => {
  let asked = false;
  Object.defineProperty(Notification, 'permission', {
    get: () => (asked || sessionStorage.push ? 'granted' : 'default'),
  });
  Notification.requestPermission = async () => {
    asked = true;
    return 'granted';
  };
  const bytes = (key: string) =>
    Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
      c.charCodeAt(0)
    ).buffer;
  const subscription = () => ({
    endpoint: sessionStorage.push,
    options: { applicationServerKey: bytes(sessionStorage.pushKey) },
    toJSON: () => ({
      endpoint: sessionStorage.push,
      keys: { p256dh, auth: 'a'.repeat(22) },
    }),
    unsubscribe: async () => {
      sessionStorage.removeItem('push');
      return true;
    },
  });
  Object.assign(PushManager.prototype, {
    subscribe: async (o: { applicationServerKey: string }) => {
      sessionStorage.pushKey = o.applicationServerKey;
      sessionStorage.push = `https://fcm.googleapis.com/fcm/send/test-${crypto.randomUUID()}`;
      return subscription();
    },
    getSubscription: async () => (sessionStorage.push ? subscription() : null),
  });
};

test('a tutor turns notifications on, and logging out turns them off', async ({
  page,
}) => {
  const calls: string[] = [];
  page.on('response', (r) => {
    const method = r.request().method();
    if (r.url().endsWith('/api/coach/push') && method !== 'OPTIONS')
      calls.push(`${method} ${r.status()}`);
  });
  const device = () => page.evaluate(() => sessionStorage.push as string);
  const heard = async (...news: string[]) => {
    await expect.poll(() => calls).toEqual(news);
    calls.length = 0;
  };
  const pair = createECDH('prime256v1');
  await page.addInitScript(
    pushService,
    pair.generateKeys().toString('base64url')
  );
  await makeCoach(page);
  await expect(page.getByText('No lessons yet.')).toBeVisible();
  await expect(page.locator('.tiles')).toHaveCount(0);
  await page.getByRole('button', { name: 'Turn on notifications' }).click();
  await expect(page.locator('.offer')).toHaveCount(0);
  await heard('GET 200', 'POST 204');
  const first = await device();

  // The API hears of this device again each time the app opens.
  await page.reload();
  await heard('GET 200', 'POST 204');
  expect(await device()).toBe(first);

  // A subscription for an older key is replaced.
  await page.evaluate(() => (sessionStorage.pushKey = 'B'.repeat(87)));
  await page.goto('/app/#settings');
  await page.reload();
  await heard('GET 200', 'POST 204');
  expect(await device()).not.toBe(first);

  // A new password forgets every device. The one in use comes back at once.
  await page.getByRole('button', { name: 'Change the password' }).click();
  await page.getByLabel('Your current password').fill(PASSWORD);
  await page.getByLabel(/^New password/).fill('another-one-2');
  await page.getByRole('button', { name: 'Change the password' }).click();
  await heard('GET 200', 'POST 204');

  await expect(page.getByText('This device tells you when')).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await expect(page).toHaveURL(/login/);
  await heard('DELETE 204');
  expect(await device()).toBeUndefined();
});

test('an iPhone is told to add the app to the Home Screen first', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'iPhone' });
    Reflect.deleteProperty(window, 'PushManager');
  });
  await makeCoach(page);
  await expect(page.getByText('Add to Home Screen')).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.reload();
  await expect(page.getByText('No lessons yet.')).toBeVisible();
  await expect(page.getByText('Add to Home Screen')).toHaveCount(0);
  await page.goto('/app/#settings');
  await expect(page.getByText('Add to Home Screen')).toBeVisible();
});

test('a push message shows the lesson and opens only our own pages', async ({
  page,
  context,
}) => {
  await page.goto('/login/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  const worker = context.serviceWorkers()[0];
  const shown = await worker.evaluate(async () => {
    const sw = self as unknown as {
      registration: { showNotification: unknown };
      clients: { openWindow: unknown };
      dispatchEvent: (e: Event) => void;
    };
    const seen: unknown[] = [];
    sw.registration.showNotification = async (
      title: string,
      { body, tag }: { body: string; tag?: string }
    ) => seen.push([title, body, tag]);
    sw.clients.openWindow = async (url: string) => seen.push(url);
    const push = (data: string) =>
      sw.dispatchEvent(
        Object.assign(new Event('push'), {
          data: { json: () => JSON.parse(data) },
          waitUntil: () => {},
        })
      );
    const tap = (url?: string) =>
      sw.dispatchEvent(
        Object.assign(new Event('notificationclick'), {
          notification: { close: () => {}, data: { url } },
          waitUntil: () => {},
        })
      );
    push('{"title":"New booking","body":"Sana, Maths","tag":"b1"}');
    push('not json');
    tap('/app/#students');
    tap('https://example.com/app/');
    await new Promise((done) => setTimeout(done, 300));
    return seen;
  });
  const { origin } = new URL(page.url());
  expect(shown).toEqual([
    ['New booking', 'Sana, Maths', 'b1'],
    ['NexusHQ', 'Something changed on your calendar.', undefined],
    `${origin}/app/#students`,
    origin,
  ]);
});
