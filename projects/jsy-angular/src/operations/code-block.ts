import { Component, input, output, signal } from "@angular/core";
import { JsyButton } from "../button";

export interface JsyCodeLabels {
  readonly wrap: string;
  readonly copy: string;
}

/** Render text literally. The host chooses how to handle a copy request. */
@Component({
  selector: "jsy-code-block",
  imports: [JsyButton],
  template: `
    <figure class="jsy-code">
      <figcaption class="jsy-code__header">
        <strong>{{ caption() }}</strong>
        <div class="jsy-code__tools">
          <button type="button" jsyButton [attr.aria-pressed]="wrapped()" (click)="toggleWrap()">
            {{ labels().wrap }}
          </button>
          <button type="button" jsyButton (click)="copyRequested.emit(source())" [disabled]="!source()">
            <svg class="jsy-icon" aria-hidden="true" viewBox="0 0 24 24">
              <path d="M8 8h13v13H8zM16 8V3H3v13h5"/>
            </svg>
            {{ labels().copy }}
          </button>
          <output>{{ message() }}</output>
        </div>
      </figcaption>
      <pre class="jsy-code__source" dir="ltr" [class.jsy-code__source--scroll]="!wrapped()"
        [attr.tabindex]="wrapped() ? null : 0"><code>{{ source() }}</code></pre>
    </figure>
  `,
})
export class JsyCodeBlock {
  readonly source = input.required<string>();
  readonly caption = input.required<string>();
  readonly labels = input.required<JsyCodeLabels>();
  readonly message = input("");
  readonly copyRequested = output<string>();
  protected readonly wrapped = signal(true);

  protected toggleWrap() {
    this.wrapped.update((value) => !value);
  }
}
