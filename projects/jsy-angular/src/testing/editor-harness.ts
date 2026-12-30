import { JsyControlHarness } from "./field-harness";
import { nameOf, pick, press } from "./harness";

/** A text with tools. It is Markdown, so a test can compare it as it is. */
export class JsyEditorHarness extends JsyControlHarness {
  static readonly hostSelector = "jsy-editor";

  private readonly buttons = this.locatorForAll(".jsy-editor__bar button");

  async value() {
    return (await this.control()).getProperty<string>("value");
  }

  /** Replace the text. The cursor stands behind it, so a tool works on the last line. */
  async enter(text: string) {
    const field = await this.control();
    await field.focus();
    await field.setInputValue(text);
    await field.dispatchEvent("input");
  }

  /** The names of the tools, in the order of the bar. */
  async tools() {
    const names = await Promise.all((await this.buttons()).map((button) => nameOf(button)));
    return names as readonly string[];
  }

  /** Press a tool by its name, such as "Bold". */
  async use(tool: string) {
    await press(await pick("tool", await this.buttons(), tool, nameOf));
  }

  /** The words that the preview shows, or null while it is closed. */
  preview() {
    return this.read('[data-jsy-view="preview"] .jsy-editor__preview');
  }

  /** The line below the text, such as "6 words · 1 minute to read". */
  async note() {
    return (await this.read(".jsy-editor__count")) ?? "";
  }

  /** How the text is saved, such as "Not saved yet". Null without a session. */
  saving() {
    return this.read("jsy-save-status");
  }

  /** Press the button that saves, also after a failure. */
  save() {
    return this.pressOnly(".jsy-editor__footer > button");
  }
}
