import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { chromium } from "playwright";
import ts from "typescript";
import { verifyFilms } from "../scripts/css.mjs";
import { assertPublicFile } from "../scripts/privacy.mjs";
import { answerEvents, answerFlow, touchAnswers } from "./answer-cards.mjs";
import { batchFlow, touchBatch } from "./batch.mjs";
import { bookmarkEvents, bookmarkFlow, touchBookmarks } from "./bookmarks.mjs";
import { carouselEvents, carouselFlow, touchCarousel } from "./carousel.mjs";
import { codeEvents, codeFlow, touchCode } from "./code-files.mjs";
import { developerEvents, developerFlow, touchDeveloper } from "./developer.mjs";
import { checkFileEvents, checkFiles } from "./files.mjs";
import { checkGuidedForm, checkGuideRequests } from "./guided-forms.mjs";
import { imageEvents, imagesFlow, touchImages } from "./images.mjs";
import { inspectionEvents, inspectionFlow, touchInspection } from "./inspection.mjs";
import { checkLog, logEvents, touchLog } from "./live-log.mjs";
import { checkMenu, checkSearch } from "./menus-and-search.mjs";
import { metricEvents, metricFlow, touchMetric } from "./metrics.mjs";
import { checkOutcomeEvents, checkOutcomes, touchOutcomes } from "./outcomes.mjs";
import { checkDateTime, checkQuantity } from "./quantities-and-dates.mjs";
import { queueEvents, queueFlow, theatrePlayback, touchQueue } from "./queue.mjs";
import { checkQuick } from "./quick.mjs";
import { readingEvents, readingFlow, touchReading } from "./reading.mjs";
import { checkOrder, checkOrderEvents, checkTouchOrder } from "./reorder.mjs";
import { checkResultEvents, checkResultsTable } from "./results.mjs";
import { checkResults, checkTabs } from "./results-and-tabs.mjs";
import { checkReview, checkReviewEvents, touchReview } from "./review.mjs";
import { checkSelection, checkSelectionEvents } from "./selection.mjs";
import { sharingEvents, sharingFlow, touchSharing } from "./sharing.mjs";
import { touchTrend, trendEvents, trendFlow } from "./trends.mjs";
import { playbackGroup, serveFilm, touchVideo, videoEvents, videoFlow } from "./video.mjs";
import { checkWorkspace, checkWorkspaceEvents } from "./workspace.mjs";

const origin = "http://127.0.0.1:4200";
const local = process.env.PATH.split(delimiter)
  .map((dir) => join(dir, "chromium-browser"))
  .find((path) => existsSync(path));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (process.env.GITHUB_ACTIONS ? undefined : local),
});
const errors = [];

async function consumer(build, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, ...options });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
  });
  const base = `dist/${build}/browser`;
  const files = new Set(await readdir(base, { recursive: true }));
  for (const name of files) {
    if (/\.(?:html|css|js|ts)$/.test(name)) {
      assertPublicFile(name, await readFile(join(base, name)));
    }
  }
  const requests = new Set();
  // Only serve the built consumer. Neither a checkout nor a CSS guide server can satisfy a request.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice(1);
    const file = [
      "",
      "buttons",
      "dialogs",
      "fields",
      "display",
      "notifications",
      "tabs",
      "menus",
      "searchable-selection",
      "quantities",
      "date-time",
      "guided-forms",
      "files",
      "record-inspector",
      "workspace",
      "records",
      "cards",
      "reorder",
      "review",
      "outcomes",
      "batch",
      "metrics",
      "trends",
      "inspection",
      "live-logs",
      "developer",
      "code",
      "reading",
      "sharing",
      "answer-cards",
      "bookmarks",
      "carousel",
      "images",
      "video",
      "queue",
      "start",
    ].includes(path)
      ? "index.html"
      : path;
    if (url.origin !== origin || !files.has(file)) {
      errors.push(url.href);
      return route.abort();
    }
    requests.add(file);
    if (file.endsWith(".webm")) return serveFilm(route, join(base, file));
    return route.fulfill({ path: join(base, file) });
  });
  return { page, requests };
}

const angular = (page) => page.locator("section[guideExample]:not([entry])");
const native = (page) => page.locator('section[aria-label="Native HTML"]');
const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => el === document.activeElement);

async function fits(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    0,
    page.url(),
  );
  assert.equal(
    await page.locator("vite-error-overlay,webpack-dev-server-client-overlay").count(),
    0,
  );
}

const drawings = new Map();
for (const group of ["core", "desktop", "saas", "website", "social"]) {
  const icons = JSON.parse(
    await readFile(`projects/docs/node_modules/@24vlh/jsy-css/icons/${group}.json`, "utf8"),
  );
  for (const { d, surface } of Object.values(icons)) drawings.set(d, surface);
}

async function checkGuideIcons(page) {
  // Charts, illustrations and the guide logo are not control icons.
  const rendered = await page
    .locator('svg[viewBox="0 0 24 24"]:not(.brand svg)')
    .evaluateAll((nodes) =>
      nodes.map((svg) => [
        svg.querySelector("path:first-child")?.getAttribute("d"),
        svg.querySelector("path.jsy-icon__surface")?.getAttribute("d"),
        [...svg.classList].filter((name) =>
          /^jsy-icon--(desktop|saas|website|workstation|social)$/.test(name),
        ).length,
      ]),
    );
  for (const [d, surface, contexts] of rendered) {
    assert.ok(drawings.has(d), `Unrecognised icon in ${page.url()}: ${d}`);
    assert.equal(surface, drawings.get(d), page.url());
    assert.equal(contexts, 1, page.url());
  }
}

async function visit(page, path, title) {
  await page.goto(`${origin}/${path}`);
  await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
  assert.equal(await page.title(), `${title} · JSY Angular`);
  assert.equal(page.url(), `${origin}/${path || "start"}`);
  await fits(page);
  await checkGuideIcons(page);
}

async function styles(locator) {
  return locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return [
      "fontSize",
      "lineHeight",
      "backgroundColor",
      "color",
      "border",
      "borderRadius",
      "padding",
      "minHeight",
      "display",
    ].map((property) => css[property]);
  });
}

async function expectOwner(locator, name) {
  assert.ok(
    await locator.evaluate((node, expected) => {
      return window.ng
        .getDirectives(node)
        .some((d) => d instanceof window.installedDirectives[expected]);
    }, name),
    `Missing installed ${name}`,
  );
}

async function expectComponent(locator, name) {
  assert.ok(
    await locator.evaluate(
      (node, expected) =>
        window.ng.getComponent(node) instanceof window.installedComponents[expected],
      name,
    ),
    `Missing installed ${name}`,
  );
}

async function expectField(field) {
  await expectComponent(field, "JsyField");
  await expectOwner(field.locator("input"), "JsyFieldControl");
}

