import { specialId } from "../../config/config.mjs";
import { ItemBaseModel } from "./itemBaseModel.mjs";

export class SpecialModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: specialId,
    label: "PF1KS.Sheet.Special",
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
