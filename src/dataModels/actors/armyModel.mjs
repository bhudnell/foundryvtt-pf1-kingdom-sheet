import { syncManager } from "../../util/syncManager.mjs";

import { ActorProxyModel } from "./actorProxyModel.mjs";
import { CommanderModel } from "./commanderModel.mjs";

export class ArmyModel extends pf1.models.actor.abstract.BaseActorModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      acr: new fields.NumberField({ nullable: false, initial: 0 }),
      type: new fields.StringField(),
      details: new fields.SchemaField({
        alignment: new fields.StringField({ choices: Object.keys(pf1.config.alignments) }),
      }),
      size: new fields.StringField({ choices: Object.keys(pf1ks.config.armySizes) }),
      hd: new fields.StringField({ choices: Object.keys(pf1ks.config.armyHD) }),
      strategy: new fields.StringField({ choices: Object.keys(pf1ks.config.armyStrategy), initial: "2" }),

      hp: new fields.SchemaField({
        current: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      }),
      speed: new fields.SchemaField({
        base: new fields.NumberField({ nullable: false, min: 0, initial: 0 }),
      }),
      morale: new fields.SchemaField({
        base: new fields.NumberField({ integer: true, min: -5, max: 4, initial: 0 }),
      }),

      resources: new fields.SchemaField({
        potions: new fields.BooleanField(),
        impArmor: new fields.BooleanField(),
        magArmor: new fields.BooleanField(),
        impWeapons: new fields.BooleanField(),
        magWeapons: new fields.BooleanField(),
        mounts: new fields.BooleanField(),
        ranged: new fields.BooleanField(),
        seCount: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      }),

      commander: new fields.EmbeddedDataField(CommanderModel),

      kingdom: new fields.EmbeddedDataField(ActorProxyModel, { nullable: true, required: false }),

      notes: new fields.SchemaField({
        value: new fields.HTMLField({ required: false, blank: true }),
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
    this.speed.total = 0;

    for (const stat of ["consumption", "om", "dv"]) {
      this[stat] = {
        base: 0,
        total: 0,
      };
    }

    this.consumption.scaleFactor = 1;

    this.damage = { total: 0 };

    this.morale.commander = 0;
    this.morale.total = 0;

    this.tactics = {
      current: 0,
      max: {
        base: 0,
        total: 0,
      },
    };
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
  _prepareDependentData() {}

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
    // strategy
    changes.push(
      new pf1.models.components.MetaChange({
        formula: (this.strategy - 2) * -2,
        target: `${pf1ks.config.changePrefix}_dv`,
        flavor: game.i18n.localize("PF1KS.Army.StrategyLabel"),
      }),
      new pf1.models.components.MetaChange({
        formula: (this.strategy - 2) * 2,
        target: `${pf1ks.config.changePrefix}_om`,
        flavor: game.i18n.localize("PF1KS.Army.StrategyLabel"),
      }),
      new pf1.models.components.MetaChange({
        formula: (this.strategy - 2) * 3,
        target: `${pf1ks.config.changePrefix}_damage`,
        flavor: game.i18n.localize("PF1KS.Army.StrategyLabel"),
      })
    );

    // resources
    if (this.resources.impArmor) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 1,
          target: `${pf1ks.config.changePrefix}_dv`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.ImpArmor"),
        }),
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.ImpArmor"),
        })
      );
    }
    if (this.resources.magArmor) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 2,
          target: `${pf1ks.config.changePrefix}_dv`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.MagArmor"),
        }),
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(2 * this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.MagArmor"),
        })
      );
    }
    if (this.resources.impWeapons) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 1,
          target: `${pf1ks.config.changePrefix}_om`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.ImpWeapons"),
        }),
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.ImpWeapons"),
        })
      );
    }
    if (this.resources.magWeapons) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 2,
          target: `${pf1ks.config.changePrefix}_om`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.MagWeapons"),
        }),
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(2 * this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.MagWeapons"),
        })
      );
    }
    if (this.resources.mounts) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 2,
          target: `${pf1ks.config.changePrefix}_dv`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Mounts"),
        }),
        new pf1.models.components.MetaChange({
          formula: 2,
          target: `${pf1ks.config.changePrefix}_om`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Mounts"),
        }),
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Mounts"),
        })
      );
    }
    if (this.resources.ranged) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: Math.max(Math.floor(this.consumption.scaleFactor), 1),
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Ranged"),
        })
      );
    }

    if (this.resources.seCount) {
      changes.push(
        new pf1.models.components.MetaChange({
          formula: 2,
          target: `${pf1ks.config.changePrefix}_om`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Siege"),
        }),
        new pf1.models.components.MetaChange({
          formula: 3 * this.resources.seCount,
          target: `${pf1ks.config.changePrefix}_consumption`,
          flavor: game.i18n.localize("PF1KS.Army.Resources.Siege"),
        })
      );
    }
  }

  prepareDerivedData() {
    this.hp.max = Math.floor((pf1ks.config.armyHD[this.hd] ?? 0) * this.acr);
    this.hp.current = Math.min(this.hp.current, this.hp.max);

    this.speed.total = this.speed.base;

    this.consumption.base = Math.max(Math.floor(this.acr / 2), 1);
    this.consumption.total = this.consumption.base;

    this.dv.base = Math.floor(10 + this.acr);
    this.dv.total = this.dv.base;

    this.om.base = Math.floor(this.acr);
    this.om.total = this.om.base;

    this.morale.commander = this.commander.moraleBonus; // TODO commander isnt reliably loaded at this point maybe a getter here?
    this.morale.total = this.morale.base + this.morale.commander; // or maybe a change instead?

    this.tactics.current = this.parent.itemTypes[pf1ks.config.tacticId].length;
    this.tactics.max.base = Math.max(0, Math.floor(this.acr / 2));
    this.tactics.max.total = this.tactics.max.base;

    if (this.acr < 1.0) {
      this.exp = Math.floor(Math.max(400 * this.acr, 0));
    } else {
      this.exp = pf1.config.CR_EXP_LEVELS[this.acr];
    }

    this.consumption.scaleFactor = pf1ks.config.armyConsumptionScaling[this.size] ?? 1;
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
        this._syncKingdom();
      });
    }
  }

  _syncKingdom() {
    const kingdom = this.kingdom?.actor;
    if (kingdom) {
      syncManager.prepare(kingdom);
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
   * Rolls
   */
  // TODO modernify
  async rollAttribute(attributeId, options = {}) {
    const {
      skipDialog = pf1.documents.settings.getSkipActionPrompt(),
      staticRoll = null,
      chatMessage = true,
      compendium,
      noSound = false,
      dice = pf1.dice.D20RollPF.standardRoll,
      subject,
      bonus = "",
      messageData = undefined,
    } = options;

    const check = this.system[attributeId];

    const parts = [];
    const props = [];

    if (check.base) {
      parts.push(`${check.base}[${game.i18n.localize("PF1.Base")}]`);
    }
    if (check.commander) {
      parts.push(`${check.commander}[${game.i18n.localize("PF1KS.Army.Commander")}]`);
    }

    const changes = pf1.documents.actor.changes.getHighestChanges(
      this.changes.filter(
        (c) => c.operator !== "set" && c.target === `${pf1ks.config.changePrefix}_${attributeId}` && c.value
      ),
      { ignoreTarget: true }
    );

    for (const c of changes) {
      parts.push(`${c.value}[${c.flavor}]`);
    }

    // add damange bonus to OM roll
    let damage, damageTooltip;
    if (attributeId === "om") {
      const tooltipParts = [];
      const damageChanges = pf1.documents.actor.changes.getHighestChanges(
        this.changes.filter(
          (c) => c.operator !== "set" && c.target === `${pf1ks.config.changePrefix}_damage` && c.value
        ),
        { ignoreTarget: true }
      );
      for (const c of damageChanges) {
        tooltipParts.push({
          flavor: c.flavor,
          total: c.value.signedString(),
        });
      }

      damageTooltip = await foundry.applications.handlebars.renderTemplate("systems/pf1/templates/dice/tooltip.hbs", {
        parts: tooltipParts,
      });
      damage = this.system.damage;
    }

    // Add context notes
    const rollData = options.rollData || this.getRollData();

    const notes = await this.getContextNotesParsed(`${pf1ks.config.changePrefix}_${attributeId}`, { rollData });
    if (attributeId === "om") {
      notes.push(...(await this.getContextNotesParsed(`${pf1ks.config.changePrefix}_damage`, { rollData })));
    }
    if (notes.length > 0) {
      props.push({ header: game.i18n.localize("PF1.Notes"), value: notes });
    }

    const label = pf1ks.config.armyAttributes[attributeId];
    const actor = options.actor ?? this;
    const token = options.token ?? this.token;

    let rollMode = options.rollMode;

    const formula = [dice, ...parts].join("+");
    const flavor = game.i18n.format("PF1KS.Army.AttributeRoll", { check: label });
    const speaker = ChatMessage.getSpeaker({ actor, token, alias: token?.name });

    const roll = new pf1.dice.D20RollPF(formula, rollData, { flavor, staticRoll, bonus }, { speaker });
    if (!skipDialog) {
      const title = speaker?.alias ? `${speaker.alias}: ${flavor}` : flavor;
      const dialogResult = await roll.promptDialog({ title, rollMode, subject, speaker });
      if (dialogResult === null) {
        return;
      }

      // Move roll mode selection from roll data
      rollMode = roll.options.rollMode;
      delete roll.options.rollMode;
    }

    const chatTemplate = `modules/${pf1ks.config.moduleId}/templates/chat/army-attribute-roll.hbs`;
    const chatTemplateData = { properties: props, damage, damageTooltip };

    const mData = foundry.utils.mergeObject(
      {
        type: "check",
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
        rolls: [roll],
      },
      messageData
    );

    return roll.toMessage(
      { ...mData, speaker },
      { create: chatMessage, noSound, chatTemplate, chatTemplateData, compendium, subject, rollMode }
    );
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
        result.push("system.consumption.total");
        break;

      case "bonus_tactic":
        result.push("system.tactics.max.total");
        break;

      case "speed":
      case "dv":
      case "om":
      case "damage":
      case "morale":
        result.push(`system.${target}.total`);
        break;
    }

    return result;
  }

  getSourceDetails(path, sources) {
    super.getSourceDetails(path, sources);

    const attrRE = /^system\.(?<attr>\w+)\.total$/.exec(path);
    if (attrRE) {
      const { attr } = attrRE.groups;

      if (["dv", "om", "consumption", "morale"].includes(attr)) {
        sources.push(
          new pf1.components.SourceInfo(this[attr].base, undefined, {
            name: pf1.config.bonusTypes.base,
            builtIn: true,
          })
        );
      }
      if (attr === "morale") {
        sources.push(
          new pf1.components.SourceInfo(this.morale.commander, undefined, {
            name: game.i18n.localize("PF1KS.Army.Commander"),
            builtIn: true,
          })
        );
      }
      if (attr === "speed") {
        sources.push(
          new pf1.components.SourceInfo(this.speed.base, undefined, {
            name: pf1.config.bonusTypes.base,
            builtIn: true,
          })
        );
      }
    }

    if (path === "system.tactics.max.total") {
      sources.push(
        new pf1.components.SourceInfo(this.tactics.max.base, undefined, {
          name: pf1.config.bonusTypes.base,
          builtIn: true,
        })
      );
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
