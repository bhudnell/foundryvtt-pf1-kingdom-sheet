import { boonId, moduleId } from "../../config/config.mjs";

import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class BoonSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [boonId],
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
      templates: [...super.PARTS.header.templates, `modules/${moduleId}/templates/items/headers/boon-header.hbs`],
    },
  };

  showDetails = false;
}
