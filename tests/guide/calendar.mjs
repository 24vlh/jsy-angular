import { is, plain } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const day = (scope, name) => scope.locator(`[data-day="${name}"]`);
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const wrong = async (scope) => plain(await scope.locator(".jsy-field__error").allInnerTexts());
const below = async (scope) =>
  plain(await scope.locator(".jsy-calendar__footer > span").innerText());

export const checks = {
  async "a period is chosen in any order and becomes moments of the device"({ example }) {
    const log = example("log-period");
    const [first, last] = [log.getByLabel("First day"), log.getByLabel("Last day")];
    const request = () => log.locator(":scope > output").textContent();
    await is(request, "from=2027-03-26T22:00:00.000Z&until=2027-03-28T21:00:00.000Z");
    await button(log, "Calendar").click();
    await is(() => log.locator(".jsy-calendar__title").textContent(), "March 2027");
    await day(log, "2027-03-31").click();
    await is(() => below(log), "Choose the last day");
    await is(request, "Nothing to ask for yet.");
    await day(log, "2027-03-30").click();
    await is(() => below(log), "March 30, 2027 to March 31, 2027, 2 days");
    await button(log, "Done").click();
    await is(() => focused(button(log, "Calendar")), true);
    await is(
      async () => [await first.inputValue(), await last.inputValue()],
      ["2027-03-30", "2027-03-31"],
    );
    await is(request, "from=2027-03-29T21:00:00.000Z&until=2027-03-31T21:00:00.000Z");
    await last.fill("2027-03-01");
    await last.blur();
    await is(() => wrong(log), ["The last day comes before the first one."]);
    await is(request, "Nothing to ask for yet.");
  },
  async "a day that is taken says so in the calendar and in the field"({ example }) {
    const film = example("publication-day");
    const field = film.getByLabel("The film appears on", { exact: true });
    await button(film, "Plan").click();
    await is(() => wrong(film), ["Fill in this field."]);
    await is(() => focused(field), true);
    await button(film, "The film appears on, choose in the calendar").click();
    await is(() => focused(day(film, "2027-04-05")), true);
    await day(film, "2027-04-05").press("ArrowRight");
    await day(film, "2027-04-06").press("ArrowRight");
    await is(() => below(film), "April 7, 2027: Another film appears on this day.");
    await day(film, "2027-04-07").press("Enter");
    await is(() => field.inputValue(), "");
    await day(film, "2027-04-07").press("ArrowRight");
    await day(film, "2027-04-08").press("Enter");
    await is(() => field.inputValue(), "2027-04-08");
    await is(() => film.locator("jsy-calendar").count(), 0);
    await is(() => wrong(film), []);
    await field.fill("2027-04-10");
    await field.blur();
    await is(() => wrong(film), ["Nobody is in the studio on weekends."]);
    await button(film, "Plan").click();
    await is(() => film.locator("output").textContent(), "");
    await field.fill("2027-04-09");
    await button(film, "Plan").click();
    await is(() => film.locator("output").textContent(), "Planned for 2027-04-09.");
  },
  async "the marks of a month come when it is shown"({ example }) {
    const tides = example("tide-month");
    const state = () => tides.locator(":scope > output").textContent();
    await is(() => tides.locator(".jsy-calendar__mark").count(), 2);
    await day(tides, "2027-03-16").press("ArrowUp");
    await is(() => below(tides), "March 9, 2027: Spring tide, 4.9 m");
    await day(tides, "2027-03-09").press("Enter");
    await is(state, "Spring tide, 4.9 m");
    await button(tides, "Next month").click();
    await is(() => tides.locator(".jsy-calendar__title").textContent(), "April 2027");
    await is(() => tides.locator(".jsy-calendar__mark").count(), 1);
    await is(
      async () => plain(await day(tides, "2027-04-07").getAttribute("aria-label")),
      "Wednesday, April 7, 2027, Spring tide, 5.2 m. The quay is closed.",
    );
  },
};
