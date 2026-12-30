import { JsyHarness, nameOf, press } from "./harness";

/** A button or a link with the look of one. */
export class JsyButtonHarness extends JsyHarness {
  static readonly hostSelector = ".jsy-button";

  async label() {
    return nameOf(await this.host());
  }

  async press() {
    await press(await this.host());
  }

  async isBusy() {
    return (await (await this.host()).getAttribute("aria-busy")) === "true";
  }

  /** True when a press does nothing, also while the button is busy. */
  async isDisabled() {
    const host = await this.host();
    return (
      (await host.getAttribute("disabled")) !== null ||
      (await host.getAttribute("aria-disabled")) === "true"
    );
  }
}
