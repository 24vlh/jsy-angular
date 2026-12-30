import { TableHarness } from "./data-harness";
import { JsyHarness, press, words } from "./harness";

/** The search that a long table and a live log bring with them. */
export class JsyRowSearchHarness extends JsyHarness {
  static readonly hostSelector = "jsy-row-find";

  async label() {
    return (await (await this.host()).getAttribute("aria-label")) ?? "";
  }

  /** Write the words that somebody looks for, in the place of the ones before. */
  async enter(text: string) {
    const field = await this.locatorFor("input")();
    await field.clear();
    if (text) await field.sendKeys(text);
  }

  /** What the search says, such as "Match 2 of 11". Empty while nobody searches. */
  async status() {
    return (await this.read(":scope > span")) ?? "";
  }

  next() {
    return this.go(1);
  }

  previous() {
    return this.go(0);
  }

  private async go(place: number) {
    const buttons = await this.locatorForAll(":scope > button")();
    if (!buttons.length) throw new Error("Nobody searches, so there is no match to go to.");
    await press(buttons[place]);
  }
}

/**
 * A table with thousands of rows. Only the rows around the visible ones are in the page, so `rows`
 * and `row` know those. Search for a row to bring it there.
 */
export class JsyLongTableHarness extends TableHarness {
  static readonly hostSelector = "jsy-long-table";

  /** How many rows the table has, also those that are not in the page. */
  async total() {
    const table = await this.locatorFor("table")();
    const lines = (await this.locatorForAll("thead tr")()).length;
    return Number(await table.getAttribute("aria-rowcount")) - lines;
  }

  /** What the table says about its rows, such as "Rows 21 to 40 of 50,000". */
  async summary() {
    return (await this.read(":scope > .jsy-cluster > strong")) ?? "";
  }

  /** The cells of the row to which the search has gone. */
  async found() {
    const cells = await this.readAll('tr[aria-current="true"] > *');
    return cells.length ? cells : null;
  }

  search(): Promise<JsyRowSearchHarness> {
    return this.locatorFor(JsyRowSearchHarness)();
  }
}

/** A log that goes on. Only the lines around the visible ones are in the page. */
export class JsyLiveLogHarness extends JsyHarness {
  static readonly hostSelector = "jsy-live-log";

  private readonly toggle = this.locatorFor(":scope > .jsy-cluster > button");

  async label() {
    return (await (await this.locatorFor('[role="log"]')()).getAttribute("aria-label")) ?? "";
  }

  /** The words of the lines that are in the page: time, source and message. */
  async lines(): Promise<readonly string[]> {
    return this.readAll(".jsy-log__entry");
  }

  /** What the log says about itself, such as "Paused, 2 new lines". */
  async status() {
    return (await this.read(":scope > .jsy-cluster > .jsy-status")) ?? "";
  }

  /** Whether the log follows its newest line. */
  async isFollowing() {
    return (await this.locatorForOptional(".jsy-status--positive")()) !== null;
  }

  async pause() {
    if (await this.isFollowing()) await press(await this.toggle());
  }

  async follow() {
    if (!(await this.isFollowing())) await press(await this.toggle());
  }

  /** The line to which the search has gone. */
  async found() {
    const line = await this.locatorForOptional('.jsy-log__entry[aria-current="true"]')();
    return line && words(line);
  }

  search(): Promise<JsyRowSearchHarness> {
    return this.locatorFor(JsyRowSearchHarness)();
  }
}
