import { settlementEventId } from "../../config/config.mjs";

import { EventModel } from "./eventModel.mjs";

export class SettlementEventModel extends EventModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: settlementEventId,
  });
}
