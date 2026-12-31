// The live log, measurements, results, reviews and code on /operations.
import assert from "node:assert/strict";
import { clipboard, copying, copyRights, drawn, is, newTab, resting } from "../../runner.mjs";
import { countSteps, steps, tooMuch, work } from "../../work.mjs";

const until = (page, check, argument) => page.waitForFunction(check, argument);
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focusedText = (page) =>
  page.evaluate(() => document.activeElement?.textContent?.trim().replace(/\s+/g, " "));

async function log({ page, open }) {
  await open("/operations");
  const part = page.locator("#log");
  const box = part.getByRole("log", { name: "Transfer log" });
  const lastLine = (text) =>
    until(
      page,
      (last) =>
        [...document.querySelectorAll("#log .jsy-log__entry")].at(-1)?.textContent.includes(last),
      text,
    );
  const visible = () =>
    box.evaluate((node) => {
      const area = node.getBoundingClientRect();
      return [...node.querySelectorAll(".jsy-log__entry")]
        .filter((row) => {
          const place = row.getBoundingClientRect();
          return place.top >= area.top - 1 && place.bottom <= area.bottom + 1;
        })
        .map((row) => row.querySelector("time").textContent);
    });
  return { part, box, lastLine, visible };
}

/** How long each frame of the next two seconds takes, the shortest first. */
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        const took = [];
        let last = performance.now();
        const end = last + 2000;
        const step = (now) => {
          took.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(step);
          else done(took.sort((a, b) => a - b));
        };
        requestAnimationFrame(step);
      }),
  );

/** Real times, by hand on a quiet computer: PARTS_TIMES=1. Another program would decide about them. */
const times = {
  async "the time that a busy log leaves for the person"(tools) {
    const { page } = tools;
    const { part } = await log(tools);
    await part.locator(".busy").click();
    // Fifty batches a second cost the same all the time, so a slow log shows it in every
    // measurement. The computer also does other things, so the quietest of three counts.
    const measured = [];
    for (let turn = 0; turn < 3; turn += 1) {
      const took = await frames(page);
      const usual = took[took.length >> 1];
      measured.push({ usual, pause: took.at(-1) - usual });
    }
    const said = JSON.stringify(measured);
    console.log("   usual frame and longest pause in ms:", said);
    assert.ok(Math.min(...measured.map(({ usual }) => usual)) < 100, `Slow frames: ${said}`);
    assert.ok(Math.min(...measured.map(({ pause }) => pause)) < 300, `A long pause: ${said}`);
  },
};

export const speed = {
  async "a busy log leaves the page free for the person"(tools) {
    const { page } = tools;
    await countSteps(page);
    const { part, lastLine } = await log(tools);
    await lastLine("Line 100000");
    const press = (name) => part.locator(name).evaluate((it) => it.click());
    const add = async () => {
      await press(".add");
      await drawn(page);
    };
    // About thirty lines are drawn. A new one may cost as much as these and never as much as the log.
    const limits = { changed: 200, styled: 600, steps: 30_000 };
    for (const lines of ["all lines", "only checks"]) {
      if (lines === "only checks") {
        await press(".filter");
        await drawn(page);
      }
      // The first line may still move the view to the end.
      await add();
      const { changed, styled } = await work(page, add);
      const done = { changed, styled, steps: (await steps(page, add)) ?? 0 };
      console.log(`   one more among 100,000, ${lines}:`, JSON.stringify(done));
      assert.deepEqual(tooMuch(done, limits), [], lines);
    }
    // Fifty batches a second, each with two lines.
    await press(".filter");
    const busy = await steps(page, async () => {
      await press(".busy");
      await until(page, () => {
        const last = [...document.querySelectorAll("#log .jsy-log__entry")].at(-1);
        return Number(last.textContent.match(/Line (\d+)/)[1]) >= 100_150;
      });
    });
    console.log("   steps for each batch of a busy log:", busy && Math.round(busy / 70));
    if (busy) assert.ok(busy / 70 < limits.steps, `${busy} steps for about 70 batches`);
  },
  ...(process.env.PARTS_TIMES ? times : {}),
};

