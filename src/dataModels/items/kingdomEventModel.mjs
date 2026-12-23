import { kingdomEventId } from "../../config/config.mjs";

import { EventModel } from "./eventModel.mjs";

export class KingdomEventModel extends EventModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: kingdomEventId,
  });
}
