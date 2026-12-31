import { moduleId, settlementId } from "../../config/config.mjs";
import { keepUpdateArray } from "../../util/utils.mjs";
import { SettlementSettings } from "../settlement-settings.mjs";

const GRID_COLS = 6;
const GRID_ROWS = 6;

export class SettlementSheet extends pf1.applications.actor.abstract.ActorSheetPF {
  static PRELOAD_TEMPLATES = [`modules/${moduleId}/templates/actors/limited-sheet.hbs`];

  static SHEET_CONFIG = {
    label: "PF1KS.Sheet.Settlement",
    types: [settlementId],
    makeDefault: true,
  };

  static DEFAULT_OPTIONS = {
    classes: ["pf1ks", "settlement"],
    position: {
      height: 900,
      width: 680,
    },
    dragDrop: [{ dragSelector: ".building[data-item-id]", dropSelector: ".district .grid .cell" }],
    window: {
      controls: [
        {
          icon: "fa-solid fa-gears",
          label: "PF1.Settings",
          action: "settings",
          ownership: "OBSERVER",
        },
      ],
    },
    actions: {
      toggleItemData: this._toggleItemData,

      createDistrict: this._createDistrict,
      deleteDistrict: this._deleteDistrict,

      deleteMagicItem: this._deleteMagicItem,

      settings: this._onOpenSettings,

      // system overrides
      createItem: this._onCreateItem,
    },
  };

  static PARTS = {
    main: {
      root: true,
      template: `modules/${moduleId}/templates/actors/settlement-sheet.hbs`,
    },
    summary: {
      template: `modules/${moduleId}/templates/actors/settlement/summary.hbs`,
    },
    districts: {
      template: `modules/${moduleId}/templates/actors/settlement/districts.hbs`,
      templates: [
        `modules/${moduleId}/templates/actors/settlement/unassigned-buildings.hbs`,
        `modules/${moduleId}/templates/actors/settlement/building-tooltip.hbs`,
      ],
    },
    features: {
      template: `modules/${moduleId}/templates/actors/settlement/features.hbs`,
    },
    magicItems: {
      template: `modules/${moduleId}/templates/actors/settlement/magic-items.hbs`,
    },
    events: {
      template: `modules/${moduleId}/templates/actors/settlement/events.hbs`,
    },
    notes: {
      template: `modules/${moduleId}/templates/actors/components/notes.hbs`,
    },
  };

  static TABS = {
    primary: {
      initial: "summary",
      tabs: [
        { id: "summary", label: "PF1.Summary" },
        { id: "districts", label: "PF1KS.Districts" },
        { id: "features", label: "PF1KS.Features" },
        { id: "magicItems", label: "PF1KS.MagicItems" },
        { id: "events", label: "PF1KS.Events" },
        { id: "notes", label: "PF1.Notes" },
      ],
    },
    districts: {
      tabs: [],
    },
  };

  _initializeApplicationOptions(options) {
    options = super._initializeApplicationOptions(options);

    options.window.controls = options.window.controls.filter((o) => !["migrate"].includes(o.action));

    return options;
  }

  _configureRenderParts(options) {
    if (this.limited) {
      return {
        limited: {
          template: `modules/${moduleId}/templates/actors/limited-sheet.hbs`,
          scrollable: [".biography"],
        },
      };
    }

    return super._configureRenderParts(options);
  }

  _getTabsConfig(group) {
    const config = super._getTabsConfig(group);

    switch (group) {
      case "districts": {
        const districts = this.actor.system.districts;

        for (const district of districts) {
          config.tabs.push({
            id: district.id,
            label: district.name,
          });
        }

        // unassigned buildings tab
        const hasUnassignedBuildings = this.actor.itemTypes[pf1ks.config.buildingId].some(
          (building) => !building.system.isAssigned
        );
        if (hasUnassignedBuildings) {
          config.tabs.push({
            id: "unassigned",
            label: "PF1KS.UnassignedBuildings",
          });
        }

        // create districts button
        config.tabs.push({
          id: "create",
          label: "PF1KS.CreateDistrict",
        });
        config.initial = districts.length ? districts[0].id : undefined;
        break;
      }
    }

    return config;
  }

