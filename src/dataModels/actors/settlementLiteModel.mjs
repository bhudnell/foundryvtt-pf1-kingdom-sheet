import { asSignedPercent } from "../../util/utils.mjs";

import { MagicItemModel } from "./magicItemModel.mjs";

export class SettlementLiteModel extends pf1.models.actor.abstract.BaseActorModel {
  static defineSchema() {
    const fields = foundry.data.fields;

    return {
      magicItems: new fields.SchemaField({
        minor: new fields.EmbeddedDataField(MagicItemModel),
        medium: new fields.EmbeddedDataField(MagicItemModel),
        major: new fields.EmbeddedDataField(MagicItemModel),
      }),
      attributes: new fields.SchemaField({
        government: new fields.StringField({
          initial: "aut",
          choices: Object.keys(pf1ks.config.settlementGovernments),
        }),
        alignment: new fields.StringField({ initial: "tn", choices: Object.keys(pf1.config.alignments) }),
        population: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        size: new fields.StringField({ initial: "thorpe", choices: Object.keys(pf1ks.config.settlementSizes) }),
      }),

      notes: new fields.SchemaField({
        value: new fields.HTMLField({ required: false, blank: true }),
      }),
    };
  }

  /**
   * Data prep flow stuff
   */
  prepareBaseData() {
    for (const mi of Object.keys(pf1ks.config.magicItemTypes)) {
      this.magicItems[mi].max.increase = 0;
      this.magicItems[mi].max.total = 0;
    }

    for (const attr of Object.keys(pf1ks.config.sharedSettlementAttributes)) {
      this.attributes[attr] = {
        size: 0,
        total: 0,
      };

      if (["maxBaseValue", "purchaseLimit"].includes(attr)) {
        this.attributes[attr].increase = 0;
      }

      if (attr === "spellcasting") {
        this.attributes[attr].government = 0;
      }
    }

    // settlement modifiers
    this.modifiers = {};
    for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
      this.modifiers[modifier] = {
        size: 0,
        alignment: 0,
        government: 0,
        total: 0,
      };
    }
  }

  /**
   * TODO do we need anything here? system does for items with resources, spells, classes, skills
   *
   * Prepare data dependent on items being ready.
   *
   * Called after embedded data is ready but before any other preparation is done to them.
   *
   * Called before {@link _prepareIntermediateData}
   */
  _prepareDependentData() {
    super._prepareDependentData();
  }

  /**
   * TODO do we need anything here? system does for carry weight
   *
   * Prepare data after item dependent data is prepared.
   *
   * This is before changes are applied and before prepareDerivedData()
   */
  _prepareIntermediateData() {
    super._prepareIntermediateData();
  }

  _prepareChanges(changes) {
    super._prepareChanges(changes);
  }

  prepareDerivedData() {
    // magic items
    for (const mi of Object.keys(pf1ks.config.magicItemTypes)) {
      this.magicItems[mi].max.total = this.magicItems[mi].max.base;
    }

    // settlement attributes
    for (const attr of Object.keys(pf1ks.config.sharedSettlementAttributes)) {
      // attribute size mod
      this.attributes[attr].size = pf1ks.config.settlementValues[this.attributes.size][attr];

      // spellcasting government
      if (attr === "spellcasting") {
        this.attributes.spellcasting.government =
          pf1ks.config.settlementGovernmentBonuses[this.attributes.government]?.spellcasting ?? 0;
      }

      // total
      this.attributes[attr].total = Object.entries(this.attributes[attr])
        .filter(([k, v]) => k !== "total" && typeof v === "number")
        .reduce((acc, [, v]) => acc + v, 0);
    }

    // settlement modifiers
    for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
      const settlementValues = pf1ks.config.settlementValues[this.attributes.size];

      const size = settlementValues.modifiers;
      const alignment = pf1ks.config.alignmentEffects[this.attributes.alignment]?.[modifier] ?? 0;
      const government = pf1ks.config.settlementGovernmentBonuses[this.attributes.government]?.[modifier] ?? 0;

      const total = size + alignment + government;

      this.modifiers[modifier] = {
        size,
        alignment,
        government,
        total,
      };
    }
  }

  _preparePostChanges() {
    // magic items
    for (const magicItem of Object.values(this.magicItems)) {
      magicItem.max.total = Math.floor(magicItem.max.total * (1 + magicItem.max.increase / 100));

      const missing = magicItem.max.total - magicItem.items.length;
      if (missing > 0) {
        magicItem.items.push(...Array(missing).fill(null));
      }
    }

    // maxBaseValue and purchaseLimit total update based in increase
    for (const attr of ["maxBaseValue", "purchaseLimit"]) {
      const { total, increase } = this.attributes[attr];

      this.attributes[attr].total = Math.floor(total * (1 + increase / 100));
    }
  }

  _finalizeData() {
    super._finalizeData();
  }

  /**
   * TODO needed? seems like its for refreshing some data?
   *
   * Called just before the first change is applied, and after every change is applied.
   * Sets additional variables (such as spell range)
   */
  _refreshDerivedData() {}

  /**
   * Change stuff
   */
  getChangeTargets(fullTarget, type, value) {
    const re = /^(?<prefix>[\w-]+?)_(?<target>.+)$/.exec(fullTarget);
    const { prefix, target } = re?.groups ?? {};

    if (prefix !== pf1ks.config.changePrefix) {
      return [];
    }

    const result = [];
    switch (target) {
      // settlement modifiers
      case "corruption":
      case "crime":
      case "productivity":
      case "law":
      case "lore":
      case "society":
        result.push(`system.modifiers.${target}.total`);
        break;

      // settlement attributes
      case "danger":
      case "spellcasting":
        result.push(`system.attributes.${target}.total`);
        break;
      case "maxBaseValue":
      case "purchaseLimit":
        result.push(`system.attributes.${target}.increase`);
        break;

      // magic items
      case "magic_item_availability":
        result.push(
          "system.magicItems.minor.max.increase",
          "system.magicItems.medium.max.increase",
          "system.magicItems.major.max.increase"
        );
        break;
    }

    return result;
  }

  getSourceDetails(path, sources) {
    super.getSourceDetails(path, sources);

    // TODO from here down doesnt work
    // magic items
    const miRE = /^system\.magicItems\.(?<mi>\w+)\.max\.total$/.exec(path);
    if (miRE) {
      const { mi } = miRE.groups;

      if (this.magicItems[mi].max.increase) {
        const changeGrp = this.sourceInfo[`system.magicItems.${mi}.max.increase`] ?? {};
        sources.push(
          ...Object.values(changeGrp)
            .flat()
            .filter((src) => src.operator !== "add" || src.value !== 0)
            .map(
              (src) =>
                new pf1.components.SourceInfo(asSignedPercent(src.value), undefined, {
                  name: this.constructor._getSourceLabel(src).replace(/[[\]]/g, ""),
                  builtIn: true,
                })
            )
        );
        sources.push(
          new pf1.components.SourceInfo(
            game.i18n.format("PF1KS.IncreaseTotal", {
              increase: asSignedPercent(this.magicItems[mi].max.increase),
              total: this.magicItems[mi].max.total,
            }),
            undefined,
            {
              name: game.i18n.localize(this.magicItems[mi].max.increase > 0 ? "PF1KS.Increase" : "PF1KS.Decrease"),
              builtIn: true,
            }
          )
        );
      }
    }

    // attributes
    const sAttrRE = /^system\.attributes\.(?<attr>\w+)\.total$/.exec(path);
    if (sAttrRE) {
      const { attr } = sAttrRE.groups;

      if (this.attributes[attr].government) {
        sources.unshift(
          new pf1.components.SourceInfo(this.attributes[attr].government, undefined, {
            name: game.i18n.localize("PF1KS.GovernmentLabel"),
            builtIn: true,
          })
        );
      }
      if (this.attributes[attr].size) {
        sources.unshift(
          new pf1.components.SourceInfo(this.attributes[attr].size, undefined, {
            name: game.i18n.localize("PF1.Size"),
            builtIn: true,
          })
        );
      }
      if (this.attributes[attr].increase) {
        const changeGrp = this.sourceInfo[`system.attributes.${attr}.increase`] ?? {};
        sources.push(
          ...Object.values(changeGrp)
            .flat()
            .filter((src) => src.operator !== "add" || src.value !== 0)
            .map(
              (src) =>
                new pf1.components.SourceInfo(asSignedPercent(src.value), undefined, {
                  name: this.constructor._getSourceLabel(src).replace(/[[\]]/g, ""),
                  builtIn: true,
                })
            )
        );
        sources.push(
          new pf1.components.SourceInfo(
            game.i18n.format("PF1KS.IncreaseTotal", {
              increase: asSignedPercent(this.attributes[attr].increase),
              total: this.attributes[attr].total,
            }),
            undefined,
            {
              name: game.i18n.localize(this.attributes[attr].increase > 0 ? "PF1KS.Increase" : "PF1KS.Decrease"),
              builtIn: true,
            }
          )
        );
      }
    }

    // modifiers
    const sModRE = /^system\.modifiers\.(?<mod>\w+)\.total$/.exec(path);
    if (sModRE) {
      const { mod } = sModRE.groups;

      if (this.modifiers[mod].alignment) {
        sources.unshift(
          new pf1.components.SourceInfo(this.modifiers[mod].alignment, undefined, {
            name: game.i18n.localize("PF1.Alignment"),
            builtIn: true,
          })
        );
      }
      if (this.modifiers[mod].government) {
        sources.unshift(
          new pf1.components.SourceInfo(this.modifiers[mod].government, undefined, {
            name: game.i18n.localize("PF1KS.GovernmentLabel"),
            builtIn: true,
          })
        );
      }
      if (this.modifiers[mod].size) {
        sources.unshift(
          new pf1.components.SourceInfo(this.modifiers[mod].size, undefined, {
            name: game.i18n.localize("PF1.Size"),
            builtIn: true,
          })
        );
      }
    }
  }

  /**
   * Roll data
   */
  // TODO needed?
  getRollData(options = {}) {
    return super.getRollData(options);
  }
}
