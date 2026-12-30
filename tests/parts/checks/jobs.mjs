import assert from "node:assert/strict";
import { is } from "../../runner.mjs";

const GB = 1_000_000_000;
const first = {
  id: "7",
  title: "Install Home Assistant",
  state: "running",
  records: ["home-assistant"],
  seconds: 72,
  stopWords: "Stop downloading",
  stopEffect: "What was downloaded stays. Home Assistant is not installed then.",
  amount: { done: 0.6 * GB, total: 1.5 * GB, unit: "byte" },
  steps: [
    { title: "Check the space", state: "complete", seconds: 12 },
    { title: "Download", state: "running", seconds: 60 },
    { title: "Start it", state: "waiting" },
  ],
};
const [checked, loading, starting] = first.steps;
const third = {
  ...first,
  seconds: 200,
  amount: undefined,
  now: "It starts for the first time",
  stopWords: undefined,
  steps: [
    checked,
    { ...loading, state: "complete", seconds: 150 },
    { ...starting, state: "running" },
  ],
};
const done = {
  ...third,
  state: "done",
  seconds: 215,
  now: undefined,
  result: "Home Assistant is installed.",
  steps: third.steps.map((step) => ({ ...step, state: "complete" })),
};
const failed = {
  ...first,
  state: "failed",
  amount: undefined,
  result: "The memory card is full. Nothing was changed.",
  steps: [checked, { ...loading, state: "failed" }, starting],
};
const stopped = { ...failed, state: "stopped", result: "Stopped. What was downloaded stays." };

/** A server with its own memory. Every page of the context asks the same one. */
async function serve(context, jobs) {
  const server = { jobs, asked: 0, silent: false, refuse: false, orders: [] };
  await context.route(/\/api\/jobs/, async (route) => {
    const order = new URL(route.request().url()).pathname.split("/").at(-1);
    if (server.silent) return route.abort();
    if (order === "jobs") {
      server.asked += 1;
      return route.fulfill({ json: server.jobs });
    }
    server.orders.push(order);
    if (server.refuse) return route.fulfill({ status: 409, json: {} });
    if (order === "start") server.jobs = [{ ...first, id: String(7 + server.orders.length) }];
    return route.fulfill({ json: order === "start" ? server.jobs[0] : {} });
  });
  return server;
}
const view = (page) => page.locator("jsy-job-view");
const words = async (locator) => (await locator.innerText()).replaceAll(/\s+/g, " ").trim();
const said = (page, place) => page.locator(`${place} [role=status]`).last().textContent();

