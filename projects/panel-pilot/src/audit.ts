// The pilot's test entry checks the real hosts against the installed package.
import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { JsyCodeBlock, JsyLiveLog, JsyMetric, JsyReview } from "@24vlh/jsy-angular/operations";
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
