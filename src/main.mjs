import { ArmySheet } from "./applications/actors/armySheet.mjs";
import { KingdomSheet } from "./applications/actors/kingdomSheet.mjs";
import { SettlementLiteSheet } from "./applications/actors/settlementLiteSheet.mjs";
import { SettlementSheet } from "./applications/actors/settlementSheet.mjs";
import { BoonSheet } from "./applications/items/boonSheet.mjs";
import { BuildingSheet } from "./applications/items/buildingSheet.mjs";
import { EventSheet } from "./applications/items/eventSheet.mjs";
import { FeatureSheet } from "./applications/items/featureSheet.mjs";
import { SpecialSheet } from "./applications/items/specialSheet.mjs";
import { TacticSheet } from "./applications/items/tacticSheet.mjs";
import { HexStore } from "./canvas/hexStore.mjs";
import { KingdomLayer } from "./canvas/kingdomLayer.mjs";
import * as Config from "./config/_module.mjs";
import { BoonBrowser } from "./config/compendiumBrowser/boonBrowser.mjs";
import { BuildingBrowser } from "./config/compendiumBrowser/buildingBrowser.mjs";
import { FeatureBrowser } from "./config/compendiumBrowser/featureBrowser.mjs";
import { KingdomEventBrowser } from "./config/compendiumBrowser/kingdomEventBrowser.mjs";
import { SettlementEventBrowser } from "./config/compendiumBrowser/settlementEventBrowser.mjs";
import { SpecialBrowser } from "./config/compendiumBrowser/specialBrowser.mjs";
import { TacticBrowser } from "./config/compendiumBrowser/tacticBrowser.mjs";
import * as PF1KS from "./config/config.mjs";
import { ArmyModel } from "./dataModels/actors/armyModel.mjs";
import { KingdomModel } from "./dataModels/actors/kingdomModel.mjs";
import { SettlementLiteModel } from "./dataModels/actors/settlementLiteModel.mjs";
import { SettlementModel } from "./dataModels/actors/settlementModel.mjs";
import { BoonModel } from "./dataModels/items/boonModel.mjs";
import { BuildingModel } from "./dataModels/items/buildingModel.mjs";
import { FeatureModel } from "./dataModels/items/featureModel.mjs";
import { KingdomEventModel } from "./dataModels/items/kingdomEventModel.mjs";
import { SettlementEventModel } from "./dataModels/items/settlementEventModel.mjs";
import { SpecialModel } from "./dataModels/items/specialModel.mjs";
import { TacticModel } from "./dataModels/items/tacticModel.mjs";
import { migrate as moduleDataMigration } from "./migrations/index.mjs";
import { syncManager } from "./util/syncManager.mjs";
import { moduleToObject } from "./util/utils.mjs";

export { PF1KS as config };
globalThis.pf1ks = moduleToObject({
  config: PF1KS,
});

// keeps module items/actors separate from non-module items/actors
Hooks.on("preCreateItem", (item, data, context, user) => {
  // Dont allow creation of improvement items while the item type still sticks around
  if (item.type === pf1ks.config.improvementId) {
    ui.notifications.error("PF1KS.ImprovementItemDeprecation", { localize: true });
    return false;
  }

  if (!item.actor) {
    return;
  }

  // non module actors
  if (!pf1ks.config.moduleActorTypes.includes(item.actor.type) && pf1ks.config.moduleItemTypes.includes(item.type)) {
    ui.notifications.error("PF1KS.NoModuleItemsOnActor", { localize: true });
    return false;
  }

  // kingdom actors
  if (item.actor.type === pf1ks.config.kingdomId && !pf1ks.config.kingdomItemTypes.includes(item.type)) {
    ui.notifications.error("PF1KS.OnlyKingdomItemsOnActor", { localize: true });
    return false;
  }

  // settlement actors
  if (item.actor.type === pf1ks.config.settlementId && !pf1ks.config.settlementItemTypes.includes(item.type)) {
    ui.notifications.error("PF1KS.OnlySettlementItemsOnActor", { localize: true });
    return false;
  }

  // settlement lite actors
  if (item.actor.type === pf1ks.config.settlementLiteId && !pf1ks.config.settlementLiteItemTypes.includes(item.type)) {
    ui.notifications.error("PF1KS.OnlySettlementLiteItemsOnActor", { localize: true });
    return false;
  }

  // army actors
  if (item.actor.type === pf1ks.config.armyId && !pf1ks.config.armyItemTypes.includes(item.type)) {
    ui.notifications.error("PF1KS.OnlyArmyItemsOnActor", { localize: true });
    return false;
  }
});

