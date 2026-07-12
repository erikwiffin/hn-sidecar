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
  RxDB + Dexie database (`src/db/`), polls the
  [HN Firebase API](https://github.com/HackerNews/API) on a `chrome.alarms`
  schedule, records new replies, and maintains the unread badge.
- **Content script** (`src/content/content.ts`) injects the follow links and
  talks to the service worker via `chrome.runtime` messages
  (`src/messages.ts`).
- **Side panel** (`src/sidepanel/`) is a React app that connects to the service
  worker over a long-lived port and renders live updates.

Data is stored with [RxDB](https://rxdb.info/) using the Dexie (IndexedDB)
storage adapter. Schema versions and `migrationStrategies` live in
`src/db/schemas.ts` and `src/db/migrations.ts`.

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
├── src/
│   ├── background/
│   │   └── background.ts       # Service worker: DB owner, poller, badge, router
│   ├── content/
│   │   ├── content.ts          # Follow/unfollow injection on HN
│   │   └── hn.css              # Custom HN stylesheet
│   ├── db/
│   │   ├── database.ts         # RxDB database (Dexie storage)
│   │   ├── schemas.ts          # Collection schemas + types
│   │   └── migrations.ts       # Migration strategies (tracked in git)
│   ├── sidepanel/
│   │   ├── sidepanel.html      # Side panel entry
│   │   ├── sidepanel.tsx       # Mount
│   │   ├── App.tsx             # Updates / Following / Settings UI
│   │   ├── usePort.ts          # Side-panel ↔ service-worker port hook
│   │   └── sidepanel.css       # Tailwind v4 + DaisyUI
│   ├── hn-api.ts               # HN Firebase API client
│   └── messages.ts             # Shared message contract
└── public/                    # Icons
```

## Debugging

- **Service worker**: `chrome://extensions` → HN Sidecar → "Inspect views:
  service worker".
- **Content script**: open DevTools on `news.ycombinator.com` → Console.
- **Side panel**: right-click inside the panel → Inspect.
