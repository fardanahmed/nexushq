# NexusHQ

[![CI](https://github.com/fardanahmed/nexushq/actions/workflows/ci.yml/badge.svg)](https://github.com/fardanahmed/nexushq/actions/workflows/ci.yml)

Booking pages for tutors and coaches who are paid by bank transfer, JazzCash or Easypaisa.

This repository is the site: Astro, React, TypeScript. The server is in [nexushq-backend](https://github.com/fardanahmed/nexushq-backend): Express, MongoDB.

**[Look around in a test account](https://www.nexushq.tech/try/)** (no name, no email, deleted after a day)

![The tutor's first screen: a payment to check with its transaction ID, two monthly fees to collect, and what was paid this month](.github/home.png)

A booking tool that expects a card payment doesn't fit a tutor who is paid by bank transfer. Here the student picks a time, pays the tutor directly and types in the transaction ID. The time is held until the tutor says the money is there. NexusHQ never touches the money.

It has been online since December 2026. No tutor uses it yet.

## What works

- **A booking page for each tutor.** Three steps to set up: lessons, hours, payment details. Students see times in their own time zone.
- **Held times.** A hold ends by itself when nobody pays.
- **Monthly fees.** Who has not paid this month, and a WhatsApp reminder that is already written. A parent with two children gets one.
- **Receipts** as a picture for WhatsApp, also for a tutor without an account.
- **Students abroad.** A weekly lesson can follow the clock in London, a fee can be in pounds.
- **A calendar.** Add lessons (also weekly, on several days), move them, cancel them, take days off.
- **Missed lessons.** "Did not come" keeps the count of the month right. Moving the lesson makes it the make-up lesson.
- **The tutor's own calendar.** A private link shows the lessons in Google Calendar or on a phone.
- **Notifications** on the tutor's phone when someone books, pays or cancels. Web Push, no app store.
- **A first screen that says what to do.** Payments to check, fees to collect, next lessons, page visits.
- **A test account.** A visitor can press everything with made-up students, without signing up.

Not built yet: email, and reading the tutor's own calendar. A forgotten password is replaced with a recovery code from the sign-up.

## How it is checked

- More than 50 browser tests go through sign-up, booking, payment and every screen of the app, on wide and narrow screens and with letters at 200 %, with an accessibility scan. 19 unit tests cover fees, dates, messages, receipts and the download.
- Only the site's own scripts may run in the browser. A daily check on the live site plants another one and expects it to be refused.
- One test holds the page's script back, like a slow phone does, and checks that an early tap still counts.
- Once a day a check on the live site opens a test account, books a lesson and confirms the payment.
- When the connection breaks after a lesson was booked, the student presses the button again and gets the same booking. A browser test cuts the connection at that moment.
- Double booking is stopped by the database. That part is in the [API](https://github.com/fardanahmed/nexushq-backend), and I wrote about it in [Six people, one slot](https://fardanahmed.github.io/writing/six-people-one-slot/).

## Built with

Astro 7, React 19 for the parts that react, Tailwind CSS 4 and TypeScript. Public pages are static. A tutor's booking page is built on request, so a shared link shows their name. Page views are counted with Vercel Web Analytics, which sets no cookies. A student's own booking page is left out, because its address is private.

## Run it

Put both repositories next to each other, then:

```bash
# in nexushq-backend: the API with a throwaway database and a demo tutor
pnpm install && pnpm dev:memory

# in nexushq
pnpm install
cp .env.example .env.local
pnpm dev
```

Open `http://localhost:4321/book/demo-tutor/` to book. The demo tutor's sign-in is in `tests/dev-server.ts` of the API. `PUBLIC_BACKEND_API_URL` is the address of the API and is needed at build time.

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | Types, also in the Astro files |
| `pnpm lint`, `pnpm format:check` | Style |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Browser tests. It starts both apps. Set `NEXUSHQ_API_PORT` to use another port than 5000, `NEXUSHQ_BACKEND_DIR` if the API is not in `../nexushq-backend`, and `PLAYWRIGHT_CHANNEL=chrome` to use the Chrome you have. |
| `pnpm build` | Production build |

The pre-commit hook runs the style and type checks and the browser tests.
