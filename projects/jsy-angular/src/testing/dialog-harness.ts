import { enterText, JsyHarness } from "./harness";

/** A dialog with its title as label. It stays in the page while it is closed. */
export class JsyDialogHarness extends JsyHarness {
  static readonly hostSelector = "dialog.jsy-dialog";

  async label() {
    return (await this.read(".jsy-dialog__title")) ?? "";
  }

  async isOpen() {
    return (await this.host()).getProperty<boolean>("open");
  }

  async text() {
    return (await this.read(".jsy-dialog__body")) ?? "";
  }

  /** Ask to close with Escape. The application can refuse. */
  async escape() {
    await (await this.host()).dispatchEvent("cancel");
  }
}

/** A question from JsyConfirm. Look for it from the root of the document. */
export class JsyConfirmHarness extends JsyHarness {
  static readonly hostSelector = "jsy-confirm-dialog";

  async label() {
    return (await this.read(".jsy-dialog__title")) ?? "";
  }

  message() {
    return this.read(".jsy-dialog__body > p");
  }

  consequences() {
    return this.readAll(".jsy-dialog__body > ul > li");
  }

  /** Why the last attempt failed. */
  failure() {
    return this.read('[role="alert"]');
  }

  /** Type the word that unlocks the action. */
  async type(phrase: string) {
    await enterText(await this.locatorFor(".jsy-dialog__body input")(), phrase);
  }

  confirm() {
    return this.pressOnly('footer button[type="submit"]');
  }

  cancel() {
    return this.pressOnly('footer button[type="button"]');
  }

  async isBusy() {
    const button = await this.locatorFor('footer button[type="submit"]')();
    return (await button.getAttribute("aria-busy")) === "true";
  }
}
