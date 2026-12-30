import { JsyHarness, pick, press, words } from "./harness";

/** Tabs and the panel that is open. */
export class JsyTabsHarness extends JsyHarness {
  static readonly hostSelector = "jsy-tabs";

  private readonly tabs = this.locatorForAll('[role="tab"]');

  async label() {
    return (await (await this.locatorFor('[role="tablist"]')()).getAttribute("aria-label")) ?? "";
  }

  /** The words on the tabs without their numbers. */
  labels() {
    return this.readAll('[role="tab"]', "small");
  }

  /** The number or addition after a label. */
  async count(label: string | RegExp) {
    const tab = await this.tab(label);
    const all = await words(tab);
    return all.slice((await words(tab, "small")).length).trim() || null;
  }

  selected() {
    return this.read('[role="tab"][aria-selected="true"]', "small");
  }

  async select(label: string | RegExp) {
    await press(await this.tab(label));
  }

  async isDisabled(label: string | RegExp) {
    return (await this.tab(label)).getProperty<boolean>("disabled");
  }

  /** The text of the open panel. */
  async text() {
    return (await this.read('[role="tabpanel"]:not([hidden])')) ?? "";
  }

  private async tab(label: string | RegExp) {
    return pick("tab", await this.tabs(), label, (tab) => words(tab, "small"));
  }
}
