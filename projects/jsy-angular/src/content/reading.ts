import { Location, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  Directive,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  signal,
  TemplateRef,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyReadingLabels } from "../labels";
import { plainPress } from "../links";
import { readingIndex, readSections, sectionAt } from "./position";

export interface JsyReadingPosition {
  readonly documentId: string;
  readonly sectionId: string;
}

export interface JsyReadRequest extends JsyReadingPosition {
  readonly read: boolean;
}

export interface JsyPlaceRequest {
  readonly documentId: string;
  readonly sectionId: string | null;
}

/** The nearest ancestor that scrolls. Without one the page scrolls. */
function scrollPane(element: HTMLElement, win: Window) {
  const { body, documentElement } = element.ownerDocument;
  for (let node = element.parentElement; node && node !== body; node = node.parentElement) {
    if (
      node.scrollHeight > node.clientHeight &&
      /auto|scroll/.test(win.getComputedStyle(node).overflowY)
    )
      return node;
  }
  return documentElement;
}

@Directive({ selector: "ng-template[jsyReadingSection]" })
export class JsyReadingSection {
  readonly id = input.required<string>({ alias: "jsyReadingSection" });
  readonly heading = input.required<string>();
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Only an explicit reader action proposes a change to the host's records. */
@Component({
  selector: "article[jsyReading]",
  exportAs: "jsyReading",
  imports: [JsyButton, NgTemplateOutlet],
  host: { class: "jsy-document" },
  template: `
    @if (progressLine()) { <div class="jsy-document__progress" aria-hidden="true"></div> }
    <ng-content select="[jsyReadingHeader]"/>
    @if (sections().length) {
      <div class="jsy-document__layout">
        <div class="jsy-document__index">
          <nav class="jsy-contents" [attr.aria-label]="words().contents">
            <strong [id]="contentsId()" tabindex="-1">{{words().contents}}</strong>
            <ul>
              @for (part of sections(); track part.id()) {
                <li>
                  <a [href]="href(part.id())" [attr.aria-current]="current() === part.id() ? 'location' : null">
                    {{part.heading()}}
                    @if (read().has(part.id())) { <span class="jsy-document__read">{{words().read}}</span> }
                  </a>
                </li>
              }
            </ul>
          </nav>
          <div class="jsy-document__tools">
            <div class="jsy-cluster">
              <span>{{words().position((index().get(current()) ?? 0) + 1, sections().length)}}</span>
              @if (readIds() !== undefined) {
                <span>{{words().progress(read().size, sections().length)}}</span>
              }
            </div>
            @if (readIds() !== undefined) {
              <progress class="jsy-progress" [value]="read().size" [max]="sections().length"
                [attr.aria-label]="words().progress(read().size, sections().length)"></progress>
            }
            @if (saved(); as part) {
              <a class="jsy-link" [href]="href(part.id())">{{words().resume}} · {{part.heading()}}</a>
            }
            <ng-content select="[jsyReadingTools]"/>
          </div>
        </div>
        <div class="jsy-document__body jsy-reading">
          @for (part of sections(); track part.id()) {
            <section class="jsy-prose" #section [attr.aria-labelledby]="part.id()">
              @switch (headingLevel()) {
                @case (3) { <h3 [id]="part.id()" tabindex="-1">{{part.heading()}}</h3> }
                @case (4) { <h4 [id]="part.id()" tabindex="-1">{{part.heading()}}</h4> }
                @default { <h2 [id]="part.id()" tabindex="-1">{{part.heading()}}</h2> }
              }
              <ng-container [ngTemplateOutlet]="part.template"/>
              <div class="jsy-cluster jsy-document__markers">
                @if (readIds() !== undefined) {
                  <label class="jsy-choice">
                    <input type="checkbox" class="jsy-checkbox" [checked]="read().has(part.id())"
                      (change)="mark($event, part.id())"/>
                    {{words().read}}<span class="jsy-sr-only"> · {{part.heading()}}</span>
                  </label>
                }
                @if (savedId() !== undefined) {
                  <button type="button" jsyButton variant="quiet" [attr.aria-pressed]="savedId() === part.id()"
                    (click)="save(part.id())">
                    {{words().save}}<span class="jsy-sr-only"> · {{part.heading()}}</span>
                  </button>
                }
                <a class="jsy-link" [href]="href(contentsId())">{{words().back}}</a>
              </div>
            </section>
          }
          <ng-content select="[jsyReadingEnd]"/>
        </div>
      </div>
    }
  `,
})
export class JsyReading {
  /** Names the text in every request. It also makes the ID of the contents. */
  readonly documentId = input.required<string>({ alias: "jsyReading" });
  /** The level of the section headings, from 2 to 4. The title of the page is level 1. */
  readonly headingLevel = input(2, { transform: numberAttribute });
  /** The thin line that grows while the text passes. */
  readonly progressLine = input(true, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyReadingLabels>>({});
  protected readonly words = injectLabels(
    "reading",
    {
      contents: "Contents",
      back: "Back to the contents",
      position: (position, total) => `Section ${position} of ${total}`,
      read: "Read",
      progress: (count, total) => `${count} of ${total} read`,
      save: "Remember this place",
      resume: "Continue reading",
    },
    this.labels,
  );
  readonly readIds = input<readonly string[]>();
  readonly savedId = input<string | null>();
  readonly pageUrl = input<string>();
  readonly activeChanged = output<JsyReadingPosition>();
  readonly readRequested = output<JsyReadRequest>();
  readonly placeRequested = output<JsyPlaceRequest>();

  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly elements = viewChildren<ElementRef<HTMLElement>>("section");
  private readonly parts = contentChildren(JsyReadingSection);
  protected readonly index = computed(() => readingIndex(this.parts().map((part) => part.id())));
  protected readonly sections = computed(() => {
    const parts = this.parts();
    return Array.from(this.index().keys(), (id) => parts.find((part) => part.id() === id)).filter(
      (part) => !!part,
    );
  });
  protected readonly contentsId = computed(() => `${this.documentId()}-contents`);
  protected readonly read = computed(() => readSections(this.index(), this.readIds() ?? []));
  protected readonly saved = computed(() =>
    this.sections().find((part) => part.id() === this.savedId()),
  );
  private readonly active = signal<JsyReadingPosition | null>(null);
  readonly current = computed(() => {
    const position = this.active();
    return position?.documentId === this.documentId() && this.index().has(position.sectionId)
      ? position.sectionId
      : (this.sections()[0]?.id() ?? "");
  });

  private readonly citations = linkedSignal({
    source: this.documentId,
    computation: () => new Map<string, string>(),
  });

  href(id: string) {
    const url = this.pageUrl() ?? this.location.prepareExternalUrl(this.location.path() || "/");
    return `${url}#${encodeURIComponent(id)}`;
  }

  /** Remember a local citation without intercepting link navigation or modified clicks. */
  remember(event: MouseEvent) {
    if (!plainPress(event)) return;
    const link = event.currentTarget as HTMLAnchorElement;
    if (!link.id || !link.hash || link.target || !this.host.contains(link)) return;
    this.citations.update((links) => new Map(links).set(link.hash.slice(1), link.id));
  }

  returnHref(source: string, fallback: string) {
    const id = this.citations().get(encodeURIComponent(source));
    const link = id ? this.host.ownerDocument.getElementById(id) : null;
    return this.href(link && this.host.contains(link) ? link.id : fallback);
  }

  protected mark(event: Event, sectionId: string) {
    const control = event.target as HTMLInputElement;
    // Let a second native click invert the first, even within one render.
    // Reconcile a refusal too. Angular can skip an unchanged [checked] binding.
    afterNextRender(
      {
        write: () => {
          if (this.host.contains(control)) control.checked = this.read().has(sectionId);
        },
      },
      { injector: this.injector },
    );
    this.readRequested.emit({ documentId: this.documentId(), sectionId, read: control.checked });
  }

  protected save(id: string) {
    this.placeRequested.emit({
      documentId: this.documentId(),
      sectionId: this.savedId() === id ? null : id,
    });
  }

  constructor() {
    afterRenderEffect((onCleanup) => {
      const documentId = this.documentId();
      const ids = [...this.index().keys()];
      const elements = this.elements().map((ref) => ref.nativeElement);
      const doc = this.host.ownerDocument;
      const win = doc.defaultView;
      if (!win || !ids.length || ids.length !== elements.length) return;

      let frame = 0;
      const measure = () => {
        frame = 0;
        const pane = scrollPane(this.host, win);
        const page = pane === doc.documentElement;
        const bounds = pane.getBoundingClientRect();
        const bottom = page ? win.innerHeight : Math.min(bounds.bottom, win.innerHeight);
        const inset =
          (page ? 0 : Math.max(0, bounds.top)) +
          (Number.parseFloat(win.getComputedStyle(pane).scrollPaddingTop) || 0);
        const text = this.host.getBoundingClientRect();
        if (text.bottom <= inset || text.top >= bottom) return;
        const atEnd = pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1;
        const tops = elements.map((element) => element.getBoundingClientRect().top);
        const target = atEnd
          ? ids.findIndex((id) => win.location.hash === `#${encodeURIComponent(id)}`)
          : -1;
        const sectionId =
          ids[sectionAt(tops, inset, bottom, atEnd && (pane.scrollTop > 0 || target >= 0), target)];
        const previous = this.active();
        if (previous?.documentId === documentId && previous.sectionId === sectionId) return;
        const next = { documentId, sectionId };
        this.active.set(next);
        this.activeChanged.emit(next);
      };
      const schedule = () => {
        if (!frame) frame = win.requestAnimationFrame(measure);
      };
      const observer = new ResizeObserver(schedule);
      observer.observe(this.host);
      for (const element of elements) observer.observe(element);
      // The scroll event of a pane does not bubble.
      win.addEventListener("scroll", schedule, { passive: true, capture: true });
      win.addEventListener("resize", schedule);
      win.addEventListener("hashchange", schedule);
      schedule();
      onCleanup(() => {
        observer.disconnect();
        win.removeEventListener("scroll", schedule, { capture: true });
        win.removeEventListener("resize", schedule);
        win.removeEventListener("hashchange", schedule);
        win.cancelAnimationFrame(frame);
      });
    });
  }
}
