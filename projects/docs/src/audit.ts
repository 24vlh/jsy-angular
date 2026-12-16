// Test entry only. Compare the actual Angular instances to installed package exports.

import {
  JsyAnnouncements,
  JsyButton,
  JsyCommandMenu,
  JsyDialog,
  JsyDisplayControls,
  JsySurface,
  JsyTabs,
} from "@24vlh/jsy-angular";
import {
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyQuantity,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import "./main";

Object.assign(window, {
  installedComponents: {
    JsyQuantity,
    JsyDateTime,
    JsyCommandMenu,
    JsySearchSelect,
    JsyField,
    JsyAnnouncements,
    JsyTabs,
  },
  installedDirectives: { JsyButton, JsyDialog, JsyDisplayControls, JsySurface, JsyFieldControl },
});
