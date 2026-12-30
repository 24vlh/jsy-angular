// The pilot's test entry checks the real hosts against the installed package.
import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyScopedSelection } from "@24vlh/jsy-angular/data";
import { JsyOutcomes, JsyReview } from "@24vlh/jsy-angular/operations";
import "./main";

Object.assign(window, {
  pilotTypes: { JsyButton, JsyDialog, JsyOutcomes, JsyReview, JsyScopedSelection },
});
