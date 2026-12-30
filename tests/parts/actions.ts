import {
  JsyButton,
  JsyConfirm,
  JsyCopy,
  JsyDialog,
  JsyDialogTitle,
  JsyHint,
  JsyMenuButton,
  JsyNotify,
  JsyPopover,
  JsyTab,
  JsyTabs,
  JsyTime,
} from "@24vlh/jsy-angular";
import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
import { pageHead } from "@24vlh/jsy-angular/site";
import { Component, inject, signal } from "@angular/core";

@Component({
  selector: "parts-actions",
  imports: [
    JsyButton,
    JsyCopy,
    JsyDialog,
    JsyDialogTitle,
    JsyHint,
    JsyMenuButton,
    JsyPopover,
    JsySearchSelect,
    JsyTab,
    JsyTabs,
    JsyTime,
  ],
  template: `
    <h1>Actions</h1>
    <p id="said">{{ said() }}</p>
    <div class="jsy-cluster">
      <button jsyButton type="button" id="hint" jsyHint="Removes the file for everyone">Delete</button>
      <button jsyButton type="button" id="next-hint" jsyHint="Keeps a copy">Archive</button>
      <button jsyButton type="button" id="popover" [jsyPopover]="note">What is a datum?</button>
      <ng-template #note><h3>Datum</h3><p>The level that heights start from. <a href="#more">More</a></p></ng-template>
      <button jsyButton type="button" id="busy" [busy]="busy()" (click)="work()">Send</button>
      <button type="button" id="done" hidden (click)="busy.set(false)">End the work</button>
      <span id="sent">{{ sent() }}</span>
      <a jsyButton variant="primary" href="/far" id="link">See the plans</a>
      <jsy-copy value="192.0.2.1" label="Copy the address"/>
      <jsy-copy id="service" value="http://nanopi.harbour.example:21114/service/tides?tab=2" label="Copy the page"/>
      <time jsyTime="2026-12-24T12:00:00Z"></time>
    </div>
    <div class="jsy-cluster">
      <button jsyButton type="button" id="lose" (click)="lose()">Lose something</button>
      <button jsyButton type="button" id="phrase" (click)="phrase()">With a word</button>
      <button jsyButton type="button" id="fails" (click)="fails()">Fails once</button>
      <button jsyButton type="button" id="finish" (click)="finish()">Finish the work</button>
      <button jsyButton type="button" id="twice" (click)="twice()">Two questions</button>
      <button jsyButton type="button" id="tell" (click)="tell()">Tell</button>
      <button jsyButton type="button" id="error" (click)="error()">Tell an error</button>
      <button jsyButton type="button" id="replace" (click)="replace()">Tell again</button>
    </div>
    <div class="jsy-cluster">
      <button jsyButton type="button" id="open" (click)="opened.set(true)">Open</button>
      <button jsyButton type="button" id="open-strict" (click)="strict.set(true)">Open the strict one</button>
      <button jsyButton type="button" id="open-long" (click)="long.set('form')">Open the long one</button>
      <button jsyButton type="button" id="open-terms" (click)="long.set('terms')">Open the terms</button>
      <button jsyButton type="button" id="open-note" (click)="long.set('note')">Open the high one</button>
      <jsy-menu-button label="Actions" [commands]="commands()" (commandRequested)="command($event)"/>
    </div>
    <div class="jsy-cluster">
      <jsy-menu-button label="Leads on" [commands]="[{ id: 'one', label: 'One' }]" (openChanged)="$event || after.focus()"/>
      <jsy-search-select label="Pier" [options]="piers()" [(value)]="pier" (valueChange)="after.focus()"/>
      <button type="button" id="more-piers" (click)="morePiers()">Two more piers</button>
      <input id="note" aria-label="Note" value="High tide at nine">
      <button type="button" #after id="after">After</button>
    </div>
    <dialog jsyDialog closeOutside id="dialog" [(opened)]="opened">
      <header class="jsy-dialog__header"><h2 jsyDialogTitle>Rename</h2></header>
      <div class="jsy-dialog__body">
        <label>File <input type="file" id="file"></label>
        <button jsyButton type="button" id="inner-hint" jsyHint="Inside a dialog">Inner</button>
        <button jsyButton type="button" id="inner-tell" (click)="tell()">Tell inside</button>
        <button jsyButton type="button" id="inner-ask" (click)="lose()">Ask inside</button>
      </div>
    </dialog>
    <dialog jsyDialog id="strict" [opened]="strict()" (closeRequested)="asked($event)">
      <header class="jsy-dialog__header"><h2 jsyDialogTitle>Strict</h2></header>
      <div class="jsy-dialog__body">
        <span id="asks">{{ asks() }}</span>
        <button jsyButton type="button" id="strict-close" (click)="strict.set(false)">Really close</button>
      </div>
    </dialog>
    <dialog jsyDialog class="jsy-dialog--compact jsy-dialog--scroll" id="long" [opened]="!!long()" (closeRequested)="long.set(null)">
      <header class="jsy-dialog__header"><h2 jsyDialogTitle>A long one</h2></header>
      <div class="jsy-dialog__body jsy-stack">
        @if (long() === "form") { <label>Name <input id="long-name"></label> }
        @if (long() === "note") { <label>What happened <textarea id="long-note" rows="60"></textarea></label> }
        @for (line of lines; track line) { <p>{{ line }}. Every tide of the year and what it means for the quay.</p> }
        <label><input type="checkbox" id="long-last"> I have read it</label>
      </div>
      <footer class="jsy-dialog__footer"><button jsyButton type="button" (click)="long.set(null)">Not now</button></footer>
    </dialog>
    <jsy-tabs label="Ticket" keep="visited" [items]="tabs">
      <ng-template let-tab>
        <label>Note for {{ tab.id }} <input [id]="'note-' + tab.id"></label>
      </ng-template>
    </jsy-tabs>
    <jsy-tabs label="Written tabs">
      <ng-template jsyTab="first" label="First">The first panel</ng-template>
      <ng-template jsyTab="second" label="Second" count="2">The second panel</ng-template>
      <ng-template jsyTab="third" label="Third" disabled>The third panel</ng-template>
    </jsy-tabs>
    <a href="#end" id="end">The end</a>
  `,
})
export class Actions {
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  readonly said = signal("");
  readonly busy = signal(false);
  readonly sent = signal(0);
  readonly opened = signal(false);
  readonly strict = signal(false);
  readonly long = signal<"form" | "terms" | "note" | null>(null);
  readonly lines = Array.from({ length: 40 }, (_, index) => index + 1);
  readonly asks = signal(0);
  readonly wind = signal(true);
  readonly tabs = [
    { id: "log", label: "Log", count: 3 },
    { id: "gone", label: "Gone", disabled: true },
    { id: "notes", label: "Notes" },
  ];
  readonly commands = () =>
    [
      { id: "open", label: "Open the far page", href: "/far" },
      { id: "wind", label: "Show wind", kind: "check", checked: this.wind() },
      { id: "more", label: "More", children: [{ id: "print", label: "Print" }] },
      { id: "remove", label: "Remove", negative: true, disabledReason: "In use" },
    ] as const;
  private attempts = 0;
  /** Ends the work of the question. */
  finish = () => {};

