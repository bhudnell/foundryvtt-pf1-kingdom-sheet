import { buildingId, moduleId } from "../../config/config.mjs";

import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class BuildingSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [buildingId],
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
      templates: [...super.PARTS.header.templates, `modules/${moduleId}/templates/items/headers/building-header.hbs`],
    },
    sidebar: {
      template: `modules/${moduleId}/templates/items/sidebar/building-sidebar.hbs`,
    },
    details: {
      template: `modules/${moduleId}/templates/items/tabs/building-details.hbs`,
      scrollable: [""],
    },
  };

  _prepareDetails(context, options) {
    // districtId
    const districtIdOptions = { "": "" };
    context.item.parent?.system.districts.forEach((district) => (districtIdOptions[district.id] = district.name));
    context.districtIdOptions = districtIdOptions;

    // buildingType
    context.buildingTypeOptions = Object.fromEntries(
      Object.entries(pf1ks.config.buildingTypes).map(([key, value]) => [key, value.name])
    );
    context.isCustom = context.system.type === "custom";
  }
}
