import { armyId, changePrefix, settlementLiteId } from "../config/config.mjs";

/**
 * Shared targets (army/kingdom/settlement as noted)
 */
const SHARED = {
  // army
  [`${changePrefix}_consumption`]: {
    [armyId]: "system.consumption.total",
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
