import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyWorkspace } from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import {
  afterNextRender,
  Component,
  type ElementRef,
  Injector,
  inject,
  signal,
  viewChildren,
} from "@angular/core";
import { LogWorkspaceService } from "./log-workspace.service";

@Component({
  selector: "log-workspace",
  imports: [JsyIcon, JsyButton, JsyWorkspace],
  providers: [LogWorkspaceService],
  templateUrl: "./log-workspace.component.html",
})
export class LogWorkspace {
  readonly icons = core;
  private readonly store = inject(LogWorkspaceService);
  readonly listId = signal("coast-logs");
  readonly records = this.store.records;
  readonly active = this.store.active;
  readonly limits = { min: 28, max: 60 };
  readonly initial = 36;
  readonly width = signal(this.initial);
  readonly hidden = signal(false);
  private readonly injector = inject(Injector);
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>("item");

  inspect(record: (typeof this.records)[number], heading: HTMLElement) {
    this.active.set(record);
    afterNextRender(() => heading.focus(), { injector: this.injector });
  }

  returnToList() {
    this.hidden.set(false);
    afterNextRender(() => this.items()[this.records.indexOf(this.active())].nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
