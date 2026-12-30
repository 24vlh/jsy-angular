import { parallel, type TestElement, TestKey } from "@angular/cdk/testing";
import type { JsyDataState } from "../data-state-rules";
import { JsyHarness, nameOf, pick, press, words } from "./harness";

/** The page links or buttons under a list, with the choice of how many rows. */
export class JsyPaginationHarness extends JsyHarness {
  static readonly hostSelector = "jsy-pagination";

  async label() {
    const navigation = await this.locatorForOptional("nav")();
    return navigation ? nameOf(navigation) : "";
  }

  async page() {
    return Number((await this.read('[aria-current="page"]')) ?? 1);
  }

  /** The numbers that the control shows. A gap shows none. */
  async pages() {
    return (await this.readAll(".jsy-pagination__page")).map(Number);
  }

  async open(page: number) {
    const pages = await this.locatorForAll(".jsy-pagination__page")();
    await press(await pick("page", pages, String(page), words));
  }

  previous() {
    return this.pressOnly('a[rel="prev"], nav > button.jsy-button:first-child');
  }

  next() {
    return this.pressOnly('a[rel="next"], nav > button.jsy-button:last-child');
  }

  async pageSize() {
    const size = await this.locatorForOptional("select")();
    return size ? Number(await size.getProperty<string>("value")) : null;
  }

  async choosePageSize(size: number) {
    const options = await this.locatorForAll("option")();
    const option = await pick("page size", options, String(size), words);
    await (await this.locatorFor("select")()).selectOptions(options.indexOf(option));
  }
}

/** What people do with a table, whatever stands around it. */
export abstract class TableHarness extends JsyHarness {
  protected readonly area = this.locatorFor("section.jsy-table-scroll");

  async label() {
    return nameOf(await this.area());
  }

  /** The words above the columns. */
  columns() {
    return this.readAll("thead th", '[aria-hidden="true"]');
  }

  /** The text of every cell, row by row. */
  async rows(): Promise<readonly (readonly string[])[]> {
    const rows = await this.locatorForAll(JsyRowHarness)();
    return parallel(() => rows.map((row) => row.cells()));
  }

  /** The row that starts with these words. */
  async row(label: string | RegExp): Promise<JsyRowHarness> {
    return pick("row", await this.locatorForAll(JsyRowHarness)(), label, (row) => row.label());
  }

  /** Press the head of a column. A second press turns the order round. */
  async sortBy(column: string | RegExp) {
    const buttons = await this.locatorForAll(".jsy-table__sort")();
    await press(
      await pick("column to sort", buttons, column, (button) =>
        words(button, '[aria-hidden="true"]'),
      ),
    );
  }

  /** The column that gives the order, and its direction. */
  async sorted() {
    const head = await this.locatorForOptional("th[aria-sort]")();
    if (!head) return null;
    const direction = (await head.getAttribute("aria-sort")) as "ascending" | "descending";
    return { column: await words(head, '[aria-hidden="true"]'), direction };
  }
}

/** A table with its range, its order and its pages. */
export class JsyResultWindowHarness extends TableHarness {
  static readonly hostSelector = "jsy-result-window";

  /** Such as "26 to 50 of 312". */
  async summary() {
    return (await this.read('[role="status"] strong')) ?? "";
  }

  /** What the control says while rows load late or after a failure. */
  notice() {
    return this.read('[role="status"] small');
  }

  async isLoading() {
    return (await (await this.area()).getAttribute("aria-busy")) === "true";
  }

  pagination(): Promise<JsyPaginationHarness> {
    return this.locatorFor(JsyPaginationHarness)();
  }

  /** Press the button that stands beside a failure. */
  async retry() {
    if ((await this.notice()) === null || (await this.isLoading()))
      throw new Error("The rows did not fail, so there is nothing to try again.");
    await this.pressOnly(":scope > .jsy-cluster > button:last-child");
  }
}

/** One row of a table. Its label is the first cell with words. */
export class JsyRowHarness extends JsyHarness {
  // An empty row stands for the ones that a long table does not draw.
  static readonly hostSelector = 'tbody tr:not([aria-hidden="true"])';

  async label() {
    return (await this.cells()).find(Boolean) ?? "";
  }

  cells() {
    return this.readAll("th, td");
  }

  /** Press a button or a link in the row. */
  async press(label: string | RegExp) {
    await press(await pick("button", await this.locatorForAll("button, a")(), label, nameOf));
  }
}

/** A list where people tick records and open one of them. */
export class JsySelectionHarness extends JsyHarness {
  static readonly hostSelector = "jsy-scoped-selection";

  private readonly marks = this.locatorForAll('.jsy-collection__mark input[type="checkbox"]');
  private readonly buttons = this.locatorForAll(".jsy-collection__item");

