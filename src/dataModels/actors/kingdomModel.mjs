import { HexStore } from "../../canvas/hexStore.mjs";

import { ActorProxyModel } from "./actorProxyModel.mjs";
import { defineLeader } from "./leaderModel.mjs";
import { SettlementModelDeprecated } from "./settlementModelDeprecated.mjs";

function randomColor() {
  return `#${[0, 255, Math.floor(Math.random() * 255) + 1]
    .sort(() => Math.random() - 0.5)
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

export class KingdomModel extends pf1.models.actor.abstract.BaseActorModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      government: new fields.StringField({ initial: "aut", choices: Object.keys(pf1ks.config.kingdomGovernments) }),
      details: new fields.SchemaField({
        alignment: new fields.StringField({ initial: "tn", choices: Object.keys(pf1.config.alignments) }),
      }),
      turn: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      treasury: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
      bpStorage: new fields.SchemaField({
        current: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      }),
      unrest: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      fame: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      }),
      infamy: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, min: 0, initial: 0, nullable: false }),
      }),
      edicts: new fields.SchemaField({
        holiday: new fields.StringField({ blank: true, choices: Object.keys(pf1ks.config.edicts.holiday) }),
        promotion: new fields.StringField({ blank: true, choices: Object.keys(pf1ks.config.edicts.promotion) }),
        taxation: new fields.StringField({ blank: true, choices: Object.keys(pf1ks.config.edicts.taxation) }),
      }),
      leadership: new fields.SchemaField({
        ruler: new fields.EmbeddedDataField(defineLeader("ruler", "", "kno")),
        consort: new fields.EmbeddedDataField(defineLeader("consort", "loyalty", "kno")),
        heir: new fields.EmbeddedDataField(defineLeader("heir", "loyalty", "kno")),
        councilor: new fields.EmbeddedDataField(defineLeader("councilor", "loyalty", "klo")),
        general: new fields.EmbeddedDataField(defineLeader("general", "stability", "sol")),
        diplomat: new fields.EmbeddedDataField(defineLeader("diplomat", "stability", "dip")),
        priest: new fields.EmbeddedDataField(defineLeader("priest", "stability", "kre")),
        magister: new fields.EmbeddedDataField(defineLeader("magister", "economy", "kar")),
        marshal: new fields.EmbeddedDataField(defineLeader("marshal", "economy", "sur")),
        enforcer: new fields.EmbeddedDataField(defineLeader("enforcer", "loyalty", "int")),
        spymaster: new fields.EmbeddedDataField(defineLeader("spymaster", "", "sen")),
        treasurer: new fields.EmbeddedDataField(defineLeader("treasurer", "economy", "mer")),
        warden: new fields.EmbeddedDataField(defineLeader("warden", "loyalty", "ken")),
        viceroys: new fields.ArrayField(new fields.EmbeddedDataField(defineLeader("viceroy", "economy", "kge"))),
      }),
      settlementProxies: new fields.ArrayField(new fields.EmbeddedDataField(ActorProxyModel)),
      eventLastTurn: new fields.BooleanField(),
      armies: new fields.ArrayField(new fields.EmbeddedDataField(ActorProxyModel)),
      notes: new fields.SchemaField({
        value: new fields.HTMLField({ required: false, blank: true }),
      }),
      settings: new fields.SchemaField({
        secondRuler: new fields.BooleanField({ initial: false }),
        collapseTooltips: new fields.BooleanField({ initial: false }),
        color: new fields.ColorField({ initial: () => randomColor() }),
        optionalRules: new fields.SchemaField({
          kingdomModifiers: new fields.BooleanField({ initial: false }),
          fameInfamy: new fields.BooleanField({ initial: false }),
          governmentForms: new fields.BooleanField({ initial: false }),
          leadershipSkills: new fields.BooleanField({ initial: false }),

          // TODO deprecated for v4, remove eventually
          altSettlementSizes: new fields.BooleanField({ initial: false }),
          expandedSettlementModifiers: new fields.BooleanField({ initial: false }),
        }),
      }),

      // TODO deprecated for v4, remove eventually
      settlements: new fields.ArrayField(new fields.EmbeddedDataField(SettlementModelDeprecated)),

      // TODO deprecated for v5, remove eventually
      terrain: new fields.SchemaField({
        cavern: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        coast: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        desert: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        forest: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        hills: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        jungle: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        marsh: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        mountains: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        plains: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
        water: new fields.NumberField({ integer: true, initial: 0, nullable: false }),
      }),
    };
  }

  static migrateData(source, ...args) {
    if (typeof source.alignment === "string") {
      source.details = { alignment: source.alignment };
    }

    return super.migrateData(source, ...args);
  }

  prepareBaseData() {
    for (const stat of [...Object.keys(pf1ks.config.kingdomStats), "consumption", "bonusBP", "fame", "infamy"]) {
      this[stat] ??= {};
      this[stat].total = 0;
    }

    this.bpStorage.max = 0;

    this.modifiers = {};
    for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
      this.modifiers[modifier] = {
        total: 0,
      };
    }
  }

  prepareDerivedData() {
    // summary
    this.size = game.scenes.reduce(
      (count, scene) =>
        HexStore.isKingdomScene(scene) ? count + HexStore.getKingdomHexes(this.parent.id, scene).length : count,
      0
    );

    this.population = this.settlementProxies.reduce((acc, proxy) => acc + proxy.actor.system.attributes.population, 0);
    this.totalDistricts = this.settlementProxies.reduce((acc, proxy) => acc + proxy.actor.system.districts.length, 0);
    this.controlDC = 20 + this.size + this.totalDistricts;

    this.consumption.total += this.size + this.totalDistricts;

    this.fame.total = this.fame.base;
    this.infamy.total = this.infamy.base;

    // update ruler bonus type to option allowed by kingdom size
    if (this.size < 26) {
      if (!Object.keys(pf1ks.config.kingdomStats).includes(this.leadership.ruler.bonusType)) {
        this.leadership.ruler.bonusType = "economy";
      }
      if (
        this.settings.secondRuler &&
        !Object.keys(pf1ks.config.kingdomStats).includes(this.leadership.consort.bonusType)
      ) {
        this.leadership.consort.bonusType = "economy";
      }
    } else if (this.size < 101) {
      if (!Object.keys(pf1ks.config.leadershipBonusTwoStats).includes(this.leadership.ruler.bonusType)) {
        this.leadership.ruler.bonusType = "ecoLoy";
      }
      if (
        this.settings.secondRuler &&
        !Object.keys(pf1ks.config.leadershipBonusTwoStats).includes(this.leadership.consort.bonusType)
      ) {
        this.leadership.consort.bonusType = "ecoLoy";
      }
    } else {
      this.leadership.ruler.bonusType = "all";
      if (this.settings.secondRuler) {
        this.leadership.consort.bonusType = "all";
      }
    }
  }

  get skills() {
    return {};
  }

  get alignment() {
    return this.details.alignment;
  }
}
