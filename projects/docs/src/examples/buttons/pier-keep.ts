import { JsyButton, type JsyButtonGround, JsySecondButtons } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "pier-keep",
  imports: [JsyButton, JsySecondButtons],
  template: `
    <div class="jsy-stack">
      <label>Behind the words
        <select class="jsy-select jsy-select--fit" (change)="choose($event)">
          @for (choice of choices; track choice) {
            <option [value]="choice" [selected]="choice === ground()">{{ choice }}</option>
          }
        </select>
      </label>
      <div class="jsy-media">
        <img src="/films/outer-pier.png" width="960" height="540"
          alt="The hut on the outer pier at sunset, below the tide curve of the day">
        <span class="jsy-on-picture" [jsySecondButtons]="ground()">
          <button jsyButton type="button" [attr.aria-pressed]="kept()" (click)="keep()">Keep</button>
        </span>
      </div>
      <p role="status">{{ kept() ? "The picture is in your collection." : "" }}</p>
    </div>
  `,
})
export class PierKeep {
  readonly choices: readonly JsyButtonGround[] = ["solid", "glass", "soft", "line"];
  readonly ground = signal<JsyButtonGround>("glass");
  readonly kept = signal(false);

  choose(event: Event) {
    this.ground.set((event.target as HTMLSelectElement).value as JsyButtonGround);
  }

  keep() {
    this.kept.update((value) => !value);
  }
}
