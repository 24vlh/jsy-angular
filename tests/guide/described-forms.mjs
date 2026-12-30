import { is } from "../runner.mjs";

export const checks = {
  async "a station asks only for what its way of sending needs"({ page, example }) {
    const way = example("readings-way");
    await way.getByRole("button", { name: "Connect" }).click();
    await way.getByText("Fill in this field.").waitFor();
    await way.getByRole("radio", { name: "By cable" }).check();
    await way.getByLabel("Socket").fill("b4");
    await is(() => way.getByLabel("Channel").count(), 0);
    await way.getByRole("button", { name: "Connect" }).click();
    await way.getByText("Write a letter from A to F and a digit, such as B4.").waitFor();
    await way.getByLabel("Socket").fill("B4");
    await page.keyboard.press("Enter");
    await is(() => way.locator("form > [role=status]").textContent(), "Socket B4");
  },
  async "a tour is planned with every kind of field"({ page, example }) {
    const tour = example("tour-plan");
    const send = tour.getByRole("button", { name: "Plan the tour" });
    await send.click();
    await tour.getByText("Give the tour a name.").waitFor();
    await is(
      () => tour.getByLabel("Name of the tour").evaluate((node) => node === document.activeElement),
      true,
    );
    await tour.getByLabel("Name of the tour").fill("Night of the seals");
    await tour.getByRole("combobox", { name: "Starts in" }).fill("bre");
    await tour.getByRole("option", { name: "Brest" }).click();
    await tour.getByLabel("Seats").fill("12");
    await tour.getByLabel("Children can come along").check();
    await tour.getByLabel("From which age").fill("6");
    await send.click();
    // The days are drawn by the page, and the form leads there too.
    const friday = tour.getByRole("checkbox", { name: "Friday" });
    await is(() => friday.evaluate((node) => node === document.activeElement), true);
    await page.keyboard.press("Space");
    await send.click();
    await tour
      .getByText("Night of the seals starts in Brest with 12 seats, from 6 years.")
      .waitFor();
  },
};
