import { pageHead } from "@24vlh/jsy-angular/site";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "app-not-found",
  imports: [RouterLink],
  host: { class: "jsy-stack" },
  template: `
    <h1>This page does not exist</h1>
    <p><a class="jsy-link" routerLink="/visits">Go to the visits</a></p>
  `,
})
export class NotFound {
  constructor() {
    pageHead(() => ({ title: "Page not found", hidden: true }));
  }
}
