import { syncManager } from "../../util/syncManager.mjs";
import { asSignedPercent, capitalize } from "../../util/utils.mjs";

import { ActorProxyModel } from "./actorProxyModel.mjs";
import { DistrictModel } from "./districtModel.mjs";

// TODO maybe make my own base actor model and have that extend pf1.models.actor.abstract.BaseActorModel
// and this model extend my base
export class SettlementModel extends pf1.models.actor.abstract.BaseActorModel {
  static defineSchema() {
    const fields = foundry.data.fields;

    return {
      districts: new fields.ArrayField(new fields.EmbeddedDataField(DistrictModel)), // TODO maybe make this a TypedObjectField
      magicItems: new fields.SchemaField({
        minor: new fields.SchemaField({
          items: new fields.ArrayField(new fields.StringField()),
        }),
        medium: new fields.SchemaField({
          items: new fields.ArrayField(new fields.StringField()),
        }),
        major: new fields.SchemaField({
          items: new fields.ArrayField(new fields.StringField()),
        }),
      }),
      attributes: new fields.SchemaField({
        // expanded settlement stuff
        government: new fields.StringField({
          initial: "aut",
          choices: Object.keys(pf1ks.config.settlementGovernments),
        }),
        alignment: new fields.StringField({ initial: "tn", choices: Object.keys(pf1.config.alignments) }),
      }),

      settings: new fields.SchemaField({
        collapseTooltips: new fields.BooleanField({ initial: false }),
        optionalRules: new fields.SchemaField({
          altSettlementSizes: new fields.BooleanField({ initial: false }),
          expandedSettlementStats: new fields.BooleanField({ initial: false }),
        }),
      }),

      kingdom: new fields.EmbeddedDataField(ActorProxyModel, { nullable: true, required: false }),

      notes: new fields.SchemaField({
        value: new fields.HTMLField({ required: false, blank: true }),
      }),
    };
  }

  /**
   * Data prep flow stuff
   */
  prepareBaseData() {
    this.attributes.population = 0;
    this.attributes.size = "";

    for (const attr of Object.keys(pf1ks.config.settlementAttributes)) {
      this.attributes[attr] = {
        total: 0,
      };

      if (["danger", "maxBaseValue", "purchaseLimit", "spellcasting"].includes(attr)) {
        this.attributes[attr].size = 0;
      }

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
        kingdomAlignment: 0,
        kingdomGovernment: 0,
        settlementTotal: 0,
        total: 0,
      };
    }

    // magic items
    this.magicItems.minor.max = 0;
    this.magicItems.minor.increase = 0;
    this.magicItems.medium.max = 0;
    this.magicItems.medium.increase = 0;
    this.magicItems.major.max = 0;
    this.magicItems.major.increase = 0;