async function ownership() {
  const { page } = await consumer("audit");
  await visit(page, "dialogs", "Dialogs");
  const opener = button(angular(page), "Edit title");
  await expectOwner(opener, "JsyButton");
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expectOwner(dialog, "JsyDialog");
  await expectField(dialog.locator("jsy-field"));
  const save = button(dialog, "Save title");
  await expectOwner(save, "JsyButton");
  await dialog.evaluate((element) => {
    const directive = window.ng
      .getDirectives(element)
      .find((d) => d instanceof window.installedDirectives.JsyDialog);
    window.events = [];
    directive.closeRequested.subscribe((reason) => window.events.push(reason));
    directive.closed.subscribe(() => window.events.push("closed"));
  });
  await dialog.locator("input").fill("Unsaved");
  await page.keyboard.press("Escape");
  await button(dialog, "Discard changes").waitFor();
  assert.ok(
    await button(dialog, "Discard changes").evaluate((el) =>
      el.classList.contains("jsy-button--negative"),
    ),
  );
  await button(dialog, "Keep editing").click();
  assert.ok(await focused(dialog.locator("input")));
  await button(dialog, "Cancel").click();
  assert.deepEqual(await page.evaluate(() => window.events), ["cancel", "button"]);
  await opener.evaluate((element) => element.replaceWith(element.cloneNode(true)));
  await button(dialog, "Discard changes").click();
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(angular(page).locator("h3")));
  assert.deepEqual(await page.evaluate(() => window.events), ["cancel", "button", "closed"]);

  await visit(page, "buttons", "Buttons");
  const action = button(angular(page), "Save for later");
  await expectOwner(action, "JsyButton");
  // A hand-written substitute still submits the form and looks identical. Ownership must fail.
  const before = await styles(action);
  await action.evaluate((element) => {
    const copy = document.createElement("button");
    copy.className = element.className;
    copy.textContent = element.textContent;
    copy.type = "submit";
    element.replaceWith(copy);
  });
  assert.deepEqual(await styles(action), before);
  await assert.rejects(expectOwner(action, "JsyButton"), /Missing installed JsyButton/);
  await action.click();
  await angular(page).getByText("Saved to reading list").waitFor();

  await visit(page, "fields", "Labelled fields");
  await expectOwner(button(angular(page), "Check title"), "JsyButton");
  await expectOwner(button(angular(page), "Clear"), "JsyButton");
  const fields = angular(page).locator("jsy-field");
  assert.equal(await fields.count(), 2);
  for (const field of await fields.all()) await expectField(field);

  await visit(page, "display", "Display settings");
  await expectOwner(page.locator(".guide"), "JsySurface");
  await expectOwner(page.locator(".masthead form"), "JsyDisplayControls");
  await expectOwner(angular(page).locator("article"), "JsySurface");
  await expectOwner(angular(page).locator("form"), "JsyDisplayControls");
  await visit(page, "notifications", "Result announcements");
  await expectComponent(angular(page).locator("jsy-announcements"), "JsyAnnouncements");
  // A background delivery prepends a result above the focused notice.
  // Dismissing that notice should still advance to its next neighbour.
  const results = angular(page);
  const saved = button(results, "Dismiss Report saved");
  await saved.focus();
  await results
    .locator("report-results")
    .evaluate((node) => window.ng.getComponent(node).store.update());
  await button(results, "Dismiss New reading").waitFor();
  assert.ok(await focused(saved));
  await page.keyboard.press("Enter");
  await saved.waitFor({ state: "hidden" });
  assert.ok(await focused(button(results, "Dismiss Export stopped")));
  await visit(page, "tabs", "Tabs");
  await expectComponent(angular(page).locator("jsy-tabs"), "JsyTabs");

  await visit(page, "menus", "Command menus");
  await expectComponent(angular(page).locator("jsy-command-menu"), "JsyCommandMenu");
  await expectOwner(button(angular(page), "Selection commands"), "JsyButton");
  await visit(page, "searchable-selection", "Searchable selection");
  await expectComponent(angular(page).locator("jsy-search-select"), "JsySearchSelect");
  await expectField(angular(page).locator("jsy-field"));
  await expectOwner(button(angular(page), "Browse stations"), "JsyButton");

  // Bypass the example's stale-response guard to exercise the installed picker.
  const search = angular(page).locator("station-search");
  const input = search.getByRole("combobox");
  await button(search, "Browse stations").click();
  await search.getByRole("option", { name: "South quay" }).waitFor();
  await search.evaluate((node) => {
    window.older = window.ng.getComponent(node).store.results();
  });
  await input.fill("pier");
  await search.getByText("2 found").waitFor();
  await input.press("ArrowDown");
  await search.locator("[aria-selected=true]").waitFor();
  await search.evaluate((node) => {
    const host = window.ng.getComponent(node);
    const snapshot = host.store.results();
    host.store.results.set({
      ...snapshot,
      options: snapshot.options.slice(1),
      status: "Option removed",
    });
  });
  await search.getByText("Option removed").waitFor();
  assert.equal(await input.getAttribute("aria-activedescendant"), null);
  await search.evaluate((node) => {
    const host = window.ng.getComponent(node);
    host.store.results.set(window.older);
    window.ng.applyChanges(host);
  });
  assert.deepEqual(await search.getByRole("option").allTextContents(), ["Outer pier"]);
  await input.press("Escape");

  await visit(page, "quantities", "Quantity input");
  await expectComponent(angular(page).locator("jsy-quantity"), "JsyQuantity");
  await expectField(angular(page).locator("jsy-field"));
  await expectOwner(button(angular(page), "Save depth"), "JsyButton");
  const quantity = angular(page).locator("jsy-quantity");
  await quantity.evaluate((node) => {
    const control = window.ng.getComponent(node);
    window.events = [];
    control.valueChanged.subscribe((edit) => window.events.push(edit));
    control.touched.subscribe(() => window.events.push("blur"));
  });
  await quantity.locator("input").focus();
  await button(quantity, "Increase depth").press("Enter");
  assert.deepEqual(await page.evaluate(() => window.events), ["blur", { value: 1.5, issue: null }]);
  // The actual upper step can fall below the supplied maximum.
  await angular(page)
    .locator("depth-editor")
    .evaluate((node) => {
      const host = window.ng.getComponent(node);
      host.limit.set(1.6);
    });
  await quantity.locator('[aria-label="Increase depth"][aria-disabled=true]').waitFor();
  await button(quantity, "Increase depth").press("Enter");
  assert.equal(await quantity.locator("input").inputValue(), "1.5");
  assert.equal(await page.evaluate(() => window.events.length), 2);

  await visit(page, "date-time", "Date and time");
  await expectComponent(angular(page).locator("jsy-date-time"), "JsyDateTime");
  for (const index of [0, 1]) await expectField(angular(page).locator("jsy-field").nth(index));
  await expectOwner(button(angular(page), "Save visit"), "JsyButton");
  const visitFields = angular(page).locator("jsy-date-time");
  await visitFields.evaluate((node) => {
    const control = window.ng.getComponent(node);
    window.events = [];
    control.partsChanged.subscribe((edit) => window.events.push(edit));
    control.touched.subscribe((part) => window.events.push(part));
  });
  await visitFields.locator("[type=date]").focus();
  await visitFields.locator("[type=time]").focus();
  await visitFields.locator("[type=time]").fill("00:00");
  await button(angular(page), "Reset visit").focus();
  assert.deepEqual(await page.evaluate(() => window.events), [
    "date",
    { date: "2027-06-08", time: "00:00", dateIssue: null, timeIssue: null },
    "time",
  ]);
  await visit(page, "guided-forms", "Guided forms");
  const plan = angular(page).locator("report-plan");
  await expectComponent(plan.locator("form"), "JsyGuidedForm");
  for (const step of await plan.locator("form section").all())
    await expectOwner(step, "JsyFormStep");
  for (const field of await plan.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("input, select, textarea"), "JsyFieldControl");
  }
  await expectOwner(button(plan, "Continue"), "JsyButton");
  await checkGuideRequests(plan);
  await visit(page, "files", "File chooser");
  const chooser = angular(page).locator("jsy-file-chooser");
  await expectComponent(chooser, "JsyFileChooser");
  await expectField(chooser.locator("jsy-field"));
  await expectOwner(button(angular(page), "Try two files"), "JsyButton");
  await checkFileEvents(chooser);
  await expectOwner(chooser.locator("li button").first(), "JsyButton");
  await visit(page, "record-inspector", "Selection and inspection");
  const records = angular(page).locator("archive-desk");
  await expectComponent(records.locator("jsy-scoped-selection"), "JsyScopedSelection");
  await expectOwner(records.locator("dialog"), "JsyDialog");
  await expectOwner(button(records, "Select visible"), "JsyButton");
  for (const field of await records.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("input, select"), "JsyFieldControl");
  }
  await checkSelectionEvents(records);
  await visit(page, "workspace", "Resizable workspace");
  const workspace = angular(page).locator("jsy-workspace");
  await expectComponent(workspace, "JsyWorkspace");
  await expectOwner(button(workspace, "Hide list"), "JsyButton");
  await expectOwner(button(workspace, "Reset width"), "JsyButton");
  await expectOwner(button(workspace, "Back to list"), "JsyButton");
  await checkWorkspaceEvents(page, workspace);
  await visit(page, "records", "Sortable results");
  const table = angular(page).locator("station-table");
  await expectComponent(table.locator("jsy-result-window"), "JsyResultWindow");
  assert.equal(await table.locator("thead th").count(), 3);
  for (const header of await table.locator("thead th").all())
    await expectComponent(header, "JsySort");
  for (const field of await table.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("input, select"), "JsyFieldControl");
  }
  await expectOwner(button(table, "Search"), "JsyButton");
  await expectOwner(button(table, "Previous"), "JsyButton");
  await checkResultEvents(page, table);
  await visit(page, "cards", "Application panels");
  const panel = angular(page).locator("report-panel");
  assert.equal(await panel.locator("dialog").count(), 2);
  for (const popup of await panel.locator("dialog").all()) await expectOwner(popup, "JsyDialog");
  for (const action of await panel.locator("button").all()) await expectOwner(action, "JsyButton");
  for (const field of await panel.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("input,textarea"), "JsyFieldControl");
  }
  await visit(page, "reorder", "Reorderable lists");
  const order = angular(page).locator("quick-access");
  await expectComponent(order.locator("jsy-reorder"), "JsyReorder");
  await expectOwner(button(order, "Arrange"), "JsyButton");
  await button(order, "Arrange").click();
  await button(order, "Move Files up").waitFor();
  for (const action of await order.locator("jsy-reorder button").all())
    await expectOwner(action, "JsyButton");
  await checkOrderEvents(page, order);
  await visit(page, "metrics", "Measurement status");
  const gateway = angular(page).locator("gateway-monitor");
  await expectComponent(gateway.locator("jsy-metric"), "JsyMetric");
  await expectOwner(gateway.getByRole("button", { name: /^Refresh/ }), "JsyButton");
  await expectOwner(gateway.getByRole("button", { name: /^Inspect/ }), "JsyButton");
  await expectOwner(gateway.locator("dialog"), "JsyDialog");
  await expectComponent(gateway.locator("jsy-announcements"), "JsyAnnouncements");
  for (const field of await gateway.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("select"), "JsyFieldControl");
  }
  await metricEvents(page);
  await visit(page, "trends", "Trend inspection");
  const history = angular(page).locator("gateway-history");
  await expectComponent(history.locator("jsy-field"), "JsyField");
  await expectOwner(history.locator("select"), "JsyFieldControl");
  for (const chart of await page.locator("jsy-trend").all()) {
    await expectComponent(chart, "JsyTrend");
    for (const control of await chart.locator("button").all())
      await expectOwner(control, "JsyButton");
  }
  await trendEvents(page);
  await visit(page, "inspection", "Inspection findings");
  const documentDesk = angular(page).locator("document-review");
  for (const control of await page.locator("jsy-inspection").all()) {
    await expectComponent(control, "JsyInspection");
    await expectComponent(control.locator("jsy-workspace"), "JsyWorkspace");
    await expectOwner(control.locator("dialog"), "JsyDialog");
    await expectOwner(button(control, "Next"), "JsyButton");
  }
  await expectComponent(documentDesk.locator("jsy-file-chooser"), "JsyFileChooser");
  await expectOwner(documentDesk.locator(":scope > dialog"), "JsyDialog");
  for (const field of await documentDesk.locator("jsy-field").all()) {
    await expectComponent(field, "JsyField");
    await expectOwner(field.locator("input,select"), "JsyFieldControl");
  }
  await inspectionEvents(page);
  await visit(page, "code", "Code files");
  async function checkViewer(scope, multiple = true) {
    const viewer = scope.locator("jsy-code-files");
    await expectComponent(viewer, "JsyCodeFiles");
    await expectComponent(viewer.locator("jsy-code-block"), "JsyCodeBlock");
    if (multiple) await expectComponent(viewer.locator("jsy-tabs"), "JsyTabs");
    else assert.equal(await viewer.getByRole("tablist").count(), 0);
    await expectOwner(button(viewer, "Wrap lines"), "JsyButton");
    await expectOwner(viewer.getByRole("button", { name: /^Copy / }), "JsyButton");
  }
  await checkViewer(page.locator("badge-source"));
  await checkViewer(page.locator("sample-pair"));
  await checkViewer(page.locator("manual-copy"), false);
  await checkViewer(page.locator("article > guide-implementation[entry]"));
  await checkViewer(page.locator("article > guide-implementation:not([entry])"));
  await button(page, "Code for Inspect a connection badge").click();
  await checkViewer(page.getByRole("dialog"));
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await codeEvents(page);
  await visit(page, "queue", "Programme queue");
  const theatre = page.locator("tidal-cinema");
  await expectOwner(theatre.locator("dialog"), "JsyDialog");
  const inline = page.locator("study-pair");
  await expectComponent(inline.locator("jsy-player"), "JsyPlayer");
  await expectComponent(inline.locator("jsy-programme-queue"), "JsyProgrammeQueue");
  await expectComponent(page.locator("chapter-notes jsy-programme-queue"), "JsyProgrammeQueue");
  await queueEvents(page, expectComponent, expectOwner);
  const copiedQueue = inline.locator("jsy-programme-queue");
  await copiedQueue.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(
    expectComponent(copiedQueue, "JsyProgrammeQueue"),
    /Missing installed JsyProgrammeQueue/,
  );
  await visit(page, "video", "Video player");
  for (const tag of ["tide-studio", "basin-lesson", "preview-gate"])
    await expectComponent(page.locator(tag).locator("jsy-player"), "JsyPlayer");
  const studio = page.locator("tide-studio");
  await expectComponent(studio.locator("jsy-field"), "JsyField");
  await expectOwner(studio.locator("select"), "JsyFieldControl");
  await expectOwner(button(studio, "Play from here"), "JsyButton");
  await expectOwner(button(studio, "Interrupt stream"), "JsyButton");
  await videoEvents(page, expectOwner);
  const copiedPlayer = page.locator("basin-lesson jsy-player");
  await copiedPlayer.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(expectComponent(copiedPlayer, "JsyPlayer"), /Missing installed JsyPlayer/);
  await visit(page, "images", "Image viewer");
  for (const tag of ["harbour-prints", "route-map", "proof-copy"]) {
    const group = page.locator(tag);
    await expectComponent(group.locator("jsy-image-viewer"), "JsyImageViewer");
    const figures = group.locator("figure:has(> .jsy-media)");
    assert.equal(await figures.count(), tag === "harbour-prints" ? 3 : 1);
    for (const figure of await figures.all()) await expectComponent(figure, "JsyImageFigure");
    await expectOwner(group.locator("dialog"), "JsyDialog");
    for (const control of await group.locator("dialog button").all())
      await expectOwner(control, "JsyButton");
  }
  await imageEvents(page, expectOwner);
  const copiedViewer = page.locator("route-map jsy-image-viewer");
  await copiedViewer.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(
    expectComponent(copiedViewer, "JsyImageViewer"),
    /Missing installed JsyImageViewer/,
  );
  await visit(page, "carousel", "Card carousel");
  for (const tag of ["film-programme", "sky-stories", "studio-prints"]) {
    const row = page.locator(`${tag} .jsy-carousel`);
    await expectComponent(row, "JsyCarousel");
    assert.equal(await row.locator("button").count(), 2);
    for (const control of await row.locator("button").all())
      await expectOwner(control, "JsyButton");
  }
  await carouselEvents(page);
  const copiedCarousel = page.locator("sky-stories .jsy-carousel");
  await copiedCarousel.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(
    expectComponent(copiedCarousel, "JsyCarousel"),
    /Missing installed JsyCarousel/,
  );
  await visit(page, "bookmarks", "Saved items and resume");
  const journalExample = page.locator("sound-journal");
  await expectComponent(journalExample.locator("article"), "JsyReading");
  await expectField(journalExample.locator("jsy-field"));
  for (const selector of ["sound-journal", "save-article", "catalogue-check", "import-places"]) {
    await expectComponent(page.locator(selector).locator("jsy-bookmarks"), "JsyBookmarks");
  }
  for (const name of ["Save passage", "Save moment", "Save article"]) {
    const toggle = button(page, name);
    await expectOwner(toggle, "JsyButton");
    await expectOwner(toggle, "JsySave");
  }
  await expectComponent(page.locator("catalogue-check jsy-field"), "JsyField");
  await expectOwner(page.locator("catalogue-check select"), "JsyFieldControl");
  await expectComponent(page.locator("import-places jsy-review"), "JsyReview");
  await bookmarkEvents(page);
  const copiedList = journalExample.locator("jsy-bookmarks");
  await copiedList.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(
    expectComponent(copiedList, "JsyBookmarks"),
    /Missing installed JsyBookmarks/,
  );
  const copiedToggle = button(page.locator("save-article"), "Save article");
  await copiedToggle.evaluate((el) => el.replaceWith(el.cloneNode(true)));
  await assert.rejects(expectOwner(copiedToggle, "JsySave"), /Missing installed JsySave/);
  await visit(page, "answer-cards", "Answer cards");
  for (const selector of ["tide-practice", "unit-choice", "chart-notes"]) {
    const questions = page.locator(`${selector} jsy-question`);
    assert.equal(await questions.count(), selector === "tide-practice" ? 2 : 1);
    for (const question of await questions.all()) {
      await expectComponent(question, "JsyQuestion");
      await expectOwner(button(question, "Try again"), "JsyButton");
    }
  }
  await expectOwner(button(page.locator("chart-notes"), "Check answers"), "JsyButton");
  await expectOwner(button(page.locator("tide-practice"), "Swap questions"), "JsyButton");
  await expectComponent(page.locator("mental-recall jsy-recall"), "JsyRecall");
  const terms = page.locator("glossary-entry jsy-recall");
  assert.equal(await terms.count(), 4);
  for (const term of await terms.all()) await expectComponent(term, "JsyRecall");
  await answerEvents(page);
  for (const [selector, type] of [
    ["unit-choice jsy-question", "JsyQuestion"],
    ["mental-recall jsy-recall", "JsyRecall"],
  ]) {
    const target = page.locator(selector);
    await target.evaluate((el) => el.replaceWith(el.cloneNode(true)));
    await assert.rejects(expectComponent(target, type), new RegExp(`Missing installed ${type}`));
  }
  await visit(page, "sharing", "Sharing preview");
  async function checkSharing(root) {
    const preview = root.locator("jsy-sharing");
    await expectComponent(preview, "JsySharing");
    await expectField(preview.locator("jsy-field"));
    await expectOwner(button(preview, "Copy link"), "JsyButton");
  }
  await checkSharing(page.locator("film-links"));
  await expectField(page.locator('film-links jsy-field[controlId="film-time"]'));
  await checkSharing(page.locator("article-link"));
  const help = page.locator("help-link");
  await expectOwner(help.locator("dialog"), "JsyDialog");
  await expectOwner(button(help, "Get help link"), "JsyButton");
  await button(help, "Get help link").click();
  await checkSharing(help.getByRole("dialog"));
  await button(help, "Close").click();
  await help.getByRole("dialog").waitFor({ state: "hidden" });
  await sharingEvents(page);
  const clone = page.locator("film-links jsy-sharing");
  const reviewed = await clone.getByRole("textbox").inputValue();
  await clone.evaluate((element) => element.replaceWith(element.cloneNode(true)));
  assert.equal(await clone.getByRole("textbox").inputValue(), reviewed);
  await assert.rejects(expectComponent(clone, "JsySharing"), /Missing installed JsySharing/);
  await visit(page, "live-logs", "Live activity");
  const monitor = angular(page).locator("transfer-monitor");
  await expectComponent(monitor.locator("jsy-live-log"), "JsyLiveLog");
  await expectOwner(button(monitor, "Pause view"), "JsyButton");
  await expectOwner(monitor.locator("dialog"), "JsyDialog");
  await expectField(monitor.locator('jsy-field[controlId="transfer-query"]'));
  await logEvents(page, monitor, openTopic);
  await visit(page, "reading", "Reading progress");
  const journal = angular(page).locator("light-journal");
  await expectComponent(journal.locator("article"), "JsyReading");
  await expectOwner(journal.locator(".jsy-document__markers button").first(), "JsyButton");
  await readingEvents(page);
  await visit(page, "developer", "Developer interfaces");
  const kit = angular(page).locator("kit-handbook");
  await expectComponent(kit.locator("jsy-developer"), "JsyDeveloper");
  await expectComponent(kit.locator("jsy-code-block"), "JsyCodeBlock");
  await expectOwner(button(kit, "Copy"), "JsyButton");
  await expectOwner(kit.locator("dialog"), "JsyDialog");
  await developerEvents(kit);
  await kit.getByRole("heading", { name: "Sampling intervals" }).waitFor();
  await kit.getByRole("link", { name: "Tools", exact: true }).click();
  await expectField(kit.locator('jsy-field[controlId="kit-search"]'));
  await visit(page, "outcomes", "Outcomes and recovery");
  const archive = angular(page).locator("archive-results");
  const outcomes = archive.locator("jsy-outcomes");
  await expectComponent(outcomes, "JsyOutcomes");
  await expectOwner(button(outcomes, "Inspect Wind log"), "JsyButton");
  const visibility = outcomes.getByRole("checkbox", { name: "Retry Visibility log" });
  await visibility.check();
  await button(outcomes, "Review retry").click();
  await expectComponent(outcomes.locator("jsy-review"), "JsyReview");
  await expectOwner(outcomes.locator("dialog"), "JsyDialog");
  await button(outcomes, "Cancel").click();
  await outcomes.locator("dialog").waitFor({ state: "hidden" });
  await visibility.uncheck();
  await button(outcomes, "Review retry").waitFor({ state: "hidden" });
  await checkOutcomeEvents(archive);
  await expectOwner(archive.locator("select"), "JsyFieldControl");
  await visit(page, "batch", "Batch changes");
  const rollout = page.locator("station-rollout");
  await expectComponent(rollout.locator("jsy-scoped-selection"), "JsyScopedSelection");
  await button(rollout, "Select visible").click();
  await expectComponent(rollout.locator("jsy-review"), "JsyReview");
  await button(rollout, "Review changes").click();
  await button(rollout, "Apply schedule").click();
  await expectComponent(rollout.locator("jsy-outcomes"), "JsyOutcomes");
  await button(rollout, "Check status West Point").click();
  await rollout.getByRole("checkbox", { name: "Retry East Pier" }).check();
  await expectComponent(rollout.locator("jsy-outcomes jsy-review"), "JsyReview");
  await visit(page, "review", "Review and confirmation");
  const schedule = angular(page).locator("report-schedule");
  const review = schedule.locator("jsy-review");
  await expectComponent(review, "JsyReview");
  await expectOwner(review.locator("dialog"), "JsyDialog");
  await button(schedule, "Review change").click();
  await button(schedule, "Apply schedule").waitFor();
  await expectOwner(review.locator("input"), "JsyFieldControl");
  for (const action of await review.locator("button").all()) await expectOwner(action, "JsyButton");
  await button(schedule, "Cancel").click();
  await review.locator("dialog").waitFor({ state: "hidden" });
  await checkReviewEvents(page, schedule);
  await page.close();
}

