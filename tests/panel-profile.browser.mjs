import assert from "node:assert/strict";

const field = (page, name) => page.getByLabel(name, { exact: true });
const focused = (page, name) => field(page, name).and(page.locator(":focus")).waitFor();
const choose = (page, name, value) =>
  page.getByRole("combobox", { name, exact: true }).selectOption(value);
const edit = (role) => `Edit profile from ${role}`;
const listing = (page) => page.locator("jsy-code-block code");
const copy = "Copy Client settings · JSON";
const roles = ["Directory", "Relay"];

export async function profileChecks(tools) {
  const { open, button, click, go, follow, text, dialog, installed, fits } = tools;
  async function start(options = {}) {
    const page = await open(options);
    await go(page, "Client profile");
    await listing(page).waitFor();
    return page;
  }
  async function simulate(page, role, condition) {
    await click(page, "Simulation controls");
    await choose(page, "Service role", role);
    await choose(page, "Role report", condition);
    await click(page, "Read role report");
    await dialog(page).waitFor({ state: "hidden" });
  }
  async function hidden(page) {
    assert.equal(await page.locator("jsy-code-block").count(), 0);
    assert.equal(await button(page, copy).count(), 0);
  }
  async function check(page, role) {
    await click(page, `Check ${role}`);
    await page
      .getByRole("region", { name: role, exact: true })
      .getByText("Verified", { exact: true })
      .waitFor();
  }
  const value = async (page) => JSON.parse(await listing(page).textContent());

  // Exercise the same plan from both roles. There is only one draft and both
  // reviews must name both services, their disruption and the same changes.
  const page = await start();
  const marker = "test-only-credential";
  let expected;
  for (const role of roles) {
    await click(page, edit(role));
    await field(page, "Relay port").fill("4100");
    await click(page, "Continue");
    await focused(page, "Relay port");
    assert.equal(await field(page, "Relay port").getAttribute("aria-invalid"), "true");
    await field(page, "Relay port").fill("4400");
    await field(page, "Replacement passphrase").fill("a");
    await click(page, "Continue");
    await focused(page, "Replacement passphrase");
    await field(page, "Replacement passphrase").fill(marker);
    await click(page, "Continue");
    await field(page, "Client label").fill("");
    assert.equal(await field(page, "Replacement passphrase").inputValue(), "");
    await choose(page, "Reachability", "public");
    await field(page, "Public host").fill("other.invalid");
    assert.ok(await button(page, "Review profile").isDisabled());
    await field(page, "Public host").fill("coast.example");
    await click(page, "Review profile");
    await dialog(page).waitFor();
    const review = await dialog(page).innerText();
    assert.match(review, /Directory and Relay/);
    assert.match(review, /both services reload/);
    assert.match(review, /Replace/);
    assert.ok(!review.includes(marker));
    assert.equal(
      await page.evaluate((token) => JSON.stringify(sessionStorage).includes(token), marker),
      false,
    );
    if (expected) assert.equal(review, expected);
    else {
      expected = review;
      await page.keyboard.press("Escape");
      await click(page, "Cancel edit");
      await page.locator("button:focus").waitFor();
      assert.equal(
        await button(page, edit(role)).evaluate((node) => node === document.activeElement),
        true,
      );
    }
  }
  await click(page, "Apply to both services");
  await text(page, "Profile saved. Verify both services.");
  await hidden(page);
  await go(page, "Overview");
  await text(page, "Check Directory and Relay before the next change.");
  assert.ok(await button(page, "Review restart").isDisabled());
  assert.ok(await button(page, "Review update").isDisabled());
  assert.ok(!(await page.locator("body").innerText()).includes(marker));
  await follow(page, "Verify profile");
  await check(page, "Directory");
  await hidden(page);
  await page.reload();
  await text(page, "1 of 2 verified");
  await hidden(page);
  await simulate(page, "Relay", "drift");
  await text(page, "Different revision");
  await hidden(page);
  await check(page, "Relay");
  await listing(page).waitFor();
  assert.deepEqual(await value(page), {
    access: "public",
    directory: "coast.example:4100",
    relay: "coast.example:4400",
  });
  assert.equal(
    await page.evaluate((token) => JSON.stringify(sessionStorage).includes(token), marker),
    false,
  );

  await click(page, edit("Directory"));
  await field(page, "Relay port").fill("");
  await click(page, "Continue");
  await choose(page, "Reachability", "local");
  assert.equal(await field(page, "Public host").count(), 0);
  await choose(page, "Reachability", "public");
  assert.equal(await field(page, "Public host").inputValue(), "");
  await choose(page, "Reachability", "local");
  await click(page, "Review profile");
  await dialog(page).waitFor();
  assert.doesNotMatch(
    await dialog(page).innerText(),
    /coast.example|Public host|Service passphrase/,
  );
  await click(page, "Apply to both services");
  await check(page, "Relay");
  await hidden(page);
  await check(page, "Directory");
  await listing(page).waitFor();
  assert.deepEqual(await value(page), {
    access: "local",
    directory: "gw-07.example:4100",
    relay: "gw-07.example:4101",
  });
  assert.equal(
    await page.evaluate(() => JSON.stringify(sessionStorage).includes("coast.example")),
    false,
  );
  await page.close();

  const faults = await start();
  for (const role of roles) {
    for (const [condition, reason] of Object.entries({
      stopped: "Stopped",
      pending: "Pending",
      stale: "Stale",
      drift: "Different revision",
      invalid: "Invalid settings",
    })) {
      await simulate(faults, role, condition);
      await text(faults, "The client settings appear after the checks");
      await hidden(faults);
      const card = faults.getByRole("region", { name: role, exact: true });
      await card.getByText(reason, { exact: true }).waitFor();
      await check(faults, role);
      await listing(faults).waitFor();
    }
  }
  await faults.close();

  const clipboard = await start({ clock: true });
  // No test data leaves the page. Exercise success, denial and late completion.
  await clipboard.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await click(clipboard, copy);
  await text(clipboard, "Client settings · JSON copied");
  assert.equal(
    await clipboard.evaluate(() => window.copied),
    await listing(clipboard).textContent(),
  );
  await clipboard.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error("Denied");
    };
  });
  await click(clipboard, copy);
  await text(clipboard, "Selected. Press Ctrl+C to copy.");
  assert.equal(
    // Firefox gives a selection the line ends of the system.
    (await clipboard.evaluate(() => getSelection().toString())).replaceAll("\r\n", "\n"),
    await listing(clipboard).textContent(),
  );
  // Keep the keyboard selection while advancing the wall clock without a render.
  assert.deepEqual(
    await clipboard.evaluate(() => {
      const copy = () => document.dispatchEvent(new Event("copy", { cancelable: true }));
      const now = Date.now;
      try {
        const permitted = copy();
        Date.now = () => now() + 61_000;
        return [permitted, copy()];
      } finally {
        Date.now = now;
      }
    }),
    [true, false],
  );
  await clipboard.evaluate(() => {
    navigator.clipboard.writeText = () =>
      new Promise((resolve) => {
        window.finishCopy = resolve;
      });
  });
  await click(clipboard, copy);
  await simulate(clipboard, "Relay", "stale");
  await hidden(clipboard);
  await check(clipboard, "Relay");
  await listing(clipboard).waitFor();
  await clipboard.evaluate(() => window.finishCopy());
  await clipboard.clock.fastForward(1000);
  assert.equal(await clipboard.locator("jsy-code-block output").innerText(), "");
  await click(clipboard, edit("Relay"));
  await field(clipboard, "Directory port").fill("5400");
  await click(clipboard, "Continue");
  await click(clipboard, "Review profile");
  await dialog(clipboard).waitFor();
  await clipboard.clock.fastForward(61000);
  await dialog(clipboard).getByRole("alert").waitFor();
  assert.ok(await button(clipboard, "Apply to both services").isDisabled());
  await click(clipboard, "Keep editing");
  await click(clipboard, "Check Directory · Stale");
  await click(clipboard, "Check Relay · Stale");
  await click(clipboard, "Review profile");
  await dialog(clipboard).getByText("5400").waitFor();
  await clipboard.close();

  const mobile = await start({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await fits(mobile);
  await button(mobile, edit("Relay")).tap();
  await field(mobile, "Relay port").fill("4412");
  await button(mobile, "Continue").tap();
  await button(mobile, "Review profile").tap();
  await dialog(mobile).waitFor();
  await fits(mobile);
  await button(mobile, "Apply to both services").tap();
  await check(mobile, "Directory");
  await check(mobile, "Relay");
  await fits(mobile);
  await mobile.close();

  const audit = await start({ build: "panel-pilot-audit" });
  assert.ok(await installed(button(audit, copy), "jsy-code-block", "JsyCodeBlock"));
  await click(audit, edit("Directory"));
  const port = field(audit, "Relay port");
  for (const [selector, type] of [
    ["form", "JsyGuidedForm"],
    ["section", "JsyFormStep"],
    ["jsy-field", "JsyField"],
    ["input", "JsyFieldControl"],
  ]) {
    assert.ok(await installed(port, selector, type));
  }
  await port.fill("4500");
  await click(audit, "Continue");
  await click(audit, "Review profile");
  assert.ok(await installed(button(audit, "Apply to both services"), "jsy-review", "JsyReview"));
  await audit.close();
}
