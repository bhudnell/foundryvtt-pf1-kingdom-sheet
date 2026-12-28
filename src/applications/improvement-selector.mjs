import { moduleId } from "../config/config.mjs";
import { validateImprovement } from "../util/terrain.mjs";

export class ImprovementSelector extends pf1.applications.TraitSelector {
  static PARTS = foundry.utils.mergeObject(
    super.PARTS,
    {
      form: {
        template: `modules/${moduleId}/templates/apps/improvement-selector.hbs`,
      },
    },
    { inplace: false }
  );

  static DEFAULT_OPTIONS = foundry.utils.mergeObject(
    super.DEFAULT_OPTIONS,
    {
      form: {
        handler: ImprovementSelector._updateDocument,
      },
    },
    { inplace: false }
  );

  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);

    if (context.choices) {
      context.choices.forEach((choice) => {
        const improvementContext = {
          ...this.options.hex,
          kingdom: this.options.kingdom,
        };
        // replace the hex's data with the current selection
        if (this.options.subject === "terrainImprovement") {
          improvementContext.improvements = Array.from(this._trait.standard);
        } else {
          improvementContext.specialTerrain = Array.from(this._trait.standard);
        }

        const { valid, failures } = validateImprovement(
          pf1ks.config[this.options.subject][choice.value],
          improvementContext
        );
        choice.invalid = !valid;
        choice.error = failures.join("; ");
      });
    }

    return context;
  }

  _onChangeForm(formConfig, event) {
    super._onChangeForm(formConfig, event);

    if (event.target.type === "checkbox") {
      this.render();
    }
  }

  // this is just a copy of the TraitSelector version but updateData is fixed
  static async _updateDocument(event, form, formData) {
    let { choices, custom } = foundry.utils.expandObject(formData.object);

    choices = Object.values(choices ?? {}).filter((c) => c?.length);

    this._trait.standard = new Set(choices);

    const newData = this._trait.standard.union(this._trait.custom);

    // Check if this would actually change anything
    // Arrays are not diffed, so this can not be left to Foundry
    const oldData = foundry.utils.getProperty(this.document._source, this.path);
    if (new Set(oldData).equals(newData)) {
      return;
    }

    const updateData = {
      [this.options.hexPath]: {
        ...this.options.hex,
        [this.options.target]: [...newData],
      },
    };

    this._toggleDisabled(true);
    await this.document.update(updateData);
    this._toggleDisabled(false);
  }
}
