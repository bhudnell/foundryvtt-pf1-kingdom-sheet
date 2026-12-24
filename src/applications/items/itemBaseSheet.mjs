import { moduleId } from "../../config/config.mjs";

export class ItemBaseSheet extends pf1.applications.item.abstract.ItemSheetPF {
  static DEFAULT_OPTIONS = {
    classes: ["pf1ks"],
  };

  /**
   * @override
   * @hidden
   * @category Foundry API
   */
  static PARTS = {
    main: {
      root: true,
      template: `modules/${moduleId}/templates/items/item-sheet.hbs`,
      templates: [
        "systems/pf1/templates/internal/header-notifications.hbs", // TODO needed?
        "systems/pf1/templates/items/parts/item-name.hbs", // TODO needed?
      ],
    },
    header: {
      template: `modules/${moduleId}/templates/items/headers/common-item-header.hbs`,
      templates: [],
    },
    sidebar: {
      template: `modules/${moduleId}/templates/items/sidebar/basic-sidebar.hbs`, // TODO override for real sidebars
      templates: [
        "systems/pf1/templates/items/parts/item-sidebar-inputs.hbs",
        "systems/pf1/templates/items/parts/item-sidebar-tags.hbs", // TODO needed?
      ],
    },
    description: {
      template: `modules/${moduleId}/templates/items/tabs/description.hbs`,
      templates: [],
      scrollable: [".description-sections"],
    },
    changes: {
      template: `modules/${moduleId}/templates/items/parts/item-changes.hbs`,
      templates: ["systems/pf1/templates/items/parts/item-change-tooltip.hbs"], // TODO needed?
      scrollable: [""],
      identified: true,
    },
  };

  /**
   * @override
   * @hidden
   */
  static TABS = {
    primary: {
      tabs: [
        { id: "description", label: "PF1.Description" },
        { id: "details", label: "PF1.Details" },
        { id: "changes", label: "PF1.Changes.many" },
      ],
    },
  };

  showDetails = true; // TODO set to false for items that dont have details

  _getTabsConfig(group) {
    const config = super._getTabsConfig(group);

    switch (group) {
      case "primary":
        if (this.showDetails === false) {
          config.tabs = config.tabs.filter((t) => t.id !== "details");
        }
        break;
    }

    return config;
  }

  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options);

    if (this.showDetails === false) {
      delete parts.details;
    }

    return parts;
  }

  async _prepareContext(options) {
    const item = this.item;
    const system = item.system;
    const actor = item.actor;

    const context = {
      editable: this.isSafeEditable,
      isOwner: item.isOwner,

      item,
      actor,
      system,
      fields: system.schema.fields,

      labels: item.getLabels(), // TODO override for my items. Need item type, subtype, etc
      moduleId: pf1ks.config.moduleId,

      tabs: {},
    };

    for (const groupId of Object.keys(this.constructor.TABS)) {
      context.tabs[groupId] = this._prepareTabs(groupId);
    }

    return context;
  }

  async _preparePartContext(partId, context, options) {
    switch (partId) {
      case "main":
        this._prepareMain(context, options);
        break;
      case "header":
        this._prepareHeader(context);
        break;
      case "sidebar":
        this._prepareSidebar(context, options);
        break;
      case "description":
        await this._prepareDescription(context, options);
        break;
      case "details":
        this._prepareDetails(context, options);
        break;
      case "changes":
        this._prepareChanges(context, options);
        break;
    }

    return context;
  }

  _prepareMain(context, options) {
    // TODO what needed?
  }

  _prepareHeader(context, options) {
    // TODO this needed?
    context.parts = {
      header: `modules/${pf1ks.config.moduleId}/templates/items/headers/${context.item.type}-header.hbs`,
    };
    context.itemType = context.item.type.split(".").pop();
    // TODO individual sheets
  }

  _prepareSidebar(context, options) {
    context.itemType = game.i18n.localize(CONFIG.Item.typeLabels[context.item.type]);

    this._addSidebarFields(context);
  }

  async _prepareDescription(context, options) {
    const noDesc = "<p class='placeholder'>" + game.i18n.localize("PF1.NoDescription") + "</p>";

    context.descriptionHTML = {
      identified: noDesc,
      superficial: noDesc,
    };

    const enrichOptions = {
      secrets: context.isOwner,
      rollData: context.item.getRollData(),
      relativeTo: context.actor,
      evaluate: false,
    };

    const identDesc = context.system.description.value;
    const pIdentDesc = identDesc
      ? CONFIG.ux.TextEditor.enrichHTML(identDesc, enrichOptions).then((html) => {
          context.descriptionHTML.identified = html;
        })
      : null;

    const supDesc = context.system.description.superficial;
    const pSupDesc = supDesc
      ? CONFIG.ux.TextEditor.enrichHTML(supDesc, enrichOptions).then((html) => {
          context.descriptionHTML.superficial = html;
        })
      : null;

    const instrDesc = context.system.description.instructions;
    const pInstrDesc = instrDesc
      ? CONFIG.ux.TextEditor.enrichHTML(instrDesc, enrichOptions).then((html) => {
          context.descriptionHTML.instructions = html;
        })
      : null;

    await Promise.all([pIdentDesc, pSupDesc, pInstrDesc]);
  }

  _prepareDetails(context, options) {
    // TODO individual item sheets
  }

  _prepareChanges(context, options) {
    // Prepare stuff for changes
    if (context.item.changes?.size) {
      const buffTargets = pf1.utils.internal.getBuffTargets("buffs", { actor: context.actor, item: context.item });

      let showPriority = false;
      context.changes =
        context.item.changes?.map((ch) => {
          const target = buffTargets[ch.target];
          const typeLabel = pf1.config.bonusTypes[ch.type];
          const chData = {
            change: ch,
            isValid: !!target,
            label: target?.label ?? ch.target,
            isDeferred: ch.isDeferred,
            isCustom: false,
            isSimple: ch.isSimple,
            cssClass: ch.cssClass,
            isAdd: ch.operator === "add",
            isSet: ch.operator === "set",
            ...ch,
            isValidType: !!typeLabel,
            typeLabel: typeLabel || ch.type,
            id: ch.id,
          };
          chData.priority ||= 0;
          if (chData.priority !== 0) {
            showPriority = true;
          }
          return chData;
        }) ?? [];

      context.changePriority = showPriority;
    }

    // Prepare stuff for items with context notes
    if (context.system.contextNotes) {
      const noteTargets = pf1.utils.internal.getBuffTargets("contextNotes", {
        actor: context.actor,
        item: context.item,
      });
      context.contextNotes = {};
      for (const [key, note] of Object.entries(context.system.contextNotes)) {
        const target = noteTargets[note.target];
        const category = pf1.config.contextNoteCategories[target?.category];
        let label = category ? category.label + " – " : "";
        label += target?.label || note.target;

        context.contextNotes[key] = {
          ...note,
          note,
          isValid: !!target,
          label,
        };
      }
    }
  }

  _addSidebarFields(context) {
    context.sidebarFields = [];
  }
}