  async _prepareContext(options) {
    const actor = this.actor;
    const system = actor.system;

    const editable = this.isEditable;
    const safeEditable = editable && !this.isFragile;
    const isOwner = actor.isOwner;

    const context = {
      moduleId: pf1ks.config.moduleId,
      editable: safeEditable,
      isOwner,
      locked: !safeEditable,
      edit: safeEditable && this.isEdit,
      play: safeEditable && this.isPlay,

      actor,
      system,
      fields: system.schema.fields,

      limited: this.limited,
      cssClass: isOwner ? "editable" : "locked",
      tabs: {},
    };

    for (const groupId of Object.keys(this.constructor.TABS)) {
      context.tabs[groupId] = this._prepareTabs(groupId);
    }

    return context;
  }

  async _preparePartContext(partId, context, options) {
    switch (partId) {
      case "summary":
        this._prepareSummary(context);
        break;
      case "districts":
        this._prepareDistricts(context);
        break;
      case "features":
        this._prepareFeatures(context);
        break;
      case "magicItems":
        this._prepareMagicItems(context);
        break;
      case "events":
        this._prepareEvents(context);
        break;
      case "notes":
        await this._prepareNotes(context);
        break;
    }

    return context;
  }

  _prepareSummary(context) {
    // selectors
    context.alignmentOptions = pf1.config.alignments;
    context.governmentOptions = pf1ks.config.settlementGovernments;

    // labels
    context.sizeLabel = pf1ks.config.settlementSizes[context.system.attributes.size];

    // modifiers
    context.modifiers = [];
    for (const [mod, label] of Object.entries(pf1ks.config.settlementModifiers)) {
      context.modifiers.push({ id: mod, label, value: context.system.modifiers[mod] });
    }
  }

  _prepareDistricts(context) {
    // selectors
    context.districtBorderOptions = pf1ks.config.districtBorders;

    // districts
    context.districts = context.system.districts.map((district) => {
      const grid = Array.from({ length: GRID_ROWS * GRID_COLS }, (_, i) => ({
        x: i % GRID_COLS,
        y: Math.floor(i / GRID_ROWS),
      }));

      const [buildings, lotlessBuildings] = context.actor.itemTypes[pf1ks.config.buildingId].reduce(
        (arr, building) => {
          if (building.system.districtId !== district.id) {
            return arr;
          }
          if (building.system.inGrid) {
            arr[0].push(building);
          } else {
            arr[1].push(building);
          }
          return arr;
        },
        [[], []]
      );

      return {
        id: district.id,
        name: district.name,
        tab: context.tabs.districts[district.id],
        borders: district.borders,
        grid,
        section: { ...pf1.config.sheetSections.settlementBuilding.building },
        buildings: buildings.map((building) => ({
          id: building.id,
          img: building.img,
          width: building.system.width,
          height: building.system.height,
          x: building.system.x,
          y: building.system.y,
        })),
        lotlessBuildings: lotlessBuildings.map((building) => ({
          id: building.id,
          img: building.img,
          name: building.name,
          error: building.system.error,
        })),
      };
    });

    // unassigned buildings
    context.unassignedBuildings = {
      tab: context.tabs.districts.unassigned,
      items: context.actor.itemTypes[pf1ks.config.buildingId]
        .filter((building) => !building.system.isAssigned)
        .map((building) => ({
          id: building.id,
          img: building.img,
          name: building.name,
        })),
    };
  }

  _prepareFeatures(context) {
    context.features = Object.values(pf1.config.sheetSections.settlementFeature)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of context.actor.itemTypes[pf1ks.config.featureId]) {
      const section = context.features.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("features", context.features);
  }