async function edit(page, root) {
  const open = button(root, "Edit title");
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit report title" });
  await dialog.waitFor();
  const field = dialog.getByRole("textbox", { name: /Report title/ });
  assert.ok(await focused(field));
  assert.ok(await button(dialog, "Save title").isDisabled());
  await page.keyboard.press("Tab");
  assert.ok(await focused(button(dialog, "Cancel")));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await focused(field));
  await field.fill("Evening observations");
  await page.keyboard.press("Escape");
  await button(dialog, "Discard changes").waitFor();
  assert.ok(
    await button(dialog, "Discard changes").evaluate((el) =>
      el.classList.contains("jsy-button--negative"),
    ),
  );
  assert.equal(await field.inputValue(), "Evening observations");
  await button(dialog, "Keep editing").click();
  assert.ok(await focused(field));
  assert.equal(await field.inputValue(), "Evening observations");
  await button(dialog, "Save title").click();
  await dialog.locator('[aria-busy="true"]:disabled').waitFor();
  await page.keyboard.press("Escape");
  await button(dialog, "Retry").waitFor();
  assert.equal(await field.inputValue(), "Evening observations");
  assert.ok(await dialog.getByText(/Save failed/).isVisible());
  assert.equal(await root.locator("h3").textContent(), "Harbour observations");
  await button(dialog, "Retry").press("Space");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await root.locator("h3").textContent(), "Evening observations");
  assert.ok(await focused(open));
  await open.click();
  await field.fill("Discard this title");
  await button(dialog, "Cancel").click();
  await button(dialog, "Discard changes").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await root.locator("h3").textContent(), "Evening observations");
  assert.ok(await focused(open));
}

async function openTopic(page, name, touch = false) {
  const sidebar = page.locator("#navigation");
  const group = sidebar.locator("details").filter({ has: page.getByText(name, { exact: true }) });
  const activate = (item) => (touch ? item.tap() : item.click());
  if (!(await group.evaluate((details) => details.open))) await activate(group.locator("summary"));
  await activate(sidebar.getByRole("link", { name, exact: true }));
}

async function guideShell() {
  const { page, requests } = await consumer("docs");
  await visit(page, "buttons", "Buttons");
  assert.ok(requests.has("css/guide.css"));
  const header = page.locator(".masthead");
  const sidebar = page.locator(".sidebar");
  const location = page.locator(".guide-location");
  const active = sidebar.locator("details[open] [aria-current=page]");
  assert.deepEqual(
    await header.locator(".repo").evaluateAll((links) => links.map((link) => link.href)),
    ["http://127.0.0.1:4201/", "https://github.com/24vlh/jsy-angular"],
  );
  assert.equal(await sidebar.locator("details[open]").count(), 1);
  assert.equal((await active.textContent()).trim(), "Buttons");
  assert.equal((await location.locator("a").first().textContent()).trim(), "Actions and icons");
  const top = await header.boundingBox();
  const menu = await sidebar.boundingBox();
  const strip = await location.boundingBox();
  assert.equal(menu.y, Math.ceil(top.height));
  assert.equal(strip.x, menu.width);
  assert.equal(strip.y, top.height);
  assert.ok(
    (await header.locator("#options").boundingBox()).y >
      (await header.locator(".brand").boundingBox()).y,
  );
  const beforeScale = await active.boundingBox();
  await header.locator("select").selectOption("200");
  await page.locator('.guide[data-jsy-scale="200"]').waitFor();
  assert.deepEqual(await active.boundingBox(), beforeScale);
  await button(header, "Reset").click();
  await location.getByRole("link", { name: "Next · Labelled fields" }).click();
  await sidebar.locator('a[href="/fields"][aria-current]').waitFor();
  await location.getByRole("link", { name: "Previous · Buttons" }).click();
  await page.waitForURL(`${origin}/buttons`);
  await sidebar.locator(".guide-all").click();
  await page.locator("#catalogue").waitFor();
  await page.waitForFunction(
    () => document.getElementById("catalogue").getBoundingClientRect().top < innerHeight,
  );
  assert.equal(
    await page.locator(".guide-directory a").count(),
    await sidebar.locator("details a").count(),
  );
  await page.locator(".guide-directory a[href='/reorder']").click();
  await page.waitForURL(`${origin}/reorder`);
  const search = button(header, "Search guide");
  await search.focus();
  await page.keyboard.press("Control+k");
  const popup = page.locator("#guide-search:modal");
  const field = popup.getByRole("searchbox");
  await field.waitFor();
  assert.ok(await focused(field));
  await field.fill("JsyDialog");
  await popup.locator("select").selectOption({ label: "Forms and input" });
  await popup.getByText("No matching pages").waitFor();
  await button(popup, "Clear").click();
  assert.ok(await focused(field));
  await field.fill("JsyDialog");
  await popup.getByRole("link", { name: /Dialogs/ }).waitFor();
  assert.equal(await popup.getByRole("link").count(), 1);
  await field.press("ArrowDown");
  assert.ok(await focused(popup.getByRole("link")));
  await page.keyboard.press("Escape");
  await popup.waitFor({ state: "hidden" });
  assert.ok(await focused(search));
  await search.click();
  await field.fill("JsyDialog");
  await field.press("Enter");
  await sidebar.locator('a[href="/dialogs"][aria-current]').waitFor();
  await page.setViewportSize({ width: 1105, height: 768 });
  await fits(page);
  assert.equal(
    (await header.locator(".brand").boundingBox()).y,
    (await button(header, "Display").boundingBox()).y,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await button(header, "Browse").click();
  await active.waitFor();
  assert.ok(await focused(active));
  assert.ok(await sidebar.getByRole("link", { name: "CSS guide" }).isVisible());
  await page.keyboard.press("Escape");
  await sidebar.waitFor({ state: "hidden" });
  assert.ok(await focused(button(header, "Browse")));
  await button(header, "Display").click();
  await header.locator("#options").waitFor();
  await page.keyboard.press("Escape");
  await header.locator("#options").waitFor({ state: "hidden" });
  assert.ok(await focused(button(header, "Display")));
  await page.close();
}

async function controls(page) {
  await page.clock.install();
  await visit(page, "", "Getting started");
  await openTopic(page, "Dialogs");
  await page.getByRole("heading", { level: 1, name: "Dialogs" }).waitFor();
  assert.equal(await native(page).count(), 0);
  assert.ok(
    await button(angular(page), "Edit title").evaluate((el) =>
      el.classList.contains("jsy-button--primary"),
    ),
  );
  assert.equal(await angular(page).locator("h3").textContent(), "Harbour observations");
  await edit(page, angular(page));
  await openTopic(page, "Buttons");
  await page.waitForURL(`${origin}/buttons`);
  await page.getByRole("heading", { level: 1, name: "Buttons" }).waitFor();
  // Complete navigation, then hold the simulated response until both the busy
  // state and an independent disable request have actually been observed.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  {
    const scope = angular(page);
    const action = button(scope, "Save for later");
    await action.focus();
    assert.ok(await focused(action));
    await page.keyboard.press("Space");
    await page.clock.runFor(50);
    await scope.locator("[aria-busy=true]:disabled").waitFor();
    await scope.getByRole("checkbox").check();
    await page.clock.runFor(1000);
    const remove = button(scope, "Remove from list");
    await remove.waitFor();
    assert.ok(await remove.isDisabled());
    await scope.getByRole("checkbox").uncheck();
    await page.clock.runFor(50);
    assert.ok(await remove.isEnabled());
    await remove.press("Enter");
    await page.clock.runFor(1000);
    await action.waitFor();
  }
  await page.clock.resume();
  await openTopic(page, "Labelled fields");
  {
    const scope = angular(page);
    const field = scope.getByRole("textbox", { name: "Report title" });
    await button(scope, "Check title").click();
    await scope.getByRole("alert").waitFor();
    assert.ok(await focused(field));
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    assert.equal((await field.getAttribute("aria-describedby")).split(" ").length, 2);
    await field.fill("New title");
    await scope.getByRole("alert").waitFor({ state: "hidden" });
    assert.equal((await field.getAttribute("aria-describedby")).split(" ").length, 1);
    await field.press("Enter");
    await scope.getByText("Title accepted.").waitFor();
    await button(scope, "Clear").click();
    assert.equal(await field.inputValue(), "");
    await scope.getByText("Title accepted.").waitFor({ state: "hidden" });
  }
  await page.goBack();
  await page.locator('a[aria-current=page][href="/buttons"]').waitFor();
  await page.goForward();
  await page.locator('a[aria-current=page][href="/fields"]').waitFor();
  await page.getByRole("link", { name: "JSY Angular" }).click();
  await page.getByRole("heading", { level: 1, name: "Getting started" }).waitFor();
}

