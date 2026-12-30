import { Location } from "@angular/common";
import { Injectable, inject, signal } from "@angular/core";

/** The address of the page, with the router of Angular and without it. */
@Injectable({ providedIn: "root" })
export class PageAddress {
  private readonly now = signal("");
  readonly address = this.now.asReadonly();

  constructor() {
    const location = inject(Location);
    this.now.set(location.path());
    // It lives as long as the application.
    location.onUrlChange((address) => this.now.set(address));
  }
}
