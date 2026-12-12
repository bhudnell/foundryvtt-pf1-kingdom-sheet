import { kingdomEventId } from "../../config/config.mjs";
import { ItemBaseModel } from "./itemBaseModel.mjs";

export class EventModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: kingdomEventId, // TODO Need new for Settlement Event?
    label: "PF1KS.Sheet.Event",
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      ...super.defineSchema(),
      subType: new fields.StringField({ initial: "active", choices: Object.keys(pf1ks.config.eventSubTypes) }),
      continuous: new fields.BooleanField({ initial: false }),
      turn: new fields.NumberField({ integer: true, min: 0 }),

      // TODO deprecated for v4, remove eventually
      settlementId: new fields.StringField(),
    };

    return schema;
  }

  prepareDerivedData() {}
}
