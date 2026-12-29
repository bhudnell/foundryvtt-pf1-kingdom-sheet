import { boonId } from "../config.mjs";

const commonFilters = pf1.applications.compendiumBrowser.filters.common;

class BoonFilter extends pf1.applications.compendiumBrowser.filters.BaseFilter {
  static id = "boon";
  static label = "PF1.Type";
  static type = boonId;
}

export class BoonBrowser extends pf1.applications.compendiumBrowser.CompendiumBrowser {
  static typeName = "PF1KS.Army.Boons";
  static filterClasses = [BoonFilter];
}
