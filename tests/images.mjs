import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const ready = async (viewer, title) => {
  await viewer.getByText(title, { exact: true }).waitFor();
  await viewer.locator("section:not([aria-busy]) img").waitFor();
  assert.ok(await viewer.locator("img").evaluate((el) => el.complete && el.naturalWidth > 0));
};

export async function imagesFlow(page) {
  const group = page.locator("harbour-prints");
  const links = group.locator(".jsy-media__expand");
  const frames = group.locator(".jsy-media");
  const viewer = group.getByRole("dialog", { name: "Harbour prints" });
  await page.mouse.move(0, 0);
  assert.equal(await links.count(), 3);
  assert.equal(await group.locator("dialog img").count(), 0);
  assert.deepEqual(
    await links.evaluateAll((all) =>
      all.map((el) => [getComputedStyle(el).cursor, getComputedStyle(el).opacity]),
    ),
    [
      ["zoom-in", "1"],
      ["pointer", "0"],
      ["pointer", "1"],
    ],
  );
  assert.equal(await links.first().locator("svg:visible").count(), 0);
  assert.ok(await links.nth(1).locator("[data-arrows]").isVisible());
  assert.ok(await links.nth(1).locator("[data-magnifier]").isHidden());
  assert.ok(await links.last().locator("[data-magnifier]").isVisible());
  assert.ok(await links.last().locator("[data-arrows]").isHidden());
  for (const index of [1, 2]) {
    const image = frames.nth(index).locator("img");
    await image.hover();
    assert.notEqual(await image.evaluate((el) => getComputedStyle(el).cursor), "zoom-in");
    assert.equal(await links.nth(index).evaluate((el) => getComputedStyle(el).opacity), "1");
    await image.click();
    assert.ok(await viewer.isHidden());
  }
  await links.first().click();
  await ready(viewer, "The night watch");
  await button(viewer, "Close viewer").click();
  await group.locator("a:focus").waitFor();
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  const opener = links.nth(1);
  assert.equal(
    await opener.evaluate((el) => el.matches(":focus-visible") && getComputedStyle(el).opacity),
    "1",
  );
  await page.keyboard.press("Enter");
  await ready(viewer, "Against the wind");
  assert.ok(await button(viewer, "Close viewer").evaluate((el) => el.matches(":focus")));
  assert.equal(
    await viewer.locator("img").getAttribute("alt"),
    await frames.nth(1).locator("img").getAttribute("alt"),
  );
  await page.keyboard.press("ArrowRight");
  await ready(viewer, "Evening crossing");
  await button(viewer, "Next image").press("Enter");
  assert.equal(await button(viewer, "Next image").getAttribute("aria-disabled"), "true");
  await page.keyboard.press("Home");
  await ready(viewer, "The night watch");
  await page.keyboard.press("End");
  await ready(viewer, "Evening crossing");
  await button(viewer, "Previous image").click();
  await ready(viewer, "Against the wind");

  await button(viewer, "Full detail").click();
  const stage = viewer.locator("section");
  await viewer.locator("section:focus").waitFor();
  const box = await stage.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const start = await stage.evaluate((el) => el.scrollLeft);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 30, { steps: 4 });
  await page.mouse.up();
  assert.ok((await stage.evaluate((el) => el.scrollLeft)) > start);
  await page.keyboard.press("ArrowLeft");
  await ready(viewer, "Against the wind");
  await button(viewer, "Next image").click();
  await ready(viewer, "Evening crossing");
  assert.equal(await stage.evaluate((el) => el.scrollLeft + el.scrollTop), 0);
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "hidden" });
  await group.locator("a:focus").waitFor();
  assert.ok(await opener.evaluate((el) => el.matches(":focus")));
  assert.equal(await group.locator("dialog img").count(), 0);

  const proof = page.locator("proof-copy");
  await proof.locator("a").click();
  const failed = proof.locator("dialog");
  await button(failed, "Retry image").waitFor();
  assert.match(await failed.locator("p").innerText(), /Image unavailable.*coral sun/);
  assert.equal(await failed.getByRole("button").count(), 2);
  await button(failed, "Retry image").click();
  await ready(failed, "Festival cover");
  assert.ok(await button(failed, "Close viewer").evaluate((el) => el.matches(":focus")));
  await page.keyboard.press("Escape");
  await proof.locator("a:focus").waitFor();

  // An unsupported modal leaves the browser in charge of the original link.
  await group.locator("dialog").evaluate((el) => {
    el.showModal = undefined;
  });
  await links.first().press("Enter");
  await page.waitForURL(/^blob:/);
  assert.equal(await page.evaluate(() => document.contentType), "image/svg+xml");
}