// register libwrapper stuff
Hooks.once("libWrapper.Ready", () => {
  console.log(`${pf1ks.config.moduleId} | Registering LibWrapper Hooks`);

  // adds subtypes for event and feature item creation
  libWrapper.register(
    pf1ks.config.moduleId,
    "pf1.applications.item.CreateDialog.prototype.getSubtypes",
    function (wrapper, type) {
      switch (type) {
        case pf1ks.config.boonId:
        case pf1ks.config.buildingId:
        case pf1ks.config.specialId:
        case pf1ks.config.tacticId:
          return null;

        case pf1ks.config.kingdomEventId:
        case pf1ks.config.settlementEventId:
          return pf1ks.config.eventSubTypes;

        case pf1ks.config.featureId:
          return pf1ks.config.featureSubTypes;

        default:
          return wrapper(type);
      }
    },
    libWrapper.MIXED
  );

  // adding dragging item data for building hover placement
  libWrapper.register(
    pf1ks.config.moduleId,
    "foundry.applications.ux.DragDrop.prototype._handleDragStart",
    async function (wrapper, event) {
      const wrapped = await wrapper(event);
      const itemData = JSON.parse(event.dataTransfer.getData("text/plain"));
      const { documentId, itemId } = event.currentTarget.dataset;
      itemData.id = itemId ?? documentId;
      pf1ks._temp.dragDrop = itemData;
      return wrapped;
    },
    libWrapper.WRAPPER
  );

  // adding condition context notes to armies
  libWrapper.register(
    pf1ks.config.moduleId,
    "pf1.documents.ActorPF.prototype.getContextNotes",
    function (wrapper, context, all) {
      const notes = wrapper(context, all);

      if (this.type !== pf1ks.config.armyId) {
        return notes;
      }

      for (const conditionId of this.statuses) {
        const condition = pf1ks.config.armyConditions[conditionId];

        if (!condition || !condition.mechanics.contextNotes) {
          continue;
        }

        const conditionNotes = [];
        for (const note of condition.mechanics.contextNotes) {
          if (note.target === context) {
            conditionNotes.push(note.text);
          }
        }
        if (conditionNotes.length) {
          notes.push({ notes: conditionNotes, item: null });
        }
      }

      return notes;
    },
    libWrapper.WRAPPER
  );
});

// roll on the event table from chat card
async function rollEventTable(event, message) {
  event.preventDefault();

  const table = await fromUuid(`Compendium.${pf1ks.config.moduleId}.roll-table.RollTable.veIcI8coYE6ZRqFG`);
  return table.draw();
}
Hooks.on("renderChatMessageHTML", (message, html) => {
  if (message.getFlag(pf1ks.config.moduleId, "eventChanceCard")) {
    html.querySelector("button.roll-event")?.addEventListener("click", (e) => rollEventTable(e, message));
  }
});