async function feedback() {
  const { page } = await consumer("docs");
  await page.clock.install();
  await visit(page, "fields", "Labelled fields");
  await page.clock.pauseAt(new Date(Date.now() + 60_000));

  {
    const scope = angular(page);
    const title = scope.getByRole("textbox", { name: "Report title" });
    const code = scope.getByRole("textbox", { name: "Report code" });
    const id = await code.getAttribute("id");
    const submit = button(scope, "Check code");
    const status = scope.getByRole("form", { name: "Code check" }).getByRole("status");
    const submitCode = async (value) => {
      await code.fill(value);
      await page.clock.runFor(50);
      await code.press("Enter");
      await page.clock.runFor(50);
      assert.ok(await submit.isDisabled());
      assert.equal(await submit.getAttribute("aria-busy"), "true");
      assert.equal(await status.textContent(), "Checking…");
    };

    await title.fill("  X ");
    await title.press("Enter");
    await page.clock.runFor(50);
    await scope.locator("label").filter({ hasText: "Report code" }).click();
    assert.ok(await focused(code));
    await code.press("Enter");
    await page.clock.runFor(50);
    assert.equal(await scope.getByRole("alert").count(), 2);
    assert.equal(await code.getAttribute("aria-describedby"), `${id}-hint ${id}-error`);
    assert.equal(await scope.locator(`#${id}-error`).textContent(), "Enter a report code.");
    assert.equal(await code.getAttribute("aria-invalid"), "true");

    await submitCode("BAY-01");
    await submitCode("BAY-02");
    await page.clock.runFor(500);
    assert.equal(await status.textContent(), "Code available.");
    await page.clock.runFor(1600);
    assert.equal(await status.textContent(), "Code available.");
    assert.equal(await code.getAttribute("aria-invalid"), null);
    assert.equal(await code.getAttribute("aria-describedby"), `${id}-hint`);
    assert.equal(await scope.getByRole("alert").count(), 1);

    await submitCode("BAY-01");
    await button(scope, "Clear code").click();
    await page.clock.runFor(50);
    assert.equal(await code.inputValue(), "");
    assert.ok(await submit.isEnabled());
    await code.fill("BAY-01");
    await page.clock.runFor(2000);
    assert.equal(await status.textContent(), "");
    assert.equal(await code.getAttribute("aria-invalid"), null);
    await submitCode("bay-01");
    await title.focus();
    await page.clock.runFor(2000);
    assert.ok(await focused(title));
    assert.equal(await scope.locator(`#${id}-error`).textContent(), "This code is already in use.");
    await button(scope, "Clear code").click();
    await page.clock.runFor(50);
    assert.equal(await title.getAttribute("aria-invalid"), "true");
    assert.equal(await code.getAttribute("aria-describedby"), `${id}-hint`);
    await submitCode("BAY-01");
  }
  await page.clock.resume();
  await openTopic(page, "Buttons");
  await button(angular(page), "Save for later").waitFor();
  await page.goBack();
  await angular(page).getByRole("textbox", { name: "Report code" }).waitFor();
  await page.clock.fastForward(2500);
  assert.equal(await page.getByRole("alert").count(), 0);
  await page.close();
}

async function displaySettings() {
  const { page } = await consumer("docs", { colorScheme: "light" });
  await visit(page, "display", "Display settings");
  const guide = page.locator(".masthead");
  const current = async (scope, appearance, theme = "blue", density = "regular", scale = "100") => {
    await scope
      .locator(
        `article[data-jsy-appearance="${appearance}"][data-jsy-theme="${theme}"][data-jsy-density="${density}"][data-jsy-scale="${scale}"]`,
      )
      .waitFor();
    assert.deepEqual(
      await scope.locator("form").evaluate((form) => Object.fromEntries(new FormData(form))),
      { appearance, theme, density, scale },
    );
  };
  const backdrop = (scope) =>
    scope.locator("article").evaluate((el) => getComputedStyle(el).backgroundColor);
  const scope = angular(page);
  const light = await backdrop(scope);
  const other = page.locator("reading-density .jsy-card");
  const independent = async () =>
    assert.equal(await other.getAttribute("data-jsy-appearance"), "light");
  {
    const mode = (value) => scope.locator(`[name=appearance][value=${value}]`);
    const select = (name, value) => scope.locator(`select[name=${name}]`).selectOption(value);
    const confirm = scope.getByRole("checkbox", { name: "Confirm changes" });
    await current(scope, "light");
    const initial = await styles(button(scope, "Read more"));
    await button(scope, "Read more").click();
    await mode("light").press("ArrowRight");
    await current(scope, "dark");
    const dark = await backdrop(scope);
    assert.notEqual(dark, light);
    assert.ok(await focused(mode("dark")));
    await select("theme", "violet");
    await current(scope, "dark", "violet");
    await select("density", "compact");
    await current(scope, "dark", "violet", "compact");
    await select("scale", "125");
    await current(scope, "dark", "violet", "compact", "125");
    const changed = await styles(button(scope, "Show less"));
    assert.notEqual(changed[0], initial[0]);
    assert.notEqual(changed[2], initial[2]);
    await independent();
    assert.ok(await guide.locator("[name=appearance][value=light]").isChecked());
    assert.equal(await page.evaluate(() => localStorage.length), 0);

    await confirm.check();
    await mode("contrast").click();
    await button(scope, "Cancel").waitFor();
    await current(scope, "dark", "violet", "compact", "125");
    await button(scope, "Cancel").press("Enter");
    await button(scope, "Cancel").waitFor({ state: "hidden" });
    assert.ok(await focused(confirm));
    await current(scope, "dark", "violet", "compact", "125");
    await mode("system").click();
    await button(scope, "Apply change").click();
    await current(scope, "system", "violet", "compact", "125");
    assert.equal(await backdrop(scope), light);
    await page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await backdrop(scope), dark);
    await independent();
    await page.emulateMedia({ colorScheme: "light" });
    await select("theme", "rust");
    await button(scope, "Cancel").waitFor();
    await current(scope, "system", "violet", "compact", "125");
    await button(scope, "Reset preview").click();
    await current(scope, "light");
    assert.ok(await confirm.isChecked());
    assert.equal(await button(scope, "Cancel").count(), 0);
    await button(scope, "Show less").click();
  }
  await guide.locator("[name=appearance][value=dark]").check();
  await page.locator(".guide[data-jsy-appearance=dark]").waitFor();
  await angular(page).locator("[name=appearance][value=contrast]").click();
  await button(angular(page), "Apply change").click();
  await current(angular(page), "contrast");
  await independent();
  await page.reload();
  await page.locator(".guide[data-jsy-appearance=dark]").waitFor();
  await current(angular(page), "light");
  await independent();
  await page.close();
}

async function interactionExamples() {
  for (const [path, title, check] of [
    ["notifications", "Result announcements", checkResults],
    ["tabs", "Tabs", checkTabs],
    ["menus", "Command menus", checkMenu],
    ["searchable-selection", "Searchable selection", checkSearch],
    ["quantities", "Quantity input", checkQuantity],
    ["date-time", "Date and time", checkDateTime],
    ["guided-forms", "Guided forms", checkGuidedForm],
    ["files", "File chooser", checkFiles],
    ["record-inspector", "Selection and inspection", checkSelection],
    ["records", "Sortable results", checkResultsTable],
  ]) {
    const { page } = await consumer("docs");
    await page.clock.install();
    await visit(page, path, title);
    await page.clock.pauseAt(new Date(Date.now() + 60_000));
    {
      const scope = angular(page);
      if (path === "guided-forms")
        assert.ok(await scope.locator(".jsy-steps--compact").isVisible());
      await check(page, scope);
    }
    await page.close();
  }
}

async function workspaces() {
  const { page } = await consumer("docs", { hasTouch: true });
  await visit(page, "workspace", "Resizable workspace");
  await checkWorkspace(page, angular(page));
  await page.close();
}

async function orders() {
  const { page } = await consumer("docs", {
    hasTouch: true,
    viewport: { width: 1440, height: 1040 },
  });
  await visit(page, "reorder", "Reorderable lists");
  await checkOrder(page, angular(page).locator("quick-access"));
  await page.setViewportSize({ width: 390, height: 844 });
  await checkTouchOrder(page, angular(page).locator("quick-access"));
  await angular(page).locator("quick-access a").first().tap();
  await page.getByRole("heading", { level: 1, name: "File chooser" }).waitFor();
  await page.goBack();
  await page.getByRole("heading", { level: 1, name: "Reorderable lists" }).waitFor();
  await page.close();
}

async function reviews() {
  const { page } = await consumer("docs", { viewport: { width: 1440, height: 1040 } });
  await visit(page, "review", "Review and confirmation");
  await checkReview(page, angular(page).locator("report-schedule"));
  await page.close();
}

async function outcomes() {
  const { page } = await consumer("docs", { viewport: { width: 1440, height: 1040 } });
  await visit(page, "outcomes", "Outcomes and recovery");
  await checkOutcomes(page, angular(page).locator("archive-results"));
  await page.close();
}

