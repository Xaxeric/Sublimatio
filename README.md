# Sublimatio

Ephemeral payload buffer for moving images and text between a desktop and a
paired phone on the same local network. Every payload carries a live TTL
countdown and is permanently removed from the buffer when it expires. The
frontend is React + Vite, the backend is NestJS with Prisma/PostgreSQL and a
Socket.IO pairing gateway.

## Requirements

- Bun 1.4+
- Node 22+ (backend tests on Jest)
- PostgreSQL for the backend API (the dashboard requires the API; there is no
  local mock payload data)

## Run

```bash
bun install
bun run dev        # Vite frontend on http://localhost:5173
bun run backend    # NestJS API on http://localhost:3000 (watch mode)
```

Build and preview:

```bash
bun run build
bun run preview
bun run build:backend
```

## Phone pairing (LAN)

1. Open `http://localhost:5173/connect` on the desktop and scan the QR code
   with a phone on the same Wi-Fi network (or open the shown LAN URL).
2. The phone exchanges the 6 character pairing code for a 2 hour mobile token
   and joins the Socket.IO gateway at `http://<lanIp>:3000`.
3. The phone can send image and text payloads; the desktop dashboard receives
   them live and is read-only. Paired devices appear on `/devices`.

If the LAN URL does not open on the phone, check that both devices share the
same subnet and that the host firewall allows ports 5173 and 3000.

Scopes are enforced server-side: desktop tokens can read payloads and manage
pairing; mobile tokens can only send payloads. PATCH and DELETE on payloads are
forbidden for both.

## Tests

```bash
bun run test                     # Vitest frontend
cd backend && bun run test       # Jest backend (mocked, no DB required)
```

## Structure

- `src/utils/payload.js` - pure payload helpers (filter, sort, TTL formatting, ticking)
- `src/components/` - dashboard, list, toolbar, devices, client, connect, modals
- `src/api/` - REST client and Socket.IO helper
- `backend/` - NestJS auth with scopes, pairing gateway, payload CRUD, AI draft endpoint
- `docs/screenshots/` - captured UI and API evidence screenshots
- `docs/AI_DESIGN.md`, `docs/AI_REPORT.md` - AI draft endpoint design and security report

## Performance

The search input is debounced (250 ms) before filtering, and the payload list
renders 5 cards first with a Load more button that adds 10 at a time.

## Testing & Performance (Week 12)

```bash
bun run test        # Vitest frontend: 28 passed (src/utils/payload.test.js)
cd backend && bun run test   # Jest backend: 48 passed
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
