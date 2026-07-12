import {
  type RxCollection,
  type RxDatabase,
  addRxPlugin,
  createRxDatabase,
} from "rxdb/plugins/core";
import type { RxStorage } from "rxdb/plugins/core";
import { RxDBDevModePlugin } from "rxdb/plugins/dev-mode";
import { RxDBMigrationSchemaPlugin } from "rxdb/plugins/migration-schema";
import { RxDBQueryBuilderPlugin } from "rxdb/plugins/query-builder";
import { getRxStorageDexie } from "rxdb/plugins/storage-dexie";
import { RxDBUpdatePlugin } from "rxdb/plugins/update";
import { wrappedValidateAjvStorage } from "rxdb/plugins/validate-ajv";

import {
  type Follow,
  type Settings,
  type Update,
  followSchema,
  settingsSchema,
  updateSchema,
} from "@/shared/schemas";

import { followMigrations, settingsMigrations, updateMigrations } from "./migrations";

export type FollowCollection = RxCollection<Follow>;
export type UpdateCollection = RxCollection<Update>;
export type SettingsCollection = RxCollection<Settings>;

export interface HnCollections {
  follows: FollowCollection;
  updates: UpdateCollection;
  settings: SettingsCollection;
}

export type HnDatabase = RxDatabase<HnCollections>;

export const DB_NAME = "hnsidecar";

// Dev builds run the dev-mode plugin, which validates correct RxDB usage.
const DEV = import.meta.env.MODE !== "production";

let pluginsRegistered = false;
function registerPlugins() {
  if (pluginsRegistered) return;
  pluginsRegistered = true;
  // Dev-mode surfaces readable errors; keep it out of production builds (it
  // deep-freezes documents and adds bundle weight).
  if (DEV) {
    addRxPlugin(RxDBDevModePlugin);
  }
  addRxPlugin(RxDBMigrationSchemaPlugin);
  addRxPlugin(RxDBQueryBuilderPlugin);
  addRxPlugin(RxDBUpdatePlugin);
}

function storage(): RxStorage<unknown, unknown> {
  const base = getRxStorageDexie();
  // Dev-mode requires a top-level schema validator; skip it in production for
  // performance (schemas are exercised in dev already).
  return DEV
    ? (wrappedValidateAjvStorage({ storage: base }) as RxStorage<unknown, unknown>)
    : (base as RxStorage<unknown, unknown>);
}

async function build(): Promise<HnDatabase> {
  registerPlugins();
  const db = await createRxDatabase<HnCollections>({
    name: DB_NAME,
    storage: storage(),
    // The service worker is the single owner; no cross-context sync needed.
    multiInstance: false,
    // Guards against a duplicate create if the SW restarts mid-init.
    closeDuplicates: true,
    ignoreDuplicate: false,
    // The unread-count query filters on `read` (not indexed); the dataset is
    // small, so allow the slow count rather than maintaining a compound index.
    allowSlowCount: true,
  });

  await db.addCollections({
    follows: { schema: followSchema, migrationStrategies: followMigrations },
    updates: { schema: updateSchema, migrationStrategies: updateMigrations },
    settings: { schema: settingsSchema, migrationStrategies: settingsMigrations },
  });

  return db;
}

// Memoize so the SW reuses one handle per wake cycle. Reset on error/destroy so
// the next getDB() rebuilds after the service worker is torn down and restarted.
let dbPromise: Promise<HnDatabase> | null = null;

export function getDB(): Promise<HnDatabase> {
  if (!dbPromise) {
    dbPromise = build().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/** Remove the database entirely and drop the memoized handle. */
export async function resetDB(): Promise<void> {
  const db = await getDB();
  await db.remove();
  dbPromise = null;
}
