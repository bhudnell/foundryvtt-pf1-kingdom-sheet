import { HexStore } from "../../canvas/hexStore.mjs";
import { kingdomId, moduleId } from "../../config/config.mjs";
import { computeHexEffects } from "../../util/terrain.mjs";
import { findLargestSmallerNumber, renameKeys } from "../../util/utils.mjs";
import { KingdomSettings } from "../kingdom-settings.mjs";

export class KingdomSheet extends pf1.applications.actor.abstract.ActorSheetPF {
  static PRELOAD_TEMPLATES = [`modules/${moduleId}/templates/actors/limited-sheet.hbs`];

  static SHEET_CONFIG = {
    label: "PF1KS.Sheet.Kingdom",
    types: [kingdomId],
    makeDefault: true,
  };

  static DEFAULT_OPTIONS = {
    classes: ["pf1ks", "kingdom"],
    position: {
      height: 740,
      width: 680,
    },
    window: {
      controls: [
        {
          icon: "fa-solid fa-gears",
          label: "PF1.Settings",
          action: "settings",
          ownership: "OBSERVER",
        },
      ],
    },
    actions: {
      toggleItemData: this._toggleItemData,

      rollKingdomStat: this._rollKingdomStat,
      rollEventChance: this._rollEventChance,

      createViceroy: this._createViceroy,
      deleteViceroy: this._deleteViceroy,

      createSettlement: this._createSettlement,
      editSettlement: this._editSettlement,
      deleteSettlement: this._deleteSettlement,

      createArmy: this._createArmy,
      editArmy: this._editArmy,
      deleteArmy: this._deleteArmy,

      settings: this._onOpenSettings,
    },
  };

  static PARTS = {
    main: {
      root: true,
      template: `modules/${moduleId}/templates/actors/kingdom-sheet.hbs`,
    },
    summary: {
      template: `modules/${moduleId}/templates/actors/kingdom/summary.hbs`,
    },
    leadership: {
      template: `modules/${moduleId}/templates/actors/kingdom/leadership.hbs`,
    },
    settlements: {
      template: `modules/${moduleId}/templates/actors/kingdom/settlements.hbs`,
    },
    terrain: {
      template: `modules/${moduleId}/templates/actors/kingdom/terrain.hbs`,
    },
    events: {
      template: `modules/${moduleId}/templates/actors/kingdom/events.hbs`,
    },
    armies: {
      template: `modules/${moduleId}/templates/actors/kingdom/armies.hbs`,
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
        { id: "leadership", label: "PF1KS.LeadershipLabel" },
        { id: "settlements", label: "PF1KS.Settlements" },
        { id: "terrain", label: "PF1KS.TerrainLabel" },
        { id: "events", label: "PF1KS.Events" },
        { id: "armies", label: "PF1KS.Armies" },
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
    console.error(KingdomSheet.DEFAULT_OPTIONS);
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
      fields: actor.system.schema.fields,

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
      case "leadership":
        this._prepareLeadership(context);
        break;
      case "settlements":
        this._prepareSettlements(context);
        break;
      case "terrain":
        this._prepareTerrain(context);
        break;
      case "events":
        this._prepareEvents(context);
        break;
      case "armies":
        this._prepareArmies(context);
        break;
      case "notes":
        this._prepareNotes(context);
        break;
    }

    return context;
  }

