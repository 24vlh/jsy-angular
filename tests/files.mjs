import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => document.activeElement === el);
const file = (name, content = "Example") => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(content),
});

export async function checkFileEvents(chooser) {
  const picker = chooser.locator("input");
  await chooser.evaluate((node) => {
    const control = window.ng.getComponent(node);
    window.events = [];
    control.filesProposed.subscribe((files) => window.events.push(files.map((file) => file.name)));
    control.cancelled.subscribe(() => window.events.push("cancel"));
    control.removeRequested.subscribe((id) => window.events.push(id));
  });
  await picker.setInputFiles([file("Notes.txt"), file("Notes.txt", "B")]);
  await chooser.locator("li").last().waitFor();
  await picker.dispatchEvent("cancel");
  const ids = await chooser.evaluate((node) =>
    window.ng
      .getComponent(node)
      .files()
      .map((row) => row.id),
  );
  assert.equal(new Set(ids).size, 2);
  await chooser.locator("li button").last().click();
  assert.deepEqual(await chooser.evaluate(() => window.events), [
    ["Notes.txt", "Notes.txt"],
    "cancel",
    ids[1],
  ]);
  // The host receives the ID synchronously. Wait for Angular to render the accepted list.
  await chooser.locator("li").nth(1).waitFor({ state: "detached" });
  assert.equal(await chooser.locator("li .jsy-file-list__size").innerText(), "7 bytes");
}

// Use real File and DataTransfer objects without creating files on disk.
async function drag(picker, names, type = "drop") {
  return picker.evaluate(
    (input, { names, type }) => {
      const dataTransfer = new DataTransfer();
      for (const name of names) dataTransfer.items.add(new File(["Content"], name));
      if (!names.length) dataTransfer.setData("text/plain", "No files");
      const dispatched = input.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
      );
      return {
        prevented: !dispatched,
        active: input.closest("label").hasAttribute("data-dragging"),
      };
    },
    { names, type },
  );
}

