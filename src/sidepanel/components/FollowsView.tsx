import type { Follow } from "@/shared/schemas";

import { itemUrl } from "../lib/format";

export function FollowsView({
  follows,
  onUnfollow,
}: {
  follows: Follow[];
  onUnfollow: (id: string) => void;
}) {
  if (follows.length === 0) {
    return (
      <div className="p-6 text-sm text-center opacity-60">
        You aren’t following anything yet. Use the “follow” link next to a story or comment on
        Hacker News.
      </div>
    );
  }
  return (
    <ul>
      {follows.map((f) => (
        <li key={f.id} className="px-3 py-2 flex items-center gap-2 border-b border-base-200">
          <a
            href={itemUrl(f.id)}
            target="_blank"
            rel="noreferrer"
            className="flex-1 min-w-0 text-sm hover:underline truncate"
            title={f.snippet}
          >
            {f.type === "comment" ? "💬 " : "📄 "}
            {f.snippet || `item ${f.id}`}
          </a>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => onUnfollow(f.id)}>
            Unfollow
          </button>
        </li>
      ))}
    </ul>
  );
}