async function manualInteractions(page, path) {
  if (path === "buttons") {
    const copies = page.locator("print-copies");
    const add = button(copies, "Add copy");
    for (let i = 1; i < 5; i++) await add.click();
    await copies.getByText("5 of 5").waitFor();
    assert.ok(await add.isDisabled());
    await button(copies, "Reset").click();
    await copies.getByText("1 of 5").waitFor();
    assert.ok(await button(copies, "Reset").isDisabled());
    const drafts = page.locator("archive-drafts");
    assert.equal(await drafts.locator(".jsy-button--negative").count(), 0);
    const icons = JSON.parse(
      await readFile("projects/docs/node_modules/@24vlh/jsy-css/icons/desktop.json", "utf8"),
    );
    for (const [label, key] of [
      ["Archive selected (0)", "archive"],
      ["Restore all", "restore"],
    ]) {
      const svg = button(drafts, label).locator("svg.jsy-icon");
      assert.equal(await svg.getAttribute("viewBox"), "0 0 24 24");
      assert.equal(await svg.getAttribute("aria-hidden"), "true");
      assert.ok(await svg.evaluate((node) => node.classList.contains("jsy-icon--saas")));
      assert.equal(await svg.locator("path:first-child").getAttribute("d"), icons[key].d);
      assert.equal(
        await svg.locator("path.jsy-icon__surface").getAttribute("d"),
        icons[key].surface,
      );
      assert.ok(
        await svg
          .locator("path")
          .evaluateAll((nodes) => nodes.every((node) => node.getBBox().width > 0)),
      );
    }
    await drafts.getByRole("checkbox").first().check();
    await button(drafts, "Archive selected (1)").click();
    await drafts.getByText("1 of 3 archived").waitFor();
    assert.equal(await drafts.getByRole("checkbox").count(), 2);
    await button(drafts, "Restore all").click();
    await drafts.getByText("0 of 3 archived").waitFor();
    const shortcuts = page.locator("icon-controls");
    const backup = button(shortcuts, "Back up").locator("svg");
    const visualClass = shortcuts.getByLabel("Visual class");
    const group = shortcuts.getByLabel("Icon group");
    for (const [context, opacity] of [
      ["desktop", "0.36"],
      ["saas", "0.1"],
      ["website", "0.19"],
      ["social", "0.55"],
      ["workstation", "0"],
    ]) {
      await visualClass.selectOption(context);
      assert.equal(await backup.locator("path:first-child").getAttribute("d"), icons.backup.d);
      assert.equal(
        await backup
          .locator(".jsy-icon__surface")
          .evaluate((node) => getComputedStyle(node).opacity),
        opacity,
      );
      assert.equal(await shortcuts.locator(`svg.jsy-icon--${context}`).count(), 7);
      for (const [label, entry] of [
        ["Start", icons.start],
        ["Stop", icons.stop],
      ]) {
        const path = button(shortcuts, label).locator("svg.jsy-icon--solid path:first-child");
        assert.equal(await path.getAttribute("d"), entry.d);
        assert.notEqual(await path.evaluate((node) => getComputedStyle(node).fill), "none");
      }
    }
    await group.selectOption({ label: "SaaS" });
    await button(shortcuts, "Billing").click();
    await shortcuts.getByText("3 pinned").waitFor();
    assert.equal(await shortcuts.locator("svg.jsy-icon--workstation.jsy-icon--large").count(), 3);
    await visualClass.selectOption("desktop");
    assert.equal(
      await button(shortcuts, "Unpin Restore")
        .locator("svg.jsy-icon--desktop path:first-child")
        .getAttribute("d"),
      icons.restore.d,
    );
    await button(shortcuts, "Unpin Billing").click();
    await shortcuts.getByText("2 pinned").waitFor();
    await group.selectOption({ label: "Desktop" });
    const pin = button(page, "Pin panel");
    await pin.press("Space");
    await page.getByText("Pinned to dashboard", { exact: true }).waitFor();
    assert.equal(await pin.getAttribute("aria-pressed"), "true");
  } else if (path === "dialogs") {
    const filter = page.locator("device-filter");
    await button(filter, "Filter devices").click();
    await filter.getByRole("checkbox").check();
    await page.keyboard.press("Escape");
    await filter.locator("dialog").waitFor({ state: "hidden" });
    await filter.getByText("3 of 3 devices").waitFor();
    await button(filter, "Filter devices").click();
    assert.equal(await filter.getByRole("checkbox").isChecked(), false);
    await filter.getByRole("checkbox").check();
    await button(filter, "Apply filter").click();
    await filter.getByText("1 of 3 devices").waitFor();
    assert.equal(await filter.locator(".jsy-status").count(), 1);
    const info = button(page, "Sync details");
    await info.click();
    await button(page, "Done").click();
    await page.locator("sync-details dialog").waitFor({ state: "hidden" });
    assert.ok(await focused(info));
    const clear = button(page, "Clear queue");
    await clear.click();
    assert.ok(await focused(button(page, "Keep uploads")));
    await button(page, "Clear uploads").click();
    const undo = button(page, "Undo");
    await undo.waitFor();
    assert.ok(await focused(undo));
    assert.ok(await clear.isDisabled());
    await undo.press("Enter");
    await page.locator("clear-queue").getByText("3 pending uploads").waitFor();
    await undo.waitFor({ state: "hidden" });
    assert.ok(await clear.isEnabled());
    assert.ok(await focused(clear));
  } else if (path === "reorder") {
    const exports = page.locator("export-queue");
    const schedule = page.locator("show-schedule");
    assert.equal(await page.locator(".jsy-reorder:visible").count(), 2);
    await button(exports, "Move Trailer up").click();
    await button(exports, "Save priority").click();
    await exports.getByText("Saved. Trailer exports first.").waitFor();
    await button(exports, "Move Poster up").press("Enter");
    await button(exports, "Revert").click();
    await exports.getByText("Saved order restored.").waitFor();
    assert.equal(await exports.locator("li strong").first().textContent(), "Trailer");
    await button(schedule, "Move Music up").press("ArrowUp");
    await button(schedule, "Save schedule").click();
    await schedule.getByText("Saved. Headlines is first.").waitFor();
    assert.deepEqual(await schedule.locator("li strong").allTextContents(), [
      "Headlines",
      "Music",
      "Live interview",
      "Weather",
    ]);
    await button(page, "Reorder stops").click();
    await button(page, "Move Old pier up").click();
    await button(page, "Save route").click();
    await button(page, "Reorder stops").waitFor();
    assert.equal(await page.locator("trip-stops li").first().textContent(), "Old pier");
    await button(page, "Edit playlist").click();
    await button(page, "Save playlist").waitFor();
    assert.equal(await page.locator("film-playlist li:first-child button").count(), 0);
    await button(page, "Move Night crossing up").click();
    await button(page, "Save playlist").click();
    await button(page, "Edit playlist").waitFor();
    const tracks = page.locator("film-playlist li");
    assert.match(await tracks.first().textContent(), /Opening titles/);
    assert.match(await tracks.nth(1).textContent(), /Night crossing/);
  }
}

function jsyImports(code) {
  const members = new Set();
  for (const [, type, names, module] of code.matchAll(
    /import (type )?\{([^{}]+)\} from "(@24vlh\/jsy-angular[^"]*)";/g,
  )) {
    for (const name of names
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)) {
      members.add(`${module} ${type ?? ""}${name}`);
    }
  }
  return members;
}

async function manualSources(page, path) {
  await manualInteractions(page, path);
  await checkQuick(page, path);
  const stages = page.locator("section[guideExample]");
  const [selector, component, count] = {
    display: ["reading-density", "ReadingDensity", 3],
    fields: ["folder-name", "FolderName", 3],
    notifications: ["save-notice", "SaveNotice", 3],
    tabs: ["ticket-tabs", "TicketTabs", 3],
    menus: ["export-menu", "ExportMenu", 3],
    "searchable-selection": ["language-picker", "LanguagePicker", 3],
    quantities: ["seat-count", "SeatCount", 3],
    "date-time": ["opening-time", "OpeningTime", 3],
    "guided-forms": ["print-plan", "PrintPlan", 3],
    files: ["cover-picker", "CoverPicker", 3],
    workspace: ["note-workspace", "NoteWorkspace", 2],
    "record-inspector": ["asset-list", "AssetList", 2],
    records: ["file-table", "FileTable", 3],
    cards: ["sync-panel", "SyncPanel", 3],
    review: ["digest-review", "DigestReview", 2],
    outcomes: ["accept-copy", "AcceptCopy", 2],
    batch: ["pause-alerts", "PauseAlerts", 2],
    metrics: ["port-counters", "PortCounters", 3],
    trends: ["queue-depth", "QueueDepth", 3],
    bookmarks: ["save-article", "SaveArticle", 4],
    carousel: ["sky-stories", "SkyStories", 3],
    images: ["route-map", "RouteMap", 3],
    video: ["basin-lesson", "BasinLesson", 3],
    queue: ["study-pair", "StudyPair", 3],
    "answer-cards": ["unit-choice", "UnitChoice", 5],
    sharing: ["article-link", "ArticleLink", 3],
    code: ["sample-pair", "SamplePair", 3],
    inspection: ["backup-check", "BackupCheck", 3],
    reading: ["print-guide", "PrintGuide", 3],
    developer: ["command-sample", "CommandSample", 3],
    "live-logs": ["build-log", "BuildLog", 3],
    buttons: ["print-copies", "PrintCopies", 5],
    dialogs: ["sync-details", "SyncDetails", 4],
    reorder: ["export-queue", "ExportQueue", 5],
  }[path];
  assert.equal(await stages.count(), count);
  assert.equal(await native(page).count(), 0);
  assert.equal(await page.getByText(/install the preview packages/i).count(), 0);
  const headings = await page.locator(".jsy-manual__body > h2").allTextContents();
  assert.deepEqual(headings.slice(0, 2), ["Quick implementation", "Full implementation"]);
  assert.match(headings[2], / API$/);
  async function checkFile(scope) {
    const code = scope.locator("pre code");
    await code.waitFor();
    const file = await scope.locator(".jsy-code__header strong").textContent();
    const actual = await readFile(`projects/docs/src/examples/${path}/${file}`, "utf8");
    assert.equal(await code.textContent(), actual);
    await button(scope, `Copy ${file}`).click();
    await scope.getByText(`Copied ${file}`, { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), actual);
    return file;
  }
  async function checkTabs(scope, quick = false) {
    const files = [];
    const tabs = scope.getByRole("tab");
    assert.deepEqual(
      await tabs.allTextContents(),
      quick
        ? ["HTML", "TypeScript"]
        : path === "reorder"
          ? ["Component", "Template", "Service", "Data"]
          : ["Component", "Template", "Service"],
    );
    for (const tab of await tabs.all()) {
      await tab.click();
      await scope.getByRole("tab", { name: await tab.textContent(), selected: true }).waitFor();
      files.push(await checkFile(scope));
    }
    return files;
  }
  const quick = page.locator("article > guide-implementation[entry]");
  const quickFiles = [`${selector}.component.html`, `${selector}.component.ts`];
  await quick.getByRole("tab", { name: "HTML", selected: true }).waitFor();
  assert.deepEqual(await quick.locator("ol code").allTextContents(), [
    path === "developer"
      ? '@import "@24vlh/jsy-css/developer.css";'
      : '@import "@24vlh/jsy-css/all.css";',
    `import { ${component} } from "./${selector}.component";`,
    component,
    "imports",
    `<div class="jsy"><${selector} /></div>`,
  ]);
  assert.deepEqual(await checkTabs(quick, true), quickFiles);
  // The reader has the two displayed files, without any neighbouring guide examples.
  const source = await readFile(`dist/docs/browser/examples/${path}/${quickFiles[1]}`, "utf8");
  assert.ok(source.includes(`templateUrl: "./${quickFiles[0]}"`), path);
  for (const { fileName } of ts.preProcessFile(source).importedFiles) {
    assert.doesNotMatch(fileName, /^[./]/, `${path} requires an extra file: ${fileName}`);
  }
  assert.equal(await stages.locator(selector).count(), 1);
  assert.equal(
    await stages.filter({ has: page.locator(selector) }).getAttribute("entry"),
    quickFiles[1],
  );
  const walkthrough = page.locator("article > guide-implementation:not([entry])");
  await walkthrough.getByRole("tab").first().waitFor();
  await walkthrough.getByRole("tab", { name: "Component", selected: true }).waitFor();
  const expected = await checkTabs(walkthrough);
  const sources = await Promise.all(
    expected
      .filter((name) => name.endsWith(".ts"))
      .map((name) => readFile(`projects/docs/src/examples/${path}/${name}`, "utf8")),
  );
  const imports = await page.locator("guide-imports > section pre code").first().textContent();
  assert.deepEqual(jsyImports(imports), jsyImports(sources.join("\n")), path);
  for (const stage of await stages.all()) {
    const trigger = stage.getByRole("button", { name: /^Code for / });
    await trigger.click();
    const modal = stage.locator("dialog.jsy-manual__source:modal");
    await modal.locator("pre code").first().waitFor();
    const entry = await stage.getAttribute("entry");
    if (entry === quickFiles[1]) {
      assert.deepEqual(await checkTabs(modal, true), quickFiles);
      assert.equal(
        await modal.getByRole("tab", { name: "HTML" }).getAttribute("id"),
        "dialog-files-tab-html",
      );
    } else if (entry) assert.equal(await checkFile(modal), entry);
    else assert.deepEqual(await checkTabs(modal), expected);
    await page.keyboard.press("Escape");
    await modal.waitFor({ state: "hidden" });
    assert.ok(await focused(trigger));
  }
}

