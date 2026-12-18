import { Component, computed, Directive, input, signal } from "@angular/core";

type Example = keyof typeof dependencies;
type File = { name: string; code: string };

@Directive()
export abstract class ExampleFiles {
  readonly example = input.required<Example>();
  readonly files = signal<File[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);

  async load() {
    if (this.files().length || this.loading()) return;
    this.failed.set(false);
    this.loading.set(true);
    const names = this.names();
    try {
      this.files.set(
        await Promise.all(
          names.map(async (name) => {
            const response = await fetch(`/examples/${this.example()}/${name}`);
            const code = await response.text();
            if (!response.ok || code.startsWith("<!doctype")) throw new Error("Missing example");
            return { name, code };
          }),
        ),
      );
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected abstract names(): string[];
}

const dependencies = {
  inspection: [
    "button",
    "icon",
    "field",
    "file",
    "status",
    "data",
    "progress",
    "disclosure",
    "dialog",
  ],
  trends: ["button", "field", "table", "disclosure", "trend"],
  metrics: ["button", "choice", "data", "status", "field", "notice", "toast", "dialog"],
  reading: ["button", "choice", "link", "progress", "contents", "prose", "figure"],
  developer: [],
  queue: ["icon", "button", "link", "card", "dialog", "figure", "video", "notice", "disclosure"],
  video: ["icon", "button", "field", "card", "figure", "video", "notice", "disclosure"],
  images: ["icon", "button", "dialog", "figure"],
  carousel: ["icon", "button", "card", "link"],
  bookmarks: [
    "icon",
    "button",
    "link",
    "choice",
    "collection",
    "contents",
    "prose",
    "field",
    "figure",
    "comparison",
    "dependencies",
    "dialog",
    "notice",
  ],
  "answer-cards": ["button", "choice", "answer-card"],
  sharing: ["field", "segmented", "button", "icon", "actions", "figure"],
  code: ["icon", "button", "choice", "tabs", "code"],
  "live-logs": ["button", "choice", "field", "log", "status", "dialog"],
  cards: ["icon", "button", "field", "choice", "card", "data", "dialog", "table", "trend"],
  reorder: ["button", "icon", "choice", "card", "reorder"],
  review: ["button", "field", "card", "comparison", "dependencies", "dialog", "notice"],
  batch: [
    "button",
    "field",
    "choice",
    "card",
    "collection",
    "outcomes",
    "progress",
    "status",
    "dialog",
    "comparison",
    "dependencies",
    "notice",
  ],
  outcomes: [
    "button",
    "field",
    "choice",
    "card",
    "outcomes",
    "progress",
    "status",
    "dialog",
    "comparison",
    "dependencies",
    "notice",
  ],
  records: ["button", "field", "table", "pagination"],
  workspace: ["button", "field", "data", "icon"],
  quantities: ["button", "field", "quantity"],
  "date-time": ["button", "field", "date-time"],
  "guided-forms": ["button", "field", "choice", "steps", "disclosure"],
  files: ["button", "field", "choice", "file", "icon"],
  "record-inspector": ["button", "field", "choice", "collection", "notice", "dialog"],
  menus: ["button", "choice", "icon", "status", "popover", "menu"],
  "searchable-selection": ["button", "icon", "field", "combobox"],
  notifications: ["button", "choice", "notice", "toast"],
  tabs: ["button", "choice", "status", "tabs"],
  display: ["button", "card", "segmented", "field", "choice"],
  buttons: ["button", "choice"],
  fields: ["button", "field"],
  dialogs: ["button", "field", "dialog", "trend"],
};

const declarations = {
  inspection: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFileChooser } from "@24vlh/jsy-angular/forms";
import {
  JsyInspection,
  type JsyInspectionFinding,
  type JsyInspectionKey,
  type JsyInspectionLabels,
  type JsyInspectionPreview,
  type JsyInspectionReport,
  type JsyInspectionSnapshot,
} from "@24vlh/jsy-angular/operations";`,
  trends: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { type JsyRangeRequest, JsyTrend, type JsyTrendLabels, type JsyTrendSnapshot } from "@24vlh/jsy-angular/operations";`,
  metrics: `import { JsyAnnouncements, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import type { JsyAnnouncement } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  type JsyFindingRequest,
  JsyMetric,
  type JsyMetricRequest,
  type JsyMetricSnapshot,
} from "@24vlh/jsy-angular/operations";`,
  reading: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyReading, type JsyReadingLabels, JsyReadingSection } from "@24vlh/jsy-angular/content";
import type { JsyPlaceRequest, JsyReadRequest } from "@24vlh/jsy-angular/content";`,
  queue: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import {
 JsyPlayer, JsyProgrammeQueue, type JsyPlayerLabels, type JsyProgrammeEntry,
 type JsyProgrammeSelection, type JsyQueueLabels, type JsyQueueRequest, type JsyVideoSource
} from "@24vlh/jsy-angular/media";`,
  video: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyPlayer, type JsyPlayerLabels, type JsyPlaybackFailure, type JsyVideoSource } from "@24vlh/jsy-angular/media";`,
  images: `import {
  JsyImageFigure, type JsyImageLabels, JsyImageViewer,
  type JsyImageIcon, type JsyImageIndicator, type JsyImageItem,
} from "@24vlh/jsy-angular/media";`,
  carousel: `import {
  JsyCarousel, JsyCarouselItem, type JsyCarouselLabels, type JsyCarouselRange,
  type JsyCarouselEdge,
} from "@24vlh/jsy-angular/media";`,
  bookmarks: `import { JsyButton } from "@24vlh/jsy-angular";
