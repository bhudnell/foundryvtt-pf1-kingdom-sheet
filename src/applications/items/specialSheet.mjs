import { moduleId, specialId } from "../../config/config.mjs";

import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class SpecialSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [specialId],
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
      templates: [...super.PARTS.header.templates, `modules/${moduleId}/templates/items/headers/special-header.hbs`],
    },
  };

  showDetails = false;
}