async function documentation(page) {
  const fixtures = [
    ["dialogs", "Dialogs"],
    ["buttons", "Buttons"],
    ["fields", "Labelled fields"],
    ["display", "Display settings", "colour"],
    ["tabs", "Tabs"],
    ["notifications", "Result announcements"],
    ["menus", "Command menus"],
    ["searchable-selection", "Searchable selection"],
    ["quantities", "Quantity input"],
    ["date-time", "Date and time"],
    ["guided-forms", "Guided forms"],
    ["files", "File chooser"],
    ["record-inspector", "Selection and inspection"],
    ["workspace", "Resizable workspace"],
    ["records", "Sortable results"],
    ["cards", "Application panels"],
    ["reorder", "Reorderable lists"],
    ["review", "Review and confirmation", "plan"],
    ["outcomes", "Outcomes and recovery", "transfers"],
    ["batch", "Batch changes", "plan"],
    ["metrics", "Measurement status"],
    ["trends", "Trend inspection"],
    ["inspection", "Inspection findings"],
    ["live-logs", "Live activity"],
    ["developer", "Developer interfaces"],
    ["code", "Code files"],
    ["reading", "Reading progress", "document"],
    ["sharing", "Sharing preview"],
    ["answer-cards", "Answer cards"],
    ["bookmarks", "Saved items and resume", "reading-journey"],
    ["carousel", "Card carousel"],
    ["images", "Image viewer"],
    ["video", "Video player"],
    ["queue", "Programme queue", "playlist"],
  ];
  for (const [path, title, css = path] of fixtures) {
    await visit(page, path, title);
    if (path === "files") {
      const scope = angular(page);
      const name = "only-in-the-preview.txt";
      await scope
        .locator('input[type="file"]')
        .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from("Sample") });
      await scope.getByText(name, { exact: true }).waitFor();
    }
    await manualSources(page, path);
    assert.equal(
      await page.getByRole("link", { name: /Local CSS reference/ }).getAttribute("href"),
      `http://127.0.0.1:4201/${css}.html`,
    );
    await fits(page);
  }
  await visit(page, "start", "Getting started");
  await page.locator("input[name=appearance]").nth(1).check();
  await page.locator("#theme-violet").check();
  await page.locator("input[name=density]").last().check();
  await page.locator("select").selectOption("125");
  await page.locator('.guide[data-jsy-scale="125"]').waitFor();
  await page.reload();
  await page
    .locator(
      '.guide[data-jsy-appearance=dark][data-jsy-theme=violet][data-jsy-density=compact][data-jsy-scale="125"]',
    )
    .waitFor();
  const compact = button(page.locator("compact-tools"), "Next");
  const regular = button(page.locator("print-copies"), "Add copy");
  const before = await styles(compact);
  assert.deepEqual(before, await styles(regular));
  await page.locator("input[name=density]").first().check();
  // A checked native radio precedes the render of the accepted guide setting.
  await page.locator(".guide[data-jsy-density=regular]").waitFor();
  assert.deepEqual(await styles(compact), before);
  const height = (link) => link.evaluate((el) => parseFloat(getComputedStyle(el).minHeight));
  assert.ok((await height(regular)) > (await height(compact)));
  await button(page.locator(".masthead"), "Reset").click();
  await page
    .locator(
      '.guide[data-jsy-appearance=light][data-jsy-theme=rust][data-jsy-density=regular][data-jsy-scale="100"]',
    )
    .waitFor();
  assert.equal(await page.locator("select").inputValue(), "100");

  // Exercise all four controls in a single turn so no render can separate them.
  const stored = await page.locator(".masthead form").evaluate((form) => {
    form.querySelector('input[value="dark"]').click();
    form.querySelector("#theme-violet").click();
    form.querySelector('input[value="compact"]').click();
    const scale = form.querySelector("select");
    scale.value = "125";
    scale.dispatchEvent(new Event("change", { bubbles: true }));
    return JSON.parse(localStorage.getItem("jsy-angular-guide"));
  });
  assert.deepEqual(stored, {
    appearance: "dark",
    theme: "violet",
    density: "compact",
    scale: "125",
  });
  await page
    .locator(
      '.guide[data-jsy-appearance=dark][data-jsy-theme=violet][data-jsy-density=compact][data-jsy-scale="125"]',
    )
    .waitFor();
}

async function panels() {
  const { page } = await consumer("docs", {
    viewport: { width: 1366, height: 768 },
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  await visit(page, "cards", "Application panels");
  const root = angular(page).locator("report-panel");
  const negative = (root) => root.locator(".jsy-button--negative");
  {
    const edit = button(root, "Edit");
    const copy = button(root, "Copy");
    await copy.click();
    await root.getByText("Report ID copied.", { exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "readings-harbour-morning-0600-0800",
    );
    assert.equal(await root.locator(".jsy-trend__line--comparison").count(), 2);
    assert.ok(
      await root
        .locator(".jsy-trend__line--comparison")
        .evaluateAll((paths) => paths.every((p) => getComputedStyle(p).strokeDasharray !== "none")),
    );
    await page.setViewportSize({ width: 520, height: 400 });
    await edit.press("Enter");
    const dialog = root.locator("dialog:modal");
    const title = dialog.getByLabel("Report title");
    await title.waitFor();
    assert.ok(await focused(title));
    const footer = dialog.locator(".jsy-dialog__footer");
    const before = await footer.boundingBox();
    assert.ok(before.y + before.height <= 400);
    await title.fill("Evening notes");
    const notes = dialog.getByLabel("Notes");
    await notes.fill("Clear");
    await notes.scrollIntoViewIfNeeded();
    assert.ok(await dialog.locator(".jsy-dialog__body").evaluate((el) => el.scrollTop > 0));
    assert.deepEqual(await footer.boundingBox(), before);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await focused(edit));
    await edit.press("Enter");
    await title.waitFor();
    assert.equal(await title.inputValue(), "Evening notes");
    await button(dialog, "Save").press("Enter");
    await root.getByRole("heading", { name: "Evening notes" }).waitFor();
    assert.equal(await root.locator("[data-notes]").textContent(), "Clear");
    await edit.press("Enter");
    await title.fill("Unsaved");
    await notes.fill("Another draft");
    assert.equal(await negative(root).textContent(), "Discard edits");
    await negative(root).press("Enter");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await focused(edit));
    await edit.press("Enter");
    await title.waitFor();
    assert.equal(await title.inputValue(), "Evening notes");
    assert.equal(await notes.inputValue(), "Clear");
    await negative(root).press("Enter");
    await dialog.waitFor({ state: "hidden" });
    const data = button(root, "Data table");
    await page.setViewportSize({ width: 390, height: 320 });
    await data.press("Enter");
    const tableBody = dialog.locator(".jsy-dialog__body");
    await tableBody.waitFor();
    assert.ok(await dialog.evaluate((el) => el.clientHeight === el.scrollHeight));
    assert.ok(await tableBody.evaluate((el) => el.clientHeight < el.scrollHeight));
    assert.ok(
      await tableBody
        .locator(".jsy-table-scroll")
        .evaluate((el) => el.clientHeight === el.scrollHeight),
    );
    await button(dialog, "Copy table").press("Enter");
    await dialog.getByText("Table copied.").waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "Time\tNorth basin\tEast channel\n06:00\t1\t3\n07:00\t2\t3\n08:00\t3\t2",
    );
    await button(dialog, "Close").press("Enter");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await focused(data));
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  await page.locator("input[name=density][value=compact]").check();
  await page.locator('.guide[data-jsy-density="compact"]').waitFor();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  {
    const copy = button(root, "Copy");
    assert.equal((await copy.boundingBox()).height, 38);
    await copy.click();
    await root.getByText("Select the text and copy it manually.").waitFor();
  }
  await page.close();
}

async function narrow() {
  const { page } = await consumer("docs", {
    viewport: { width: 320, height: 710 },
    hasTouch: true,
    forcedColors: "active",
    reducedMotion: "reduce",
  });
  await visit(page, "dialogs", "Dialogs");
  await button(page, "Display").tap();
  await page.locator("select").selectOption("200");
  await page.locator('.guide[data-jsy-scale="200"]').waitFor();
  await button(page, "Display").tap();
  await page.locator(".masthead form").waitFor({ state: "hidden" });
  for (const name of [
    "Dialogs",
    "Buttons",
    "Labelled fields",
    "Display settings",
    "Result announcements",
    "Tabs",
    "Command menus",
    "Searchable selection",
    "Quantity input",
    "Date and time",
    "Guided forms",
    "File chooser",
    "Selection and inspection",
    "Resizable workspace",
    "Sortable results",
    "Application panels",
    "Reorderable lists",
    "Review and confirmation",
    "Outcomes and recovery",
    "Batch changes",
    "Measurement status",
    "Trend inspection",
    "Inspection findings",
    "Live activity",
    "Developer interfaces",
    "Code files",
    "Reading progress",
    "Sharing preview",
    "Answer cards",
    "Saved items and resume",
    "Card carousel",
    "Image viewer",
    "Video player",
    "Programme queue",
    "Getting started",
  ]) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await button(page, "Browse").tap();
    await openTopic(page, name, true);
    await page.locator("#navigation").waitFor({ state: "hidden" });
    await page.getByRole("heading", { level: 1, name }).waitFor();
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
      for (const d of document.querySelectorAll("details")) d.open = true;
    });
    if (name !== "Getting started") {
      await angular(page)
        .getByRole("button", { name: /^Code for / })
        .tap();
      await angular(page).locator("pre code").first().waitFor();
      await fits(page);
      await button(angular(page), "Close").tap();
    }
    await fits(page);
    if (name === "Programme queue") {
      await touchQueue(page);
      await fits(page);
    }
    if (name === "Video player") {
      const heading = angular(page).locator(".jsy-manual__heading");
      assert.ok(
        await heading.evaluate((el) => {
          const title = el.querySelector("h2").getBoundingClientRect();
          return el.querySelector("button").getBoundingClientRect().top >= title.bottom;
        }),
        "Give the example title its own line at twice the text size",
      );
      await touchVideo(page);
      await fits(page);
    }
    if (name === "Image viewer") {
      await touchImages(page);
      await fits(page);
    }
    if (name === "Card carousel") {
      await touchCarousel(page);
      await fits(page);
    }
    if (name === "Saved items and resume") {
      await touchBookmarks(page);
      await fits(page);
    }
    if (name === "Answer cards") {
      await touchAnswers(page);
      await fits(page);
    }
    if (name === "Sharing preview") {
      await touchSharing(page);
      await fits(page);
    }
    if (name === "Reading progress") {
      await touchReading(page);
      await fits(page);
    }
    if (name === "Developer interfaces") {
      await touchDeveloper(page);
      await fits(page);
    }
    if (name === "Measurement status") {
      await touchMetric(page);
      await fits(page);
    }
    if (name === "Trend inspection") {
      await touchTrend(page);
      await fits(page);
    }
    if (name === "Code files") {
      await touchCode(page);
      await fits(page);
    }
    if (name === "Inspection findings") {
      await touchInspection(page);
      await fits(page);
    }
    if (name === "Live activity") {
      await touchLog(angular(page));
      await fits(page);
    }
    if (name === "Outcomes and recovery") {
      await touchOutcomes(angular(page));
    }
    if (name === "Batch changes") {
      await touchBatch(page, fits);
      await fits(page);
    }
    if (name === "Review and confirmation") {
      await touchReview(angular(page));
    }
    if (name === "Reorderable lists") {
      {
        const area = angular(page);
        await button(area, "Arrange").tap();
        await button(area, "Move Files up").tap();
        await area.getByText("Files moved to position 2 of 4.").waitFor();
        await fits(page);
        await button(area, "Cancel").tap();
      }
    }
    if (name === "Application panels") {
      const area = angular(page);
      await button(area, "Edit").tap();
      await button(area, "Discard edits").tap();
      await button(area, "Data table").tap();
      await button(area, "Close").tap();
      await fits(page);
    }
    if (name === "Sortable results") {
      const area = angular(page);
      await button(area, "Reports").tap();
      await area.locator('thead th:last-child[aria-sort="ascending"]').waitFor();
      await button(area, "Next").tap();
      await area.locator('[aria-label="Page 2"][aria-current="page"]').waitFor();
      await area.locator('[aria-current="page"]:focus').waitFor();
      await fits(page);
    }
    if (name === "Resizable workspace") {
      const area = angular(page);
      assert.equal(await area.getByRole("separator").count(), 0);
      await area.getByText("Pier survey", { exact: true }).tap();
      await area.getByRole("heading", { name: /P08/ }).waitFor();
      await button(area, "Hide list").tap();
      await button(area, "Show list").tap();
      await button(area, "Back to list").tap();
      await area.locator(".jsy-workspace__item:focus").waitFor();
      assert.ok(await focused(area.locator("[aria-current=true]")));
      await fits(page);
    }
    if (name === "Selection and inspection") {
      await button(angular(page), "Select visible").tap();
      await button(angular(page), "Review selected").tap();
      const review = page.getByRole("dialog");
      await review.waitFor();
      assert.ok(await review.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await button(review, "Close review").tap();
      await review.waitFor({ state: "hidden" });
    }
    if (name === "Dialogs") {
      await button(angular(page), "Edit title").tap();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await button(dialog, "Cancel").tap();
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await focused(button(angular(page), "Edit title")));
    }
  }
  await page.close();
}

