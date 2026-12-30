import { imageIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyIcon, type JsyIconData } from "../icon";

export interface JsyPictureSource {
  readonly srcset: string;
  /** Such as "(width < 40rem)". */
  readonly media?: string;
  /** Such as "image/avif". */
  readonly type?: string;
  readonly sizes?: string;
  readonly width?: number;
  readonly height?: number;
}

/**
 * A picture that keeps its place while it loads and says what it shows when it fails.
 * Without a script it is a plain picture. Give the first picture of a page "priority".
 * What stands inside the element lies over the picture.
 */
@Component({
  selector: "jsy-picture",
  imports: [JsyIcon],
  host: {
    class: "jsy-media",
    "[class.jsy-media--crop]": "crop()",
    "[attr.data-jsy-state]": "state()",
    "[style.--jsy-media-ratio]": "ratio()",
    "[style.--jsy-media-position]": "position()",
    "[style.--jsy-media-preview]": "preview()",
  },
  template: `
    <picture>
      @for (source of address() === src() ? sources() : []; track $index) {
        <source [attr.media]="source.media" [attr.type]="source.type" [attr.sizes]="source.sizes ?? sizes()"
          [attr.width]="source.width" [attr.height]="source.height" [attr.srcset]="source.srcset">
      }
      <img #image [attr.loading]="priority() ? 'eager' : 'lazy'" [attr.fetchpriority]="priority() ? 'high' : null"
        [attr.decoding]="priority() ? null : 'async'" [alt]="alt()" [attr.width]="width()" [attr.height]="height()"
        [attr.sizes]="address() === src() ? sizes() : null" [attr.srcset]="address() === src() ? srcset() : null"
        [attr.src]="address()" (load)="load()" (error)="fail()">
    </picture>
    @if (state() === "failed") {
      <p class="jsy-media__fallback"><svg [jsyIcon]="sign"></svg><span>{{ alt() }}</span></p>
    }
    <ng-content/>
  `,
})
export class JsyPicture {
  protected readonly sign: JsyIconData = imageIcon;
  readonly src = input.required<string>();
  /** What the picture shows. Empty when it only decorates. */
  readonly alt = input.required<string>();
  readonly width = input<number>();
  readonly height = input<number>();
  readonly srcset = input<string | null>(null);
  /** How wide the picture appears, such as "(width < 40rem) 100vw, 33vw". */
  readonly sizes = input<string | null>(null);
  readonly sources = input<readonly JsyPictureSource[]>([]);
  /** Other addresses to try when the first one fails. */
  readonly others = input<readonly string[]>([]);
  readonly priority = input(false, { transform: booleanAttribute });
  readonly crop = input(false, { transform: booleanAttribute });
  /** Such as "4/3". By default the shape of the file. */
  readonly ratio = input<string | null>(null);
  /** The point that a crop keeps, such as "18% center". */
  readonly position = input<string | null>(null);
  /** A colour or gradient that stands in while the picture loads. */
  readonly preview = input<string | null>(null);
  readonly loaded = output<void>();
  readonly failed = output<void>();

  private readonly attempt = linkedSignal({ source: this.src, computation: () => 0 });
  protected readonly address = computed(() => {
    const attempt = this.attempt();
    return attempt ? this.others()[attempt - 1] : this.src();
  });
  /** Null on the server and without a script. */
  protected readonly state = linkedSignal<string, "loading" | "ready" | "failed" | null>({
    source: this.src,
    computation: () => null,
  });
  private readonly image = viewChild.required<ElementRef<HTMLImageElement>>("image");

  constructor() {
    afterRenderEffect(() => {
      this.address();
      const image = this.image().nativeElement;
      // It may have arrived or failed before the application started. Then nobody heard the event.
      untracked(() => {
        if (!image.complete) this.state.set("loading");
        else if (image.naturalWidth) this.load();
        else if (image.currentSrc) this.fail();
      });
    });
  }

  protected load() {
    if (this.state() === "ready") return;
    this.state.set("ready");
    this.loaded.emit();
  }

  protected fail() {
    if (this.attempt() < this.others().length) {
      this.attempt.update((attempt) => attempt + 1);
      return;
    }
    if (this.state() === "failed") return;
    this.state.set("failed");
    this.failed.emit();
  }
}