  constructor() {
    pageHead(() => ({ title: "Actions", address: "/actions" }));
  }

  work() {
    this.sent.update((count) => count + 1);
    this.busy.set(true);
  }

  async lose() {
    const yes = await this.confirm.ask({
      title: "Delete the report?",
      message: "Nobody can read it afterwards.",
      consequences: ["The link stops working"],
      tone: "negative",
      labels: { confirm: "Delete" },
    });
    this.said.set(`lose ${yes}`);
  }

  async phrase() {
    const yes = await this.confirm.ask({ title: "Empty the archive?", phrase: "north" });
    this.said.set(`phrase ${yes}`);
  }

  async fails() {
    const yes = await this.confirm.ask({
      title: "Send it now?",
      run: async () => {
        await new Promise<void>((done) => {
          this.finish = done;
        });
        this.attempts += 1;
        if (this.attempts === 1) throw new Error("The harbour did not answer.");
      },
    });
    this.said.set(`fails ${yes}`);
  }

  async twice() {
    const answers = await Promise.all([
      this.confirm.ask({ title: "First?" }),
      this.confirm.ask({ title: "Second?" }),
    ]);
    this.said.set(`twice ${answers.join(" ")}`);
  }

  tell() {
    this.notify.show({
      title: "Report deleted",
      duration: 1500,
      action: { label: "Undo", run: () => this.said.set("undone") },
    });
  }

  error() {
    this.notify.show({ title: "Not sent", tone: "error" });
  }

  replace() {
    this.notify.show({ id: "one", title: `Kept ${this.sent()}` });
    this.sent.update((count) => count + 1);
  }

  asked(reason: string) {
    this.said.set(reason);
    this.asks.update((count) => count + 1);
  }

  readonly pier = signal<string | null>(null);
  readonly piers = signal([
    { id: "north", label: "North pier" },
    { id: "south", label: "South pier" },
  ]);

  morePiers() {
    this.piers.update((piers) => [
      ...piers,
      { id: "east", label: "East pier" },
      { id: "west", label: "West pier" },
    ]);
  }

  command(id: string) {
    this.said.set(id);
    if (id === "wind") this.wind.update((on) => !on);
  }
}
