import { BaseActor } from "./baseActor.mjs";

export class SettlementActor extends BaseActor {
  prepareConditions() {
    this.system.conditions = {};
  }
}
