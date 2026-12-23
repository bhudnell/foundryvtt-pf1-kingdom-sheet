import { log, registerSetting } from "../util/utils.mjs";

import { MigrateV1 as v1 } from "./migrateV1.mjs";
import { MigrateV2 as v2 } from "./migrateV2.mjs";
import { MigrateV3 as v3 } from "./migrateV3.mjs";
import { MigrateV4 as v4 } from "./migrateV4.mjs";

class Settings {
  static get #migrationVersionKey() {
    return "migration-version";
  }

  static get worldMigrationVersion() {
    return game.settings.get(pf1ks.config.moduleId, this.#migrationVersionKey);
  }

  static set worldMigrationVersion(version) {
    game.settings.set(pf1ks.config.moduleId, this.#migrationVersionKey, version);
  }

  static {
    registerSetting({
      config: false,
      defaultValue: 0,
      key: this.#migrationVersionKey,
      scope: "world",
      settingType: Number,
    });
  }
}

const migrations = [
  { label: "building/settlement updates", migrate: () => v1.migrateWorld() }, // v3.0
  { label: "settlement actor breakout", migrate: () => v2.migrateWorld() }, // v4.0
  { label: "improvement items -> hex grid scenes", migrate: () => v3.migrateWorld() }, // v5.0
  { label: "removal of improvement items", migrate: () => v4.migrateWorld() }, // v6.0
];

async function migrateWorld() {
  const currentMigrationVersion = migrations.length + 1; // should always be one more than the current number of migrations
  const worldMigrationVersion = Settings.worldMigrationVersion || 0;

  if (worldMigrationVersion !== currentMigrationVersion) {
    log("Starting world migration");

    for (let i = 1; i <= migrations.length; i++) {
      if (worldMigrationVersion <= i) {
        const { label, migrate } = migrations[i - 1];
        log(`Migrating ${label}`);
        // we want the migrations to run sequentially so this is correct
        // eslint-disable-next-line no-await-in-loop
        await migrate();
        Settings.worldMigrationVersion = i + 1;
      }
    }

    log("Finalized world migration");
  }

  Settings.worldMigrationVersion = currentMigrationVersion;
}

export async function migrate() {
  if (game.users.activeGM === game.user) {
    await migrateWorld();
  }
}
