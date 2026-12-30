import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "buttons and typing change the same number"({ example }) {
    const seats = example("seat-count");
    await button(seats, "More: Seats").click();
    await is(() => seats.locator("output").textContent(), "Total £24");
    const field = seats.getByRole("spinbutton", { name: "Seats" });
    await field.fill("5");
    await is(() => seats.locator("output").textContent(), "Check the number of seats");
    await field.blur();
    await seats.getByText("Use 4 or less.").waitFor();
    await field.fill("4");
    await is(() => seats.locator("output").textContent(), "Total £48");
    const interval = example("sample-interval");
    await button(interval, "More: Sample interval").click();
    await is(() => interval.locator("output").textContent(), "40.0 samples per minute");
  },
  async "steps end at the limit and keep the focus"({ example }) {
    const reading = example("depth-editor");
    const field = reading.getByRole("spinbutton", { name: "Water depth (m)" });
    const more = button(reading, "More: Water depth");
    await field.press("ArrowUp");
    await is(() => field.inputValue(), "1.5");
    await more.press("Enter");
    await more.press("Enter");
    await more.press("Enter");
    await is(() => field.inputValue(), "2");
    await is(() => more.getAttribute("aria-disabled"), "true");
    await is(() => focused(more), true);
    await button(reading, "Save depth").click();
    await is(() => reading.locator("p[role=status]").innerText(), "Saved depth 2 m");
  },
  async "a depth that does not fit is not saved"({ example }) {
    const reading = example("depth-editor");
    const field = reading.getByRole("spinbutton", { name: "Water depth (m)" });
    const saved = reading.locator("p[role=status]");
    await field.fill("");
    await button(reading, "Save depth").click();
    await is(() => focused(field), true);
    await is(() => field.getAttribute("aria-invalid"), "true");
    await field.fill("0.3");
    await reading.getByText("This value lies between two allowed steps.").waitFor();
    await button(reading, "Undo changes").click();
    await is(() => field.inputValue(), "1.25");
    await is(() => field.getAttribute("aria-invalid"), null);
    // A limit that becomes lower keeps the entry and names the problem.
    await button(reading, "Lower the limit").click();
    await reading.getByText("Use 1 or less.").waitFor();
    await is(() => field.inputValue(), "1.25");
    await button(reading, "Save depth").click();
    await is(() => saved.innerText(), "Saved depth 1.25 m");
    await field.fill("0.75");
    await button(reading, "Save depth").click();
    await is(() => saved.innerText(), "Saved depth 0.75 m");
  },
};
