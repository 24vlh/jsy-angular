import type { JsyShortFormAnswer } from "@24vlh/jsy-angular/people";
import { Injectable } from "@angular/core";

/** Stands for your server. */
@Injectable()
export class InvitationService {
  private tries = 0;

  async accept(name: string, code: string): Promise<JsyShortFormAnswer> {
    await new Promise((done) => setTimeout(done, 700));
    if (code.toUpperCase() === "PIER") {
      return { state: "already", title: "This code was used", message: "The seat is yours." };
    }
    if (code.toUpperCase() !== "TIDE") {
      throw new Error("Nobody knows this code. Look at the invitation again.");
    }
    this.tries += 1;
    // The first request gets lost on its way. The form then uses its own words.
    if (this.tries === 1) throw new TypeError("Failed to fetch");
    return {
      state: "done",
      title: `Welcome, ${name}`,
      message: "Your seat is number 14. The doors open at 19:30.",
    };
  }
}