export async function imageEvents(page, expectOwner) {
  const group = page.locator("harbour-prints");
  const viewer = group.locator("dialog");
  const links = group.locator("a");
  await group.locator("jsy-image-viewer").evaluate((el) => {
    window.viewerEvents = [];
    for (const name of ["openRequested", "currentChanged", "closeRequested"])
      window.ng
        .getComponent(el)
        [name].subscribe((value) => window.viewerEvents.push([name, value]));
  });
  const slow = "**/delayed-original.svg";
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(slow, async (route) => {
    await held;
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
    });
  });
  await group.evaluate((el) => {
    const host = window.ng.getComponent(el);
    window.originalPrints = host.prints;
    host.prints = host.prints.map((image, i) =>
      i === 0 ? { ...image, src: "/delayed-original.svg" } : image,
    );
    window.ng.applyChanges(host);
  });
  const delayed = page.waitForRequest(slow);
  await links.first().press("Enter");
  await delayed;
  await viewer.locator('section[aria-busy="true"]').waitFor();
  const old = await viewer.locator("img").elementHandle();
  await page.keyboard.press("ArrowRight");
  await ready(viewer, "Against the wind");
  release();
  await old.evaluate((el) => {
    el.dispatchEvent(new Event("error"));
    el.dispatchEvent(new Event("load"));
  });
  await ready(viewer, "Against the wind");
  await group.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.prints = [...window.originalPrints].reverse();
    window.ng.applyChanges(host);
  });
  await button(viewer, "Next image").click();
  await ready(viewer, "The night watch");
  await button(viewer, "Close viewer").click();
  await group.locator('a[aria-label="Enlarge The night watch"]:focus').waitFor();
  // Reopen before a queued native close event from the previous visit.
  await links.first().press("Enter");
  await ready(viewer, "Evening crossing");
  await viewer.evaluate((el) => el.dispatchEvent(new Event("close")));
  await ready(viewer, "Evening crossing");
  await page.keyboard.press("Escape");
  await group.locator("a:focus").waitFor();
  assert.deepEqual(await page.evaluate(() => window.viewerEvents), [
    ["openRequested", "light"],
    ["currentChanged", "sail"],
    ["currentChanged", "light"],
    ["closeRequested", "button"],
    ["openRequested", "arch"],
    ["closeRequested", "cancel"],
  ]);
  const proof = page.locator("proof-copy");
  await proof.locator("a").click();
  const retry = button(proof, "Retry image");
  await expectOwner(retry, "JsyButton");
  await retry.click();
  await ready(proof.locator("dialog"), "Festival cover");
  await proof.evaluate((el) => window.ng.getComponent(el).proofs.set([]));
  await proof.locator("dialog").waitFor({ state: "hidden" });
  assert.equal(await proof.locator("dialog img").count(), 0);
}

export async function touchImages(page) {
  const group = page.locator("harbour-prints");
  const links = group.locator("a");
  assert.deepEqual(
    await links.evaluateAll((all) =>
      all.map(
        (el) =>
          getComputedStyle(el).opacity === "1" &&
          [...el.querySelectorAll("svg")].filter((svg) => svg.getClientRects().length).length === 1,
      ),
    ),
    [true, true, true],
  );
  await group
    .locator(".jsy-media img")
    .first()
    .tap({ position: { x: 10, y: 10 } });
  const viewer = group.locator("dialog");
  assert.ok(await viewer.isHidden());
  await links.first().tap();
  await ready(viewer, "The night watch");
  await page.keyboard.press("ArrowLeft");
  await ready(viewer, "Against the wind");
  const stage = viewer.locator("section");
  const box = await stage.boundingBox();
  const session = await page.context().newCDPSession(page);
  try {
    const send = (type, fraction) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: fraction
          ? [{ x: box.x + box.width * fraction, y: box.y + box.height / 2 }]
          : [],
      });
    for (const end of ["touchCancel", "touchEnd"]) {
      await send("touchStart", 0.15);
      // Let the finger settle before lifting so the next tap is not consumed by a fling.
      for (const point of [0.35, 0.55, 0.75, 0.84, 0.85, 0.85]) {
        await send("touchMove", point);
        await page.evaluate(() => new Promise(requestAnimationFrame));
      }
      await send(end);
      await ready(viewer, end === "touchCancel" ? "Against the wind" : "Evening crossing");
    }
  } finally {
    await session.detach();
  }
  await button(viewer, "Full detail").tap();
  await viewer.locator("section:focus").waitFor();
  assert.ok(await stage.evaluate((el) => el.scrollLeft < 0 && el.scrollTop > 0));
  await button(viewer, "Fit image").tap();
  await button(viewer, "Previous image").tap();
  await ready(viewer, "Against the wind");
  await button(viewer, "Close viewer").tap();
  await group.locator("a:focus").waitFor();
  assert.ok(await links.first().evaluate((el) => el.matches(":focus")));
}
