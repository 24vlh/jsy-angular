import { enterText, JsyHarness, press } from "./harness";

/** The recovery codes that a person sees once. */
export class JsyRecoveryCodesHarness extends JsyHarness {
  static readonly hostSelector = "jsy-recovery-codes";

  private readonly box = this.locatorFor('input[type="checkbox"]');

  async label() {
    return (await this.locatorFor("figcaption strong")()).text();
  }

  async codes() {
    return (await (await this.locatorFor("pre")()).text()).split(`\n`).filter(Boolean);
  }

  async copy() {
    await press(await this.locatorFor('[data-jsy-for="copy"]')());
  }

  async print() {
    await press(await this.locatorFor('[data-jsy-for="print"]')());
  }

  async save() {
    await press(await this.locatorFor('[data-jsy-for="save"]')());
  }

  /** What the last action said, for example where to look for the file. */
  async message() {
    return (await this.locatorFor("output")()).text();
  }

  async isKept() {
    return (await this.box()).getProperty<boolean>("checked");
  }

  /** Say that the codes are in a safe place. */
  async keep() {
    if (!(await this.isKept())) await press(await this.box());
  }
}

/** Connects an app for codes. A person knows it by the label of the code. */
export class JsyCodeAppHarness extends JsyHarness {
  static readonly hostSelector = "jsy-code-app";

  async label() {
    return (
      (await this.read("jsy-one-time-code label")) ?? (await this.read(".jsy-notice__title")) ?? ""
    );
  }

  /** The key as people read it, or null once it has expired. */
  key() {
    return this.read(".jsy-copy__value");
  }

  /** Where the button to the app leads. Null where the picture comes first. */
  async link() {
    return (await this.locatorForOptional("a[href]")())?.getAttribute("href") ?? null;
  }

  async hasPicture() {
    return !!(await this.locatorForOptional(".jsy-qr img")());
  }

  /** Write the code of the app. The last digit sends the form around it. */
  async enter(code: string) {
    await enterText(await this.locatorFor("jsy-one-time-code input")(), code);
  }

  /** What is wrong with the code or the key. */
  async problem() {
    return (await this.read(".jsy-field__error")) ?? this.read(".jsy-notice__title");
  }

  async requestNewKey() {
    await press(await this.locatorFor('[data-jsy-for="expired"] button')());
  }
}

/** Asks somebody to prove that it is them. It stands in the page, so use the root loader. */
export class JsyProofHarness extends JsyHarness {
  static readonly hostSelector = "jsy-proof-dialog";

  async label() {
    return (await this.read(".jsy-dialog__title")) ?? "";
  }

  /** What goes on after the proof. */
  message() {
    return this.read(".jsy-dialog__body > p");
  }

  /** With what somebody can prove it here. A browser without passkeys offers none. */
  async ways() {
    const offered = [
      ["passkey", "jsy-passkey button"],
      ["password", "jsy-password"],
      ["code", "jsy-one-time-code"],
    ] as const;
    const there = await Promise.all(offered.map(([, tag]) => this.locatorForOptional(tag)()));
    return offered.filter((_, place) => there[place]).map(([name]) => name);
  }

  async enterPassword(password: string) {
    await enterText(await this.locatorFor("jsy-password input")(), password);
  }

  /** The last digit sends the answer. */
  async enterCode(code: string) {
    await enterText(await this.locatorFor("jsy-one-time-code input")(), code);
  }

  async usePasskey() {
    await press(await this.locatorFor("jsy-passkey button")());
  }

  /** Why the last answer was refused. */
  failure() {
    return this.read('[role="alert"]');
  }

  confirm() {
    return this.pressOnly('footer button[type="submit"]');
  }

  cancel() {
    return this.pressOnly('footer button[type="button"]');
  }
}
