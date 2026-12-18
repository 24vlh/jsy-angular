import { Component, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ChartNotes } from "./examples/answer-cards/chart-notes";
import { GlossaryEntry } from "./examples/answer-cards/glossary-entry";
import { MentalRecall } from "./examples/answer-cards/mental-recall";
import { TidePractice } from "./examples/answer-cards/tide-practice.component";
import { UnitChoice } from "./examples/answer-cards/unit-choice.component";
import { PauseAlerts } from "./examples/batch/pause-alerts.component";
import { StationRollout } from "./examples/batch/station-rollout.component";
import { CatalogueCheck } from "./examples/bookmarks/catalogue-check";
import { ImportPlaces } from "./examples/bookmarks/import-places";
import { SaveArticle } from "./examples/bookmarks/save-article.component";
import { SoundJournal } from "./examples/bookmarks/sound-journal.component";
import { ArchiveDrafts } from "./examples/buttons/batch";
import { IconControls } from "./examples/buttons/icon-controls";
import { PinPanel } from "./examples/buttons/pin";
import { PrintCopies } from "./examples/buttons/print-copies.component";
import { ReadingList } from "./examples/buttons/reading-list.component";
import { ReportPanel } from "./examples/cards/report-panel.component";
import { StoragePanel } from "./examples/cards/storage-panel";
import { SyncPanel } from "./examples/cards/sync-panel.component";
import { FilmProgramme } from "./examples/carousel/film-programme.component";
import { SkyStories } from "./examples/carousel/sky-stories.component";
import { StudioPrints } from "./examples/carousel/studio-prints";
import { BadgeSource } from "./examples/code/badge-source.component";
import { ManualCopy } from "./examples/code/manual-copy";
import { SamplePair } from "./examples/code/sample-pair.component";
import { DeliveryHours } from "./examples/date-time/delivery-hours";
import { OpeningTime } from "./examples/date-time/opening-time.component";
import { VisitEditor } from "./examples/date-time/visit-editor.component";
import { CommandSample } from "./examples/developer/command-sample.component";
import { EditionNotes } from "./examples/developer/edition-notes";
import { KitHandbook } from "./examples/developer/kit-handbook.component";
import { ClearQueue } from "./examples/dialogs/confirm";
import { DeviceFilter } from "./examples/dialogs/filter";
import { ReportEditor } from "./examples/dialogs/report-editor.component";
import { SyncDetails } from "./examples/dialogs/sync-details.component";
import { CompactTools } from "./examples/display/compact-tools";
import { NightChart } from "./examples/display/night-chart";
import { ReadingDensity } from "./examples/display/reading-density.component";
import { ReadingPreview } from "./examples/display/reading-preview.component";
import { CaptionLimit } from "./examples/fields/caption-limit";
import { FolderName } from "./examples/fields/folder-name.component";
import { ReportFields } from "./examples/fields/report-fields.component";
import { BatchSize } from "./examples/files/batch-size";
import { CoverPicker } from "./examples/files/cover-picker.component";
import { ReportAttachments } from "./examples/files/report-attachments.component";
import { CheckName } from "./examples/guided-forms/check-name";
import { PrintPlan } from "./examples/guided-forms/print-plan.component";
import { ReportPlan } from "./examples/guided-forms/report-plan.component";
import { HarbourPrints } from "./examples/images/harbour-prints.component";
import { ProofCopy } from "./examples/images/proof-copy";
import { RouteMap } from "./examples/images/route-map.component";
import { BackupCheck } from "./examples/inspection/backup-check.component";
import { DeviceCheck } from "./examples/inspection/device-check";
import { DocumentReview } from "./examples/inspection/document-review.component";
import { BuildLog } from "./examples/live-logs/build-log.component";
import { QualityLog } from "./examples/live-logs/quality-log";
import { TransferMonitor } from "./examples/live-logs/transfer-monitor.component";
import { ExportMenu } from "./examples/menus/export-menu.component";
import { SortMenu } from "./examples/menus/sort-menu";
import { StationCommands } from "./examples/menus/station-commands.component";
import { GatewayMonitor } from "./examples/metrics/gateway-monitor.component";
import { PortCounters } from "./examples/metrics/port-counters.component";
import { StorageAge } from "./examples/metrics/storage-age";
import { ReportResults } from "./examples/notifications/report-results.component";
import { SaveNotice } from "./examples/notifications/save-notice.component";
import { UndoRemoval } from "./examples/notifications/undo-removal";
import { AcceptCopy } from "./examples/outcomes/accept-copy.component";
import { ArchiveResults } from "./examples/outcomes/archive-results.component";
import { DepthEditor } from "./examples/quantities/depth-editor.component";
import { SampleInterval } from "./examples/quantities/sample-interval";
import { SeatCount } from "./examples/quantities/seat-count.component";
import { ChapterNotes } from "./examples/queue/chapter-notes";
import { StudyPair } from "./examples/queue/study-pair.component";
import { TidalCinema } from "./examples/queue/tidal-cinema.component";
import { LightJournal } from "./examples/reading/light-journal.component";
import { PocketEdition } from "./examples/reading/pocket-edition";
import { PrintGuide } from "./examples/reading/print-guide.component";
import { ArchiveDesk } from "./examples/record-inspector/archive-desk.component";
import { AssetList } from "./examples/record-inspector/asset-list.component";
import { FileTable } from "./examples/records/file-table.component";
import { PageResults } from "./examples/records/page-results";
import { StationTable } from "./examples/records/station-table.component";
import { ExportQueue } from "./examples/reorder/export-queue.component";
import { FilmPlaylist } from "./examples/reorder/playlist";
import { QuickAccess } from "./examples/reorder/quick-access.component";
import { ShowSchedule } from "./examples/reorder/schedule";
import { TripStops } from "./examples/reorder/stops";
import { DigestReview } from "./examples/review/digest-review.component";
import { ReportSchedule } from "./examples/review/report-schedule.component";
import { LanguagePicker } from "./examples/searchable-selection/language-picker.component";
import { LockedDestination } from "./examples/searchable-selection/locked-destination";
import { StationSearch } from "./examples/searchable-selection/station-search.component";
import { ArticleLink } from "./examples/sharing/article-link.component";
import { FilmLinks } from "./examples/sharing/film-links.component";
import { HelpLink } from "./examples/sharing/help-link";
import { ChapterTabs } from "./examples/tabs/chapter-tabs";
import { StationViews } from "./examples/tabs/station-views.component";
import { TicketTabs } from "./examples/tabs/ticket-tabs.component";
import { ColdStore } from "./examples/trends/cold-store";
import { GatewayHistory } from "./examples/trends/gateway-history.component";
import { QueueDepth } from "./examples/trends/queue-depth.component";
import { BasinLesson } from "./examples/video/basin-lesson.component";
import { PlaybackGroup } from "./examples/video/playback-group";
import { PreviewGate } from "./examples/video/preview-gate";
import { TideStudio } from "./examples/video/tide-studio.component";
import { LogWorkspace } from "./examples/workspace/log-workspace.component";
import { NoteWorkspace } from "./examples/workspace/note-workspace.component";
import { GuideImports } from "./imports";
import { GuideExample, GuideImplementation } from "./manual";

