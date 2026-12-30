import type { TestElement } from "@angular/cdk/testing";
import { JsyControlHarness } from "./field-harness";
import { JsyHarness, nameOf, pick, press, words } from "./harness";

const DAY = "[data-day]";

/** One month to choose from, in the page or in the panel of a field. A day is written 2027-03-01. */
export class JsyCalendarHarness extends JsyHarness {
  static readonly hostSelector = "jsy-calendar";

  private readonly days = this.locatorForAll(DAY);

  async label() {
    return (await (await this.host()).getAttribute("aria-label")) ?? "";
  }

  /** The name of the month that is shown, such as "March 2027". */
  async month() {
    return (await this.read(".jsy-calendar__title")) ?? "";
  }

  /** The days of this month that are chosen. */
  async chosen() {
    const days = await this.locatorForAll(`${DAY}[aria-pressed="true"]`)();
    return Promise.all(days.map(dayOf));
  }

  /** What a screen reader says about a day, with its mark and why it cannot be chosen. */
  async about(day: string) {
    return nameOf(await this.find(day));
  }

  /** What stands below the month. */
  async status() {
    return (await this.read(".jsy-calendar__footer > output")) ?? "";
  }

  /** Go to the month of this day and take it. */
  async choose(day: string) {
    const button = await this.find(day);
    if ((await button.getAttribute("aria-disabled")) === "true")
      throw new Error(`This day cannot be chosen: ${await nameOf(button)}`);
    await press(button);
  }

  /** The ready periods beside the month. */
  offers() {
    return this.readAll(".jsy-calendar__presets > button");
  }

  async take(offer: string | RegExp) {
    const offers = await this.locatorForAll(".jsy-calendar__presets > button")();
    await press(await pick("ready period", offers, offer, words));
  }

  private async find(day: string): Promise<TestElement> {
    for (;;) {
      const [button] = await this.locatorForAll(`[data-day="${day}"]`)();
      if (button) return button;
      const [turnBack, turnOn] = await this.locatorForAll(".jsy-calendar__header > button")();
      const shown = await dayOf((await this.days())[0]);
      await press(day < shown ? turnBack : turnOn);
      if (shown === (await dayOf((await this.days())[0])))
        throw new Error(`The calendar ends at ${await this.month()}, before ${day}.`);
    }
  }
}

const dayOf = async (button: TestElement) => (await button.getAttribute("data-day")) ?? "";

/** What the two fields with a calendar have in common. */
abstract class JsyPickedHarness extends JsyControlHarness {
  /** Opens the panel, if it is closed, and gives its calendar. */
  async calendar() {
    const opener = await this.locatorFor('button[aria-haspopup="dialog"]')();
    if ((await opener.getAttribute("aria-expanded")) !== "true") await press(opener);
    return this.locatorFor(JsyCalendarHarness)();
  }
}

/** A day that people type or choose in a month. */
export class JsyDateFieldHarness extends JsyPickedHarness {
  static readonly hostSelector = "jsy-date-field";

  async value() {
    return (await (await this.control()).getProperty<string>("value")) || null;
  }

  /** Type a day such as 2027-03-01 and leave the field. */
  async enter(day: string) {
    await enterDay(await this.control(), day);
  }

  /** Choose it in the calendar, which closes then. */
  async choose(day: string) {
    await (await this.calendar()).choose(day);
  }
}

/** A period that people type, choose in a month or take from the ready ones. */
export class JsyPeriodFieldHarness extends JsyPickedHarness {
  static readonly hostSelector = "jsy-period-field";

  private readonly fields = this.locatorForAll('input[type="date"]');

  override async label() {
    return (await this.read("legend", "small")) ?? "";
  }

  /** Both days as they stand in the fields. An empty one is null. */
  async value() {
    const [from, to] = await Promise.all(
      (await this.fields()).map((field) => field.getProperty<string>("value")),
    );
    return { from: from || null, to: to || null };
  }

  /** The period in words, with its number of days. Empty while a day is missing. */
  async summary() {
    return (await this.read("fieldset > output")) ?? "";
  }

  async enter(from: string, to: string) {
    const [first, last] = await this.fields();
    await enterDay(first, from);
    await enterDay(last, to);
  }

  async choose(from: string, to: string) {
    const calendar = await this.calendar();
    await calendar.choose(from);
    await calendar.choose(to);
  }

  /** Take a ready period by its words, such as "Last 7 days". */
  async take(offer: string | RegExp) {
    await (await this.calendar()).take(offer);
  }
}

async function enterDay(field: TestElement, day: string) {
  await field.focus();
  await field.setInputValue(day);
  await field.dispatchEvent("input");
  await field.blur();
}
