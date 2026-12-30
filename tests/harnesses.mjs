// Uses every harness of the testing entry on the real controls, without a browser.
import test from "node:test";
import { compile, TestBed } from "./node-app.mjs";

const { TestbedHarnessEnvironment } = await import("@angular/cdk/testing/testbed");
const { prepareTestDom } = await import("@24vlh/jsy-angular/testing");
const load = await compile("tests/parts/tsconfig.json", "parts");
const { Testing } = await load("testing.js");
const { trials } = await load("trials.js");

prepareTestDom();
for (const [name, trial] of Object.entries(trials)) {
  test(name, async () => {
    const fixture = TestBed.createComponent(Testing);
    try {
      await trial({
        page: fixture.componentInstance,
        loader: TestbedHarnessEnvironment.loader(fixture),
        root: TestbedHarnessEnvironment.documentRootLoader(fixture),
      });
    } finally {
      TestBed.resetTestingModule();
    }
  });
}
