import assert from "node:assert/strict";
import { expectClearedAnswer } from "./answer-cards.mjs";
import { followBookmark } from "./bookmarks.mjs";

// Exercise the steps that accompany the displayed quick implementations.
// Keep every action inside the example, including when a second form uses the same labels.
export async function checkQuick(page, path) {
  const local = (tag) => page.locator(tag);
  const act = (scope, name) => scope.getByRole("button", { name, exact: true }).click();
  switch (path) {
    case "queue": {
      const pair = local("study-pair");
      const video = pair.locator("video");
      const entries = pair.locator(".jsy-playlist__entry");
      assert.equal(await entries.count(), 2);
      assert.equal(await entries.first().getAttribute("href"), "films/north-basin.webm");
      await video.focus();
      await video.press("Space");
      await page.waitForFunction(() => document.querySelector("study-pair video").currentTime > 0);
      const old = await video.elementHandle();
      await entries.last().press("Enter");
      await pair.locator("video:focus").waitFor();
      await page.waitForFunction(() => {
        const v = document.querySelector("study-pair video");
        return v.paused && v.duration === 16 && v.currentTime === 0;
      });
      assert.ok(
        await old.evaluate((el) => !el.isConnected && el.paused && !el.hasAttribute("src")),
      );
      await old.dispose();
      await act(pair, "Seek to 0:13");
      await page.waitForFunction(
        () => document.querySelector("study-pair video").currentTime === 13,
      );
      await act(pair, "Find current");
      await pair.locator('a[aria-current="true"]:focus').waitFor();
      assert.equal(await entries.last().getAttribute("aria-current"), "true");
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        () => document.querySelector("study-pair video").currentTime === 0,
      );
      break;
    }
    case "video": {
      const lesson = local("basin-lesson");
      const video = lesson.locator("video");
      for (const second of [3, 9]) {
        await lesson.getByRole("button", { name: `Seek to 0:0${second}` }).press("Enter");
        await lesson.locator("video:focus").waitFor();
        await page.waitForFunction((time) => {
          const v = document.querySelector("basin-lesson video");
          return (
            v.paused &&
            !v.seeking &&
            v.currentTime === time &&
            v.textTracks[0].activeCues?.length === 1 &&
            v.textTracks[0].activeCues[0].startTime === time
          );
        }, second);
        const line = lesson.locator('li:has([aria-current="time"]) span');
        const caption = await video.evaluate((v) => v.textTracks[0].activeCues[0].text);
        // Chromium can advance the active cue before Angular renders the seeked event.
        await line.filter({ hasText: caption }).waitFor();
        assert.equal(await line.innerText(), caption);
      }
      await video.press("Space");
      await page.waitForFunction(
        () => document.querySelector("basin-lesson video").currentTime > 9,
      );
      await video.press("Space");
      await lesson.getByText("Paused", { exact: true }).waitFor();
      break;
    }
    case "images": {
      const map = local("route-map");
      const viewer = map.getByRole("dialog", { name: "Transfer map" });
      await map.locator("a").press("Enter");
      await viewer.locator("section:not([aria-busy]) img").waitFor();
      assert.equal(await viewer.getByRole("button").count(), 2);
      await act(viewer, "Full detail");
      const stage = viewer.locator("section:focus");
      await stage.waitFor();
      const left = await stage.evaluate((el) => el.scrollLeft);
      assert.ok(left > 0);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        (x) => document.querySelector("route-map dialog section").scrollLeft > x,
        left,
      );
      await act(viewer, "Fit image");
      await viewer.locator('button[aria-label="Full detail"]').waitFor();
      assert.equal(await viewer.locator("section").evaluate((el) => el.scrollLeft), 0);
      await page.keyboard.press("Escape");
      await map.locator("a:focus").waitFor();
      break;
    }
    case "carousel": {
      const stories = local("sky-stories");
      const track = stories.locator("ul");
      await track.press("End");
      await stories.locator('button[aria-label="Next article"][aria-disabled="true"]').waitFor();
      await track.press("Home");
      await stories
        .locator('button[aria-label="Previous article"][aria-disabled="true"]')
        .waitFor();
      await page.keyboard.press("Tab");
      const story = stories.locator("a:focus");
      await story.waitFor();
      assert.equal(await story.getAttribute("href"), "https://en.wikipedia.org/wiki/Aurora");
      assert.equal(
        await story.evaluate((el) => {
          const key = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
          return el.dispatchEvent(key);
        }),
        true,
      );
      break;
    }
    case "bookmarks": {
      const article = local("save-article");
      const save = article.getByRole("button", { name: "Save article" });
      const link = article.getByRole("link", { name: "The lantern maker" });
      await save.press("Space");
      await link.waitFor();
      assert.equal(await save.getAttribute("aria-pressed"), "true");
      assert.equal(new URL(await link.evaluate((el) => el.href)).hash, "#lanterns");
      await save.press("Space");
      await link.waitFor({ state: "detached" });
      assert.equal(await save.getAttribute("aria-pressed"), "false");
      await save.press("Enter");
      await followBookmark(page, link, "lanterns");
      await act(article, "Remove · The lantern maker");
      await article.getByText("Your list is empty.").waitFor();
      await article.locator("strong:focus").waitFor();
      break;
    }
    case "answer-cards": {
      const unit = local("unit-choice");
      const answers = unit.getByRole("radio");
      await answers.last().press("Space");
      await unit.getByText("Incorrect. Seconds measure time.").waitFor();
      assert.equal(await unit.locator(".jsy-question__result:visible").count(), 2);
      await page.keyboard.press("ArrowLeft");
      await unit.getByText("Correct. Metres measure height.").waitFor();
      assert.equal(await unit.locator(".jsy-question__result:visible").count(), 1);
      await act(unit, "Try again");
      await expectClearedAnswer(unit);
      await unit.locator("input[value=m]:focus").waitFor();
      break;
    }
    case "sharing": {
      const article = local("article-link");
      const field = article.getByRole("textbox", { name: "Public address" });
      assert.equal(await article.getByRole("radio").count(), 0);
      assert.ok(await field.evaluate((el) => el.readOnly && !el.disabled));
      assert.equal(await field.inputValue(), "https://example.org/notes/tides");
      await act(article, "Copy link");
      await article.getByText("Link copied.", { exact: true }).waitFor();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        await field.inputValue(),
      );
      const help = local("help-link");
      const open = help.getByRole("button", { name: "Get help link" });
      await open.press("Enter");
      const dialog = help.getByRole("dialog", { name: "Help link" });
      await dialog.locator("button:focus").waitFor();
      await act(dialog, "Copy link");
      const address = dialog.locator("#help-address:focus");
      await address.waitFor();
      assert.deepEqual(await address.evaluate((el) => [el.selectionStart, el.selectionEnd]), [
        0,
        (await address.inputValue()).length,
      ]);
      await page.keyboard.press("Control+c");
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        "https://example.org/help/keyboard",
      );
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await help.locator("button:focus").waitFor();
      assert.ok(await open.evaluate((el) => document.activeElement === el));
      break;
    }
    case "code": {
      const pair = local("sample-pair");
      await pair.getByRole("tab", { name: "reading.json" }).press("ArrowRight");
      await pair.getByRole("tab", { name: "reading.ts", selected: true }).waitFor();
      assert.match(await pair.locator("pre code").textContent(), /"m" \| "ft"/);
      await act(pair, "Copy reading.ts");
      await pair.getByText("Copied reading.ts", { exact: true }).waitFor();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        await pair.locator("pre code").textContent(),
      );
      await act(pair, "Wrap lines");
      await pair.getByRole("tab", { name: "reading.ts" }).press("Home");
      await pair.getByRole("tab", { name: "reading.json", selected: true }).waitFor();
      await pair.locator("pre.jsy-code__source--scroll").waitFor();
      assert.equal(await pair.locator("output").textContent(), "");
      break;
    }
    case "inspection": {
      const backup = local("backup-check");
      await act(backup, "Next");
      await backup.getByText("Restore · 2 / 2").waitFor();
      await backup.locator("summary").click();
      await backup.getByText("Run 39", { exact: true }).waitFor();
      await backup.getByText("Review needed · Restore untested").waitFor();
      const device = local("device-check");
      await act(device, "Next");
      await device.getByText(/Time source · 09:16/).waitFor();
      await act(device, "Reconnect drive");
      await device.getByText("Clock · 1 / 1").waitFor();
      assert.equal(await device.getByText(/Time source · 09:16/).count(), 0);
      await act(device, "Repeat outage");
      await device.getByText("Clock · 2 / 2").waitFor();
      await act(device, "Previous");
      await device.getByText("Drive · 1 / 2").waitFor();
      await act(device, "Reconnect drive");
      await device.getByText("Clock · 1 / 1").waitFor();
      break;
    }
    case "trends": {
      const queue = local("queue-depth");
      await queue.locator("summary").click();
      await act(queue, "14:02");
      const slider = queue.getByRole("slider");
      await queue.locator("tr[aria-current] button").filter({ hasText: "14:02" }).waitFor();
      assert.equal(await slider.getAttribute("aria-valuetext"), "14:02 · Waiting 0 jobs");
      await slider.press("ArrowRight");
      await queue.locator("tr[aria-current] button").filter({ hasText: "14:03" }).waitFor();
      assert.equal(await slider.getAttribute("aria-valuetext"), "14:03 · Waiting No sample");
      await slider.press("ArrowRight");
      await queue.locator("tr[aria-current] button").filter({ hasText: "14:04" }).waitFor();
      assert.equal(await slider.getAttribute("aria-valuetext"), "14:04 · Waiting 3 jobs");
      assert.equal(await queue.locator("tr[aria-current] button").textContent(), "14:04");
      const store = local("cold-store");
      await store.getByRole("slider").press("Home");
      await store.getByRole("slider").press("ArrowRight");
      await store.getByText("02:00 · Delivery door opened").waitFor();
      await act(store, "Disconnect probe");
      await store.getByText("Probe offline.", { exact: false }).waitFor();
      assert.equal(await store.locator("svg, table, input").count(), 0);
      assert.equal(await store.getByText(/Delivery door opened/).count(), 0);
      await act(store, "Connect probe");
      await store.getByRole("slider").waitFor();
      assert.equal(
        await store.getByRole("slider").getAttribute("aria-valuetext"),
        "06:00 · Room -2 °C",
      );
      break;
    }
    case "metrics": {
      const ports = local("port-counters");
      const counts = ports.locator("dl > dd:first-of-type");
      await ports.getByText("No data", { exact: true }).waitFor();
      assert.equal((await counts.first().textContent()).trim(), "0");
      assert.equal(await ports.locator("time").count(), 1);
      await ports.getByRole("checkbox").check();
      await ports.getByText("3", { exact: true }).waitFor();
      assert.equal(await ports.locator("time").count(), 2);
      await ports.getByRole("checkbox").uncheck();
      await ports.getByText("No data", { exact: true }).waitFor();
      const disk = local("storage-age");
      const value = disk.locator("dl");
      await act(disk, "Advance 5 min");
      await value.getByText("5 min ago").waitFor();
      assert.equal((await disk.getByRole("status").innerText()).trim(), "");
      await act(disk, "Advance 5 min");
      await value.getByText("Last known").waitFor();
      assert.equal(await value.locator("time").innerText(), "09:00 UTC");
      await act(disk, "Check space · Free space · Archive");
      await value.getByText("Current", { exact: true }).waitFor();
      assert.equal(await value.locator("time").innerText(), "09:10 UTC");
      break;
    }
    case "reading": {
      const manual = local("print-guide");
      const save = manual.locator(".jsy-document__markers button");
      const resume = manual.getByRole("link", { name: /^Resume/ });
      await save.first().click();
      await manual.getByRole("link", { name: "Resume · Page order" }).waitFor();
      await save.last().click();
      await manual.getByRole("link", { name: "Resume · Test copy" }).waitFor();
      assert.equal(await save.first().getAttribute("aria-pressed"), "false");
      await manual.getByRole("link", { name: "Contents", exact: true }).last().click();
      await manual.locator("#print-contents:focus").waitFor();
      await resume.click();
      await manual.locator("#print-proof:focus").waitFor();
      await save.last().click();
      await resume.waitFor({ state: "detached" });
      const edition = local("pocket-edition");
      await edition.getByRole("checkbox").check();
      await edition.getByRole("status").waitFor();
      assert.equal(await edition.getByRole("link", { name: /^Resume/ }).count(), 0);
      assert.equal(await edition.locator("nav a").count(), 1);
      await act(edition, "Show full edition");
      await edition.getByRole("link", { name: "Resume · Ink test" }).waitFor();
      assert.equal(await edition.locator("nav a").count(), 2);
      assert.ok(await edition.locator("input:focus").isVisible());
      break;
    }
    case "developer": {
      const sample = local("command-sample");
      const source = sample.locator("pre");
      await act(sample, "Wrap lines");
      await sample.getByRole("button", { name: "Wrap lines", pressed: false }).waitFor();
      assert.equal(await source.getAttribute("tabindex"), "0");
      await act(sample, "Copy");
      await sample.getByText("Command copied.").waitFor();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        await source.textContent(),
      );
      await act(sample, "Wrap lines");
      await sample.getByRole("button", { name: "Wrap lines", pressed: true }).waitFor();
      assert.equal(await source.getAttribute("tabindex"), null);
      const notes = local("edition-notes");
      await notes.getByRole("link", { name: "Version 1" }).click();
      await notes.getByText(/48 readings/).waitFor();
      await notes.getByRole("link", { name: "Version 2" }).click();
      await notes.getByText(/96 readings/).waitFor();
      break;
    }
    case "live-logs": {
      const build = local("build-log");
      await act(build, "Pause");
      await act(build, "Build next file");
      await act(build, "Build next file");
      await build.getByText("Paused · 2 new").waitFor();
      assert.equal(await build.locator(".jsy-log__entry").count(), 2);
      await act(build, "Resume");
      await build.getByText("Built page 3").waitFor();
      const audio = local("quality-log");
      await audio.getByRole("checkbox").check();
      await audio.getByText("Level restored").waitFor({ state: "detached" });
      assert.deepEqual(await audio.locator(".jsy-log__entry span").allTextContents(), [
        "Left channel clipped",
      ]);
      await audio.getByRole("checkbox").uncheck();
      await audio.getByText("Level restored").waitFor();
      break;
    }
    case "fields": {
      const field = local("folder-name");
      await act(field, "Create folder");
      await field.getByRole("alert").waitFor();
      const input = field.getByRole("textbox");
      assert.ok(await input.evaluate((el) => el.matches(":focus")));
      await input.fill("Notes");
      await input.press("Enter");
      await field.getByText("Created Notes").waitFor();
      const caption = local("caption-limit");
      await caption.getByRole("textbox").fill("Blue");
      await caption.getByText("76 characters left").waitFor();
      break;
    }
    case "display": {
      const preview = local("reading-density");
      await preview.locator("select").selectOption("compact");
      await preview.locator("[data-jsy-density=compact]").waitFor();
      await act(preview, "Reset spacing");
      await preview.locator("[data-jsy-density=regular]").waitFor();
      await act(local("night-chart"), "Night display");
      await local("night-chart").locator("[data-jsy-appearance=light]").waitFor();
      break;
    }
    case "notifications": {
      const scope = local("save-notice");
      await act(scope, "Save draft");
      await act(scope, "Save draft");
      await scope.getByText("Revision 2", { exact: true }).waitFor();
      await act(scope, "Dismiss save Draft saved");
      await scope.getByText("Revision 2", { exact: true }).waitFor({ state: "detached" });
      assert.ok(
        await scope
          .getByRole("button", { name: "Save draft" })
          .evaluate((el) => el.matches(":focus")),
      );
      const undo = local("undo-removal");
      await act(undo, "Remove map from queue");
      await act(undo, "Undo");
      await undo.getByText("Remove map from queue").waitFor();
      break;
    }
    case "tabs": {
      const scope = local("ticket-tabs");
      const details = scope.getByRole("tab", { name: "Details" });
      await details.press("ArrowRight");
      await scope.getByText(/Assigned to support/).waitFor();
      await page.keyboard.press("Home");
      await scope.getByText(/Awaiting review/).waitFor();
      const chapter = local("chapter-tabs");
      await chapter.getByRole("tab").first().press("ArrowRight");
      await chapter.getByText(/Walking the pier/).waitFor();
      await page.keyboard.press("Enter");
      await chapter.getByText(/Beyond the breakwater/).waitFor();
      break;
    }
    case "menus": {
      const scope = local("export-menu");
      await act(scope, "Export");
      await scope.getByRole("menuitem", { name: "Text" }).press("Enter");
      await scope.getByText("notes.txt").waitFor();
      const sort = local("sort-menu");
      await act(sort, "Sort by");
      await sort.getByRole("menuitem", { name: "Date" }).click();
      await sort.getByText("Sorted by Date").waitFor();
      break;
    }
    case "searchable-selection": {
      const scope = local("language-picker");
      const input = scope.getByRole("combobox");
      await input.fill("fr");
      await scope.getByRole("option", { name: "French" }).click();
      await input.fill("en");
      await input.press("Escape");
      await scope.locator("output").getByText("French").waitFor();
      await act(scope, "Clear language");
      await scope.getByText("No language selected").waitFor();
      const target = local("locked-destination");
      assert.ok(await target.getByRole("combobox").isDisabled());
      await act(target, "Unlock");
      await act(target, "Clear folder");
      await target.getByRole("button", { name: "Clear folder", disabled: true }).waitFor();
      assert.equal(await target.getByRole("combobox").inputValue(), "");
      break;
    }
    case "quantities": {
      const scope = local("seat-count");
      await act(scope, "Add seat");
      await scope.getByText("Total £24").waitFor();
      const input = scope.locator("input");
      assert.equal(await input.inputValue(), "2");
      await input.fill("5");
      await scope.getByRole("alert").waitFor();
      await input.fill("4");
      await scope.getByText("Total £48").waitFor();
      const interval = local("sample-interval");
      await act(interval, "Longer");
      await interval.getByText("40.0 samples per minute").waitFor();
      break;
    }
    case "date-time": {
      const scope = local("opening-time");
      const time = scope.locator("[type=time]");
      await time.fill("00:00");
      await scope.getByText(/· 00:00/).waitFor();
      await time.fill("");
      await scope.getByText("Complete the date and time.").waitFor();
      const delivery = local("delivery-hours");
      await delivery.locator("[type=time]").fill("18:00");
      await delivery.getByRole("alert").waitFor();
      await delivery.locator("[type=time]").fill("17:00");
      await delivery.getByRole("alert").waitFor({ state: "detached" });
      break;
    }
    case "guided-forms": {
      const scope = local("print-plan");
      await scope.locator("select").selectOption("A5");
      await act(scope, "Continue");
      await scope.getByText(/Ready to print on A5/).waitFor();
      await act(scope, "Back");
      assert.equal(await scope.locator("select").inputValue(), "A5");
      const profile = local("check-name");
      assert.ok(await profile.getByRole("button", { name: "Continue" }).isDisabled());
      await profile.getByRole("textbox").fill("Research");
      await act(profile, "Continue");
      await profile.getByText(/Workspace · Research/).waitFor();
      break;
    }
    case "files": {
      const cover = local("cover-picker");
      const file = { name: "cover.png", mimeType: "image/png", buffer: Buffer.from("Sample") };
      await cover.locator("input").setInputFiles(file);
      await cover.getByText("cover.png").waitFor();
      await cover.getByRole("button", { name: /Remove cover/ }).click();
      await cover.getByText("No cover selected.").waitFor();
      const batch = local("batch-size");
      await batch.locator("input").setInputFiles([file, file]);
      await batch.getByText("12 bytes in this batch").waitFor();
      await batch
        .getByRole("button", { name: /Remove cover/ })
        .first()
        .click();
      await batch.getByText("6 bytes in this batch").waitFor();
      break;
    }
    case "record-inspector": {
      const scope = local("asset-list");
      await act(scope, "Inspect Trailer");
      await act(scope, "Select all assets");
      await scope.getByText("2 selected").waitFor();
      await act(scope, "Clear selection");
      await scope.getByText("0 selected").waitFor();
      await scope.getByText("Trailer · Video").waitFor();
      break;
    }
    case "workspace": {
      const scope = local("note-workspace");
      await act(scope, "Tickets");
      await scope.getByText("Ferry at 10:30").waitFor();
      await act(scope, "Hide notes");
      await act(scope, "Show notes");
      await scope.locator("[aria-current=true]").getByText("Tickets").waitFor();
      break;
    }
    case "records": {
      const scope = local("file-table");
      await act(scope, "Size (KB)");
      await scope.locator("tbody tr:first-child").getByText("Cover").waitFor();
      await act(scope, "Size (KB)");
      await scope.locator("tbody tr:first-child").getByText("Index").waitFor();
      const album = local("page-results");
      await act(album, "Next");
      await album.getByText("Cliffs").waitFor();
      await act(album, "Previous");
      await album.getByText("Dawn").waitFor();
      break;
    }
    case "cards": {
      const panel = local("sync-panel");
      await act(panel, "Refresh");
      await act(panel, "Refresh");
      await panel.getByText("Snapshot 3").waitFor();
      await act(local("storage-panel"), "Details");
      await local("storage-panel")
        .getByText(/Photos 12 GB/)
        .waitFor();
      break;
    }
    case "review": {
      const scope = local("digest-review");
      await act(scope, "Review frequency");
      await act(scope, "Cancel");
      await scope.locator("dialog").waitFor({ state: "hidden" });
      await scope.getByText(/Current frequency · Weekly/).waitFor();
      await act(scope, "Review frequency");
      await act(scope, "Apply");
      await scope.getByText(/Current frequency · Daily/).waitFor();
      break;
    }
    case "batch": {
      const scope = local("pause-alerts");
      await act(scope, "Review pause");
      await act(scope, "Cancel");
      await scope.getByText("Both active").waitFor();
      assert.equal(await scope.locator("jsy-outcomes").count(), 0);
      await act(scope, "Review pause");
      await act(scope, "Pause both");
      await scope.getByText("Both paused").waitFor();
      assert.equal(await scope.getByText("Paused", { exact: true }).count(), 2);
      await act(scope, "Review restart");
      await act(scope, "Resume both");
      await scope.getByText("Both active").waitFor();
      assert.equal(await scope.getByText("Active", { exact: true }).count(), 2);
      break;
    }
    case "outcomes": {
      const scope = local("accept-copy");
      await scope.locator("summary").click();
      await scope.getByText(/both 48 KB/).waitFor();
      await scope.getByRole("button", { name: /Accept/ }).click();
      await scope.getByText("Accepted").waitFor();
      assert.equal(await scope.getByRole("button", { name: /Accept/ }).count(), 0);
      break;
    }
  }
}
