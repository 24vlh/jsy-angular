import { JsySurface } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Comparison } from "./comparison";
import { ReadingList } from "./examples/buttons/angular";
import { ReportPanel } from "./examples/cards/angular";
import { VisitEditor } from "./examples/date-time/angular";
import { ReportEditor } from "./examples/dialogs/angular";
import { ReadingPreview } from "./examples/display/angular";
import { ReportFields } from "./examples/fields/angular";
import { ReportAttachments } from "./examples/files/angular";
import { ReportPlan } from "./examples/guided-forms/angular";
import { StationCommands } from "./examples/menus/angular";
import { ReportResults } from "./examples/notifications/angular";
import { ArchiveResults } from "./examples/outcomes/angular";
import { DepthEditor } from "./examples/quantities/angular";
import { ArchiveDesk } from "./examples/record-inspector/angular";
import { StationTable } from "./examples/records/angular";
import { QuickAccess } from "./examples/reorder/angular";
import { ReportSchedule } from "./examples/review/angular";
import { StationSearch } from "./examples/searchable-selection/angular";
import { StationViews } from "./examples/tabs/angular";
import { LogWorkspace } from "./examples/workspace/angular";
import {
  NativeButtons,
  NativeDateTime,
  NativeDialogs,
  NativeDisplay,
  NativeFields,
  NativeFiles,
  NativeGuidedForms,
  NativeMenus,
  NativeNotifications,
  NativeOrder,
  NativeOutcomes,
  NativePanel,
  NativeQuantities,
  NativeRecords,
  NativeResults,
  NativeReview,
  NativeSearch,
  NativeTabs,
  NativeWorkspace,
} from "./native";

@Component({
  imports: [Comparison, ReportEditor, NativeDialogs],
  templateUrl: "./dialogs.html",
  host: { class: "jsy-stack" },
})
export class Dialogs {}

@Component({
  imports: [Comparison, ReadingList, NativeButtons],
  templateUrl: "./buttons.html",
  host: { class: "jsy-stack" },
})
export class Buttons {}

@Component({
  imports: [Comparison, ReportFields, NativeFields],
  templateUrl: "./fields.html",
  host: { class: "jsy-stack" },
})
export class Fields {}

@Component({
  imports: [RouterLink, JsySurface],
  templateUrl: "./start.html",
  host: { class: "jsy-stack" },
})
export class Start {}

@Component({
  imports: [Comparison, ReadingPreview, NativeDisplay],
  templateUrl: "./surfaces.html",
  host: { class: "jsy-stack" },
})
export class Surfaces {}

@Component({
  imports: [Comparison, ReportResults, NativeNotifications],
  templateUrl: "./notifications.html",
  host: { class: "jsy-stack" },
})
export class Notifications {}

@Component({
  imports: [Comparison, StationViews, NativeTabs],
  templateUrl: "./tabs.html",
  host: { class: "jsy-stack" },
})
export class Tabs {}

@Component({
  imports: [Comparison, StationCommands, NativeMenus],
  templateUrl: "./menus.html",
  host: { class: "jsy-stack" },
})
export class Menus {}

@Component({
  imports: [Comparison, StationSearch, NativeSearch],
  templateUrl: "./searchable-selection.html",
  host: { class: "jsy-stack" },
})
export class SearchableSelection {}

@Component({
  imports: [Comparison, DepthEditor, NativeQuantities],
  templateUrl: "./quantities.html",
  host: { class: "jsy-stack" },
})
export class Quantities {}

@Component({
  imports: [Comparison, VisitEditor, NativeDateTime],
  templateUrl: "./date-time.html",
  host: { class: "jsy-stack" },
})
export class DateTime {}

@Component({
  imports: [Comparison, ReportPlan, NativeGuidedForms],
  templateUrl: "./guided-forms.html",
  host: { class: "jsy-stack" },
})
export class GuidedForms {}

@Component({
  imports: [Comparison, ReportAttachments, NativeFiles],
  templateUrl: "./files.html",
  host: { class: "jsy-stack" },
})
export class Files {}

@Component({
  imports: [Comparison, ArchiveDesk, NativeRecords],
  templateUrl: "./record-inspector.html",
  host: { class: "jsy-stack" },
})
export class RecordInspector {}

@Component({
  imports: [Comparison, LogWorkspace, NativeWorkspace],
  templateUrl: "./workspace.html",
  host: { class: "jsy-stack" },
})
export class Workspace {}

@Component({
  imports: [Comparison, StationTable, NativeResults],
  templateUrl: "./records.html",
  host: { class: "jsy-stack" },
})
export class Records {}

@Component({
  imports: [Comparison, ReportPanel, NativePanel],
  templateUrl: "./cards.html",
  host: { class: "jsy-stack" },
})
export class Cards {}

@Component({
  imports: [Comparison, QuickAccess, NativeOrder],
  templateUrl: "./reorder.html",
  host: { class: "jsy-stack" },
})
export class Reorder {}

@Component({
  imports: [Comparison, ReportSchedule, NativeReview],
  templateUrl: "./review.html",
  host: { class: "jsy-stack" },
})
export class Review {}

@Component({
  imports: [Comparison, ArchiveResults, NativeOutcomes],
  templateUrl: "./outcomes.html",
  host: { class: "jsy-stack" },
})
export class Outcomes {}
