import {
  armyId,
  boonId,
  buildingId,
  kingdomEventId,
  featureId,
  settlementEventId,
  specialId,
  tacticId,
} from "./config.mjs";

export const sheetSections = {
  armyFeature: {
    tactic: {
      label: `PF1.Subtypes.Item.${tacticId}.many`,
      filters: [{ type: tacticId }],
      interface: {
        disable: true,
      },
      browse: { category: "tactics" },
      create: { type: tacticId },
    },
    special: {
      label: `PF1.Subtypes.Item.${specialId}.many`,
      filters: [{ type: specialId }],
      interface: {},
      browse: { category: "special" },
      create: { type: specialId },
    },
  },
  armyCommander: {
    boon: {
      label: `PF1.Subtypes.Item.${boonId}.many`,
      filters: [{ type: boonId }],
      interface: {},
      browse: { category: "boons" },
      create: { type: boonId },
    },
  },
  kingdomEvent: {
    active: {
      label: `PF1.Subtypes.Item.${kingdomEventId}.active.many`,
      filters: [{ type: kingdomEventId, subTypes: ["active"] }],
      interface: {},
      browse: { category: "kingdomEvents", eventType: ["active"] },
      create: { type: kingdomEventId, system: { subType: "active" } },
    },
    misc: {
      label: `PF1.Subtypes.Item.${kingdomEventId}.misc.many`,
      filters: [{ type: kingdomEventId, subTypes: ["misc"] }],
      interface: {},
      browse: { category: "kingdomEvents", eventType: ["misc"] },
      create: { type: kingdomEventId, system: { subType: "misc" } },
    },
    settlement: {
      label: `PF1KS.Event.SubTypes.Settlement`,
      filters: [{ type: settlementEventId }],
      interface: { settlement: true },
    },
  },
  kingdomArmy: {
    army: {
      label: `PF1.Subtypes.Item.${armyId}.many`,
      filters: [{ type: armyId }],
      interface: {},
      create: { type: armyId },
    },
  },
  settlementBuilding: {
    building: {
      label: `PF1.Subtypes.Item.${buildingId}.many`,
      filters: [{ type: buildingId }],
      interface: {},
      browse: { category: "buildings" },
      create: { type: buildingId },
    },
  },
  settlementFeature: {
    quality: {
      label: `PF1.Subtypes.Item.${featureId}.quality.many`,
      filters: [{ type: featureId, subTypes: ["quality"] }],
      interface: {},
      browse: { category: "features", featureType: ["quality"] },
      create: { type: featureId, system: { subType: "quality" } },
    },
    disadvantage: {
      label: `PF1.Subtypes.Item.${featureId}.disadvantage.many`,
      filters: [{ type: featureId, subTypes: ["disadvantage"] }],
      interface: {},
      browse: { category: "features", featureType: ["disadvantage"] },
      create: { type: featureId, system: { subType: "disadvantage" } },
    },
    misc: {
      label: `PF1.Subtypes.Item.${featureId}.misc.many`,
      filters: [{ type: featureId, subTypes: ["misc"] }],
      interface: {},
      browse: { category: "features", featureType: ["misc"] },
      create: { type: featureId, system: { subType: "misc" } },
    },
  },
  settlementEvent: {
    active: {
      label: `PF1.Subtypes.Item.${settlementEventId}.active.many`,
      filters: [{ type: settlementEventId, subTypes: ["active"] }],
      interface: {},
      browse: { category: "settlementEvents", eventType: ["active"] },
      create: { type: settlementEventId, system: { subType: "active" } },
    },
    misc: {
      label: `PF1.Subtypes.Item.${settlementEventId}.misc.many`,
      filters: [{ type: settlementEventId, subTypes: ["misc"] }],
      interface: {},
      browse: { category: "settlementEvents", eventType: ["misc"] },
      create: { type: settlementEventId, system: { subType: "misc" } },
    },
  },
};
