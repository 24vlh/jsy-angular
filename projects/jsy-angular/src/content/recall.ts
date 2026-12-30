import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  type InputSignal,
  input,
  linkedSignal,
  output,
  viewChild,
} from "@angular/core";
import { injectLabels, type JsyRecallLabels } from "../labels";

export interface JsyRecallCard {
  readonly id: string;
  readonly prompt: string;
  readonly answer: string;
  readonly explanation?: string;
}

type RecallMode = "flip" | "disclosure" | "compact";

@Component({
  selector: "jsy-recall",
  host: { class: "jsy-stack" },
  template: `
    @if (mode() === "flip") {
      <button type="button" class="jsy-answer-card jsy-answer-card--recall"
        [attr.aria-expanded]="open()" (click)="show(!open())">
        @let item = card();
        <span #turn class="jsy-answer-card__turn">
          <span class="jsy-answer-card__front" [attr.aria-hidden]="open()">
            @if (words().caption) { <span class="jsy-answer-card__caption">{{ words().caption }}</span> }
            <strong>{{ item.prompt }}</strong>
            <small>{{ words().reveal }} <span aria-hidden="true">↻</span></small>
          </span>
          <span class="jsy-answer-card__back" [attr.aria-hidden]="!open()">
            <strong>{{ item.answer }}</strong>
            @if (item.explanation) { <span>{{ item.explanation }}</span> }
            <small>{{ words().hide }} <span aria-hidden="true">↶</span></small>
          </span>
        </span>
      </button>
      <span class="jsy-sr-only" role="status">@if (open()) { {{ card().answer }} {{ card().explanation }} }</span>
    } @else {
      <details #panel class="jsy-answer-card" [class.jsy-answer-card--compact]="mode() === 'compact'"
        [open]="open()" (toggle)="show(panel.open)">
        <summary>
          <span class="jsy-answer-card__prompt">{{ card().prompt }}</span>
          <span class="jsy-answer-card__stub">
            <span class="jsy-answer-card__reveal">{{ words().reveal }}</span>
            <span class="jsy-answer-card__hide">{{ words().hide }}</span>
            <span class="jsy-answer-card__mark" aria-hidden="true">+</span>
          </span>
        </summary>
        <div class="jsy-answer-card__body">
          <p>{{ card().answer }}</p>
          @if (card().explanation) { <p>{{ card().explanation }}</p> }
        </div>
      </details>
    }
  `,
})
export class JsyRecall {
  readonly card = input.required<JsyRecallCard>();
  readonly labels = input<Partial<JsyRecallLabels>>({});
  protected readonly words = injectLabels(
    "recall",
    {
      reveal: "Show the answer",
      hide: "Hide the answer",
      caption: "",
    },
    this.labels,
  );
  readonly mode: InputSignal<RecallMode> = input<RecallMode>("flip");
  readonly revealRequested = output<string>();
  readonly resetRequested = output<string>();
  private readonly key = computed(() => `${this.mode()} ${this.card().id}`);
  // The same card from a second request stays open.
  protected readonly open = linkedSignal(() => {
    this.key();
    return false;
  });

  private readonly turn = viewChild<ElementRef<HTMLElement>>("turn");

  constructor() {
    // Replacing an open card must never turn through the next card’s answer.
    afterRenderEffect(() => {
      this.key();
      for (const effect of this.turn()?.nativeElement.getAnimations?.() ?? []) {
        if ("transitionProperty" in effect && effect.transitionProperty === "transform")
          effect.cancel();
      }
    });
  }

  protected show(open: boolean) {
    if (this.open() === open) return;
    this.open.set(open);
    (open ? this.revealRequested : this.resetRequested).emit(this.card().id);
  }
}
