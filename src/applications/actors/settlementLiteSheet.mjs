import { moduleId, settlementLiteId } from "../../config/config.mjs";

export class SettlementLiteSheet extends pf1.applications.actor.abstract.ActorSheetPF {
  static PRELOAD_TEMPLATES = [`modules/${moduleId}/templates/actors/limited-sheet.hbs`];

  static SHEET_CONFIG = {
    label: "PF1KS.Sheet.SettlementLite",
    types: [settlementLiteId],
    makeDefault: true,
  };

  static DEFAULT_OPTIONS = {
    classes: ["pf1ks", "settlement", "lite"],
    position: {
      height: 730,
      width: 670,
    },
    actions: {
      deleteMagicItem: this._deleteMagicItem,
    },
  };

  static PARTS = {
    main: {
      root: true,
      template: `modules/${moduleId}/templates/actors/settlement-lite-sheet.hbs`,
    },
    summary: {
      template: `modules/${moduleId}/templates/actors/settlementLite/summary.hbs`,
    },
    features: {
      template: `modules/${moduleId}/templates/actors/settlementLite/features.hbs`,
    },
    magicItems: {
      template: `modules/${moduleId}/templates/actors/settlementLite/magic-items.hbs`,
    },
    notes: {
      template: `modules/${moduleId}/templates/actors/components/notes.hbs`,
    },
  };

  static TABS = {
    primary: {
      initial: "summary",
      tabs: [
        { id: "summary", label: "PF1.Summary" },
        { id: "features", label: "PF1KS.Features" },
        { id: "magicItems", label: "PF1KS.MagicItems" },
        { id: "notes", label: "PF1.Notes" },
      ],
    },
  };

  _initializeApplicationOptions(options) {
    options = super._initializeApplicationOptions(options);

    options.window.controls = options.window.controls.filter((o) => !["migrate"].includes(o.action));

    return options;
  }

  _configureRenderParts(options) {
    if (this.limited) {
      return {
        limited: {
          template: `modules/${moduleId}/templates/actors/limited-sheet.hbs`,
          scrollable: [".biography"],
        },
      };
    }

    return super._configureRenderParts(options);
  }

  async _prepareContext(options) {
    const actor = this.actor;
    const system = actor.system;

    const editable = this.isEditable;
    const safeEditable = editable && !this.isFragile;
    const isOwner = actor.isOwner;

    const context = {
      moduleId: pf1ks.config.moduleId,
      editable: safeEditable,
      isOwner,
      locked: !safeEditable,
      edit: safeEditable && this.isEdit,
      play: safeEditable && this.isPlay,

      actor,
      system,
      fields: system.schema.fields,

      limited: this.limited,
      cssClass: isOwner ? "editable" : "locked",
      tabs: {},
    };

    for (const groupId of Object.keys(this.constructor.TABS)) {
      context.tabs[groupId] = this._prepareTabs(groupId);
    }

    return context;
  }

  async _preparePartContext(partId, context, options) {
    switch (partId) {
      case "summary":
        this._prepareSummary(context);
        break;
      case "features":
        this._prepareFeatures(context);
        break;
      case "magicItems":
        this._prepareMagicItems(context);
        break;
      case "notes":
        await this._prepareNotes(context);
        break;
    }

    return context;
  }

  _prepareSummary(context) {
    // selectors
    context.alignmentOptions = pf1.config.alignments;
    context.governmentOptions = pf1ks.config.settlementGovernments;
    context.sizeOptions = pf1ks.config.settlementSizes;

    // labels
    context.sizeLabel = pf1ks.config.settlementSizes[context.system.attributes.size];

    // modifiers
    context.modifiers = [];
    for (const [mod, label] of Object.entries(pf1ks.config.settlementModifiers)) {
      context.modifiers.push({ id: mod, label, value: context.system.modifiers[mod] });
    }
  }

  _prepareFeatures(context) {
    context.features = Object.values(pf1.config.sheetSections.settlementFeature)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of context.actor.itemTypes[pf1ks.config.featureId]) {
      const section = context.features.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("features", context.features);
  }

  _prepareMagicItems(context) {
    context.magicItems = Object.entries(pf1ks.config.magicItemTypes).map(([key, label]) => {
      const itemType = context.system.magicItems[key];

      return {
        ...itemType,
        key,
        label,
        current: itemType.current,
        error:
          itemType.current > itemType.max.total
            ? game.i18n.format("PF1KS.TooManyMagicItems", { max: itemType.max.total })
            : undefined,
      };
    });
  }

