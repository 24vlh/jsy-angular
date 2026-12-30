import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const step = (scope, name) => scope.getByRole("heading", { name, exact: true });

/** The large example with the fields that several checks use. */
function plan(example) {
  const scope = example("report-plan");
  const form = scope.getByRole("form", { name: "Report plan" });
  return {
    scope,
    form,
    name: form.getByLabel("Report name"),
    target: form.getByLabel("Destination"),
    folder: form.getByLabel("Team folder", { exact: true }),
    act: (label) => button(scope, label).click(),
  };
}

export const checks = {
  async "each step has its own page and the entry stays"({ example }) {
    const print = example("print-plan");
    await print.getByLabel("Paper size").selectOption("A5");
    await button(print, "Continue").click();
    await is(() => focused(step(print, "Ready to print on A5")), true);
    await button(print, "Back").click();
    await is(() => print.getByLabel("Paper size").inputValue(), "A5");
    const profile = example("check-name");
    await is(() => button(profile, "Continue").isDisabled(), true);
    await profile.getByRole("textbox", { name: "Name" }).fill("Research");
    // Enter needs a button that can be used, and it can be from the next picture on.
    await is(() => button(profile, "Continue").isEnabled(), true);
    await profile.getByRole("textbox", { name: "Name" }).press("Enter");
    await is(() => focused(step(profile, "Workspace · Research")), true);
  },
  async "a plan goes from step to step until it is saved"({ example }) {
    const { form, name, folder, act } = plan(example);
    await act("Continue");
    await is(() => focused(name), true);
    await is(() => name.getAttribute("aria-invalid"), "true");
    await name.fill("Harbour notes");
    await name.press("Enter");
    await is(() => focused(step(form, "Choose a team folder")), true);
    await act("Review plan");
    await is(() => focused(folder), true);
    const missing = form.getByText("Choose a team folder.", { exact: true });
    await missing.waitFor();
    await folder.selectOption("South desk");
    // The choice arrived when its error goes. A review asked before that is about the earlier plan.
    await missing.waitFor({ state: "hidden" });
    await act("Review plan");
    await is(() => focused(step(form, "Review your plan")), true);
    await form.getByText("Harbour notes · Team folder · South desk · Map").waitFor();
    await act("Save plan");
    await is(() => focused(step(form, "Plan saved")), true);
  },
  async "a taken name comes back to its field, unless it changed"({ page, example }) {
    const { form, name, target, act } = plan(example);
    await target.selectOption("This device");
    // Without a folder the plan has one step less.
    await is(() => form.getByRole("list", { name: "Report steps" }).locator("li").count(), 2);
    await name.fill("Tide log");
    await act("Review plan");
    await form.getByText("Tide log is in use. Choose another name.").waitFor();
    await is(() => focused(name), true);
    await act("Review plan");
    await name.fill("Morning watch");
    await act("Review plan");
    await is(() => focused(step(form, "Review your plan")), true);
    await page.waitForTimeout(1500);
    await is(() => form.getByText("Tide log is in use").count(), 0);
    await is(() => step(form, "Review your plan").isVisible(), true);
  },
  async "a check can be cancelled"({ page, example }) {
    const { form, name, target } = plan(example);
    await target.selectOption("This device");
    await name.fill("Harbour notes");
    // The check takes a second. On a slow computer a press from outside comes after its end.
    await form.evaluate(
      (node) =>
        new Promise((done) => {
          const find = (label) =>
            [...node.querySelectorAll("button")].find((item) => item.textContent.trim() === label);
          const watch = new MutationObserver(() => {
            const cancel = find("Cancel check");
            if (!cancel) return;
            watch.disconnect();
            cancel.focus();
            cancel.click();
            done();
          });
          watch.observe(node, { childList: true, subtree: true });
          find("Review plan").click();
        }),
    );
    await form.getByText("Check cancelled. Your draft is here.").waitFor();
    await is(() => focused(button(form, "Review plan")), true);
    await page.waitForTimeout(1200);
    await is(() => step(form, "Report details").isVisible(), true);
  },
  async "an import replaces the whole plan or nothing"({ example }) {
    const { scope, name, folder, act } = plan(example);
    await name.fill("Harbour notes");
    await scope.getByText("Import a plan", { exact: true }).click();
    const source = scope.getByLabel("Plan JSON");
    const sample = JSON.parse(await source.inputValue());
    for (const [text, problem] of [
      ["{", /Check the JSON syntax/],
      [JSON.stringify({ ...sample, version: 2 }), /Use a version 1 plan/],
      [JSON.stringify({ ...sample, extras: ["Map", "Map"] }), /List Map or Chart once each/],
    ]) {
      await source.fill(text);
      await act("Import plan");
      await scope.getByText(problem).waitFor();
      await is(() => focused(source), true);
      await is(() => name.inputValue(), "Harbour notes");
    }
    await source.fill(JSON.stringify(sample));
    await act("Import plan");
    await is(() => name.inputValue(), "Sunrise survey");
    await is(() => focused(name), true);
    await act("Continue");
    await is(() => folder.inputValue(), "North desk");
  },
};
