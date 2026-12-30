import { JsyHarness, press } from "./harness";

/** One short message with its title as label. Look for it from the root of the document. */
export class JsyMessageHarness extends JsyHarness {
  static readonly hostSelector = ".jsy-toast-region .jsy-notice";

  async label() {
    return (await this.read(".jsy-notice__title")) ?? "";
  }

  message() {
    return this.read(".jsy-notice__message");
  }

  async tone(): Promise<"info" | "success" | "warning" | "error"> {
    const host = await this.host();
    for (const tone of ["success", "warning", "error"] as const)
      if (await host.hasClass(`jsy-notice--${tone}`)) return tone;
    return "info";
  }

  /** Press the one action, such as Undo. */
  act() {
    return this.pressOnly(".jsy-notice__actions button:not([data-dismiss])");
  }

  close() {
    return this.pressOnly("button[data-dismiss]");
  }
}

/** The region with all short messages. Its label is the name of the region. */
export class JsyMessagesHarness extends JsyHarness {
  static readonly hostSelector = ".jsy-toast-region";

  async label() {
    return (await (await this.host()).getAttribute("aria-label")) ?? "";
  }

  /** The titles, the oldest first. */
  titles() {
    return this.readAll(".jsy-notice__title");
  }

  async closeAll() {
    for (;;) {
      const [button] = await this.locatorForAll("button[data-dismiss]")();
      if (!button) return;
      await press(button);
    }
  }
}
