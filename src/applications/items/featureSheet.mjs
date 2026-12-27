import { featureId, moduleId } from "../../config/config.mjs";

import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class FeatureSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [featureId],
    makeDefault: true,
  };

  static DEFAULT_OPTIONS = {
    window: {
      icon: "pf-icon pf-spear-head", // TODO change
    },
  };

  static PARTS = {
    ...super.PARTS,
    header: {
      ...super.PARTS.header,
      templates: [...super.PARTS.header.templates, `modules/${moduleId}/templates/items/headers/feature-header.hbs`],
    },
    sidebar: {
      template: `modules/${moduleId}/templates/items/sidebar/feature-sidebar.hbs`,
    },
    details: {
      template: `modules/${moduleId}/templates/items/tabs/feature-details.hbs`,
      scrollable: [""],
    },
  };

  _prepareDetails(context, options) {
    // subType
    context.subTypeOptions = pf1ks.config.featureSubTypes;
  }
}
