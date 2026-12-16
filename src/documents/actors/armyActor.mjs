import { BaseActor } from "./baseActor.mjs";

export class ArmyActor extends BaseActor {
  // TODO conditions
  _prepareConditionChanges(changes) {
    for (const [con, v] of Object.entries(this.system.conditions)) {
      if (!v) {
        continue;
      }
      const condition = pf1ks.config.armyConditions[con];
      if (!condition) {
        continue;
      }

      const mechanic = condition.mechanics;
      if (!mechanic) {
        continue;
      }

      for (const change of mechanic.changes ?? []) {
        const changeData = { ...change, flavor: condition.name };
        const changeObj = new pf1.models.components.Change(changeData);
        changes.push(changeObj);
      }
    }
  }

  prepareConditions() {
    this.system.conditions = {};
    const conditions = this.system.conditions;

    for (const condition of Object.keys(pf1ks.config.armyConditions)) {
      conditions[condition] = this.statuses.has(condition);
    }
  }
}
