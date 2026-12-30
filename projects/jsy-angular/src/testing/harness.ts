import {
  type BaseHarnessFilters,
  type ComponentHarnessConstructor,
  ContentContainerComponentHarness,
  HarnessPredicate,
  parallel,
  type TestElement,
} from "@angular/cdk/testing";

export interface JsyHarnessFilter extends BaseHarnessFilters {
  /** The words by which people know the part: its label, its title or its heading. */
  readonly label?: string | RegExp;
}

/** A part that people find by its words. Whatever it contains can be reached through it. */
export abstract class JsyHarness extends ContentContainerComponentHarness {
  abstract label(): Promise<string>;

  static with<Harness extends JsyHarness>(
    this: ComponentHarnessConstructor<Harness>,
    filter: JsyHarnessFilter = {},
  ): HarnessPredicate<Harness> {
    // biome-ignore lint/complexity/noThisInStatic: Each part finds its own kind.
    return new HarnessPredicate(this, filter).addOption("label", filter.label, (part, label) =>
      HarnessPredicate.stringMatches(part.label(), label),
    );
  }

  /** The text of the first match, or null when the page shows none. */
  protected async read(selector: string, exclude?: string) {
    const element = await this.locatorForOptional(selector)();
    return element ? words(element, exclude) : null;
  }

  protected async readAll(selector: string, exclude?: string) {
    const elements = await this.locatorForAll(selector)();
    return parallel(() => elements.map((element) => words(element, exclude)));
  }

  protected async pressOnly(selector: string) {
    await press(await this.locatorFor(selector)());
  }
}

/** Nobody types the space that keeps a number and its unit together. */
export const plain = (text: string) => text.replace(/\s+/g, " ").trim();

export async function words(element: TestElement, exclude?: string) {
  return plain(await element.text({ exclude }));
}

/** The name that a screen reader gives. */
export async function nameOf(element: TestElement) {
  const name = await element.getAttribute("aria-label");
  return name === null ? words(element) : plain(name);
}

/** A press also moves the focus, as it does for a person. */
export async function press(element: TestElement) {
  await element.focus();
  await element.click();
}

/** Find one of several by the words that people read. A wrong word says which ones there are. */
export async function pick<Item>(
  kind: string,
  items: readonly Item[],
  wanted: string | RegExp,
  read: (item: Item) => Promise<string>,
): Promise<Item> {
  const names = await parallel(() => items.map((item) => read(item)));
  const matches = await parallel(() =>
    names.map((name) => HarnessPredicate.stringMatches(name, wanted)),
  );
  const index = matches.indexOf(true);
  if (index < 0) {
    const known = names.length ? names.map((name) => `"${name}"`).join(", ") : "none";
    throw new Error(`There is no ${kind} "${wanted}". There is ${known}.`);
  }
  return items[index];
}

/** Write as a person does: go to the field, replace what is there and leave it again. */
export async function enterText(field: TestElement, text: string) {
  await field.clear();
  if (text) await field.sendKeys(text);
  await field.blur();
}
