import { JsyCopy, provideJsyLabels } from "@24vlh/jsy-angular";
import { JsyPagination } from "@24vlh/jsy-angular/data";
import { NgComponentOutlet } from "@angular/common";
import {
  Component,
  createEnvironmentInjector,
  DestroyRef,
  EnvironmentInjector,
  inject,
  signal,
} from "@angular/core";
import { Language } from "./language";

@Component({
  selector: "station-tools",
  imports: [JsyCopy, JsyPagination],
  template: `
    <div class="jsy-stack">
      <jsy-copy value="192.0.2.14" [label]="language.code() === 'de' ? 'Adresse kopieren' : 'Copy the address'"/>
      <jsy-pagination [total]="180" [(page)]="page" [(pageSize)]="size" [pageSizes]="[25, 50]"/>
    </div>
  `,
})
export class StationTools {
  readonly language = inject(Language);
  readonly page = signal(3);
  readonly size = signal(25);
}

@Component({
  selector: "two-languages",
  imports: [NgComponentOutlet],
  templateUrl: "./two-languages.component.html",
})
export class TwoLanguages {
  readonly language = inject(Language);
  readonly tools = StationTools;
  /** Gives this area its own words. An application does it once, in app.config.ts. */
  readonly area = createEnvironmentInjector(
    [provideJsyLabels(() => this.language.words)],
    inject(EnvironmentInjector),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.area.destroy());
  }
}
