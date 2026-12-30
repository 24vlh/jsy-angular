import {
  JsyButtonHarness,
  JsyConfirmHarness,
  JsyDateTimeHarness,
  JsyFieldHarness,
  JsyMessageHarness,
  JsyResultWindowHarness,
  JsySearchSelectHarness,
  JsySidePanelHarness,
  JsyStateHarness,
  prepareTestDom,
} from "@24vlh/jsy-angular/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { App } from "./app";
import { config } from "./config";

/** Opens the whole application at one address. */
async function open(address: string) {
  TestBed.configureTestingModule({ providers: config.providers });
  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  await router.navigateByUrl(address);
  const page = TestbedHarnessEnvironment.loader(fixture);
  return {
    router,
    page,
    // Questions and messages stand outside the component.
    root: TestbedHarnessEnvironment.documentRootLoader(fixture),
    press: async (label: string) =>
      (await page.getHarness(JsyButtonHarness.with({ label }))).press(),
  };
}

describe("visits", () => {
  beforeEach(() => prepareTestDom());

  it("finds a visit and opens it beside the list", async () => {
    const { page, router } = await open("/visits");
    const search = await page.getHarness(JsyFieldHarness.with({ label: "Search" }));
    await search.enter("puffin");
    const table = await page.getHarness(JsyResultWindowHarness.with({ label: "Visits" }));
    expect(await table.summary()).toBe("1 to 5 of 5");
    await table.sortBy("People");
    await table.sortBy("People");
    expect(await (await table.row("Puffin group 24")).cells()).toEqual([
      "Puffin group 24",
      "South quay",
      "Wed, Mar 24, 14:00",
      "7",
    ]);
    await (await table.row("Puffin group 24")).press("Puffin group 24");
    const panel = await page.getHarness(JsySidePanelHarness.with({ label: "Puffin group 24" }));
    expect(await panel.isOpen()).toBe(true);
    expect(router.url).toBe("/visits?q=puffin&sort=-people&open=24");
    await panel.close();
    expect(await panel.isOpen()).toBe(false);
  });

  it("says when nothing fits", async () => {
    const { page } = await open("/visits?q=whale");
    const list = await page.getHarness(JsyStateHarness);
    expect(await list.state()).toBe("no-match");
    expect(await list.label()).toBe("No visit fits this search");
  });

  it("saves a new visit when every entry is right", async () => {
    const { page, root, router, press } = await open("/visits/new");
    await press("Save");
    const group = await page.getHarness(JsyFieldHarness.with({ label: "Group" }));
    expect(await group.errors()).toEqual(["Fill in this field."]);
    await group.enter("Eider group");
    const place = await page.getHarness(JsySearchSelectHarness.with({ label: "Place" }));
    await place.choose("Outer pier");
    const start = await page.getHarness(JsyDateTimeHarness.with({ label: "Start" }));
    await start.enter("2027-04-02T10:00");
    await press("Save");
    const message = await root.getHarness(JsyMessageHarness.with({ label: "Visit saved" }));
    expect(await message.message()).toBe("Eider group");
    expect(router.url).toBe("/visits");
  });

  it("asks before it deletes", async () => {
    const { page, root, router, press } = await open("/visits/3");
    await press("Delete");
    const question = await root.getHarness(JsyConfirmHarness.with({ label: "Delete the visit?" }));
    expect(await question.message()).toBe("Puffin group 3 loses its place at the harbour.");
    await question.cancel();
    expect(router.url).toBe("/visits/3");
    await press("Delete");
    await (await root.getHarness(JsyConfirmHarness)).confirm();
    expect(await root.hasHarness(JsyMessageHarness.with({ label: "Visit deleted" }))).toBe(true);
    expect(router.url).toBe("/visits");
    const table = await page.getHarness(JsyResultWindowHarness);
    expect(await table.summary()).toBe("1 to 10 of 33");
  });
});