export async function checkFiles(page, scope) {
  const url = page.url();
  const picker = scope.locator('input[type="file"]');
  const zone = scope.locator(".jsy-file-drop");
  const list = scope.locator(".jsy-file-list");
  const rows = list.locator("bdi");
  const multiple = scope.getByLabel("Allow multiple files");
  const lock = scope.getByLabel("Lock selection");
  const status = scope.getByRole("status");
  const render = () => page.clock.runFor(85);
  const wait = async (ms) => {
    await page.clock.fastForward(ms);
    await render();
  };
  const names = async (...expected) => assert.deepEqual(await rows.allTextContents(), expected);
  const act = async (name) => {
    await button(scope, name).click();
    await render();
  };
  const error = async (pattern) => {
    await wait(2000);
    const alert = scope.getByRole("alert");
    assert.match(await alert.innerText(), pattern);
    assert.equal(await picker.getAttribute("aria-invalid"), "true");
    const ids = (await picker.getAttribute("aria-describedby")).split(" ");
    assert.ok(ids.includes(await alert.getAttribute("id")));
    assert.ok(ids.includes(await status.getAttribute("id")));
    assert.ok(ids.includes(await scope.locator(".jsy-field__hint").getAttribute("id")));
  };

  assert.equal(await picker.getAttribute("accept"), ".pdf,.csv,.txt");
  assert.ok(await button(scope, "Report attachments Choose or drop files").isVisible());
  assert.ok(await button(scope, "Clear selection").isDisabled());
  await names();
  await picker.focus();
  const [dialog] = await Promise.all([page.waitForEvent("filechooser"), picker.press("Enter")]);
  assert.ok(dialog.isMultiple());
  const first = file("Morning.csv");
  await dialog.setFiles([first, file("Evening.pdf")]);
  await render();
  assert.equal(await picker.inputValue(), "");
  assert.match(await status.innerText(), /Checking/);
  await wait(600);
  await names("Morning.csv", "Evening.pdf");
  await picker.dispatchEvent("cancel");
  await render();
  assert.match(await status.innerText(), /Picker cancelled/);
  await names("Morning.csv", "Evening.pdf");

  await picker.setInputFiles([file("Valid.txt"), file("Empty.txt", "")]);
  await render();
  await names("Morning.csv", "Evening.pdf");
  await error(/File 2 in the new selection is empty/);
  assert.ok(await focused(picker));
  await names("Morning.csv", "Evening.pdf");
  // Select exactly the same file twice, including after a rejected replacement.
  for (let i = 0; i < 2; i++) {
    await picker.setInputFiles(first);
    await render();
    assert.match(await status.innerText(), /Checking/);
    assert.equal(await picker.getAttribute("aria-invalid"), null);
    await wait(600);
    await names("Morning.csv");
  }

  await drag(picker, ["bad.bin"]);
  await error(/extension/);
  await drag(picker, ["1.txt", "2.txt", "3.txt", "4.txt"]);
  await error(/three files/);
  await names("Morning.csv");
  await drag(picker, ["A.txt"], "dragenter");
  await render();
  assert.ok(await zone.evaluate((el) => el.hasAttribute("data-dragging")));
  await drag(picker, ["A.txt"], "dragleave");
  await render();
  assert.equal(await zone.getAttribute("data-dragging"), null);
  assert.ok((await drag(picker, ["A.txt"], "dragover")).prevented);
  await render();
  const literal = "<em>pier.txt";
  assert.ok((await drag(picker, [literal, "Copy.txt", "Copy.txt"])).prevented);
  await wait(620);
  await names(literal, "Copy.txt", "Copy.txt");
  assert.equal(await list.locator("em").count(), 0);
  assert.equal(await zone.getAttribute("data-dragging"), null);
  await button(scope, "Remove Copy.txt (2)").press("Enter");
  await render();
  await names(literal, "Copy.txt");
  assert.ok(await focused(button(scope, "Remove Copy.txt (2)")));
  await button(scope, "Remove Copy.txt (2)").press("Space");
  await render();
  assert.ok(await focused(list.locator("button")));
  await list.locator("button").press("Enter");
  await render();
  await names();
  assert.ok(await focused(picker));

  await act("Try two files");
  await wait(600);
  await names("Tide log.csv", "Field notes.txt");
  await multiple.uncheck();
  await render();
  assert.equal(await picker.evaluate((el) => el.multiple), false);
  await drag(picker, ["Wrong.txt", "Count.txt"]);
  await error(/just one file/);
  await names("Tide log.csv", "Field notes.txt");

  await act("Try empty file");
  await error(/The new file is empty/);
  await names("Tide log.csv", "Field notes.txt");
  await act("Try empty file");
  await act("Try one file");
  await wait(600);
  await names("Tide log.csv");
  await wait(1900);
  assert.equal(await scope.getByRole("alert").count(), 0);
  await names("Tide log.csv");
  await drag(picker, ["Incoming.txt"]);
  await drag(picker, ["Incoming.txt"], "dragenter");
  await render();
  await lock.check();
  await render();
  assert.ok(await picker.isDisabled());
  assert.ok(await list.locator("button").isDisabled());
  assert.equal(await zone.getAttribute("data-dragging"), null);
  await drag(picker, ["Locked.txt"]);
  await wait(800);
  await names("Tide log.csv");
  await lock.uncheck();
  await render();
  await drag(picker, []);
  await wait(800);
  await names("Tide log.csv");
  await drag(picker, ["Cancelled.txt"]);
  await act("Clear selection");
  await wait(800);
  await names();
  assert.ok(await focused(picker));
  assert.ok(await button(scope, "Clear selection").isDisabled());
  const marker = "private-local-choice-439.txt";
  await picker.setInputFiles(file(marker));
  await wait(600);
  await names(marker);
  assert.equal(page.url(), url);
  assert.equal(
    await page.evaluate(
      (text) => Object.values(localStorage).some((value) => value.includes(text)),
      marker,
    ),
    false,
  );
}
