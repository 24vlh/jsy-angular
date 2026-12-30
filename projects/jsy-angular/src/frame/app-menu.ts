import { moreIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import { Component, computed, type ElementRef, inject, input, viewChild } from "@angular/core";
import { currentAmong, currentMark } from "../current-page";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsyAppMenuLabels } from "../labels";
import { injectLinkFollower } from "../links";
import { statusClass } from "../operations/status";
import { PageAddress } from "../page-address";
import { barOf, type JsyAppEntry } from "./app-menu-state";
import { BESIDE, injectRoom } from "./room";

/**
 * The pages of an application, beside the page or below it. Put it before the page into
 * `jsy-shell__body`. With less room up to five entries stand in the bar. Of more, three stay and the
 * others are behind one button.
 */
@Component({
  selector: "jsy-app-menu",
  imports: [JsyIcon, NgTemplateOutlet],
  host: { class: "jsy-shell__sidebar" },
  template: `
    <nav class="jsy-navigation" [attr.aria-label]="words().name">
      @for (entry of parts().bar; track entry.href) {
        @if (entry.startsGroup && beside() && !$first) { <hr class="jsy-separator"> }
        <a class="jsy-navigation__item" [href]="entry.href" [attr.aria-current]="mark(entry)" (click)="follow($event)">
          <ng-container [ngTemplateOutlet]="sign" [ngTemplateOutletContext]="{ $implicit: entry }"/>
          <span>{{ beside() ? entry.label : (entry.short ?? entry.label) }}</span>
          <ng-container [ngTemplateOutlet]="count" [ngTemplateOutletContext]="{ $implicit: entry }"/>
        </a>
      }
      @if (parts().rest.length) {
        <button type="button" class="jsy-navigation__item" [attr.popovertarget]="id" [attr.aria-current]="elsewhere()">
          <svg [jsyIcon]="moreIcon"></svg><span>{{ words().more }}</span>
        </button>
        <div #others class="jsy-popover jsy-menu" popover [id]="id">
          @for (entry of parts().rest; track entry.href) {
            <a class="jsy-menu__item" [href]="entry.href" [attr.aria-current]="mark(entry)" (click)="visit($event)">
              <ng-container [ngTemplateOutlet]="sign" [ngTemplateOutletContext]="{ $implicit: entry }"/>
              <span>{{ entry.label }}</span>
              <ng-container [ngTemplateOutlet]="count" [ngTemplateOutletContext]="{ $implicit: entry }"/>
            </a>
          }
        </div>
      }
    </nav>
    <ng-template #sign let-entry>
      @if (entry.state; as state) {
        <span [class]="statusClass(state.tone)"><span class="jsy-sr-only">{{ state.words }}</span></span>
      } @else if (entry.icon; as icon) { <svg [jsyIcon]="icon"></svg> }
    </ng-template>
    <ng-template #count let-entry>
      @if (entry.count; as count) {
        <span class="jsy-count"><span aria-hidden="true">{{ count.number }}</span><span class="jsy-sr-only">{{ count.words }}</span></span>
      }
    </ng-template>
  `,
})
export class JsyAppMenu {
  readonly entries = input.required<readonly JsyAppEntry[]>();
  /** The address of the page, where the application writes it without Angular. */
  readonly address = input<string | null>(null);
  readonly labels = input<Partial<JsyAppMenuLabels>>({});

  protected readonly words = injectLabels("appMenu", { name: "Pages", more: "More" }, this.labels);
  protected readonly id = uniqueId("app-menu");
  protected readonly moreIcon: JsyIconData = moreIcon;
  protected readonly statusClass = statusClass;
  protected readonly follow = injectLinkFollower();
  protected readonly beside = injectRoom(() => ".jsy-shell").atLeast(BESIDE);
  protected readonly parts = computed(() =>
    this.beside() ? { bar: this.entries(), rest: [] } : barOf(this.entries()),
  );
  private readonly page = inject(PageAddress);
  private readonly current = computed(() =>
    currentAmong(
      this.entries().map(({ href }) => href),
      this.address() ?? this.page.address(),
    ),
  );
  /** The page stands behind the button. */
  protected readonly elsewhere = computed(() =>
    this.parts().rest.some((entry) => this.mark(entry)) ? "true" : null,
  );
  private readonly others = viewChild<ElementRef<HTMLElement>>("others");

  constructor() {
    keepFocus(this.beside, (host, href) => {
      const links = [...host.querySelectorAll<HTMLElement>("nav > a")];
      const same = links.find((link) => href !== null && link.getAttribute("href") === href);
      return same ?? host.querySelector<HTMLElement>("nav > button") ?? links[0];
    });
  }

  protected mark(entry: JsyAppEntry) {
    return currentMark(this.current(), entry.href);
  }

  /** The page changes without a new document, so what lies above it goes. */
  protected visit(event: MouseEvent) {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)
      this.others()?.nativeElement.hidePopover();
    this.follow(event);
  }
}
