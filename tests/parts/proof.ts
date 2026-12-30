import { JsyConfirm } from "@24vlh/jsy-angular";
import {
  JsyProof,
  type JsyProofAnswer,
  type JsyProofSource,
  type JsyProofWays,
  provideJsyProof,
} from "@24vlh/jsy-angular/sign-in";
import { Component, Injectable, inject, signal } from "@angular/core";

class Refused extends Error {
  constructor(readonly ways: JsyProofWays) {
    super("Refused until somebody proves that it is them.");
  }
}

/** Plays the server. It believes "anchor" with 246810, and it alone knows for how long. */
@Injectable()
export class Harbour implements JsyProofSource {
  readonly log = signal<readonly string[]>([]);
  ways: JsyProofWays = { password: true };
  /** Checks wait for this one. */
  gate: Promise<void> = Promise.resolve();
  open = () => {};
  private proved = false;

  async remove(name: string) {
    if (!this.proved) {
      this.say(`refused ${name}`);
      throw new Refused(this.ways);
    }
    this.say(`removed ${name}`);
  }

  /** Wants more than anybody can prove. */
  async sink() {
    this.say("refused sink");
    throw new Refused(this.ways);
  }

  hold() {
    this.gate = new Promise((open) => {
      this.open = open;
    });
  }

  wanted(error: unknown) {
    return error instanceof Refused ? error.ways : null;
  }

  async check({ password, code }: JsyProofAnswer, signal: AbortSignal) {
    this.say(code ? "checked both" : "checked");
    signal.addEventListener("abort", () => this.say("stopped"));
    await this.gate;
    if (password !== "anchor" || (code && code !== "246810")) throw new Error("That is not right.");
    this.proved = true;
  }

  async passkey() {
    this.say("passkey");
    this.proved = true;
    return "done" as const;
  }

  account() {
    return "ines";
  }

  private say(line: string) {
    this.log.update((all) => [...all, line]);
  }
}

@Component({
  selector: "parts-proof",
  providers: [Harbour, provideJsyProof(() => inject(Harbour))],
  template: `
    <h1>Proof</h1>
    <button type="button" id="north" (click)="remove('north')">Delete north</button>
    <button type="button" id="both" (click)="both()">Delete both</button>
    <button type="button" id="strong" (click)="harbour.ways = { password: true, code: true }">Want both</button>
    <button type="button" id="key" (click)="harbour.ways = { password: true, passkey: true }">Allow a passkey</button>
    <button type="button" id="only" (click)="harbour.ways = { passkey: true }">Only a passkey</button>
    <button type="button" id="hold" (click)="harbour.hold()">Hold the checks</button>
    <button type="button" id="open" (click)="harbour.open()">Let them pass</button>
    <button type="button" id="sink" (click)="sink()">Sink it</button>
    <button type="button" id="fail" (click)="fail()">Fail for another reason</button>
    <button type="button" id="sure" (click)="sure()">Ask before</button>
    <p id="log">{{ harbour.log().join(", ") }}</p>
    <p id="said">{{ said().join(", ") }}</p>
  `,
})
export class Proof {
  readonly harbour = inject(Harbour);
  readonly said = signal<readonly string[]>([]);
  private readonly proof = inject(JsyProof);
  private readonly confirm = inject(JsyConfirm);

  async remove(name: string) {
    const question = { message: `Delete the backup ${name}.`, labels: { confirm: "Delete" } };
    await this.tell(
      name,
      this.proof.run(() => this.harbour.remove(name), question),
    );
  }

  both() {
    this.remove("north");
    this.remove("south");
  }

  sink() {
    this.tell(
      "sink",
      this.proof.run(() => this.harbour.sink(), { message: "Sink it." }),
    );
  }

  fail() {
    const work = () => Promise.reject(new Error("The harbour is closed."));
    this.tell("fail", this.proof.run(work, { message: "Never asked." }));
  }

  async sure() {
    const run = async () => {
      const done = await this.proof.run(() => this.harbour.remove("north"), {
        message: "Delete the backup north.",
      });
      if (done === null) throw new Error("It is still there.");
    };
    const yes = await this.confirm.ask({ title: "Delete it?", run });
    this.said.update((all) => [...all, `sure ${yes}`]);
  }

  private async tell(name: string, work: Promise<unknown>) {
    const end = await work.then(
      (result) => (result === null ? "left" : "done"),
      (error: Error) => error.message,
    );
    this.said.update((all) => [...all, `${name}: ${end}`]);
  }
}