import {
  applyBookmarkChange, type JsyBookmark, type JsyBookmarkCollection, JsyBookmarks,
  type JsyBookmarkScope, type JsyHistoryRequest, JsyReading, type JsyReadingLabels,
  JsyReadingSection, type JsyResumeRequest, JsySave, type JsySaveRequest,
} from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  "answer-cards": `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuestion, type JsyAnswerRequest, type JsyQuestionItem } from "@24vlh/jsy-angular/content";`,
  sharing: `import { JsySharing } from "@24vlh/jsy-angular/content";
import type { JsyLinkCopyRequest, JsyShareDestination, JsyShareRequest } from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  code: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyCodeFiles } from "@24vlh/jsy-angular/operations";
import type { JsyCodeCopyRequest, JsyCodeFile } from "@24vlh/jsy-angular/operations";`,
  developer: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, type JsyIconData, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyCodeBlock, JsyDeveloper } from "@24vlh/jsy-angular/operations";
import type { JsyDeveloperLink, JsyDeveloperView } from "@24vlh/jsy-angular/operations";`,
  "live-logs": `import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyLiveLog,
  type JsyLogEntry,
  type JsyLogLabels,
  type JsyLogReview,
  type JsyLogSelection,
  type JsyLogSnapshot,
} from "@24vlh/jsy-angular/operations";`,
  buttons: `import { JsyButton } from "@24vlh/jsy-angular";`,
  cards: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  "date-time": `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyDateTime, type JsyDateTimeParts } from "@24vlh/jsy-angular/forms";`,
  dialogs: `import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  display: `import {
  JsyButton,
  JsyDisplayControls,
  type JsyDisplaySettings,
  JsySurface,
} from "@24vlh/jsy-angular";`,
  fields: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  files: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton } from "@24vlh/jsy-angular";
import { JsyFileChooser } from "@24vlh/jsy-angular/forms";`,
  "guided-forms": `import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyField,
  JsyFieldControl,
  JsyFormStep,
  JsyGuidedForm,
  type JsyReviewRequest,
} from "@24vlh/jsy-angular/forms";`,
  menus: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton, JsyCommandMenu, type JsyCommand } from "@24vlh/jsy-angular";`,
  notifications: `import { JsyAnnouncements, JsyButton, type JsyAnnouncement } from "@24vlh/jsy-angular";`,
  batch: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  type JsyOutcomeItem,
  type JsyOutcomeLabels,
  type JsyOutcomeRequest,
  type JsyOutcomeSnapshot,
  JsyOutcomes,
  type JsyRecordRequest,
  type JsyRetryRequest,
  type JsyRetryReview,
  JsyReview,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
  JsyScopedSelection,
  type JsySelectionCounts,
  type JsySelectionRequest,
  type JsySelectionSnapshot,
} from "@24vlh/jsy-angular/operations";`,
  outcomes: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyOutcomes,
  type JsyRetryReview,
  type JsyOutcomeLabels,
  type JsyOutcomeRequest,
  type JsyRetryRequest,
} from "@24vlh/jsy-angular/operations";`,
  quantities: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuantity, type JsyQuantityEdit } from "@24vlh/jsy-angular/forms";`,
  "record-inspector": `import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyScopedSelection,
  type JsyRecordRequest,
  type JsySelectionCounts,
  type JsySelectionRequest,
} from "@24vlh/jsy-angular/operations";`,
  records: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyResultWindow, JsySort } from "@24vlh/jsy-angular/operations";`,
  reorder: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton } from "@24vlh/jsy-angular";
import {
  type JsyOrderProposal,
  JsyReorder,
  type JsyReorderLabels,
  type JsyOrderSnapshot,
} from "@24vlh/jsy-angular/operations";`,
  review: `import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyReview } from "@24vlh/jsy-angular/operations";`,
  "searchable-selection": `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton } from "@24vlh/jsy-angular";
import {
  JsySearchSelect,
  type JsySearchChoice,
  type JsySearchOption,
  type JsySearchQuery,
  type JsySearchResults,
} from "@24vlh/jsy-angular/forms";`,
  tabs: `import { JsyButton, JsyTabs, type JsyTab } from "@24vlh/jsy-angular";`,
  workspace: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyIcon, JsyButton } from "@24vlh/jsy-angular";
import { JsyWorkspace } from "@24vlh/jsy-angular/operations";`,
} satisfies Record<Example, string>;

@Component({
  selector: "guide-imports",
  templateUrl: "./imports.html",
  host: { class: "jsy-stack" },
})
export class GuideImports {
  readonly example = input.required<Example>();
  readonly imports = computed(() =>
    this.example() === "developer"
      ? ["developer.css"]
      : [
          "foundation.css",
          ...dependencies[this.example()].map((name) => `components/${name}.css`),
          ...(this.example() === "queue" ? ["patterns/playlist.css"] : []),
          ...(this.example() === "images" ? ["patterns/gallery.css"] : []),
          ...(this.example() === "carousel" ? ["patterns/carousel.css"] : []),
          ...(this.example() === "answer-cards" ? ["patterns/question.css"] : []),
          ...(["bookmarks", "reading"].includes(this.example()) ? ["patterns/document.css"] : []),
          ...(this.example() === "reorder" ? ["patterns/launcher.css"] : []),
          ...(["workspace", "inspection"].includes(this.example())
            ? ["patterns/workspace.css"]
            : []),
        ],
  );
  readonly reference = computed(() => {
    if (this.example() === "bookmarks") return "reading-journey";
    if (this.example() === "queue") return "playlist";
    if (this.example() === "reading") return "document";
    if (this.example() === "review") return "plan";
    if (this.example() === "batch") return "plan";
    if (this.example() === "outcomes") return "transfers";
    return this.example() === "display" ? "colour" : this.example();
  });
  readonly code = computed(() => declarations[this.example()]);
}
