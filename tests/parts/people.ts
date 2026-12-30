import { JsyButton, JsyNotify } from "@24vlh/jsy-angular";
import {
  JsyConsentGate,
  JsyConsentNotice,
  JsyConsentOpen,
  JsyIfAllowed,
  whenAllowed,
} from "@24vlh/jsy-angular/consent";
import { JsyUploads, uploadQueue } from "@24vlh/jsy-angular/forms";
import {
  JsyBell,
  type JsyCommentData,
  type JsyCommentDraft,
  JsyComments,
  JsyInbox,
  type JsyInboxEntry,
  type JsyInboxRead,
  JsyLiveEvent,
  JsyLiveLabel,
  type JsyLiveState,
  JsyPreview,
  JsyPreviewFrame,
  JsyShortForm,
} from "@24vlh/jsy-angular/people";
import {
  JsyNewPassword,
  JsyOneTimeCode,
  JsyPasskeyButton,
  JsyPasskeyError,
  JsyResend,
  JsySignIn,
} from "@24vlh/jsy-angular/sign-in";
import { Component, inject, signal } from "@angular/core";

const picture = (colour: string) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9'%3E%3Crect width='16' height='9' fill='${colour}'/%3E%3C/svg%3E`;
const wait = (time: number) => new Promise<void>((done) => setTimeout(done, time));

@Component({
  selector: "parts-people",
  imports: [
    JsyBell,
    JsyButton,
    JsyComments,
    JsyConsentGate,
    JsyConsentNotice,
    JsyConsentOpen,
    JsyIfAllowed,
    JsyInbox,
    JsyLiveEvent,
    JsyLiveLabel,
    JsyNewPassword,
    JsyOneTimeCode,
    JsyPasskeyButton,
    JsyPreview,
    JsyPreviewFrame,
    JsyResend,
    JsyShortForm,
    JsySignIn,
    JsyUploads,
  ],
  template: `
    <h1>People</h1>
    <p id="log">{{ log() }}</p>
    <div class="jsy-stack">
      <section aria-label="Permission" class="jsy-stack">
        <jsy-consent-gate purpose="films" heading="This film waits for you">
          <ng-template><p id="film">The film with a <a href="#film">link</a></p></ng-template>
        </jsy-consent-gate>
        <p *jsyIfAllowed="'visits'; else quiet" id="counted">Visits are counted.</p>
        <ng-template #quiet><p id="quiet">Nobody counts.</p></ng-template>
        <span id="starts">{{ starts() }} started, {{ stops() }} stopped</span>
      </section>
      <section aria-label="Letter">
        <jsy-short-form label="The harbour letter" note="Only for the letter." [send]="join"/>
      </section>
      <section aria-label="Signing in">
        <div [jsySignIn]="step()">
          @if (step() === "start") {
            <div class="jsy-sign-in__step"><h2>Sign in</h2>
              <jsy-passkey variant="primary" [run]="passkey" (finished)="step.set('code')"/>
              <select #way id="way" aria-label="Way" (change)="way$.set(way.value)">
                <option>cancelled</option><option>unknown</option><option>offline</option><option>done</option><option>slow</option>
              </select>
              <label>Name <input #who id="who" (input)="name.set(who.value)"></label>
              <jsy-new-password label="New password" [avoid]="name() ? [name()] : []"/>
            </div>
          } @else {
            <form class="jsy-sign-in__step" (submit)="check($event)"><h2>Enter the code</h2>
              <jsy-one-time-code label="Code from the message" [(value)]="code" [error]="wrong()"/>
              <button jsyButton type="button" [jsyResend]="2" (resendRequested)="log.set('Another code')"></button>
            </form>
          }
        </div>
      </section>
      <section aria-label="Messages" class="jsy-stack">
        <jsy-bell [icon]="bell" [entries]="entries()" (readChange)="read($event)"/>
        <button jsyButton type="button" id="arrive" (click)="arrive()">Something happens</button>
        <section filter [jsyInbox]="entries()" (readChange)="read($event)" (actionRequested)="log.set('Restored ' + $event.id)"></section>
      </section>
      <section [jsyComments]="comments()" [send]="write" [total]="9" [limit]="60" [loadMore]="more() ? older : null"
        [href]="address" keepAs="parts-comments" (helpfulChange)="helpful($event)" (hiddenChange)="hide($event)"
        (deleteRequested)="remove($event)" (reportRequested)="log.set('Reported ' + $event.id + ' as ' + $event.reason)"></section>
      <jsy-uploads label="Add to the library" hint="Up to 5 kB each." [queue]="queue"/>
      <section aria-label="Event">
        <jsy-live-event heading="Night watch" timeZone="Asia/Tokyo" href="/far" [start]="start()" [end]="end()"
          [state]="state()" [viewers]="12"/>
        <jsy-live-label [start]="start()" [end]="end()" [state]="state()"/>
        @for (name of states; track name) {
          <button jsyButton type="button" [id]="'live-' + name" (click)="state.set(name)">{{ name }}</button>
        }
        <button jsyButton type="button" id="shortly" (click)="shortly()">In half a minute</button>
      </section>
      <section aria-label="Cards" class="jsy-grid">
        @for (card of ['First', 'Second']; track card) {
          <article jsyPreview [id]="'card-' + card">
            <div [label]="card" [jsyPreviewFrame]="teal" [second]="plum"></div>
            <h3><a href="/far">{{ card }}</a></h3>
          </article>
        }
      </section>
      <button jsyButton jsyConsentOpen id="privacy">Privacy choices</button>
    </div>
    <section jsyConsentNotice></section>
  `,
})
export class People {
  private readonly notify = inject(JsyNotify);
  readonly bell = { d: "M4 17h16", solid: false, surface: "" };
  readonly teal = picture("teal");
  readonly plum = picture("purple");
  readonly log = signal("");
  readonly starts = signal(0);
  readonly stops = signal(0);

