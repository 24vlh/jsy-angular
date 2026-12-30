import { JsyPerson } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "harbour-lead",
  imports: [JsyPerson],
  template: `<jsy-person detail="Harbour lead" [person]="{ name: 'Nadia Berg' }"/>`,
})
export class HarbourLead {}
