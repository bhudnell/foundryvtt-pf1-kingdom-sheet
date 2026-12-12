import { HexStore } from "../../canvas/hexStore.mjs";
import { kingdomId } from "../../config/config.mjs";
import { computeHexEffects } from "../../util/terrain.mjs";
import { findLargestSmallerNumber, renameKeys } from "../../util/utils.mjs";

const GRID_COLS = 6;
const GRID_ROWS = 6;

export class KingdomSheet extends pf1.applications.actor.abstract.ActorSheetPF {
  static SHEET_CONFIG = {
    label: "PF1KS.Sheet.Kingdom",
    types: [kingdomId],
    makeDefault: true,
  };

  static get defaultOptions() {
    const options = super.defaultOptions;
    return {
      ...options,
      classes: [...options.classes, "pf1ks", "kingdom"],
      tabs: [
        {
          navSelector: "nav.tabs[data-group='primary']",
          contentSelector: "section.primary-body",
          initial: "summary",
          group: "primary",
        },
      ],
      scrollY: [...options.scrollY, ".subdetails-body"],
      height: 740,
      width: 680,
    };
  }

  get template() {
    return `modules/${pf1ks.config.moduleId}/templates/actors/kingdom/${this.isEditable ? "edit" : "view"}.hbs`;
  }

  async getData() {
    const actor = this.actor;
    const actorData = actor.system;
    const isOwner = actor.isOwner;

    const data = {
      ...this.actor,
      owner: isOwner,
      enrichedNotes: await foundry.applications.ux.TextEditor.implementation.enrichHTML(actorData.notes.value ?? "", {
        rolldata: actor.getRollData(),
        async: true,
        secrets: this.object.isOwner,
        relativeTo: this.actor,
      }),
      editable: this.isEditable,
      cssClass: isOwner ? "editable" : "locked",
    };

    // selectors
    data.alignmentOptions = pf1.config.alignments;
    data.governmentOptions = pf1ks.config.kingdomGovernments;
    data.holidayOptions = pf1ks.config.edicts.holiday;
    data.promotionOptions = pf1ks.config.edicts.promotion;
    data.taxationOptions = pf1ks.config.edicts.taxation;

    // summary
    data.governmentLabel = pf1ks.config.kingdomGovernments[actorData.government];

    // kingdom stats
    data.stats = [];
    for (const [stat, label] of Object.entries(pf1ks.config.kingdomStats)) {
      data.stats.push({ id: stat, label, value: actorData[stat] });
    }

    // kingdom modifiers
    data.modifiers = Object.entries(pf1ks.config.settlementModifiers).map(([key, label]) => ({
      id: key,
      value: actorData.modifiers[key],
      label,
    }));

    // actions per turn
    const sizeBonus = findLargestSmallerNumber(
      Object.keys(pf1ks.config.actionsPerTurn).map((k) => Number(k)),
      actorData.size || 1
    );
    const { fame, ...perTurnRaw } = pf1ks.config.actionsPerTurn[sizeBonus];
    const perTurn = renameKeys(perTurnRaw, pf1ks.config.actionsPerTurnLabels);
    data.perTurn = perTurn;
    data.infinity = Infinity;

    // non-viceroy leadership
    data.leaders = Object.entries(actorData.leadership).reduce((acc, [key, leader]) => {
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
        data.showSelector = actorData.size < 101;
        data.bonusOptions = actorData.size < 26 ? pf1ks.config.kingdomStats : pf1ks.config.leadershipBonusTwoStats;
      } else if (leader.role === "spymaster") {
        data.showSelector = true;
        data.bonusOptions = pf1ks.config.kingdomStats;
      }

      acc.push(data);
      return acc;
    }, []);

