# NexusHQ

A booking page for tutors and coaches who are paid by bank transfer, JazzCash or Easypaisa.

Most booking tools take payment through Stripe or PayPal. Here a client picks a time, pays the coach directly and types in the transaction ID. The time stays pencilled in until the coach confirms the money arrived.

## What works

- A public booking page for each coach, with times in the visitor's own time zone
- Holds that end by themselves when nobody pays
- A list of payments to check, and a week view: pencil for held, ink for paid
- A private note on each booking
- WhatsApp and Google Calendar links

Not built yet: email, password reset, reminders, calendar sync and moving a booking to another time.

## Stack

Astro 6 with React 19 for the parts that react, Tailwind CSS 4, TypeScript. It talks to the API in [nexushq-backend](https://github.com/fardanahmed/nexushq-backend). Public pages are static. A coach's booking page is built on request, so a shared link shows their name.

## Run it

Put both repositories next to each other, then:

```bash
# in nexushq-backend: the API with a throwaway database and a demo coach
pnpm install && pnpm dev:memory

# in nexushq
pnpm install
cp .env.example .env.local
pnpm dev
```

Open `http://localhost:4321/book/demo-tutor/` to book. The demo coach's sign-in is in `tests/dev-server.ts` of the API.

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
