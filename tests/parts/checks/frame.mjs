import assert from "node:assert/strict";
import { cutOff, is } from "../../runner.mjs";

const wide = { width: 1280, height: 900 };
const phone = { width: 390, height: 844 };
// The test application around it has a header and a menu of its own.
const frame = (page) => page.locator("parts-frame");
const menu = (page) => frame(page).getByRole("navigation", { name: "Pages" });
/** The words that a person sees. A state is a sign with words only for a screen reader. */
const LABEL = "span:not([class])";
const shown = (page) => () =>
  menu(page).locator(`> a > ${LABEL}, > button > ${LABEL}`).allInnerTexts();
const focused = (page) => () =>
  page.evaluate(() => document.activeElement.innerText.trim() || document.activeElement.id);
const above = (page) => () =>
  page.evaluate(() => {
    const box = (name) => document.querySelector(name).getBoundingClientRect();
    return box("parts-frame jsy-app-menu").bottom <= box("parts-frame main").top + 1;
  });
const beside = (page) => () =>
  page.evaluate(() => {
    const box = (name) => document.querySelector(name).getBoundingClientRect();
    return box("parts-frame jsy-app-menu").right <= box("parts-frame main").left + 1;
  });
const NEAR = ["Overview", "Crew", "Far", "More"];
const EVERY = [
  "Overview of the harbour",
  "Skua",
  "Tern",
  "Gull",
  "Auk",
  "Fulmar",
  "Crew",
  "Far away",
];
const names = (texts) => texts.map((text) => text.split(/\s*\n/)[0].trim());
const boat = (page) => page.getByRole("radiogroup", { name: "Boat" });
const boatList = (page) => page.getByRole("combobox", { name: "Boat" });