  _prepareMagicItems(context) {
    context.magicItems = Object.entries(pf1ks.config.magicItemTypes).map(([key, label]) => {
      const { items, max } = context.system.magicItems[key];

      return {
        key,
        label,
        count: items.length,
        error: items.length > max ? game.i18n.format("PF1KS.TooManyMagicItems", { max }) : undefined,
        items,
      };
    });
  }

  _prepareEvents(context) {
    context.events = Object.values(pf1.config.sheetSections.settlementEvent)
      .map(this._cloneSection)
      .sort((a, b) => a.sort - b.sort);

    for (const i of context.actor.itemTypes[pf1ks.config.settlementEventId]) {
      const section = context.events.find((section) => this._applySectionFilter(i, section));
      if (section) {
        section.items.push(i);
      }
    }

    this._applyItemSectionFilters("events", context.events);
  }

  async _prepareNotes(context) {
    const enrichOptions = {
      secrets: context.isOwner,
      rollData: context.actor.getRollData(),
      relativeTo: context.actor,
      evaluate: false,
    };

    const notes = context.system.notes.value;
    if (notes) {
      context.notesHTML = await CONFIG.ux.TextEditor.enrichHTML(notes, enrichOptions);
    } else {
      const noDesc = "<p class='placeholder'>" + game.i18n.localize("PF1.NoNotes") + "</p>";
      context.notesHTML = noDesc;
    }
  }

  /**
   * Sheet Actions
   */
  static _toggleItemData(event, target) {
    event.preventDefault();

    const itemId = target.closest(".item[data-item-id]").dataset.itemId;
    const item = this.actor.items.get(itemId);
    const property = target.dataset.name;

    const updateData = { system: {} };
    foundry.utils.setProperty(updateData.system, property, !foundry.utils.getProperty(item.system, property));

    item.update(updateData);
  }

  static async _createDistrict(event, target) {
    event.preventDefault();

    const districts = foundry.utils.duplicate(this.actor.system.districts ?? []);
    const newDistrict = {
      name: game.i18n.format("PF1KS.NewDistrictLabel", { number: districts.length + 1 }),
      id: foundry.utils.randomID(),
    };
    districts.push(newDistrict);

    await this.actor.update({ "system.districts": districts });

    this.changeTab(newDistrict.id, "districts");
  }

  static async _deleteDistrict(event, target) {
    event.preventDefault();
    this.form.disabled = true;

    const districtId = target.dataset.id;
    const districts = foundry.utils.duplicate(this.actor.system.districts ?? []);
    const deletedDistrict = districts.findSplice((district) => district.id === districtId);

    const response = await this._onDelete({
      button: target,
      title: game.i18n.format("PF1KS.DeleteDistrictTitle", { name: deletedDistrict.name }),
      content: `<p>${game.i18n.localize("PF1KS.DeleteDistrictConfirmation")}</p>`,
      onDelete: () => this.actor.update({ "system.districts": districts }),
    });

    if (response) {
      const itemIdsToDelete = this.actor.itemTypes[pf1ks.config.buildingId]
        .filter((item) => item.system.districtId === districtId)
        .map((item) => item._id);

      this.actor.deleteEmbeddedDocuments("Item", itemIdsToDelete);
    }
  }

  static _deleteMagicItem(event, target) {
    event.preventDefault();

    const itemType = target.closest(".magic-item-container").dataset.type;
    const itemId = target.closest(".magic-item").dataset.itemId;

    const magicItems = this.actor.system.magicItems[itemType].items;
    const deletedItem = magicItems.splice(itemId, 1)[0];

    this._onDelete({
      button: target,
      title: game.i18n.format("PF1.Delete.Item.Title", { name: deletedItem }),
      content: `<p>${game.i18n.localize("PF1.Delete.Item.Confirm")}</p>`,
      onDelete: () => this.actor.update({ [`system.magicItems.${itemType}.items`]: magicItems }),
    });
  }

