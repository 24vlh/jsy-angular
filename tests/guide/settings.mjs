import { is } from "../runner.mjs";

export const checks = {
  async "a station confirms, refuses and stays silent"({ page, example }) {
    const station = example("station-settings");
    const at = (name) => station.locator(".jsy-setting").filter({ hasText: name });
    await station.getByRole("switch", { name: "Boat heater" }).check();
    await station.getByText("The station itself has the heater on").waitFor();
    await station.getByRole("switch", { name: "Quay camera" }).uncheck();
    await at("Quay camera").getByText("The harbour office keeps the camera on.").waitFor();
    await is(() => station.getByRole("switch", { name: "Quay camera" }).isChecked(), true);
    await station.getByRole("switch", { name: "Fog horn" }).check();
    await is(() => at("Fog horn").getByRole("status").textContent(), "Saving");
    await at("Fog horn").getByText("No answer yet").waitFor();
    await station.getByLabel("Boats at the pier").fill("20");
    await page.keyboard.press("Tab");
    await at("Boats at the pier").getByText("Use 12 or less.").waitFor();
    await station.getByLabel("Boats at the pier").fill("9");
    await page.keyboard.press("Enter");
    await station.getByLabel("Time between readings").selectOption("60 minutes");
    await station.getByText("9 boats and a reading every 60 minutes").waitFor();
  },
};
