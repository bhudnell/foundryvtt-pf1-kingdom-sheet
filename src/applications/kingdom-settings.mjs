import { moduleId } from "../config/config.mjs";

export class KingdomSettings extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.DocumentSheetV2
) {
  static DEFAULT_OPTIONS = {
    id: "kingdom-settings-{id}",
    classes: ["pf1", "pf1ks", "settings"],
    window: {
      icon: "fa-solid fa-gears",
      minimizable: false,
      resizable: true,
    },
    form: {
      submitOnChange: true,
      closeOnSubmit: false,
    },
    position: {
      width: 320,
      height: "auto",
    },
    actions: {
      journal: this._onOpenJournal,
    },
    sheetConfig: false,
    ownershipConfig: false,
  };

  get title() {
    return [this.document.name, game.i18n.localize("PF1.Settings")].join(" - ");
  }

  // Override to remove copyUuid and import options
  _getFrameButtons(options) {
    const buttons = super._getFrameButtons(options);

    return buttons.filter((b) => !["copyUuid", "importDocument"].includes(b.action));
  }

  static PARTS = {
    main: {
      template: `modules/${moduleId}/templates/apps/kingdom-settings.hbs`,
    },
  };

  get actor() {
    return this.document;
  }

  async _prepareContext(options) {
    const system = this.actor.system;

    const context = {
      options: Object.entries(system.settings)
        .filter(([_, value]) => typeof value === "boolean")
        .map(([key, value]) => ({
          name: key,
          value,
          label: pf1ks.config.settings[key],
        })),

      optionalRules: Object.entries(system.settings.optionalRules)
        .filter(([key, value]) => !["altSettlementSizes", "expandedSettlementModifiers"].includes(key))
        .map(([key, value]) => ({
          name: key,
          value,
          label: pf1ks.config.optionalRules[key],
          compendiumEntry: pf1ks.config.compendiumEntries[key],
        })),

      hexColor: {
        label: pf1ks.config.settings.color,
        value: system.settings.color,
      },
    };

    return context;
  }

  _onPosition(position) {
    super._onPosition(position);

    // For automatic height always
    this.element.style.height = "auto";
  }

  static _onOpenJournal(event, target) {
    event.preventDefault();

    pf1.utils.openJournal(target.dataset.uuid);
  }

  _onRender(context, options) {
    const html = this.element.querySelector(".window-content");

    html.querySelector(".governmentForms").addEventListener("change", (e) => this._onToggleGovernment(e));
    html.querySelector(".secondRuler").addEventListener("change", (e) => this._onToggleSecondRuler(e));
  }

  _onToggleGovernment(event) {
    if (!event.currentTarget.checked) {
      this.actor.update({ "system.government": "aut" });
    }
  }

  _onToggleSecondRuler(event) {
    if (event.currentTarget.checked) {
      this.actor.update({ "system.leadership.consort": { bonusType: "", role: "ruler" } });
    } else {
      this.actor.update({ "system.leadership.consort": { bonusType: "loyalty", role: "consort" } });
    }
  }
}
