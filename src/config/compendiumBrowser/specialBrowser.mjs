import { specialId } from "../config.mjs";

const commonFilters = pf1.applications.compendiumBrowser.filters.common;

class SpecialFilter extends pf1.applications.compendiumBrowser.filters.BaseFilter {
  static id = "special";
  static label = "PF1.Type";
  static type = specialId;
}

export class SpecialBrowser extends pf1.applications.compendiumBrowser.CompendiumBrowser {
  static typeName = "PF1KS.Army.Special";
  static filterClasses = [SpecialFilter];
}