  _prepareSummary(context) {
    // selectors
    context.alignmentOptions = pf1.config.alignments;
    context.governmentOptions = pf1ks.config.kingdomGovernments;
    context.holidayOptions = pf1ks.config.edicts.holiday;
    context.promotionOptions = pf1ks.config.edicts.promotion;
    context.taxationOptions = pf1ks.config.edicts.taxation;

    // summary
    context.governmentLabel = pf1ks.config.kingdomGovernments[context.system.government];

    // kingdom stats
    context.stats = [];
    for (const [stat, label] of Object.entries(pf1ks.config.kingdomStats)) {
      context.stats.push({ id: stat, label, value: context.system[stat] });
    }

    // kingdom modifiers
    context.modifiers = Object.entries(pf1ks.config.settlementModifiers).map(([key, label]) => ({
      id: key,
      value: context.system.modifiers[key],
      label,
    }));

    // actions per turn
    const sizeBonus = findLargestSmallerNumber(
      Object.keys(pf1ks.config.actionsPerTurn).map((k) => Number(k)),
      context.system.size || 1
    );
    const { fame, ...perTurnRaw } = pf1ks.config.actionsPerTurn[sizeBonus];
    const perTurn = renameKeys(perTurnRaw, pf1ks.config.actionsPerTurnLabels);
    context.perTurn = perTurn;
    context.infinity = Infinity;

    // notifications
    if (context.system.unrest > 10 && context.system.unrest < 20) {
      context.unrestError = game.i18n.localize("PF1KS.UnrestWarning");
    }
    if (context.system.unrest > 19) {
      context.unrestError = game.i18n.localize("PF1KS.UnrestError");
    }
    if (context.system.fame.base + context.system.infamy.base > fame) {
      context.fameInfamyError = game.i18n.localize("PF1KS.FamyInfamyError");
    }
    if (context.system.fame.base + context.system.infamy.base < fame) {
      context.fameInfamyError = game.i18n.localize("PF1KS.MissingFamyInfamyError");
    }
  }

  _prepareLeadership(context) {
    // non-viceroy leadership
    context.leaders = Object.entries(context.system.leadership).reduce((acc, [key, leader]) => {
      if (key === "viceroys") {
        return acc;
      }

      const data = {
        roleLabel: pf1ks.config.leadershipRoles[leader.role],
        key,
        actorId: leader.actorId,
        skillBonus: leader.skillBonus,
        skillBonusLabel: pf1ks.config.leadershipSkillBonuses[leader.skillBonusType],
        bonus: leader.bonus,
        showSelector: false,
        bonusType: leader.bonusType,
        bonusTypeLabel: pf1ks.config.leadershipBonusOptions[leader.bonusType],
      };
      if (leader.role === "ruler") {
        data.showSelector = context.system.size < 101;
        data.bonusOptions = context.system.size < 26 ? pf1ks.config.kingdomStats : pf1ks.config.leadershipBonusTwoStats;
      } else if (leader.role === "spymaster") {
        data.showSelector = true;
        data.bonusOptions = pf1ks.config.kingdomStats;
      }

      acc.push(data);
      return acc;
    }, []);

    // viceroys
    context.viceroys = context.system.leadership.viceroys.map((viceroy) => {
      return {
        id: viceroy.id,
        roleLabel: pf1ks.config.leadershipRoles[viceroy.role],
        actorId: viceroy.actorId,
        skillBonus: viceroy.skillBonus,
        skillBonusLabel: pf1ks.config.leadershipSkillBonuses[viceroy.skillBonusType],
        bonus: viceroy.bonus,
        bonusTypeLabel: pf1ks.config.leadershipBonusOptions[viceroy.bonusType],
      };
    });

    const leadershipOptions = { "": "" };
    game.actors
      .filter(
        (actor) =>
          actor.permission > CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE &&
          (actor.type === "character" || actor.type === "npc")
      )
      .forEach((actor) => (leadershipOptions[actor.id] = actor.name));
    context.validLeadershipOptions = leadershipOptions;
  }

  _prepareSettlements(context) {
    context.settlements = context.system.settlementProxies.map(({ id, actor }) => ({
      id,
      img: actor.img,
      name: actor.name,
      system: {
        ...actor.system,
        attributes: {
          ...actor.system.attributes,
          size: pf1ks.config.settlementSizes[actor.system.attributes.size],
        },
      },
    }));
  }