    // data that needs to be held for kingdoms, but not really used by the settlement
    this.kingdomStats = {};
    for (const stat of Object.keys(pf1ks.config.settlementKingdomStats)) {
      this.kingdomStats[stat] = 0;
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
    const totalLots = this.parent.itemTypes[pf1ks.config.buildingId]
      .filter((building) => building.system.isAssigned && !building.system.error)
      .reduce((acc, curr) => acc + curr.system.lotSize, 0);
    const altSettlementMultiplier = totalLots > 40 ? this.districts.length : 1;

    // population
    this.attributes.population = totalLots * 250;

    // size
    if (this.settings.optionalRules.altSettlementSizes) {
      if (totalLots > 100) {
        this.attributes.size = "metro";
      } else if (totalLots > 40) {
        this.attributes.size = "lcity";
      } else if (totalLots > 20) {
        this.attributes.size = "scity";
      } else if (totalLots > 8) {
        this.attributes.size = "ltown";
      } else if (totalLots > 1) {
        this.attributes.size = "stown";
      } else {
        this.attributes.size = "village";
      }
    } else {
      if (this.attributes.population > 25_000) {
        this.attributes.size = "metro";
      } else if (this.attributes.population > 10_000) {
        this.attributes.size = "lcity";
      } else if (this.attributes.population > 5_000) {
        this.attributes.size = "scity";
      } else if (this.attributes.population > 2_000) {
        this.attributes.size = "ltown";
      } else if (this.attributes.population > 200) {
        this.attributes.size = "stown";
      } else if (this.attributes.population > 60) {
        this.attributes.size = "village";
      } else if (this.attributes.population > 20) {
        this.attributes.size = "hamlet";
      } else {
        this.attributes.size = "thorpe";
      }
    }

    // settlement attributes
    for (const attr of Object.keys(pf1ks.config.settlementAttributes)) {
      // attribute size mod
      if (["danger", "maxBaseValue", "purchaseLimit", "spellcasting"].includes(attr)) {
        this.attributes[attr].size = this.settings.optionalRules.altSettlementSizes
          ? pf1ks.config.altSettlementValues[this.attributes.size][attr] * altSettlementMultiplier
          : pf1ks.config.settlementValues[this.attributes.size][attr];
      }

      // spellcasting government
      if (attr === "spellcasting") {
        this.attributes.spellcasting.government = this.settings.optionalRules.expandedSettlementStats
          ? (pf1ks.config.settlementGovernmentBonuses[this.attributes.government]?.spellcasting ?? 0)
          : 0;
      }

      // total
      this.attributes[attr].total = Object.entries(this.attributes[attr])
        .filter(([k, v]) => k !== "total" && typeof v === "number")
        .reduce((acc, [, v]) => acc + v, 0);
    }

    // settlement modifiers
    for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
      const settlementValues = this.settings.optionalRules.altSettlementSizes
        ? pf1ks.config.altSettlementValues[this.attributes.size]
        : pf1ks.config.settlementValues[this.attributes.size];
      const multiplier = this.settings.optionalRules.altSettlementSizes ? altSettlementMultiplier : 1;
      const size = settlementValues.modifiers * multiplier;

      const kingdomAlignment = pf1ks.config.alignmentEffects[this.kingdom?.actor?.system.alignment]?.[modifier] ?? 0;
      const kingdomGovernment =
        pf1ks.config.kingdomGovernmentBonuses[this.kingdom?.actor?.system.government]?.[modifier] ?? 0;

      const alignment = this.settings.optionalRules.expandedSettlementStats
        ? (pf1ks.config.alignmentEffects[this.attributes.alignment]?.[modifier] ?? 0)
        : 0;
      const government = this.settings.optionalRules.expandedSettlementStats
        ? (pf1ks.config.settlementGovernmentBonuses[this.attributes.government]?.[modifier] ?? 0)
        : 0;

      const settlementTotal = size + alignment + government + kingdomAlignment + kingdomGovernment;

      this.modifiers[modifier] = {
        size,
        alignment,
        government,
        kingdomAlignment,
        kingdomGovernment,
        settlementTotal,
        total: settlementTotal,
      };
    }
  }

  _preparePostChanges() {
    // magic items
    for (const magicItem of Object.values(this.magicItems)) {
      magicItem.max = Math.floor(magicItem.max * (1 + magicItem.increase / 100));

      const missing = magicItem.max - magicItem.items.length;
      if (missing > 0) {
        magicItem.items.push(...Array(missing).fill(null));
      }
    }

    // maxBaseValue and purchaseLimit total update based in increase
    for (const attr of ["maxBaseValue", "purchaseLimit"]) {
      const { total, increase } = this.attributes[attr];

      this.attributes[attr].total = Math.floor(total * (1 + increase / 100));
    }

    // base value adjustment
    if (this.attributes.baseValue.total > this.attributes.maxBaseValue.total) {
      this.attributes.baseValue.total = this.attributes.maxBaseValue.total;
      this.attributes.baseValue.overridden = true;
    }

    for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
      // take higher of settlement modifiers and kingdom modifiers
      const kingdom = this.kingdom?.actor?.system;
      if (kingdom?.settings.optionalRules.kingdomModifiers) {
        this.modifiers[modifier].total = Math.max(
          this.modifiers[modifier].settlementTotal,
          kingdom?.modifiers?.[modifier].total ?? 0
        );
      }
    }

    // overlapping buildings check TODO should this go to another function? Something before changes are prepared?
    const updates = [];
    const gridBuildings = this.parent.itemTypes[pf1ks.config.buildingId].filter((b) => b.system.inGrid);
    for (const building of gridBuildings) {
      const districtBuildings = gridBuildings.filter(
        (db) => db.system.districtId === building.system.districtId && db.id !== building.id
      );

      const overlaps = districtBuildings.some(
        (other) =>
          !(
            building.system.x + building.system.width <= other.system.x || // is left of other
            other.system.x + other.system.width <= building.system.x || // is right of other
            building.system.y + building.system.height <= other.system.y || // is above other
            other.system.y + other.system.height <= building.system.y // is below other
          )
      );

      if (overlaps) {
        updates.push({
          _id: building.id,
          system: {
            x: null,
            y: null,
          },
        });
      }
    }
    this.parent.updateEmbeddedDocuments("Item", updates);
  }

  _finalizeData() {
    if (!this.parent.isToken && !syncManager.active) {
      syncManager.run(this.parent, () => {
        this._syncKingdom();
      });
    }
  }

  _syncKingdom() {
    const kingdom = this.kingdom?.actor;
    if (kingdom) {
      syncManager.prepare(kingdom);
      kingdom.system._syncSettlements();
    }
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
      // kingdom stats
      case "consumption":
      case "economy":
      case "loyalty":
      case "stability":
      case "fame":
      case "infamy":
      case "bpStorage":
      case "bonusBP":
        result.push(`system.kingdomStats.${target}`);
        break;

      // settlement modifiers
      case "corruption":
      case "crime":
      case "productivity":
      case "law":
      case "lore":
      case "society":
        result.push(`system.modifiers.${target}.total`, `system.modifiers.${target}.settlementTotal`);
        break;

      // settlement attributes
      case "danger":
      case "spellcasting":
      case "defense":
      case "baseValue":
        result.push(`system.attributes.${target}.total`);
        break;
      case "maxBaseValue":
      case "purchaseLimit":
        result.push(`system.attributes.${target}.increase`);
        break;

      // magic items
      case "magic_item_availability":
        result.push(
          "system.magicItems.minor.increase",
          "system.magicItems.medium.increase",
          "system.magicItems.major.increase"
        );
        break;
      case "magic_item_minor":
        result.push("system.magicItems.minor.max");
        break;
      case "magic_item_medium":
        result.push("system.magicItems.medium.max");
        break;
      case "magic_item_major":
        result.push("system.magicItems.major.max");
        break;
    }

    return result;
  }

  getSourceDetails(path, sources) {
    super.getSourceDetails(path, sources);

    // if collapse tooltips, condense sources into their respective groups
    if (this.settings.collapseTooltips) {
      const collapsed = {
        [pf1ks.config.buildingId]: {
          name: game.i18n.localize("PF1KS.Buildings"),
          value: 0,
        },
        [pf1ks.config.featureId]: {
          name: game.i18n.localize("PF1KS.Features"),
          value: 0,
        },
        [pf1ks.config.settlementEventId]: {
          name: game.i18n.localize("PF1KS.Events"),
          value: 0,
        },
      };

      sources.splice(
        0,
        sources.length,
        ...sources.filter((source) => {
          if (Object.keys(collapsed).includes(source.item?.type)) {
            collapsed[source.item.type].value += source.value;
            return false;
          }

          return true;
        })
      );

      for (const { name, value } of Object.values(collapsed)) {
        if (value) {
          sources.push(
            new pf1.components.SourceInfo(value, undefined, {
              name,
              builtIn: true,
            })
          );
        }
      }
    }

    // TODO from here down doesnt work
    // magic items
    const miRE = /^system\.magicItems\.(?<mi>\w+)\.max$/.exec(path);
    if (miRE) {
      const { mi } = miRE.groups;

      if (this.magicItems[mi].increase) {
        const changeGrp = this.sourceInfo[`system.magicItems.${mi}.increase`] ?? {};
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
              increase: asSignedPercent(this.magicItems[mi].increase),
              total: this.magicItems[mi].max,
            }),
            undefined,
            {
              name: game.i18n.localize(this.magicItems[mi].increase > 0 ? "PF1KS.Increase" : "PF1KS.Decrease"),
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
      const isPercent = ["maxBaseValue", "purchaseLimit"].includes(attr);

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
      // override handling for any field that has a max value (currently just baseValue)
      if (this.attributes[attr].overridden) {
        sources.push(
          new pf1.components.SourceInfo(this.attributes[attr].total, undefined, {
            name: game.i18n.localize(`PF1KS.Max${capitalize(attr)}`),
            builtIn: true,
          })
        );
      }
    }

    // modifiers
    const sModRE = /^system\.modifiers\.(?<mod>\w+)\.total$/.exec(path);
    if (sModRE) {
      const { mod } = sModRE.groups;

      if (this.modifiers[mod].kingdomAlignment) {
        sources.unshift(
          new pf1.components.SourceInfo(this.modifiers[mod].kingdomAlignment, undefined, {
            name: game.i18n.localize("PF1KS.KingdomAlignment"),
            builtIn: true,
          })
        );
      }
      if (this.modifiers[mod].kingdomGovernment) {
        sources.unshift(
          new pf1.components.SourceInfo(this.modifiers[mod].kingdomGovernment, undefined, {
            name: game.i18n.localize("PF1KS.KingdomGovernment"),
            builtIn: true,
          })
        );
      }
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
      // remove if moving kingdom modifier override into prepareTypeChanges TODO what this mean?
      if (this.modifiers[mod].total > this.modifiers[mod].settlementTotal) {
        sources.push(
          new pf1.components.SourceInfo(this.modifiers[mod].total, undefined, {
            name: game.i18n.localize("PF1KS.KingdomModifier"),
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
