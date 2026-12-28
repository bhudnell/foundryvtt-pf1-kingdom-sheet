import { HexStore } from "../canvas/hexStore.mjs";
import { moduleId } from "../config/config.mjs";
import { validateImprovement } from "../util/terrain.mjs";

import { ImprovementSelector } from "./improvement-selector.mjs";

const { DocumentSheetV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class HexEditor extends HandlebarsApplicationMixin(DocumentSheetV2) {
  static DEFAULT_OPTIONS = {
    tag: "form",
    form: {
      handler: this._onSubmit,
      submitOnChange: true,
      submitOnClose: true,
      closeOnSubmit: false,
    },
    classes: ["pf1", "pf1ks", "hex-editor"],
    window: {
      contentClasses: ["standard-form"],
      icon: "fa-solid fa-list-check", // TODO change icon
      minimizable: false,
      resizable: true,
    },
    position: {
      width: 400,
    },
    sheetConfig: false,
    editPermission: CONST.USER_ROLES.NONE,
    viewPermission: CONST.USER_ROLES.NONE,
    actions: {
      editImprovements: this._editImprovements,
    },
  };

  static PARTS = {
    form: {
      template: `modules/${moduleId}/templates/apps/hex-editor.hbs`,
      root: true,
    },
  };

  constructor(options) {
    super(options);
    this.hex = options.hex;
  }

  get scene() {
    return this.document;
  }

  get title() {
    return this.hex.name ?? "";
  }

  async _prepareContext() {
    this.hex = HexStore.get(this.hex.q, this.hex.r);
    const hex = this.hex;

    const kingdomOptions = { "": "" };
    game.actors
      .filter(
        (actor) => actor.permission > CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE && actor.type === pf1ks.config.kingdomId
      )
      .forEach((actor) => (kingdomOptions[actor.id] = actor.name));

    return {
      hex: {
        ...hex,
        improvements: hex.improvements?.map((i) => pf1ks.config.terrainImprovement[i].name) ?? [],
        specialTerrain: hex.specialTerrain?.map((st) => pf1ks.config.specialTerrain[st].name) ?? [],
      },
      showKingdom: hex.status === "claimed",
      statusOptions: pf1ks.config.hexStatuses,
      kingdomOptions,
      terrainOptions: pf1ks.config.terrainTypes,
      improvementPath: `flags.${pf1ks.config.moduleId}.hexes.${hex.q},${hex.r}.improvements`,
      specialTerrainPath: `flags.${pf1ks.config.moduleId}.hexes.${hex.q},${hex.r}.specialTerrain`,
    };
  }

  static async wait(options) {
    const old = Object.values(foundry.applications.instances).find(
      (app) => app instanceof this && app.hex === options.hex
    );

    if (old) {
      old.render(true);
      old.bringToFront();
      return old;
    }

    return new Promise((resolve) => {
      options.document = options.scene;
      const app = new this(options);
      app.resolve = resolve;
      app.render(true);
    });
  }

  static _onSubmit(event, form, formData) {
    formData = formData.object;
    const updateData = { ...this.hex, ...foundry.utils.expandObject(formData) };
    if (!updateData.kingdomId) {
      updateData.kingdomId = null;
    }

    const gm = game.users.activeGM;
    if (!gm) {
      return ui.notifications.error("PF1KS.NoGM", { localize: true });
    }

    gm.query(`${pf1ks.config.moduleId}.updateHex`, { sceneId: canvas.scene.id, hex: this.hex, updateData });
  }

  static _editImprovements(event, targetElem) {
    event.preventDefault();

    const { title, for: target, options: optionId } = targetElem.dataset;

    const options = {
      name: `flags.${pf1ks.config.moduleId}.hexes.${this.hex.q},${this.hex.r}.${target}`,
      title: game.i18n.localize(title),
      subject: optionId,
      hasCustom: false,
      choices: Object.entries(pf1ks.config[optionId]).map(([k, v]) => ({ value: k, label: v.name })),

      document: this.scene,
      hexPath: `flags.${pf1ks.config.moduleId}.hexes.${this.hex.q},${this.hex.r}`,
      target: target,
      hex: this.hex,
      kingdom: game.actors.get(this.hex.kingdomId),
      sceneEditor: this,
    };

    let app = Object.values(this.scene.apps).find(
      (app) => app instanceof ImprovementSelector && app.options.name === options.name
    );
    app ??= new ImprovementSelector(options);
    app.render({ force: true, focus: true });
  }
}
