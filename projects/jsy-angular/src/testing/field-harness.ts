import { type EventData, type TestElement, TestKey } from "@angular/cdk/testing";
import { enterText, JsyHarness, pick, press, words } from "./harness";

const CONTROL = "input, select, textarea";
/** A single yes or no. The boxes of a question stand in a fieldset. */
const BOX = ".jsy-field > .jsy-choice > input";

/** What every control with a label, a hint and messages has in common. */
export abstract class JsyControlHarness extends JsyHarness {
  async label() {
    return (await this.read(".jsy-field__label", "small")) ?? "";
  }

  hint() {
    return this.read(".jsy-field__hint");
  }

  warning() {
    return this.read(".jsy-status--warning");
  }

  /** The messages that a person sees now. */
  errors() {
    return this.readAll(".jsy-field__error");
  }

  async isDisabled() {
    return (await this.control()).getProperty<boolean>("disabled");
  }

  async isRequired() {
    return (await this.control()).getProperty<boolean>("required");
  }

  /** Go to the control and leave it, so that its rules show. */
  async visit() {
    const control = await this.control();
    await control.focus();
    await control.blur();
  }

  protected control(): Promise<TestElement> {
    return this.locatorFor(CONTROL)();
  }
}

/** A field around a native input, select or text area. */
export class JsyFieldHarness extends JsyControlHarness {
  static readonly hostSelector: string = "jsy-field";

  /** What the field shows. A select gives the words of its option. */
  async value() {
    const control = await this.control();
    if (!(await control.matchesSelector("select"))) return control.getProperty<string>("value");
    const options = await this.options();
    const index = await control.getProperty<number>("selectedIndex");
    return options[index] ? words(options[index]) : "";
  }

  /** Replace the text and leave the field. */
  async enter(text: string) {
    await enterText(await this.control(), text);
  }

  /** Choose an option of a select by its words. */
  async choose(label: string | RegExp) {
    const options = await this.options();
    const option = await pick("option", options, label, words);
    const control = await this.control();
    await control.focus();
    await control.selectOptions(options.indexOf(option));
    // A browser sends both events. Signal Forms listens to this one.
    await control.dispatchEvent("input");
    await control.blur();
  }

  private readonly options = this.locatorForAll("option");
}

/** One setting in its row. A switch or a box answers to isOn() and toggle(), the others as a field. */
export class JsySettingHarness extends JsyFieldHarness {
  static override readonly hostSelector = ".jsy-setting";

  override async label() {
    return (await this.read(".jsy-setting__title", "small")) ?? "";
  }

  override hint() {
    return this.read(".jsy-setting__hint");
  }

  /** What the row says while a change waits, or an empty text. */
  async status() {
    return (await this.read(".jsy-setting__title [role=status]")) ?? "";
  }

  async isWaiting() {
    return (await (await this.control()).getAttribute("aria-busy")) === "true";
  }

  async isOn() {
    return (await this.control()).getProperty<boolean>("checked");
  }

  /** Press a switch or a box. */
  async toggle() {
    await press(await this.control());
  }
}

/** One question with several boxes or radio buttons. */
export class JsyFieldGroupHarness extends JsyControlHarness {
  static readonly hostSelector = "fieldset.jsy-choices";

  override async label() {
    return (await this.read("legend", "small")) ?? "";
  }

  choices() {
    return this.readAll(".jsy-choice");
  }

  /** The choices that are set now. */
  async chosen() {
    const choices = await this.locatorForAll(".jsy-choice")();
    const inputs = await this.locatorForAll(".jsy-choice input")();
    const set = await Promise.all(inputs.map((input) => input.getProperty<boolean>("checked")));
    return Promise.all(choices.filter((_, index) => set[index]).map((choice) => words(choice)));
  }

  /** Press one choice. A box that is set becomes empty. */
  async choose(label: string | RegExp) {
    const choices = await this.locatorForAll(".jsy-choice")();
    const inputs = await this.locatorForAll(".jsy-choice input")();
    await press(inputs[choices.indexOf(await pick("choice", choices, label, words))]);
  }
}

/** A number with its two buttons. */
export class JsyQuantityHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-quantity";

  async value() {
    const text = await (await this.control()).getProperty<string>("value");
    return text === "" ? null : Number(text);
  }

  async enter(value: number | null) {
    await enterText(await this.control(), value === null ? "" : String(value));
  }

  async increase(times = 1) {
    for (let time = 0; time < times; time += 1) await this.step(1);
  }

  async decrease(times = 1) {
    for (let time = 0; time < times; time += 1) await this.step(0);
  }

  private async step(index: number) {
    await press((await this.locatorForAll(".jsy-quantity__step")())[index]);
  }
}

