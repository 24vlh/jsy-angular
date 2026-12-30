import {
  JsyButton,
  type JsyCommand,
  JsyDialog,
  JsyDialogTitle,
  JsyIcon,
  JsyMenuButton,
} from "@24vlh/jsy-angular";
import { JsyPanelLayout, JsySidePanel, JsySidePanelActions } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { NgTemplateOutlet } from "@angular/common";
import { Component, computed, type ElementRef, inject, signal, viewChild } from "@angular/core";
import { type Folder, FolderCopiesService } from "./folder-copies.service";

@Component({
  selector: "folder-copies",
  imports: [
    JsyButton,
    JsyMenuButton,
    JsyDialog,
    JsyDialogTitle,
    JsyField,
    JsyFieldControl,
    JsyIcon,
    JsyPanelLayout,
    JsySidePanel,
    JsySidePanelActions,
    NgTemplateOutlet,
  ],
  providers: [FolderCopiesService],
  templateUrl: "./folder-copies.component.html",
})
export class FolderCopies {
  readonly icons = core;
  readonly store = inject(FolderCopiesService);
  readonly panel = signal<"details" | "form" | null>(null);
  readonly chosen = signal<string | null>(null);
  readonly removing = signal<Folder | null>(null);
  readonly open = computed(() =>
    this.panel() === "details"
      ? this.store.folders().find((folder) => folder.id === this.chosen())
      : undefined,
  );
  readonly commands: readonly JsyCommand[] = [
    { id: "show", label: "Show details", icon: core.information },
    {
      id: "remove",
      label: "Remove from the list",
      icon: core.delete,
      negative: true,
      startsGroup: true,
    },
  ];
  private readonly details = viewChild.required<JsySidePanel>("details");
  private readonly run = viewChild<ElementRef<HTMLButtonElement>>("run");

  inspect(folder: Folder) {
    // The layout moves to a panel that opens. Go back to one that is open already.
    if (this.open()?.id === folder.id) this.details().focusHeading();
    this.chosen.set(folder.id);
    this.panel.set("details");
  }

  // One command stops a copy. It is in the open panel, otherwise in the row.
  copy(folder: Folder) {
    this.store.toggle(folder);
    if (this.open()?.id === folder.id) this.run()?.nativeElement.focus();
  }

  command(id: string, folder: Folder) {
    if (id === "show") this.inspect(folder);
    else this.removing.set(folder);
  }

  remove(folder: Folder) {
    this.store.remove(folder);
    this.removing.set(null);
    if (this.open()?.id === folder.id || !this.open()) this.chosen.set(null);
  }

  add(event: Event) {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const values = new FormData(form);
    this.store.add(String(values.get("name")).trim(), String(values.get("target")));
    form.reset();
    this.panel.set(null);
  }
}
