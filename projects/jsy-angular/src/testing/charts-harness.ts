import { parallel, type TestElement } from "@angular/cdk/testing";
import { JsyHarness, pick, plain, words } from "./harness";

/** The cells of each row of a table, with the name first. */
async function cells(rows: readonly TestRow[]) {
  return parallel(() => rows.map(async (row) => row.cells()));
}

/** One row of the table that belongs to a picture. */
class TestRow extends JsyHarness {
  static readonly hostSelector = "tbody tr";

  async label() {
    return (await this.read("th")) ?? "";
  }

  cells(): Promise<readonly string[]> {
    return this.readAll(":scope > *");
  }
}

abstract class PictureHarness extends JsyHarness {
  async label() {
    return (await this.read(".jsy-chart__title")) ?? "";
  }

  protected async tableRows() {
    return cells(await this.locatorForAll(TestRow)());
  }

  /** Open the table with all values. A person finds it below the picture. */
  protected async openTable() {
    const details = await this.locatorForAll("details")();
    const last = details.at(-1);
    if (!last) throw new Error("There are no values, so there is no table.");
    if ((await last.getAttribute("open")) !== null) return;
    const summaries = await this.locatorForAll("details > summary")();
    await (summaries.at(-1) as TestElement).click();
    // A browser tells the opening after the click, and the rows come with the drawing after that.
    const drawn = async () => (await this.locatorForAll("details table")()).length;
    for (let turn = 0; turn < 50 && !(await drawn()); turn++)
      await new Promise((done) => setTimeout(done, 10));
  }
}

/** Series over the same periods. Read a period with its number, or open the table with all of them. */
export class JsyChartHarness extends PictureHarness {
  static readonly hostSelector = "jsy-chart";

  private readonly reader = this.locatorForOptional(".jsy-chart__reader");

  /** The series in the picture. The card beside it names them, so this also knows a single one. */
  async series(): Promise<readonly string[]> {
    return this.readAll(".jsy-chart__reading li", ".jsy-legend__value");
  }

  /** What a screen reader hears at the place of the reader, such as "May. Tagus 12 m, Douro 4 m". */
  async reading() {
    const reader = await this.reader();
    return reader && plain((await reader.getAttribute("aria-valuetext")) ?? "");
  }

  /** Go to a period. The first one is 1. */
  async readPeriod(number: number) {
    const reader = await this.reader();
    if (!reader) throw new Error("There are no values to read.");
    const last = Number(await reader.getAttribute("max")) + 1;
    if (number < 1 || number > last) throw new Error(`There are the periods 1 to ${last}.`);
    await reader.focus();
    await reader.setInputValue(String(number - 1));
    await reader.dispatchEvent("input");
  }

  /** The series that people can choose from. Empty when all of them are in the picture. */
  choices(): Promise<readonly string[]> {
    return this.readAll("fieldset label");
  }

  /** Put a series into the picture, or take it out. */
  async toggle(name: string | RegExp) {
    const choices = await this.locatorForAll("fieldset label")();
    const choice = await pick("series", choices, name, (one) => words(one));
    const box = (await this.locatorForAll("fieldset input")())[choices.indexOf(choice)];
    if (await box.getProperty<boolean>("disabled"))
      throw new Error(`"${await words(choice)}" waits until another series leaves the picture.`);
    await box.click();
  }

  /** The table with all values. It opens for that, as it does for a person. */
  async rows(): Promise<readonly (readonly string[])[]> {
    await this.openTable();
    return this.tableRows();
  }
}

/** Bars that lie. The picture is the table. */
export class JsyBarsHarness extends PictureHarness {
  static readonly hostSelector = "jsy-bars";

  /** The name and the value of each bar. With values below zero there are two columns for them. */
  rows(): Promise<readonly (readonly string[])[]> {
    return this.tableRows();
  }
}

/** One whole and its parts. */
export class JsySharesHarness extends PictureHarness {
  static readonly hostSelector = "jsy-shares";

  /** The parts in the picture with their amounts, such as "Films 120 GB". */
  async parts(): Promise<readonly string[]> {
    return this.readAll(".jsy-legend > li");
  }

  /** The table with each part, its amount and its share. */
  async rows(): Promise<readonly (readonly string[])[]> {
    await this.openTable();
    return this.tableRows();
  }
}
