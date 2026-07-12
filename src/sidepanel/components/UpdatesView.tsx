import { useMemo } from "react";

import type { Follow, Update } from "@/shared/schemas";

import { itemUrl, relTime } from "../lib/format";

export function UpdatesView({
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
  const followById = useMemo(() => new Map(follows.map((f) => [f.id, f])), [follows]);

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
        No updates yet. Follow a story or comment on Hacker News and new replies will show up here.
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
              {follow?.type === "comment" ? "💬 " : "📄 "}
              {follow?.snippet || `item ${followId}`}
            </a>
            <ul>
              {items.map((u) => (
                <li
                  key={u.id}
                  className={`px-3 py-2 flex flex-col gap-1 border-t border-base-200 ${
                    u.read ? "opacity-60" : "bg-base-100"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs">
                    {!u.read && (
                      <span className="inline-block size-2 rounded-full bg-[#ff6600] shrink-0" />
                    )}
                    <span className="font-medium">{u.by || "unknown"}</span>
                    <span className="opacity-60">{relTime(u.time)}</span>
                  </div>
                  <a
                    href={itemUrl(u.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm hover:underline"
                    onClick={() => onOpen(u)}
                  >
                    {u.textSnippet || "(no text)"}
                  </a>
                  <div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => onToggleRead(u)}
                    >
                      {u.read ? "Mark unread" : "Mark read"}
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
