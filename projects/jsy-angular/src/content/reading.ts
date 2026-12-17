import { Location, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  contentChildren,
  Directive,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  TemplateRef,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { readingIndex, readSections, sectionAt } from "./position";

export interface JsyReadingLabels {
  readonly contents: string;
  readonly back: string;
  readonly position: (position: number, total: number) => string;
  readonly read: string;
  readonly progress: (count: number, total: number) => string;
  readonly save: string;
  readonly resume: string;
}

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
    <ng-content select="[jsyReadingHeader]"/>
    @if (sections().length) {
      <div class="jsy-document__layout">
        <div class="jsy-document__index">
          <nav class="jsy-contents" [attr.aria-label]="labels().contents">
            <strong [id]="contentsId()" tabindex="-1">{{labels().contents}}</strong>
            <ul>
              @for (part of sections(); track part.id()) {
                <li>
                  <a [href]="href(part.id())" [attr.aria-current]="current() === part.id() ? 'location' : null">
                    {{part.heading()}}
                    @if (read().has(part.id())) { <span class="jsy-document__read">{{labels().read}}</span> }
                  </a>
                </li>
              }
            </ul>
          </nav>
          <div class="jsy-document__tools">
            <div class="jsy-cluster">
              <span>{{labels().position((index().get(current()) ?? 0) + 1, sections().length)}}</span>
              @if (readIds() !== undefined) {
                <span>{{labels().progress(read().size, sections().length)}}</span>
              }
            </div>
            @if (readIds() !== undefined) {
              <progress class="jsy-progress" [value]="read().size" [max]="sections().length"
                [attr.aria-label]="labels().progress(read().size, sections().length)"></progress>
            }
            @if (saved(); as part) {
              <a class="jsy-link" [href]="href(part.id())">{{labels().resume}} · {{part.heading()}}</a>
            }
            <ng-content select="[jsyReadingTools]"/>
          </div>
        </div>
        <div class="jsy-document__body jsy-reading">
          @for (part of sections(); track part.id()) {
            <section class="jsy-prose" #section [attr.aria-labelledby]="part.id()">
              <h3 [id]="part.id()" tabindex="-1">{{part.heading()}}</h3>
              <ng-container [ngTemplateOutlet]="part.template"/>
              <div class="jsy-cluster jsy-document__markers">
                @if (readIds() !== undefined) {
                  <label class="jsy-choice">
                    <input type="checkbox" class="jsy-checkbox" [checked]="read().has(part.id())"
                      (change)="mark($event, part.id())"/>
                    {{labels().read}}<span class="jsy-sr-only"> · {{part.heading()}}</span>
                  </label>
                }
                @if (savedId() !== undefined) {
                  <button type="button" jsyButton variant="quiet" [attr.aria-pressed]="savedId() === part.id()"
                    (click)="save(part.id())">
                    {{labels().save}}<span class="jsy-sr-only"> · {{part.heading()}}</span>
                  </button>
                }
                <a class="jsy-link" [href]="href(contentsId())">{{labels().back}}</a>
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
  readonly documentId = input.required<string>({ alias: "jsyReading" });
  readonly labels = input.required<JsyReadingLabels>();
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
  protected readonly sections = contentChildren(JsyReadingSection);
  protected readonly index = computed(() => readingIndex(this.sections().map((part) => part.id())));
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
    if (
      event.defaultPrevented ||
      event.button ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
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
        const root = doc.documentElement;
        const inset = Number.parseFloat(win.getComputedStyle(root).scrollPaddingTop) || 0;
        const bounds = this.host.getBoundingClientRect();
        if (bounds.bottom <= inset || bounds.top >= win.innerHeight) return;
        const atEnd = win.scrollY + win.innerHeight >= root.scrollHeight - 1;
        const tops = elements.map((element) => element.getBoundingClientRect().top);
        const target = atEnd
          ? ids.findIndex((id) => win.location.hash === `#${encodeURIComponent(id)}`)
          : -1;
        const sectionId =
          ids[
            sectionAt(
              tops,
              inset,
              win.innerHeight,
              atEnd && (win.scrollY > 0 || target >= 0),
              target,
            )
          ];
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
      win.addEventListener("scroll", schedule, { passive: true });
      win.addEventListener("resize", schedule);
      win.addEventListener("hashchange", schedule);
      schedule();
      onCleanup(() => {
        observer.disconnect();
        win.removeEventListener("scroll", schedule);
        win.removeEventListener("resize", schedule);
        win.removeEventListener("hashchange", schedule);
        win.cancelAnimationFrame(frame);
      });
    });
  }
}