export const checks = {
  async "a menu goes below the page and comes back with everything in its place"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    await is(async () => names(await shown(page)()).join(), EVERY.join());
    await is(beside(page), true);
    await page.locator("#note").fill("Low tide at six");
    await page.setViewportSize(phone);
    await is(async () => names(await shown(page)()).join(), NEAR.join());
    // The bar stands at the lower edge of the window.
    await is(
      () =>
        menu(page).evaluate(
          (it) => Math.round(innerHeight - it.getBoundingClientRect().bottom) < 9,
        ),
      true,
    );
    await is(above(page), false);
    await is(focused(page), "note");
    await is(() => page.locator("#note").inputValue(), "Low tide at six");
    await page.setViewportSize(wide);
    await is(async () => names(await shown(page)()).join(), EVERY.join());
    await is(focused(page), "note");
  },
  async "the focus in a menu moves with its page"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    await menu(page).getByRole("link", { name: "Crew" }).focus();
    await page.setViewportSize(phone);
    await is(async () => names(await shown(page)()).join(), NEAR.join());
    await is(focused(page), "Crew");
    await page.setViewportSize(wide);
    await menu(page).getByRole("link", { name: "Auk" }).focus();
    await page.setViewportSize(phone);
    await is(focused(page), "More");
    await page.keyboard.press("Enter");
    await menu(page).getByRole("link", { name: "Auk" }).focus();
    await page.setViewportSize(wide);
    await is(focused(page), "Auk");
    await is(async () => names(await shown(page)()).join(), EVERY.join());
  },
  async "larger text counts as less room"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    await is(beside(page), true);
    await is(() => page.locator("#room").textContent(), "wide");
    await frame(page).locator("select[name=scale]").selectOption("200");
    await is(async () => names(await shown(page)()).join(), NEAR.join());
    await frame(page).locator("select[name=scale]").selectOption("100");
    await is(async () => names(await shown(page)()).join(), EVERY.join());
    await page.setViewportSize(phone);
    await is(() => page.locator("#room").textContent(), "narrow");
  },
  async "every page of a menu is reached and marked in both forms"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/frame");
    const current = (part) => part.locator("[aria-current]").allInnerTexts();
    await is(async () => names(await current(menu(page))).join(), "Overview");
    await menu(page).getByRole("button", { name: "More" }).click();
    const tern = menu(page).getByRole("link", { name: /^Tern/ });
    assert.equal(await tern.getAttribute("href"), "/frame?boat=Tern");
    await tern.getByText("3 new messages").waitFor({ state: "attached" });
    await menu(page).getByText("Late", { exact: true }).waitFor({ state: "attached" });
    await tern.click();
    await is(() => new URL(page.url()).search, "?boat=Tern");
    await is(() => tern.isVisible(), false);
    await is(() => menu(page).getByRole("button").getAttribute("aria-current"), "true");
    await page.setViewportSize(wide);
    await is(async () => names(await current(menu(page))).join(), "Tern");
    await page.goBack();
    await is(async () => names(await current(menu(page))).join(), "Overview of the harbour");
  },
  async "a few pages need no button for the others"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/frame");
    await page.locator("#few").click();
    await is(async () => names(await shown(page)()).join(), "Fulmar,Crew,Far");
    await is(() => menu(page).getByRole("button").count(), 0);
  },
  async "the way back names this page and shows the nearest step first"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    const way = page.getByRole("navigation", { name: "Where you are" });
    const steps = async () => (await way.getByRole("listitem").allInnerTexts()).join();
    await is(steps, "Harbour,Fleet,Papers");
    await is(() => way.locator("[aria-current=page]").innerText(), "Papers");
    await is(() => way.getByRole("link").count(), 2);
    await page.setViewportSize({ width: 320, height: 700 });
    await is(steps, "Fleet");
    await is(() => way.getByRole("link").innerText(), "Fleet");
    await page.evaluate(() => document.body.setAttribute("data-same", ""));
    await way.getByRole("link").click();
    await is(() => new URL(page.url()).pathname, "/far");
    // The page changed without a new document.
    await is(() => page.locator("body[data-same]").count(), 1);
    await page.goBack();
    await is(steps, "Fleet");
    await is(() => page.locator("body[data-same]").count(), 1);
  },
  async "light and dark are chosen in the header and in the settings alike"({ page, open }) {
    await open("/frame");
    const field = frame(page).locator("select[name=appearance]");
    const button = frame(page).locator("header").getByRole("button");
    const look = () => page.evaluate(() => document.body.dataset.jsyAppearance);
    await is(() => button.getAttribute("aria-label"), "Appearance: As on this device");
    const sign = await button.locator("svg").innerHTML();
    // Until somebody chooses, the page looks as the computer does.
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.emulateMedia({ colorScheme: "light" });
    const light = await ground();
    await page.emulateMedia({ colorScheme: "dark" });
    await is(async () => (await ground()) === light, false);
    await page.emulateMedia({ colorScheme: "light" });
    await button.click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await is(look, "dark");
    await is(() => field.inputValue(), "dark");
    await is(() => button.getAttribute("aria-label"), "Appearance: Dark");
    await is(() => button.evaluate((it) => it === document.activeElement), true);
    assert.notEqual(await button.locator("svg").innerHTML(), sign);
    await field.selectOption("light");
    await is(() => button.getAttribute("aria-label"), "Appearance: Light");
    await button.click();
    await is(
      () => page.getByRole("menuitemradio", { name: "Light" }).getAttribute("aria-checked"),
      "true",
    );
    await page.reload();
    await is(() => button.getAttribute("aria-label"), "Appearance: Light");
  },
  async "a choice becomes a list with less room and keeps value, name and focus"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    await boat(page).getByRole("radio", { name: /^Tern/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await is(() => page.locator("#boat").textContent(), "skua");
    await page.setViewportSize(phone);
    await boatList(page).waitFor();
    await is(() => boatList(page).inputValue(), "skua");
    await is(() => boatList(page).evaluate((it) => it === document.activeElement), true);
    await is(() => boatList(page).getAttribute("name"), "boat");
    await boatList(page).selectOption("tern");
    await is(() => page.locator("#boat").textContent(), "tern");
    await page.setViewportSize(wide);
    const tern = boat(page).getByRole("radio", { name: /^Tern/ });
    await is(() => tern.isChecked(), true);
    await is(
      () => tern.evaluate((it) => it === document.activeElement && it.name === "boat"),
      true,
    );
  },
  async "a choice suits two, twelve and one, and says why something is missing"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/frame");
    await page.getByRole("combobox", { name: "Harbour" }).waitFor();
    await is(() => page.getByRole("combobox", { name: "Harbour" }).inputValue(), "Pier 3");
    const why = "Gull in the harbour: She has no papers yet.";
    const told = (part) => () =>
      part.evaluate((it) => document.getElementById(it.getAttribute("aria-describedby")).innerText);
    await is(told(boat(page)), why);
    await is(() => boat(page).getByRole("radio", { name: /^Gull/ }).isDisabled(), true);
    await page.setViewportSize(phone);
    await page.getByRole("radiogroup", { name: "Side" }).waitFor();
    await is(told(boatList(page)), why);
    await is(() => boatList(page).locator("option[value=gull]").isDisabled(), true);
    await is(() => page.getByText("Season: Winter", { exact: true }).isVisible(), true);
    await is(() => page.locator("jsy-segmented").last().locator("input, select").count(), 0);
    await is(() => cutOff(page), []);
  },
};
