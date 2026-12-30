import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clipboard, copying, copyRights, is, keptBy } from "../../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const said = (page) => () => page.locator("jsy-recovery-codes output").textContent();
const asked = (page) => page.getByRole("alertdialog");
const kept = (page) => page.getByRole("checkbox", { name: "I have kept them in a safe place" });
// What the browser would do when somebody closes the page now.
const holds = (page) => () =>
  page.evaluate(() => !dispatchEvent(new Event("beforeunload", { cancelable: true })));
const ready = async (page, open) => {
  await open("/recovery");
  await page.getByText("first-anchor").waitFor();
};

export const checks = {
  "recovery codes are copied line by line": copying(async ({ page, context, open }) => {
    await context.grantPermissions(copyRights);
    await ready(page, open);
    await button(page, "Copy").click();
    await is(said(page), "Copied");
    assert.equal(await clipboard(page), "first-anchor\nsecond-anchor");
  }),
  async "paper has only the codes and the name of the application"({ page, open }) {
    // Every page and frame keeps what it would have printed.
    await page.addInitScript(() => {
      window.print = () => {
        const { title, body } = document;
        top.printed = [
          ...(top.printed ?? []),
          { title, html: body.innerHTML, words: body.innerText },
        ];
        dispatchEvent(new Event("afterprint"));
      };
    });
    await ready(page, open);
    await button(page, "Print").click();
    await is(
      () => page.evaluate(() => window.printed),
      [
        {
          title: "Harbour desk",
          html: "<h1>Harbour desk</h1><pre>first-anchor\nsecond-anchor</pre>",
          words: "Harbour desk\nfirst-anchor\nsecond-anchor",
        },
      ],
    );
    // The sheet does not stay behind.
    await is(() => page.locator("iframe").count(), 0);
  },
  async "the file has only the codes and the name of the application"({ page, open }) {
    await ready(page, open);
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      button(page, "Save as a file").click(),
    ]);
    assert.equal(file.suggestedFilename(), "Harbour desk recovery codes.txt");
    assert.equal(
      await readFile(await file.path(), "utf8"),
      "Harbour desk\n\nfirst-anchor\nsecond-anchor\n",
    );
    await is(said(page), "Look for Harbour desk recovery codes.txt in your downloads.");
  },
  async "leaving before the codes are kept asks first"({ page, open }) {
    await ready(page, open);
    const away = page.getByRole("link", { name: "Go far" });
    await away.click();
    await button(asked(page), "Stay here").click();
    await asked(page).waitFor({ state: "detached" });
    await is(() => page.locator("main h1").textContent(), "Recovery");
    await away.click();
    await button(asked(page), "Leave without them").click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
  },
  async "whoever kept the codes can leave without a question"({ page, open }) {
    await ready(page, open);
    await kept(page).check();
    await is(() => page.locator("#kept").textContent(), "true");
    await page.getByRole("link", { name: "Go far" }).click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
  },
  async "closing the page asks only while the codes are not kept"({ page, open }) {
    await ready(page, open);
    await is(holds(page), true);
    await kept(page).check();
    await is(holds(page), false);
  },
  async "new codes are not kept yet"({ page, open }) {
    await ready(page, open);
    await kept(page).check();
    await page.locator("#new").click();
    await page.getByText("third-anchor").waitFor();
    await is(() => page.locator("#kept").textContent(), "false");
    await is(() => kept(page).isChecked(), false);
  },
  async "recovery codes leave no trace"({ page, open }) {
    await ready(page, open);
    const clean = async (when) => {
      assert.ok(!(await keptBy(page)).includes("anchor"), `A code is kept ${when}`);
    };
    await clean("while it is shown");
    await kept(page).check();
    await page.getByRole("link", { name: "Go far" }).click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
    await clean("after leaving");
    const all = await page.evaluate(() => document.documentElement.outerHTML);
    assert.ok(!all.includes("anchor"), "A code is still in the page");
  },
};
