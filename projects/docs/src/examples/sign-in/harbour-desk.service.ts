import { JsyPasskeyError } from "@24vlh/jsy-angular/sign-in";
import { Injectable, signal } from "@angular/core";

/** Stands for your server and for the device, so that every end can be tried here. */
@Injectable()
export class DeskService {
  readonly device = signal("accepts");

  async password(word: string) {
    await this.wait();
    if (!word) throw new Error("Write your password.");
  }

  async code(code: string) {
    await this.wait();
    if (code !== "246810") throw new Error("This code is not right. Look at the newest message.");
  }

  /** In your application: fetch options, call signInWithPasskey(), let the server check. */
  async passkey(stop: AbortSignal) {
    await this.wait(1500);
    if (stop.aborted) throw new JsyPasskeyError("cancelled");
    const device = this.device();
    if (device === "cancels") throw new JsyPasskeyError("cancelled");
    return device === "unknown" ? "unknown" : "done";
  }

  private wait(time = 600) {
    return new Promise((done) => setTimeout(done, time));
  }
}