  readonly step = signal<"start" | "code">("start");
  readonly name = signal("");
  readonly way$ = signal("cancelled");
  readonly code = signal("");
  readonly wrong = signal<string | null>(null);

  readonly entries = signal<readonly JsyInboxEntry[]>([
    {
      id: "reply",
      title: "Tomas replied",
      time: "2026-12-24T10:55:00Z",
      unread: true,
      href: "/far",
    },
    {
      id: "gone",
      title: "The chart was removed",
      time: "2026-12-22T08:00:00Z",
      unread: true,
      action: { label: "Restore" },
    },
    { id: "copy", title: "A copy is complete", time: "2026-12-22T07:00:00Z" },
  ]);

  readonly comments = signal<readonly JsyCommentData[]>([
    {
      id: "oona",
      author: { name: "Oona Kask" },
      time: "2026-12-20T11:05:00Z",
      text: "<b>Two</b> lamps\nand one pier",
      helpful: 3,
      replies: [
        {
          id: "nadia",
          author: { name: "Nadia Berg" },
          time: "2026-12-20T12:05:00Z",
          text: "Thank you",
        },
      ],
    },
    {
      id: "mine",
      own: true,
      author: { name: "Ines Roy" },
      time: "2026-12-19T11:05:00Z",
      text: "My first words",
    },
  ]);
  readonly more = signal(true);
  readonly address = (id: string) => `/people#comment-${id}`;

  readonly states: readonly JsyLiveState[] = ["planned", "soon", "live", "ended", "recording"];
  readonly start = signal("2099-01-16T19:00:00Z");
  readonly end = signal("2099-01-16T20:00:00Z");
  readonly state = signal<JsyLiveState | null>(null);

  // A file called "broken" fails half way, but only once.
  private broke = false;
  readonly queue = uploadQueue({
    maxSize: 5000,
    send: async (file, { signal, progress }) => {
      for (let step = 1; step <= 6; step += 1) {
        await wait(150);
        if (signal.aborted) throw new Error("Stopped");
        progress((file.size * step) / 6);
        if (file.name.startsWith("broken") && step === 3 && !this.broke) {
          this.broke = true;
          throw new Error("The disk is full.");
        }
      }
    },
  });

