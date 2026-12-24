import { log } from "../util/utils.mjs";

import { BaseMigrate, truthiness } from "./baseMigrate.mjs";

export class MigrateV4 extends BaseMigrate {
  static async migrateActor(actor) {
    if (!pf1ks.config.moduleActorTypes.includes(actor.type)) {
      return;
    }

    log(`migrating actor '${actor?.name}'`);

    if (actor?.items?.size) {
      const deletes = actor.items.map(this.getItemDeleteData).filter(truthiness);
      if (deletes.length) {
        await actor.deleteEmbeddedDocuments("Item", deletes);
      }
    }

    log("...finished migrating actor");
  }

  static getItemUpdateData(item) {
    if (!pf1ks.config.moduleItemTypes.includes(item.type) || foundry.utils.isEmpty(item.system?._pending)) {
      return;
    }

    const { _pending, ...system } = item.toObject().system;
    return {
      _id: item.id,
      system: new foundry.data.operators.ForcedReplacement(system),
    };
  }

  static getItemCreateData(item) {}

  static getItemDeleteData(item) {
    if (item.type === pf1ks.config.improvementId) {
      return item.id;
    }
  }
}
