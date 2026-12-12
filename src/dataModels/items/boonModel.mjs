import { boonId } from "../../config/config.mjs";
import { ItemBaseModel } from "./itemBaseModel.mjs";

export class BoonModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: boonId,
    label: "PF1KS.Sheet.Boon",
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      ...super.defineSchema(),
    };

    return schema;
  }

  prepareDerivedData() {}
}
