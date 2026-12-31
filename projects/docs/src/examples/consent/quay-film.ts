import { JsyConsentGate } from "@24vlh/jsy-angular/consent";
import { Component } from "@angular/core";

@Component({
  selector: "quay-film",
  imports: [JsyConsentGate],
  template: `
    <!-- 30rem wide and 16 to 9, so the film is 16.875rem high and nothing below it moves. -->
    <div class="jsy-measure" [style.--jsy-measure]="'30rem'">
      <jsy-consent-gate purpose="films" heading="This film waits for your permission" height="16.875rem">
        <ng-template>
          <div class="jsy-media">
            <video controls width="960" height="540" src="films/south-quay.webm" aria-label="A day at South quay"></video>
          </div>
        </ng-template>
      </jsy-consent-gate>
    </div>
  `,
})
export class QuayFilm {}