  async _prepareNotes(context) {
    const enrichOptions = {
      secrets: context.isOwner,
      rollData: context.actor.getRollData(),
      relativeTo: context.actor,
      evaluate: false,
    };

    const notes = context.system.notes.value;
    if (notes) {
      context.notesHTML = await CONFIG.ux.TextEditor.enrichHTML(notes, enrichOptions);
    } else {
      const noDesc = "<p class='placeholder'>" + game.i18n.localize("PF1.NoNotes") + "</p>";
      context.notesHTML = noDesc;
    }
  }

  /**
   * Sheet Actions
   */
  static _deleteMagicItem(event, target) {
    event.preventDefault();

    const itemType = target.closest(".magic-item-container").dataset.type;
    const itemId = target.closest(".magic-item").dataset.itemId;

    const magicItems = this.actor.system.magicItems[itemType].items;
    const deletedItem = magicItems.splice(itemId, 1)[0];

    this._onDelete({
      button: target,
      title: game.i18n.format("PF1.Delete.Item.Title", { name: deletedItem }),
      content: `<p>${game.i18n.localize("PF1.Delete.Item.Confirm")}</p>`,
      onDelete: () => this.actor.update({ [`system.magicItems.${itemType}.items`]: magicItems }),
    });
  }

  async _onDelete({ button, title, content, onDelete }) {
    if (button.disabled) {
      return;
    }
    button.disabled = true;

    const confirm = await foundry.applications.api.DialogV2.confirm({
      window: { title, icon: "fa-solid fa-trash" },
      classes: ["pf1-v2", "delete-item", "pf1ks"],
      content,
      rejectClose: false,
      modal: true, // Require dialog to be resolved
    });

    if (confirm) {
      onDelete();
    }

    button.disabled = false;
    return confirm;
  }

  // overrides
  _focusTabByItem(item) {
    let tabId;
    switch (item.type) {
      case pf1ks.config.featureId:
        tabId = "features";
        break;
    }

    if (tabId) {
      this.changeTab(tabId, "primary");
    }
  }

  async _getTooltipContext(fullId, context) {
    const actor = this.actor;
    const actorData = actor.system;

    // Lazy roll data
    const lazy = {
      get rollData() {
        this._cache ??= actor.getRollData();
        return this._cache;
      },
    };

    const getNotes = async (context) =>
      (await actor.getContextNotesParsed(context, { rollData: lazy.rollData, roll: false })).map((n) => n.text);

    let header, subHeader;
    const details = [];
    const paths = [];
    const sources = [];
    let notes;

    const re = /^(?<id>[\w-]+)(?:\.(?<detail>.*))?$/.exec(fullId);
    const { id, detail } = re?.groups ?? {};

    switch (id) {
      case "danger":
      case "maxBaseValue":
      case "purchaseLimit":
      case "spellcasting":
        paths.push({
          path: `@attributes.${id}.total`,
          value: actorData.attributes[id].total,
        });
        sources.push({
          sources: actor.getSourceDetails(`system.attributes.${id}.total`),
          untyped: true,
        });
        break;
      case "alignment":
      case "government":
        Object.entries(pf1ks.config.settlementModifiers).forEach(([mod, label]) => {
          if (actorData.modifiers[mod][id]) {
            paths.push({
              path: label,
              value: actorData.modifiers[mod][id].signedString(),
            });
          }
        });
        if (actorData.attributes.spellcasting[id]) {
          paths.push({
            path: pf1ks.config.settlementAttributes.spellcasting,
            value: actorData.attributes.spellcasting[id].signedString(),
          });
        }
        break;
      case "corruption":
      case "crime":
      case "productivity":
      case "law":
      case "lore":
      case "society":
        paths.push({
          path: `@modifiers.${id}.total`,
          value: actorData.modifiers[id].total,
        });
        sources.push({
          sources: actor.getSourceDetails(`system.modifiers.${id}.total`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_${id}`);
        break;
      case "magic-items":
        paths.push(
          {
            path: `@magicItems.${detail}.current`,
            value: actorData.magicItems[detail].current,
          },
          {
            path: `@magicItems.${detail}.max.base`,
            value: actorData.magicItems[detail].max.base,
          },
          {
            path: `@magicItems.${detail}.max.total`,
            value: actorData.magicItems[detail].max.total,
          }
        );
        sources.push({
          sources: actor.getSourceDetails(`system.magicItems.${detail}.max.total`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_magic_item_${detail}`);
        break;

      default:
        throw new Error(`Invalid extended tooltip identifier "${fullId}"`);
    }

    context.header = header;
    context.subHeader = subHeader;
    context.details = details;
    context.paths = paths;
    context.sources = sources;
    context.notes = notes ?? [];
  }
}
