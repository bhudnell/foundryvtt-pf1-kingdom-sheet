import { buildingId } from "../../config/config.mjs";

import { ItemBaseModel } from "./itemBaseModel.mjs";

export class BuildingModel extends ItemBaseModel {
  static metadata = Object.freeze({
    ...super.metadata,
    type: buildingId,
    label: "PF1KS.Sheet.Building",
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      ...super.defineSchema(),
      districtId: new fields.StringField(),
      type: new fields.StringField({ choices: Object.keys(pf1ks.config.buildingTypes) }),
      customLotSize: new fields.NumberField({ integer: true, min: 0, initial: 1, nullable: false }),
      customCost: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      damaged: new fields.BooleanField({ initial: false }),
      // placement
      x: new fields.NumberField({ integer: true, min: 0, max: 5, initial: null }),
      y: new fields.NumberField({ integer: true, min: 0, max: 5, initial: null }),
      width: new fields.NumberField({ integer: true, min: 0, max: 6, initial: 1, nullable: false }),
      height: new fields.NumberField({ integer: true, min: 0, max: 6, initial: 1, nullable: false }),

      // TODO deprecated for v3, remove eventually
      quantity: new fields.NumberField({ integer: true, min: 0, initial: 1, nullable: false }),
      // TODO deprecated for v4, remove eventually
      settlementId: new fields.StringField(),
    };

    return schema;
  }

  getLabels(labels, options) {
    super.getLabels(labels, options);

    labels.subType = pf1ks.config.buildingTypes[this.type]?.name;
  }

  get lotSize() {
    if (this.type === "custom") {
      return this.customLotSize;
    }
    return pf1ks.config.buildingTypes[this.type]?.lotSize ?? 0;
  }

  get cost() {
    if (this.type === "custom") {
      return this.customCost;
    }
    return pf1ks.config.buildingTypes[this.type]?.cost ?? 0;
  }

  get isActive() {
    return !this.damaged && this.isAssigned && !this.error;
  }

  get isAssigned() {
    const districtIds = this.parent?.parent?.system.districts.map((district) => district.id) ?? [];

    return districtIds.includes(this.districtId);
  }

  get inGrid() {
    // no x, y, or lots
    if (this.x === null || this.y === null || this.lotSize < 1) {
      return false;
    }

    // width * height != lot size
    if (this.lotSize !== this.width * this.height) {
      return false;
    }

    return true;
  }

  get error() {
    // width * height != lot size
    if (this.lotSize !== this.width * this.height) {
      return pf1ks.config.buildingErrors.lotSizeMismatch;
    }

    // has lots but not placed
    if (this.lotSize > 0 && (this.x === null || this.y === null)) {
      return pf1ks.config.buildingErrors.unplacedLotBuilding;
    }

    return undefined;
  }
}