  async _onDelete({ button, title, content, onDelete }) {
    if (button.disabled) {
      return;
    }
    button.disabled = true;

    const confirm = await foundry.applications.api.DialogV2.confirm({
      window: { title, icon: "fa-solid fa-trash" },
      classes: ["pf1", "delete-item", "pf1ks"],
      content,
      rejectClose: false,
      modal: true, // Require dialog to be resolved
    });

    if (confirm) {
      onDelete();
    }

    button.disabled = false;
    return confirm;
  }

  static _onOpenSettings(event, target) {
    const app =
      Object.values(this.actor.apps).find((app) => app instanceof SettlementSettings) ??
      new SettlementSettings({ document: this.actor });

    app.render(true);
  }

  /**
   * Other sheet events that arent clicks
   */
  async _onRender(context, options) {
    await super._onRender(context, options);

    if (options.renderContext === "createitems" && options.renderData.length === 1) {
      const item = options.renderData[0];
      this._focusTabByItem(item);
    }

    const html = this.window.content;

    html.querySelectorAll(".building").forEach((building) => {
      building.addEventListener("dblclick", (e) => this._onBuildingEdit(e));
      building.addEventListener("contextmenu", (e) => this._onBuildingContextMenu(e));
      building.addEventListener("pointerenter", (e) => this._onShowBuildingTooltip(e));
      building.addEventListener("pointerleave", () => game.tooltip.deactivate());
    });
  }

  async _onBuildingContextMenu(event) {
    const el = event.currentTarget;

    const buildingId = el.dataset.itemId;
    if (!buildingId) {
      return;
    }

    const html = document.createElement("div");
    html.innerHTML = await foundry.applications.handlebars.renderTemplate(
      `modules/${pf1ks.config.moduleId}/templates/actors/settlement/building-tooltip.hbs`,
      {
        buildingId,
      }
    );

    html.querySelector(".delete").addEventListener("click", (ev) => this._onBuildingDelete(ev, true));
    html.querySelector(".edit").addEventListener("click", (ev) => this._onBuildingEdit(ev, true));

    if (!document.querySelector(`.locked-tooltip.pf1ks.building-${buildingId}`)) {
      await game.tooltip.activate(el, {
        html,
        locked: true,
        direction: foundry.helpers.interaction.TooltipManager.implementation.TOOLTIP_DIRECTIONS.CENTER,
        cssClass: "pf1 change-menu pf1ks building-" + buildingId,
      });
    }
  }

  async _onShowBuildingTooltip(event) {
    const el = event.currentTarget;
    const buildingId = el.dataset.itemId;

    if (!buildingId) {
      return;
    }
    const building = this.actor.items.get(buildingId);
    const html = document.createElement("span");
    html.textContent = `${building.name} (${pf1ks.config.buildingTypes[building.system.type].name})`;

    game.tooltip.activate(el, {
      html,
      cssClass: "pf1",
    });
  }

  async _onBuildingDelete(event, tooltip = false) {
    event.preventDefault();
    const el = event.currentTarget;
    const buildingId = el.dataset.itemId;
    const building = this.actor.items.get(buildingId);

    if (building) {
      if (tooltip) {
        game.tooltip.dismissLockedTooltip(el.closest(".locked-tooltip"));
      }

      await this._onDelete({
        button: el,
        title: game.i18n.format("PF1.Delete.Item.Title", { name: building.name }),
        content: `<p>${game.i18n.localize("PF1.Delete.Item.Confirm")}</p>`,
        onDelete: async () => await building.delete(),
      });
    }
  }

  _onBuildingEdit(event, tooltip = false) {
    event.preventDefault();
    const el = event.currentTarget;
    const buildingId = el.dataset.itemId;
    const building = this.actor.items.get(buildingId);

    if (building) {
      if (tooltip) {
        game.tooltip.dismissLockedTooltip(el.closest(".locked-tooltip"));
      }
      building.sheet.render(true, { focus: true });
    }
  }

