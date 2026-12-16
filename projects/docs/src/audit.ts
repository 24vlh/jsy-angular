// Test entry only. Compare the actual Angular instances to installed package exports.

import {
  JsyAnnouncements,
  JsyButton,
  JsyDialog,
  JsyDisplayControls,
  JsySurface,
  JsyTabs,
} from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import "./main";

Object.assign(window, {
  installedComponents: { JsyField, JsyAnnouncements, JsyTabs },
  installedDirectives: { JsyButton, JsyDialog, JsyDisplayControls, JsySurface, JsyFieldControl },
});
