import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
function controls(page) {
  const desk = page.locator("document-review");
  const viewer = desk.locator("jsy-inspection");
  const details = viewer.locator("[jsyWorkspaceDetail]");
  return {
    desk,
    viewer,
    details,
    action: (name) => button(desk, name),
    selected: viewer.locator(".jsy-workspace__item[aria-current]"),
    conclusion: viewer.locator(":scope > div > [role=status] .jsy-status"),
    row: (name) => viewer.locator(".jsy-workspace__item").filter({ hasText: name }),
    evidence: details.locator("summary"),
    reply: desk.getByLabel("Simulated response", { exact: true }),
    policy: desk.getByLabel("Policy for next check", { exact: true }),
    dialog: desk.getByRole("dialog"),
    receipt: desk.locator("dialog output"),
    help: button(viewer, "Help"),
  };
}

export async function inspectionFlow(page) {
  const {
    desk,
    viewer,
    details,
    action,
    selected,
    conclusion,
    row,
    evidence,
    reply,
    policy,
    dialog,
    receipt,
    help,
  } = controls(page);
  await details.getByText("Author · 1 / 3").waitFor();
  const warning = "Review needed · Missing certificate and changed text";
  assert.equal(await conclusion.innerText(), warning);
  await action("Next").press("Enter");
  await details.getByText("Editor · 2 / 3").waitFor();
  assert.equal(await conclusion.innerText(), warning);
  await evidence.click();
  await details.getByText("Unavailable", { exact: true }).waitFor();
  await help.press("Enter");
  await dialog.getByText(/separate scopes/).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await viewer.locator("button:focus").filter({ hasText: "Help" }).waitFor();
  assert.equal(await details.locator("details").evaluate((el) => el.open), true);
  await action("Previous").click();
  await details.getByText("Author · 1 / 3").waitFor();
  assert.equal(await details.locator("details").evaluate((el) => el.open), false);
  await row("Editor").click();
  await details.locator("strong:focus").filter({ hasText: "Editor" }).waitFor();
  await reply.selectOption({ label: "Updated certificate" });
  await action("Check again").click();
  await details.getByText(/replacement certificate/).waitFor();
  assert.match(await selected.innerText(), /Editor/);
  assert.equal(await conclusion.innerText(), "Review needed · Changed text");
  await evidence.click();
  await details.getByText("Sample 2").waitFor();

  await action("Preview certificate").click();
  await dialog.getByText("Output preview · Editor certificate").waitFor();
  await dialog.getByText("Sample 2", { exact: true }).waitFor();
  await action("Simulate save").click();
  await receipt.filter({ hasText: "Simulating" }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await action("Preview report").click();
  await dialog.getByText("Output preview · Whole report").waitFor();
  await dialog.getByText(/Reviewer · Changed/).waitFor();
  await action("Simulate save").click();
  await receipt.filter({ hasText: "name is taken" }).waitFor();
  await dialog.getByLabel("Example filename").fill("second.txt");
  await action("Simulate save").click();
  await receipt.filter({ hasText: "Simulation complete for second.txt" }).waitFor();
  await action("Close").click();
  await dialog.waitFor({ state: "hidden" });

  await reply.selectOption({ label: "Hold reply" });
  await action("Check again").click();
  await viewer.locator("progress:not([value])").waitFor();
  assert.equal(await action("Preview report").getAttribute("aria-disabled"), "true");
  assert.equal(await conclusion.innerText(), "Review needed · Changed text");
  await action("Cancel").click();
  await viewer.getByText(/Check cancelled/).waitFor();
  await details.getByText(/replacement certificate/).waitFor();
  await action("Retry").click();
  await action("Release held reply").click();
  await desk.getByText(/Late reply ignored/).waitFor();
  await details.getByText(/certificate for revision 2 is unavailable/).waitFor();
  assert.equal(await conclusion.innerText(), warning);
  await reply.selectOption({ label: "Hold reply" });
  await action("Check again").click();
  await action("Pier plan.pdf").click();
  await details.getByText("Author · 1 / 1").waitFor();
  await action("Release held reply").click();
  await desk.getByText(/Late reply ignored/).waitFor();
  assert.equal(await conclusion.innerText(), "Sample passed · One revision");
  assert.equal(await viewer.locator(".jsy-workspace__item").count(), 1);
  assert.equal(await desk.locator("progress").count(), 0);
  await reply.selectOption({ label: "Timeout" });
  await action("Check again").click();
  await viewer.getByText(/Check timed out/).waitFor();
  assert.equal(await conclusion.innerText(), "Sample passed · One revision");
  await action("Retry").click();
  await viewer.getByText(/Completed ·/).waitFor();
  await action("Basin notes.pdf").click();
  await policy.selectOption({ label: "Revision only" });
  await action("Check again").click();
  await viewer.getByText("Completed · Revision only").waitFor();
  await row("Editor").click();
  await details.getByText(/outside this check/).waitFor();
  await reply.selectOption({ label: "No signatures" });
  await action("Check again").click();
  await viewer.getByText("No findings to inspect.").waitFor();
  assert.equal(await viewer.locator("jsy-workspace").count(), 0);
  assert.equal(await action("Preview report").count(), 0);
  await desk.getByText("Try a local filename").click();
  const input = desk.locator("input[type=file]");
  await input.setInputFiles({
    name: "empty.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(0),
  });
  await desk.getByText(/one non-empty PDF/).waitFor();
  assert.equal(await conclusion.innerText(), "No signatures found");
  await input.setInputFiles({
    name: "<b>sample<b>.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("sample"),
  });
  await viewer.locator("bdi").filter({ hasText: "<b>sample<b>.pdf" }).waitFor();
  assert.equal(await viewer.locator("bdi b").count(), 0);
  assert.equal(await viewer.locator("jsy-workspace").count(), 0);
  await action("Return to sample").click();
  await row("Author").waitFor();
  assert.equal(await conclusion.innerText(), warning);
}

export async function inspectionEvents(page) {
  const { desk, viewer, details, action, reply, dialog } = controls(page);
  await viewer.evaluate((el) => {
    const component = window.ng.getComponent(el);
    window.inspections = [];
    for (const name of [
      "findingRequested",
      "recheckRequested",
      "cancelRequested",
      "previewRequested",
    ])
      component[name].subscribe((request) => window.inspections.push([name, request]));
  });
  await action("Previous").press("Enter");
  await action("Next").press("Enter");
  await details.getByText("Editor · 2 / 3").waitFor();
  await action("Preview signature").click();
  await dialog.getByText("Output preview · Editor signature").waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await reply.selectOption({ label: "Hold reply" });
  await action("Check again").click();
  await action("Cancel").waitFor();
  await action("Preview report").evaluate((el) => el.click());
  await action("Cancel").click();
  await action("Retry").waitFor();
  const subject = { documentId: "basin", revision: "Revision 3" };
  const report = { ...subject, attemptId: "1" };
  const current = { ...report, findingId: "editor" };
  assert.deepEqual(await page.evaluate(() => window.inspections), [
    ["findingRequested", current],
    ["previewRequested", { ...current, scope: "finding" }],
    ["recheckRequested", report],
    ["cancelRequested", { ...subject, attemptId: "2" }],
  ]);
  await action("Basin notes.pdf").click();
  await action("Release held reply").click();
  await desk.getByText(/Late reply ignored/).waitFor();
  await details.getByText("Editor · 2 / 3").waitFor();
}

export async function touchInspection(page) {
  const { viewer, details, action, selected, row, dialog } = controls(page);
  assert.equal(await viewer.getByRole("separator").count(), 0);
  await row("Editor").tap();
  await details.locator("strong:focus").waitFor();
  await action("Help").tap();
  await dialog.getByText(/separate scopes/).waitFor();
  await action("Close").tap();
  await dialog.waitFor({ state: "hidden" });
  await action("Back to list").tap();
  await viewer.locator(".jsy-workspace__item:focus").waitFor();
  assert.match(await selected.innerText(), /Editor/);
  await action("Hide list").tap();
  await action("Show list").waitFor();
  await action("Next").tap();
  await details.getByText("Reviewer · 3 / 3").waitFor();
  await action("Preview signature").tap();
  await dialog.getByText(/Reviewer signature/).waitFor();
  assert.ok(
    await dialog.evaluate(
      (el) => el.scrollWidth === el.clientWidth && el.scrollHeight <= el.clientHeight + 1,
    ),
  );
  await action("Close").tap();
  await dialog.waitFor({ state: "hidden" });
}
