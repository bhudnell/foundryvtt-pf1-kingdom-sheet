import { tacticId } from "../../config/config.mjs";

import { ItemBaseModel } from "./itemBaseModel.mjs";

export class TacticModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: tacticId,
    label: "PF1KS.Sheet.Tactic",
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      ...super.defineSchema(),
      disabled: new fields.BooleanField({ initial: true }),
    };

    return schema;
  }

  get isActive() {
    return !this.disabled;
  }
}
