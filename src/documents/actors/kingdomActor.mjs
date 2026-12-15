import { BaseActor } from "./baseActor.mjs";

export class KingdomActor extends BaseActor {
  prepareConditions() {
    this.system.conditions = {};
  }
}