  // system overrides
  // this function is almost identical to the system function on actor-sheet.mjs, except it allows
  // the districtId of buildings to be pre-populated and the turn of events to match the kingdom turn
  static async _onCreateItem(event, target) {
    event.preventDefault();

    const [categoryId, sectionId] = target.dataset.create?.split(".") ?? [];
    const createData = foundry.utils.deepClone(pf1.config.sheetSections[categoryId]?.[sectionId]?.create);
    if (!createData) {
      throw new Error(`No creation data found for "${categoryId}.${sectionId}"`);
    }

    const type = createData.type || target.dataset.type;
    const subType = createData.system?.subType;

    // This is the part I had to add
    const districtId = target.dataset.districtId;
    if (districtId) {
      createData.system ??= {};
      createData.system.districtId = districtId;
    }
    if (type === pf1ks.config.settlementEventId) {
      createData.system ??= {};
      createData.system.turn = this.actor.system.kingdom?.actor.system.turn ?? null;
    }
    // End of added stuff

    createData.name = Item.implementation.defaultName({ type, subType, parent: this.actor });
    const newItem = new Item.implementation(createData);

    this._sortNewItem(newItem);

    // Get old items of same general category
    const oldItems = this.actor.itemTypes[type]
      .filter((oldItem) => pf1.utils.isItemSameSubGroup(newItem, oldItem))
      .sort((a, b) => b.sort - a.sort);

    if (oldItems.length) {
      // Ensure no duplicate names occur
      const baseName = newItem.name;
      let newName = baseName;
      let i = 2;
      const names = new Set(oldItems.map((i) => i.name));
      while (names.has(newName)) {
        newName = `${baseName} (${i++})`;
      }

      if (newName !== newItem.name) {
        newItem.updateSource({ name: newName });
      }
    }

    return Item.implementation.create(newItem.toObject(), { parent: this.actor, renderSheet: true });
  }

  // TODO remove once district data model type changes
  _prepareSubmitData(event, form, formData, updateData) {
    const changed = foundry.utils.expandObject(formData.object);

    if (changed.system) {
      const keepPaths = ["system.districts"];

      const itemData = this.actor.toObject();
      for (const path of keepPaths) {
        keepUpdateArray(itemData, changed, path);
      }
    }

    return super._prepareSubmitData(event, form, { ...formData, object: changed }, updateData);
  }

  async _onDragOver(e) {
    await super._onDragOver(e);

    // not dragging over a district grid, so no highlighting needed
    const districtGridContainer = e.target.closest(".grid-container");
    if (!districtGridContainer) {
      const district = e.target.closest(".district");
      if (district) {
        const grid = district.querySelector(".grid");
        grid.querySelectorAll(".cell").forEach((cell) => {
          cell.style.backgroundColor = "unset";
          cell.style.zIndex = "unset";
        });
      }
      return;
    }

    // drag/drop data hasnt be initialized yet or
    // the existing dragDropData is for a different building, initialize it
    if (!this._dragDropData || pf1ks._temp.dragDrop?.id !== this._dragDropData?.id) {
      const building = await Item.implementation.fromDropData(pf1ks._temp.dragDrop);
      this._dragDropData = this._createDragDropData(e, building);
    }

    // not dragging a building, so no highlighting needed
    if (!this._dragDropData.isBuilding) {
      return;
    }

    // clear highlights
    const grid = districtGridContainer.querySelector(".grid");
    grid.querySelectorAll(".cell").forEach((cell) => {
      cell.style.backgroundColor = "unset";
      cell.style.zIndex = "unset";
    });

    // find hovered cell coords
    const rect = grid.getBoundingClientRect();
    const cellWidth = rect.width / GRID_COLS;
    const cellHeight = rect.width / GRID_ROWS;
    const x = Math.floor((event.clientX - rect.left) / cellWidth);
    const y = Math.floor((event.clientY - rect.top) / cellHeight);

    // validate
    const valid = this._checkPlacement(x, y, this._dragDropData);

    if (!valid) {
      // debugger;
    }

    // color by validity
    const color = valid ? "rgba(0,255,0,0.3)" : "rgba(255,0,0,0.3)";

    // highlight footprint
    const { width, height } = this._dragDropData;
    for (let dx = 0; dx < (width || 1); dx++) {
      for (let dy = 0; dy < (height || 1); dy++) {
        const cell = grid.querySelector(`.cell[data-x="${x + dx}"][data-y="${y + dy}"]`);
        if (cell) {
          cell.style.backgroundColor = color;
          cell.style.zIndex = 20;
        }
      }
    }
  }

