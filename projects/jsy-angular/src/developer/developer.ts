import { sidebarIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  input,
  isDevMode,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyDeveloperLabels } from "../labels";
import { plainActivation } from "../links";
import { developerIndex, developerProblem, type JsyDeveloperView } from "./developer-navigation";

/** The frame of a handbook: views, a tree of pages and the open page. The host owns the URLs. */
@Component({
  selector: "jsy-developer",
  imports: [JsyIcon, JsyButton],
  template: `
    <div class="jsy-project jsy-developer" [class.jsy-developer--page]="fullPage()">
      <ng-content select="[jsyDeveloperHeader]"/>
      <nav class="jsy-project__tabs" [attr.aria-label]="words().views">
        @for (view of views(); track view.id) {
          <a [href]="view.href" [attr.aria-current]="view.id === selected()?.id ? 'page' : null"
            (click)="navigate($event, view.id)">
            @if (view.icon) {
              <svg [jsyIcon]="view.icon"></svg>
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
              [attr.aria-expanded]="expanded()" [attr.aria-controls]="navigationId"
              (click)="toggleRail()">
              <svg [jsyIcon]="sidebarIcon"></svg>
              {{ words().browse }}
            </button>
            <div class="jsy-stack" #rail [id]="navigationId" (keydown.escape)="closeRail($event)"
              (focusout)="leaveRail($event)">
              <ng-content select="[jsyDeveloperTools]"/>
              <nav class="jsy-project__tree" [attr.aria-label]="words().navigation">
                @for (group of selected()?.groups; track group.id) {
                  <details open>
                    <summary>{{ group.label }}</summary>
                    <div>
                      @for (link of group.links; track link.id) {
                        <a [href]="link.href" [attr.aria-current]="link.id === activeId() ? group.current ?? 'page' : null"
                          (click)="navigate($event, link.id)">
                          @if (link.icon) {
                            <svg [jsyIcon]="link.icon"></svg>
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
  protected readonly sidebarIcon: JsyIconData = sidebarIcon;
  readonly views = input.required<readonly JsyDeveloperView<Id>[]>();
  readonly activeId = input.required<Id>();
  readonly labels = input<Partial<JsyDeveloperLabels>>({});
  protected readonly words = injectLabels(
    "developer",
    {
      views: "Views",
      navigation: "Topics",
      browse: "Browse topics",
    },
    this.labels,
  );
  /** Fills the window, for a handbook that is the whole page. */
  readonly fullPage = input(false, { transform: booleanAttribute });
  /** Someone chose a page. Use [(activeId)] when every page may open. */
  readonly activeIdChange = output<Id>();

  protected readonly navigationId = uniqueId("developer");
  private readonly index = computed(() => {
    const problem = isDevMode() ? developerProblem(this.views()) : null;
    if (problem) throw new Error(problem);
    return developerIndex(this.views());
  });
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
    const link = event.currentTarget as HTMLAnchorElement;
    if (!plainActivation(event, link)) return;
    event.preventDefault();
    // Following the current chapter still dismisses the narrow index.
    if (id === this.activeId()) {
      this.request = undefined;
      if (this.expanded() && this.toggle()?.nativeElement.getClientRects().length) {
        this.expanded.set(false);
        this.article().nativeElement.focus();
      }
    } else {
      this.request = { id, link };
    }
    this.activeIdChange.emit(id);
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
