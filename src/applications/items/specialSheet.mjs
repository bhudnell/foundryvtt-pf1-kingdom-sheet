import { specialId } from "../../config/config.mjs";
import { ItemBaseSheet } from "./itemBaseSheet.mjs";

export class SpecialSheet extends ItemBaseSheet {
  static SHEET_CONFIG = {
    types: [specialId],
    makeDefault: true,
  };
}
