import { HexStore } from "../../canvas/hexStore.mjs";
import { syncManager } from "../../util/syncManager.mjs";
import { computeHexEffects } from "../../util/terrain.mjs";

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

  /**
   * Data prep flow stuff
   */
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
    // kingdom stats
    const filledRoles = [];
    const vacantRoles = [];
    for (const leader of Object.values(this.leadership).flatMap((v) => v)) {
      if (leader.vacant) {
        vacantRoles.push(leader);
      } else {
        filledRoles.push(leader);
      }
    }
    for (const stat of Object.keys(pf1ks.config.kingdomStats)) {
      changes.push(
        // alignment
        new pf1.models.components.MetaChange({
          formula: pf1ks.config.alignmentEffects[this.alignment]?.[stat] ?? 0,
          target: `${pf1ks.config.changePrefix}_${stat}`,
          flavor: game.i18n.localize("PF1.Alignment"),
        }),
        // unrest
        new pf1.models.components.MetaChange({
          formula: -this.unrest,
          target: `${pf1ks.config.changePrefix}_${stat}`,
          flavor: game.i18n.localize("PF1KS.Unrest"),
        })
      );

      // leadership
      if (this.settings.collapseTooltips) {
        changes.push(
          new pf1.models.components.MetaChange({
            formula: filledRoles.reduce(
              (acc, leader) =>
                (acc += pf1ks.config.leadershipBonusToKingdomStats[leader.bonusType]?.includes(stat)
                  ? leader.bonus
                  : 0),
              0
            ),
            target: `${pf1ks.config.changePrefix}_${stat}`,
            flavor: game.i18n.localize("PF1KS.LeadershipLabel"),
          }),
          new pf1.models.components.MetaChange({
            formula: -vacantRoles.reduce(
              (acc, leader) => (acc += pf1ks.config.leadershipPenalties[leader.role][stat] ?? 0),
              0
            ),
            target: `${pf1ks.config.changePrefix}_${stat}`,
            flavor: game.i18n.format("PF1KS.LeaderVacant", { value: game.i18n.localize("PF1KS.LeadershipLabel") }),
          })
        );

        if (this.settings.optionalRules.leadershipSkills) {
          changes.push(
            new pf1.models.components.MetaChange({
              formula: filledRoles.reduce(
                (acc, leader) =>
                  (acc += pf1ks.config.leadershipBonusToKingdomStats[leader.bonusType]?.includes(stat)
                    ? leader.skillBonus
                    : 0),
                0
              ),
              target: `${pf1ks.config.changePrefix}_${stat}`,
              flavor: game.i18n.format("PF1KS.LeaderSkillBonus", {
                value: game.i18n.localize("PF1KS.LeadershipLabel"),
              }),
            })
          );
        }
      } else {
        changes.push(
          ...filledRoles.map(
            (leader) =>
              new pf1.models.components.MetaChange({
                formula: pf1ks.config.leadershipBonusToKingdomStats[leader.bonusType]?.includes(stat)
                  ? leader.bonus
                  : 0,
                target: `${pf1ks.config.changePrefix}_${stat}`,
                flavor: pf1ks.config.leadershipRoles[leader.role],
              })
          ),
          ...vacantRoles.map(
            (leader) =>
              new pf1.models.components.MetaChange({
                formula: -(pf1ks.config.leadershipPenalties[leader.role][stat] ?? 0),
                target: `${pf1ks.config.changePrefix}_${stat}`,
                flavor: game.i18n.format("PF1KS.LeaderVacant", { value: pf1ks.config.leadershipRoles[leader.role] }),
              })
          )
        );

        if (this.settings.optionalRules.leadershipSkills) {
          changes.push(
            ...filledRoles.map(
              (leader) =>
                new pf1.models.components.MetaChange({
                  formula: pf1ks.config.leadershipBonusToKingdomStats[leader.bonusType]?.includes(stat)
                    ? leader.skillBonus
                    : 0,
                  target: `${pf1ks.config.changePrefix}_${stat}`,
                  flavor: game.i18n.format("PF1KS.LeaderSkillBonus", {
                    value: pf1ks.config.leadershipRoles[leader.role],
                  }),
                })
            )
          );
        }
      }
    }

    // edicts
    changes.push(
      new pf1.models.components.MetaChange({
        formula: pf1ks.config.edictEffects.holiday[this.edicts.holiday]?.loyalty ?? 0,
        target: `${pf1ks.config.changePrefix}_loyalty`,
        flavor: game.i18n.format("PF1KS.Edict.HolidayChange", {
          value: pf1ks.config.edicts.holiday[this.edicts.holiday],
        }),
      }),
      new pf1.models.components.MetaChange({
        formula: pf1ks.config.edictEffects.holiday[this.edicts.holiday]?.consumption ?? 0,
        target: `${pf1ks.config.changePrefix}_consumption`,
        flavor: game.i18n.format("PF1KS.Edict.HolidayChange", {
          value: pf1ks.config.edicts.holiday[this.edicts.holiday],
        }),
      }),
      new pf1.models.components.MetaChange({
        formula: pf1ks.config.edictEffects.promotion[this.edicts.promotion]?.stability ?? 0,
        target: `${pf1ks.config.changePrefix}_stability`,
        flavor: game.i18n.format("PF1KS.Edict.PromotionChange", {
          value: pf1ks.config.edicts.promotion[this.edicts.promotion],
        }),
      }),
      new pf1.models.components.MetaChange({
        formula: pf1ks.config.edictEffects.taxation[this.edicts.taxation]?.economy ?? 0,
        target: `${pf1ks.config.changePrefix}_economy`,
        flavor: game.i18n.format("PF1KS.Edict.TaxationChange", {
          value: pf1ks.config.edicts.taxation[this.edicts.taxation],
        }),
      })
    );
    const hasCathedral = this.itemTypes?.[pf1ks.config.buildingId].some((building) => building.type === "cathedral");
    const promotionConsumption = pf1ks.config.edictEffects.promotion[this.edicts.promotion]?.consumption ?? 0;
    changes.push(
      new pf1.models.components.MetaChange({
        formula: hasCathedral ? Math.floor(promotionConsumption / 2) : promotionConsumption,
        target: `${pf1ks.config.changePrefix}_consumption`,
        flavor: game.i18n.format("PF1KS.Edict.PromotionChange", {
          value: pf1ks.config.edicts.promotion[this.edicts.promotion],
        }),
      })
    );
    const hasWaterfront = this.itemTypes?.[pf1ks.config.buildingId].some((building) => building.type === "waterfront");
    const taxationLoyalty = pf1ks.config.edictEffects.taxation[this.edicts.taxation]?.loyalty ?? 0;
    changes.push(
      new pf1.models.components.MetaChange({
        formula: hasWaterfront ? Math.floor(taxationLoyalty / 2) : taxationLoyalty,
        target: `${pf1ks.config.changePrefix}_loyalty`,
        flavor: game.i18n.format("PF1KS.Edict.TaxationChange", {
          value: pf1ks.config.edicts.taxation[this.edicts.taxation],
        }),
      })
    );

    // kingdom modifiers
    if (this.settings.optionalRules.kingdomModifiers) {
      for (const modifier of Object.keys(pf1ks.config.settlementModifiers)) {
        const alignment = pf1ks.config.alignmentEffects[this.alignment]?.[modifier] ?? 0;
        if (alignment) {
          changes.push(
            new pf1.models.components.MetaChange({
              formula: alignment,
              target: `${pf1ks.config.changePrefix}_${modifier}`,
              flavor: game.i18n.localize("PF1.Alignment"),
            })
          );
        }

        const government = pf1ks.config.kingdomGovernmentBonuses[this.government]?.[modifier] ?? 0;
        if (government) {
          changes.push(
            new pf1.models.components.MetaChange({
              formula: government,
              target: `${pf1ks.config.changePrefix}_${modifier}`,
              flavor: game.i18n.localize("PF1KS.GovernmentLabel"),
            })
          );
        }

        const settlements = Math.floor(
          this.settlementProxies.reduce(
            (acc, curr) => acc + (curr.actor?.system?.modifiers?.[modifier].settlementTotal ?? 0),
            0
          ) / 10
        );
        if (settlements) {
          changes.push(
            new pf1.models.components.MetaChange({
              formula: settlements,
              target: `${pf1ks.config.changePrefix}_${modifier}`,
              flavor: game.i18n.localize("PF1KS.Settlements"),
            })
          );
        }
      }
    }

    // fame/infamy
    const { fameBonus, infamyBonus } = this.settlementProxies.reduce(
      (acc, proxy) => {
        acc.fameBonus +=
          (proxy.actor.system.modifiers?.lore.settlementTotal ?? 0) +
          (proxy.actor.system.modifiers?.society.settlementTotal ?? 0);
        acc.infamyBonus +=
          (proxy.actor.system.modifiers?.corruption.settlementTotal ?? 0) +
          (proxy.actor.system.modifiers?.crime.settlementTotal ?? 0);
        return acc;
      },
      { fameBonus: 0, infamyBonus: 0 }
    );
    if (fameBonus) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: Math.floor(fameBonus / 10),
          target: `${pf1ks.config.changePrefix}_fame`,
          flavor: game.i18n.localize("PF1KS.SettlementModifiers"),
        })
      );
    }
    if (infamyBonus) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: Math.floor(infamyBonus / 10),
          target: `${pf1ks.config.changePrefix}_infamy`,
          flavor: game.i18n.localize("PF1KS.SettlementModifiers"),
        })
      );
    }

    // terrain
    const condensedTerrainChanges = new Map();
    for (const scene of game.scenes) {
      if (!HexStore.isKingdomScene(scene)) {
        continue;
      }

      HexStore.getKingdomHexes(this.parent.id, scene).forEach((hex) => {
        const hexChanges = computeHexEffects(hex);
        for (const change of hexChanges ?? []) {
          const key = this.settings.collapseTooltips
            ? change.target
            : `${change.sourceType}:${change.sourceId}:${change.target}`;

          const existing = condensedTerrainChanges.get(key);
          if (existing) {
            existing.formula += change.formula;
          } else {
            condensedTerrainChanges.set(key, { ...change });
          }
        }
      });
    }

    for (const change of condensedTerrainChanges.values()) {
      const flavor = this.settings.collapseTooltips
        ? game.i18n.localize("PF1KS.Improvements")
        : pf1ks.config[change.sourceType][change.sourceId].name;
      changes.push(
        new pf1.models.components.MetaChange({ formula: Math.floor(change.formula), target: change.target, flavor })
      );
    }

    // settlements
    if (this.settings.collapseTooltips) {
      for (const stat of Object.keys(pf1ks.config.settlementKingdomStats)) {
        const value = this.settlementProxies.reduce(
          (acc, proxy) => acc + (proxy.actor.system.kingdomStats?.[stat] ?? 0),
          0
        );
        if (value) {
          changes.push(
            new pf1.models.components.MetaChange({
              formula: value,
              target: `${pf1ks.config.changePrefix}_${stat}`,
              flavor: game.i18n.localize("PF1KS.Settlements"),
            })
          );
        }
      }
    } else {
      for (const settlementProxy of this.settlementProxies) {
        for (const [key, value] of Object.entries(settlementProxy.actor.system.kingdomStats ?? {})) {
          if (value) {
            changes.push(
              new pf1.models.components.MetaChange({
                formula: value,
                target: `${pf1ks.config.changePrefix}_${key}`,
                flavor: settlementProxy.actor.name,
              })
            );
          }
        }
      }
    }

    // armies
    const armyConsumption = this.armies.reduce((acc, proxy) => acc + (proxy.actor.system.consumption?.total ?? 0), 0);
    if (armyConsumption) {
      // multiply by 4 to go from weekly to monthly
      changes.push(
        new pf1.models.components.MetaChange({
          formula: armyConsumption * 4,
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Armies"),
        })
      );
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

  /**
   * TODO needed? system uses it for preparing derived data that relies on changes being applied
   *
   * Prepare data post change application.
   *
   * This is called inside prepareDerivedData()
   */
  _preparePostChanges() {
    super._preparePostChanges();
  }

  _finalizeData() {
    if (!this.parent.isToken && !syncManager.active) {
      syncManager.run(this.parent, () => {
        this._syncSettlements();
      });
    }
  }

  _syncSettlements() {
    this.settlementProxies?.forEach((proxy) => {
      if (proxy.actor) {
        syncManager.prepare(proxy.actor);
      }
    });
  }

  /**
   * TODO needed? seems like its for refreshing some data?
   *
   * Called just before the first change is applied, and after every change is applied.
   * Sets additional variables (such as spell range)
   */
  _refreshDerivedData() {}

  /**
   * Rolls
   */
  async rollKingdomStat(kingdomStatId, options = {}) {
    const actor = this.parent;

    if (!actor.isOwner) {
      return void ui.notifications.warn("PF1.Error.NoActorPermissionAlt", { format: { name: actor.name } });
    }

    // Add contextual notes
    const rollData = options.rollData || actor.getRollData();
    const genericNotes = await actor.getContextNotesParsed(`${pf1ks.config.changePrefix}_${kingdomStatId}`, {
      rollData,
    });

    const label = pf1ks.config.kingdomStats[kingdomStatId] ?? kingdomStatId;

    const parts = [`@${kingdomStatId}.total`];

    const notes = {
      generic: genericNotes,
      action: [],
    };

    const token = options.token ?? actor.token;

    // TODO pass in control DC as DC?
    const rollOptions = {
      ...options,
      parts,
      rollData,
      flavor: game.i18n.localize("PF1.Check", { type: label }),
      subject: { kingdomStat: kingdomStatId }, // TODO needed?
      notes,
      speaker: ChatMessage.getSpeaker({ actor, token }),
    };

    if (!rollOptions.skipDialog) {
      const formData = await pf1.dice.dialog.prompt({
        ...rollOptions,
        rollTermFormula: rollOptions.dice,
        classes: ["kingdom-check"],
      });

      if (formData === null) {
        return;
      }
      rollOptions.formData = formData;
    }

    const changePaths = [`${pf1ks.config.changePrefix}_${kingdomStatId}`];

    // Gather changes
    const changes = actor.getPathChanges(...changePaths);

    // Add changes
    const changeParts = pf1.utils.changes.getHighestChanges(changes).map((c) => c.formulaPart);
    parts.push(...changeParts);

    rollOptions.parts = parts;

    return pf1.dice.d20Roll(rollOptions);
  }

  // TODO modernize this
  async rollEvent(options = {}) {
    const roll = new pf1.dice.RollPF("1d100");

    await roll.evaluate();

    const eventChance = this.eventLastTurn ? 25 : 75;

    const eventOccurred = roll.total <= eventChance;

    const actor = this.parent;
    const token = options.token ?? actor.token;

    const templateData = {
      label: game.i18n.format("PF1KS.EventChanceRoll", { chance: eventChance }),
      formula: roll.formula,
      natural: roll.total,
      bonus: 0,
      total: roll.total,
      details: await roll.getTooltip(),
      eventOccurred,
    };

    const messageData = {
      type: "check",
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      rolls: [roll],
      sound: options.noSound ? undefined : CONFIG.sounds.dice,
      content: await foundry.applications.handlebars.renderTemplate(
        `modules/${pf1ks.config.moduleId}/templates/chat/event-roll.hbs`,
        templateData
      ),
      speaker: ChatMessage.getSpeaker({ actor, token, alias: token?.name }),
      flags: { [pf1ks.config.moduleId]: { eventChanceCard: true } },
    };

    await ChatMessage.create(messageData);
  }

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
      case "consumption":
      case "economy":
      case "loyalty":
      case "stability":
      case "fame":
      case "infamy":
      case "bonusBP":
        result.push(`system.${target}.total`);
        break;

      case "corruption":
      case "crime":
      case "productivity":
      case "law":
      case "lore":
      case "society":
        result.push(`system.modifiers.${target}.total`);
        break;

      case "bpStorage":
        result.push("system.bpStorage.max");
        break;
    }

    return result;
  }

  getSourceDetails(path, sources) {
    super.getSourceDetails(path, sources);

    // if collapse tooltips, condense events
    if (this.settings.collapseTooltips) {
      const collapsed = {
        [pf1ks.config.kingdomEventId]: {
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

    // control DC
    if (path === "system.controlDC") {
      sources.push(
        new pf1.components.SourceInfo(20, undefined, { name: pf1.config.bonusTypes.base, builtIn: true }),
        new pf1.components.SourceInfo(this.size, undefined, { name: game.i18n.localize("PF1.Size"), builtIn: true }),
        new pf1.components.SourceInfo(this.totalDistricts, undefined, {
          name: game.i18n.localize("PF1KS.Districts"),
          builtIn: true,
        })
      );
    }

    // consumption
    if (path === "system.consumption.total") {
      sources.push(
        new pf1.components.SourceInfo(this.size, undefined, { name: game.i18n.localize("PF1.Size"), builtIn: true }),
        new pf1.components.SourceInfo(this.totalDistricts, undefined, {
          name: game.i18n.localize("PF1KS.Districts"),
          builtIn: true,
        })
      );
    }

    // fame/infamy
    if (["system.fame.total", "system.infamy.total"].includes(path)) {
      const fameInfamyRE = /^system\.(?<key>\w+)\.total$/.exec(path);
      const { key } = fameInfamyRE.groups;

      if (this[key].base) {
        sources.unshift(
          new pf1.components.SourceInfo(this[key].base, undefined, { name: pf1.config.bonusTypes.base, builtIn: true })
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

  get alignment() {
    return this.details.alignment;
  }
}
