import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const inView = (link) =>
  link.evaluate((el) => {
    const box = el.closest("li").getBoundingClientRect();
    const track = el.closest("ul").getBoundingClientRect();
    return box.left >= track.left - 2 && box.right <= track.right + 2;
  });

export async function carouselFlow(page) {
  const films = page.locator("film-programme");
  const track = films.locator("ul");
  const first = films.getByRole("link", { name: "First light" });
  const position = films.locator("output");
  await position.filter({ hasText: /^1–[234] of 5$/ }).waitFor();
  const original = await first.elementHandle();
  await button(films, "Earlier").press("Space");
  await films.locator('ul[aria-busy="true"]').waitFor();
  await first.focus();
  await films.locator("li").nth(5).waitFor();
  await position.filter({ hasText: /^2–[345] of 6$/ }).waitFor();
  assert.ok(await original.evaluate((el) => el === document.activeElement));
  assert.ok(await inView(first));

  await track.press("End");
  const more = button(films, "More films");
  await more.press("Space");
  await films.locator('ul[aria-busy="true"]').waitFor();
  await more.press("Enter");
  await films.locator("li").nth(7).waitFor();
  await films.locator('button[aria-label="Next film"]:focus').waitFor();
  await position.filter({ hasText: /6 of 8$/ }).waitFor();
  await page.keyboard.press("Space");
  await position.filter({ hasText: /7 of 8$/ }).waitFor();

  // Freeze a swipe with only part of the final item in view.
  await track.evaluate((el) => {
    el.style.scrollSnapType = "none";
    el.scrollLeft = el.scrollWidth - el.clientWidth - el.lastElementChild.clientWidth / 2;
  });
  await position.filter({ hasText: /8 of 8$/ }).waitFor();
  const last = films.getByRole("link", { name: "Afterglow" });
  assert.ok(!(await inView(last)));
  await button(films, "Next film").press("Enter");
  await films.locator('button[aria-label="Next film"][aria-disabled="true"]:focus').waitFor();
  assert.ok(await inView(last));
  await track.evaluate((el) => el.style.removeProperty("scroll-snap-type"));
  await track.focus();
  await page.setViewportSize({ width: 390, height: 844 });
  await films.getByText("8 of 8", { exact: true }).waitFor();
  assert.ok(await inView(last));
  await track.press("Home");
  await films.getByText("1 of 8", { exact: true }).waitFor();
  await track.press("ArrowRight");
  await films.getByText("2 of 8", { exact: true }).waitFor();
  assert.ok(await inView(first));
  await track.press("End");
  await last.press("Enter");
  await films.locator("#film-dusk").waitFor();
  assert.equal(new URL(page.url()).hash, "#film-dusk");
  await page.reload();
  await films.locator("#film-dusk").waitFor();
  await films.getByText("7 of 7", { exact: true }).waitFor();
  assert.ok(await inView(last));

  const art = page.locator("studio-prints");
  await art.getByText("3 / 5", { exact: true }).waitFor();
  const chosen = art.getByRole("link", { name: /Download Lagoon/ });
  assert.ok(await inView(chosen));
  const pending = page.waitForEvent("download");
  await chosen.click();
  const file = await pending;
  assert.equal(file.suggestedFilename(), "lagoon.svg");
  assert.equal(await file.failure(), null);
}

export async function carouselEvents(page) {
  for (const tag of ["film-programme", "sky-stories", "studio-prints"]) {
    assert.ok(
      await page.locator(`${tag} .jsy-carousel`).evaluate((el) => {
        const component = window.ng.getComponent(el);
        const templates = component.items();
        return (
          templates.length === 5 &&
          templates.every((item) => item instanceof window.installedDirectives.JsyCarouselItem)
        );
      }),
    );
  }
  const films = page.locator("film-programme");
  const track = films.locator("ul");
  await films.locator(".jsy-carousel").evaluate((el) => {
    const owner = window.ng.getComponent(el);
    window.ranges = [];
    window.edges = [];
    owner.rangeChanged.subscribe((range) => window.ranges.push(range));
    owner.moreRequested.subscribe((edge) => window.edges.push(edge));
  });
  await track.press("End");
  await track.press("ArrowRight");
  assert.deepEqual(await page.evaluate(() => window.edges), []);
  assert.deepEqual(await page.evaluate(() => window.ranges), [{ first: 3, last: 5, total: 5 }]);
  await button(films, "More films").press("Space");
  await films.locator('ul[aria-busy="true"]').waitFor();
  await page.keyboard.press("Enter");
  await films.locator("li").nth(6).waitFor();
  assert.deepEqual(await page.evaluate(() => window.edges), ["after"]);
  await track.press("Home");
  await button(films, "Earlier").press("Space");
  await films.locator("li").nth(7).waitFor();
  assert.deepEqual(await page.evaluate(() => window.edges), ["after", "before"]);
  await films.evaluate((el) => {
    const programme = window.ng.getComponent(el).programme;
    programme.end.set(2);
    programme.later = () => false;
  });
  await films.locator(".jsy-carousel__controls").waitFor({ state: "hidden" });
  await films.locator("ul:focus").waitFor();
  assert.deepEqual(await page.evaluate(() => window.ranges.at(-1)), {
    first: 1,
    last: 2,
    total: 2,
  });
  await films.evaluate((el) => window.ng.getComponent(el).programme.end.set(0));
  await films.locator("li").first().waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.ranges.at(-1)), {
    first: 0,
    last: 0,
    total: 0,
  });
}

export async function touchCarousel(page) {
  const films = page.locator("film-programme");
  const track = films.locator("ul");
  await button(films, "Next film").tap();
  await films.getByText("2 of 5", { exact: true }).waitFor();
  await track.press("ArrowRight");
  await films.getByText("1 of 5", { exact: true }).waitFor();
  await track.press("ArrowLeft");
  await films.getByText("2 of 5", { exact: true }).waitFor();
  await track.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = await track.boundingBox();
  const session = await page.context().newCDPSession(page);
  try {
    const send = (type, fraction) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: fraction
          ? [{ x: box.x + fraction * box.width, y: box.y + box.height / 2 }]
          : [],
      });
    await track.evaluate((el) => {
      el.addEventListener(
        "scrollend",
        () => {
          el.dataset.settled = "true";
        },
        { once: true },
      );
    });
    await send("touchStart", 0.1);
    for (const fraction of [0.25, 0.45, 0.65, 0.9]) await send("touchMove", fraction);
    await send("touchEnd");
    await page.waitForFunction(() => {
      const track = document.querySelector("film-programme ul");
      return track.dataset.settled && track.scrollLeft < -1.5 * track.clientWidth;
    });
  } finally {
    await session.detach();
  }
  await track.press("Home");
  await films.getByText("1 of 5", { exact: true }).waitFor();
  assert.ok(await inView(films.locator("a").first()));
  assert.equal(new URL(page.url()).hash, "");
}