@Component({
  imports: [
    GuideImports,
    ReportEditor,
    DeviceFilter,
    GuideExample,
    GuideImplementation,
    SyncDetails,
    ClearQueue,
  ],
  templateUrl: "./dialogs.html",
  host: { class: "jsy-manual" },
})
export class Dialogs {}

@Component({
  imports: [
    GuideImports,
    ReadingList,
    ArchiveDrafts,
    IconControls,
    GuideExample,
    GuideImplementation,
    PrintCopies,
    PinPanel,
  ],
  templateUrl: "./buttons.html",
  host: { class: "jsy-manual" },
})
export class Buttons {}

@Component({
  imports: [
    GuideImports,
    ReportFields,
    GuideExample,
    GuideImplementation,
    FolderName,
    CaptionLimit,
  ],
  templateUrl: "./fields.html",
  host: { class: "jsy-manual" },
})
export class Fields {}

@Component({
  imports: [RouterLink, CompactTools, GuideExample, PrintCopies, GuideImplementation],
  templateUrl: "./start.html",
  host: { class: "jsy-manual" },
})
export class Start {}

@Component({
  imports: [
    GuideImports,
    ReadingPreview,
    GuideExample,
    GuideImplementation,
    ReadingDensity,
    NightChart,
  ],
  templateUrl: "./surfaces.html",
  host: { class: "jsy-manual" },
})
export class Surfaces {}

