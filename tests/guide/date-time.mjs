import assert from "node:assert/strict";
import { is } from "../runner.mjs";

const parts = (scope) => ({
  day: scope.getByLabel("Date", { exact: true }),
  clock: scope.getByLabel("Time", { exact: true }),
});

export const checks = {
  async "a value needs both parts"({ example }) {
    const shop = example("opening-time");
    const { day, clock } = parts(shop);
    await clock.fill("00:00");
    await is(() => shop.locator("output").textContent(), "1 May 2027, 00:00");
    await clock.fill("");
    await is(() => shop.locator("output").textContent(), "Complete the date and time.");
    await is(() => day.inputValue(), "2027-05-01", "The date went away with the time");
  },
  async "the hours hold on every day, and the reason stands at the time"({ example }) {
    const { day, clock } = parts(example("delivery-hours"));
    const problem = example("delivery-hours").getByText(
      /^Choose a time from 9:00.AM to 5:00.PM\.$/,
    );
    const wrong = () =>
      Promise.all([day, clock].map((field) => field.getAttribute("aria-invalid")));
    for (const date of ["2027-05-03", "2028-02-29"]) {
      await day.fill(date);
      await clock.fill("17:01");
      await clock.blur();
      await problem.waitFor();
      await is(wrong, [null, "true"]);
      assert.equal(
        await clock.evaluate((node) =>
          node
            .getAttribute("aria-describedby")
            .split(" ")
            .some((id) => document.getElementById(id).textContent.includes("Choose a time")),
        ),
        true,
      );
      await clock.fill("17:00");
      await problem.waitFor({ state: "detached" });
      await is(wrong, [null, null]);
      await clock.fill("08:59");
      await problem.waitFor();
      await clock.fill("09:00");
      await problem.waitFor({ state: "detached" });
    }
  },
  async "a day alone is an entry where the time may stay open"({ example }) {
    const visit = example("open-time");
    const { day, clock } = parts(visit);
    const says = (words) => is(() => visit.locator("output").textContent(), words);
    await says("10 May 2027, time open");
    await visit.getByText("Leave it empty while the time is open.").waitFor();
    await clock.fill("09:30");
    await says("10 May 2027, 09:30");
    await clock.fill("");
    await clock.blur();
    await says("10 May 2027, time open");
    await is(() => visit.getByRole("alert").count(), 0);
    // A time belongs to a day.
    await clock.fill("09:30");
    await day.fill("");
    await day.blur();
    await visit.getByText("Fill in the date too.").waitFor();
    await is(() => day.getAttribute("aria-invalid"), "true");
    await says("Choose a day.");
    // What somebody began to type is no open time.
    await day.fill("2027-05-11");
    await clock.fill("");
    await clock.press("1");
    await clock.blur();
    await visit.getByText("Finish the time or leave it empty.").waitFor();
    await is(() => clock.getAttribute("aria-invalid"), "true");
    await says("Choose a day.");
    // Enter sends a form before anybody leaves the field. Safari empties a time only when it is whole.
    await clock.fill("10:00");
    await clock.fill("");
    await says("11 May 2027, time open");
    await clock.press("1");
    await clock.press("Enter");
    await says("Choose a day.");
  },
  async "a visit outside the month is refused at its field"({ example }) {
    const visit = example("visit-editor");
    const { day, clock } = parts(visit);
    await day.fill("2027-07-01");
    await visit.getByRole("button", { name: "Save visit" }).click();
    await is(() => day.getAttribute("aria-invalid"), "true");
    await visit.getByText(/or earlier\./).waitFor();
    await is(() => day.evaluate((node) => node === document.activeElement), true);
    // On the first day the time is what is wrong.
    await day.fill("2027-06-01");
    await clock.fill("07:59");
    await visit.getByRole("button", { name: "Save visit" }).click();
    await is(() => clock.getAttribute("aria-invalid"), "true");
    await is(() => day.getAttribute("aria-invalid"), null);
    await is(() => clock.evaluate((node) => node === document.activeElement), true);
    await visit.getByText("None yet").waitFor();
  },
  async "a full day is refused, and an answer for an older entry does not count"({
    page,
    example,
  }) {
    const visit = example("visit-editor");
    const { day } = parts(visit);
    const save = visit.getByRole("button", { name: "Save visit" });
    const saved = visit.locator("p[role=status]");
    await day.fill("2027-06-12");
    await save.click();
    await visit.getByText("Checking availability…").waitFor();
    await day.fill("2027-06-14");
    await save.click();
    await is(() => saved.innerText(), "Saved visit 14 June 2027, 09:00");
    await page.waitForTimeout(1800);
    await is(() => day.getAttribute("aria-invalid"), null);
    await day.fill("2027-06-12");
    await save.click();
    await visit.getByText("12 June is full. Choose another day.").waitFor();
    await is(() => saved.innerText(), "Saved visit 14 June 2027, 09:00");
    await visit.getByRole("button", { name: "Undo changes" }).click();
    await is(() => day.inputValue(), "2027-06-14");
  },
};
