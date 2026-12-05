# MyStash 💰 — pocket money tracker

A pocket money app for a kid or teen, in **English and Danish**. Make tasks with a reward, tap a task each time it's done, then pay out to reset everything to zero.

- **Tasks** with an emoji, a name and a reward per completion. Tap a tile to log one completion; the minus button undoes one.
- **Balance** card: unpaid total, tasks done, and everything ever paid out.
- **Pay out**: shows a breakdown, saves a payout record, resets all tasks to zero.
- **Payout history**, with delete.
- **Currency** (DKK, EUR, USD, GBP, SEK, NOK, CAD, AUD), saved for the whole family.
- **Language** (Dansk / English), picked automatically from the browser and switchable per device.
- **Login** with a parent password, and optionally a child password (kid mode: can only tap tasks done and undo).
- **Backups**: download everything as JSON from the menu, or copy the database file.
- Installable on a phone's home screen (web app manifest + icons).

Deploying it? See **[DEPLOY.md](DEPLOY.md)**.

## What changed from the original version

| | Before | Now |
|---|---|---|
| Access | Anyone with the link could see and change everything | Parent password required; optional child password with limited rights |
| Hosting | Tied to the Vibecode platform (proxy, plugins, CORS list) | One standard Docker container; runs anywhere |
| Pieces | Separate frontend and backend servers, Prisma | One server serves the app and the API; built-in SQLite, no ORM |
| Currency | Saved per browser (devices could disagree) | Saved on the server, same everywhere; DKK by default |
| Language | Always started in English | Follows the browser (Danish browsers get Danish) |
| Amounts | "2.5" shown when editing; "1.000,50" rejected | Shown as "2,50" in Danish; Danish and English number formats both accepted |
| Fonts | Loaded from Google Fonts | Bundled with the app (no third-party requests; GDPR-friendly) |
| Security | — | Signed HttpOnly cookie, login rate limiting, cross-site request blocking, strict security headers |
| Size | ~50 unused UI components and packages | Only what the app uses |
| Tests | — | API tests (`cd server && bun test`) |

Your old data still works: the database tables are unchanged, so the old `backend/prisma/dev.db` file can be used directly (see DEPLOY.md, "Bring over your existing data").

## Project layout

```
server/   Bun + Hono API, SQLite (bun:sqlite). Also serves the built web app.
  src/app.ts      all routes
  src/auth.ts     passwords, login cookie, rate limiting
  src/db.ts       database schema
  src/types.ts    API types shared with the web app
  test/           API tests
web/      React + Vite + Tailwind + Framer Motion
  src/pages/      Login and main screen
  src/components/stash/   app components
  src/lib/i18n.ts         all English and Danish text
Dockerfile, docker-compose.yml, fly.toml, Caddyfile   deployment
```

## Run it locally

You need [Bun](https://bun.sh) (version 1.1 or newer).

```bash
# terminal 1: the API on http://localhost:3000
cd server
bun install
bun run dev            # no password set = login switched off (development only)

# terminal 2: the web app on http://localhost:8000 (forwards /api to the server)
cd web
bun install
bun run dev
```

To try the login screen locally: `PARENT_PASSWORD=secret123 CHILD_PASSWORD=kid123 bun run dev` in `server/`.

Checks: `cd server && bun test && bun run typecheck`, and `cd web && bun run typecheck && bun run build`.

## API

All responses are `{ "data": ... }` or `{ "error": { "code", "message" } }`. Money is in cents (øre).

| Method | Path | Who | |
|---|---|---|---|
| GET | `/health` | anyone | health check |
| GET | `/api/session` | anyone | am I logged in, and as whom |
| POST | `/api/login` `{password}` / `/api/logout` | anyone | |
| GET | `/api/dashboard` | parent, child | tasks, balance, payouts, currency |
| POST | `/api/tasks/:id/complete`, `/api/tasks/:id/undo` | parent, child | |
| POST / PATCH / DELETE | `/api/tasks`, `/api/tasks/:id` | parent | delete archives the task |
| POST | `/api/payout` | parent | |
| DELETE | `/api/payouts/:id` | parent | |
| PUT | `/api/settings` `{currency}` | parent | |
| GET | `/api/export` | parent | JSON backup download |
