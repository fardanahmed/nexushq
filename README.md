# NexusHQ

A booking page for tutors and coaches who are paid by bank transfer, JazzCash or Easypaisa.

Most booking tools take payment through Stripe or PayPal. Here a student picks a time, pays the tutor directly and types in the transaction ID. The time is held until the tutor confirms the money arrived.

## What works

- Sign-up, then a three-step setup: lessons, hours, payment details
- A public booking page for each tutor, with times in the visitor's own time zone
- Holds that end by themselves when nobody pays
- A home screen with payments to check, money received, bookings and page visits
- A calendar where the tutor adds lessons (also weekly), moves them and cancels them
- Days off, a private note on each lesson, WhatsApp and Google Calendar links
- Password change and account deletion

Page views on the public site are counted with Vercel Web Analytics, which sets no cookies. A student's own booking page is left out, because its address is private.

Not built yet: email, password reset, reminders and calendar sync.

## Stack

Astro 6 with React 19 for the parts that react, Tailwind CSS 4, TypeScript. It talks to the API in [nexushq-backend](https://github.com/fardanahmed/nexushq-backend). Public pages are static. A tutor's booking page is built on request, so a shared link shows their name.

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

Open `http://localhost:4321/book/demo-tutor/` to book. The demo tutor's sign-in is in `tests/dev-server.ts` of the API.

`PUBLIC_BACKEND_API_URL` is the address of the API. It is needed at build time.

---

## Git & PR Workflow Guidelines

The workflow this repo uses:

`Feature branch → Conventional Commits → Pull request`

- **Branch Naming:** `feat/`, `fix/`, `chore/`, `refactor/`, `security/`, `docs/`
- **Conventional Commits:** `feat:`, `fix:`, `chore:`, `docs:`, `security:`, `refactor:`
- **Before merge:** the pre-commit hook (lint, type check, end-to-end tests) and CI must pass.

---

## Quality Assurance & Testing

- **Typecheck & Astro Check:** `pnpm typecheck`
- **Linter & Formatting:** `pnpm lint` / `pnpm format:check`
- **Unit Tests:** `pnpm test`
- **Production Build:** `pnpm build`
- **End-to-End Tests:** `pnpm test:e2e` starts both apps. Set `NEXUSHQ_BACKEND_DIR` if the API is not in `../nexushq-backend`, and `PLAYWRIGHT_CHANNEL=chrome` to use the Chrome you have.
