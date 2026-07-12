// Service worker (Manifest V3). Owns the RxDB/Dexie database and is the single
// source of truth. The content script and side panel talk to it via messages.

import type { Subscription } from 'rxjs';
import { getDB, resetDB, type HnDatabase } from '../db/database';
import { SETTINGS_ID, type Settings } from '../db/schemas';
import { fetchItem, toSnippet } from '../hn-api';
import {
  SIDEPANEL_PORT,
  type RuntimeRequest,
  type QueryFollowedResponse,
  type ToggleFollowResponse,
  type PanelMessage,
  type PanelPush,
  type FollowMeta,
} from '../messages';

const LOG = '[HN Sidecar]';
const POLL_ALARM = 'hn-poll';
const BADGE_COLOR = '#ff6600';
const DEFAULT_POLL_MINUTES = 15;

// --- Settings ---------------------------------------------------------------

async function getSettings(db: HnDatabase): Promise<Settings> {
  const existing = await db.settings.findOne(SETTINGS_ID).exec();
  if (existing) return existing.toJSON() as Settings;
  const seed: Settings = {
    id: SETTINGS_ID,
    hnUsername: '',
    pollIntervalMinutes: DEFAULT_POLL_MINUTES,
  };
  await db.settings.insert(seed);
  return seed;
}

async function saveSettings(
  db: HnDatabase,
  patch: Partial<Omit<Settings, 'id'>>,
): Promise<Settings> {
  const current = await getSettings(db);
  const next: Settings = { ...current, ...patch, id: SETTINGS_ID };
  await db.settings.upsert(next);
  if (
    patch.pollIntervalMinutes != null &&
    patch.pollIntervalMinutes !== current.pollIntervalMinutes
  ) {
    await scheduleAlarm(next.pollIntervalMinutes);
  }
  return next;
}

async function scheduleAlarm(minutes: number) {
  const periodInMinutes = Math.max(1, Math.round(minutes) || DEFAULT_POLL_MINUTES);
  await chrome.alarms.clear(POLL_ALARM);
  await chrome.alarms.create(POLL_ALARM, { periodInMinutes });
}

// --- Badge ------------------------------------------------------------------

async function setBadge(count: number) {
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
  await chrome.action.setBadgeText({
    text: count > 0 ? String(Math.min(count, 999)) : '',
  });
}

let badgeSub: Subscription | null = null;
async function watchBadge() {
  if (badgeSub) return;
  const db = await getDB();
  badgeSub = db.updates
    .count({ selector: { read: false } })
    .$.subscribe((count) => {
      void setBadge(count);
    });
}

// --- Follow / unfollow ------------------------------------------------------

async function toggleFollow(id: string, meta: FollowMeta): Promise<boolean> {
  const db = await getDB();
  const existing = await db.follows.findOne(id).exec();
  if (existing) {
    await existing.remove();
    // Detected updates for an unfollowed item are no longer interesting.
    await db.updates.find({ selector: { followId: id } }).remove();
    return false;
  }

  // Seed the poll baseline from the live item so the first poll doesn't flag
  // every pre-existing comment as "new".
  const item = await fetchItem(id);
  const kids = (item?.kids ?? []).map(String);
  await db.follows.insert({
    id,
    type: meta.type,
    by: meta.by || item?.by || '',
    snippet: meta.snippet || toSnippet(item?.title ?? item?.text) || '',
    followedAt: Date.now(),
    lastKnownKids: kids,
    lastKnownDescendants: item?.descendants ?? 0,
    lastCheckedAt: Date.now(),
  });
  return true;
}

// --- Polling ----------------------------------------------------------------