  async label() {
    return (await (await this.locatorFor(".jsy-collection")()).getAttribute("aria-label")) ?? "";
  }

  /** The names of the records that the list shows. */
  async items() {
    const buttons = await this.buttons();
    return parallel(() => buttons.map(recordName));
  }

  /** The names of the ticked records that the list shows. */
  async selected() {
    const names = await this.items();
    const marks = await this.marks();
    const ticked = await parallel(() => marks.map((mark) => mark.getProperty<boolean>("checked")));
    return names.filter((_, index) => ticked[index]);
  }

  /** Press the box of a record. A ticked box becomes empty. */
  async tick(name: string | RegExp) {
    await press((await this.marks())[await this.index(name)]);
  }

  selectShown() {
    return this.pressOnly(":scope > .jsy-cluster > button");
  }

  async open(name: string | RegExp) {
    await press((await this.buttons())[await this.index(name)]);
  }

  /** The name of the open record. */
  async opened() {
    for (const button of await this.buttons())
      if ((await button.getAttribute("aria-current")) === "true") return recordName(button);
    return null;
  }

  async isDisabled(name: string | RegExp) {
    return (await this.marks())[await this.index(name)].getProperty<boolean>("disabled");
  }

  /** Such as "2 selected, 1 not shown". */
  async summary() {
    return (await this.read(':scope > .jsy-cluster > [role="status"]')) ?? "";
  }

  private async index(name: string | RegExp) {
    const buttons = await this.buttons();
    return buttons.indexOf(await pick("record", buttons, name, recordName));
  }
}

/** A record without its details and the reason why nobody can choose it. */
const recordName = (button: TestElement) => words(button, "small");

/** The panel beside a list. Its label is its heading. */
export class JsySidePanelHarness extends JsyHarness {
  static readonly hostSelector = ".jsy-side-panel";

  async label() {
    return (await this.read(".jsy-side-panel__title")) ?? "";
  }

  async isOpen() {
    return !(await (await this.host()).getProperty<boolean>("hidden"));
  }

  async text() {
    return (await this.read(".jsy-side-panel__body")) ?? "";
  }

  close() {
    return this.pressOnly(".jsy-side-panel__close");
  }

  /** The way back in a narrow window. */
  back() {
    return this.pressOnly(".jsy-side-panel__back");
  }
}

/** A list with the details of its chosen item. Its label is that of the list. */
export class JsyListDetailsHarness extends JsyHarness {
  static readonly hostSelector = "jsy-list-details";

  async label() {
    return nameOf(await this.locatorFor(".jsy-panel-layout__list")());
  }

  /** The share of the list in percent. */
  async share() {
    return Number(await (await this.divider()).getAttribute("aria-valuenow"));
  }

  /** One step with the keys. */
  async wider() {
    await (await this.divider()).sendKeys(TestKey.RIGHT_ARROW);
  }

  async narrower() {
    await (await this.divider()).sendKeys(TestKey.LEFT_ARROW);
  }

  /** Back to the usual share. */
  async usual() {
    await (await this.divider()).sendKeys(TestKey.ENTER);
  }

  async isListHidden() {
    return (await this.locatorFor(".jsy-panel-layout__list")()).getProperty<boolean>("hidden");
  }

  /** Press the button that hides the list or brings it back. */
  toggleList() {
    return this.pressOnly(".jsy-cluster > [aria-expanded]");
  }

  private divider() {
    return this.locatorFor(".jsy-panel-layout__divider")();
  }
}

/** The area that shows data or says why there is none. Its label is the title of the message. */
export class JsyStateHarness extends JsyHarness {
  static readonly hostSelector = "jsy-state";

  async label() {
    return (
      (await this.read(".jsy-state__message > h3")) ??
      (await this.read('[data-jsy-for="stale"] .jsy-notice__title')) ??
      ""
    );
  }

  /** What is happening to the data, such as "loading", "ready" or "no-match". */
  async state() {
    const area = await this.locatorFor(".jsy-state")();
    return ((await area.getAttribute("data-jsy-state")) ?? "loading") as JsyDataState;
  }

  async message() {
    return (
      (await this.read(".jsy-state__message > p")) ??
      (await this.read('[data-jsy-for="stale"] .jsy-notice__message'))
    );
  }

  /** Press the button beside the message, such as "Try again". */
  act() {
    return this.pressOnly(
      '.jsy-state__actions > button, .jsy-notice[data-jsy-for="stale"] .jsy-notice__actions button',
    );
  }

  /** The text of the content. Null while there is none. */
  text() {
    return this.read('[data-jsy-for="ready refreshing stale"]');
  }
}
