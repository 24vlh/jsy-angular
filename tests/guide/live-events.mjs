export const checks = {
  async "an event goes into the calendar without another service"({ page, example }) {
    const file = page.waitForEvent("download");
    await example("night-watch").getByRole("link", { name: "Add to calendar" }).click();
    const name = (await file).suggestedFilename();
    if (name !== "night-watch-at-the-harbour.ics") throw new Error(`The file is called ${name}`);
  },
  async "each moment has its own action"({ example }) {
    const programme = example("harbour-programme");
    const moment = programme.getByLabel("Moment");
    for (const [state, action] of [
      ["soon", "Take a seat"],
      ["live", "Watch now"],
      ["recording", "Watch the recording"],
    ]) {
      await moment.selectOption(state);
      await programme.getByRole("link", { name: action }).waitFor();
    }
    await programme.getByText("The answers begin at minute 31.").waitFor();
  },
};
