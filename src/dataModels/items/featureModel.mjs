import { featureId } from "../../config/config.mjs";

import { ItemBaseModel } from "./itemBaseModel.mjs";

export class FeatureModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: featureId,
    label: "PF1KS.Sheet.Feature",
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      ...super.defineSchema(),
      subType: new fields.StringField({ initial: "quality", choices: Object.keys(pf1ks.config.featureSubTypes) }),

      // TODO deprecated for v4, remove eventually
      settlementId: new fields.StringField(),
    };

    return schema;
  }

  getLabels(labels, options) {
    super.getLabels(labels, options);

    labels.subType = pf1ks.config.featureSubTypes[this.subType];
  }
}