async function selective() {
  const { page, requests } = await consumer("button");
  await page.goto(origin);
  const control = page.locator("button");
  await control.waitFor();
  assert.equal(await control.textContent(), "Count 0");
  assert.deepEqual(
    requests,
    new Set(["index.html", "main.js", "css/foundation.css", "css/components/button.css"]),
  );
  await control.click();
  await button(page, "Count 1").press("Space");
  await button(page, "Count 2").waitFor();
  assert.ok(await control.isDisabled());
  await control.evaluate((el) => el.click());
  assert.equal(await control.textContent(), "Count 2");
  const code = await readFile("dist/button/browser/main.js", "utf8");
  assert.match(code, /jsyButton/);
  assert.doesNotMatch(
    code,
    /jsyDialog|closeRequested|showModal|jsySurface|jsyDisplayControls|jsyFieldControl|jsy-field|jsy-announcements|jsy-tabs|jsy-command-menu|jsy-search-select|jsy-quantity|jsy-date-time|jsy-file-chooser|jsy-scoped-selection|jsy-workspace|jsyReading|jsy-document__markers|jsy-developer|jsy-code-block|jsy-code-files|jsy-programme-queue|extendRequested|jsy-player|timeObserved|playbackFailed|jsy-image-viewer|jsyImageFigure|jsy-carousel|jsyCarouselItem|moreRequested|jsy-bookmarks|jsySave|clearHistoryRequested|jsy-question|jsy-recall|answerRequested|jsy-sharing|shareRequested|jsy-inspection|previewRequested|jsy-trend|rangeRequested|jsy-metric|findingRequested|jsy-live-log|jsy-outcomes|acknowledgeRequested|jsy-review|confirmRequested|jsy-reorder|moveRequested|orderProposed|jsy-result-window|jsySort|sortRequested|pageRequested|retryRequested|collapseRequested|sizeChanged|selectVisibleRequested|inspectRequested|filesProposed|jsyGuidedForm|jsyFormStep|reviewRequested|partsChanged|queryChanged|commandRequested|selectionRequested|dismissRequested|guide-app/,
  );
  const stats = JSON.parse(await readFile("dist/button/browser-stats.json", "utf8"));
  const inputs = Object.keys(stats.outputs["main.js"].inputs).join("\n");
  assert.match(inputs, /node_modules\/@24vlh\/jsy-angular\//);
  assert.doesNotMatch(
    inputs,
    /node_modules\/@angular\/(?:forms|router)\/|jsy-angular-(?:content|forms|media|operations)|projects\/jsy-angular\/src/,
  );
  await page.close();

  const { page: full } = await consumer("docs");
  await visit(full, "dialogs", "Dialogs");
  await button(angular(full), "Edit title").click();
  await checkImports(full, [
    "dialog:modal",
    "dialog:modal input",
    "dialog:modal button[type=submit]",
  ]);

  await visit(full, "fields", "Labelled fields");
  await button(angular(full), "Check title").click();
  await angular(full).getByRole("alert").waitFor();
  await checkImports(full, [
    "#report-title",
    "#report-title-hint",
    "#report-title-error",
    'report-fields form[aria-label="Title check"] button[type=submit]',
  ]);

  await visit(full, "display", "Display settings");
  await checkImports(full, [
    "reading-preview article",
    "reading-preview article button",
    "reading-preview fieldset",
    "reading-preview [name=theme]",
    "reading-preview .jsy-checkbox",
  ]);
  await visit(full, "notifications", "Result announcements");
  await checkImports(full, [
    "jsy-announcements",
    "jsy-announcements .jsy-toast-region__stack",
    "jsy-announcements .jsy-notice--error",
    "jsy-announcements .jsy-notice--success button",
    "report-results .jsy-checkbox",
  ]);
  await visit(full, "tabs", "Tabs");
  await checkImports(full, [
    "jsy-tabs .jsy-tabs",
    "jsy-tabs [aria-selected=true]",
    "jsy-tabs [role=tabpanel]:visible",
    "jsy-tabs .jsy-status",
    "station-views label:first-child input",
  ]);
  await visit(full, "menus", "Command menus");
  // Swapping stylesheets reflows the guide around the controls. Keep the
  // pointer away from the sample so both measurements have the same hover state.
  await full.mouse.move(0, 0);
  await button(angular(full), "Selection commands").press("Enter");
  await angular(full).getByRole("menu").waitFor();
  await angular(full).locator("[role=menuitem]:focus").waitFor();
  await checkImports(full, [
    "jsy-command-menu [popovertarget]",
    "jsy-command-menu .jsy-icon",
    "jsy-command-menu .jsy-menu",
    "jsy-command-menu [role=menuitem]:first-child",
    "station-commands .jsy-status--warning",
    "station-commands label input >> nth=0",
  ]);
  await visit(full, "searchable-selection", "Searchable selection");
  await button(angular(full), "Browse stations").press("Enter");
  await angular(full).getByRole("listbox").waitFor();
  await checkImports(full, [
    "#report-station",
    "#report-station-options",
    "jsy-search-select [role=option]:first-child",
    "jsy-search-select .jsy-icon",
    "jsy-search-select [aria-haspopup=listbox]",
  ]);
  await visit(full, "quantities", "Quantity input");
  await checkImports(full, [
    "jsy-quantity .jsy-quantity",
    "#water-depth",
    "#water-depth-hint",
    'jsy-quantity [aria-label="Increase depth"]',
    "depth-editor button[type=submit]",
  ]);
  await visit(full, "date-time", "Date and time");
  await checkImports(full, [
    "jsy-date-time .jsy-date-time",
    "#visit-date",
    "#visit-time",
    "#visit-hint",
    "visit-editor button[type=submit]",
  ]);
  await visit(full, "guided-forms", "Guided forms");
  await button(angular(full), "Continue").click();
  await full.locator("#plan-name-error").waitFor();
  await checkImports(full, [
    "report-plan .jsy-steps",
    "report-plan [aria-current=step]",
    "report-plan [aria-current=step] .jsy-steps__number",
    "#plan-name",
    "#plan-name-error",
    "#plan-target",
    "report-plan fieldset",
    'report-plan [value="Map"]',
    "report-plan button[type=submit]",
    "report-plan summary",
  ]);
  await visit(full, "files", "File chooser");
  await button(angular(full), "Try two files").click();
  await full.locator("jsy-file-chooser li").first().waitFor();
  await checkImports(full, [
    "jsy-file-chooser .jsy-file-drop",
    "jsy-file-chooser .jsy-icon",
    "#report-files",
    "#report-files-hint",
    "jsy-file-chooser .jsy-file-list",
    "jsy-file-chooser li:first-child",
    "jsy-file-chooser li:first-child button",
    "report-attachments label:first-child .jsy-checkbox",
  ]);
  await visit(full, "record-inspector", "Selection and inspection");
  await button(angular(full), "Select visible").click();
  await button(angular(full), "Review selected").click();
  await full.locator("dialog:modal").waitFor();
  await checkImports(full, [
    "#archive",
    "#record-search",
    "jsy-scoped-selection .jsy-collection",
    "jsy-scoped-selection li:first-child",
    "jsy-scoped-selection [aria-current=true]",
    "jsy-scoped-selection li:first-child input",
    "archive-desk .jsy-notice",
    "dialog:modal",
    "dialog:modal button",
  ]);
  await visit(full, "workspace", "Resizable workspace");
  await checkImports(full, [
    "jsy-workspace .jsy-workspace__panes",
    "jsy-workspace .jsy-workspace__divider",
    "jsy-workspace .jsy-workspace__detail",
    "jsy-workspace [aria-current=true]",
    "jsy-workspace .jsy-range",
    "jsy-workspace .jsy-facts",
    "jsy-workspace .jsy-facts div:first-child dd",
    "jsy-workspace [aria-expanded]",
    "jsy-workspace [aria-expanded] svg",
  ]);
  await visit(full, "records", "Sortable results");
  await checkImports(full, [
    "#station-name",
    "#station-reply",
    "jsy-result-window .jsy-table-scroll",
    "jsy-result-window caption",
    "jsy-result-window th[aria-sort] button",
    "jsy-result-window tbody tr:first-child td:last-child",
    "jsy-result-window nav",
    "jsy-result-window nav button:first-child",
    "jsy-result-window [aria-current=page]",
  ]);
  await visit(full, "cards", "Application panels");
  await button(angular(full), "Edit").click();
  await checkImports(full, [
    "report-panel .jsy-card__header",
    "report-panel .jsy-facts__value",
    "report-panel .jsy-trend__plot",
    "report-panel .jsy-card__actions svg",
    "report-panel .jsy-table--actions tbody tr:first-child td:last-child",
    "dialog:modal .jsy-dialog__body",
    "dialog:modal .jsy-button--negative",
    "#desk-notes",
  ]);
  await visit(full, "reorder", "Reorderable lists");
  await checkImports(full, [
    "quick-access .jsy-card__title",
    "quick-access .jsy-launcher",
    "quick-access .jsy-launcher li:first-child a",
  ]);
  await visit(full, "reorder", "Reorderable lists");
  await button(angular(full), "Arrange").click();
  await checkImports(full, [
    "quick-access jsy-reorder .jsy-checkbox",
    "quick-access jsy-reorder .jsy-reorder",
    "quick-access jsy-reorder li:first-child .jsy-reorder__handle",
    "quick-access jsy-reorder li:first-child [data-move=up]",
    "quick-access jsy-reorder li:first-child [data-move=down] svg",
    "quick-access jsy-reorder .jsy-button--primary",
  ]);
  await visit(full, "review", "Review and confirmation");
  await angular(full)
    .getByRole("combobox", { name: "Simulation", exact: true })
    .selectOption("offline");
  await button(angular(full), "Review change").click();
  await angular(full).getByRole("alert").waitFor();
  await checkImports(full, [
    "report-schedule .jsy-card__title",
    "report-schedule > div > .jsy-comparison .jsy-comparison__values",
    "#report-simulation",
    "jsy-review dialog:modal",
    "jsy-review .jsy-dialog__body",
    "jsy-review .jsy-comparison__row",
    "jsy-review .jsy-dependencies__children li:first-child",
    "jsy-review .jsy-notice",
    "jsy-review .jsy-select",
    "jsy-review button[type=submit]",
  ]);
  await visit(full, "reading", "Reading progress");
  await checkImports(full, [
    ".jsy-document__layout",
    ".jsy-contents a[aria-current]",
    "progress.jsy-progress",
    ".jsy-document__body section:first-child .jsy-checkbox",
    ".jsy-document__body section:first-child button",
    "#circles",
    ".jsy-media",
  ]);
  await visit(full, "developer", "Developer interfaces");
  await checkImports(full, [
    "jsy-developer .jsy-project",
    ".jsy-project__header",
    ".jsy-project__tabs a[aria-current]",
    ".jsy-project__tree a[aria-current]",
    ".jsy-developer__tasks a:first-child",
    ".jsy-developer__title",
    "jsy-code-block pre",
    "jsy-code-block button:first-child",
  ]);
  await visit(full, "metrics", "Measurement status");
  await checkImports(full, [
    "jsy-metric dl.jsy-metric",
    "jsy-metric .jsy-status",
    "jsy-metric button:first-child",
    "#traffic-source",
    "#traffic-response",
  ]);
  await visit(full, "trends", "Trend inspection");
  await angular(full).locator("summary").click();
  await checkImports(full, [
    "#traffic-gateway",
    ".jsy-trend__chart",
    ".jsy-trend__line--comparison >> nth=0",
    ".jsy-range",
    "jsy-trend summary",
    "tr[aria-current] button",
    "tr[aria-current] td:first-of-type",
  ]);
  await visit(full, "queue", "Programme queue");
  await angular(full).locator(".jsy-poster").press("Enter");
  await angular(full).locator("dialog:modal a[aria-current=time]").waitFor();
  await full.mouse.move(0, 0);
  await checkImports(full, [
    ".jsy-poster",
    ".jsy-poster__play",
    ".jsy-poster svg",
    "dialog:modal",
    "dialog:modal .jsy-dialog__header button",
    ".jsy-playlist__layout",
    "jsy-programme-queue",
    ".jsy-playlist__entry",
    ".jsy-playlist__duration",
    ".jsy-playlist__heading >> nth=0",
    "a[aria-current=time]",
    ".jsy-video",
    "video",
    ".jsy-video__time >> nth=0",
    "summary",
  ]);
  await full.keyboard.press("Escape");
  await visit(full, "video", "Video player");
  await full.mouse.move(0, 0);
  await checkImports(full, [
    ".jsy-video",
    ".jsy-media",
    "video",
    ".jsy-video__heading",
    ".jsy-video__time >> nth=0",
    ".jsy-video__transcript",
    "summary",
    "select",
    ".jsy-card",
    ".jsy-card__actions button:first-child",
  ]);
  await visit(full, "images", "Image viewer");
  await full.mouse.move(0, 0);
  await angular(full).locator(".jsy-gallery a").first().press("Enter");
  await angular(full).locator(".jsy-viewer__stage:not([aria-busy]) img").waitFor();
  await checkImports(full, [
    ".jsy-gallery",
    ".jsy-gallery li:first-child .jsy-media",
    ".jsy-gallery li:first-child img",
    ".jsy-gallery li:last-child .jsy-media__expand",
    ".jsy-gallery li:last-child .jsy-icon[data-arrows]",
    ".jsy-gallery li:last-child .jsy-icon[data-magnifier]",
    "dialog:modal",
    ".jsy-viewer__controls",
    ".jsy-viewer__controls button:first-child",
    ".jsy-viewer__stage",
    ".jsy-viewer__caption",
  ]);
  await visit(full, "carousel", "Card carousel");
  await full.mouse.move(0, 0);
  await checkImports(full, [
    ".jsy-carousel",
    ".jsy-carousel__header",
    ".jsy-carousel__controls button:first-of-type",
    ".jsy-carousel__arrow >> nth=0",
    ".jsy-carousel__track",
    "li:first-child .jsy-card",
    "li:first-child .jsy-card__media svg",
    "li:first-child a",
  ]);
  await visit(full, "bookmarks", "Saved items and resume");
  await full.mouse.move(0, 0);
  await button(angular(full), "Save passage").press("Space");
  await angular(full).locator("jsy-bookmarks a").waitFor();
  await checkImports(full, [
    ".jsy-contents",
    ".jsy-document__layout",
    ".jsy-prose p >> nth=0",
    ".jsy-media",
    "button[aria-pressed=true]",
    ".jsy-checkbox",
    "#bells-time",
    "jsy-bookmarks .jsy-collection__row",
    "jsy-bookmarks a",
    "jsy-bookmarks .jsy-icon",
  ]);
  await visit(full, "answer-cards", "Answer cards");
  // Removing the guide shell changes the available width. Keep the chart grid at its
  // measured width so the container-relative prompt is compared at the same size.
  await angular(full)
    .locator("tide-practice .jsy-grid")
    .evaluate((grid) => {
      grid.style.inlineSize = getComputedStyle(grid).inlineSize;
    });
  await checkImports(full, [
    ".jsy-answer-card--pick >> nth=0",
    ".jsy-question__prompt >> nth=0",
    ".jsy-question__options >> nth=0",
    ".jsy-choice >> nth=0",
    ".jsy-radio >> nth=0",
    ".jsy-answer-card__diagram >> nth=0",
    "jsy-question button >> nth=0",
  ]);
  await visit(full, "sharing", "Sharing preview");
  await checkImports(full, [
    "#film-address",
    "#film-time",
    "jsy-sharing .jsy-actions",
    "jsy-sharing button",
    "jsy-sharing .jsy-icon",
    "jsy-sharing .jsy-segmented",
    "jsy-sharing label:has(input:checked)",
    ".jsy-figure__credit",
    ".jsy-media",
  ]);
  await visit(full, "code", "Code files");
  await checkImports(full, [
    "jsy-code-block pre",
    ".jsy-code__line >> nth=0",
    ".jsy-code__tools button:first-child",
    ".jsy-tabs__tab[aria-selected=true]",
    ".jsy-checkbox",
    "jsy-code-block .jsy-icon",
  ]);
  await visit(full, "inspection", "Inspection findings");
  await angular(full).locator("jsy-inspection summary").click();
  await checkImports(full, [
    "jsy-inspection .jsy-icon",
    ".jsy-workspace__panes",
    ".jsy-workspace__item[aria-current]",
    ".jsy-workspace__detail summary",
    ".jsy-status--warning >> nth=0",
    ".jsy-facts dd >> nth=0",
    "#sample-policy",
    "#sample-response",
  ]);
  await visit(full, "live-logs", "Live activity");
  const monitor = angular(full);
  await monitor.getByRole("checkbox").last().check();
  await button(monitor, "Review selected (1)").click();
  await monitor.locator("dialog:modal").waitFor();
  await checkImports(full, [
    "jsy-live-log .jsy-log",
    ".jsy-log__entry:last-child",
    ".jsy-log__entry:last-child .jsy-checkbox",
    ".jsy-status--warning",
    "input[type=search]",
    "dialog:modal textarea",
    "dialog:modal .jsy-button--primary",
  ]);
  await visit(full, "outcomes", "Outcomes and recovery");
  await angular(full).getByRole("checkbox", { name: "Retry Visibility log" }).check();
  await button(angular(full), "Review retry").click();
  await angular(full).getByRole("dialog").waitFor();
  await checkImports(full, [
    "archive-results .jsy-card__title",
    "archive-results .jsy-outcomes",
    "jsy-outcomes .jsy-outcomes > li:first-child",
    "jsy-outcomes .jsy-status--warning",
    "jsy-outcomes progress:not([value])",
    "jsy-outcomes progress[value='2']",
    "jsy-outcomes .jsy-checkbox",
    "jsy-outcomes dialog:modal",
    "jsy-outcomes .jsy-comparison__row",
    "jsy-outcomes .jsy-dependencies__children",
    "jsy-outcomes button[type=submit]",
  ]);
  await visit(full, "batch", "Batch changes");
  const rollout = full.locator("station-rollout");
  await button(rollout, "Select visible").click();
  await button(rollout, "Review changes").click();
  await rollout.locator("dialog:modal").waitFor();
  await checkImports(full, [
    "#station-name",
    ".jsy-collection__item >> nth=0",
    ".jsy-checkbox >> nth=0",
    "jsy-review dialog:modal",
    ".jsy-comparison__row >> nth=0",
    ".jsy-dependencies__children",
    "jsy-review button[type=submit]",
  ]);
  await visit(full, "batch", "Batch changes");
  await button(rollout, "Select visible").click();
  await button(rollout, "Review changes").click();
  await button(rollout, "Apply schedule").click();
  await button(rollout, "Check status West Point").waitFor();
  await checkImports(full, [
    ".jsy-notice",
    ".jsy-card__title",
    ".jsy-outcomes",
    ".jsy-status--warning",
    ".jsy-outcomes button",
  ]);
  await full.close();
}

// Load only the files a reader would copy from the implementation section.
async function checkImports(full, parts) {
  const block = await full.locator("guide-imports > section pre code").last().textContent();
  const files = Array.from(block.matchAll(/@24vlh\/jsy-css\/([\w/-]+\.css)/g), (match) => match[1]);
  if (new URL(full.url()).pathname === "/developer") assert.deepEqual(files, ["developer.css"]);
  else assert.equal(files[0], "foundation.css");
  assert.ok(!files.includes("all.css"));
  const measure = () => Promise.all(parts.map((sel) => styles(angular(full).locator(sel))));
  const before = await measure();
  await full.evaluate(async (files) => {
    const all = document.querySelector('[href="/css/all.css"]');
    for (const file of files) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `/css/${file}`;
      const ready = new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = reject;
      });
      all.before(link);
      await ready;
    }
    document.querySelector('[href="/css/guide.css"]').remove();
    all.remove();
  }, files);
  assert.deepEqual(await measure(), before);
}

