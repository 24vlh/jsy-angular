import type { TestElement } from "@angular/cdk/testing";
import { JsyHarness, press, words } from "./harness";

/** One entry of a history. Its label is its sentence with the name in front. */
export class JsyActivityEntryHarness extends JsyHarness {
  static readonly hostSelector = ".jsy-activity__entry";

  async label() {
    return (await this.read(".jsy-activity__what")) ?? "";
  }

  /** The time as it is written, in the zone of the history. */
  async time() {
    return (await this.read(".jsy-activity__time")) ?? "";
  }

  /** Every changed value with its name in front, such as "Port: 80 443". */
  async changes(): Promise<readonly string[]> {
    const names = await this.readAll(".jsy-change dt");
    const values = await this.readAll(".jsy-change dd");
    return names.map((name, place) => `${name}: ${values[place]}`);
  }

  /** Why it did not work, or null. */
  problem() {
    return this.read(".jsy-status--negative");
  }
}

/** Who changed what and when. It has no name of its own, so look for it from its place. */
export class JsyActivityHarness extends JsyHarness {
  static readonly hostSelector = "jsy-activity";

  private readonly earlier: () => Promise<TestElement | null> =
    this.locatorForOptional("jsy-load-more button");

  /** The first day that it shows. */
  async label() {
    return (await this.read(".jsy-activity__day")) ?? "";
  }

  days(): Promise<readonly string[]> {
    return this.readAll(".jsy-activity__day");
  }

  /** All entries that are in the page, the newest first. */
  entries(): Promise<readonly JsyActivityEntryHarness[]> {
    return this.locatorForAll(JsyActivityEntryHarness)();
  }

  /** The first entry with these words. */
  entry(label: string | RegExp): Promise<JsyActivityEntryHarness> {
    return this.locatorFor(JsyActivityEntryHarness.with({ label }))();
  }

  async hasEarlier() {
    return (await this.earlier()) !== null;
  }

  /** Ask for earlier entries. */
  async showEarlier() {
    const button = await this.earlier();
    if (!button) throw new Error("There are no earlier entries.");
    await press(button);
  }

  /** What the end of the list says after a failure. */
  async failure() {
    const element = await this.locatorForOptional("jsy-load-more p")();
    return element && words(element);
  }
}
