import assert from "node:assert/strict";
import { playsAfter, stoppedAt, toggle } from "../films.mjs";
import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const link = (scope, name) => scope.getByRole("link", { name });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const films = (scope) => scope.locator(".jsy-playlist__entry");
const length = (scope) => scope.locator("video").evaluate((video) => video.duration);

export const checks = {
  async "a chosen film starts and the focus stays in the list"({ example }) {
    const pair = example("study-pair");
    const second = films(pair).last();
    await second.press("Enter");
    await is(() => length(pair), 16);
    await is(() => playsAfter(pair, 0), true);
    await is(() => focused(second), true);
    await is(() => second.getAttribute("aria-current"), "true");
    await pair.getByText("2 of 2").waitFor();
    await button(pair, "Show the current film").press("Enter");
    await is(() => focused(second), true);
  },
  async "the next film starts by itself only when a person wants that"({ example }) {
    const pair = example("study-pair");
    const video = pair.locator("video");
    const nearlyOver = () =>
      video.evaluate((film) => {
        film.currentTime = 11.6;
        return film.play();
      });
    await toggle(video);
    await is(() => playsAfter(pair, 0), true);
    await nearlyOver();
    await pair.getByText("Finished", { exact: true }).waitFor();
    await is(() => films(pair).first().getAttribute("aria-current"), "true");
    await pair.getByRole("checkbox").check();
    await is(() => length(pair), 16);
    await is(() => playsAfter(pair, 0), true);
  },
  async "a picture opens the film at a chapter and gets the focus back"({ page, example }) {
    const cinema = example("tidal-cinema");
    const dialog = cinema.getByRole("dialog", { name: "A day on the water" });
    const pair = example("study-pair");
    await toggle(pair.locator("video"));
    await is(() => playsAfter(pair, 0), true);
    const poster = link(cinema, "Watch the midday crest at 0:07");
    await poster.press("Enter");
    await is(() => stoppedAt(dialog, 7), true);
    await is(() => focused(button(dialog, "Close")), true);
    // The film behind the dialog stops.
    await is(() => pair.locator("video").evaluate((video) => video.paused), true);
    const chapter = link(dialog, /Midday crest/);
    await is(() => chapter.getAttribute("aria-current"), "time");
    const later = link(dialog, /Ebb tide/);
    await later.press("Enter");
    await is(() => playsAfter(dialog, 10), true);
    await is(() => focused(later), true);
    await page.keyboard.press("Escape");
    await is(() => focused(poster), true);
    await is(() => cinema.locator("video").count(), 0);
  },
  async "more films arrive while the current one plays on"({ example }) {
    const cinema = example("tidal-cinema");
    await link(cinema, /^Midday crest at the pier/).click();
    await is(() => stoppedAt(cinema, 7), true);
    const video = await cinema.locator("video").elementHandle();
    // The film starts over at its end, so it plays however long the rest takes.
    await video.evaluate((film) => {
      film.loop = true;
      return film.play();
    });
    const plays = () => video.evaluate((film) => film.isConnected && !film.paused);
    const earlier = button(cinema, "Show earlier films");
    // A screen reader says at the focus whether a button can be used.
    await earlier.evaluate((node) => {
      const note = () => {
        node.dataset.met = node.matches(":disabled, [aria-disabled=true]") ? "held" : "ready";
      };
      node.addEventListener("focus", note);
    });
    await earlier.press("Enter");
    await button(cinema, "Stop").press("Enter");
    await is(() => focused(earlier), true);
    await is(() => films(cinema).count(), 1);
    assert.equal(await earlier.getAttribute("data-met"), "ready");
    await earlier.press("Enter");
    await is(() => films(cinema).count(), 2);
    await is(() => focused(films(cinema).first()), true);
    await button(cinema, "Show more films").click();
    await cinema.getByText("The list could not be loaded.").waitFor();
    await is(plays, true);
    await button(cinema, "Try again").click();
    await is(() => films(cinema).count(), 3);
    await is(plays, true);
    await films(cinema).last().click();
    await is(() => length(cinema), 16);
    await button(cinema, "Show the current film").click();
    await is(() => focused(link(cinema, /Low water/)), true);
  },
  async "an address with a chapter opens the film there"({ page, example }) {
    await page.evaluate(() => {
      location.hash = "tide-quay-13";
    });
    const dialog = example("tidal-cinema").getByRole("dialog");
    await is(() => length(dialog), 16);
    await is(() => stoppedAt(dialog, 13), true);
    await is(() => link(dialog, /Evening crest/).getAttribute("aria-current"), "time");
  },
  async "chapters work without a player"({ example }) {
    const notes = example("chapter-notes");
    await link(notes, /Compare the high note/).press("Enter");
    await notes.getByRole("heading", { name: "Compare the high note" }).waitFor();
    await notes.getByText(/The last peak is taller/).waitFor();
    await is(() => notes.locator("video").count(), 0);
  },
};

export const phone = {
  async "the theatre fits and closes with a finger"({ example }) {
    const cinema = example("tidal-cinema");
    const poster = link(cinema, "Watch the midday crest at 0:07");
    await poster.tap();
    await is(() => stoppedAt(cinema, 7), true);
    const dialog = cinema.getByRole("dialog");
    await is(() => dialog.evaluate((node) => node.scrollWidth <= node.clientWidth), true);
    await link(dialog, /Ebb tide/).tap();
    await is(() => playsAfter(dialog, 10), true);
    await button(dialog, "Close").tap();
    await is(() => focused(poster), true);
  },
};
