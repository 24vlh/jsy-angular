import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  Injectable,
  inject,
  input,
  linkedSignal,
  PLATFORM_ID,
  type Signal,
  signal,
  untracked,
} from "@angular/core";
import { JsyButton } from "./button";
import { type JsyRetryPlan, retryDelay } from "./connection-state";
import { injectLabels, type JsyConnectionLabels } from "./labels";
import { Press } from "./press";
import { Voice } from "./voice";

/** What the browser and the application know about the connection. */
@Injectable({ providedIn: "root" })
export class JsyConnection {
  // The browser only notices a missing network. The application reports a server that is silent.
  private readonly network = signal(true);
  private readonly server = signal(true);
  readonly online = computed(() => this.network() && this.server());

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    if (!view || !isPlatformBrowser(inject(PLATFORM_ID))) return;
    const read = () => this.network.set(view.navigator.onLine);
    read();
    view.addEventListener("online", read);
    view.addEventListener("offline", read);
    inject(DestroyRef).onDestroy(() => {
      view.removeEventListener("online", read);
      view.removeEventListener("offline", read);
    });
  }

  /** Call after a request that could not reach the server, and after one that did. */
  report(reached: boolean) {
    this.server.set(reached);
  }
}

export interface JsyRetry {
  readonly running: Signal<boolean>;
  /** Seconds until the next attempt. Null when none is planned. */
  readonly seconds: Signal<number | null>;
  readonly failures: Signal<number>;
  /** Try now, also while another attempt is planned. */
  now(): Promise<void>;
  stop(): void;
}

/** Repeat a task after a failure, with a longer pause each time. Coming online tries at once. */
export function injectRetry(task: () => Promise<unknown>, plan: JsyRetryPlan = {}): JsyRetry {
  const connection = inject(JsyConnection);
  const view = inject(DOCUMENT).defaultView;
  const running = signal(false);
  const failures = signal(0);
  const seconds = signal<number | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const clear = () => {
    clearTimeout(timer);
    seconds.set(null);
  };
  const wait = (until: number) => {
    const rest = until - Date.now();
    if (rest <= 0) return void now();
    seconds.set(Math.ceil(rest / 1000));
    timer = setTimeout(() => wait(until), rest % 1000 || 1000);
  };
  async function attempt() {
    if (running()) return;
    clear();
    stopped = false;
    running.set(true);
    try {
      await task();
      failures.set(0);
      connection.report(true);
    } catch {
      failures.update((count) => count + 1);
      const delay = retryDelay(failures(), plan);
      if (delay !== null && !stopped) wait(Date.now() + delay);
    } finally {
      running.set(false);
    }
  }
  const now = () => untracked(attempt);
  const online = () => {
    if (seconds() !== null) void now();
  };
  const stop = () => {
    stopped = true;
    clear();
  };
  view?.addEventListener("online", online);
  inject(DestroyRef).onDestroy(() => {
    stop();
    view?.removeEventListener("online", online);
  });
  return {
    running: running.asReadonly(),
    seconds: seconds.asReadonly(),
    failures: failures.asReadonly(),
    now,
    stop,
  };
}

/**
 * Says that the connection is lost and, for a moment, that it is back. It leaves the page while all
 * is well. Give it the class jsy-shell__banner as the first part of a jsy-shell.
 */
@Component({
  selector: "jsy-connection",
  imports: [JsyButton],
  host: { "[hidden]": "!shown()" },
  template: `
    @if (shown() === "lost") {
      <div class="jsy-notice jsy-notice--warning jsy-notice--row">
        <div class="jsy-notice__content">
          <strong class="jsy-notice__title">{{ words().offline }}</strong>
          <p class="jsy-notice__message">{{ words().offlineDetail }}</p>
          @if (retry(); as task) {
            @if (next(); as text) { <small>{{ text }}</small> }
            <div class="jsy-notice__actions">
              <button jsyButton type="button" [busy]="task.running()" (click)="task.now()">{{ words().retry }}</button>
            </div>
          }
        </div>
      </div>
    } @else if (shown() === "back") {
      <div class="jsy-notice jsy-notice--success">
        <div class="jsy-notice__content">{{ words().online }}</div>
      </div>
    }
  `,
})
export class JsyConnectionStatus {
  readonly labels = input<Partial<JsyConnectionLabels>>({});
  /** Adds a button and the time until the next attempt. */
  readonly retry = input<JsyRetry | null>(null);

  protected readonly words = injectLabels(
    "connection",
    {
      offline: "No connection",
      offlineDetail: "What you see may be out of date. Changes wait until the connection is back.",
      online: "Connected again.",
      retry: "Try again",
      retryIn: (seconds) => `Next attempt in ${seconds} s`,
      retrying: "Asking now",
    },
    this.labels,
  );
  /** It is back only after it was lost. */
  private readonly state = linkedSignal<boolean, "lost" | "back" | null>({
    source: inject(JsyConnection).online,
    computation: (online, last) => {
      if (!online) return "lost";
      return last?.value === "lost" ? "back" : null;
    },
  });
  private readonly press = inject(Press);
  // The message pushes the page down, and a press has to end where it began.
  protected readonly shown = this.press.steady(this.state);
  /** One line that is always there while attempts go on, so the page below stays in its place. */
  protected readonly next = this.press.steady(() => {
    const task = this.retry();
    const seconds = task?.seconds();
    if (seconds) return this.words().retryIn(seconds);
    return task?.running() ? this.words().retrying : "";
  });

  constructor() {
    effect((cleanup) => {
      if (this.state() !== "back") return;
      const timer = setTimeout(() => this.state.set(null), 5000);
      cleanup(() => clearTimeout(timer));
    });
    const voice = inject(Voice);
    afterRenderEffect(() => {
      const shown = this.shown();
      const { offline, offlineDetail, online } = this.words();
      if (shown === "lost") voice.say(`${offline}. ${offlineDetail}`);
      else if (shown === "back") voice.say(online);
      else voice.ready();
    });
  }
}
