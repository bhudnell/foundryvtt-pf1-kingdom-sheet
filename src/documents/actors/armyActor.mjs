import { BaseActor } from "./baseActor.mjs";

export class ArmyActor extends BaseActor {
  // TODO conditions
  _prepareConditionChanges(changes) {
    for (const [con, v] of Object.entries(this.system.conditions)) {
      const condition = pf1.registry.conditions.get(con);
      if (!v || !condition || !condition.mechanics.changes) {
        continue;
      }

      for (const change of condition.mechanic.changes) {
        changes.push(new pf1.models.components.Change({ ...change, flavor: condition.name }));
      }
    }
  }

  prepareConditions() {
    this.system.conditions = {};
    const conditions = this.system.conditions;

    for (const condition of pf1.registry.conditions.keys().filter((c) => c.startsWith(pf1ks.config.changePrefix))) {
      conditions[condition] = this.statuses.has(condition);
    }
  }
}
