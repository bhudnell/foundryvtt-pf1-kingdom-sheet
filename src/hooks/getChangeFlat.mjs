import { armyId, changePrefix, settlementId, settlementLiteId } from "../config/config.mjs";

/**
 * Shared targets (army/kingdom/settlement as noted)
 */
const SHARED = {
  // army/kingdom/settlement
  [`${changePrefix}_consumption`]: {
    [armyId]: "system.consumption.total",
    [settlementId]: "system.kingdomStats.consumption",
  },

  // kingdom/settlement/settlementLite
  [`${changePrefix}_corruption`]: {
    [settlementId]: ["system.modifiers.corruption.settlementTotal", "system.modifiers.corruption.total"],
    [settlementLiteId]: "system.modifiers.corruption.total",
  },
  [`${changePrefix}_crime`]: {
    [settlementId]: ["system.modifiers.crime.settlementTotal", "system.modifiers.crime.total"],
    [settlementLiteId]: "system.modifiers.crime.total",
  },
  [`${changePrefix}_productivity`]: {
    [settlementId]: ["system.modifiers.productivity.settlementTotal", "system.modifiers.productivity.total"],
    [settlementLiteId]: "system.modifiers.productivity.total",
  },
  [`${changePrefix}_law`]: {
    [settlementId]: ["system.modifiers.law.settlementTotal", "system.modifiers.law.total"],
    [settlementLiteId]: "system.modifiers.law.total",
  },
  [`${changePrefix}_lore`]: {
    [settlementId]: ["system.modifiers.lore.settlementTotal", "system.modifiers.lore.total"],
    [settlementLiteId]: "system.modifiers.lore.total",
  },
  [`${changePrefix}_society`]: {
    [settlementId]: ["system.modifiers.society.settlementTotal", "system.modifiers.society.total"],
    [settlementLiteId]: "system.modifiers.society.total",
  },

  // kingdom/settlement
  [`${changePrefix}_economy`]: {
    [settlementId]: "system.kingdomStats.economy",
  },
  [`${changePrefix}_loyalty`]: {
    [settlementId]: "system.kingdomStats.loyalty",
  },
  [`${changePrefix}_stability`]: {
    [settlementId]: "system.kingdomStats.stability",
  },
  [`${changePrefix}_fame`]: {
    [settlementId]: "system.kingdomStats.fame",
  },
  [`${changePrefix}_infamy`]: {
    [settlementId]: "system.kingdomStats.infamy",
  },
  [`${changePrefix}_bpStorage`]: {
    [settlementId]: "system.kingdomStats.bpStorage",
  },
  [`${changePrefix}_bonusBP`]: {
    [settlementId]: "system.kingdomStats.bonusBP",
  },

  // settlement/settlementLite
  [`${changePrefix}_danger`]: {
    [settlementId]: "system.attributes.danger.total",
    [settlementLiteId]: "system.attributes.danger.total",
  },
  [`${changePrefix}_maxBaseValue`]: {
    [settlementId]: "system.attributes.maxBaseValue.increase",
    [settlementLiteId]: "system.attributes.maxBaseValue.increase",
  },
  [`${changePrefix}_purchaseLimit`]: {
    [settlementId]: "system.attributes.purchaseLimit.increase",
    [settlementLiteId]: "system.attributes.purchaseLimit.increase",
  },
  [`${changePrefix}_spellcasting`]: {
    [settlementId]: "system.attributes.spellcasting.total",
    [settlementLiteId]: "system.attributes.spellcasting.total",
  },
  [`${changePrefix}_magic_item_availability`]: {
    [settlementId]: [
      "system.magicItems.minor.increase",
      "system.magicItems.medium.increase",
      "system.magicItems.major.increase",
    ],
    [settlementLiteId]: [
      "system.magicItems.minor.max.increase",
      "system.magicItems.medium.max.increase",
      "system.magicItems.major.max.increase",
    ],
  },
};

/**
 * Type-specific targets
 */
const TARGETS = {
  [armyId]: {
    [`${changePrefix}_speed`]: "system.speed.total",
    [`${changePrefix}_bonus_tactic`]: "system.tactics.max.total",
    [`${changePrefix}_dv`]: "system.dv.total",
    [`${changePrefix}_om`]: "system.om.total",
    [`${changePrefix}_damage`]: "system.damageBonus.total",
    [`${changePrefix}_morale`]: "system.morale.total",
  },

  [settlementId]: {
    [`${changePrefix}_defense`]: "system.attributes.defense.total",
    [`${changePrefix}_baseValue`]: "system.attributes.baseValue.total",
    [`${changePrefix}_magic_item_minor`]: "system.magicItems.minor.max",
    [`${changePrefix}_magic_item_medium`]: "system.magicItems.medium.max",
    [`${changePrefix}_magic_item_major`]: "system.magicItems.major.max",
  },
};

// continuous unrest isnt being used yet so commenting out for now
// case `${changePrefix}_unrestContinuous`:
//   result.push("system.someFakeData");
//   break;

function resolveTargetPath(type, target) {
  // First check type-specific targets
  const specific = TARGETS[type]?.[target];
  if (specific) {
    return [].concat(specific);
  }

  // Then check shared targets for that type
  const shared = SHARED[target]?.[type];
  if (shared) {
    return [].concat(shared);
  }

  return null;
}

export function getChangeFlat(target, result, { type, value, actor }) {
  if (!target.startsWith(pf1ks.config.changePrefix)) {
    return result;
  }

  const path = resolveTargetPath(actor.type, target);
  if (path?.length) {
    result.push(...path);
  }

  return result;
}
