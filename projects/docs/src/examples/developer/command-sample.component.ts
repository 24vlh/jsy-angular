import { JsyCodeBlock } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "command-sample",
  imports: [JsyCodeBlock],
  templateUrl: "./command-sample.component.html",
})
export class CommandSample {
  readonly command = "gauge report --station Basin --interval 15 --format csv --include-missing";
  readonly message = signal("");
  private attempt = 0;

  async copy(text: string) {
    const current = ++this.attempt;
    this.message.set("");
    try {
      await navigator.clipboard.writeText(text);
      if (current === this.attempt) this.message.set("Command copied.");
    } catch {
      if (current === this.attempt) this.message.set("Select the command and copy it manually.");
    }
  }
}
