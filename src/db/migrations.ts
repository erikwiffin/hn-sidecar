import type { MigrationStrategies } from 'rxdb/plugins/core';

/**
 * Schema migrations, keyed by the *target* schema version. Each strategy runs
 * once per stored document when the on-disk schema version lags the code.
 *
 * All collections currently ship at schema version 0, so these maps are empty.
 * When you bump a schema's `version`, add the matching strategy here (and keep
 * it in git) so migrations stay tracked and reproducible. Example:
 *
 *   export const followMigrations: MigrationStrategies = {
 *     1: (oldDoc) => { oldDoc.newField = ''; return oldDoc; },
 *   };
 */
export const followMigrations: MigrationStrategies = {};
export const updateMigrations: MigrationStrategies = {};
export const settingsMigrations: MigrationStrategies = {};
