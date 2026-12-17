// The pilot's test entry checks the real hosts against the installed package.
import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyLiveLog, JsyMetric, JsyReview } from "@24vlh/jsy-angular/operations";
import "./main";

Object.assign(window, {
  panelTypes: { JsyButton, JsyDialog, JsyLiveLog, JsyMetric, JsyReview },
});