@Component({
  imports: [
    GuideImports,
    ReportResults,
    GuideExample,
    GuideImplementation,
    SaveNotice,
    UndoRemoval,
  ],
  templateUrl: "./notifications.html",
  host: { class: "jsy-manual" },
})
export class Notifications {}

@Component({
  imports: [GuideImports, StationViews, GuideExample, GuideImplementation, TicketTabs, ChapterTabs],
  templateUrl: "./tabs.html",
  host: { class: "jsy-manual" },
})
export class Tabs {}

@Component({
  imports: [GuideImports, StationCommands, GuideExample, GuideImplementation, ExportMenu, SortMenu],
  templateUrl: "./menus.html",
  host: { class: "jsy-manual" },
})
export class Menus {}

@Component({
  imports: [
    GuideImports,
    StationSearch,
    GuideExample,
    GuideImplementation,
    LanguagePicker,
    LockedDestination,
  ],
  templateUrl: "./searchable-selection.html",
  host: { class: "jsy-manual" },
})
export class SearchableSelection {}

@Component({
  imports: [
    GuideImports,
    DepthEditor,
    GuideExample,
    GuideImplementation,
    SeatCount,
    SampleInterval,
  ],
  templateUrl: "./quantities.html",
  host: { class: "jsy-manual" },
})
export class Quantities {}

@Component({
  imports: [
    GuideImports,
    VisitEditor,
    GuideExample,
    GuideImplementation,
    OpeningTime,
    DeliveryHours,
  ],
  templateUrl: "./date-time.html",
  host: { class: "jsy-manual" },
})
export class DateTime {}

@Component({
  imports: [GuideImports, ReportPlan, GuideExample, GuideImplementation, PrintPlan, CheckName],
  templateUrl: "./guided-forms.html",
  host: { class: "jsy-manual" },
})
export class GuidedForms {}

@Component({
  imports: [
    GuideImports,
    ReportAttachments,
    GuideExample,
    GuideImplementation,
    CoverPicker,
    BatchSize,
  ],
  templateUrl: "./files.html",
  host: { class: "jsy-manual" },
})
export class Files {}

@Component({
  imports: [GuideImports, ArchiveDesk, GuideExample, GuideImplementation, AssetList],
  templateUrl: "./record-inspector.html",
  host: { class: "jsy-manual" },
})
export class RecordInspector {}

@Component({
  imports: [GuideImports, LogWorkspace, GuideExample, GuideImplementation, NoteWorkspace],
  templateUrl: "./workspace.html",
  host: { class: "jsy-manual" },
})
export class Workspace {}

@Component({
  imports: [GuideImports, StationTable, GuideExample, GuideImplementation, FileTable, PageResults],
  templateUrl: "./records.html",
  host: { class: "jsy-manual" },
})
export class Records {}

@Component({
  imports: [GuideImports, ReportPanel, GuideExample, GuideImplementation, SyncPanel, StoragePanel],
  templateUrl: "./cards.html",
  host: { class: "jsy-manual" },
})
export class Cards {}

@Component({
  imports: [
    GuideImports,
    QuickAccess,
    ExportQueue,
    ShowSchedule,
    GuideExample,
    GuideImplementation,
    TripStops,
    FilmPlaylist,
  ],
  templateUrl: "./reorder.html",
  host: { class: "jsy-manual" },
})
export class Reorder {}

