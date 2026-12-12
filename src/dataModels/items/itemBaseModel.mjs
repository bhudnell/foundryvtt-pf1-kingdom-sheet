export class ItemBaseModel extends foundry.abstract.TypeDataModel {
  // TODO whats actually needed here?
  static metadata = Object.freeze({
    type: null,
    label: null,
    /**
     * Physical
     */
    isPhysical: false,
    classAssociation: false,
    supplementLevel: false,
    /**
     * Naturally passive?
     */
    passive: false,
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      // uses: new fields.SchemaField({
      //   per: new fields.StringField({ required: true, initial: "" }),
      //   value: new fields.NumberField({ required: true, initial: 0 }),
      //   maxFormula: new fields.StringField({ required: true, initial: "" }),
      //   autoDeductChargesCost: new fields.StringField({ required: true, initial: "" }),
      //   rechargeFormula: new fields.StringField({ required: true, initial: "" }),
      // }),
      // actions: new fields.ArrayField(new fields.JSONField({ required: true, initial: {} })),
      description: new fields.SchemaField({
        value: new fields.StringField({ required: true, initial: "" }),
        instructions: new fields.StringField({ required: true, initial: "" }),
      }),
      changes: new fields.ArrayField(
        new fields.SchemaField({
          _id: new fields.StringField({ required: true, initial: "" }),
          formula: new fields.StringField({ initial: "" }),
          target: new fields.StringField({ initial: "" }),
          type: new fields.StringField({ initial: "" }),
          operator: new fields.StringField({ required: false, initial: undefined }),
          priority: new fields.NumberField({ required: false, initial: undefined }),
          continuous: new fields.BooleanField({ required: false, initial: undefined }),
        })
      ),
      contextNotes: new fields.ArrayField(
        new fields.SchemaField({
          target: new fields.StringField({ initial: "" }),
          text: new fields.StringField({ initial: "" }),
        })
      ),
      // sources: new fields.ArrayField(
      //   new fields.SchemaField({
      //     title: new fields.StringField({ initial: "" }),
      //     pages: new fields.StringField({ initial: "" }),
      //     id: new fields.StringField({ initial: "" }),
      //     errata: new fields.StringField({ initial: "" }),
      //     date: new fields.StringField({ initial: "" }),
      //     publisher: new fields.StringField({ initial: "" }),
      //   })
      // ),
    };

    return schema;
  }

  prepareDerivedData() {}
}
