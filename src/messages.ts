// Shared message contract between the content script, the side panel, and the
// service worker (which owns the database).

import type { Follow, Update, Settings } from './db/schemas';

/** Metadata captured from the HN DOM when following an item. */
export interface FollowMeta {
  type: 'story' | 'comment';
  by: string;
  snippet: string;
  /** Child ids visible in the DOM at follow time (seeds the poll baseline). */
  kids?: string[];
  descendants?: number;
}

// --- One-shot request/response messages (chrome.runtime.sendMessage) ---

export interface QueryFollowedRequest {
  type: 'QUERY_FOLLOWED';
  ids: string[];
}
export interface QueryFollowedResponse {
  followed: string[];
}

export interface ToggleFollowRequest {
  type: 'TOGGLE_FOLLOW';
  id: string;
  meta: FollowMeta;
}
export interface ToggleFollowResponse {
  following: boolean;
}

export type RuntimeRequest = QueryFollowedRequest | ToggleFollowRequest;

// --- Long-lived side-panel port (chrome.runtime.connect) ---

export const SIDEPANEL_PORT = 'sidepanel';

/** Panel -> service worker. */
export type PanelMessage =
  | { type: 'SUBSCRIBE' }
  | { type: 'MARK_READ'; ids: string[] }
  | { type: 'MARK_UNREAD'; ids: string[] }
  | { type: 'UNFOLLOW'; id: string }
  | { type: 'GET_SETTINGS' }
  | { type: 'SET_SETTINGS'; settings: Partial<Omit<Settings, 'id'>> }
  | { type: 'RESET_DB' }
  | { type: 'POLL_NOW' };

/** Service worker -> panel. */
export type PanelPush =
  | { type: 'FOLLOWS'; items: Follow[] }
  | { type: 'UPDATES'; items: Update[] }
  | { type: 'SETTINGS'; settings: Settings };
