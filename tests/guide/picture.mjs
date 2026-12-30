import { is } from "../runner.mjs";

export const checks = {
  async "a missing file leaves its words and its place"({ example }) {
    const last = example("coast-pictures").locator("jsy-picture").last();
    const size = () => last.evaluate((node) => Math.round(node.getBoundingClientRect().height));
    await is(() => last.locator("img").evaluate((node) => node.naturalWidth > 0), true);
    const before = await size();
    await example("coast-pictures").getByRole("checkbox").uncheck();
    await last.getByText("Two red roofs and a crane on the South quay").waitFor();
    await is(size, before);
    await example("coast-pictures").getByText("So is the second.").waitFor();
  },
  async "two tides are compared with the line, side by side and in turn"({ page, example }) {
    const tides = example("tide-pictures");
    const slider = tides.getByRole("slider");
    await slider.focus();
    await page.keyboard.press("End");
    await is(() => slider.getAttribute("aria-valuetext"), "100 percent Low tide");
    await tides.getByRole("radio", { name: "Beside each other" }).check();
    await tides.getByRole("img", { name: "Two boats lie deep below the pier" }).waitFor();
    await tides.getByRole("img", { name: "The boats lie level with the pier" }).waitFor();
    await tides.getByRole("radio", { name: "In turn" }).check();
    await tides.getByRole("radio", { name: "High tide" }).check();
    await is(() => tides.getByRole("img").count(), 1);
  },
};
