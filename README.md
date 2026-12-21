# Sublimatio

Ephemeral payload buffer for moving images and text between a desktop and a
paired phone on the same local network. Every payload carries a live TTL
countdown and is permanently removed from the buffer when it expires.

Stack: React 18, Vite, Tailwind v4 and shadcn-style components in the repo
root. `backend/` holds NestJS 12, Prisma 6 and PostgreSQL. Socket.IO runs the
pairing gateway, and JWT auth carries scopes.

## How to run

### 1. Prerequisites

- Bun 1.4+
- Node 22+ (backend tests run on Jest)
- PostgreSQL, local or Neon
- A phone on the same Wi-Fi network as the desktop, for pairing

### 2. Install

From the repo root:

```bash
bun install
cd backend && bun install && bunx prisma generate && bunx prisma migrate deploy && cd ..
```

### 3. Configure env files

Copy the examples and fill in the values:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

Root `.env`:

- `VITE_API_URL` - backend base URL, default `http://localhost:3000`. Vite
  inlines `VITE_*` at build time.

`backend/.env`:

- `DATABASE_URL` - PostgreSQL connection string used by Prisma at runtime.
- `DIRECT_URL` - direct, non-pooled connection string for `prisma migrate`.
- `JWT_SECRET` - signing secret for desktop and mobile tokens.
- `CORS_ORIGIN` - comma-separated allowed frontend origins, for example
  `http://localhost:5173`.
- `GROQ_API_KEY` - optional, server-side key for `POST /ai/payload-draft`.
- `GROQ_MODEL` - optional, overrides the default `openai/gpt-oss-120b`.
- `PORT` - optional locally (default 3000). The host injects it on deploy.

Never commit real secrets.

### 4. Start the backend and frontend

Open two terminals in the repo root.

Terminal 1, NestJS API on port 3000 (watch mode):

```bash
bun run backend
```

Terminal 2, Vite on port 5173:

```bash
bun run dev -- --host 0.0.0.0
```

`--host 0.0.0.0` exposes Vite on the LAN so the phone can open the QR URL.
Without it Vite listens on localhost only.

### 5. Open the app and pair a phone

1. Open `http://localhost:5173` on the desktop and register an account (or
   log in). Registration signs the desktop into `/dashboard`.
2. Go to `/connect`. The page creates a pairing session and shows a QR code
   for `http://<lanIp>:5173/client?pair=<code>`.
3. Scan the QR with a phone on the same Wi-Fi network, or open the shown URL
   on the phone. The phone exchanges the code for a 2 hour mobile token and
   opens `/client` without an account login.
4. Send an image or text from the phone. The desktop dashboard updates live
   and the phone appears on `/devices`.

### 6. Build and preview

```bash
bun run build
bun run build:backend
bun run preview
```

### 7. Tests

```bash
bun run test                     # Vitest frontend: 28 passed
cd backend && bun run test       # Jest backend: 59 passed (mocked, no DB required)
```

### 8. Troubleshooting

- Database unreachable: check `DATABASE_URL` and `DIRECT_URL`, confirm the
  local server or Neon project is active, and run `bunx prisma migrate status`
  in `backend/`.
- Phone cannot open the LAN URL: confirm both devices share the same subnet,
  Vite was started with `--host 0.0.0.0`, and the host firewall allows ports
  5173 and 3000.
- AI endpoint returns 503: `GROQ_API_KEY` is missing in `backend/.env`.
- Pairing code rejected as expired: codes last 10 minutes. Reload `/connect`
  for a fresh code.

## Roles and scopes

- Desktop dashboard: read-only. It can view payloads, inspect details, copy
  text and download content. It cannot send, edit, delete or pin.
- Mobile phone: send-only. It pairs with a 6 character code without an account
  login and can send `image` and `text` payloads.
- Scopes are enforced server-side. Desktop tokens can read payloads and manage
  pairing, while mobile tokens can only send payloads. `PATCH` and `DELETE` on
  payloads are forbidden for every scope, so payloads leave the buffer only by
  TTL expiry.

## Phone pairing (LAN)

Pairing steps are above. Details:

- The 6 character code is single-session and expires after 10 minutes unless
  the phone connects. An expired code returns `Kode pairing sudah kedaluwarsa.`
- After pairing, the phone holds a 2 hour mobile token and joins the Socket.IO
  gateway on the backend port. Over the socket it emits `phone:join` and
  `phone:send`. The dashboard listens on `payload:new` and `devices:update`.
- If the socket is unavailable, the phone falls back to `POST /payloads` with
  its mobile token.
- Image uploads accept PNG, JPEG, WebP and GIF up to 10 MB.

## Pages

| Route | Purpose |
|---|---|
| `/` | Desktop login and registration |
| `/dashboard` | Read-only payload buffer with search, filter, sort, TTL countdown and inspect modal |
| `/connect` | Pairing QR code and LAN URL |
| `/devices` | Paired phones with role, IP, payload count and online state |
| `/client` | Phone send view (desktop sessions redirect to `/dashboard`) |

## Tests

```bash
bun run test                     # Vitest frontend (28 tests, src/utils/payload.test.js)
cd backend && bun run test       # Jest backend (59 tests across 10 suites, mocked, no DB required)
```

## Structure

- `src/components/` - dashboard, list, toolbar, devices, client, connect, modals
- `src/api/` - REST client and Socket.IO helper
- `src/utils/payload.js` - pure payload helpers (filter, sort, TTL formatting, ticking)
- `backend/src/pairing/` - pairing sessions, LAN info, Socket.IO gateway
- `backend/src/auth/` - JWT auth, scopes, guards, throttled login
- `backend/src/payloads/` - payload REST endpoints and Prisma service
- `backend/src/ai/` - optional AI payload draft endpoint and normalizer
- `backend/prisma/migrations/` - Prisma migration history
- `docs/screenshots/` - captured UI and API evidence screenshots
- `docs/AI_DESIGN.md`, `docs/AI_REPORT.md` - AI draft endpoint design and security report

## AI draft endpoint (optional)

`POST /ai/payload-draft` is backend-only and requires a desktop JWT. It turns
free text into a validated payload draft and does not save anything. The Groq
key stays server-side in `GROQ_API_KEY`. The frontend has no AI draft form.

## Performance

The search input is debounced (250 ms) before filtering, and the payload list
renders 5 cards first with a Load more button that adds 10 at a time.

## Testing & Performance (Week 12)

```bash
bun run test                 # Vitest frontend: 28 passed
cd backend && bun run test   # Jest backend: 59 passed
bun run build
bun run build:backend
```

Lighthouse on the production preview (`bun run preview`, authenticated session):

| Mode | Before | After |
|---|---|---|
| Mobile | 0.92 | 0.93 |
| Desktop | 1.00 | 1.00 |

Screenshots in `docs/screenshots/`:

- `perf-01-tests.png` - `bun run test`, 28 passed
- `perf-02-lighthouse-mobile-before.png`, `perf-03-lighthouse-mobile-after.png`
- `perf-04-lighthouse-desktop-before.png`, `perf-05-lighthouse-desktop-after.png`
- `perf-06-dashboard-desktop.png`, `perf-07-dashboard-mobile.png`
- `perf-08-load-more.png` - "Load more (N remaining)" button
