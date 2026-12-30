import type { JsyProofAnswer, JsyProofSource, JsyProofWays } from "@24vlh/jsy-angular/sign-in";
import { Injectable } from "@angular/core";

/** What your server answers instead of doing it, for example with status 403. */
class ProofWanted extends Error {
  constructor(readonly ways: JsyProofWays) {
    super("Prove first that it is you.");
  }
}

/** Plays your server. Yours decides what needs a proof, which one and for how long it counts. */
@Injectable({ providedIn: "root" })
export class DeskServer implements JsyProofSource {
  private until = 0;

  async deleteBackup(name: string) {
    if (Date.now() > this.until) throw new ProofWanted({ password: true });
    return `The backup of ${name} is gone.`;
  }

  wanted(error: unknown) {
    return error instanceof ProofWanted ? error.ways : null;
  }

  async check({ password }: JsyProofAnswer) {
    if (password !== "anchor") throw new Error("This password does not fit.");
    this.until = Date.now() + 60_000;
  }

  account() {
    return "ines";
  }
}
