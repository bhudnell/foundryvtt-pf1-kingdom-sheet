import { armyId, changePrefix, settlementId, settlementLiteId } from "../config/config.mjs";

/**
 * Shared targets (army/kingdom/settlement as noted)
 */
const SHARED = {
  // army
  [`${changePrefix}_consumption`]: {
    [armyId]: "system.consumption.total",
  },

  // settlementLite
  [`${changePrefix}_corruption`]: {
    [settlementLiteId]: "system.modifiers.corruption.total",
  },
  [`${changePrefix}_crime`]: {
    [settlementLiteId]: "system.modifiers.crime.total",
  },
  [`${changePrefix}_productivity`]: {
    [settlementLiteId]: "system.modifiers.productivity.total",
  },
  [`${changePrefix}_law`]: {
    [settlementLiteId]: "system.modifiers.law.total",
  },
  [`${changePrefix}_lore`]: {
    [settlementLiteId]: "system.modifiers.lore.total",
  },
  [`${changePrefix}_society`]: {
    [settlementLiteId]: "system.modifiers.society.total",
  },

  // settlementLite
  [`${changePrefix}_danger`]: {
    [settlementLiteId]: "system.attributes.danger.total",
  },
  [`${changePrefix}_maxBaseValue`]: {
    [settlementLiteId]: "system.attributes.maxBaseValue.increase",
  },
  [`${changePrefix}_purchaseLimit`]: {
    [settlementLiteId]: "system.attributes.purchaseLimit.increase",
  },
  [`${changePrefix}_spellcasting`]: {
    [settlementLiteId]: "system.attributes.spellcasting.total",
  },
  [`${changePrefix}_magic_item_availability`]: {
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
};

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