  _prepareTerrain(context) {
    const createEffectTotals = () => ({
      economy: 0,
      loyalty: 0,
      stability: 0,
      consumption: 0,
      bonusBP: 0,
      defense: 0,
    });

    const addEffect = (item, effect) => {
      const target = effect.target.replace(`${pf1ks.config.changePrefix}_`, "");

      if (target in item) {
        item[target] += effect.formula;
      }
    };

    const sceneItems = [];
    const improvementItems = new Map();
    const specialTerrainItems = new Map();

    for (const scene of game.scenes.filter((scene) => HexStore.isKingdomScene(scene))) {
      const hexes = HexStore.getKingdomHexes(this.actor.id, scene);

      const sceneItem = {
        name: scene.name,
        hexes: hexes.length,
        ...createEffectTotals(),
      };

      for (const hex of hexes) {
        // Count every improvement present on the hex.
        for (const improvementId of hex.improvements ?? []) {
          let item = improvementItems.get(improvementId);

          if (!item) {
            item = {
              name: pf1ks.config.terrainImprovement[improvementId].name,
              quantity: 0,
              ...createEffectTotals(),
            };

            improvementItems.set(improvementId, item);
          }

          item.quantity++;
        }

        // Count every special terrain present on the hex.
        for (const specialTerrainId of hex.specialTerrain ?? []) {
          let item = specialTerrainItems.get(specialTerrainId);

          if (!item) {
            item = {
              name: pf1ks.config.specialTerrain[specialTerrainId].name,
              quantity: 0,
              ...createEffectTotals(),
            };

            specialTerrainItems.set(specialTerrainId, item);
          }

          item.quantity++;
        }

        // Apply effects to the scene and the appropriate source item.
        for (const effect of computeHexEffects(hex)) {
          addEffect(sceneItem, effect);

          const items = effect.sourceType === "terrainImprovement" ? improvementItems : specialTerrainItems;
          const item = items.get(effect.sourceId);
          if (item) {
            addEffect(item, effect);
          }
        }
      }

      sceneItems.push(sceneItem);
    }

    context.terrain = [
      {
        id: "scenes",
        label: game.i18n.localize("PF1KS.Scenes"),
        items: sceneItems.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
      },
      {
        id: "improvements",
        label: game.i18n.localize("PF1KS.Improvements"),
        items: [...improvementItems.values()].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        ),
      },
      {
        id: "specialTerrain",
        label: game.i18n.localize("PF1KS.SpecialTerrain"),
        items: [...specialTerrainItems.values()].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        ),
      },
    ];

    this._applyItemSectionFilters("terrain", context.terrain);
  }

  _prepareEvents(context) {
    context.eventChance = context.system.eventLastTurn ? 25 : 75;

    context.events = Object.values(pf1.config.sheetSections.kingdomEvent)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of this.actor.itemTypes[pf1ks.config.kingdomEventId]) {
      const section = context.events.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }
    for (const i of this.actor.system.settlementProxies.flatMap(
      (proxy) => proxy.actor.itemTypes[pf1ks.config.settlementEventId]
    )) {
      i.settlementName = i.parent.name;

      const section = context.events.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("events", context.events);
  }

  _prepareArmies(context) {
    context.armies = context.system.armies.map((army) => ({
      id: army.id,
      img: army.actor.img,
      name: army.actor.name,
      system: army.actor.system,
    }));
  }

  async _prepareNotes(context) {
    const enrichOptions = {
      secrets: this.actor.isOwner,
      rollData: this.actor.rollData,
      relativeTo: this.actor,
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

    const itemId = target.closest(".item[data-item-id]").dataset.itemId;
    const item = this.actor.items.get(itemId);
    const property = target.dataset.name;

    const updateData = { system: {} };
    foundry.utils.setProperty(updateData.system, property, !foundry.utils.getProperty(item.system, property));

    item.update(updateData);
  }

  static _rollKingdomStat(event, target) {
    event.preventDefault();
    const kingdomStat = target.closest(".kingdom-stat").dataset.kingdomStat;
    this.actor.rollKingdomStat(kingdomStat, { actor: this.actor });
  }

  static _rollEventChance(event, target) {
    event.preventDefault();
    this.actor.rollEvent({ actor: this.actor });
  }

  static _createViceroy(event, target) {
    event.preventDefault();

    const viceroys = foundry.utils.duplicate(this.actor.system.leadership.viceroys ?? []);
    viceroys.push({
      role: "viceroy",
    });

    this._onSubmit(event, {
      updateData: { "system.leadership.viceroys": viceroys },
    });
  }

  static _deleteViceroy(event, target) {
    event.preventDefault();

    const viceroyId = target.closest(".item").dataset.itemId;
    const viceroys = foundry.utils.duplicate(this.actor.system.leadership.viceroys ?? []);
    viceroys.findSplice((viceroy) => viceroy.id === viceroyId);

    this._onDelete({
      button: target,
      title: game.i18n.localize("PF1KS.DeleteViceroy"),
      content: `<p>${game.i18n.localize("PF1KS.DeleteViceroyConfirmation")}</p>`,
      onDelete: () =>
        this._onSubmit(event, {
          updateData: { "system.leadership.viceroys": viceroys },
        }),
    });
  }

  static async _createSettlement(event, target) {
    event.preventDefault();

    const newSettlement = await Actor.create({
      name: game.i18n.localize("PF1KS.NewSettlement"),
      type: pf1ks.config.settlementId,
      "prototypeToken.actorLink": true,
    });

    return this._createSettlementProxy(event, newSettlement._id);
  }

  static _editSettlement(event, target) {
    event.preventDefault();
    const settlementId = target.closest(".item").dataset.id;
    const settlement = this.actor.system.settlementProxies.find((settlement) => settlement.id === settlementId);

    settlement.actor.sheet.render(true, { focus: true });
  }

  static _deleteSettlement(event, target) {
    event.preventDefault();

    const settlementId = target.closest(".item").dataset.id;
    const settlements = foundry.utils.duplicate(this.actor.system.settlementProxies ?? []);
    const deletedSettlement = settlements.findSplice((settlement) => settlement.id === settlementId);
    const deletedSettlementActor = this.actor.system.settlementProxies.find(
      (settlement) => settlement.id === deletedSettlement.id
    ).actor;

    this._onDelete({
      button: target,
      title: game.i18n.format("PF1KS.DeleteSettlementTitle", { name: deletedSettlementActor?.name }),
      content: `<p>${game.i18n.localize("PF1KS.DeleteSettlementConfirmation")}</p>`,
      onDelete: async () => {
        await this._onSubmit(event, {
          updateData: { "system.settlementProxies": settlements },
        });

        await deletedSettlementActor.update({
          "system.-=kingdom": null,
        });
      },
    });
  }

  static async _createArmy(event, target) {
    event.preventDefault();

    const newArmy = await Actor.create({
      name: game.i18n.localize("PF1KS.NewArmy"),
      type: pf1ks.config.armyId,
      "prototypeToken.actorLink": true,
    });

    return this._createArmyProxy(event, newArmy._id);
  }

  static _editArmy(event, target) {
    event.preventDefault();
    const armyId = target.closest(".item").dataset.id;
    const army = this.actor.system.armies.find((army) => army.id === armyId);

    army.actor.sheet.render(true, { focus: true });
  }

  static _deleteArmy(event, target) {
    event.preventDefault();

    const armyId = target.closest(".item").dataset.id;
    const armies = foundry.utils.duplicate(this.actor.system.armies ?? []);
    const deletedArmy = armies.findSplice((army) => army.id === armyId);
    const deletedArmyActor = this.actor.system.armies.find((army) => army.id === deletedArmy.id).actor;

    this._onDelete({
      button: target,
      title: game.i18n.format("PF1KS.DeleteArmyTitle", { name: deletedArmyActor?.name }),
      content: `<p>${game.i18n.localize("PF1KS.DeleteArmyConfirmation")}</p>`,
      onDelete: async () => {
        await this._onSubmit(event, {
          updateData: { "system.armies": armies },
        });

        await deletedArmyActor.update({
          "system.-=kingdom": null,
        });
      },
    });
  }

  static _onOpenSettings(event, target) {
    const app =
      Object.values(this.actor.apps).find((app) => app instanceof KingdomSettings) ??
      new KingdomSettings({ document: this.actor });

    app.render(true);
  }

  /**
   * Create/delete helpers
   */

  // TODO this might need to be static?
  async _createSettlementProxy(event, actorId) {
    const settlements = foundry.utils.duplicate(this.actor.system.settlementProxies ?? []);
    settlements.push({
      id: foundry.utils.randomID(),
      actor: actorId,
    });

    // add the kingdom link to the settlement
    const settlement = await fromUuid(`Actor.${actorId}`);
    await settlement.update({
      "system.kingdom": {
        id: foundry.utils.randomID(),
        actor: this.actor._id,
      },
    });

    await this._onSubmit(event, {
      updateData: { "system.settlementProxies": settlements },
    });
  }

  // TODO might need to be static?
  async _createArmyProxy(event, actorId) {
    const armies = foundry.utils.duplicate(this.actor.system.armies ?? []);
    armies.push({
      id: foundry.utils.randomID(),
      actor: actorId,
    });

    // add the kingdom link to the army
    const army = await fromUuid(`Actor.${actorId}`);
    await army.update({
      "system.kingdom": {
        id: foundry.utils.randomID(),
        actor: this.actor._id,
      },
    });

    await this._onSubmit(event, {
      updateData: { "system.armies": armies },
    });
  }

  // TODO might need to be static?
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
  }

  // overrides
  // this function is almost identical to the system function on actor-sheet.mjs, except it allows
  // the turn of events to match the kingdom turn
  _onItemCreate(event) {
    event.preventDefault();
    const el = event.currentTarget;

    const [categoryId, sectionId] = el.dataset.create?.split(".") ?? [];
    const createData = foundry.utils.deepClone(pf1.config.sheetSections[categoryId]?.[sectionId]?.create);
    if (!createData) {
      throw new Error(`No creation data found for "${categoryId}.${sectionId}"`);
    }
    const type = createData.type || el.dataset.type;
    const subType = createData.system?.subType;

    // This is the part I had to add
    if (type === pf1ks.config.kingdomEventId) {
      createData.system ??= {};
      createData.system.turn = this.actor.system.turn;
    }
    // End of added stuff

    createData.name = Item.implementation.defaultName({ type, subType, parent: this.actor });
    const newItem = new Item.implementation(createData);

    this._sortNewItem(newItem);

    // Get old items of same general category
    const oldItems = this.actor.itemTypes[type]
      .filter((oldItem) => pf1.utils.isItemSameSubGroup(newItem, oldItem))
      .sort((a, b) => b.sort - a.sort);

    if (oldItems.length) {
      // Ensure no duplicate names occur
      const baseName = newItem.name;
      let newName = baseName;
      let i = 2;
      const names = new Set(oldItems.map((i) => i.name));
      while (names.has(newName)) {
        newName = `${baseName} (${i++})`;
      }

      if (newName !== newItem.name) {
        newItem.updateSource({ name: newName });
      }
    }

    return Item.implementation.create(newItem.toObject(), { parent: this.actor, renderSheet: true });
  }

  // this function is almost identical to the system function on actor-sheet.mjs, except it
  // allows the turn of events to match the kingdom turn when dropped, and removes some of the
  // unnecessary stuff
  async _onDropItem(event, data) {
    if (!this.actor.isOwner) {
      return void ui.notifications.warn("PF1.Error.NoActorPermission", { localize: true });
    }

    const sourceItem = await Item.implementation.fromDropData(data);

    const sameActor = sourceItem.actor === this.actor;

    const itemData = game.items.fromCompendium(sourceItem, {
      clearFolder: true,
      keepId: sameActor,
      clearSort: !sameActor,
    });

    // this is the new stuff
    // event handling
    if (itemData.type === pf1ks.config.kingdomEventId) {
      itemData.system.turn = this.actor.system.turn;
    }
    // end of new stuff

    // Handle item sorting within the same actor
    if (sameActor) {
      return this._onSortItem(event, itemData);
    }

    // Create the owned item
    return this._onDropItemCreate(itemData);
  }

  // allows dropping settlements and armies onto kingdoms
  async _onDropActor(event, data) {
    event.preventDefault();

    const actorData = await Actor.fromDropData(data);

    if (actorData.type !== pf1ks.config.settlementId && actorData.type !== pf1ks.config.armyId) {
      return false;
    }

    // settlement/army is already linked
    if (actorData.system.kingdom) {
      if (actorData.type === pf1ks.config.settlementId) {
        ui.notifications.warn("PF1KS.SettlementAlreadyLinked", { localize: true });
      } else {
        ui.notifications.warn("PF1KS.ArmyAlreadyLinked", { localize: true });
      }
      return false;
    }

    const source = actorData._stats.compendiumSource.split(".")[0];

    let actor;
    if (source === "Actor") {
      actor = await fromUuid(data.uuid);
    } else {
      actor = await Actor.create(actorData.toObject());
    }

    let created;
    if (actor.type === pf1ks.config.settlementId) {
      created = await this._createSettlementProxy(event, actor._id);
      this.activateTab("settlements", { group: "primary" });
    } else {
      created = await this._createArmyProxy(event, actor._id);
      this.activateTab("armies", { group: "primary" });
    }
    return created;
  }

  _focusTabByItem(item) {
    let tabId;
    switch (item.type) {
      case pf1ks.config.kingdomEventId:
        tabId = "events";
        break;
    }

    if (tabId) {
      this.activateTab(tabId, { group: "primary" });
    }
  }

  async _getTooltipContext(id, context) {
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

    switch (id) {
      case "controlDC":
        paths.push({
          path: "@controlDC",
          value: actorData.controlDC,
        });
        sources.push({
          sources: actor.getSourceDetails("system.controlDC"),
          untyped: true,
        });
        break;
      case "economy":
      case "loyalty":
      case "stability":
      case "bonusBP":
      case "consumption":
        paths.push({
          path: `@${id}.total`,
          value: actorData[id].total,
        });
        sources.push({
          sources: actor.getSourceDetails(`system.${id}.total`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_${id}`);
        break;
      case "bpStorage":
        paths.push(
          {
            path: "@bpStorage.current",
            value: actorData.bpStorage.current,
          },
          {
            path: "@bpStorage.max",
            value: actorData.bpStorage.max,
          }
        );
        sources.push({
          sources: actor.getSourceDetails("system.bpStorage.max"),
          untyped: true,
        });
        break;
      case "holiday":
        if (actorData.edicts[id]) {
          paths.push(
            {
              path: game.i18n.localize("PF1KS.Loyalty"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].loyalty.signedString(),
            },
            {
              path: game.i18n.localize("PF1KS.Consumption"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].consumption.signedString(),
            }
          );
        }
        break;
      case "promotion":
        if (actorData.edicts[id]) {
          paths.push(
            {
              path: game.i18n.localize("PF1KS.Stability"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].stability.signedString(),
            },
            {
              path: game.i18n.localize("PF1KS.Consumption"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].consumption.signedString(),
            }
          );
        }
        break;
      case "taxation":
        if (actorData.edicts[id]) {
          paths.push(
            {
              path: game.i18n.localize("PF1KS.Economy"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].economy.signedString(),
            },
            {
              path: game.i18n.localize("PF1KS.Loyalty"),
              value: pf1ks.config.edictEffects[id][actorData.edicts[id]].loyalty.signedString(),
            }
          );
        }
        break;
      case "government":
        Object.entries(pf1ks.config.settlementModifiers).forEach(([mod, label]) => {
          if (actorData.modifiers[mod].government) {
            paths.push({
              path: label,
              value: actorData.modifiers[mod].government.signedString(),
            });
          }
        });
        break;
      case "alignment":
        Object.entries(pf1ks.config.kingdomStats).forEach(([stat, label]) => {
          const value = pf1ks.config.alignmentEffects[actorData.alignment]?.[stat];
          if (value) {
            paths.push({
              path: label,
              value: value.signedString(),
            });
          }
        });
        Object.entries(pf1ks.config.settlementModifiers).forEach(([mod, label]) => {
          if (actorData.modifiers[mod].alignment) {
            paths.push({
              path: label,
              value: actorData.modifiers[mod].alignment.signedString(),
            });
          }
        });
        break;
      case "fame":
      case "infamy":
        paths.push(
          {
            path: `@${id}.base`,
            value: actorData[id].base,
          },
          {
            path: `@${id}.total`,
            value: actorData[id].total,
          }
        );
        sources.push({
          sources: actor.getSourceDetails(`system.${id}.total`),
          untyped: true,
        });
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

      default:
        throw new Error(`Invalid extended tooltip identifier "${id}"`);
    }

    context.header = header;
    context.subHeader = subHeader;
    context.details = details;
    context.paths = paths;
    context.sources = sources;
    context.notes = notes ?? [];
  }

  // needed to allow filtering of settlement items and hexes
  // mostly the same, the only difference is i added a data.name field that skips getting the item
  // and just usees the name directly
  _searchFilterCommit(event) {
    const search = this._filters.search[event.target.dataset.category].toLowerCase();
    const category = event.target.dataset.category;

    if (this.effectiveSearch[category] === search && !this.searchRefresh) {
      return;
    }

    this.effectiveSearch[category] = search;
    this.searchRefresh = false;

    event.target
      .closest(".tab")
      ?.querySelectorAll(".item-list .item")
      .forEach((el) => {
        if (!search.length) {
          el.classList.remove("hidden");
          return;
        }

        const name = el.dataset.name?.toLowerCase() ?? "";
        el.classList.toggle("hidden", !name.includes(search));
      });
  }
}