  // this function is almost identical to the system function on actor-sheet.mjs, except it
  // allows handling of buildings when dropped, the turn of events to match the kingdom turn
  // when dropped, and removes some of the unnecessary stuff
  async _onDropItem(event, sourceItem) {
    // Prevents double building creation when dropping new items onto the grid
    event.stopPropagation();

    if (!this.actor.isOwner) {
      return void ui.notifications.warn("PF1.Error.NoActorPermission", { localize: true });
    }

    const sameSource = this.actor === sourceItem.actor;

    const itemData = sourceItem.inCompendium
      ? game.items.fromCompendium(sourceItem, {
          clearFolder: true,
          clearSort: !sameSource,
        })
      : sourceItem.clone({}, { addSource: true }).toObject();

    // this is the new stuff
    // building handling
    if (itemData.type === pf1ks.config.buildingId) {
      return this._handleBuildings(event, itemData, sourceItem, sameSource);
    }

    // event handling
    if (itemData.type === pf1ks.config.settlementEventId) {
      itemData.system.turn = this.actor.system.kingdom?.actor.system.turn ?? null;
    }
    // end of new stuff

    // Handle drops within same collection -> this has to be after building handling otherwise drag/drop within the actor fails
    if (sameSource) {
      const result = this._onSortItem(event, sourceItem);
      return result?.length ? sourceItem : null;
    }

    // Create the owned item
    return this._onDropItemCreate(event, itemData, sourceItem);
  }

  // end of system overrides

  _createDragDropData(event, building) {
    const district = event.target.closest(".district");
    const districtId = district.dataset.id;

    return {
      isBuilding: building.type === pf1ks.config.buildingId,
      id: building.id,
      width: building.system.width,
      height: building.system.height,
      lotSize: building.system.lotSize,
      districtId,
      occupiedCells: this._computeOccupiedCells(districtId, building.id),
    };
  }

  _computeOccupiedCells(districtId, excludeId) {
    const occupied = new Set();
    this.actor.itemTypes[pf1ks.config.buildingId]
      .filter((b) => b.system.districtId === districtId && b.id !== excludeId && b.system.inGrid)
      .forEach((b) => {
        for (let x = b.system.x; x < b.system.x + b.system.width; x++) {
          for (let y = b.system.y; y < b.system.y + b.system.height; y++) {
            occupied.add(`${x},${y}`);
          }
        }
      });
    return occupied;
  }

  // data for building grid drag/drop
  _dragDropData = null;

  _handleBuildings(event, itemData, sourceItem, sameSource) {
    const district = event.target.closest(".district");
    const districtId = district?.dataset.id;
    if (districtId) {
      itemData.system.districtId = districtId;
    }

    let x = null;
    let y = null;
    let valid = true;

    const grid = event.target.closest(".grid-container");
    if (district && grid) {
      // determine what cell the drop is in
      const rect = grid.getBoundingClientRect();
      const cellWidth = rect.width / GRID_COLS;
      const cellHeight = rect.width / GRID_ROWS;
      x = Math.floor((event.clientX - rect.left) / cellWidth);
      y = Math.floor((event.clientY - rect.top) / cellHeight);

      // validate
      valid = this._checkPlacement(x, y, this._dragDropData);

      // clear out dragData
      this._dragDropData = null;
      pf1ks._temp.dragDrop = null;

      // clear highlights
      grid.querySelectorAll(".cell").forEach((cell) => {
        cell.style.backgroundColor = "unset";
        cell.style.zIndex = "unset";
      });
    }

    if (!sameSource) {
      if (valid) {
        itemData.system.x = x;
        itemData.system.y = y;
      }
      return this._onDropItemCreate(event, itemData, sourceItem);
    }

    if (valid) {
      return sourceItem.update({
        "system.x": x,
        "system.y": y,
      });
    }
  }

