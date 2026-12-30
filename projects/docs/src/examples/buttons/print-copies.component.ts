import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "print-copies",
  imports: [JsyButton],
  templateUrl: "./print-copies.component.html",
})
export class PrintCopies {
  readonly copies = signal(1);
  readonly add = (n: number) => n + 1;
}
