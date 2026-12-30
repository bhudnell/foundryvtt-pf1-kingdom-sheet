import { armyId, moduleId } from "../../config/config.mjs";

export class ArmySheet extends pf1.applications.actor.abstract.ActorSheetPF {
  static PRELOAD_TEMPLATES = [`modules/${moduleId}/templates/actors/limited-sheet.hbs`];

  static SHEET_CONFIG = {
    label: "PF1KS.Sheet.Army",
    types: [armyId],
    makeDefault: true,
  };

  static DEFAULT_OPTIONS = {
    classes: ["pf1ks", "army"],
    actions: {
      toggleItemData: this._toggleItemData,
      togglePairedResource: this._togglePairedResource,

      rollAttribute: this._rollAttribute,

      selectCommander: this._selectCommander,
      editCommander: this._editCommander,
      removeCommander: this._removeCommander,
    },
  };

  static PARTS = {
    main: {
      root: true,
      template: `modules/${moduleId}/templates/actors/army-sheet.hbs`,
    },
    summary: {
      template: `modules/${moduleId}/templates/actors/army/summary.hbs`,
    },
    features: {
      template: `modules/${moduleId}/templates/actors/army/features.hbs`,
    },
    commander: {
      template: `modules/${moduleId}/templates/actors/army/commander.hbs`,
    },
    conditions: {
      template: `modules/${moduleId}/templates/actors/army/conditions.hbs`,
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
        { id: "commander", label: "PF1KS.Army.Commander" },
        { id: "conditions", label: "PF1.ConditionPlural" },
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
      case "commander":
        this._prepareCommander(context);
        break;
      case "conditions":
        this._prepareConditions(context);
        break;
      case "notes":
        await this._prepareNotes(context);
        break;
    }

    return context;
  }

  _prepareSummary(context) {
    // selectors
    context.hdOptions = Object.fromEntries(Object.keys(pf1ks.config.armyHD).map((key) => [key, key]));
    context.sizeOptions = pf1ks.config.armySizes;
    context.strategyOptions = pf1ks.config.armyStrategy;

    // labels
    context.alignmentLabel = pf1.config.alignments[context.system.alignment];
  }

  _prepareFeatures(context) {
    context.features = Object.values(pf1.config.sheetSections.armyFeature)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of context.actor.itemTypes[pf1ks.config.tacticId]) {
      const section = context.features.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }
    for (const i of context.actor.itemTypes[pf1ks.config.specialId]) {
      const section = context.features.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("features", context.features);
  }

  _prepareCommander(context) {
    // boons
    context.boons = Object.values(pf1.config.sheetSections.armyCommander)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of context.actor.itemTypes[pf1ks.config.boonId]) {
      const section = context.boons.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("boons", context.boons);
  }

