import {
  DestroyRef,
  Directive,
  ElementRef,
  type EmbeddedViewRef,
  effect,
  inject,
  input,
  output,
  Renderer2,
  signal,
  type TemplateRef,
  untracked,
  ViewContainerRef,
} from "@angular/core";
import { uniqueId } from "./ids";
import { PopoverInForm } from "./popover-in-form";
import { SafariFocus } from "./safari-focus";

/**
 * Opens a small panel with rich content, such as a glossary entry, a source or a person.
 * The content is created on opening and removed on closing.
 */
@Directive({
  selector: "button[jsyPopover]",
  exportAs: "jsyPopover",
  host: {
    type: "button",
    "aria-haspopup": "dialog",
    "[attr.aria-expanded]": "opened()",
    "(click)": "prepare()",
  },
})
export class JsyPopover<Context = unknown> {
  readonly content = input.required<TemplateRef<Context>>({ alias: "jsyPopover" });
  readonly context = input<Context>(undefined as Context, { alias: "jsyPopoverContext" });
  /** Name the panel when it has no heading of its own. */
  readonly label = input<string | null>(null, { alias: "jsyPopoverLabel" });
  readonly openChange = output<boolean>();

  protected readonly opened = signal(false);
  private readonly views = inject(ViewContainerRef);
  private readonly renderer = inject(Renderer2);
  private readonly host = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly id = uniqueId("popover");
  private panel?: HTMLElement;
  private view?: EmbeddedViewRef<Context>;

  constructor() {
    inject(PopoverInForm);
    inject(SafariFocus);
    inject(DestroyRef).onDestroy(() => this.panel?.remove());
    // An open panel shows the record as it is now, not as it was on opening.
    effect(() => {
      const context = this.context();
      if (!this.view || !context) return;
      Object.assign(this.view.context as object, context);
      this.view.markForCheck();
    });
  }

  close() {
    untracked(() => {
      if (this.panel?.matches(":popover-open")) this.panel.hidePopover();
    });
  }

  // The panel exists before the browser handles the same click and opens it.
  protected prepare() {
    if (this.panel) return;
    const panel: HTMLElement = this.renderer.createElement("div");
    panel.id = this.id;
    panel.popover = "auto";
    this.renderer.addClass(panel, "jsy-popover");
    this.renderer.setAttribute(panel, "role", "dialog");
    panel.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") this.fill(panel);
    });
    panel.addEventListener("toggle", (event) => {
      const open = event.newState === "open";
      if (!open) this.empty();
      this.opened.set(open);
      this.openChange.emit(open);
    });
    this.host.after(panel);
    this.host.popoverTargetElement = panel;
    this.panel = panel;
  }

  private fill(panel: HTMLElement) {
    this.empty();
    this.view = this.views.createEmbeddedView(this.content(), { ...this.context() });
    this.view.detectChanges();
    for (const node of this.view.rootNodes) panel.append(node);
    const heading = panel.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6");
    const label = this.label();
    if (label) panel.setAttribute("aria-label", label);
    else if (heading) {
      heading.id ||= `${this.id}-title`;
      panel.setAttribute("aria-labelledby", heading.id);
    }
  }

  private empty() {
    this.view?.destroy();
    this.view = undefined;
    this.panel?.replaceChildren();
  }
}
