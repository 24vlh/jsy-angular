import { JsyConsentGate } from "@24vlh/jsy-angular/consent";
import { Component } from "@angular/core";

@Component({
  selector: "quay-film",
  imports: [JsyConsentGate],
  template: `
    <jsy-consent-gate purpose="films" heading="This film waits for your permission">
      <ng-template>
        <div class="jsy-media">
          <video controls src="films/south-quay.webm" aria-label="A day at South quay"></video>
        </div>
      </ng-template>
    </jsy-consent-gate>
  `,
})
export class QuayFilm {}
