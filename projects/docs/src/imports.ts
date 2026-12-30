import { Component, computed, Directive, input, signal } from "@angular/core";
import { stylesheets } from "./stylesheets";

export type Example = keyof typeof stylesheets | "developer";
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

const declarations: Partial<Record<Example, string>> = {
  inspection: `import { JsyInspection } from "@24vlh/jsy-angular/operations";`,
  trends: `import { JsyDays, JsySparkline, JsyTrend } from "@24vlh/jsy-angular/operations";`,
  metrics: `import { JsyMeter, JsyMetric } from "@24vlh/jsy-angular/operations";`,
  reading: `import { JsyReading, JsyReadingSection, type JsyPlaceRequest, type JsyReadRequest } from "@24vlh/jsy-angular/content";`,
  queue: `import { playIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  JsyPlayer, JsyProgrammeQueue, type JsyProgrammeEntry, type JsyQueueRequest, type JsyVideoSource,
} from "@24vlh/jsy-angular/media";`,
  video: `import { JsyPlayer, type JsyPlaybackFailure, type JsyVideoSource } from "@24vlh/jsy-angular/media";`,
  embeds: `import {
  JsyEmbed, type JsyEmbedFilm, type JsyPlayback, JsyPlayer,
  JsyProgrammeQueue, type JsyProgrammeEntry, type JsyVideoSource,
} from "@24vlh/jsy-angular/media";`,
  images: `import {
  JsyImageFigure, JsyImageViewer,
  type JsyImageIcon, type JsyImageIndicator, type JsyImageItem,
} from "@24vlh/jsy-angular/media";`,
  carousel: `import { JsyCarousel, JsyCarouselItem, type JsyCarouselEdge } from "@24vlh/jsy-angular/media";`,
  bookmarks: `import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  "answer-cards": `import { JsyQuestion, type JsyAnswerRequest, type JsyQuestionItem } from "@24vlh/jsy-angular/content";`,
  sharing: `import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  code: `import { JsyCopy } from "@24vlh/jsy-angular";
import { JsyCodeBlock, JsyCodeFiles } from "@24vlh/jsy-angular/developer";`,
  developer: `import { JsyDeveloper } from "@24vlh/jsy-angular/developer";`,
  "live-logs": `import { JsyLiveLog, JsyLogBuffer } from "@24vlh/jsy-angular/operations";`,
  buttons: `import { JsyButton } from "@24vlh/jsy-angular";`,
  charts: `import { JsyBars, JsyChart, JsyShares } from "@24vlh/jsy-angular/charts";`,
  history: `import { JsyActivity, type JsyActivityEntry } from "@24vlh/jsy-angular/operations";`,
  calendar: `import {
  JsyCalendar,
  JsyDateField,
  type JsyPeriod,
  JsyPeriodField,
  periodMoments,
} from "@24vlh/jsy-angular/calendar";`,
  cards: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyButton, JsyDialog, JsyDialogTitle, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  "date-time": `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyDateTime } from "@24vlh/jsy-angular/forms";`,
  dialogs: `import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  display: `import {
  JsyButton,
  type JsyDisplayChoice,
  JsyDisplayControls,
  JsySurface,
} from "@24vlh/jsy-angular";`,
  fields: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  files: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyFileChooser } from "@24vlh/jsy-angular/forms";`,
  "guided-forms": `import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFormStep,
  JsyGuidedForm,
  type JsyReviewRequest,
} from "@24vlh/jsy-angular/forms";`,
  menus: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyButton, type JsyCommand, JsyIcon, JsyMenuButton } from "@24vlh/jsy-angular";`,
  notifications: `import { type JsyAnnouncement, JsyAnnouncements, JsyButton } from "@24vlh/jsy-angular";`,
  batch: `import { JsySelection } from "@24vlh/jsy-angular";
