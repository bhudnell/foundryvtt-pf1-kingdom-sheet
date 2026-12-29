import { buildingId } from "../config.mjs";

const commonFilters = pf1.applications.compendiumBrowser.filters.common;

class BuildingTypeFilter extends pf1.applications.compendiumBrowser.filters.CheckboxFilter {
  static id = "buildingType";
  static label = "PF1.Type";
  static type = buildingId;
  static indexField = "system.type";

  prepareChoices() {
    this.choices = this.constructor.getChoicesFromConfig(pf1ks.config.buildingTypes, { labelKey: "name" });
  }
}

class BuildingCostFilter extends pf1.applications.compendiumBrowser.filters.NumberRangeFilter {
  static id = "buildingCost";
  static label = "PF1KS.Cost";
  static indexField = "system.cost";
  static cacheField = "cost";

  _getIndexValue(entry) {
    if (entry.system.type === "custom") {
      return entry.system.customCost;
    }
    return pf1ks.config.buildingTypes[entry.system.type]?.cost ?? 0;
  }
}

class LotSizeFilter extends pf1.applications.compendiumBrowser.filters.NumberRangeFilter {
  static id = "lotSize";
  static label = "PF1KS.LotSize.Short";
  static indexField = "system.lotSize";
  static cacheField = "lotSize";

  _getIndexValue(entry) {
    if (entry.system.type === "custom") {
      return entry.system.customLotSize;
    }
    return pf1ks.config.buildingTypes[entry.system.type]?.lotSize ?? 0;
  }
}

export class BuildingBrowser extends pf1.applications.compendiumBrowser.CompendiumBrowser {
  static typeName = "PF1KS.Buildings";
  static filterClasses = [BuildingTypeFilter, BuildingCostFilter, LotSizeFilter];
}
