import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "device-filter",
  imports: [JsyButton, JsyDialog],
  template: `
    <div class="jsy-stack">
      <div class="jsy-cluster">
        <button type="button" jsyButton aria-haspopup="dialog"
          (click)="draft.set(offlineOnly()); open.set(true)">Filter devices</button>
        <output>{{visible().length}} of {{devices.length}} devices</output>
      </div>
      @for (device of visible(); track device.name) {
        <div class="jsy-cluster">
          <strong>{{device.name}}</strong>
          <span class="jsy-status" [class.jsy-status--positive]="device.online">
            {{device.online ? "Online" : "Offline"}}
          </span>
        </div>
      }
    </div>

    <dialog jsyDialog #drawer="jsyDialog" [opened]="open()"
      class="jsy-dialog--drawer jsy-dialog--scroll"
      titleId="filter-title" (closeRequested)="open.set(false)">
      <header class="jsy-dialog__header">
        <h2 class="jsy-dialog__title" id="filter-title">Filter devices</h2>
      </header>
      <div class="jsy-dialog__body">
        <label class="jsy-choice">
          <input #filter class="jsy-checkbox" type="checkbox"
            [checked]="draft()" (change)="draft.set(filter.checked)">
          Show offline devices only
        </label>
      </div>
      <footer class="jsy-dialog__footer">
        <button jsyButton type="button" (click)="drawer.requestClose()">Cancel</button>
        <button jsyButton type="button" variant="primary"
          (click)="offlineOnly.set(draft()); open.set(false)">Apply filter</button>
      </footer>
    </dialog>
  `,
})
export class DeviceFilter {
  readonly devices = [
    { name: "Studio display", online: true },
    { name: "Archive drive", online: false },
    { name: "Hall display", online: true },
  ];
  readonly open = signal(false);
  readonly draft = signal(false);
  readonly offlineOnly = signal(false);
  readonly visible = computed(() =>
    this.devices.filter((device) => !this.offlineOnly() || !device.online),
  );
}
