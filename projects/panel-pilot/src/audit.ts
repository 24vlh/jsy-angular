// The pilot's test entry checks the real hosts against the installed package.
import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyCodeBlock } from "@24vlh/jsy-angular/developer";
import { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { JsyLiveLog, JsyMetric, JsyReview } from "@24vlh/jsy-angular/operations";
import "./main";

Object.assign(window, {
  panelTypes: {
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyGuidedForm,
    JsyFormStep,
    JsyCodeBlock,
    JsyDialog,
    JsyLiveLog,
    JsyMetric,
    JsyReview,
  },
});
