import { BaseActor } from "./baseActor.mjs";

export class SettlementLiteActor extends BaseActor {
  prepareConditions() {
    this.system.conditions = {};
  }
}
