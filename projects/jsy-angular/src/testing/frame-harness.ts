import type { TestElement } from "@angular/cdk/testing";
import { JsyHarness, nameOf, pick, press, words } from "./harness";
import { JsyMenuHarness } from "./menu-harness";

/** The sign and the number beside a page are no part of its name. */
const BESIDE = "svg, .jsy-count, .jsy-sr-only";

/** The pages of an application, beside the page or below it. */
export class JsyAppMenuHarness extends JsyHarness {
  static readonly hostSelector = "jsy-app-menu";

  private readonly links = this.locatorForAll("nav > a");
  private readonly others = this.locatorForAll("[popover] > a");
  private readonly all = this.locatorForAll("a");

  async label() {
    return nameOf(await this.locatorFor("nav")());
  }

  /** The pages that stand in the menu itself. */
  async pages() {
    return Promise.all((await this.links()).map((link) => words(link, BESIDE)));
  }

  /** The pages behind the button for more. */
  async more() {
    return Promise.all((await this.others()).map((link) => words(link, BESIDE)));
  }

  /** The page that is marked as the present one. */
  current() {
    return this.read("a[aria-current]", BESIDE);
  }

  /** Open a page, also one behind the button. */
  async open(page: string | RegExp) {
    const link = await pick("page", await this.all(), page, (one) => words(one, BESIDE));
    if (await link.matchesSelector("[popover] > a")) await this.pressOnly("nav > button");
    await press(link);
  }
}

/** The way from the highest page down to this one. */
export class JsyBreadcrumbsHarness extends JsyHarness {
  static readonly hostSelector = "nav[jsyBreadcrumbs]";

  private readonly links = this.locatorForAll("a");

  async label() {
    return nameOf(await this.host());
  }

  steps() {
    return this.readAll("a");
  }

  /** The name of this page. */
  here() {
    return this.read('[aria-current="page"]');
  }

  async open(step: string | RegExp) {
    await press(await pick("step", await this.links(), step, words));
  }
}

/** Light or dark from the header. */
export class JsyAppearanceButtonHarness extends JsyHarness {
  static readonly hostSelector = "jsy-appearance-button";

  private readonly menu = this.locatorFor(JsyMenuHarness);

  /** The name of the button, with what is on. */
  async label() {
    return (await this.menu()).label();
  }

  async choices() {
    return (await this.menu()).commands();
  }

  async choose(choice: string | RegExp) {
    await (await this.menu()).choose(choice);
  }
}

/** The name of a line in a list, without its number. The same as beside each other. */
const lineName = async (line: TestElement) => (await words(line)).replace(/ \(\d+\)$/, "");

/** One of several values, side by side or as a list. */
export class JsySegmentedHarness extends JsyHarness {
  static readonly hostSelector = "jsy-segmented";

  private readonly group = this.locatorForOptional('[role="radiogroup"], select');
  private readonly labels = this.locatorForAll("label");
  private readonly inputs = this.locatorForAll("input");
  private readonly choices = this.locatorForAll("select > option");
  private readonly firstChoice = this.locatorForOptional("select > option:first-child");

  async label() {
    const group = await this.group();
    if (group) return nameOf(group);
    return ((await this.read(".jsy-sr-only")) ?? "").replace(/:$/, "");
  }

  /** What there is to choose. A single value has nothing. */
  async options() {
    const side = await this.readAll("label", "small");
    const list = await Promise.all((await this.choices()).map(lineName));
    return [...side, ...((await this.unchosen()) ? list.slice(1) : list)];
  }

  /** The words of the chosen value, also when it is the only one. */
  async chosen() {
    const list = await this.locatorForOptional("select")();
    if (list) {
      if (await this.unchosen()) return null;
      return lineName((await this.choices())[await list.getProperty<number>("selectedIndex")]);
    }
    const inputs = await this.inputs();
    if (!inputs.length) return this.read("span", ".jsy-sr-only");
    const set = await Promise.all(inputs.map((input) => input.getProperty<boolean>("checked")));
    return set.includes(true) ? words((await this.labels())[set.indexOf(true)], "small") : null;
  }

  /** Why some values cannot be chosen now. */
  reasons() {
    return this.readAll("small.jsy-text-muted");
  }

  async choose(option: string | RegExp) {
    const list = await this.locatorForOptional("select")();
    if (!list) {
      const labels = await this.labels();
      const wanted = await pick("option", labels, option, (label) => words(label, "small"));
      return press((await this.inputs())[labels.indexOf(wanted)]);
    }
    const options = await this.choices();
    const wanted = await pick("option", options, option, lineName);
    await list.selectOptions(options.indexOf(wanted));
  }

  /** While nothing is chosen, a list begins with a line that nobody can choose. */
  private async unchosen() {
    const line = await this.firstChoice();
    if (!line || (await line.getAttribute("disabled")) === null) return false;
    return (await line.getAttribute("value")) === "";
  }
}

/** Two pictures of the same thing. */
export class JsyComparedPicturesHarness extends JsyHarness {
  static readonly hostSelector = "jsy-compared-pictures";

  private readonly choices = this.locatorForAll(JsySegmentedHarness);
  private readonly slider = this.locatorForOptional('input[type="range"]');

  async label() {
    return (await (await this.host()).getAttribute("aria-label")) ?? "";
  }

  /** Choose how to compare, by the words that people read. */
  async compare(form: string | RegExp) {
    await (await this.choices())[0].choose(form);
  }

  /** How much of the first picture shows, in percent. Null while no line stands over them. */
  async place() {
    const slider = await this.slider();
    return slider && Number(await slider.getProperty("value"));
  }

  async move(place: number) {
    const slider = await this.locatorFor('input[type="range"]')();
    await slider.setInputValue(`${place}`);
    await slider.dispatchEvent("input");
  }

  /** See one of the two while they stand in turn at the same place. */
  async show(picture: string | RegExp) {
    const [, which] = await this.choices();
    if (!which) throw new Error("The pictures do not stand in turn.");
    await which.choose(picture);
  }
}

/** Many pictures and films. */
export class JsyPictureGridHarness extends JsyHarness {
  static readonly hostSelector = "jsy-picture-grid";

  private readonly tiles = this.locatorForAll(".jsy-tile__open");
  private readonly names = this.locatorForAll(".jsy-tile__name");
  private readonly boxes = this.locatorForAll(".jsy-tile__select input");

  async label() {
    return (await (await this.locatorFor("ul")()).getAttribute("aria-label")) ?? "";
  }

  /** The words below the pictures. */
  pictures() {
    return this.readAll(".jsy-tile__name");
  }

  /** The words below the chosen ones. */
  async chosen() {
    const set = await Promise.all((await this.boxes()).map((box) => box.getProperty("checked")));
    return (await this.pictures()).filter((_, index) => set[index]);
  }

  /** Press the box of a picture. It takes a chosen one out again. */
  async choose(picture: string | RegExp) {
    const boxes = await this.boxes();
    if (!boxes.length) throw new Error(`Nothing can be chosen in "${await this.label()}"`);
    await press(boxes[await this.find(picture)]);
  }

  /** Choose everything that is shown, or nothing of it when all of it is chosen. */
  async chooseEvery() {
    await press(await this.locatorFor(".jsy-choice input")());
  }

  async open(picture: string | RegExp) {
    await press((await this.tiles())[await this.find(picture)]);
  }

  private async find(picture: string | RegExp) {
    const names = await this.names();
    return names.indexOf(await pick("picture", names, picture, (name) => words(name)));
  }
}
