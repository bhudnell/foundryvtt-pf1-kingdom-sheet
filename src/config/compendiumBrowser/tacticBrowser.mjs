import { tacticId } from "../config.mjs";

const commonFilters = pf1.applications.compendiumBrowser.filters.common;

class TacticFilter extends pf1.applications.compendiumBrowser.filters.BaseFilter {
  static id = "tactic";
  static label = "PF1.Type";
  static type = tacticId;
}

export class TacticBrowser extends pf1.applications.compendiumBrowser.CompendiumBrowser {
  static typeName = "PF1KS.Army.Tactics";
  static filterClasses = [TacticFilter];
}