export const checks = {
  async "a job shows its steps, and the same after a reload and on a second page"({
    page,
    context,
    open,
    origin,
  }) {
    const server = await serve(context, [first]);
    await open("/jobs");
    await view(page).waitFor();
    const look = async (where) => {
      await view(where).waitFor();
      return view(where)
        .locator("li")
        .evaluateAll((lines) =>
          lines.map((line) => [
            line.className,
            line.getAttribute("aria-current"),
            line.querySelector("progress")?.value ?? null,
            [...line.querySelectorAll(":scope > span, small")]
              .map((part) => part.textContent.trim())
              .join(" "),
          ]),
        );
    };
    // A number and its unit never end up on two lines.
    const wanted = [
      ["jsy-step--positive", null, null, "Check the space. Done 12\u00a0seconds"],
      [
        "jsy-step--running",
        "step",
        40,
        "Download. In progress 0.6 of 1.5\u00a0GB · about 1\u00a0minute left",
      ],
      ["jsy-step--waiting", null, null, "Start it. Waiting"],
    ];
    // The step runs for 60 seconds, so its average is known at once: 90 more.
    const near = (lines) =>
      lines.map((line) =>
        line.map((part) =>
          String(part).replace(/about \d\u00a0minutes? left/, "about 1\u00a0minute left"),
        ),
      );
    await is(async () => near(await look(page)), near(wanted));
    assert.match(await words(view(page)), /1:12 so far/);
    await page.reload();
    await is(async () => near(await look(page)), near(wanted));
    const second = await context.newPage();
    await second.goto(`${origin}/jobs`);
    await is(async () => near(await look(second)), near(wanted));
    // Both follow without a press, and what a page opens with is no news.
    assert.equal(await said(page, "jsy-job-view"), "");
    server.jobs = [third];
    for (const where of [page, second]) {
      await view(where).getByText("It starts for the first time").waitFor();
      assert.equal(await said(where, "jsy-job-view"), "Step 3 of 3: Start it");
      assert.equal(await view(where).getByRole("button").count(), 0);
    }
    server.jobs = [done];
    await view(second).getByRole("link", { name: "Open Home Assistant" }).waitFor();
    await is(() => said(page, "jsy-job-view"), "Home Assistant is installed.");
    assert.match(await words(view(page)), /Took 4 minutes/);
    await is(() => page.locator("#ended").textContent(), "7:done");
  },
  async "stopping says what it means, and the result takes the focus"({ page, context, open }) {
    const server = await serve(context, [first]);
    await open("/jobs");
    const stop = view(page).getByRole("button", { name: "Stop downloading" });
    await stop.waitFor();
    assert.equal(
      await stop.evaluate(
        (node) => document.getElementById(node.getAttribute("aria-describedby")).textContent,
      ),
      first.stopEffect,
    );
    // The server refuses. The work goes on and so does the button.
    server.refuse = true;
    await stop.click();
    await view(page).getByRole("alert").filter({ hasText: "That did not work" }).waitFor();
    await is(() => stop.getAttribute("aria-busy"), null);
    server.refuse = false;
    await stop.press("Enter");
    server.jobs = [{ ...first, state: "stopping" }];
    await is(() => stop.getAttribute("aria-busy"), "true");
    assert.equal(await view(page).getByRole("alert").filter({ visible: true }).count(), 0);
    server.jobs = [stopped];
    const result = view(page).locator(".jsy-notice");
    await result.waitFor();
    await is(() => result.evaluate((node) => node === document.activeElement), true);
    // Starting again takes the button away too, and the focus stays in the job.
    await result.getByRole("button", { name: "Start again" }).press("Enter");
    await view(page).getByRole("progressbar").waitFor();
    await is(() => view(page).evaluate((node) => node === document.activeElement), true);
    assert.deepEqual(server.orders, ["stop", "stop", "start"]);
    assert.equal(await page.locator("#start").isDisabled(), true);
  },
  async "a job that goes on does not move the stop button during a press"({ page, context, open }) {
    const server = await serve(context, [{ ...first, now: "part 1 of 3" }]);
    await open("/jobs");
    const stop = view(page).getByRole("button", { name: "Stop downloading" });
    await stop.waitFor();
    const before = await stop.boundingBox();
    await page.mouse.move(before.x + 20, before.y + 4);
    await page.mouse.down();
    server.jobs = [{ ...first, hint: "Is the cable in?", seconds: 90 }];
    const { asked } = server;
    await is(() => server.asked > asked + 2, true);
    assert.deepEqual(await stop.boundingBox(), before);
    await page.mouse.up();
    await is(() => server.orders.length, 1);
    await view(page).getByRole("paragraph").getByText("Is the cable in?").waitFor();
  },
  async "without a connection the last state stays and says so"({ page, context, open }) {
    const server = await serve(context, [first]);
    await open("/jobs?within=1200");
    await view(page).getByRole("progressbar").waitFor();
    server.silent = true;
    await view(page)
      .getByRole("paragraph")
      .getByText("No connection. The work goes on without this page.")
      .waitFor();
    assert.match(await words(view(page)), /0\.6 of 1\.5 GB/);
    assert.equal(await words(page.locator("#row .jsy-status")), "No answer yet");
    server.jobs = [failed];
    server.silent = false;
    await view(page).getByRole("paragraph").getByText(failed.result).waitFor();
    assert.match(await words(view(page)), /Start it ?\. Not reached/);
    await is(() => page.locator("#ended").textContent(), "7:failed");
    await view(page).getByRole("button", { name: "Try again" }).waitFor();
  },
  async "a connection that comes back says where the work stands"({ page, context, open }) {
    const server = await serve(context, [first]);
    await open("/jobs?within=1200");
    await view(page).getByRole("progressbar").waitFor();
    server.silent = true;
    const lost = "No connection. The work goes on without this page.";
    await is(() => said(page, "jsy-job-view"), lost);
    server.silent = false;
    await is(() => said(page, "jsy-job-view"), "Step 2 of 3: Download");
  },
  async "the header and a row show a job in short, and the end is said once"({
    page,
    context,
    open,
  }) {
    const server = await serve(context, [first]);
    await open("/jobs");
    const row = page.locator("#row");
    await row.getByRole("progressbar", { name: first.title }).waitFor();
    assert.match(await words(row), /^Download, 40% (about .*|a few .*) left Stop$/);
    assert.equal(
      await row.getByRole("button").getAttribute("aria-label"),
      "Stop downloading: Install Home Assistant",
    );
    const header = page.locator("#header");
    const button = header.getByRole("button", { name: "Running work: 1 running" });
    await button.click();
    const panel = page.getByRole("dialog", { name: "Running work" });
    await panel.getByRole("progressbar", { name: first.title }).waitFor();
    // The page stays free: the panel follows the job while it is open.
    server.jobs = [{ ...first, amount: { done: 1.2 * GB, total: 1.5 * GB, unit: "byte" } }];
    await panel.getByText("Download, 80%").waitFor();
    await page.keyboard.press("Escape");
    // While the view is there it speaks. After it is gone the header does.
    server.jobs = [done];
    await is(() => said(page, "jsy-job-view"), done.result);
    assert.equal(await said(page, "jsy-job-list"), "");
    await is(() => words(row), "Not added");
    await page.locator("#leave").click();
    await page.locator("#start").click();
    await button.waitFor();
    server.jobs = [{ ...failed, id: server.jobs[0].id }];
    await is(() => said(page, "jsy-job-list"), `${first.title}. ${failed.result}`);
    // A later job that went well does not hide the one that needs the person.
    server.jobs = [...server.jobs, { ...done, id: 99, title: "Install Samba", records: ["samba"] }];
    await header.getByRole("button", { name: "Running work: Failed" }).click();
    await panel.getByText("Install Samba").waitFor();
    await panel.getByText(failed.result).waitFor();
    server.jobs = [];
    await is(() => header.getByRole("button").count(), 0);
  },
  async "a hidden page does not ask, and one that comes back does at once"({
    page,
    context,
    open,
  }) {
    const server = await serve(context, []);
    await open("/jobs");
    await is(() => page.locator("#known").textContent(), "known");
    const hide = (hidden) =>
      page.evaluate((value) => {
        Object.defineProperty(document, "hidden", { configurable: true, value });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    await hide(true);
    await page.waitForTimeout(300);
    const { asked } = server;
    server.jobs = [first];
    await page.waitForTimeout(1200);
    assert.equal(server.asked, asked);
    await hide(false);
    await view(page).waitFor();
  },
};
