import {
  JsyActivityHarness,
  JsyAppearanceButtonHarness,
  JsyAppMenuHarness,
  JsyBarsHarness,
  JsyBreadcrumbsHarness,
  JsyButtonHarness,
  JsyCalendarHarness,
  JsyChartHarness,
  JsyCodeAppHarness,
  JsyComparedPicturesHarness,
  JsyConfirmHarness,
  JsyDateFieldHarness,
  JsyDateTimeHarness,
  JsyDescribedFieldsHarness,
  JsyDialogHarness,
  JsyEditorHarness,
  JsyFieldGroupHarness,
  JsyFieldHarness,
  JsyFileChooserHarness,
  JsyListDetailsHarness,
  JsyLiveLogHarness,
  JsyLongTableHarness,
  JsyMenuHarness,
  JsyMessageHarness,
  JsyMessagesHarness,
  JsyPasswordHarness,
  JsyPeriodFieldHarness,
  JsyPictureGridHarness,
  JsyProofHarness,
  JsyQuantityHarness,
  JsyRecoveryCodesHarness,
  JsyResultWindowHarness,
  JsySearchSelectHarness,
  JsySegmentedHarness,
  JsySelectionHarness,
  JsySettingHarness,
  JsySharesHarness,
  JsySidePanelHarness,
  JsyStateHarness,
  JsyTabsHarness,
  JsyTagFieldHarness,
} from "@24vlh/jsy-angular/testing";
import type { HarnessLoader } from "@angular/cdk/testing";
import type { Testing } from "./testing";

export interface Tools {
  readonly page: Testing;
  readonly loader: HarnessLoader;
  /** Dialogs and messages of the library live outside the component. */
  readonly root: HarnessLoader;
}

/** The answer of a server reaches the page one turn later. */
const settled = () => new Promise((done) => setTimeout(done));

function same(actual: unknown, expected: unknown) {
  const [is, should] = [actual, expected].map((value) => JSON.stringify(value));
  if (is !== should) throw new Error(`It is ${is} and should be ${should}`);
}

async function refuses(work: Promise<unknown>, words: string) {
  const message = await work.then(
    () => "nothing went wrong",
    (error: Error) => error.message,
  );
  if (!message.includes(words)) throw new Error(`It says "${message}" and not "${words}"`);
}

