import { useCallback, useEffect, useRef, useState } from "react";

import { type PanelMessage, type PanelPush, SIDEPANEL_PORT } from "@/shared/messages";
import type { Follow, Settings, Update } from "@/shared/schemas";

export interface PanelState {
  follows: Follow[];
  updates: Update[];
  settings: Settings | null;
  markRead: (ids: string[]) => void;
  markUnread: (ids: string[]) => void;
  unfollow: (id: string) => void;
  saveSettings: (settings: Partial<Omit<Settings, "id">>) => void;
  resetDb: () => void;
  pollNow: () => void;
}

export function usePort(): PanelState {
  const [follows, setFollows] = useState<Follow[]>([]);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const portRef = useRef<chrome.runtime.Port | null>(null);

  useEffect(() => {
    let closed = false;

    const connect = () => {
      const port = chrome.runtime.connect({ name: SIDEPANEL_PORT });
      portRef.current = port;
      port.onMessage.addListener((msg: PanelPush) => {
        if (msg.type === "FOLLOWS") setFollows(msg.items);
        else if (msg.type === "UPDATES") setUpdates(msg.items);
        else if (msg.type === "SETTINGS") setSettings(msg.settings);
      });
      port.onDisconnect.addListener(() => {
        portRef.current = null;
        // The MV3 service worker sleeps; reconnect to wake it and resubscribe.
        if (!closed) setTimeout(connect, 500);
      });
      port.postMessage({ type: "SUBSCRIBE" } satisfies PanelMessage);
    };

    connect();
    return () => {
      closed = true;
      portRef.current?.disconnect();
    };
  }, []);

  const post = useCallback((msg: PanelMessage) => {
    portRef.current?.postMessage(msg);
  }, []);

  return {
    follows,
    updates,
    settings,
    markRead: (ids) => post({ type: "MARK_READ", ids }),
    markUnread: (ids) => post({ type: "MARK_UNREAD", ids }),
    unfollow: (id) => post({ type: "UNFOLLOW", id }),
    saveSettings: (s) => post({ type: "SET_SETTINGS", settings: s }),
    resetDb: () => post({ type: "RESET_DB" }),
    pollNow: () => post({ type: "POLL_NOW" }),
  };
}