  _prepareConditions(context) {
    context.conditions = pf1.registry.conditions
      .filter((c) => c.id.startsWith(pf1ks.config.changePrefix))
      .map((cond) => ({
        id: cond.id,
        img: cond.texture,
        active: context.actor.statuses.has(cond.id),
        label: cond.name,
        compendium: cond.journal,
      }));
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
  static _toggleItemData(event, target) {
    event.preventDefault();

    const itemId = target.closest(".item").dataset.itemId;
    const item = this.actor.items.get(itemId);
    const property = target.dataset.name;

    const updateData = { system: {} };
    foundry.utils.setProperty(updateData.system, property, !foundry.utils.getProperty(item.system, property));

    item.update(updateData);
  }

  static async _togglePairedResource(event, target) {
    const pair = target.dataset.pair;

    if (target.checked) {
      await this.actor.update({ "system.resources": { [pair]: false } });
    }
  }

  static _rollAttribute(event, target) {
    event.preventDefault();
    const attribute = target.dataset.attribute;
    this.actor.system.rollAttribute(attribute);
  }

  static async _selectCommander(event, target) {
    target.disable = true;

    try {
      const newCommander = await pf1.utils.dialog.getActor({
        // document: true,
        actors: game.actors.filter(
          (a) =>
            ["character", "npc"].includes(a.type) &&
            a.testUserPermission(game.user, CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED)
        ),
        empty: false,
      });

      if (!newCommander) {
        return;
      }

      await this.actor.update({ "system.commander.actor": newCommander.id });
    } finally {
      target.disable = false;
    }
  }
  static _editCommander(event, target) {
    this.actor.system.commander.actor.sheet.render(true);
  }

  static _removeCommander(event, target) {
    this.actor.update({ "system.commander.actor": null });
  }

  _focusTabByItem(item) {
    let tabId;
    switch (item.type) {
      case pf1ks.config.boonId:
        tabId = "commander";
        break;
      case pf1ks.config.specialId:
      case pf1ks.config.tacticId:
        tabId = "features";
        break;
    }

    if (tabId) {
      this.changeTab(tabId, "primary");
    }
  }

  async _getTooltipContext(fullId, context) {
    const actor = this.actor;
    const system = actor.system;

    // Lazy roll data
    const lazy = {
      get rollData() {
        this._cache ??= actor.getRollData();
        return this._cache;
      },
    };

    const getNotes = async (context, all = true) => {
      const notes = await actor.getContextNotesParsed(context, { all, rollData: lazy.rollData, roll: false });
      return notes.map((n) => n.text);
    };

    let header, subHeader, hint;
    const details = [];
    const paths = [];
    const sources = [];
    let notes;

    const re = /^(?<id>[\w-]+)(?:\.(?<detail>.*))?$/.exec(fullId);
    const { id, detail } = re?.groups ?? {};

    switch (id) {
      case "acr":
        paths.push({
          path: "@acr",
          value: system.acr,
        });
        break;
      case "hp":
        paths.push(
          {
            path: "@hp.current",
            value: system.hp.current,
          },
          {
            path: "@hp.max",
            value: system.hp.max,
          }
        );
        break;
      case "size":
        paths.push({
          path: "@size",
          value: system.size,
        });
        break;
      case "speed":
        sources.push(
          {
            sources: actor.getSourceDetails("system.speed.total"),
            untyped: true,
          },
          {
            sources: actor.getSourceDetails("system.speed.base"),
            untyped: true,
          }
        );
        paths.push(
          {
            path: "@speed.base",
            value: system.speed.base,
            unit: game.i18n.localize("PF1KS.Army.SpeedUnit"),
          },
          {
            path: "@speed.total",
            value: system.speed.total,
            unit: game.i18n.localize("PF1KS.Army.SpeedUnit"),
          }
        );
        break;
      case "morale":
        paths.push(
          {
            path: "@morale.base",
            value: system.morale.base,
          },
          {
            path: "@morale.commander",
            value: system.morale.commander,
          },
          {
            path: "@morale.total",
            value: system.morale.total,
          }
        );
        sources.push({
          sources: actor.getSourceDetails("system.morale.total"),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_morale`);
        break;
      case "dv":
      case "om":
      case "consumption":
        paths.push(
          {
            path: `@${id}.base`,
            value: system[id].base,
          },
          {
            path: `@${id}.total`,
            value: system[id].total,
          }
        );
        if (id === "consumption") {
          paths.push({
            path: `@${id}.scaleFactor`,
            value: system[id].scaleFactor,
          });
        }
        sources.push({
          sources: actor.getSourceDetails(`system.${id}.total`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_${id}`);
        break;
      case "strategy":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.DV"),
            value: ((system.strategy - 2) * -2).signedString(),
          },
          {
            path: game.i18n.localize("PF1KS.Army.OM"),
            value: ((system.strategy - 2) * 2).signedString(),
          },
          {
            path: game.i18n.localize("PF1.Damage.Bonus"),
            value: ((system.strategy - 2) * 3).signedString(),
          }
        );
        break;
      case "impArmor":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.DV"),
            value: "+1",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: Math.max(Math.floor(system.consumption.scaleFactor), 1).signedString(),
          }
        );
        break;
      case "magArmor":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.DV"),
            value: "+2",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: Math.max(Math.floor(2 * system.consumption.scaleFactor), 1).signedString(),
          }
        );
        break;
      case "impWeapons":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.OM"),
            value: "+1",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: Math.max(Math.floor(system.consumption.scaleFactor), 1).signedString(),
          }
        );
        break;
      case "magWeapons":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.OM"),
            value: "+2",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: Math.max(Math.floor(2 * system.consumption.scaleFactor), 1).signedString(),
          }
        );
        break;
      case "ranged":
        paths.push({
          path: game.i18n.localize("PF1KS.Consumption"),
          value: Math.max(Math.floor(system.consumption.scaleFactor), 1).signedString(),
        });
        break;
      case "mounts":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.DV"),
            value: "+2",
          },
          {
            path: game.i18n.localize("PF1KS.Army.OM"),
            value: "+2",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: Math.max(Math.floor(system.consumption.scaleFactor), 1).signedString(),
          }
        );
        break;
      case "siege":
        paths.push(
          {
            path: game.i18n.localize("PF1KS.Army.OM"),
            value: "+2",
          },
          {
            path: game.i18n.localize("PF1KS.Consumption"),
            value: game.i18n.localize("PF1KS.Army.Resources.SiegeCost"),
          }
        );
        break;
      case "damage":
        paths.push({
          path: "@damage.total",
          value: system.damage.total,
        });
        sources.push({
          sources: actor.getSourceDetails("system.damage.total"),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_damage`);
        break;
      case "maxTactics":
        sources.push({
          sources: actor.getSourceDetails("system.tactics.max.total"),
          untyped: true,
        });
        break;
      case "commander":
        paths.push(
          {
            path: "@commander.chaMod",
            value: system.commander.chaMod,
          },
          {
            path: "@commander.profSoldier",
            value: system.commander.profSoldier,
          },
          {
            path: "@commander.leadership",
            value: system.commander.leadership,
          }
        );
        break;

      default:
        throw new Error(`Invalid extended tooltip identifier "${id}"`);
    }

    Object.assign(context, {
      header,
      hint,
      subHeader,
      details,
      paths,
      sources,
      notes: notes ?? [],
    });
  }
}
