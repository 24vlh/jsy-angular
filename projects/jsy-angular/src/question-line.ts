import { DOCUMENT } from "@angular/common";
import {
  ApplicationRef,
  createComponent,
  EnvironmentInjector,
  inject,
  type OutputRef,
  type Type,
} from "@angular/core";
import { SafariFocus } from "./safari-focus";

export interface Question<Answer> {
  /** The dialog has closed. */
  readonly settled: OutputRef<Answer>;
  /** Take the focus to where the answer begins. */
  focus(): void;
}

/** Questions over the page, one at a time. A second one waits for the first. */
export class QuestionLine {
  private readonly application = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);
  private readonly document = inject(DOCUMENT);
  private last: Promise<unknown> = Promise.resolve();

  constructor() {
    inject(SafariFocus);
  }

  /** Runs when every earlier turn is over. */
  next<Result>(turn: () => Promise<Result>) {
    const result = this.last.then(turn);
    this.last = result.catch(() => {});
    return result;
  }

  open<Answer>(type: Type<Question<Answer>>, inputs: Readonly<Record<string, unknown>>) {
    return new Promise<Answer>((resolve) => {
      const dialog = createComponent(type, { environmentInjector: this.injector });
      for (const [name, value] of Object.entries(inputs)) dialog.setInput(name, value);
      dialog.instance.settled.subscribe((answer) => {
        this.application.detachView(dialog.hostView);
        dialog.destroy();
        resolve(answer);
      });
      // Colours and density come from the surface where the question arose.
      const surface = this.document.activeElement?.closest(".jsy") ?? this.document.body;
      surface.append(dialog.location.nativeElement);
      this.application.attachView(dialog.hostView);
      this.application.tick();
      dialog.instance.focus();
    });
  }
}
