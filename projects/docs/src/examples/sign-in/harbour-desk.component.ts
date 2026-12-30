import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyOneTimeCode,
  JsyPasskeyButton,
  JsyPassword,
  JsyResend,
  JsySignIn,
} from "@24vlh/jsy-angular/sign-in";
import { Component, inject, signal } from "@angular/core";
import { DeskService } from "./harbour-desk.service";

@Component({
  selector: "harbour-desk",
  imports: [
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyOneTimeCode,
    JsyPasskeyButton,
    JsyPassword,
    JsyResend,
    JsySignIn,
  ],
  providers: [DeskService],
  templateUrl: "./harbour-desk.component.html",
})
export class HarbourDesk {
  readonly server = inject(DeskService);
  readonly step = signal<"entry" | "code" | "done">("entry");
  readonly busy = signal(false);
  readonly wrong = signal<string | null>(null);
  readonly code = signal("");
  readonly usePasskey = (stop: AbortSignal) => this.server.passkey(stop);

  /** The password goes to the server and nowhere else. It is not kept in the component. */
  enter(event: Event, field: JsyPassword) {
    event.preventDefault();
    return this.ask(() => this.server.password(field.value()), "code");
  }

  confirm(event: Event) {
    event.preventDefault();
    return this.ask(() => this.server.code(this.code()), "done");
  }

  back() {
    this.code.set("");
    this.wrong.set(null);
    this.step.set("entry");
  }

  private async ask(request: () => Promise<void>, next: "code" | "done") {
    if (this.busy()) return;
    this.wrong.set(null);
    this.busy.set(true);
    try {
      await request();
      this.step.set(next);
    } catch (error) {
      this.wrong.set(error instanceof Error ? error.message : "The server did not answer.");
    } finally {
      this.busy.set(false);
    }
  }
}
