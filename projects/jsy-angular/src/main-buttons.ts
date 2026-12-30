import {
  computed,
  Directive,
  type EnvironmentProviders,
  inject,
  input,
  makeEnvironmentProviders,
} from "@angular/core";
import { type JsyButtonColour, MAIN_BUTTONS } from "./button";

// Apart from the button, because every part of the library loads that one.

/** One colour for all main buttons of the application, also in its confirmations. */
export function provideJsyMainButtons(colour: JsyButtonColour): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: MAIN_BUTTONS, useValue: () => colour }]);
}

/** One colour for all main buttons in this place, also for those that a control of this library draws. */
@Directive({
  selector: "[jsyMainButtons]",
  providers: [{ provide: MAIN_BUTTONS, useFactory: () => inject(JsyMainButtons).colour }],
})
export class JsyMainButtons {
  /** Without a value it stays as it is around this place. */
  readonly jsyMainButtons = input.required<JsyButtonColour | undefined>();
  private readonly around = inject(MAIN_BUTTONS, { skipSelf: true });
  /** @internal */
  readonly colour = computed(() => this.jsyMainButtons() ?? this.around());
}
