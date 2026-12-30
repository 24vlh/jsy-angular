import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  Injector,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import {
  type Access,
  checkAccess,
  type Reply,
  readStatus,
  replies,
  restoreAccess,
  startAccess,
  submitAccess,
} from "./access-state";
import { PanelApp } from "./app";

const key = "access-simulation-v1";
/** Four digits. A number outside is drawn again, so that each code is as likely as the others. */
function practiceCode() {
  for (;;) {
    const code = crypto.getRandomValues(new Uint16Array(1))[0] & 0x3fff;
    if (code >= 1000 && code <= 9999) return String(code);
  }
}

@Component({
  selector: "panel-app",
  imports: [PanelApp, JsyButton, JsyField, JsyFieldControl],
  templateUrl: "./access.html",
})
export class AccessApp {
  private readonly injector = inject(Injector);
  private readonly next = viewChild<ElementRef<HTMLElement>>("next");
  private readonly workspace = viewChild(PanelApp);
  protected readonly state = signal(startAccess(false));
  protected readonly broken = signal(false);
  protected readonly challenge = signal("");
  protected readonly accountError = signal("");
  protected readonly codeError = signal("");
  protected readonly notice = signal("");
  protected readonly responses = Object.entries(replies);
  private readonly now = signal(Date.now());
  protected readonly wait = computed(() =>
    Math.max(0, Math.ceil((this.state().retryAt - this.now()) / 1000)),
  );

  constructor() {
    const timer = setInterval(() => {
      if (this.wait()) this.now.set(Date.now());
    }, 500);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    try {
      const stored = sessionStorage.getItem(key);
      const entry = new URLSearchParams(location.search).get("start");
      const state =
        stored === null ? startAccess(entry !== "signin") : restoreAccess(JSON.parse(stored));
      this.save(state);
      if (state.phase === "out") this.challenge.set(practiceCode());
    } catch {
      this.broken.set(true);
    }
  }

  private save(state: Access) {
    try {
      sessionStorage.setItem(key, JSON.stringify(state));
      this.state.set(state);
    } catch {
      this.broken.set(true);
    }
  }

  private focusNext() {
    afterNextRender(
      () => {
        const workspace = this.workspace();
        if (workspace) workspace.focusSummary();
        else this.next()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  protected submit(event: Event, account: HTMLInputElement, code: HTMLInputElement, reply: string) {
    event.preventDefault();
    const state = this.state();
    const now = Date.now();
    const formatted = /^[0-9]{4}$/.test(code.value);
    const matches = code.value === this.challenge();
    code.value = "";
    if (state.phase !== "out" || now < state.retryAt || this.broken()) return;
    this.notice.set("");
    this.accountError.set(
      account.value.trim().toLowerCase() === "operator" ? "" : "Use the practice account Operator.",
    );
    this.codeError.set(formatted ? "" : "Enter the four digits shown above.");
    if (this.accountError() || this.codeError()) {
      (this.accountError() ? account : code).focus();
      return;
    }
    const result = submitAccess(state, matches, reply as Reply, now);
    if (state === result) return;
    this.now.set(now);
    this.save(result);
    this.challenge.set(result.phase === "out" ? practiceCode() : "");
    if (result.phase === "checking") this.focusNext();
    else if (!result.retryAt) {
      this.codeError.set("The code did not match. Enter the new practice code.");
      code.focus();
    }
  }

  protected check() {
    const before = this.state();
    if (before.phase !== "checking") return;
    const status = readStatus(before);
    const result = checkAccess(before, status);
    this.save(result);
    if (result.phase === "out") {
      this.challenge.set(practiceCode());
      this.notice.set(
        status.account === "other"
          ? "The session belongs to a different account. Sign in again."
          : "No session was created. Sign in with a new code.",
      );
    }
    this.focusNext();
  }

  protected signOut() {
    this.save(startAccess(false));
    this.accountError.set("");
    this.codeError.set("");
    this.notice.set("Signed out of this tab.");
    this.challenge.set(practiceCode());
    this.focusNext();
  }
}
