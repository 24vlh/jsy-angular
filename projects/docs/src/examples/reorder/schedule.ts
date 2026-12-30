import { JsyReorder } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "show-schedule",
  host: { class: "jsy-stack" },
  imports: [JsyReorder],
  template: `
    <jsy-reorder label="Broadcast schedule" review [fixed]="['Live interview']"
      [labels]="{ save: 'Save schedule', cancel: 'Revert' }"
      [order]="order()" (orderChange)="save($event)"
      (moved)="message.set('Unsaved changes')" (cancelRequested)="message.set('Saved order restored.')"/>
    <output>{{message()}}</output>
  `,
})
export class ShowSchedule {
  readonly order = signal<readonly string[]>(["Headlines", "Weather", "Live interview", "Music"]);
  readonly message = signal("Live interview stays in slot 3.");

  save(order: readonly string[]) {
    this.order.set(order);
    this.message.set(`Saved. ${order[0]} is first.`);
  }
}
