import type { RxJsonSchema } from 'rxdb/plugins/core';

/** An HN item (story or comment) the user chose to follow. */
export interface Follow {
  /** HN item id, as a string (RxDB primary keys must be strings). */
  id: string;
  type: 'story' | 'comment';
  by: string;
  /** Title for stories, a text snippet for comments. */
  snippet: string;
  /** When the user followed it (epoch ms). */
  followedAt: number;
  /** Child ids known at the last poll, used to diff for new replies. */
  lastKnownKids: string[];
  /** descendants count known at the last poll (stories only, 0 otherwise). */
  lastKnownDescendants: number;
  /** Last time the poller checked this item (epoch ms). */
  lastCheckedAt: number;
}

export const followSchema: RxJsonSchema<Follow> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 20 },
    type: { type: 'string', enum: ['story', 'comment'] },
    by: { type: 'string' },
    snippet: { type: 'string' },
    followedAt: { type: 'number' },
    lastKnownKids: { type: 'array', items: { type: 'string' } },
    lastKnownDescendants: { type: 'number' },
    lastCheckedAt: { type: 'number' },
  },
  required: ['id', 'type', 'by', 'followedAt'],
};

/** A newly-detected comment/reply under a followed item. */
export interface Update {
  /** The new child item's HN id. */
  id: string;
  /** The followed item this update belongs to. */
  followId: string;
  by: string;
  textSnippet: string;
  /** HN item creation time (epoch seconds, as returned by the API). */
  time: number;
  read: boolean;
  /** When we detected it (epoch ms). */
  createdAt: number;
}

export const updateSchema: RxJsonSchema<Update> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 20 },
    followId: { type: 'string', maxLength: 20 },
    by: { type: 'string' },
    textSnippet: { type: 'string' },
    time: { type: 'number' },
    read: { type: 'boolean' },
    createdAt: { type: 'number', minimum: 0, maximum: 9999999999999, multipleOf: 1 },
  },
  required: ['id', 'followId', 'read', 'createdAt'],
  indexes: ['createdAt'],
};

/** Singleton app settings. */
export interface Settings {
  /** Always the literal 'singleton'. */
  id: string;
  hnUsername: string;
  pollIntervalMinutes: number;
}

export const SETTINGS_ID = 'singleton';

export const settingsSchema: RxJsonSchema<Settings> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: { type: 'string', maxLength: 12 },
    hnUsername: { type: 'string' },
    pollIntervalMinutes: { type: 'number', minimum: 1 },
  },
  required: ['id'],
};
