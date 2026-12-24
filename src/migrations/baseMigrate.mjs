/* eslint-disable no-await-in-loop */
import { log } from "../util/utils.mjs";

export const truthiness = (x) => (typeof x === "string" ? !!x?.trim() : !!x);

export class BaseMigrate {
  static getItemUpdateData(item) {
    throw new Error("must be overridden");
  }

  static getItemCreateData(item) {
    throw new Error("must be overridden");
  }

  static getItemDeleteData(item) {
    throw new Error("must be overridden");
  }

  static async preMigration() {}

  static async postMigration() {}

  static async migrateActor(actor) {
    throw new Error("must be overridden");
  }

  static async migrateWorldItems() {
    log("migrating game items");

    const deletes = game.items?.map(this.getItemDeleteData).filter(truthiness);
    if (deletes.length) {
      await Item.deleteDocuments(deletes);
    }
    const creates = game.items?.map(this.getItemCreateData).filter(truthiness);
    if (creates.length) {
      await Item.createDocuments(creates.flat());
    }
    const updates = game.items?.map(this.getItemUpdateData).filter(truthiness);
    if (updates.length) {
      await Item.updateDocuments(updates, {
        pf1: { action: "migration" },
        render: false,
      });
    }

    log("...finished migrating game items");
  }

  static async migratePacks() {
    log("migrating packs");

    for (const pack of game.packs.filter((x) => x.documentName === "Item")) {
      let wasLocked = false;
      try {
        if (pack.locked) {
          await pack.configure({ locked: false });
          wasLocked = true;
        }

        const items = await pack.getDocuments({ type__in: pf1ks.config.moduleItemTypes });

        const deletes = items.map(this.getItemDeleteData).filter(truthiness);
        if (deletes.length) {
          await Item.deleteDocuments(deletes, { pack: pack.collection });
        }
        const creates = items.map(this.getItemCreateData).filter(truthiness);
        if (creates.length) {
          await Item.createDocuments(creates.flat(), { pack: pack.collection });
        }
        const updates = items.map(this.getItemUpdateData).filter(truthiness);
        if (updates.length) {
          await Item.updateDocuments(updates, { pack: pack.collection, pf1: { action: "migration" }, render: false });
        }
      } catch (e) {
        // Do nothing, its fine
      } finally {
        if (wasLocked) {
          await pack.configure({ locked: true });
        }
      }
    }

    for (const pack of game.packs.filter((x) => x.documentName === "Actor" && !x.locked)) {
      const actors = await pack.getDocuments();
      for (const actor of actors) {
        await this.migrateActor(actor);
      }
    }

    log("...finished migrating packs");
  }

  static async migrateWorldActors() {
    log("migrating world actors");

    for (const actor of game.actors) {
      await this.migrateActor(actor);
    }

    log("...finished migrating world actors");
  }

  static async migrateSyntheticActors() {
    log("migrating synthetic actors");

    const synthetics = [...game.scenes].flatMap((s) =>
      [...s.tokens].filter((t) => !t.isLinked && t.actor?.items?.size)
    );
    for (const synthetic of synthetics) {
      if (synthetic.actor) {
        await this.migrateActor(synthetic.actor);
      }
    }

    log("...finished migrating synthetic actors");
  }

  static async migrateWorld() {
    await this.preMigration();
    await this.migrateWorldItems();
    await this.migratePacks();
    await this.migrateWorldActors();
    await this.migrateSyntheticActors();
    await this.postMigration();
  }
}