  _checkPlacement(x, y, dragData) {
    const { width, height, lotSize, occupiedCells } = dragData;

    // must have width/height/lotSize
    if (!height || !width || !lotSize) {
      return false;
    }

    // bounding box
    const srcRight = x + width - 1;
    const srcBottom = y + height - 1;

    // must fit inside grid
    if (srcRight >= GRID_COLS || srcBottom >= GRID_ROWS) {
      return false;
    }

    // must not overlap any existing buildings
    for (let i = x; i < x + width; i++) {
      for (let j = y; j < y + height; j++) {
        if (occupiedCells.has(`${i},${j}`)) {
          return false;
        }
      }
    }

    return true;
  }

  _focusTabByItem(item) {
    let tabId;
    let districtTabId;
    switch (item.type) {
      case pf1ks.config.buildingId:
        tabId = "districts";
        if (!item.system.districtId) {
          this.changeTab("unassigned", "districts");
        }
        break;
      case pf1ks.config.featureId:
        tabId = "features";
        break;
      case pf1ks.config.settlementEventId:
        tabId = "events";
        break;
    }

    if (tabId) {
      this.changeTab(tabId, "primary");
    }
  }

  async _getTooltipContext(fullId, context) {
    const actor = this.actor;
    const system = actor.system;

    // Lazy roll data
    const lazy = {
      get rollData() {
        this._cache ??= actor.getRollData();
        return this._cache;
      },
    };

    const getNotes = async (context, all = true) => {
      const notes = await actor.getContextNotesParsed(context, { all, rollData: lazy.rollData, roll: false });
      return notes.map((n) => n.text);
    };

    let header, subHeader, hint;
    const details = [];
    const paths = [];
    const sources = [];
    let notes;

    const re = /^(?<id>[\w-]+)(?:\.(?<detail>.*))?$/.exec(fullId);
    const { id, detail } = re?.groups ?? {};

    switch (id) {
      case "danger":
      case "defense":
      case "baseValue":
      case "purchaseLimit":
      case "spellcasting":
      case "maxBaseValue":
        paths.push({
          path: `@attributes.${id}.total`,
          value: system.attributes[id].total,
        });
        sources.push({
          sources: actor.getSourceDetails(`system.attributes.${id}.total`),
          untyped: true,
        });
        break;
      case "alignment":
      case "government":
        Object.entries(pf1ks.config.settlementModifiers).forEach(([mod, label]) => {
          if (system.modifiers[mod][id]) {
            paths.push({
              path: label,
              value: system.modifiers[mod][id].signedString(),
            });
          }
        });
        if (system.attributes.spellcasting[id]) {
          paths.push({
            path: pf1ks.config.settlementAttributes.spellcasting,
            value: system.attributes.spellcasting[id].signedString(),
          });
        }
        break;
      case "corruption":
      case "crime":
      case "productivity":
      case "law":
      case "lore":
      case "society":
        paths.push(
          {
            path: `@modifiers.${id}.settlementTotal`,
            value: system.modifiers[id].settlementTotal,
          },
          {
            path: `@modifiers.${id}.total`,
            value: system.modifiers[id].total,
          }
        );
        sources.push({
          sources: actor.getSourceDetails(`system.modifiers.${id}.total`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_${id}`);
        break;
      case "magic-items":
        paths.push({
          path: `@magicItems.${detail}.max`,
          value: system.magicItems[detail].max,
        });
        sources.push({
          sources: actor.getSourceDetails(`system.magicItems.${detail}.max`),
          untyped: true,
        });
        notes = await getNotes(`${pf1ks.config.changePrefix}_magic_item_${detail}`);
        break;

      default:
        throw new Error(`Invalid extended tooltip identifier "${fullId}"`);
    }

    Object.assign(context, {
      header,
      hint,
      subHeader,
      details,
      paths,
      sources,
      notes: notes ?? [],
    });
  }
}