@Component({
  imports: [GuideImports, ReportSchedule, GuideExample, GuideImplementation, DigestReview],
  templateUrl: "./review.html",
  host: { class: "jsy-manual" },
})
export class Review {}

@Component({
  imports: [GuideImports, ArchiveResults, GuideExample, GuideImplementation, AcceptCopy],
  templateUrl: "./outcomes.html",
  host: { class: "jsy-manual" },
})
export class Outcomes {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, StationRollout, PauseAlerts],
  templateUrl: "./batch.html",
  host: { class: "jsy-manual" },
})
export class BatchChanges {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, BuildLog, QualityLog, TransferMonitor],
  templateUrl: "./live-logs.html",
  host: { class: "jsy-manual" },
})
export class LiveActivity {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    CommandSample,
    EditionNotes,
    KitHandbook,
  ],
  templateUrl: "./developer.html",
  host: { class: "jsy-manual" },
})
export class DeveloperInterfaces {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    LightJournal,
    PocketEdition,
    PrintGuide,
  ],
  templateUrl: "./reading.html",
  host: { class: "jsy-manual", "(click)": "follow($event)" },
})
export class Reading {
  private readonly router = inject(Router);

  // Let the router record the position before the browser jumps to a new fragment.
  follow(event: MouseEvent) {
    if (
      event.defaultPrevented ||
      event.button ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const link = event.target instanceof Element ? event.target.closest("a") : null;
    if (!link || link.target || link.hasAttribute("download") || !link.hash) return;
    const here = link.ownerDocument.location;
    if (
      link.origin !== here.origin ||
      link.pathname !== here.pathname ||
      link.search !== here.search ||
      link.hash === here.hash
    )
      return;
    event.preventDefault();
    void this.router.navigate([], {
      fragment: decodeURIComponent(link.hash.slice(1)),
      queryParamsHandling: "preserve",
    });
  }
}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    GatewayMonitor,
    PortCounters,
    StorageAge,
  ],
  templateUrl: "./metrics.html",
  host: { class: "jsy-manual" },
})
export class Metrics {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, GatewayHistory, QueueDepth, ColdStore],
  templateUrl: "./trends.html",
  host: { class: "jsy-manual" },
})
export class Trends {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    DocumentReview,
    BackupCheck,
    DeviceCheck,
  ],
  templateUrl: "./inspection.html",
  host: { class: "jsy-manual" },
})
export class Inspection {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, BadgeSource, SamplePair, ManualCopy],
  templateUrl: "./code.html",
  host: { class: "jsy-manual" },
})
export class CodeFiles {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, FilmLinks, ArticleLink, HelpLink],
  templateUrl: "./sharing.html",
  host: { class: "jsy-manual" },
})
export class Sharing {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    TidePractice,
    MentalRecall,
    GlossaryEntry,
    UnitChoice,
    ChartNotes,
  ],
  templateUrl: "./answer-cards.html",
  host: { class: "jsy-manual" },
})
export class AnswerCards {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    SoundJournal,
    SaveArticle,
    CatalogueCheck,
    ImportPlaces,
  ],
  templateUrl: "./bookmarks.html",
  host: { class: "jsy-manual" },
})
export class Bookmarks {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    FilmProgramme,
    SkyStories,
    StudioPrints,
  ],
  templateUrl: "./carousel.html",
  host: { class: "jsy-manual" },
})
export class Carousel {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, HarbourPrints, RouteMap, ProofCopy],
  templateUrl: "./images.html",
  host: { class: "jsy-manual" },
})
export class Images {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    BasinLesson,
    PlaybackGroup,
    PreviewGate,
    TideStudio,
  ],
  templateUrl: "./video.html",
  host: { class: "jsy-manual" },
})
export class Video {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    ChapterNotes,
    PlaybackGroup,
    StudyPair,
    TidalCinema,
  ],
  templateUrl: "./queue.html",
  host: { class: "jsy-manual" },
})
export class Queue {}
