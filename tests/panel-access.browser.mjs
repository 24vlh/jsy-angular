import assert from "node:assert/strict";

const account = "Account";
const field = (page, name) => page.getByLabel(name, { exact: true });
const practice = (page) => field(page, "Practice code");
const code = (page) => page.locator("#challenge strong").innerText();
const change = (page, name, value) =>
  page.getByRole("combobox", { name, exact: true }).selectOption(value);
const credential = async (page) => practice(page).fill(await code(page));
const device = (page, name) => page.getByRole("listitem").filter({ hasText: name });
const signIn = "Sign in";
const check = "Check session";
const laptop = "End session: Studio laptop";
const tablet = "End session: Field tablet";
const refresh = "Refresh sessions";
const revoke = "End session";
const scenario = "Simulated reply to End session";

export async function accessChecks(tools) {
  const { open, button, click, entry, go, follow, text, dialog, installed, fits } = tools;
  async function noWorkspace(page) {
    assert.equal(
      await page.locator("panel-workspace,jsy-metric,jsy-code-block,jsy-live-log").count(),
      0,
    );
    assert.equal(await entry(page, account).count(), 0);
  }
  async function access(page, reply) {
    await change(page, "Simulated sign-in reply", reply);
    await credential(page);
    await click(page, signIn);
    await button(page, check).waitFor();
    await noWorkspace(page);
    assert.equal(await page.locator("input").count(), 0);
  }
  async function pending(page) {
    await page.getByText(/Verification required/).waitFor();
    assert.equal(await page.locator("jsy-review").count(), 0);
    assert.equal(await page.getByText("Ended", { exact: true }).count(), 0);
  }
  const login = await open({ start: "signin", clock: true });
  await noWorkspace(login);
  const alias = field(login, "Practice account");
  await alias.fill("Other");
  await credential(login);
  await click(login, signIn);
  await alias.and(login.locator(":focus")).waitFor();
  assert.equal(await practice(login).inputValue(), "");
  await alias.fill("Operator");
  await practice(login).fill("a");
  await click(login, signIn);
  await practice(login).and(login.locator(":focus")).waitFor();
  await text(login, "Requests sent · 0");
  for (let i = 0; i < 2; i++) {
    await practice(login).fill("0000");
    await click(login, signIn);
    await text(login, `Requests sent · ${i + 1}`);
    assert.equal(await practice(login).inputValue(), "");
  }
  assert.ok(await button(login, signIn).isDisabled());
  await login.reload();
  await text(login, "Requests sent · 2");
  assert.ok(await button(login, signIn).isDisabled());
  await login.clock.fastForward(11000);
  await change(login, "Simulated sign-in reply", "lost");
  const marker = await code(login);
  await practice(login).fill(marker);
  await login.locator("form").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await text(login, "Requests sent · 3");
  await login.getByText(/sign-in reply was lost/).waitFor();
  await noWorkspace(login);
  assert.equal(
    await login.evaluate((value) => JSON.stringify(sessionStorage).includes(value), marker),
    false,
  );
  assert.equal(await login.locator("input").count(), 0);
  await login.reload();
  await text(login, "Requests sent · 3");
  await noWorkspace(login);
  await click(login, check);
  await entry(login, account).waitFor();
  await login.locator("h2:focus").waitFor();
  await text(login, "Access verified");
  await login.close();

  const denied = await open({ start: "signin" });
  await access(denied, "absent");
  await click(denied, check);
  await denied.getByText(/No session was created/).waitFor();
  await noWorkspace(denied);
  await access(denied, "mismatch");
  await click(denied, check);
  await denied.getByText(/different account/).waitFor();
  await noWorkspace(denied);
  await denied.evaluate(() => sessionStorage.setItem("access-simulation-v1", "{}"));
  await denied.reload();
  await denied.getByRole("alert").waitFor();
  await noWorkspace(denied);
  await denied.close();

  const page = await open();
  await go(page, account);
  await fits(page);
  assert.equal(await device(page, "This tab").locator("jsy-review").count(), 0);
  for (const name of ["Gateway administrator", "Identity provider", "Service administrator"])
    await text(page, name);
  // Nothing here asks for a secret, and every link stays inside the panel.
  assert.equal(await page.locator("panel-account").locator("input, jsy-code-block").count(), 0);
  assert.equal(await page.locator('a:not([href*="#"])').count(), 0);
  await follow(page, "Inspect client services");
  await button(page, "Check Directory").waitFor();
  await button(page, "Check Relay").waitFor();
  await go(page, "Overview");
  await go(page, account);
  await click(page, laptop);
  await dialog(page).waitFor();
  assert.match(await dialog(page).innerText(), /Studio laptop · S-21 · Harbour gateway/);
  await page.keyboard.press("Escape");
  await dialog(page).waitFor({ state: "hidden" });
  await click(page, laptop);
  await click(page, revoke);
  await pending(page);
  await page.getByText(/Request received/).waitFor();
  await click(page, refresh);
  await text(device(page, "Studio laptop"), "Ended");
  await text(device(page, "Field tablet"), "Active");
  await change(page, scenario, "unchanged");
  await click(page, tablet);
  await click(page, revoke);
  await pending(page);
  await page.getByText(/reply was lost/).waitFor();
  await page.reload();
  await pending(page);
  await go(page, "Overview");
  await text(page, "A session change needs verification.");
  await follow(page, "Check sessions");
  await pending(page);
  await click(page, refresh);
  await page
    .getByText(/Field tablet is still active/)
    .first()
    .waitFor();
  await change(page, scenario, "expired");
  await click(page, tablet);
  await click(page, revoke);
  await pending(page);
  await click(page, refresh);
  await text(device(page, "Field tablet"), "Expired");
  await page
    .getByText(/had already expired by itself/)
    .first()
    .waitFor();
  await click(page, "Sign out");
  await dialog(page).waitFor();
  await page.locator("dialog[open] button:focus").waitFor();
  assert.ok(
    await button(page, "Stay signed in").evaluate((node) => node === document.activeElement),
  );
  await page.keyboard.press("Escape");
  await dialog(page).waitFor({ state: "hidden" });
  assert.ok(await button(page, "Sign out").evaluate((node) => node === document.activeElement));
  await click(page, "Sign out");
  await click(page, "Sign out of this tab");
  await button(page, signIn).waitFor();
  await noWorkspace(page);
  await page.reload();
  await button(page, signIn).waitFor();
  await noWorkspace(page);
  await access(page, "received");
  await click(page, check);
  await go(page, account);
  await text(device(page, "Studio laptop"), "Ended");
  await text(device(page, "Field tablet"), "Expired");
  await page.close();

  const stale = await open({ clock: true });
  await go(stale, account);
  await click(stale, laptop);
  await dialog(stale).waitFor();
  await stale.clock.fastForward(91000);
  await dialog(stale).getByRole("alert").waitFor();
  assert.ok(await button(stale, revoke).isDisabled());
  await click(dialog(stale), "Cancel");
  await click(stale, refresh);
  await text(device(stale, "Studio laptop"), "Active");
  await stale.evaluate(() => sessionStorage.setItem("session-list-simulation-v1", "{}"));
  await stale.reload();
  await go(stale, account);
  await stale.getByRole("alert").waitFor();
  assert.equal(await stale.locator("jsy-review").count(), 0);
  await stale.close();

  const touch = await open({
    start: "signin",
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await button(touch, signIn).waitFor();
  await fits(touch);
  await credential(touch);
  await button(touch, signIn).tap();
  await button(touch, check).tap();
  await entry(touch, account).tap();
  await fits(touch);
  await change(touch, scenario, "lost");
  await button(touch, tablet).tap();
  await dialog(touch).waitFor();
  await touch.evaluate(() => (document.body.dataset.jsyScale = "200"));
  await fits(touch);
  await button(touch, revoke).tap();
  await pending(touch);
  await touch.evaluate(() => (document.body.dataset.jsyScale = "100"));
  await button(touch, refresh).tap();
  await text(device(touch, "Field tablet"), "Ended");
  await fits(touch);
  await touch.close();

  const audit = await open({ start: "signin", build: "panel-pilot-audit" });
  assert.ok(await installed(practice(audit), "input", "JsyFieldControl"));
  assert.ok(await installed(practice(audit), "jsy-field", "JsyField"));
  await credential(audit);
  await click(audit, signIn);
  await click(audit, check);
  await go(audit, account);
  await click(audit, laptop);
  assert.ok(await installed(button(audit, revoke), "jsy-review", "JsyReview"));
  await click(dialog(audit), "Cancel");
  await click(audit, "Sign out");
  assert.ok(await installed(button(audit, "Stay signed in"), "dialog", "JsyDialog"));
  await audit.close();
}