    // viceroys
    data.viceroys = actorData.leadership.viceroys.map((viceroy) => {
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
    data.validLeadershipOptions = leadershipOptions;

    data.sections = this._prepareItems();

    // settlements
    data.settlements = this._prepareSettlements();

    // events
    data.eventChance = actorData.eventLastTurn ? 25 : 75;

    // armies
    data.armies = this._prepareArmies();

    // settings
    data.settings = this._prepareSettings();
    data.optionalRules = this._prepareOptionalRules();
    data.hexColor = {
      label: pf1ks.config.settings.color,
      value: actorData.settings.color,
    };

    // notifications
    if (actorData.unrest > 10 && actorData.unrest < 20) {
      data.unrestError = game.i18n.localize("PF1KS.UnrestWarning");
    }
    if (actorData.unrest > 19) {
      data.unrestError = game.i18n.localize("PF1KS.UnrestError");
    }
    if (actorData.fame.base + actorData.infamy.base > fame) {
      data.fameInfamyError = game.i18n.localize("PF1KS.FamyInfamyError");
    }
    if (actorData.fame.base + actorData.infamy.base < fame) {
      data.fameInfamyError = game.i18n.localize("PF1KS.MissingFamyInfamyError");
    }

    return data;
  }

  activateListeners(html) {
    super.activateListeners(html);

    html.find(".governmentForms").on("change", (e) => this._onGovernmentToggle(e));
    html.find(".secondRuler").on("change", (e) => this._onSecondRulerToggle(e));
    html.find(".item-toggle-data").on("click", (e) => this._itemToggleData(e));

    html.find(".kingdom-stat .rollable").on("click", (e) => this._onRollKingdomStat(e));
    html.find(".event-chance .rollable").on("click", (e) => this._onRollEventChance(e));

    html.find(".viceroy-create").on("click", (e) => this._onViceroyCreate(e));
    html.find(".viceroy-delete").on("click", (e) => this._onViceroyDelete(e));

    html.find(".settlement-create").on("click", (e) => this._onSettlementCreate(e));
    html.find(".settlement-edit").on("click", (e) => this._onSettlementEdit(e));
    html.find(".settlement-delete").on("click", (e) => this._onSettlementDelete(e));

    html.find(".army-create").on("click", (e) => this._onArmyCreate(e));
    html.find(".army-edit").on("click", (e) => this._onArmyEdit(e));
    html.find(".army-delete").on("click", (e) => this._onArmyDelete(e));
  }

  _prepareItems() {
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

    const terrainSections = [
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

    const eventsSections = Object.values(pf1.config.sheetSections.kingdomEvent).map((data) => ({ ...data }));
    this.actor.itemTypes[pf1ks.config.kingdomEventId]
      .map((i) => i)
      .sort((a, b) => (a.sort || 0) - (b.sort || 0))
      .forEach((e) => {
        const section = eventsSections.find((section) => this._applySectionFilter(e, section));
        if (section) {
          section.items ??= [];
          section.items.push({ ...e, id: e.id });
        }
      });
    this.actor.system.settlementProxies
      .flatMap((proxy) => proxy.actor.itemTypes[pf1ks.config.settlementEventId])
      .map((i) => i)
      .sort((a, b) => (a.sort || 0) - (b.sort || 0))
      .forEach((e) => {
        const section = eventsSections.find((section) => this._applySectionFilter(e, section));
        if (section) {
          section.items ??= [];
          section.items.push({
            ...e,
            id: e.id,
            settlementName: e.parent.name,
          });
        }
      });

    const categories = [
      { key: "terrain", sections: terrainSections },
      { key: "events", sections: eventsSections },
    ];
    for (const { key, sections } of categories) {
      const set = this._filters.sections[key];
      for (const section of sections) {
        if (!section) {
          continue;
        }
        section._hidden = set?.size > 0 && !set.has(section.id);
      }
    }

    return { terrain: terrainSections, events: eventsSections };
  }

  _prepareArmies() {
    return this.actor.system.armies.map((army) => ({
      id: army.id,
      img: army.actor.img,
      name: army.actor.name,
      system: army.actor.system,
    }));
  }

  _prepareSettlements() {
    return this.actor.system.settlementProxies.map(({ id, actor }) => ({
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

  _prepareSettings() {
    return Object.entries(this.actor.system.settings)
      .filter(([_, value]) => typeof value === "boolean")
      .map(([key, value]) => ({
        name: key,
        value,
        label: pf1ks.config.settings[key],
      }));
  }

  _prepareOptionalRules() {
    return Object.entries(this.actor.system.settings.optionalRules)
      .filter(([key, value]) => !["altSettlementSizes", "expandedSettlementModifiers"].includes(key))
      .map(([key, value]) => ({
        name: key,
        value,
        label: pf1ks.config.optionalRules[key],
        compendiumEntry: pf1ks.config.compendiumEntries[key],
      }));
  }

  _onGovernmentToggle(event) {
    if (!event.target.checked) {
      this.actor.update({ "system.government": "aut" });
    }
  }

  _onSecondRulerToggle(event) {
    if (event.target.checked) {
      this.actor.update({ "system.leadership.consort": { bonusType: "", role: "ruler" } });
    } else {
      this.actor.update({ "system.leadership.consort": { bonusType: "loyalty", role: "consort" } });
    }
  }

  async _itemToggleData(event) {
    event.preventDefault();
    const el = event.currentTarget;

    const itemId = el.closest(".item").dataset.itemId;
    const item = this.actor.items.get(itemId);
    const property = el.dataset.name;

    const updateData = { system: {} };
    foundry.utils.setProperty(updateData.system, property, !foundry.utils.getProperty(item.system, property));

    item.update(updateData);
  }

  async _onRollKingdomStat(event) {
    event.preventDefault();
    const kingdomStat = event.currentTarget.closest(".kingdom-stat").dataset.kingdomStat;
    this.actor.rollKingdomStat(kingdomStat, { actor: this.actor });
  }

  async _onRollEventChance(event) {
    event.preventDefault();
    this.actor.rollEvent({ actor: this.actor });
  }

  async _onViceroyCreate(event) {
    event.preventDefault();

    const viceroys = foundry.utils.duplicate(this.actor.system.leadership.viceroys ?? []);
    viceroys.push({
      role: "viceroy",
    });

    await this._onSubmit(event, {
      updateData: { "system.leadership.viceroys": viceroys },
    });
  }

  async _onViceroyDelete(event) {
    event.preventDefault();

    const viceroyId = event.currentTarget.closest(".item").dataset.itemId;
    const viceroys = foundry.utils.duplicate(this.actor.system.leadership.viceroys ?? []);
    viceroys.findSplice((viceroy) => viceroy.id === viceroyId);

    await this._onDelete({
      button: event.currentTarget,
      title: game.i18n.localize("PF1KS.DeleteViceroy"),
      content: `<p>${game.i18n.localize("PF1KS.DeleteViceroyConfirmation")}</p>`,
      onDelete: () =>
        this._onSubmit(event, {
          updateData: { "system.leadership.viceroys": viceroys },
        }),
    });
  }

  async _onSettlementCreate(event) {
    event.preventDefault();

    const newSettlement = await Actor.create({
      name: game.i18n.localize("PF1KS.NewSettlement"),
      type: pf1ks.config.settlementId,
      "prototypeToken.actorLink": true,
    });

    return this._createSettlement(event, newSettlement._id);
  }

  async _createSettlement(event, actorId) {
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

  async _onSettlementEdit(event) {
    event.preventDefault();
    const settlementId = event.currentTarget.closest(".item").dataset.id;
    const settlement = this.actor.system.settlementProxies.find((settlement) => settlement.id === settlementId);

    settlement.actor.sheet.render(true, { focus: true });
  }

  async _onSettlementDelete(event) {
    event.preventDefault();

    const settlementId = event.currentTarget.closest(".item").dataset.id;
    const settlements = foundry.utils.duplicate(this.actor.system.settlementProxies ?? []);
    const deletedSettlement = settlements.findSplice((settlement) => settlement.id === settlementId);
    const deletedSettlementActor = this.actor.system.settlementProxies.find(
      (settlement) => settlement.id === deletedSettlement.id
    ).actor;

    await this._onDelete({
      button: event.currentTarget,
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

  async _onArmyCreate(event) {
    event.preventDefault();

    const newArmy = await Actor.create({
      name: game.i18n.localize("PF1KS.NewArmy"),
      type: pf1ks.config.armyId,
      "prototypeToken.actorLink": true,
    });

    return this._createArmy(event, newArmy._id);
  }

  async _createArmy(event, actorId) {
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

  async _onArmyEdit(event) {
    event.preventDefault();
    const armyId = event.currentTarget.closest(".item").dataset.id;
    const army = this.actor.system.armies.find((army) => army.id === armyId);

    army.actor.sheet.render(true, { focus: true });
  }

  async _onArmyDelete(event) {
    event.preventDefault();

    const armyId = event.currentTarget.closest(".item").dataset.id;
    const armies = foundry.utils.duplicate(this.actor.system.armies ?? []);
    const deletedArmy = armies.findSplice((army) => army.id === armyId);
    const deletedArmyActor = this.actor.system.armies.find((army) => army.id === deletedArmy.id).actor;

    await this._onDelete({
      button: event.currentTarget,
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
      created = await this._createSettlement(event, actor._id);
      this.activateTab("settlements", { group: "primary" });
    } else {
      created = await this._createArmy(event, actor._id);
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
        throw new Error(`Invalid extended tooltip identifier "${fullId}"`);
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
