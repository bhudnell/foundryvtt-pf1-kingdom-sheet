export class ItemBaseModel extends pf1.models.item.abstract.BaseItemModel {
  static metadata = Object.freeze({
    ...super.metadata,
    passive: true,
  });

  static defineSchema() {
    const fields = foundry.data.fields;

    const schema = {
      description: new fields.SchemaField(
        {
          value: new fields.HTMLField({ required: false, initial: undefined }),
          superficial: new fields.HTMLField({ required: false, initial: undefined }),
          instructions: new fields.HTMLField({ required: false, initial: undefined }),
        },
        { required: false }
      ),
      changes: new fields.TypedObjectField(new fields.EmbeddedDataField(pf1.models.components.Change), {
        required: false,
      }),
      contextNotes: new fields.TypedObjectField(new fields.EmbeddedDataField(pf1.models.components.ContextNote), {
        required: false,
      }),
      /**
       * Tracker for pending fragile migrations.
       *
       * Data is lost if these are not committed before alteration.
       */
      _pending: new fields.ObjectField({
        required: false,
        initial: undefined,
      }),
    };

    return schema;
  }

  // static pruneData(source) {
  // }

  // TODO needed?
  // prepareBaseData() {
  //   super.prepareBaseData();
  // }

  // TODO needed?
  // prepareDerivedData() {
  //   super.prepareDerivedData();
  // }

  /**
   * TODO needed?
   *
   * Prepare data dependent on other items
   *
   * Called in actor.prepareDerivedData() when all items are guaranteed to be prepared.
   *
   * @abstract
   */
  // _prepareDependentData() {
  //   super._prepareDependentData();
  // }

  // TODO needed?
  // system uses to update resistances
  // _preparePostChanges() {
  //   super._preparePostChanges()
  // }

  /**
   * TODO needed?
   *
   * Prepare virtual changes
   *
   * @abstract
   * @protected
   * @category Changes
   * @param {pf1.models.components.Change[]} changes
   */
  // _prepareChanges(changes) {
  //   super._prepareChanges(changes);
  // }

  /**
   * TOOD needed?
   *
   * Finalize data after actor and other items are ready.
   *
   * Called at end of Item#prepareDerivedData() which is after TypeDataModel#prepareDerivedData()
   *
   * @abstract
   * @internal
   */
  // _finalizeData() {
  //   super._finalizeData();
  // }
}
