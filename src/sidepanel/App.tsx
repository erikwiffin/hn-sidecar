import { useState } from "react";

import { FollowsView } from "./components/FollowsView";
import { SettingsView } from "./components/SettingsView";
import { UpdatesView } from "./components/UpdatesView";
import { usePort } from "./hooks/usePort";

type Tab = "updates" | "follows" | "settings";

export function App() {
  const [tab, setTab] = useState<Tab>("updates");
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
          className={`tab ${tab === "updates" ? "tab-active" : ""}`}
          onClick={() => setTab("updates")}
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
          className={`tab ${tab === "follows" ? "tab-active" : ""}`}
          onClick={() => setTab("follows")}
        >
          Following{follows.length > 0 ? ` (${follows.length})` : ""}
        </button>
        <button
          type="button"
          className={`tab ${tab === "settings" ? "tab-active" : ""}`}
          onClick={() => setTab("settings")}
        >
          Settings
        </button>
      </nav>

      <main className="flex-1 overflow-y-auto">
        {tab === "updates" && (
          <UpdatesView
            updates={updates}
            follows={follows}
            onOpen={(u) => markRead([u.id])}
            onToggleRead={(u) => (u.read ? markUnread([u.id]) : markRead([u.id]))}
            onMarkAllRead={() => markRead(updates.filter((u) => !u.read).map((u) => u.id))}
          />
        )}
        {tab === "follows" && <FollowsView follows={follows} onUnfollow={unfollow} />}
        {tab === "settings" && (
          <SettingsView
            key={settings ? "loaded" : "loading"}
            hnUsername={settings?.hnUsername ?? ""}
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
