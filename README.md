# Sublimatio

Ephemeral payload buffer for moving files, links, and text snippets between
devices. Every payload carries a live TTL countdown and is permanently removed
from the buffer when it expires. The frontend is React + Vite, the backend is
NestJS with Prisma/PostgreSQL.

## Requirements

- Bun 1.4+
- Node 22+ (backend tests on Jest)
- PostgreSQL for the backend API (the dashboard falls back to local seed data
  when the API is unreachable)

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

## Tests

```bash
bun run test                     # Vitest frontend
cd backend && bun run test       # Jest backend (mocked, no DB required)
```

## Structure

- `src/utils/payload.js` - pure payload helpers (filter, sort, TTL formatting, ticking)
- `src/components/` - dashboard, list, toolbar, forms, modals
- `backend/` - NestJS auth, payload CRUD, AI draft endpoint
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
