import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { developerIndex, type JsyDeveloperView } from "./developer-navigation";

export interface JsyDeveloperLabels {
  readonly views: string;
  readonly navigation: string;
  readonly browse: string;
}

/** The host supplies the accepted page and owns URLs, history and article content. */
@Component({
  selector: "jsy-developer",
  imports: [JsyIcon, JsyButton],
  template: `
    <div class="jsy-project jsy-developer" [class.jsy-developer--page]="fullPage()">
      <ng-content select="[jsyDeveloperHeader]"/>
      <nav class="jsy-project__tabs" [attr.aria-label]="labels().views">
        @for (view of views(); track view.id) {
          <a [href]="view.href" [attr.aria-current]="view.id === selected()?.id ? 'page' : null"
            (click)="navigate($event, view.id)">
            @if (view.icon) {
              <svg [jsyIcon]="view.icon" context="workstation"></svg>
            }
            {{ view.label }}
            @if (view.badge) { <span class="jsy-badge jsy-badge--subtle">{{ view.badge }}</span> }
          </a>
        }
      </nav>
      <div [class.jsy-project__layout]="hasRail()">
        @if (hasRail()) {
          <div class="jsy-project__rail jsy-stack">
            <button type="button" #toggle jsyButton class="jsy-project__toggle"
              [attr.aria-expanded]="expanded()" [attr.aria-controls]="navigationId()"
              (click)="toggleRail()">
              <svg [jsyIcon]="sidebarIcon" context="workstation"></svg>
              {{ labels().browse }}
            </button>
            <div class="jsy-stack" #rail [id]="navigationId()" (keydown.escape)="closeRail($event)"
              (focusout)="leaveRail($event)">
              <ng-content select="[jsyDeveloperTools]"/>
              <nav class="jsy-project__tree" [attr.aria-label]="labels().navigation">
                @for (group of selected()?.groups; track group.id) {
                  <details open>
                    <summary>{{ group.label }}</summary>
                    <div>
                      @for (link of group.links; track link.id) {
                        <a [href]="link.href" [attr.aria-current]="link.id === activeId() ? group.current ?? 'page' : null"
                          (click)="navigate($event, link.id)">
                          @if (link.icon) {
                            <svg [jsyIcon]="link.icon" context="workstation"></svg>
                          }
                          {{ link.label }}
                        </a>
                      }
                    </div>
                  </details>
                }
              </nav>
            </div>
          </div>
        }
        <div class="jsy-stack" #article tabindex="-1" [class.jsy-developer__panel]="!hasRail()">
          <ng-content/>
        </div>
      </div>
    </div>
  `,
})
export class JsyDeveloper<Id extends string = string> {
  protected readonly sidebarIcon: JsyIconData = core.sidebar;
  readonly views = input.required<readonly JsyDeveloperView<Id>[]>();
  readonly activeId = input.required<Id>();
  readonly navigationId = input.required<string>();
  readonly labels = input.required<JsyDeveloperLabels>();
  readonly fullPage = input(false);
  readonly navigationRequested = output<Id>();

  private readonly index = computed(() => developerIndex(this.views()));
  protected readonly selected = computed(() => this.index().get(this.activeId()));
  protected readonly hasRail = computed(() => !!this.selected()?.groups?.length);
  protected readonly expanded = linkedSignal({ source: this.activeId, computation: () => false });
  private readonly article = viewChild.required<ElementRef<HTMLElement>>("article");
  private readonly rail = viewChild<ElementRef<HTMLElement>>("rail");
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>("toggle");
  private request?: { id: Id; link: HTMLAnchorElement };

  constructor() {
    let previous: Id | undefined;
    afterRenderEffect(() => {
      const current = this.activeId();
      const panel = this.rail()?.nativeElement;
      const view = this.selected();
      if (view && panel) {
        const group = panel.querySelector(".jsy-project__tree [aria-current]")?.closest("details");
        if (group) group.open = true;
      }
      if (previous === current) return;
      previous = current;
      const request = this.request;
      this.request = undefined;
      // Do not steal focus if a delayed decision arrives after the reader left.
      if (request?.id !== current || !view) return;
      const doc = request.link.ownerDocument;
      if (doc.activeElement === request.link || doc.activeElement === doc.body) {
        untracked(() => this.article().nativeElement.focus({ preventScroll: true }));
      }
    });
  }

  protected navigate(event: MouseEvent, id: Id) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    // Following the current chapter still dismisses the narrow index.
    if (id === this.activeId()) {
      this.request = undefined;
      if (this.expanded() && this.toggle()?.nativeElement.getClientRects().length) {
        this.expanded.set(false);
        this.article().nativeElement.focus();
      }
    } else {
      this.request = { id, link: event.currentTarget as HTMLAnchorElement };
    }
    this.navigationRequested.emit(id);
  }

  protected toggleRail() {
    this.expanded.update((open) => !open);
  }

  protected closeRail(event: Event) {
    const button = this.toggle()?.nativeElement;
    if (event.defaultPrevented || !button?.getClientRects().length) return;
    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === "search" &&
      event.target.value
    )
      return;
    event.preventDefault();
    this.expanded.set(false);
    button.focus();
  }

  protected leaveRail(event: FocusEvent) {
    const panel = this.rail()?.nativeElement;
    const button = this.toggle()?.nativeElement;
    if (
      !event.relatedTarget &&
      panel &&
      !panel.getClientRects().length &&
      button?.getClientRects().length
    ) {
      button.focus();
    }
  }
}