let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  try {
    const db = await getDB();
    const follows = await db.follows.find().exec();
    for (const follow of follows) {
      const item = await fetchItem(follow.id);
      const now = Date.now();
      if (!item) {
        await follow.incrementalPatch({ lastCheckedAt: now });
        continue;
      }
      const newKids = (item.kids ?? []).map(String);
      const known = new Set(follow.lastKnownKids);
      const added = newKids.filter((kid) => !known.has(kid));

      for (const kidId of added) {
        const existing = await db.updates.findOne(kidId).exec();
        if (existing) continue;
        const child = await fetchItem(kidId);
        if (!child || child.deleted || child.dead) continue;
        await db.updates.insert({
          id: kidId,
          followId: follow.id,
          by: child.by ?? '',
          textSnippet: toSnippet(child.text),
          time: child.time ?? 0,
          read: false,
          createdAt: now,
        });
      }

      await follow.incrementalPatch({
        lastKnownKids: newKids,
        lastKnownDescendants: item.descendants ?? follow.lastKnownDescendants,
        lastCheckedAt: now,
      });
    }
  } catch (err) {
    console.error(`${LOG} poll failed`, err);
  } finally {
    polling = false;
  }
}

// --- Side-panel port --------------------------------------------------------

function handlePanelPort(port: chrome.runtime.Port) {
  const subs: Subscription[] = [];
  const send = (msg: PanelPush) => {
    try {
      port.postMessage(msg);
    } catch {
      /* port closed */
    }
  };

  const start = async () => {
    const db = await getDB();
    subs.push(
      db.follows.find().$.subscribe((docs) =>
        send({ type: 'FOLLOWS', items: docs.map((d) => d.toJSON() as never) }),
      ),
    );
    subs.push(
      db.updates
        .find({ sort: [{ createdAt: 'desc' }] })
        .$.subscribe((docs) =>
          send({ type: 'UPDATES', items: docs.map((d) => d.toJSON() as never) }),
        ),
    );
    send({ type: 'SETTINGS', settings: await getSettings(db) });
  };

  port.onMessage.addListener((raw: PanelMessage) => {
    void (async () => {
      const db = await getDB();
      switch (raw.type) {
        case 'SUBSCRIBE':
          await start();
          break;
        case 'MARK_READ':
        case 'MARK_UNREAD': {
          const read = raw.type === 'MARK_READ';
          await db.updates
            .find({ selector: { id: { $in: raw.ids } } })
            .update({ $set: { read } });
          break;
        }
        case 'UNFOLLOW': {
          const doc = await db.follows.findOne(raw.id).exec();
          if (doc) await doc.remove();
          await db.updates.find({ selector: { followId: raw.id } }).remove();
          break;
        }
        case 'GET_SETTINGS':
          send({ type: 'SETTINGS', settings: await getSettings(db) });
          break;
        case 'SET_SETTINGS':
          send({ type: 'SETTINGS', settings: await saveSettings(db, raw.settings) });
          break;
        case 'RESET_DB':
          subs.forEach((s) => s.unsubscribe());
          subs.length = 0;
          if (badgeSub) {
            badgeSub.unsubscribe();
            badgeSub = null;
          }
          await resetDB();
          await setBadge(0);
          await watchBadge();
          await start();
          break;
        case 'POLL_NOW':
          await poll();
          break;
      }
    })();
  });

  port.onDisconnect.addListener(() => {
    subs.forEach((s) => s.unsubscribe());
    subs.length = 0;
  });
}

// --- Wiring -----------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  console.log(`${LOG} installed`);
  void chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((err) => console.error(`${LOG} setPanelBehavior`, err));
  void (async () => {
    const db = await getDB();
    const settings = await getSettings(db);
    await scheduleAlarm(settings.pollIntervalMinutes);
  })();
});

// Ensure the icon opens the panel even on a plain worker restart.
void chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === SIDEPANEL_PORT) handlePanelPort(port);
});

chrome.runtime.onMessage.addListener((message: RuntimeRequest, _sender, sendResponse) => {
  void (async () => {
    const db = await getDB();
    if (message?.type === 'QUERY_FOLLOWED') {
      const docs = await db.follows
        .find({ selector: { id: { $in: message.ids } } })
        .exec();
      const res: QueryFollowedResponse = { followed: docs.map((d) => d.id) };
      sendResponse(res);
    } else if (message?.type === 'TOGGLE_FOLLOW') {
      const following = await toggleFollow(message.id, message.meta);
      const res: ToggleFollowResponse = { following };
      sendResponse(res);
    }
  })();
  return true; // keep the channel open for the async response
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL_ALARM) void poll();
});

// Kick off the badge subscription on worker startup.
void watchBadge();
