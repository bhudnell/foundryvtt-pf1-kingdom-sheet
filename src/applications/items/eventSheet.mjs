import { kingdomEventId, moduleId, settlementEventId } from "../../config/config.mjs";

import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class EventSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [kingdomEventId, settlementEventId],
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
      templates: [
        ...super.PARTS.header.templates,
        `modules/${moduleId}/templates/items/headers/event-header.hbs`,
        `modules/${moduleId}/templates/items/headers/settlementEvent-header.hbs`,
      ],
    },
    sidebar: {
      template: `modules/${moduleId}/templates/items/sidebar/event-sidebar.hbs`,
    },
    details: {
      template: `modules/${moduleId}/templates/items/tabs/event-details.hbs`,
      scrollable: [""],
    },
  };

  _prepareDetails(context, options) {
    // subType
    context.subTypeOptions = pf1ks.config.eventSubTypes;

    return context;
  }

  _addSidebarFields(context) {
    context.sidebarFields.push({
      isNumber: true,
      name: "system.turn",
      label: game.i18n.localize("PF1KS.Turn"),
      value: context.system.turn,
      constraints: {
        min: 0,
        step: 1,
      },
    });
  }
}
