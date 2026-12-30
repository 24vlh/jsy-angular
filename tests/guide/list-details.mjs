import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const line = (scope) => scope.getByRole("separator", { name: "Width of the list" });
const now = (scope) => line(scope).getAttribute("aria-valuenow");

export const checks = {
  async "the keys give the list more room and Enter takes it back"({ page, example }) {
    const list = example("tide-readings");
    await button(list, "Outer pier").click();
    await list.getByText("2.36 m at 08:00").waitFor();
    await line(list).focus();
    await page.keyboard.press("ArrowRight");
    await is(() => now(list), "38");
    await page.keyboard.press("Enter");
    await is(() => now(list), "36");
  },
  async "an exact share is there after a reload, also when the list was away"({ page, example }) {
    const desk = example("survey-desk");
    await desk.getByRole("slider", { name: "Width of the list" }).fill("57");
    await desk.getByText("57%", { exact: true }).waitFor();
    await button(desk, "Hide list").click();
    await desk.getByRole("region", { name: "Surveys" }).waitFor({ state: "hidden" });
    await desk.getByText("Two loose bolts").waitFor();
    await button(desk, "Show list").click();
    await is(() => now(desk), "57");
    await page.reload();
    await is(() => now(example("survey-desk")), "57");
  },
};
