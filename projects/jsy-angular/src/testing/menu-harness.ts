import { type TestElement, TestKey } from "@angular/cdk/testing";
import { JsyHarness, nameOf, pick, press, words } from "./harness";

/** The button of a menu together with its commands. */
export class JsyMenuHarness extends JsyHarness {
  static readonly hostSelector = "jsy-menu-button";

  private readonly trigger = this.locatorFor('button[aria-haspopup="menu"][popovertarget]');
  private readonly rows = this.locatorForAll('[role="menu"] .jsy-menu__item');

  async label() {
    return nameOf(await this.trigger());
  }

  async isOpen() {
    return (await (await this.trigger()).getAttribute("aria-expanded")) === "true";
  }

  async open() {
    if (!(await this.isOpen())) await press(await this.trigger());
  }

  /** Leave the menu with Escape. A menu inside it goes back one step. */
  async escape() {
    const [row] = await this.rows();
    if (row && (await this.isOpen())) await row.sendKeys(TestKey.ESCAPE);
  }

  /** The commands that the menu shows now. */
  async commands() {
    await this.open();
    return Promise.all((await this.rows()).map(nameOf));
  }

  /** Choose a command. Name each step to reach one inside another: choose("More", "Print"). */
  async choose(...path: readonly (string | RegExp)[]) {
    await this.open();
    for (const label of path) await press(await this.row(label));
  }

  async isChecked(label: string | RegExp) {
    return (await this.find(label, "aria-checked")) === "true";
  }

  /** Why a command is not available now. Null when it is. */
  async reason(label: string | RegExp) {
    if ((await this.find(label, "aria-disabled")) !== "true") return null;
    const about = await (await this.row(label)).getAttribute("aria-describedby");
    return about ? words(await this.locatorFor(`[id="${about}"]`)()) : null;
  }

  private async find(label: string | RegExp, attribute: string) {
    await this.open();
    return (await this.row(label)).getAttribute(attribute);
  }

  private async row(label: string | RegExp): Promise<TestElement> {
    return pick("command", await this.rows(), label, nameOf);
  }
}
