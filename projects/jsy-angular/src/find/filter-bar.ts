import { adjustmentsIcon, chevronDownIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  Injector,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { JsyDialog, JsyDialogTitle } from "../dialog";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyFilterLabels } from "../labels";
import { PopoverInForm } from "../popover-in-form";
import {
  type ActiveFilter,
  activeFilters,
  type JsyFilterChoice,
  type JsyFilterGroup,
  type JsyFilters,
  setFilter,
} from "./filter-state";

/** Questions above a list, with what is chosen and how much it leaves. On a phone they move into a drawer. */
@Component({
  selector: "jsy-filter-bar",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyIcon, NgTemplateOutlet],
  template: `
    <form #form class="jsy-filter-bar" [attr.aria-label]="label()" (submit)="$event.preventDefault()">
      <div class="jsy-filter-bar__row">
        @if (!drawer()) { <ng-container [ngTemplateOutlet]="questions"/> }
        <button #opener jsyButton type="button" class="jsy-filter-bar__open" aria-haspopup="dialog" (click)="drawer.set(true)">
          <svg [jsyIcon]="filterIcon"></svg>{{ words().title }}
          @if (active().length) { <span class="jsy-count jsy-count--new">{{ active().length }}</span> }
        </button>
      </div>
      @if (active().length) {
        <fieldset class="jsy-filter-bar__active" [attr.aria-label]="words().active">
          @for (filter of active(); track filter.id + ' ' + filter.value) {
            <button #chip type="button" class="jsy-chip" [attr.aria-label]="words().remove(filter.label)"
              (click)="remove(filter, $index)">{{ filter.label }}</button>
          }
          <button jsyButton type="button" variant="quiet" (click)="clear()">{{ words().clear }}</button>
        </fieldset>
      }
      <div class="jsy-filter-bar__row">
        <p #count class="jsy-filter-bar__count" tabindex="-1">{{ words().results(total()) }}</p>
        <ng-content/>
      </div>
      <output class="jsy-sr-only">{{ spoken() }}</output>
      <dialog jsyDialog closeOutside class="jsy-dialog--drawer jsy-dialog--scroll jsy-filter-bar__drawer"
        [opened]="drawer()" [returnTarget]="count" (openedChange)="drawer.set(false)" (closed)="arrive()">
        <header class="jsy-dialog__header">
          <h2 jsyDialogTitle>{{ words().title }}</h2>
          <button jsyButton type="button" variant="quiet" (click)="drawer.set(false)">{{ words().close }}</button>
        </header>
        <div class="jsy-dialog__body">
          @if (drawer()) { <ng-container [ngTemplateOutlet]="questions"/> }
        </div>
        <footer class="jsy-dialog__footer">
          <button jsyButton type="button" [softDisabled]="!active().length" (click)="clear()">{{ words().clear }}</button>
          <button jsyButton type="button" variant="primary" (click)="show()">{{ words().show(total()) }}</button>
        </footer>
      </dialog>
    </form>
    <ng-template #questions>
      <div class="jsy-filter-bar__groups">
        @for (group of groups(); track group.id) {
          <div class="jsy-filter-bar__group">
            <button jsyButton type="button" [attr.popovertarget]="id + '-' + $index">
              {{ group.label }}
              @if (answers(group); as chosen) {
                @if (group.single) { <span class="jsy-filter-bar__value">{{ chosen[0].label }}</span> }
                @else { <span class="jsy-count jsy-count--new">{{ chosen.length }}</span> }
              }
              <svg size="compact" [jsyIcon]="moreIcon"></svg>
            </button>
            <div class="jsy-popover jsy-filter-bar__choices" popover [id]="id + '-' + $index">
              <fieldset class="jsy-choices"><legend>{{ group.label }}</legend>
                @if (group.single) {
                  <label class="jsy-choice jsy-filter-bar__choice">
                    <input class="jsy-radio" type="radio" value="" [attr.name]="group.id" [checked]="!answers(group)"
                      (change)="choose(group, null, true)">
                    <span>{{ group.any ?? words().any }}</span>
                  </label>
                }
                @for (choice of group.choices; track choice.value) {
                  <label class="jsy-choice jsy-filter-bar__choice">
                    <input #box [class.jsy-radio]="group.single" [class.jsy-checkbox]="!group.single"
                      [attr.type]="group.single ? 'radio' : 'checkbox'" [attr.name]="group.id" [attr.value]="choice.value"
                      [checked]="has(group, choice)" [disabled]="choice.count === 0 && !has(group, choice)"
                      (change)="choose(group, choice, box.checked)">
                    <span>{{ choice.label }}</span>
                    @if (choice.count !== undefined) { <small>{{ choice.count }}</small> }
                  </label>
                }
              </fieldset>
            </div>
          </div>
        }
      </div>
    </ng-template>
  `,
})
export class JsyFilterBar {
  protected readonly filterIcon: JsyIconData = adjustmentsIcon;
  protected readonly moreIcon: JsyIconData = chevronDownIcon;
  /** Names the bar, such as "Filter the library". */
  readonly label = input.required<string>();
  readonly groups = input.required<readonly JsyFilterGroup[]>();
  /** How many results there are with these filters. */
  readonly total = input.required({ transform: numberAttribute });
  readonly value = model<JsyFilters>({});
  readonly labels = input<Partial<JsyFilterLabels>>({});
  /** Clear all was pressed. The value is empty already. */
  readonly cleared = output<void>();