try {
  await guideShell();
  console.log("Guide shell, catalogue, search and mobile navigation passed.");
  await ownership();
  console.log("Installed ownership and markup replacement passed.");
  const { page } = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await controls(page);
  await documentation(page);
  await page.close();
  console.log("Angular controls, recovery, navigation, settings and copies passed.");
  await feedback();
  await displaySettings();
  console.log(
    "Field relationships, stale responses, independent settings and confirmation passed.",
  );
  await interactionExamples();
  console.log(
    "Announcements, tabs, commands, search, quantity, date/time, guided form, file chooser, selection, inspection and results table interactions passed.",
  );
  await panels();
  console.log("Application panels, draft recovery, copying and scrollable dialogs passed.");
  await workspaces();
  console.log("Workspace dragging, cancellation, focus, stacking and restoration passed.");
  await orders();
  console.log("Reordering, cancellation, stale drops and touch passed.");
  await reviews();
  console.log("Review invalidation, blocked changes and attempt inspection passed.");
  const activity = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await activity.page.clock.install();
  await visit(activity.page, "live-logs", "Live activity");
  await checkLog(activity.page, angular(activity.page));
  await activity.page.close();
  console.log("Live activity, retained lines, filtering, review and copy recovery passed.");
  const handbook = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await visit(handbook.page, "developer", "Developer interfaces");
  await developerFlow(handbook.page);
  await handbook.page.close();
  console.log("Developer navigation, history, review, recovery and literal code copying passed.");
  const network = await consumer("docs");
  await visit(network.page, "metrics", "Measurement status");
  await metricFlow(network.page, openTopic);
  await network.page.close();
  console.log("Measurement age, failed refresh, missed readings and late gateway replies passed.");
  const traffic = await consumer("docs");
  await visit(traffic.page, "trends", "Trend inspection");
  await trendFlow(traffic.page);
  await traffic.page.close();
  console.log("Trend inspection, gaps, comparison values and window changes passed.");
  const sources = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await visit(sources.page, "code", "Code files");
  await codeFlow(sources.page);
  await sources.page.close();
  console.log("File selection, wrapping, exact copy, denial and late clipboard replies passed.");
  await verifyFilms("dist/docs/browser/films");
  const queueGuide = await consumer("docs");
  await visit(queueGuide.page, "queue", "Programme queue");
  await theatrePlayback(queueGuide.page);
  await queueFlow(queueGuide.page);
  await queueGuide.page.close();
  console.log("Programme queue, chapter links, paging and theatre return passed.");
  const videoGuide = await consumer("docs");
  await visit(videoGuide.page, "video", "Video player");
  await videoFlow(videoGuide.page);
  await playbackGroup(videoGuide.page);
  await videoGuide.page.close();
  console.log("Video playback, timed cues, source changes and retry passed.");
  const images = await consumer("docs");
  await visit(images.page, "images", "Image viewer");
  await imagesFlow(images.page);
  await images.page.close();
  console.log("Image controls, navigation, detail, retry, focus and link fallback passed.");
  const carousel = await consumer("docs");
  await visit(carousel.page, "carousel", "Card carousel");
  await carouselFlow(carousel.page);
  await carousel.page.close();
  console.log("Carousel navigation, loading, focus, resize and destinations passed.");
  const bookmarks = await consumer("docs");
  await visit(bookmarks.page, "bookmarks", "Saved items and resume");
  await bookmarkFlow(bookmarks.page);
  await bookmarks.page.close();
  console.log("Saved items, playback, history, catalogue changes and import review passed.");
  const answers = await consumer("docs");
  await visit(answers.page, "answer-cards", "Answer cards");
  await answerFlow(answers.page);
  await answers.page.close();
  console.log("Answer cards, motion, keyboard interaction and stale results passed.");
  const sharing = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await visit(sharing.page, "sharing", "Sharing preview");
  await sharingFlow(sharing.page);
  await sharing.page.close();
  console.log("Sharing scope, exact address, device cancellation and clipboard recovery passed.");
  const findings = await consumer("docs");
  await visit(findings.page, "inspection", "Inspection findings");
  await inspectionFlow(findings.page);
  await findings.page.close();
  console.log("Inspection findings, rechecks, evidence and output scopes passed.");
  const journal = await consumer("docs");
  await visit(journal.page, "reading", "Reading progress");
  await readingFlow(journal.page, openTopic);
  await journal.page.close();
  console.log("Reading position, read marks, saved places and citation return passed.");
  await outcomes();
  console.log("Per-item outcomes, selective retries and linked attempts passed.");
  const batch = await consumer("docs");
  await visit(batch.page, "batch", "Batch changes");
  await batchFlow(batch.page);
  await batch.page.close();
  console.log("Batch selection, review, reconciliation and selective retry passed.");
  await narrow();
  await selective();
  assert.deepEqual(errors, []);
  console.log("Touch, narrow RTL, 200% text, selective CSS and isolated button passed.");
} finally {
  await browser.close();
}
