# HN Sidecar

A Chrome extension (Manifest V3) that improves the experience of reading
[Hacker News](https://news.ycombinator.com/). Follow stories and comments, get
new replies collected in a side panel, and see an unread badge on the toolbar
icon.

## Features

- **Custom Hacker News stylesheet** — a wider, more readable layout injected on
  `news.ycombinator.com` (`src/content/hn.css`).
- **Follow / unfollow** — a `follow` link is added next to every story (front
  page and item pages) and every comment. Followed items are tracked in a local
  database owned by the service worker.
- **Updates side panel** — lists new comments/replies to the things you follow,
  grouped by item, with read/new tracking and a **Mark unread** button per
  update.
- **Unread badge** — the toolbar icon shows a badge with the number of unread
  updates.
- **Settings** — set your Hacker News username and the poll interval, trigger an
  immediate check, and reset the local database. (The public HN API is
  read-only and needs no API key.)

Clicking the toolbar icon opens the side panel directly — there is no popup.

## How it works

- **Service worker** (`src/background/background.ts`) owns the single
  RxDB + Dexie database (`src/background/db/`), polls the
  [HN Firebase API](https://github.com/HackerNews/API) on a `chrome.alarms`
  schedule, records new replies, and maintains the unread badge.
- **Content script** (`src/content/content.ts`) injects the follow links and
  talks to the service worker via `chrome.runtime` messages
  (`src/shared/messages.ts`).
- **Side panel** (`src/sidepanel/`) is a React app that connects to the service
  worker over a long-lived port and renders live updates.

The code is split into four trees — `background`, `content`, `sidepanel`, and
`shared` — where `shared` (the message contract, schemas, and HN API client) is
a dependency-free leaf and each of the other three may import only from itself
and `shared`. These boundaries are enforced by `eslint-plugin-boundaries` in
`eslint.config.js`.

Data is stored with [RxDB](https://rxdb.info/) using the Dexie (IndexedDB)
storage adapter. Schema versions live in `src/shared/schemas.ts` and their
`migrationStrategies` in `src/background/db/migrations.ts`.

## Requirements

- Node.js 18+
- Google Chrome

## Getting started

```bash
npm install
npm run generate-icons   # optional — regenerates public/icon*.png
npm run dev              # watch mode — rebuilds dist/ on every change
```

Then load the extension in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the `dist/` folder

After changes in watch mode, `dist/` updates automatically — click the refresh
icon on the extension card to reload it.

For a one-off production build:

```bash
npm run build
```

## Project structure

```
hn-sidecar/
├── manifest.json              # MV3 manifest (source of truth for CRXJS)
├── vite.config.ts             # Vite + CRXJS + Tailwind v4
├── eslint.config.js           # Flat config; enforces src/ folder boundaries
├── scripts/
│   └── generate-icons.mjs     # Regenerates public/icon*.png
├── src/
│   ├── background/            # Service worker tree
│   │   ├── background.ts       # DB owner, poller, badge, message router
│   │   └── db/
│   │       ├── database.ts     # RxDB database (Dexie storage)
│   │       └── migrations.ts   # Migration strategies (tracked in git)
│   ├── content/
│   │   ├── content.ts          # Follow/unfollow injection on HN
│   │   └── hn.css              # Custom HN stylesheet
│   ├── shared/               # Dependency-free leaf, importable by any tree
│   │   ├── schemas.ts          # Collection schemas + types
│   │   ├── hn-api.ts           # HN Firebase API client
│   │   └── messages.ts         # Shared message contract
│   └── sidepanel/            # React app
│       ├── sidepanel.html      # Side panel entry
│       ├── sidepanel.tsx       # Mount
│       ├── App.tsx             # Tab shell (Updates / Following / Settings)
│       ├── components/         # UpdatesView, FollowsView, SettingsView
│       ├── hooks/
│       │   └── usePort.ts      # Side-panel ↔ service-worker port hook
│       ├── lib/
│       │   └── format.ts       # Formatting helpers
│       └── sidepanel.css       # Tailwind v4 + DaisyUI
└── public/                    # Icons
```

## Debugging

- **Service worker**: `chrome://extensions` → HN Sidecar → "Inspect views:
  service worker".
- **Content script**: open DevTools on `news.ycombinator.com` → Console.
- **Side panel**: right-click inside the panel → Inspect.