export const checks = {
  async "the operations page from the server is taken over"({ page, open }) {
    await open("/operations");
    await is(async () => page.evaluate(() => document.querySelector("main h1").fromServer), true);
    const twice = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    assert.deepEqual(twice, []);
  },

  async "a log of 100,000 lines shows its end and follows new lines"(tools) {
    const { part, box, lastLine, visible } = await log(tools);
    assert.ok((await visible()).includes("T100000"));
    assert.ok((await box.locator(".jsy-log__entry").count()) < 150);
    await part.locator(".add").click();
    await lastLine("Line 100001");
    assert.ok((await visible()).includes("T100001"));
    await part.getByText("1 line is no longer kept").waitFor();
    // Then fifty batches a second.
    await part.locator(".busy").click();
    await is(async () => {
      const shown = (await visible()).map((time) => Number(time.slice(1)));
      return Math.max(...shown) > 100_050;
    }, true);
  },
  async "a log stands still for a reader and goes on at its end"(tools) {
    const { page } = tools;
    const { part, box, visible } = await log(tools);
    await box.hover();
    await page.mouse.wheel(0, -200);
    await button(part, "Follow again").waitFor();
    await until(page, () => {
      const node = document.querySelector("#log [role=log]");
      return node.scrollHeight - node.clientHeight - node.scrollTop > 150;
    });
    await resting(box);
    const before = await visible();
    await part.locator(".add").click();
    await part.locator(".add").click();
    await part.getByText("Paused, 2 new lines").waitFor();
    await is(async () => visible(), before);
    await box.hover();
    await page.mouse.wheel(0, 4000);
    await button(part, "Pause").waitFor();
    assert.ok((await visible()).includes("T100002"));
    // After the button the end of the log is no reason to go on.
    await button(part, "Pause").click();
    await part.locator(".add").click();
    await box.hover();
    await page.mouse.wheel(0, -100);
    await page.mouse.wheel(0, 400);
    await resting(box);
    await part.getByText("Paused, 1 new line").waitFor();
    await button(part, "Follow again").click();
    await button(part, "Pause").waitFor();
    assert.ok((await visible()).includes("T100003"));
  },
  async "the keyboard reaches the first line and every place between"(tools) {
    const { page } = tools;
    const { part, box, visible } = await log(tools);
    await box.focus();
    await page.keyboard.press("Home");
    await until(page, () =>
      [...document.querySelectorAll("#log time")].some((time) => time.textContent === "T1"),
    );
    assert.ok((await visible()).includes("T1"));
    await button(part, "Follow again").waitFor();
    await box.evaluate((node) => {
      node.scrollTop = node.scrollHeight / 2;
    });
    await until(page, () => {
      const time = document.querySelector("#log time")?.textContent;
      return Number(time?.slice(1)) > 40_000;
    });
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(120);
      const covered = await box.evaluate((node) => {
        const area = node.getBoundingClientRect();
        const rows = [...node.querySelectorAll(".jsy-log__entry")]
          .map((row) => row.getBoundingClientRect())
          .filter((place) => place.bottom > area.top + 2 && place.top < area.bottom - 2);
        return rows.length && rows[0].top <= area.top + 2 && rows.at(-1).bottom >= area.bottom - 2;
      });
      assert.ok(covered, "An empty place in the log");
      const times = (await visible()).map((time) => Number(time.slice(1)));
      assert.ok(times.every((time, index) => !index || time === times[index - 1] + 1));
    }
    assert.ok((await box.locator(".jsy-log__entry").count()) < 200);
  },
  async "a movement of the browser goes on while the log replaces its rows"(tools) {
    const { page } = tools;
    const { part, box, visible } = await log(tools);
    const move = (top) =>
      box.evaluate(
        (node, to) =>
          new Promise((done) => {
            node.addEventListener("scrollend", () => done(Math.round(node.scrollTop)), {
              once: true,
            });
            node.scrollTo({ top: to, behavior: "smooth" });
          }),
        top,
      );
    // One jump while the log follows shows the lines there, and it pauses.
    await box.evaluate((node) => {
      node.scrollTop = node.scrollHeight * 0.69;
    });
    await until(page, () => {
      const time = document.querySelector("#log time")?.textContent;
      return Number(time?.slice(1)) < 69_500;
    });
    await part.getByText("Paused", { exact: true }).waitFor();
    // Up through rows of different heights, first a little and then far.
    for (const way of [900, 2400, 6000, 30_000, 300_000]) {
      const to = await box.evaluate((node, less) => Math.round(node.scrollTop - less), way);
      const end = await move(to);
      assert.ok(Math.abs(end - to) < 2, `The way of ${way} ended at ${end} and not at ${to}`);
      await is(async () => (await visible()).length > 1, true);
      const times = (await visible()).map((time) => Number(time.slice(1)));
      assert.ok(times.every((time, index) => !index || time === times[index - 1] + 1));
    }
    // Page Up comes to the first line too, where no space is left that could give way.
    await box.evaluate((node) => {
      node.scrollTop = 5000;
    });
    await box.focus();
    for (let step = 0; step < 40 && !(await visible()).includes("T1"); step += 1) {
      await page.keyboard.press("PageUp");
      await page.waitForTimeout(150);
    }
    assert.ok((await visible()).includes("T1"));
    // Some of the last rows are higher too. End still reaches the last line, and the log goes on.
    await box.focus();
    await page.keyboard.press("End");
    await button(part, "Pause").waitFor();
    assert.ok((await visible()).includes("T100000"));
    // Paused with the button, it stays paused there.
    await button(part, "Pause").click();
    await box.focus();
    await page.keyboard.press("Home");
    await is(async () => (await visible()).includes("T1"), true);
    await page.keyboard.press("End");
    await is(async () => (await visible()).includes("T100000"), true);
    await button(part, "Follow again").waitFor();
  },
  async "a filter shows only its lines, and a new stream starts at one"(tools) {
    const { page } = tools;
    const { part, lastLine, visible } = await log(tools);
    await part.locator(".filter").click();
    await until(page, () =>
      [...document.querySelectorAll("#log time")].every((time) => time.textContent.endsWith("0")),
    );
    assert.ok((await visible()).includes("T100000"));
    await part.locator(".again").click();
    await part.getByText("No lines").waitFor();
    await part.locator(".filter").click();
    await lastLine("Line 5");
    await is(async () => part.locator(".jsy-log__entry").count(), 5);
  },
  async "ticked lines go to the review, also a range and hidden ones"(tools) {
    const { page } = tools;
    const { part, box } = await log(tools);
    const last = box.getByRole("checkbox", { name: "Select check Line 100000" });
    await last.click();
    await button(part, "Clear the selection and follow again").waitFor();
    await box
      .getByRole("checkbox", { name: "Select copy Line 99996" })
      .click({ modifiers: ["Shift"] });
    await button(part, "Review 5 selected").waitFor();
    // One Tab stop for all boxes, arrow keys between them.
    await is(async () => box.locator('input[tabindex="0"]').count(), 1);
    await page.keyboard.press("ArrowUp");
    assert.equal(
      await page.evaluate(() => document.activeElement.getAttribute("aria-label")),
      "Select copy Line 99995",
    );
    await part.locator(".filter").click();
    await button(part, "Review 5 selected, 4 not shown").click();
    await part.locator("output", { hasText: "5 Line 99996" }).waitFor();
    await button(part, "Clear the selection").click();
    await is(async () => focusedText(page), "Follow again");
    await is(async () => button(part, "Review 0 selected").isDisabled(), true);
  },

  async "a metric speaks when someone asked, not at every value"({ page, open }) {
    await open("/operations");
    const part = page.locator("#metrics");
    const space = part.locator("jsy-metric").first();
    const delay = part.locator("jsy-metric").nth(1);
    assert.match(await space.locator("dd").first().textContent(), /24\s*GB/);
    await part.locator(".space").click();
    await space.locator("dd", { hasText: "25" }).waitFor();
    await is(async () => space.getByRole("status").textContent(), "");
    assert.match(await delay.locator("dd").first().textContent(), /^\s*0\.3\s*s/);
    const refresh = delay.getByRole("button", { name: /^Refresh/ });
    await refresh.focus();
    await page.keyboard.press("Enter");
    await delay.getByRole("button", { name: /^Refreshing/ }).waitFor();
    assert.match(await focusedText(page), /^Refreshing/);
    await part.locator(".reply").click();
    await until(page, () =>
      document
        .querySelectorAll("#metrics jsy-metric")[1]
        .querySelector("[role=status]")
        .textContent.includes("0.5 s"),
    );
  },
  async "a value that grows old says that nobody knows why"({ page, open }) {
    await open("/operations");
    const part = page.locator("#metrics");
    const delay = part.locator("jsy-metric").nth(1);
    await delay.getByRole("button", { name: /^Refresh/ }).waitFor();
    await is(async () => delay.getByText("The reason is unknown").count(), 0);
    await part.locator(".lose").click();
    await delay.locator("dd").getByText("The reason is unknown", { exact: true }).waitFor();
    await is(
      async () => delay.getByRole("status").textContent(),
      "Delay · Quay. 0.3 s. Last known. The reason is unknown",
    );
  },
  async "a meter warns, turns critical and stays inside its scale"({ page, open }) {
    await open("/operations");
    const part = page.locator("#metrics");
    const meter = part.getByRole("meter", { name: "Disk" });
    const tone = (text) => part.locator(".tone", { hasText: text }).waitFor();
    await is(async () => meter.getAttribute("aria-valuetext"), "59%");
    await tone("none");
    await part.locator(".fill").click();
    await tone("warning");
    await part.locator(".fill").click();
    await tone("negative");
    await is(async () => meter.evaluate((node) => node.value), 256);
  },
  async "the days are one stop for the keyboard, from the newest back"({ page, open }) {
    await open("/operations");
    const days = page.getByRole("list", { name: "Copies in the last two weeks" });
    await page.getByText("12 of 13 days without a problem.").waitFor();
    await is(async () => days.locator('[tabindex="0"]').count(), 1);
    await days.locator('[tabindex="0"]').focus();
    await is(async () => focusedText(page), "May 14 Copied");
    await page.keyboard.press("ArrowLeft");
    await is(async () => focusedText(page), "May 13 Copied");
    await page.keyboard.press("Home");
    await is(async () => focusedText(page), "May 1 Copied");
    await page.keyboard.press("End");
    await is(async () => focusedText(page), "May 14 Copied");
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await page.keyboard.press("ArrowRight");
    await is(async () => focusedText(page), "May 13 Copied");
  },

  async "a chart follows the newest reading until someone chooses a time"({ page, open }) {
    await open("/operations");
    const part = page.locator("#trend");
    const caption = part.locator("figcaption");
    assert.match(await caption.textContent(), /Minute 5000/);
    await part.locator(".next").click();
    await caption.getByText("Minute 5001").waitFor();
    await is(async () => part.getByText("outside this period").count(), 0);
    const slider = part.getByRole("slider", { name: "Show the value at" });
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await caption.getByText("Minute 5000").waitFor();
    await part.locator("output", { hasText: "Minute 5000" }).waitFor();
    await part.locator(".next").click();
    await caption.getByText("Minute 5000").waitFor();
  },
  async "the value under the pointer survives a new reading"({ page, open }) {
    await open("/operations");
    const part = page.locator("#trend");
    const chart = part.locator(".jsy-trend__chart");
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    // The first move after scrolling can still meet the old place.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
    const caption = part.locator("figcaption");
    await caption.getByText("Value under the pointer").waitFor();
    const before = /Minute \d+/.exec(await caption.textContent())[0];
    await part.locator(".next").dispatchEvent("click");
    await page.waitForTimeout(100);
    assert.equal(/Minute \d+/.exec(await caption.textContent())[0], before);
  },
  async "the table of a chart is built when it opens, page by page"({ page, open }) {
    await open("/operations");
    const part = page.locator("#trend");
    await is(async () => part.locator("table").count(), 0);
    await part.locator("summary").click();
    const table = part.getByRole("table", { name: "Load" });
    await table.waitFor();
    await is(async () => table.locator("tbody tr").count(), 100);
    const last = table.getByRole("button", { name: "Minute 5000", exact: true });
    await is(async () => last.getAttribute("aria-pressed"), "true");
    await last.focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await part.locator("output", { hasText: "Minute 4999" }).waitFor();
    await button(part, "Previous").click();
    await table.getByRole("button", { name: "Minute 4900", exact: true }).waitFor();
    // The page on show is the choice of the reader.
    await part.locator(".next").click();
    await table.getByRole("button", { name: "Minute 4850", exact: true }).waitFor();
  },

  async "a result can be checked twice, and ticks survive another report"({ page, open }) {
    await open("/operations");
    const part = page.locator("#outcomes");
    await button(part, "Check Tide").click();
    await button(part, "Check Tide").click();
    await part.locator("output", { hasText: "tide 2" }).waitFor();
    await part.getByRole("checkbox", { name: "Select Wind" }).check();
    await part.locator(".report").click();
    await part.getByText("Report 2").waitFor();
    await is(async () => part.getByRole("checkbox", { name: "Select Wind" }).isChecked(), true);
    await button(part, "Try the selected ones again").click();
    await part.locator("output", { hasText: "retry wind" }).waitFor();
    await is(async () => focusedText(page), "Wind");
  },
  async "a refused change can be reviewed again"({ page, open }) {
    await open("/operations");
    const part = page.locator("#review");
    const opener = button(part, "Review the change");
    for (const round of [1, 2]) {
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "Review the change" });
      await dialog.getByText("5 min").waitFor();
      await button(dialog, "Confirm").click();
      await part.getByText("Sending").waitFor();
      await part.locator("output", { hasText: String(round) }).waitFor();
      await part.locator(".refuse").click();
    }
    await opener.focus();
    await page.keyboard.press("Enter");
    await until(page, () => document.querySelector("#review dialog[open]"));
    await page.keyboard.press("Escape");
    await until(page, () => !document.querySelector("#review dialog[open]"));
    await is(async () => focusedText(page), "Review the change");
    await is(async () => part.locator("output").textContent(), "2");
  },
  // The page had no time to draw the new facts. What shows and what gets approved still has to be true.
  async "a review pressed right after a change shows the new facts and never approves the old"({
    page,
    open,
  }) {
    await open("/operations");
    const part = page.locator("#review");
    const changeAnd = (words) =>
      page.evaluate((name) => {
        document.querySelector("#review .other").click();
        const buttons = [...document.querySelectorAll("#review jsy-review button")];
        buttons.find((one) => one.textContent.trim() === name).click();
      }, words);
    await changeAnd("Review the change");
    const dialog = page.getByRole("dialog", { name: "Review the change" });
    await dialog.getByText("4 min").waitFor();
    await is(async () => dialog.getByRole("alert").count(), 0);
    await is(async () => button(dialog, "Confirm").isEnabled(), true);
    await changeAnd("Confirm");
    await dialog.getByRole("alert").getByText("The facts changed while this was open.").waitFor();
    await is(async () => part.locator("output").textContent(), "0");
    await button(dialog, "Cancel").click();
    await button(part, "Review the change").click();
    await dialog.getByText("3 min").waitFor();
    await button(dialog, "Confirm").click();
    await part.locator("output", { hasText: "1" }).waitFor();
  },
  async "a finding opens, explains itself and gives the focus back"({ page, open }) {
    await open("/operations");
    const part = page.locator("#inspection");
    await part.getByRole("button", { name: /^Date/ }).click();
    await until(page, () => document.activeElement.textContent.includes("Date · 2 / 2"));
    await button(part, "What does this mean?").click();
    const dialog = page.getByRole("dialog", { name: /What does this mean\? · Date/ });
    await dialog.getByText("A date shows when").waitFor();
    await button(dialog, "Close").click();
    await button(part, "Back to the list").click();
    await until(page, () => document.activeElement.textContent.includes("Missing"));
  },

  "code is copied, and a refused copy is selected": copying(async ({ page, open, context }) => {
    await context.grantPermissions(copyRights);
    await open("/operations");
    const part = page.locator("#code");
    await button(part, "Copy reading.ts").click();
    await part.getByText("reading.ts copied").waitFor();
    assert.equal(await clipboard(page), "export interface Reading {\n  depth: number;\n}\n");
    await part.getByRole("tab", { name: "reading.json" }).click();
    await part.locator("output", { hasText: "data" }).waitFor();
    await is(async () => part.getByText("reading.ts copied").count(), 0);
    await button(part, "Copy Setup").click();
    await part.getByText("Selected. Press Ctrl+C to copy.").waitFor();
    assert.equal(
      await page.evaluate(() => getSelection().toString()),
      "sudo setup # once\n\nsetup --check\n",
    );
    await is(async () => part.locator(".refused .jsy-code__comment").count(), 0);
  }),
  async "a handbook opens a page and leaves a new tab to the browser"({ page, open }) {
    await open("/operations");
    const part = page.locator("#developer");
    await part.getByRole("link", { name: "Install" }).click();
    await part.getByRole("heading", { name: "install" }).waitFor();
    assert.equal(
      await part.getByRole("link", { name: "Install" }).getAttribute("aria-current"),
      "page",
    );
    const tab = await newTab(part.getByRole("link", { name: "News" }));
    await tab.close();
    await part.getByRole("heading", { name: "install" }).waitFor();
  },
};
