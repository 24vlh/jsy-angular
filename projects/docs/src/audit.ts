// Test entry only. Compare the actual Angular instances to installed package exports.

import { JsyButton, JsyDialog, JsyDisplayControls, JsySurface } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import "./main";

Object.assign(window, {
  installedFields: JsyField,
  installedDirectives: { JsyButton, JsyDialog, JsyDisplayControls, JsySurface, JsyFieldControl },
});