/** A day and a clock time. */
export class JsyDateTimeHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-date-time";

  private readonly day = this.locatorFor('input[type="date"]');
  private readonly clock = this.locatorFor('input[type="time"]');

  override async label() {
    return (await (await this.locatorFor(".jsy-date-time")()).getAttribute("aria-label")) ?? "";
  }

  /** The local value, such as 2027-03-01T09:00. A day alone where the time may stay open, or null. */
  async value() {
    const date = await (await this.day()).getProperty<string>("value");
    const time = await (await this.clock()).getProperty<string>("value");
    if (date && time) return `${date}T${time}`;
    const group = await this.locatorFor(".jsy-date-time")();
    return (await group.getAttribute("data-jsy-state")) === "open" ? date : null;
  }

  /** Such as 2027-03-01T09:00. A date alone leaves the time empty. */
  async enter(value: string) {
    const [date, time = ""] = value.split("T");
    for (const [field, part] of [
      [await this.day(), date],
      [await this.clock(), time],
    ] as const) {
      await field.setInputValue(part);
      await field.dispatchEvent("input");
    }
    await (await this.clock()).blur();
  }

  /** The day and the time in the zone of the control and in the zone of the reader. */
  async zone() {
    const id = await (await this.day()).getAttribute("id");
    return this.read(`[id="${id}-zone"]`);
  }
}

const LIMIT = 5000;
const PAUSE = 20;

/** One choice out of a long list that people search. */
export class JsySearchSelectHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-search-select";

  private readonly found = this.locatorForAll('[role="option"]');

  async value() {
    return (await this.control()).getProperty<string>("value");
  }

  /** Type into the field and wait for the results. Returns their labels. */
  async search(text: string) {
    const field = await this.control();
    await field.clear();
    if (text) await field.sendKeys(text);
    await searched(this, () => this.locatorFor('[role="listbox"]')());
    return this.options();
  }

  /** The labels in the open list. */
  options() {
    return this.readAll('[role="option"]', "small");
  }

  /** Type the words, wait for the answer and take the option. */
  async choose(label: string) {
    if (!(await this.options()).includes(label)) await this.search(label);
    const option = await pick("option", await this.found(), label, (item) => words(item, "small"));
    await option.click();
  }

  clear() {
    return this.pressOnly(':scope > .jsy-cluster > [data-jsy-for="clear"]');
  }

  /** What the control says about the search, such as "3 results". */
  async status() {
    return (await this.read('[role="status"]')) ?? "";
  }
}

/** Waits until the search behind a field has answered. */
async function searched(part: JsyControlHarness, find: () => Promise<TestElement | null>) {
  for (let waited = 0; waited < LIMIT; waited += PAUSE) {
    const list = await find();
    if ((await list?.getAttribute("aria-busy")) !== "true") return;
    await new Promise((done) => setTimeout(done, PAUSE));
  }
  throw new Error(`"${await part.label()}" is still searching after ${LIMIT / 1000} seconds.`);
}

/** Several values in one field. */
export class JsyTagFieldHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-tag-field";

  private readonly tags = this.locatorForAll(".jsy-tag-field__tag");
  private readonly found = this.locatorForAll('[role="option"]');

  /** The values in their order. */
  value() {
    return this.readAll(".jsy-tag-field__tag > span");
  }

  /** Type or paste a text with one or several values, separated by commas, and press Enter. */
  async add(text: string) {
    const field = await this.control();
    await field.focus();
    await field.setInputValue(text);
    await field.dispatchEvent("input");
    await field.sendKeys(TestKey.ENTER);
  }

  /** What still stands in the field, because it did not fit. */
  async waiting() {
    return (await this.control()).getProperty<string>("value");
  }

  async remove(tag: string) {
    const all = await this.tags();
    const one = await pick("value", all, tag, (item) => words(item));
    const [button] = await this.locatorForAll(
      `.jsy-tag-field__tag:nth-child(${all.indexOf(one) + 1}) > button`,
    )();
    if (!button) throw new Error(`"${await this.label()}" cannot be changed.`);
    await press(button);
  }

  /** Type into the field and wait for the suggestions. Returns them. */
  async search(text: string) {
    const field = await this.control();
    await field.clear();
    await field.sendKeys(text);
    await searched(this, () => this.locatorForOptional('[role="listbox"]')());
    return this.suggestions();
  }

  /** The lines of the open list. The last one can offer to add a new value. */
  suggestions() {
    return this.readAll('[role="option"]');
  }

  /** Take a suggestion. */
  async choose(suggestion: string) {
    const option = await pick("suggestion", await this.found(), suggestion, (item) => words(item));
    await option.click();
  }

  /** What the control says, such as "2 suggestions" or "tide added". */
  async status() {
    return (await this.read(':scope > [role="status"]')) ?? "";
  }
}

