import { boonId } from "../../config/config.mjs";
import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class BoonSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [boonId],
    makeDefault: true,
  };
}
