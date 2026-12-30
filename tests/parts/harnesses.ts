import {
  ApplicationRef,
  Component,
  inject,
  signal,
  ViewContainerRef,
  viewChild,
} from "@angular/core";
import type { ComponentFixture } from "@angular/core/testing";
import { Testing } from "./testing";
import { trials } from "./trials";

/** Runs the trials of the harnesses in a real browser, one after the other. */
@Component({
  selector: "parts-harnesses",
  template: `
    <h1>Harnesses</h1>
    <button type="button" id="run" (click)="run()">Run</button>
    <ol>@for (result of results(); track result.name) { <li><b>{{ result.name }}</b>: <span>{{ result.said }}</span></li> }</ol>
    <p id="finished">{{ finished() }}</p>
    <ng-container #place/>
  `,
})
export class Harnesses {
  private readonly app = inject(ApplicationRef);
  private readonly place = viewChild.required("place", { read: ViewContainerRef });
  readonly results = signal<readonly { readonly name: string; readonly said: string }[]>([]);
  readonly finished = signal(0);

  async run() {
    // A browser needs the environment of TestBed too, but the page itself takes the place of TestBed.
    const { TestbedHarnessEnvironment } = await import("@angular/cdk/testing/testbed");
    for (const [name, trial] of Object.entries(trials)) {
      const part = this.place().createComponent(Testing);
      const fixture = {
        nativeElement: part.location.nativeElement,
        detectChanges: () => this.app.tick(),
        whenStable: () => this.app.whenStable(),
        onDestroy: () => {},
      } as unknown as ComponentFixture<Testing>;
      let said = "passed";
      try {
        await trial({
          page: part.instance,
          loader: TestbedHarnessEnvironment.loader(fixture),
          root: TestbedHarnessEnvironment.documentRootLoader(fixture),
        });
      } catch (error) {
        said = String((error as Error).message);
      }
      part.destroy();
      this.results.update((results) => [...results, { name, said }]);
    }
    this.finished.set(this.results().length);
  }
}