// module actor/item/kingdomLayer/config/hex settings registration
Hooks.once("pf1.init", () => {
  Object.defineProperty(pf1ks, "_temp", {
    value: {},
    enumerable: false,
    writable: false,
    configurable: false,
  });

  CONFIG.Actor.dataModels[pf1ks.config.kingdomId] = KingdomModel;
  CONFIG.Actor.dataModels[pf1ks.config.settlementId] = SettlementModel;
  CONFIG.Actor.dataModels[pf1ks.config.settlementLiteId] = SettlementLiteModel;
  CONFIG.Actor.dataModels[pf1ks.config.armyId] = ArmyModel;
  CONFIG.Item.dataModels[pf1ks.config.buildingId] = BuildingModel;
  CONFIG.Item.dataModels[pf1ks.config.kingdomEventId] = KingdomEventModel;
  CONFIG.Item.dataModels[pf1ks.config.settlementEventId] = SettlementEventModel;
  CONFIG.Item.dataModels[pf1ks.config.featureId] = FeatureModel;
  CONFIG.Item.dataModels[pf1ks.config.boonId] = BoonModel;
  CONFIG.Item.dataModels[pf1ks.config.specialId] = SpecialModel;
  CONFIG.Item.dataModels[pf1ks.config.tacticId] = TacticModel;

  foundry.documents.collections.Actors.registerSheet(pf1ks.config.moduleId, KingdomSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Kingdom"),
    types: [pf1ks.config.kingdomId],
    makeDefault: true,
  });
  foundry.documents.collections.Actors.registerSheet(pf1ks.config.moduleId, SettlementSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Settlement"),
    types: [pf1ks.config.settlementId],
    makeDefault: true,
  });
  foundry.documents.collections.Actors.registerSheet(pf1ks.config.moduleId, SettlementLiteSheet, {
    label: game.i18n.localize("PF1KS.Sheet.SettlementLite"),
    types: [pf1ks.config.settlementLiteId],
    makeDefault: true,
  });
  foundry.documents.collections.Actors.registerSheet(pf1ks.config.moduleId, ArmySheet, {
    label: game.i18n.localize("PF1KS.Sheet.Army"),
    types: [pf1ks.config.armyId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, BuildingSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Building"),
    types: [pf1ks.config.buildingId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, EventSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Event"),
    types: [pf1ks.config.kingdomEventId, pf1ks.config.settlementEventId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, FeatureSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Feature"),
    types: [pf1ks.config.featureId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, BoonSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Boon"),
    types: [pf1ks.config.boonId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, SpecialSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Special"),
    types: [pf1ks.config.specialId],
    makeDefault: true,
  });
  foundry.documents.collections.Items.registerSheet(pf1ks.config.moduleId, TacticSheet, {
    label: game.i18n.localize("PF1KS.Sheet.Tactic"),
    types: [pf1ks.config.tacticId],
    makeDefault: true,
  });

  // remove module buff targets from non module items
  for (const prop of ["buffTargetCategories", "contextNoteCategories"]) {
    for (const categoryKey in pf1.config[prop]) {
      const category = pf1.config[prop][categoryKey];
      category.filters ??= {};
      category.filters.item ??= {};
      category.filters.item.exclude ??= [];
      category.filters.item.exclude.push(...pf1ks.config.moduleItemTypes);
      pf1.config[prop][categoryKey] = category;
    }
  }

  foundry.utils.mergeObject(pf1.config, Object.assign({}, Config));

  // TODO needed?
  // foundry.applications.handlebars.loadTemplates({
  //   "kingdom-sheet-armies": `modules/${PF1KS.moduleId}/templates/actors/kingdom/armies.hbs`,
  //   "kingdom-sheet-settings": `modules/${PF1KS.moduleId}/templates/actors/kingdom/settings.hbs`,
  //   "kingdom-sheet-events": `modules/${PF1KS.moduleId}/templates/actors/kingdom/events.hbs`,
  //   "kingdom-sheet-leadership": `modules/${PF1KS.moduleId}/templates/actors/kingdom/leadership.hbs`,
  //   "kingdom-sheet-settlements": `modules/${PF1KS.moduleId}/templates/actors/kingdom/settlements.hbs`,
  //   "kingdom-sheet-summary": `modules/${PF1KS.moduleId}/templates/actors/kingdom/summary.hbs`,
  //   "kingdom-sheet-terrain": `modules/${PF1KS.moduleId}/templates/actors/kingdom/terrain.hbs`,

  //   "settlement-sheet-summary": `modules/${PF1KS.moduleId}/templates/actors/settlement/summary.hbs`,
  //   "settlement-sheet-districts": `modules/${PF1KS.moduleId}/templates/actors/settlement/districts.hbs`,
  //   "settlement-sheet-features": `modules/${PF1KS.moduleId}/templates/actors/settlement/features.hbs`,
  //   "settlement-sheet-magic-items": `modules/${PF1KS.moduleId}/templates/actors/settlement/magic-items.hbs`,
  //   "settlement-sheet-events": `modules/${PF1KS.moduleId}/templates/actors/settlement/events.hbs`,
  //   "settlement-sheet-unassigned-buildings": `modules/${PF1KS.moduleId}/templates/actors/settlement/unassigned-buildings.hbs`,
  //   "settlement-sheet-settings": `modules/${PF1KS.moduleId}/templates/actors/settlement/settings.hbs`,

  //   "settlement-lite-sheet-summary": `modules/${PF1KS.moduleId}/templates/actors/settlementLite/summary.hbs`,
  //   "settlement-lite-sheet-features": `modules/${PF1KS.moduleId}/templates/actors/settlementLite/features.hbs`,
  //   "settlement-lite-sheet-magic-items": `modules/${PF1KS.moduleId}/templates/actors/settlementLite/magic-items.hbs`,

  //   "army-sheet-summary": `modules/${PF1KS.moduleId}/templates/actors/army/summary.hbs`,
  //   "army-sheet-features": `modules/${PF1KS.moduleId}/templates/actors/army/features.hbs`,
  //   "army-sheet-commander": `modules/${PF1KS.moduleId}/templates/actors/army/commander.hbs`,
  //   "army-sheet-conditions": `modules/${PF1KS.moduleId}/templates/actors/army/conditions.hbs`,

  //   "item-sheet-building": `modules/${PF1KS.moduleId}/templates/items/parts/building-details.hbs`,
  //   "item-sheet-event": `modules/${PF1KS.moduleId}/templates/items/parts/event-details.hbs`,
  //   "item-sheet-feature": `modules/${PF1KS.moduleId}/templates/items/parts/feature-details.hbs`,
  //   "item-sheet-boon": `modules/${PF1KS.moduleId}/templates/items/parts/boon-details.hbs`,
  //   "item-sheet-special": `modules/${PF1KS.moduleId}/templates/items/parts/special-details.hbs`,
  //   "item-sheet-tactic": `modules/${PF1KS.moduleId}/templates/items/parts/tactic-details.hbs`,

  //   "item-sheet-changes": `modules/${PF1KS.moduleId}/templates/items/parts/changes.hbs`,

  //   "hex-tooltip": `modules/${pf1ks.config.moduleId}/templates/canvas/hex-tooltip.hbs`,
  // });

  CONFIG.Canvas.layers.kingdom = {
    layerClass: KingdomLayer,
    group: "interface",
  };

  game.settings.register(pf1ks.config.moduleId, pf1ks.config.hexTooltipSetting, {
    scope: "user",
    config: false,
    type: new foundry.data.fields.BooleanField({ initial: true }),
  });

  game.settings.register(pf1ks.config.moduleId, pf1ks.config.hexGmVisionSetting, {
    scope: "user",
    config: false,
    type: new foundry.data.fields.BooleanField({ initial: false }),
    onChange: (active) => {
      // Rerender scene controls button
      if (!ui.controls) {
        return;
      }
      const tools = ui.controls.controls.kingdom.tools;
      if (!tools.hexGmVision) {
        return;
      }

      canvas.kingdom.draw();
    },
  });

  game.settings.register(pf1ks.config.moduleId, pf1ks.config.hexEditorPermissionSetting, {
    name: "PF1KS.HexEditorPermission",
    hint: "PF1KS.HexEditorPermissionHint",
    scope: "world",
    config: true,
    type: String,
    default: "GAMEMASTER",
    choices: {
      NONE: "USER.RoleNone",
      PLAYER: "USER.RolePlayer",
      TRUSTED: "USER.RoleTrusted",
      ASSISTANT: "USER.RoleAssistant",
      GAMEMASTER: "USER.RoleGamemaster",
    },
    requiresReload: true,
  });

  game.settings.register(pf1ks.config.moduleId, pf1ks.config.hexFowColorSetting, {
    name: "PF1KS.HexFowColor",
    hint: "PF1KS.HexFowColorHint",
    scope: "world",
    config: true,
    type: new foundry.data.fields.ColorField(),
    default: pf1ks.config.defaultHexColor.fow,
    onChange: () => canvas.kingdom.draw(),
  });

  game.settings.register(pf1ks.config.moduleId, pf1ks.config.hexUnknownColorSetting, {
    name: "PF1KS.HexUnknownKingdomColor",
    hint: "PF1KS.HexUnknownKingdomColorHint",
    scope: "world",
    config: true,
    type: new foundry.data.fields.ColorField(),
    default: pf1ks.config.defaultHexColor.unknown,
    onChange: () => canvas.kingdom.draw(),
  });

  async function handleUpdateHex({ sceneId, hex, updateData }) {
    const scene = game.scenes.get(sceneId);

    HexStore.set(hex.q, hex.r, updateData, scene);
  }

  CONFIG.queries[`${pf1ks.config.moduleId}.updateHex`] = handleUpdateHex;
});

Hooks.on("pf1.register.Conditions", (registry) => {
  for (const entry of registry) {
    for (const type of pf1ks.config.moduleActorTypes) {
      entry.hud.exclude.add(type);
    }
  }
  for (const origCondition of Object.values(pf1ks.config.armyConditions)) {
    const { id, ...condition } = foundry.utils.deepClone(origCondition);
    registry.register(pf1ks.config.moduleId, id, condition);
  }
});

// add module settings to scene config UI
Hooks.on("renderSceneConfig", async (config, html) => {
  const templateData = {
    configId: config.id,
    basePath: `flags.${pf1ks.config.moduleId}`,
    isKingdomMap: config.document.getFlag(pf1ks.config.moduleId, "isKingdomMap"),
    opacity: config.document.getFlag(pf1ks.config.moduleId, "opacity") ?? pf1ks.config.defaultHexOpacity,
  };

  const content = await renderTemplate(`modules/${pf1ks.config.moduleId}/templates/scene/settings.hbs`, templateData);

  const basicsTab = html.querySelector('div[data-tab="basics"]');
  if (basicsTab) {
    basicsTab.insertAdjacentHTML("beforeEnd", content);
  }
});

// kingdom sync from scene hex updates
const pendingSceneSyncs = new WeakMap();
Hooks.on("preUpdateScene", (scene, updateData) => {
  const moduleUpdates = updateData.flags?.[pf1ks.config.moduleId];
  if (!moduleUpdates) {
    return;
  }

  const kingdomIds = new Set(HexStore.getKingdomIds(scene));

  if (kingdomIds.size) {
    pendingSceneSyncs.set(scene, kingdomIds);
  }
});

// scene/scene controls redraw and kingdom sync from scene hex updates
Hooks.on("updateScene", (scene, updateData) => {
  const moduleUpdates = updateData.flags?.[pf1ks.config.moduleId];
  if (!moduleUpdates) {
    return;
  }

  canvas.kingdom.draw();

  if (moduleUpdates.isKingdomMap != null) {
    ui.controls.render({ reset: true });
  }

  // kingdom sync stuff
  const kingdomIds = pendingSceneSyncs.get(scene) ?? new Set();
  pendingSceneSyncs.delete(scene);

  for (const kingdomId of HexStore.getKingdomIds(scene)) {
    kingdomIds.add(kingdomId);
  }

  if (!kingdomIds.size || syncManager.active) {
    return;
  }

  syncManager.run(scene, () => {
    for (const kingdomId of kingdomIds) {
      const kingdom = game.actors.get(kingdomId);

      if (kingdom) {
        syncManager.prepare(kingdom);
      }
    }
  });
});

// module migrations, item browser, hex tooltip setup, final kingdom actor prep
Hooks.once("pf1.ready", () => {
  moduleDataMigration();

  if (!game.modules.get("lib-wrapper")?.active && game.user.isGM) {
    ui.notifications.error("PF1KS.LibWrapperError");
  }

  pf1.applications.compendiums.boons = new BoonBrowser();
  pf1.applications.compendiums.buildings = new BuildingBrowser();
  pf1.applications.compendiums.kingdomEvents = new KingdomEventBrowser();
  pf1.applications.compendiums.settlementEvents = new SettlementEventBrowser();
  pf1.applications.compendiums.features = new FeatureBrowser();
  pf1.applications.compendiums.tactics = new TacticBrowser();
  pf1.applications.compendiums.special = new SpecialBrowser();

  pf1.applications.compendiumBrowser.boons = BoonBrowser;
  pf1.applications.compendiumBrowser.buildings = BuildingBrowser;
  pf1.applications.compendiumBrowser.kingdomEvents = KingdomEventBrowser;
  pf1.applications.compendiumBrowser.settlementEvents = SettlementEventBrowser;
  pf1.applications.compendiumBrowser.features = FeatureBrowser;
  pf1.applications.compendiumBrowser.tactics = TacticBrowser;
  pf1.applications.compendiumBrowser.special = SpecialBrowser;

  game.model.Item[pf1ks.config.boonId] = {};
  game.model.Item[pf1ks.config.buildingId] = {};
  game.model.Item[pf1ks.config.kingdomEventId] = {};
  game.model.Item[pf1ks.config.settlementEventId] = {};
  game.model.Item[pf1ks.config.featureId] = {};
  game.model.Item[pf1ks.config.tacticId] = {};
  game.model.Item[pf1ks.config.specialId] = {};

  // canvas hex tooltip
  const tooltip = document.createElement("div");

  tooltip.id = "pf1ks-hex-tooltip";
  tooltip.style.position = "fixed";
  tooltip.style.pointerEvents = "none";
  tooltip.style.visibility = "hidden";

  document.body.appendChild(tooltip);

  Object.defineProperties(pf1ks, {
    tooltip: {
      value: tooltip,
      writable: false,
      configurable: false,
      enumerable: false,
    },
    mouse: {
      value: null,
      writable: true,
      configurable: false,
      enumerable: false,
    },
  });

  document.addEventListener("mousemove", (event) => {
    pf1ks.mouse = {
      x: event.clientX,
      y: event.clientY,
    };
  });

  // forces re-preparation of kingdoms once scenes have been prepared
  if (canvas.scene) {
    syncManager.run(canvas.scene, () => {
      for (const kingdom of game.actors) {
        if (kingdom.type === pf1ks.config.kingdomId) {
          syncManager.prepare(kingdom);
        }
      }
    });
  }
});

// localize config strings
Hooks.once("i18nInit", () => {
  const doLocalize = (obj, cat) => {
    // Create tuples of (key, localized object/string)
    const localized = Object.entries(obj).reduce((arr, [key, value]) => {
      if (typeof value === "string") {
        arr.push([key, game.i18n.localize(value)]);
      } else if (typeof value === "object") {
        arr.push([key, doLocalize(value, `${cat}.${key}`)]);
      }
      return arr;
    }, []);

    // Get the localized and sorted object out of tuple
    return localized.reduce((obj, [key, value]) => {
      obj[key] = value;
      return obj;
    }, {});
  };

  const doLocalizeKeys = (obj, keys = []) => {
    for (const path of Object.keys(foundry.utils.flattenObject(obj))) {
      const key = path.split(".").at(-1);
      if (keys.includes(key)) {
        const value = foundry.utils.getProperty(obj, path);
        if (value) {
          foundry.utils.setProperty(obj, path, game.i18n.localize(value));
        }
      }
    }
  };

  const toLocalize = [
    "kingdomStats",
    "actionsPerTurnLabels",
    "kingdomGovernments",
    "settlementGovernments",
    "edicts",
    "leadershipRoles",
    "leadershipBonusTwoStats",
    "leadershipBonusOptions",
    "leadershipSkillBonuses",
    "settlementModifiers",
    "settlementAttributes",
    "settlementSizes",
    "districtBorders",
    "buildingErrors",
    "magicItemTypes",
    "hexStatuses",
    "terrainTypes",
    "settings",
    "optionalRules",
    "armyAttributes",
    "armySizes",
    "armyStrategy",
    "eventSubTypes",
    "featureSubTypes",
    "itemSubTypes",
  ];

  for (let o of toLocalize) {
    pf1ks.config[o] = doLocalize(pf1ks.config[o], o);
  }

  doLocalizeKeys(pf1ks.config.armyConditions, ["name"]);
  doLocalizeKeys(pf1ks.config.buildingTypes, ["name"]);
  doLocalizeKeys(pf1ks.config.terrainImprovement, ["name"]);
  doLocalizeKeys(pf1ks.config.specialTerrain, ["name"]);
});

// cleaning up links on kingdom/settlement/army deletion
Hooks.on("deleteActor", async (actor, options, userId) => {
  if (userId !== game.users.activeGM?.id) {
    return;
  }

  // if deleting a settlement or army, delete the linked kingdom's proxy if it exists
  if ([pf1ks.config.armyId, pf1ks.config.settlementId].includes(actor.type) && actor.system.kingdom) {
    const kingdomActor = game.actors.get(actor.system.kingdom.actor.id);
    const proxyPath = actor.type === pf1ks.config.armyId ? "armies" : "settlementProxies";

    const proxies = foundry.utils.duplicate(kingdomActor.system[proxyPath] ?? []);
    proxies.findSplice((proxy) => proxy.actor === actor.id);

    await kingdomActor.update({ [`system.${proxyPath}`]: proxies });
  }

  // if deleting a kingdom, unset the kingdom fields in all linked settlements and armies
  if (actor.type === pf1ks.config.kingdomId && (actor.system.armies.length || actor.system.settlementProxies.length)) {
    const updates = [];
    for (const army of actor.system.armies) {
      updates.push({ _id: army.actor._id, "system.-=kingdom": null });
    }
    for (const settlement of actor.system.settlementProxies) {
      updates.push({ _id: settlement.actor._id, "system.-=kingdom": null });
    }

    const updated = await Actor.implementation.updateDocuments(updates);
  }
});

// remove settlement/army links on duplicated kingdoms
Hooks.on("preCreateActor", async (actor, data, options, userId) => {
  if (!pf1ks.config.moduleActorTypes.includes(actor.type)) {
    return;
  }

  // make the prototype token linked
  if (data.prototypeToken?.actorLink === undefined) {
    actor.prototypeToken.updateSource({ actorLink: true });
  }

  // if not cloning, were done
  if (!actor._stats.duplicateSource) {
    return;
  }

  // if kingdom, clear army and settlement proxies and warn that it happened
  if (actor.type === pf1ks.config.kingdomId) {
    if (actor.system.settlementProxies.length || actor.system.armies.length) {
      actor.updateSource({
        "system.settlementProxies": [],
        "system.armies": [],
      });
      ui.notifications.warn("PF1KS.ClearedArmySettlementLinks", { localize: true });
    }
  }
});

// ask to also link duplicated settlement/army to kingdom
Hooks.on("createActor", async (actor, options, userId) => {
  // only for cloning
  if (!actor._stats.duplicateSource) {
    return;
  }

  // if army or settlement, add proxy to kingdom
  const proxyMap = {
    [pf1ks.config.settlementId]: "settlementProxies",
    [pf1ks.config.armyId]: "armies",
  };

  const proxyPath = proxyMap[actor.type];
  if (!proxyPath) {
    return;
  }

  const linkedKingdom = await fromUuid(actor.system.kingdom?.actor.uuid);
  if (!linkedKingdom) {
    return;
  }

  const confirm = await foundry.applications.api.DialogV2.confirm({
    window: { title: "PF1KS.MaintainKingdomLink", icon: "fa-solid fa-link" },
    classes: ["pf1-v2", "pf1ks"],
    content: `<p>${game.i18n.localize("PF1KS.MaintainKingdomLinkConfirmation")}</p>`,
    rejectClose: false,
    modal: true, // Require dialog to be resolved
  });

  if (confirm) {
    const proxies = foundry.utils.duplicate(linkedKingdom.system[proxyPath] ?? []);
    proxies.push({
      id: foundry.utils.randomID(),
      actor: actor.id,
    });

    await linkedKingdom.update({ [`system.${proxyPath}`]: proxies });
  } else {
    await actor.update({ "system.-=kingdom": null });
  }
});

// kingdom hex color updates scene
Hooks.on("updateActor", async (actor, updates) => {
  if (actor.type !== pf1ks.config.kingdomId || !updates.system.settings?.color) {
    return;
  }

  canvas.kingdom.draw();
});

// prevents improvement items from showing until item type is removed
Hooks.on("renderItemCreateDialog", (dialog, html) => {
  html.querySelector(`option[value="${pf1ks.config.improvementId}"]`).remove();
});