/** The list of chosen files and the area to drop more. */
export class JsyFileChooserHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-file-chooser";

  /** Drop files on the control. A script cannot open the file dialog of the browser. */
  async drop(...files: readonly File[]) {
    const dataTransfer = { files, types: ["Files"] } as unknown as EventData;
    await (await this.locatorFor(".jsy-drop-area")()).dispatchEvent("drop", { dataTransfer });
  }

  /** The names in the list. Files that the record already has come first. */
  files() {
    return this.readAll(".jsy-file-list__item bdi");
  }

  /** The number of files and their size, and the new file that did not fit. */
  async status() {
    return (await this.read('[role="status"]')) ?? "";
  }

  /** Why a file does not fit. Null when it does. */
  async issue(name: string) {
    const rows = await this.locatorForAll(".jsy-file-list__details")();
    const row = await pick("file", rows, name, (item) =>
      words(item, ".jsy-file-list__size, .jsy-file-list__error"),
    );
    const all = await words(row, "bdi, .jsy-file-list__size");
    return all || null;
  }

  async remove(name: string) {
    const names = await this.files();
    const buttons = await this.locatorForAll(".jsy-file-list__item button")();
    await press(
      await pick("file", buttons, name, async (button) => names[buttons.indexOf(button)]),
    );
  }
}

/** A field for a password, also for a new one with its rules and a suggestion. */
export class JsyPasswordHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-password, jsy-new-password";

  async value() {
    return (await this.control()).getProperty<string>("value");
  }

  /** Replace the text and leave the field. */
  async enter(text: string) {
    await enterText(await this.control(), text);
  }

  /** True while the text can be read. */
  async isShown() {
    return (await (await this.control()).getProperty<string>("type")) === "text";
  }

  /** Press the eye. */
  async toggle() {
    await press(await this.locatorFor(".jsy-field__group button")());
  }

  /** The rules that the password does not meet yet. */
  openRules() {
    return this.readAll('.jsy-rules > :not([data-jsy-rule="met"])');
  }

  /** Take the suggestion and read it. */
  async suggest() {
    await press(await this.locatorFor(".jsy-cluster > button")());
    return this.value();
  }

  async copy() {
    await press(await this.locatorFor(".jsy-cluster > button + button")());
  }
}

/** What a person enters: a text, a number, the words of an option, yes or no, or files. */
export type JsyDescribedEntry = string | number | boolean | readonly File[];

/** A form from a description. Its fields come and go, so each of them is looked for when it is its turn. */
export class JsyDescribedFieldsHarness extends JsyHarness {
  static readonly hostSelector = "jsy-described-fields";

  /** The names of the fields that apply now, one below the other. */
  async label() {
    return (await this.labels()).join(", ");
  }

  /** The names of the fields that apply now. */
  labels() {
    return this.readAll(`.jsy-field__label, legend, ${BOX} + span`, "small");
  }

  /** Every message that a person sees now. */
  errors() {
    return this.readAll(".jsy-field__error");
  }

  /** Fill in several fields by their names, in this order. One that is not there says which ones are. */
  async fill(entries: Readonly<Record<string, JsyDescribedEntry>>) {
    for (const [label, entry] of Object.entries(entries)) await this.enter(label, entry);
  }

  private async enter(label: string, entry: JsyDescribedEntry) {
    if (typeof entry === "boolean") {
      const names = await this.readAll(`${BOX} + span`, "small");
      const boxes = await this.locatorForAll(BOX)();
      const box = await pick("box", boxes, label, async (one) => names[boxes.indexOf(one)]);
      if ((await box.getProperty<boolean>("checked")) !== entry) await press(box);
      return;
    }
    const search = await this.locatorForOptional(JsySearchSelectHarness.with({ label }))();
    if (search) return search.choose(String(entry));
    const files = await this.locatorForOptional(JsyFileChooserHarness.with({ label }))();
    if (files) return files.drop(...(entry as readonly File[]));
    const group = await this.locatorForOptional(JsyFieldGroupHarness.with({ label }))();
    if (group) return group.choose(String(entry));
    const fields = await this.locatorForAll(JsyFieldHarness)();
    await (await pick("field", fields, label, (field) => field.label())).enter(String(entry));
  }
}
