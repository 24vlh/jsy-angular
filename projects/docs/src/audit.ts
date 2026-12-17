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
import { JsyQuestion, JsyReading, JsyRecall, JsySharing } from "@24vlh/jsy-angular/content";
import {
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyFileChooser,
  JsyFormStep,
  JsyGuidedForm,
  JsyQuantity,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import {
  JsyCodeBlock,
  JsyCodeFiles,
  JsyDeveloper,
  JsyInspection,
  JsyLiveLog,
  JsyMetric,
  JsyOutcomes,
  JsyReorder,
  JsyResultWindow,
  JsyReview,
  JsyScopedSelection,
  JsySort,
  JsyTrend,
  JsyWorkspace,
} from "@24vlh/jsy-angular/operations";
import "./main";

Object.assign(window, {
  installedComponents: {
    JsyReading,
    JsySharing,
    JsyQuestion,
    JsyRecall,
    JsyReorder,
    JsyCodeBlock,
    JsyCodeFiles,
    JsyDeveloper,
    JsyMetric,
    JsyInspection,
    JsyTrend,
    JsyLiveLog,
    JsyOutcomes,
    JsyReview,
    JsyResultWindow,
    JsySort,
    JsyScopedSelection,
    JsyWorkspace,
    JsyFileChooser,
    JsyGuidedForm,
    JsyQuantity,
    JsyDateTime,
    JsyCommandMenu,
    JsySearchSelect,
    JsyField,
    JsyAnnouncements,
    JsyTabs,
  },
  installedDirectives: {
    JsyFormStep,
    JsyButton,
    JsyDialog,
    JsyDisplayControls,
    JsySurface,
    JsyFieldControl,
  },
});