/** Every harness against the real controls. Node runs them without a browser, the VM in one. */
export const trials: Record<string, (tools: Tools) => Promise<void>> = {
  async "a button says when it is busy"({ loader }) {
    const send = await loader.getHarness(JsyButtonHarness.with({ label: "Send" }));
    same([await send.isBusy(), await send.isDisabled()], [false, false]);
    await send.press();
    same([await send.isBusy(), await send.isDisabled()], [true, true]);
  },
  async "a dialog opens, holds a field and closes with Escape"({ loader }) {
    const dialog = await loader.getHarness(JsyDialogHarness.with({ label: /^Rename/ }));
    same(await dialog.isOpen(), false);
    await (await loader.getHarness(JsyButtonHarness.with({ label: "Rename the station" }))).press();
    same([await dialog.isOpen(), await dialog.label()], [true, "Rename the station"]);
    same((await dialog.text()).startsWith("Everyone sees"), true);
    const name = await dialog.getHarness(JsyFieldHarness);
    await name.enter("Gannet");
    same([await name.label(), await name.value()], ["New name", "Gannet"]);
    await dialog.escape();
    same(await dialog.isOpen(), false);
  },
  async "a question with a word to type and a second attempt"({ page, loader, root }) {
    await (await loader.getHarness(JsyButtonHarness.with({ label: "Delete" }))).press();
    const question = await root.getHarness(
      JsyConfirmHarness.with({ label: "Delete the station?" }),
    );
    same(await question.message(), "Nobody can read it afterwards.");
    same(await question.consequences(), ["The link stops working"]);
    await question.confirm();
    same([await question.failure(), await question.isBusy()], [null, false]);
    await question.type("north");
    await question.confirm();
    same(await question.failure(), "The harbour did not answer.");
    await question.confirm();
    same(page.said(), "deleted");
    same(await root.getHarnessOrNull(JsyConfirmHarness), null);
    await (await loader.getHarness(JsyButtonHarness.with({ label: "Delete" }))).press();
    await (await root.getHarness(JsyConfirmHarness)).cancel();
    same(page.said(), "kept");
  },
  async "messages with an action"({ page, loader, root }) {
    await (await loader.getHarness(JsyButtonHarness.with({ label: "Tell" }))).press();
    const messages = await root.getHarness(JsyMessagesHarness);
    same(await messages.label(), "Messages");
    same(await messages.titles(), ["Report deleted", "Not sent"]);
    const failed = await root.getHarness(JsyMessageHarness.with({ label: "Not sent" }));
    same([await failed.tone(), await failed.message()], ["error", null]);
    await failed.close();
    const deleted = await root.getHarness(JsyMessageHarness.with({ label: "Report deleted" }));
    same([await deleted.tone(), await deleted.message()], ["info", "It is in the archive."]);
    await deleted.act();
    same([page.said(), await messages.titles()], ["undone", []]);
    await (await loader.getHarness(JsyButtonHarness.with({ label: "Tell" }))).press();
    await messages.closeAll();
    same(await messages.titles(), []);
  },
  async "messages follow the dialog that opened last"({ loader, root }) {
    const press = async (label: string) =>
      (await loader.getHarness(JsyButtonHarness.with({ label }))).press();
    const inside = async (label: RegExp) => {
      const dialog = await loader.getHarnessOrNull(JsyDialogHarness.with({ label }));
      const messages = await dialog?.getHarnessOrNull(JsyMessagesHarness);
      return messages ? messages.titles() : null;
    };
    const both = ["Report deleted", "Not sent"];
    await press("Tell");
    same([await inside(/^Rename/), await inside(/^It is you/)], [null, null]);
    await press("Rename the station");
    same(await inside(/^Rename/), both);
    await press("Who are you?");
    same([await inside(/^Rename/), await inside(/^It is you/)], [null, both]);
    // The page takes this dialog away, and the messages in it have to stay.
    await (await loader.getHarness(JsyDialogHarness.with({ label: /^It is you/ }))).escape();
    same([await inside(/^Rename/), await inside(/^It is you/)], [both, null]);
    await (await loader.getHarness(JsyDialogHarness.with({ label: /^Rename/ }))).escape();
    same(await inside(/^Rename/), null);
    const messages = await root.getHarness(JsyMessagesHarness);
    same(await messages.titles(), both);
    await messages.closeAll();
  },
  async "a lost connection takes room only while there is something to say"({ loader }) {
    const press = async (label: string | RegExp) =>
      (await loader.getHarness(JsyButtonHarness.with({ label }))).press();
    // The page draws itself while it looks for its first control.
    await loader.getHarness(JsyButtonHarness.with({ label: "Find the server" }));
    const place = document.querySelector("#link jsy-connection") as HTMLElement;
    const words = () => (place.textContent ?? "").replaceAll(/\s+/g, " ").trim();
    const heard = () => {
      const [voice] = [...document.querySelectorAll('span[role="status"].jsy-sr-only')].filter(
        (region) => region.parentNode === document.body || region.closest("dialog"),
      );
      return [(voice.parentNode as Element).localName, voice.textContent];
    };
    const lost = "What you see may be out of date. Changes wait until the connection is back.";
    same([place.hasAttribute("hidden"), words(), heard()], [true, "", ["body", ""]]);
    await press("Lose the server");
    same(place.hasAttribute("hidden"), false);
    same(words(), `No connection${lost}Next attempt in 8 sTry again`);
    // JSY CSS looks for the message as the direct child of the banner.
    same(place.firstElementChild?.className.split(" ")[0], "jsy-notice");
    same(heard(), ["body", `No connection. ${lost}`]);
    // A dialog makes the page behind it silent.
    await press("Rename the station");
    same(heard(), ["dialog", `No connection. ${lost}`]);
    await (await loader.getHarness(JsyDialogHarness.with({ label: /^Rename/ }))).escape();
    await press("Try again");
    same(words().includes("Asking now"), true);
    await press("Find the server");
    same([words(), heard()], ["Connected again.", ["body", "Connected again."]]);
  },
  async "a menu with a check, a menu inside and a reason"({ page, loader }) {
    const menu = await loader.getHarness(JsyMenuHarness.with({ label: "Actions" }));
    same(await menu.isOpen(), false);
    same(await menu.commands(), ["Show wind", "More", "Remove"]);
    same([await menu.isOpen(), await menu.isChecked("Show wind")], [true, false]);
    same([await menu.reason("Remove"), await menu.reason("More")], ["In use", null]);
    await menu.choose("Show wind");
    same([page.said(), await menu.isOpen()], ["wind", false]);
    same(await menu.isChecked("Show wind"), true);
    await menu.choose("More", "Print");
    same(page.said(), "print");
    await menu.open();
    await menu.escape();
    same(await menu.isOpen(), false);
    await refuses(
      menu.choose("Rename"),
      'There is no command "Rename". There is "Show wind", "More"',
    );
  },
  async "tabs and the open panel"({ loader }) {
    const tabs = await loader.getHarness(JsyTabsHarness.with({ label: "Ticket" }));
    same(await tabs.labels(), ["Log", "Notes", "Gone"]);
    same([await tabs.count("Log"), await tabs.count("Notes")], ["3", null]);
    same([await tabs.isDisabled("Log"), await tabs.isDisabled("Gone")], [false, true]);
    same([await tabs.selected(), await tabs.text()], ["Log", "Panel logAdd"]);
    await tabs.select("Notes");
    same([await tabs.selected(), await tabs.text()], ["Notes", "Panel notesAdd"]);
    same(await tabs.hasHarness(JsyButtonHarness.with({ label: "Add" })), true);
  },
  async "a field shows its rules after a visit"({ page, loader }) {
    const name = await loader.getHarness(JsyFieldHarness.with({ label: "Name" }));
    same([await name.hint(), await name.errors()], ["As on the door", []]);
    await name.visit();
    same(await name.errors(), ["Fill in this field."]);
    await name.enter("Ana");
    same([await name.value(), await name.errors(), page.draft().name], ["Ana", [], "Ana"]);
    same([await name.isDisabled(), await name.isRequired()], [false, true]);
    const season = await loader.getHarness(JsyFieldHarness.with({ label: "Season" }));
    same([await season.value(), await season.warning()], ["In summer", "Winter visits are short"]);
    await season.choose("In winter");
    same([await season.value(), page.draft().season], ["In winter", "winter"]);
  },
  async "a setting waits, is refused and changes"({ page, loader }) {
    const light = await loader.getHarness(JsySettingHarness.with({ label: "Night light" }));
    same(
      [await light.hint(), await light.isOn(), await light.status()],
      ["Until sunrise", false, ""],
    );
    await light.toggle();
    same(
      [await light.isOn(), await light.isWaiting(), await light.status()],
      [true, true, "Saving"],
    );
    page.answers[0].refuse(new Error("The lamp is locked."));
    await settled();
    same([await light.isOn(), await light.errors()], [false, ["The lamp is locked."]]);
    await light.toggle();
    page.answers[1].accept();
    await settled();
    same([await light.isOn(), await light.isWaiting(), await light.errors()], [true, false, []]);
    const boats = await loader.getHarness(JsySettingHarness.with({ label: "Boats" }));
    await boats.enter("9");
    same([await boats.value(), await boats.errors()], ["9", ["Use 8 or less."]]);
    await boats.enter("7");
    same([await boats.value(), await boats.errors(), page.boats.value()], ["7", [], 7]);
    const pause = await loader.getHarness(JsySettingHarness.with({ label: "Pause" }));
    same(await pause.value(), "5 minutes");
    await pause.choose("15 minutes");
    same([await pause.value(), page.pause.value()], ["15 minutes", 15]);
  },
  async "a form from a description"({ page, loader }) {
    const plan = await loader.getHarness(JsyDescribedFieldsHarness);
    same(await plan.labels(), ["Way", "Port", "At night", "Chart"]);
    const chart = new File(["sea"], "north.txt");
    await plan.fill({
      Way: "Under sail",
      Speed: 31,
      Port: "Brest",
      "At night": true,
      Chart: [chart],
    });
    same(await plan.labels(), ["Way", "Speed", "Port", "At night", "Chart"]);
    same([await plan.errors(), page.plan.result()], [["Use 30 or less."], null]);
    await plan.fill({ Speed: 12, "At night": true });
    const sent = page.plan.result();
    same(
      [await plan.errors(), sent?.way, sent?.speed, sent?.port, sent?.night, sent?.chart?.length],
      [[], "sail", 12, "brest", true, 1],
    );
    await refuses(plan.fill({ Berth: "A1" }), 'There is no field "Berth"');
  },
  async "a password and its suggestion"({ page, loader }) {
    const gate = await loader.getHarness(JsyPasswordHarness.with({ label: "Gate password" }));
    await gate.enter("low");
    same(
      [await gate.value(), await gate.isShown(), await gate.openRules()],
      ["low", false, ["12 characters or more", "Not one that everybody tries first"]],
    );
    const suggested = await gate.suggest();
    same(
      [suggested.length, page.gate(), await gate.isShown(), await gate.openRules()],
      [23, suggested, true, []],
    );
    const copied: string[] = [];
    const real = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const writeText = async (text: string) => void copied.push(text);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    await gate.copy();
    if (real) Object.defineProperty(navigator, "clipboard", real);
    else Reflect.deleteProperty(navigator, "clipboard");
    same(copied, [suggested]);
    await gate.toggle();
    same(await gate.isShown(), false);
    const yours = await loader.getHarness(JsyPasswordHarness.with({ label: "Your password" }));
    await yours.enter("low tide");
    same([await yours.value(), await yours.isShown()], ["low tide", false]);
  },
  async "recovery codes"({ page, loader }) {
    const codes = await loader.getHarness(
      JsyRecoveryCodesHarness.with({ label: "Recovery codes" }),
    );
    same([await codes.codes(), await codes.isKept()], [["first-anchor", "second-anchor"], false]);
    await codes.save();
    same(await codes.message(), "Look for Harbour desk recovery codes.txt in your downloads.");
    await codes.keep();
    await codes.keep();
    same([await codes.isKept(), page.kept()], [true, true]);
  },
  async "the frame of an application"({ page, loader }) {
    const menu = await loader.getHarness(JsyAppMenuHarness.with({ label: "Harbour desk" }));
    same(
      [await menu.pages(), await menu.more(), await menu.current()],
      [["Desk", "Papers", "Crew"], [], "Papers"],
    );
    await menu.open("Crew");
    same([page.at(), await menu.current()], ["/crew", "Crew"]);
    const way = await loader.getHarness(JsyBreadcrumbsHarness.with({ label: "The way back" }));
    same([await way.steps(), await way.here()], [["Desk"], "Papers"]);
    await way.open("Desk");
    same([page.at(), await menu.current()], ["/desk", "Desk"]);

    const look = await loader.getHarness(JsyAppearanceButtonHarness);
    const before = (await look.label())?.replace("Appearance: ", "") ?? "";
    same((await look.choices()).includes(before), true);
    await look.choose("Dark");
    same(await look.label(), "Appearance: Dark");
    await look.choose(before);
    same(await look.label(), `Appearance: ${before}`);
  },
  async "two pictures of the same thing"({ page, loader }) {
    const quay = await loader.getHarness(JsyComparedPicturesHarness.with({ label: "The quay" }));
    same(await quay.place(), 50);
    await quay.move(20);
    same([page.quay(), await quay.place()], [20, 20]);
    await quay.compare("In turn");
    same(await quay.place(), null);
    await quay.show("After");
    await quay.compare("One over the other");
    same(await quay.place(), 20);
  },
  async "many pictures"({ page, loader }) {
    const boats = await loader.getHarness(JsyPictureGridHarness.with({ label: "The boats" }));
    same(await boats.pictures(), ["Skua", "Tern", "Gull"]);
    await boats.choose("Tern");
    same([page.caught().has("Tern"), await boats.chosen()], [true, ["Tern"]]);
    await boats.open("Gull");
    same([page.boat(), await boats.chosen()], ["Gull", ["Tern"]]);
    await boats.chooseEvery();
    same((await boats.chosen()).length, 3);
  },
  async "one of several values"({ page, loader }) {
    const side = await loader.getHarness(JsySegmentedHarness.with({ label: "Side" }));
    const list = await loader.getHarness(JsySegmentedHarness.with({ label: "Side of the pier" }));
    same([await side.chosen(), await list.chosen()], [null, null]);
    await side.choose(/^Port/);
    same([page.side(), await side.chosen(), await list.chosen()], ["port", "Port", "Port"]);
    await list.choose(/^Bow/);
    same([page.side(), await side.chosen(), await list.chosen()], ["bow", "Bow", "Bow"]);
    for (const one of [side, list]) {
      same((await one.options()).length, 3);
      same(await one.reasons(), ["Starboard: A boat lies there."]);
    }
    const season = await loader.getHarness(JsySegmentedHarness.with({ label: "Season" }));
    same([await season.options(), await season.chosen()], [[], "Winter"]);
  },
  async "an app for codes"({ page, loader }) {
    const app = await loader.getHarness(JsyCodeAppHarness.with({ label: "Code of the app" }));
    same(
      [await app.key(), await app.link(), await app.hasPicture(), await app.problem()],
      ["ANCH ORAB CDEF GH", null, false, null],
    );
    await app.enter("12");
    same(page.appCode(), "12");
    await app.enter("123456");
    same([await app.problem(), await app.key()], ["This key no longer works", null]);
    await app.requestNewKey();
    same([await app.problem(), await app.key()], [null, "ANCH ORAB CDEF GH"]);
  },
  async "a proof"({ page, root }) {
    const ways = { password: true, code: 4, passkey: true };
    let answer = page.proof.ask(ways, { message: "Delete the backup.", title: "Is it you?" });
    let proof = await root.getHarness(JsyProofHarness.with({ label: "Is it you?" }));
    same(
      [await proof.message(), await proof.ways()],
      ["Delete the backup.", ["passkey", "password", "code"]],
    );
    await proof.enterPassword("rope");
    await proof.enterCode("2468");
    same(await proof.failure(), "That is not right.");
    await proof.enterPassword("anchor");
    await proof.enterCode("2468");
    same(await answer, true);
    answer = page.proof.ask({ passkey: true }, { message: "Again." });
    proof = await root.getHarness(JsyProofHarness);
    await proof.usePasskey();
    same(await answer, true);
    answer = page.proof.ask({ code: true }, { message: "Again." });
    proof = await root.getHarness(JsyProofHarness);
    await proof.confirm();
    await proof.cancel();
    same(await answer, false);
  },
  async "one question with several answers"({ page, loader }) {
    const kind = await loader.getHarness(JsyFieldGroupHarness.with({ label: "Kind" }));
    same([await kind.choices(), await kind.chosen()], [["Tour", "Talk"], ["Tour"]]);
    await kind.choose("Talk");
    same([await kind.chosen(), page.draft().kind], [["Talk"], "talk"]);
  },
  async "a quantity"({ page, loader }) {
    const seats = await loader.getHarness(JsyQuantityHarness.with({ label: "Seats" }));
    same(await seats.value(), 2);
    await seats.increase(2);
    await seats.decrease();
    same([await seats.value(), page.draft().seats], [3, 3]);
    await seats.enter(12);
    same([await seats.value(), await seats.errors()], [12, ["Use 8 or less."]]);
    await seats.enter(null);
    same([await seats.value(), page.draft().seats], [null, null]);
  },
  async "a day and a time"({ page, loader }) {
    const start = await loader.getHarness(JsyDateTimeHarness.with({ label: "Start" }));
    same(await start.value(), null);
    await start.enter("2027-03-01");
    same(
      [await start.value(), await start.errors()],
      [null, ["Fill in both the date and the time."]],
    );
    await start.enter("2027-03-01T09:30");
    same([await start.value(), await start.errors()], ["2027-03-01T09:30", []]);
    const end = await loader.getHarness(JsyDateTimeHarness.with({ label: "End" }));
    same(await end.value(), null);
    await end.enter("2027-03-02");
    same([await end.value(), await end.errors()], ["2027-03-02", []]);
    await end.enter("2027-03-02T08:00");
    same([await end.value(), (await end.errors()).length], ["2027-03-02T08:00", 1]);
    same(
      [page.draft().start, (await start.zone())?.startsWith("Mar 1, 2027")],
      ["2027-03-01T09:30", true],
    );
  },
  async "a list to search in and one on a server"({ page, loader }) {
    const place = await loader.getHarness(JsySearchSelectHarness.with({ label: "Place" }));
    same(await place.search("br"), ["Brest", "Bristol"]);
    same(await place.status(), "2 results");
    await place.choose("Bergen");
    same([await place.value(), page.place(), await place.options()], ["Bergen", "bergen", []]);
    await place.clear();
    same([await place.value(), page.place()], ["", null]);
    const harbour = await loader.getHarness(JsySearchSelectHarness.with({ label: "Harbour" }));
    same(await harbour.search("Br"), ["Brest", "Bristol"]);
    await harbour.choose("Brest");
    same([await harbour.value(), page.harbour()], ["Brest", "brest"]);
    same(await harbour.search("X"), []);
    await refuses(harbour.choose("Oslo"), 'There is no option "Oslo". There is none.');
  },
  async "a day and a period, typed and chosen"({ page, loader }) {
    const day = await loader.getHarness(JsyDateFieldHarness.with({ label: "Appears on" }));
    await day.enter("2027-03-01");
    same(
      [await day.value(), await day.errors()],
      ["2027-03-01", ["Choose March 2, 2027 or later."]],
    );
    const month = await day.calendar();
    same([await month.month(), await month.chosen()], ["March 2027", ["2027-03-01"]]);
    await refuses(
      month.choose("2027-03-01"),
      "This day cannot be chosen: Monday, March 1, 2027, Choose March 2, 2027 or later.",
    );
    await refuses(
      month.choose("2027-02-01"),
      "The calendar ends at March 2027, before 2027-02-01.",
    );
    await day.choose("2027-04-14");
    same([await day.value(), page.day(), await day.errors()], ["2027-04-14", "2027-04-14", []]);

    const period = await loader.getHarness(JsyPeriodFieldHarness.with({ label: "Report period" }));
    await period.enter("2027-03-05", "2027-03-01");
    same(
      [await period.errors(), page.period(), await period.summary()],
      [["The last day comes before the first one."], null, ""],
    );
    await period.choose("2027-04-02", "2027-03-28");
    same(page.period(), { from: "2027-03-28", to: "2027-04-02" });
    same(await period.value(), page.period());
    same(await period.summary(), "March 28, 2027 to April 2, 2027, 6 days");
    const offers = await (await period.calendar()).offers();
    same(offers, ["Today", "Last 7 days", "Last 30 days", "This month", "Last month"]);

    const closed = await loader.getHarness(JsyCalendarHarness.with({ label: "Closed days" }));
    same(await closed.about("2027-03-24"), "Wednesday, March 24, 2027, Storm");
  },
  async "several values in one field"({ page, loader }) {
    const tags = await loader.getHarness(JsyTagFieldHarness.with({ label: /^Tags/ }));
    await tags.add("tide, fog, Tide");
    same(
      [await tags.value(), page.tags()],
      [
        ["tide", "fog"],
        ["tide", "fog"],
      ],
    );
    same([await tags.waiting(), await tags.errors()], ["tide", ["“tide” is already there."]]);
    same(await tags.search("lo"), ["lock", "low tide", "Add “lo”"]);
    same(await tags.status(), "2 suggestions");
    await tags.choose("lock");
    same([await tags.value(), await tags.waiting()], [["tide", "fog", "lock"], ""]);
    await tags.remove("tide");
    same([page.tags(), await tags.status()], [["fog", "lock"], "tide removed."]);
    await refuses(tags.remove("pier"), 'There is no value "pier". There is "fog", "lock".');
  },
  async "a text with tools, a preview and saving"({ page, loader }) {
    const report = await loader.getHarness(JsyEditorHarness.with({ label: "Report" }));
    same((await report.tools()).slice(0, 3), ["Heading", "Bold", "Italic"]);
    same(await report.preview(), null);
    await report.enter("High tide");
    await report.use("Heading");
    same([await report.value(), page.words().text], ["## High tide", "## High tide"]);
    same(await report.note(), "2 words · 1 minute to read · 12 of 40 characters");
    await report.use("Preview");
    same(await report.preview(), "High tide");
    same(await report.saving(), "Not saved yet");
    await report.save();
    same(await report.saving(), "The server is full.");
    page.full.set(false);
    await report.save();
    same([await report.saving(), page.saved()], ["Saved now", "## High tide"]);
    await refuses(report.use("Underline"), 'There is no tool "Underline". There is "Heading"');
  },
  async "files that fit and one that does not"({ page, loader }) {
    const papers = await loader.getHarness(JsyFileChooserHarness.with({ label: "Papers" }));
    await papers.drop(new File(["a"], "log.txt"), new File(["b"], "chart.png"));
    same(await papers.files(), ["log.txt", "chart.png"]);
    same(await papers.issue("log.txt"), null);
    same(await papers.issue("chart.png"), "This type does not fit");
    await papers.remove("chart.png");
    same([await papers.files(), page.papers().length], [["log.txt"], 1]);
  },
  async "one file in the place of the stored one"({ page, loader }) {
    const cover = await loader.getHarness(JsyFileChooserHarness.with({ label: "Cover" }));
    same([await cover.files(), await cover.status()], [["old.png"], "1 file"]);
    await cover.drop(new File(["a"], "log.txt"));
    same([await cover.files(), page.cover().length], [["old.png"], 0]);
    same((await cover.status()).endsWith("log.txt stays out: This type does not fit"), true);
    await cover.drop(new File(["a"], "new.png"));
    same([await cover.files(), page.cover().length], [["new.png"], 1]);
    same(await cover.status(), "1 file, 1 byte");
    await cover.drop(new File(["a"], "a.png"), new File(["b"], "b.png"));
    same([await cover.files(), page.cover()[0]?.name], [["new.png"], "new.png"]);
    await cover.remove("new.png");
    same([await cover.files(), page.cover().length], [["old.png"], 0]);
    await cover.remove("old.png");
    same([await cover.files(), page.covers().length, await cover.status()], [[], 0, ""]);
  },
  async "a table with order, pages and a failure"({ page, loader }) {
    const table = await loader.getHarness(JsyResultWindowHarness.with({ label: "Stations" }));
    same([await table.summary(), await table.columns()], ["1 to 2 of 5", ["Station", "Depth"]]);
    same(await table.rows(), [
      ["Kittiwake", "10 m"],
      ["Fulmar", "20 m"],
    ]);
    same(await table.sorted(), null);
    await table.sortBy("Station");
    await table.sortBy("Station");
    same(await table.sorted(), { column: "Station", direction: "descending" });
    same(await (await table.row("Razorbill")).cells(), ["Razorbill", "50 m"]);
    const pages = await table.pagination();
    same([await pages.page(), await pages.pages()], [1, [1, 2, 3]]);
    await pages.next();
    await pages.next();
    same([await pages.page(), await table.summary()], [3, "5 to 5 of 5"]);
    await pages.previous();
    await pages.open(1);
    same(await pages.page(), 1);
    await pages.choosePageSize(5);
    same([await pages.pageSize(), (await table.rows()).length], [5, 5]);
    await refuses(table.retry(), "nothing to try again");
    page.failed.set(true);
    same([await table.notice(), await table.isLoading()], ["The list could not be loaded.", false]);
    await table.retry();
    same(await table.notice(), null);
  },
  async "a table with more rows than the page shows"({ loader }) {
    const table = await loader.getHarness(JsyLongTableHarness.with({ label: "Readings" }));
    same([await table.total(), await table.columns()], [3000, ["Station", "Depth"]]);
    const shown = await table.rows();
    same([shown[0], shown.length < 200], [["Reading 1", "0 m"], true]);
    const search = await table.search();
    same([await search.label(), await search.status()], ["Search the table", ""]);
    await refuses(search.next(), "Nobody searches");
    await search.enter("reading 299");
    // A word can also stand inside another one, as in 1299.
    same([await search.status(), await table.found()], ["13 matches", null]);
    await search.next();
    same([await search.status(), await table.found()], ["Match 1 of 13", ["Reading 299", "4 m"]]);
    await search.previous();
    same(await table.found(), ["Reading 2999", "2 m"]);
    await table.sortBy("Station");
    await table.sortBy("Station");
    same(await table.sorted(), { column: "Station", direction: "descending" });
    await search.enter("");
    same([await search.status(), await table.found()], ["", null]);
  },
  async "a log that somebody searches"({ page, loader }) {
    page.log(300);
    const log = await loader.getHarness(JsyLiveLogHarness.with({ label: "Transfer" }));
    same([await log.isFollowing(), (await log.lines()).at(-1)], [true, "T300CopyBlock 300"]);
    await log.pause();
    page.log(2);
    same([await log.isFollowing(), await log.status()], [false, "Paused, 2 new lines"]);
    await log.follow();
    same((await log.lines()).at(-1), "T302CopyBlock 302");
    const search = await log.search();
    await search.enter("block 30");
    same([await search.status(), await log.found()], ["6 matches", null]);
    await search.previous();
    same([await search.status(), await log.found()], ["Match 6 of 6", "T302CopyBlock 302"]);
    same(await log.isFollowing(), false);
  },
  async "a history of what changed"({ page, loader }) {
    const history = await loader.getHarness(JsyActivityHarness);
    same(await history.days(), ["Thursday, May 14, 2020", "Wednesday, May 13, 2020"]);
    const names = await Promise.all((await history.entries()).map((entry) => entry.label()));
    same(names, [
      "Ines Roy moved North basin",
      "Copy (program) failed",
      "Unknown person opened the lid",
    ]);
    const moved = await history.entry(/North basin/);
    same(await moved.changes(), ["Port: 80 443", "Password: changed, not shown"]);
    same([await moved.time(), await moved.problem()], ["9:10 AM", null]);
    same(await (await history.entry(/failed/)).problem(), "Full.");
    await history.showEarlier();
    same(page.arriving(), "loading");
    page.arriving.set("failed");
    same(
      await history.failure(),
      "The earlier entries did not arrive. The ones above are complete.",
    );
  },
  async "pictures of numbers"({ loader }) {
    const chart = await loader.getHarness(JsyChartHarness.with({ label: "Level of the rivers" }));
    same(await chart.series(), ["Tagus", "Douro", "Minho", "Sado"]);
    same(await chart.reading(), "July. Tagus 0 m, Douro 2 m, Minho 4 m, Sado 6 m");
    await chart.readPeriod(2);
    same(await chart.reading(), "June. Tagus 4 m, Douro No value, Minho 4 m, Sado 4 m");
    await refuses(chart.readPeriod(4), "There are the periods 1 to 3.");
    same((await chart.choices()).length, 5);
    await refuses(
      chart.toggle("Mondego"),
      '"Mondego" waits until another series leaves the picture.',
    );
    await chart.toggle("Tagus");
    await chart.toggle("Mondego");
    same(await chart.series(), ["Douro", "Minho", "Sado", "Mondego"]);
    same((await chart.rows())[1], ["June", "4 m", "No value", "4 m", "4 m", "4 m"]);
    const rain = await loader.getHarness(JsyBarsHarness.with({ label: /^Rain/ }));
    same(await rain.rows(), [
      ["Porto", "90 mm"],
      ["Faro", "No value"],
    ]);
    const disk = await loader.getHarness(JsySharesHarness);
    same(await disk.parts(), ["Films 300 GB", "Free 100 GB"]);
    same(await disk.rows(), [
      ["Films", "300 GB", "75%"],
      ["Free", "100 GB", "25%"],
    ]);
  },
  async "a list where people tick and open"({ page, loader }) {
    const files = await loader.getHarness(JsySelectionHarness.with({ label: "Files" }));
    same([await files.items(), await files.selected()], [["Chart", "Log book", "Survey"], []]);
    await files.tick("Chart");
    same([await files.selected(), await files.summary()], [["Chart"], "1 selected"]);
    await files.selectShown();
    same([await files.selected(), await files.isDisabled("Survey")], [["Chart", "Log book"], true]);
    await files.tick("Chart");
    same([...page.chosen().ids], ["b"]);
    same(await files.opened(), null);
    await files.open("Survey");
    same([await files.opened(), page.active()], ["Survey", "c"]);
  },
  async "a side panel for a row"({ loader }) {
    const panel = await loader.getHarness(JsySidePanelHarness);
    const table = await loader.getHarness(JsyResultWindowHarness);
    same(await panel.isOpen(), false);
    await (await table.row("Fulmar")).press("Fulmar");
    same([await panel.isOpen(), await panel.label()], [true, "Fulmar"]);
    same(await panel.text(), "Checked today");
    await panel.close();
    same(await panel.isOpen(), false);
  },
  async "a list with details, its width and hiding it"({ loader }) {
    const boats = await loader.getHarness(JsyListDetailsHarness.with({ label: "Boats" }));
    same(await boats.share(), 36);
    await boats.wider();
    same(await boats.share(), 38);
    await boats.narrower();
    await boats.narrower();
    same(await boats.share(), 34);
    await boats.usual();
    same([await boats.share(), await boats.isListHidden()], [36, false]);
    await boats.toggleList();
    same(await boats.isListHidden(), true);
    await boats.toggleList();
    same([await boats.share(), await boats.isListHidden()], [36, false]);
  },
  async "data that fails and comes back"({ page, loader }) {
    const data = await loader.getHarness(JsyStateHarness);
    same([await data.state(), await data.label()], ["ready", ""]);
    page.state.set("failed");
    same([await data.state(), await data.label()], ["failed", "The stations did not load"]);
    same(
      [await data.message(), await data.text()],
      ["Your entries and filters are still set.", null],
    );
    await data.act();
    same([await data.state(), (await data.text())?.includes("Kittiwake")], ["ready", true]);
    page.state.set("stale");
    same(await data.label(), "This may be out of date");
    await data.act();
    same(await data.state(), "ready");
  },
};