  protected readonly words = injectLabels(
    "filters",
    {
      title: "Filters",
      any: "Any",
      active: "Active filters",
      remove: (choice) => `Remove ${choice}`,
      clear: "Clear all",
      results: (total) => (total === 1 ? "1 result" : `${counted(total)} results`),
      show: (total) => (total === 1 ? "Show 1 result" : `Show ${counted(total)} results`),
      close: "Close",
    },
    this.labels,
  );
  protected readonly id = uniqueId("filter");
  protected readonly drawer = signal(false);
  protected readonly spoken = signal("");
  protected readonly active = computed(() => activeFilters(this.groups(), this.value()));
  private readonly injector = inject(Injector);
  private readonly form = viewChild.required<ElementRef<HTMLElement>>("form");
  private readonly opener = viewChild.required<unknown, ElementRef<HTMLElement>>("opener", {
    read: ElementRef,
  });
  private readonly count = viewChild.required<ElementRef<HTMLElement>>("count");
  private readonly chips = viewChildren<ElementRef<HTMLElement>>("chip");
  private readonly changed = signal(false);
  private showing = false;

  constructor() {
    inject(PopoverInForm);
    // The number may come later than the change, for example from a server.
    effect(() => {
      const text = this.words().results(this.total());
      if (this.changed()) this.spoken.set(text);
    });
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      // A wider window has room for the questions themselves.
      const observer = new ResizeObserver(() => {
        if (this.drawer() && !this.opener().nativeElement.checkVisibility()) this.drawer.set(false);
      });
      observer.observe(this.form().nativeElement);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }

  /** Move to the number of results, for example after a change from outside the bar. */
  focusResults() {
    untracked(() => this.count().nativeElement.focus());
  }

  protected answers(group: JsyFilterGroup) {
    const own = this.active().filter(({ id }) => id === group.id);
    return own.length ? own : null;
  }

  protected has(group: JsyFilterGroup, choice: JsyFilterChoice) {
    return this.active().some(({ id, value }) => id === group.id && value === choice.value);
  }

  private change(value: JsyFilters) {
    this.changed.set(true);
    this.value.set(value);
  }

  protected choose(group: JsyFilterGroup, choice: JsyFilterChoice | null, on: boolean) {
    const old = this.active()
      .filter(({ id, value }) => id === group.id && value !== choice?.value)
      .map(({ value }) => value);
    const added = choice && on ? [choice.value] : [];
    this.change(setFilter(this.value(), group.id, group.single ? added : [...old, ...added]));
  }

  protected remove(filter: ActiveFilter, place: number) {
    const left = this.active()
      .filter(({ id, value }) => id === filter.id && value !== filter.value)
      .map(({ value }) => value);
    this.change(setFilter(this.value(), filter.id, left));
    // The next filter takes the place of the removed one.
    this.after(() => {
      const chips = this.chips();
      (chips[Math.min(place, chips.length - 1)] ?? this.count()).nativeElement.focus();
    });
  }

  protected clear() {
    if (!this.active().length) return;
    // Names that belong to no question here stay as they are.
    this.change(this.groups().reduce((value, { id }) => setFilter(value, id, []), this.value()));
    this.cleared.emit();
    if (!this.drawer()) this.after(() => this.focusResults());
  }

  protected show() {
    this.showing = true;
    this.drawer.set(false);
  }

  protected arrive() {
    if (this.showing) this.focusResults();
    this.showing = false;
  }

  private after(run: () => void) {
    afterNextRender(run, { injector: this.injector });
  }
}