  constructor() {
    whenAllowed("visits", () => {
      this.starts.update((count) => count + 1);
      return () => this.stops.update((count) => count + 1);
    });
  }

  readonly join = async ({ email }: Readonly<Record<string, string>>) => {
    await wait(200);
    if (email.startsWith("full")) throw new Error("The list is full today.");
    if (email.startsWith("known")) return "already" as const;
    return "sent" as const;
  };

  readonly passkey = async (stop: AbortSignal) => {
    const way = this.way$();
    if (way === "slow") {
      await new Promise((_, fail) =>
        stop.addEventListener("abort", () => fail(new JsyPasskeyError("cancelled"))),
      );
    }
    await wait(100);
    if (way === "cancelled") throw new JsyPasskeyError("cancelled");
    if (way === "offline") throw new Error("The harbour does not answer.");
    return way === "unknown" ? "unknown" : "done";
  };

  check(event: Event) {
    event.preventDefault();
    this.wrong.set(null);
    if (this.code() === "246810") this.log.set("Signed in");
    else
      setTimeout(() => this.wrong.set("This code is not right. Look at the newest message."), 50);
  }

  arrive() {
    const entry = { id: `new-${this.entries().length}`, title: "The tide turns", unread: true };
    this.entries.update((entries) => [{ ...entry, time: Date.now() }, ...entries]);
  }

  read({ ids, read }: JsyInboxRead) {
    this.entries.update((entries) =>
      entries.map((entry) => (ids.includes(entry.id) ? { ...entry, unread: !read } : entry)),
    );
  }

  readonly write = async ({ kind, id, text }: JsyCommentDraft) => {
    await wait(150);
    if (text.startsWith("fail")) throw new Error("You wrote a lot today. Try again in a minute.");
    if (kind === "edit") return this.change(id, (one) => ({ ...one, text, edited: true }));
    const comment: JsyCommentData = {
      id: `c${Date.now()}`,
      own: true,
      author: { name: "Ines Roy" },
      time: Date.now(),
      text,
      state: kind === "comment" ? "waiting" : "published",
    };
    if (kind === "comment") {
      this.comments.update((comments) => [comment, ...comments]);
      return "waiting";
    }
    // A reply to a reply goes into the same list.
    this.comments.update((comments) =>
      comments.map((one) =>
        one.id === id || one.replies?.some((reply) => reply.id === id)
          ? { ...one, replies: [...(one.replies ?? []), comment] }
          : one,
      ),
    );
    return "published";
  };

  readonly older = async () => {
    await wait(150);
    if (!this.log().startsWith("Older")) {
      this.log.set("Older failed once");
      throw new Error("offline");
    }
    const author = { name: "Pavel Ruiz" };
    this.comments.update((comments) => [
      ...comments,
      { id: "old", author, time: "2026-11-02T08:00:00Z", text: "An old one" },
    ]);
    this.more.set(false);
  };

  helpful({ id, helpful }: { readonly id: string; readonly helpful: boolean }) {
    this.change(id, (one) => ({
      ...one,
      foundHelpful: helpful,
      helpful: (one.helpful ?? 0) + (helpful ? 1 : -1),
    }));
  }

  hide({ id, hidden }: { readonly id: string; readonly hidden: boolean }) {
    this.change(id, (one) => ({ ...one, state: hidden ? "hidden" : "published" }));
  }

  remove(id: string) {
    const before = this.comments();
    this.comments.set(before.filter((one) => one.id !== id));
    this.notify.show({
      title: "Comment deleted",
      action: { label: "Undo", run: () => this.comments.set(before) },
    });
  }

  shortly() {
    this.state.set(null);
    this.start.set(new Date(Date.now() + 30_000).toISOString());
    this.end.set(new Date(Date.now() + 90_000).toISOString());
  }

  private change(id: string | undefined, by: (comment: JsyCommentData) => JsyCommentData) {
    const visit = (list: readonly JsyCommentData[]): readonly JsyCommentData[] =>
      list.map((one) => {
        const next = one.id === id ? by(one) : one;
        return next.replies ? { ...next, replies: visit(next.replies) } : next;
      });
    this.comments.update(visit);
  }
}
