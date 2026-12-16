// Test entry only. Compare the actual Angular instances to installed package exports.
import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import "./main";

Object.assign(window, { installedDirectives: { JsyButton, JsyDialog } });
