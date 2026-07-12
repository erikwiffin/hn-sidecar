import { useMemo, useState } from 'react';
import type { Follow, Update } from '../db/schemas';
import { usePort } from './usePort';

type Tab = 'updates' | 'follows' | 'settings';

const itemUrl = (id: string) => `https://news.ycombinator.com/item?id=${id}`;

function relTime(epochSeconds: number): string {
  if (!epochSeconds) return '';
  const secs = Math.max(0, Math.floor(Date.now() / 1000 - epochSeconds));
  const units: [number, string][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [30, 'day'],
    [12, 'month'],
    [Number.POSITIVE_INFINITY, 'year'],
  ];
  let value = secs;
  for (const [size, label] of units) {
    if (value < size) {
      const v = Math.floor(value);
      return `${v} ${label}${v === 1 ? '' : 's'} ago`;
    }
    value = value / size;
  }
  return '';
}

function UpdatesView({
  updates,
  follows,
  onOpen,
  onToggleRead,
  onMarkAllRead,
}: {
  updates: Update[];
  follows: Follow[];
  onOpen: (u: Update) => void;
  onToggleRead: (u: Update) => void;
  onMarkAllRead: () => void;
}) {
  const followById = useMemo(
    () => new Map(follows.map((f) => [f.id, f])),
    [follows],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Update[]>();
    for (const u of updates) {
      const arr = map.get(u.followId) ?? [];
      arr.push(u);
      map.set(u.followId, arr);
    }
    return [...map.entries()];
  }, [updates]);

  const unreadCount = updates.filter((u) => !u.read).length;

  if (updates.length === 0) {
    return (
      <div className="p-6 text-sm text-center opacity-60">
        No updates yet. Follow a story or comment on Hacker News and new replies
        will show up here.
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-base-300 text-xs">
        <span className="opacity-70">{unreadCount} unread</span>
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
        >
          Mark all read
        </button>
      </div>

      {groups.map(([followId, items]) => {
        const follow = followById.get(followId);
        return (
          <section key={followId} className="border-b border-base-300">
            <a
              href={itemUrl(followId)}
              target="_blank"
              rel="noreferrer"
              className="block px-3 py-2 text-xs font-semibold bg-base-200 hover:underline truncate"
              title={follow?.snippet}
            >
              {follow?.type === 'comment' ? '💬 ' : '📄 '}
              {follow?.snippet || `item ${followId}`}
            </a>
            <ul>
              {items.map((u) => (
                <li
                  key={u.id}
                  className={`px-3 py-2 flex flex-col gap-1 border-t border-base-200 ${
                    u.read ? 'opacity-60' : 'bg-base-100'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    {!u.read && (
                      <span className="inline-block size-2 rounded-full bg-[#ff6600] shrink-0" />
                    )}
                    <span className="font-medium">{u.by || 'unknown'}</span>
                    <span className="opacity-60">{relTime(u.time)}</span>
                  </div>
                  <a
                    href={itemUrl(u.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm hover:underline"
                    onClick={() => onOpen(u)}
                  >
                    {u.textSnippet || '(no text)'}
                  </a>
                  <div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => onToggleRead(u)}
                    >
                      {u.read ? 'Mark unread' : 'Mark read'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function FollowsView({
  follows,
  onUnfollow,
}: {
  follows: Follow[];
  onUnfollow: (id: string) => void;
}) {
  if (follows.length === 0) {
    return (
      <div className="p-6 text-sm text-center opacity-60">
        You aren’t following anything yet. Use the “follow” link next to a story
        or comment on Hacker News.
      </div>
    );
  }
  return (
    <ul>
      {follows.map((f) => (
        <li
          key={f.id}
          className="px-3 py-2 flex items-center gap-2 border-b border-base-200"
        >
          <a
            href={itemUrl(f.id)}
            target="_blank"
            rel="noreferrer"
            className="flex-1 min-w-0 text-sm hover:underline truncate"
            title={f.snippet}
          >
            {f.type === 'comment' ? '💬 ' : '📄 '}
            {f.snippet || `item ${f.id}`}
          </a>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onUnfollow(f.id)}
          >
            Unfollow
          </button>
        </li>
      ))}
    </ul>
  );
}

function SettingsView({
  hnUsername,
  pollIntervalMinutes,
  onSave,
  onReset,
  onPollNow,
}: {
  hnUsername: string;
  pollIntervalMinutes: number;
  onSave: (s: { hnUsername?: string; pollIntervalMinutes?: number }) => void;
  onReset: () => void;
  onPollNow: () => void;
}) {
  const [username, setUsername] = useState(hnUsername);
  const [interval, setInterval] = useState(String(pollIntervalMinutes));
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="p-4 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Hacker News username</label>
        <input
          className="input input-bordered input-sm"
          value={username}
          placeholder="e.g. pg"
          onChange={(e) => setUsername(e.target.value)}
          onBlur={() => onSave({ hnUsername: username.trim() })}
        />
        <span className="text-xs opacity-60">
          Used to identify you. The public HN API needs no key.
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium">Poll interval (minutes)</label>
        <input
          type="number"
          min={1}
          className="input input-bordered input-sm"
          value={interval}
          onChange={(e) => setInterval(e.target.value)}
          onBlur={() => {
            const n = Math.max(1, Math.round(Number(interval) || 1));
            setInterval(String(n));
            onSave({ pollIntervalMinutes: n });
          }}
        />
        <button type="button" className="btn btn-sm mt-1" onClick={onPollNow}>
          Check for updates now
        </button>
      </div>

      <div className="divider my-0" />

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-error">Danger zone</label>
        {confirming ? (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-error btn-sm"
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Confirm reset
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-outline btn-error btn-sm"
            onClick={() => setConfirming(true)}
          >
            Reset local database
          </button>
        )}
        <span className="text-xs opacity-60">
          Deletes all follows and updates stored on this device.
        </span>
      </div>
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<Tab>('updates');
  const {
    follows,
    updates,
    settings,
    markRead,
    markUnread,
    unfollow,
    saveSettings,
    resetDb,
    pollNow,
  } = usePort();

  const unreadCount = updates.filter((u) => !u.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-base-100 text-base-content">
      <header className="flex items-center gap-2 px-4 py-3 bg-[#ff6600] text-white">
        <img src="/icon256.png" alt="" className="size-6" />
        <h1 className="text-base font-semibold">HN Sidecar</h1>
      </header>

      <nav className="tabs tabs-bordered px-2 pt-1">
        <button
          type="button"
          className={`tab ${tab === 'updates' ? 'tab-active' : ''}`}
          onClick={() => setTab('updates')}
        >
          Updates
          {unreadCount > 0 && (
            <span className="badge badge-sm ml-1 bg-[#ff6600] text-white border-none">
              {unreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'follows' ? 'tab-active' : ''}`}
          onClick={() => setTab('follows')}
        >
          Following{follows.length > 0 ? ` (${follows.length})` : ''}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'settings' ? 'tab-active' : ''}`}
          onClick={() => setTab('settings')}
        >
          Settings
        </button>
      </nav>

      <main className="flex-1 overflow-y-auto">
        {tab === 'updates' && (
          <UpdatesView
            updates={updates}
            follows={follows}
            onOpen={(u) => markRead([u.id])}
            onToggleRead={(u) =>
              u.read ? markUnread([u.id]) : markRead([u.id])
            }
            onMarkAllRead={() =>
              markRead(updates.filter((u) => !u.read).map((u) => u.id))
            }
          />
        )}
        {tab === 'follows' && (
          <FollowsView follows={follows} onUnfollow={unfollow} />
        )}
        {tab === 'settings' && (
          <SettingsView
            key={settings ? 'loaded' : 'loading'}
            hnUsername={settings?.hnUsername ?? ''}
            pollIntervalMinutes={settings?.pollIntervalMinutes ?? 15}
            onSave={saveSettings}
            onReset={resetDb}
            onPollNow={pollNow}
          />
        )}
      </main>
    </div>
  );
}