import { JsyScopedSelection } from "@24vlh/jsy-angular/data";
import { JsyOutcomes, JsyReview } from "@24vlh/jsy-angular/operations";`,
  outcomes: `import { JsyOutcomes } from "@24vlh/jsy-angular/operations";`,
  quantities: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuantity } from "@24vlh/jsy-angular/forms";`,
  "record-inspector": `import { JsyButton, JsyDialog, JsyDialogTitle, JsySelection } from "@24vlh/jsy-angular";
import { JsyScopedSelection, type JsySelectionItem } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  records: `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyResultWindow, JsySort, type JsySortState } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  reorder: `import core from "@24vlh/jsy-css/icons/core.json";
import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyReorder } from "@24vlh/jsy-angular/data";`,
  review: `import { JsyReview } from "@24vlh/jsy-angular/operations";`,
  "searchable-selection": `import { JsyButton } from "@24vlh/jsy-angular";
import { type JsySearchOption, JsySearchSelect } from "@24vlh/jsy-angular/forms";`,
  editor: `import { JsyEditor, JsyMarkdown } from "@24vlh/jsy-angular/editor";
import { formSession } from "@24vlh/jsy-angular/forms";`,
  "tag-field": `import { JsyButton } from "@24vlh/jsy-angular";
import { JsyTagField } from "@24vlh/jsy-angular/forms";`,
  tabs: `import { JsyButton, type JsyTabItem, JsyTabs } from "@24vlh/jsy-angular";`,
  "list-details": `import { JsyListDetails } from "@24vlh/jsy-angular/data";`,
  "panel-layout": `import core from "@24vlh/jsy-css/icons/core.json";
import {
  JsyButton,
  type JsyCommand,
  JsyDialog,
  JsyDialogTitle,
  JsyIcon,
  JsyMenuButton,
} from "@24vlh/jsy-angular";
import { JsyPanelLayout, JsySidePanel, JsySidePanelActions } from "@24vlh/jsy-angular/data";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`,
  "search-and-commands": `import {
  JsyCommandDialog,
  JsyMarked,
  JsyOpenCommands,
  JsySearch,
  type JsySuggestion,
  type JsySuggestionSource,
  pageCommands,
} from "@24vlh/jsy-angular/find";`,
  filters: `import {
  applyFilters,
  JsyFilterBar,
  type JsyFilterGroup,
  type JsyFilters,
  readFilters,
  writeFilters,
} from "@24vlh/jsy-angular/find";`,
  "load-more": `import { JsyLoadMore, type JsyLoadMoreState } from "@24vlh/jsy-angular/find";`,
  "long-table": `import { JsyButton, JsyNotify, JsySelection } from "@24vlh/jsy-angular";
import {
  JsyLongTable,
  JsyRows,
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { JsyMarked } from "@24vlh/jsy-angular/find";`,
  "table-selection": `import { JsyButton, JsyNotify, JsySelection } from "@24vlh/jsy-angular";
import {
  JsyResultWindow,
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";`,
  "site-header": `import { JsySiteHeader, JsySiteSlot, type JsySiteSection } from "@24vlh/jsy-angular/site";`,
  consent: `import {
  JsyConsent,
  JsyConsentGate,
  JsyConsentNotice,
  JsyConsentOpen,
  JsyIfAllowed,
  provideJsyConsent,
  whenAllowed,
} from "@24vlh/jsy-angular/consent";`,
  "short-forms": `import { JsyShortForm, type JsyShortFormAnswer } from "@24vlh/jsy-angular/people";`,
  "sign-in": `import {
  JsyCodeApp,
  JsyNewPassword,
  JsyOneTimeCode,
  JsyPasskeyButton,
  JsyPassword,
  JsyProof,
  JsyRecoveryCodes,
  JsyResend,
  JsySignIn,
  provideJsyProof,
  signInWithPasskey,
} from "@24vlh/jsy-angular/sign-in";`,
  inbox: `import { JsyBell, JsyInbox, type JsyInboxEntry, type JsyInboxRead } from "@24vlh/jsy-angular/people";
import { notificationsIcon } from "@24vlh/jsy-css/icons/social.js";`,
  comments: `import {
  type JsyCommentData,
  type JsyCommentDraft,
  type JsyCommentReport,
  JsyComments,
  JsyComposer,
} from "@24vlh/jsy-angular/people";`,
  uploads: `import { type JsyUploadContext, JsyUploads, uploadQueue } from "@24vlh/jsy-angular/forms";`,
  "live-events": `import { JsyLiveEvent, JsyLiveLabel, type JsyLiveState } from "@24vlh/jsy-angular/people";`,
  previews: `import { JsyPreview, JsyPreviewFrame } from "@24vlh/jsy-angular/people";`,
  "picture-grid": `import { JsySelection } from "@24vlh/jsy-angular";
import { JsySelectionBar } from "@24vlh/jsy-angular/data";
import {
  type JsyGridOpening,
  type JsyGridPicture,
  JsyImageViewer,
  JsyPictureGrid,
} from "@24vlh/jsy-angular/media";`,
  "app-shell": `import { JsyFolded } from "@24vlh/jsy-angular";
import {
  injectRoom,
  type JsyAppEntry,
  JsyAppearanceButton,
  JsyAppMenu,
  JsyBreadcrumbs,
  type JsySegment,
  JsySegmented,
  provideJsyFirstRoom,
} from "@24vlh/jsy-angular/frame";`,
  "running-work": `import {
  injectJobs,
  type JsyJob,
  JsyJobList,
  JsyJobNext,
  JsyJobRow,
  JsyJobStop,
  JsyJobView,
} from "@24vlh/jsy-angular/operations";`,
};

/** The page of the CSS guide with the same part, where its name differs. */
const references: Partial<Record<Example, string>> = {
  bookmarks: "reading-journey",
  queue: "playlist",
  reading: "document",
  review: "plan",
  batch: "plan",
  outcomes: "transfers",
  display: "colour",
  hints: "tooltips",
  confirm: "dialogs",
  picture: "figures",
  "time-connection": "notices",
  words: "records",
  formats: "records",
  preferences: "colour",
  "form-session": "fields",
  pagination: "records",
  navigation: "progress",
  "running-work": "progress",
  "app-shell": "shells",
  "picture-grid": "media-library",
};

@Component({
  selector: "guide-imports",
  templateUrl: "./imports.html",
  host: { class: "jsy-stack" },
})
export class GuideImports {
  readonly example = input.required<Example>();
  readonly imports = computed(() => {
    const example = this.example();
    return example === "developer"
      ? ["developer.css"]
      : ["foundation", ...stylesheets[example]].map((name) => `${name}.css`);
  });
  readonly reference = computed(() => references[this.example()] ?? this.example());
  readonly code = computed(() => declarations[this.example()]);
}
