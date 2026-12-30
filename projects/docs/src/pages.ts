import { JsyPlaybackGroup } from "@24vlh/jsy-angular/media";
import { Component, inject } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { ChartNotes } from "./examples/answer-cards/chart-notes";
import { GlossaryEntry } from "./examples/answer-cards/glossary-entry";
import { MentalRecall } from "./examples/answer-cards/mental-recall";
import { TidePractice } from "./examples/answer-cards/tide-practice.component";
import { UnitChoice } from "./examples/answer-cards/unit-choice.component";
import { HarbourOffice } from "./examples/app-shell/harbour-office";
import { StationFrame } from "./examples/app-shell/station-frame.component";
import { WatchFrame } from "./examples/app-shell/watch-frame";
import { PauseAlerts } from "./examples/batch/pause-alerts";
import { StationRollout } from "./examples/batch/station-rollout.component";
import { CatalogueCheck } from "./examples/bookmarks/catalogue-check";
import { ImportPlaces } from "./examples/bookmarks/import-places";
import { SaveArticle } from "./examples/bookmarks/save-article.component";
import { SoundJournal } from "./examples/bookmarks/sound-journal.component";
import { ArchiveDrafts } from "./examples/buttons/batch";
import { EveningAtThePier } from "./examples/buttons/evening";
import { IconControls } from "./examples/buttons/icon-controls";
import { PierKeep } from "./examples/buttons/pier-keep";
import { PinPanel } from "./examples/buttons/pin";
import { PrintCopies } from "./examples/buttons/print-copies.component";
import { ReadingList } from "./examples/buttons/reading-list.component";
import { LogPeriod } from "./examples/calendar/log-period";
import { PublicationDay } from "./examples/calendar/publication-day";
import { TideMonth } from "./examples/calendar/tide-month.component";
import { ReportPanel } from "./examples/cards/report-panel.component";
import { StoragePanel } from "./examples/cards/storage-panel";
import { SyncPanel } from "./examples/cards/sync-panel.component";
import { FilmProgramme } from "./examples/carousel/film-programme.component";
import { SkyStories } from "./examples/carousel/sky-stories.component";
import { StudioPrints } from "./examples/carousel/studio-prints";
import { CrewChanges } from "./examples/charts/crew-changes";
import { DiskUse } from "./examples/charts/disk-use";
import { FerryTrafficView } from "./examples/charts/ferry-traffic.component";
import { LockPassages } from "./examples/charts/lock-passages";
import { RainByStation } from "./examples/charts/rain-by-station";
import { CommandSample } from "./examples/code/command-sample";
import { ManualCopy } from "./examples/code/manual-copy";
import { SamplePair } from "./examples/code/sample-pair";
import { StationAddress } from "./examples/code/station-address";
import { ArticleComments } from "./examples/comments/article-comments.component";
import { TideComments } from "./examples/comments/tide-comments";
import { VisitorNote } from "./examples/comments/visitor-note";
import { ArchiveReport } from "./examples/confirm/archive-report";
import { DeleteDraft } from "./examples/confirm/delete-draft";
import { RetireStations } from "./examples/confirm/retire-stations.component";
import { HarbourJournal } from "./examples/consent/harbour-journal.component";
import { QuayFilm } from "./examples/consent/quay-film";
import { EveryState } from "./examples/data-states/every-state";
import { ReportSearch } from "./examples/data-states/report-search.component";
import { WindReadings } from "./examples/data-states/wind-readings";
import { DeliveryHours } from "./examples/date-time/delivery-hours";
import { OpenTime } from "./examples/date-time/open-time";
import { OpeningTime } from "./examples/date-time/opening-time.component";
import { VisitEditor } from "./examples/date-time/visit-editor.component";
import { ReadingsWay } from "./examples/described-forms/readings-way";
import { TourPlan } from "./examples/described-forms/tour-plan.component";
import { EditionNotes } from "./examples/developer/edition-notes";
import { KitHandbook } from "./examples/developer/kit-handbook.component";
import { ClearQueue } from "./examples/dialogs/confirm";
import { DeviceFilter } from "./examples/dialogs/filter";
import { ReportEditor } from "./examples/dialogs/report-editor.component";
import { SyncDetails } from "./examples/dialogs/sync-details.component";
import { NightChart } from "./examples/display/night-chart";
import { ReadingDensity } from "./examples/display/reading-density.component";
import { ReadingPreview } from "./examples/display/reading-preview.component";
import { NewsEditor } from "./examples/editor/news-editor.component";
import { PierNotice } from "./examples/editor/pier-notice";
import { PostcardWriter } from "./examples/editor/postcard-writer";
import { FilmEvening } from "./examples/embeds/film-evening.component";
import { ShortFilm } from "./examples/embeds/short-film.component";
import { AccountPassword } from "./examples/fields/account-password";
import { BookingForm } from "./examples/fields/booking-form.component";
import { CaptionLimit } from "./examples/fields/caption-limit";
import { FolderName } from "./examples/fields/folder-name.component";
import { ReportFields } from "./examples/fields/report-fields.component";
import { BatchSize } from "./examples/files/batch-size";
import { CoverPicker } from "./examples/files/cover-picker.component";
import { ReportAttachments } from "./examples/files/report-attachments.component";
import { StoredPapers } from "./examples/files/stored-papers";
import { FilmFilter } from "./examples/filters/film-filter";
import { LibraryFilters } from "./examples/filters/library-filters.component";
import { FieldNote } from "./examples/form-session/field-note";
import { RadioSettings } from "./examples/form-session/radio-settings";
import { StationName } from "./examples/form-session/station-name";
import { StationReport } from "./examples/form-session/station-report.component";
import { StationHealth } from "./examples/formats/station-health";
import { TwoPlaces } from "./examples/formats/two-places.component";
import { CheckName } from "./examples/guided-forms/check-name";
import { PrintPlan } from "./examples/guided-forms/print-plan.component";
import { ReportPlan } from "./examples/guided-forms/report-plan.component";
import { ChartTools } from "./examples/hints/chart-tools.component";
import { DatumNote } from "./examples/hints/datum-note";
import { SaveHint } from "./examples/hints/save-hint";
import { StationHistory } from "./examples/history/station-history";
import { WarningHistory } from "./examples/history/warning-history.component";
import { HarbourPrints } from "./examples/images/harbour-prints.component";
import { ProofCopy } from "./examples/images/proof-copy";
import { RouteMap } from "./examples/images/route-map.component";
import { DeskBell } from "./examples/inbox/desk-bell";
import { WatchInbox } from "./examples/inbox/watch-inbox.component";
import { BackupCheck } from "./examples/inspection/backup-check";
import { DocumentReview } from "./examples/inspection/document-review.component";
import { SurveyDesk } from "./examples/list-details/survey-desk";
import { TideReadings } from "./examples/list-details/tide-readings";
import { HarbourProgramme } from "./examples/live-events/harbour-programme.component";
import { NightWatch } from "./examples/live-events/night-watch";
import { BuildLog } from "./examples/live-logs/build-log";
import { BusyRouter } from "./examples/live-logs/busy-router";
import { GatewayLog } from "./examples/live-logs/gateway-log";
import { QualityLog } from "./examples/live-logs/quality-log";
import { TransferMonitor } from "./examples/live-logs/transfer-monitor.component";
import { HarbourLog } from "./examples/load-more/harbour-log.component";
import { WordList } from "./examples/load-more/word-list";
import { CrossingLog } from "./examples/long-table/crossing-log.component";
import { TideTable } from "./examples/long-table/tide-table";
import { ExportMenu } from "./examples/menus/export-menu.component";
import { SortMenu } from "./examples/menus/sort-menu";
import { StationCommands } from "./examples/menus/station-commands.component";
import { FreeSpace } from "./examples/metrics/free-space";
import { GatewayMonitor } from "./examples/metrics/gateway-monitor.component";
import { HostMeters } from "./examples/metrics/host-meters";
import { PortCounters } from "./examples/metrics/port-counters";
import { ReportHead } from "./examples/navigation/report-head.component";
import { ReportResults } from "./examples/notifications/report-results.component";
import { SaveNotice } from "./examples/notifications/save-notice.component";
import { UndoRemoval } from "./examples/notifications/undo-removal";
import { AcceptCopy } from "./examples/outcomes/accept-copy";
import { ArchiveResults } from "./examples/outcomes/archive-results.component";
import { ArchivePages } from "./examples/pagination/archive-pages";
import { ReportList } from "./examples/pagination/report-list.component";
import { RowsPerPage } from "./examples/pagination/rows-per-page";
import { FolderCopies } from "./examples/panel-layout/folder-copies.component";
import { StationList } from "./examples/panel-layout/station-list.component";
import { HarbourLead } from "./examples/people/harbour-lead";
import { RoundTeam } from "./examples/people/round-team.component";
import { CoastPictures } from "./examples/picture/coast-pictures.component";
import { PierPicture } from "./examples/picture/pier-picture";
import { TidePictures } from "./examples/picture/tide-pictures";
import { HarbourArchivePage } from "./examples/picture-grid/harbour-archive.component";
import { PierPictures } from "./examples/picture-grid/pier-pictures";
import { StationNotes } from "./examples/picture-spots/station-notes.component";
import { StationSteps } from "./examples/picture-spots/station-steps";
import { DarkReading } from "./examples/preferences/dark-reading";
import { ReaderSettings } from "./examples/preferences/reader-settings.component";
import { FilmCard } from "./examples/previews/film-card";
import { StationFilms } from "./examples/previews/station-films.component";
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
import { DigestReview } from "./examples/review/digest-review";
import { ReportSchedule } from "./examples/review/report-schedule.component";
import { PierCopy } from "./examples/running-work/pier-copy";
import { StationCopies } from "./examples/running-work/station-copies.component";
import { DeskCommands } from "./examples/search-and-commands/desk-commands";
import { LibrarySearch } from "./examples/search-and-commands/library-search.component";
import { StationFinder } from "./examples/search-and-commands/station-finder";
import { LanguagePicker } from "./examples/searchable-selection/language-picker.component";
import { LockedDestination } from "./examples/searchable-selection/locked-destination";
import { ReadingFilter } from "./examples/searchable-selection/reading-filter";
import { StationSearch } from "./examples/searchable-selection/station-search.component";
import { NightLight } from "./examples/settings/night-light";
import { StationSettings } from "./examples/settings/station-settings.component";
import { ArticleLink } from "./examples/sharing/article-link.component";
import { FilmLinks } from "./examples/sharing/film-links.component";
import { HelpLink } from "./examples/sharing/help-link";
import { HarbourLetter } from "./examples/short-forms/harbour-letter";
import { WatchInvitation } from "./examples/short-forms/watch-invitation.component";
import { DeskApp } from "./examples/sign-in/desk-app";
import { DeskBackups } from "./examples/sign-in/desk-backups";
import { DeskCodes } from "./examples/sign-in/desk-codes";
import { FirstPassword } from "./examples/sign-in/first-password";
import { GateCode } from "./examples/sign-in/gate-code";
import { HarbourDesk } from "./examples/sign-in/harbour-desk.component";
import { HarbourHeader } from "./examples/site-header/harbour-header";
import { HarbourSite } from "./examples/site-header/harbour-site.component";
import { ReportDesk } from "./examples/table-selection/report-desk.component";
import { ReportTicks } from "./examples/table-selection/report-ticks";
import { StationTray } from "./examples/table-selection/station-tray";
import { ChapterTabs } from "./examples/tabs/chapter-tabs";
import { StationViews } from "./examples/tabs/station-views.component";
import { TicketTabs } from "./examples/tabs/ticket-tabs.component";
import { FilmKeywords } from "./examples/tag-field/film-keywords.component";
import { FilmTags } from "./examples/tag-field/film-tags";
import { GuestList } from "./examples/tag-field/guest-list";
import { HighWater } from "./examples/time-connection/high-water";
import { LastReading } from "./examples/time-connection/last-reading";
import { StationLink } from "./examples/time-connection/station-link.component";
import { ColdStore } from "./examples/trends/cold-store";
import { CopyDays } from "./examples/trends/copy-days";
import { GatewayHistory } from "./examples/trends/gateway-history.component";
import { LoadLines } from "./examples/trends/load-lines";
import { QueueDepth } from "./examples/trends/queue-depth";
import { LibraryUpload } from "./examples/uploads/library-upload.component";
import { PictureUpload } from "./examples/uploads/picture-upload";
import { BasinLesson } from "./examples/video/basin-lesson.component";
import { EveningCrest } from "./examples/video/evening-crest";
import { PreviewGate } from "./examples/video/preview-gate";
import { TideStudio } from "./examples/video/tide-studio.component";
import { NewerOlder } from "./examples/words/newer-older";
import { TwoLanguages } from "./examples/words/two-languages.component";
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
    EveningAtThePier,
    PierKeep,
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
    AccountPassword,
    BookingForm,
  ],
  templateUrl: "./fields.html",
  host: { class: "jsy-manual" },
})
export class Fields {}

@Component({
  imports: [RouterLink, GuideExample, PrintCopies, GuideImplementation],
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
    RouterLink,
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
    ReadingFilter,
  ],
  templateUrl: "./searchable-selection.html",
  host: { class: "jsy-manual" },
})
export class SearchableSelection {}

@Component({
  imports: [GuideImports, FilmKeywords, GuideExample, GuideImplementation, FilmTags, GuestList],
  templateUrl: "./tag-field.html",
  host: { class: "jsy-manual" },
})
export class TagField {}

@Component({
  imports: [
    RouterLink,
    GuideImports,
    GuideExample,
    GuideImplementation,
    NewsEditor,
    PierNotice,
    PostcardWriter,
  ],
  templateUrl: "./editor.html",
  host: { class: "jsy-manual" },
})
export class TextEditor {}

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
    OpenTime,
    DeliveryHours,
  ],
  templateUrl: "./date-time.html",
  host: { class: "jsy-manual" },
})
export class DateTime {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, LogPeriod, PublicationDay, TideMonth],
  templateUrl: "./calendar.html",
  host: { class: "jsy-manual" },
})
export class Calendar {}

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
    StoredPapers,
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
  imports: [GuideImports, FolderCopies, GuideExample, GuideImplementation, StationList],
  templateUrl: "./panel-layout.html",
  host: { class: "jsy-manual" },
})
export class PanelLayout {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, SurveyDesk, TideReadings],
  templateUrl: "./list-details.html",
  host: { class: "jsy-manual" },
})
export class ListDetails {}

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
  imports: [
    RouterLink,
    GuideImports,
    GuideExample,
    GuideImplementation,
    DigestReview,
    ReportSchedule,
  ],
  templateUrl: "./review.html",
  host: { class: "jsy-manual" },
})
export class Review {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, AcceptCopy, ArchiveResults],
  templateUrl: "./outcomes.html",
  host: { class: "jsy-manual" },
})
export class Outcomes {}

@Component({
  imports: [
    RouterLink,
    GuideImports,
    GuideExample,
    GuideImplementation,
    PauseAlerts,
    StationRollout,
  ],
  templateUrl: "./batch.html",
  host: { class: "jsy-manual" },
})
export class BatchChanges {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    BuildLog,
    QualityLog,
    BusyRouter,
    GatewayLog,
    TransferMonitor,
  ],
  templateUrl: "./live-logs.html",
  host: { class: "jsy-manual" },
})
export class LiveActivity {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, StationHistory, WarningHistory],
  templateUrl: "./history.html",
  host: { class: "jsy-manual" },
})
export class ChangeHistory {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, PierCopy, StationCopies],
  templateUrl: "./running-work.html",
  host: { class: "jsy-manual" },
})
export class RunningWork {}

@Component({
  imports: [RouterLink, GuideImports, GuideExample, GuideImplementation, EditionNotes, KitHandbook],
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
    FreeSpace,
    PortCounters,
    HostMeters,
    GatewayMonitor,
  ],
  templateUrl: "./metrics.html",
  host: { class: "jsy-manual" },
})
export class Metrics {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    QueueDepth,
    ColdStore,
    GatewayHistory,
    LoadLines,
    CopyDays,
  ],
  templateUrl: "./trends.html",
  host: { class: "jsy-manual" },
})
export class Trends {}

@Component({
  imports: [
    RouterLink,
    GuideImports,
    GuideExample,
    GuideImplementation,
    LockPassages,
    FerryTrafficView,
    CrewChanges,
    RainByStation,
    DiskUse,
  ],
  templateUrl: "./charts.html",
  host: { class: "jsy-manual" },
})
export class Charts {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, BackupCheck, DocumentReview],
  templateUrl: "./inspection.html",
  host: { class: "jsy-manual" },
})
export class Inspection {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    StationAddress,
    CommandSample,
    SamplePair,
    ManualCopy,
  ],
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
    RouterLink,
    HarbourArchivePage,
    PierPictures,
  ],
  templateUrl: "./picture-grid.html",
  host: { class: "jsy-manual" },
})
export class PictureGrid {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    RouterLink,
    StationNotes,
    StationSteps,
  ],
  templateUrl: "./picture-spots.html",
  host: { class: "jsy-manual" },
})
export class PictureSpots {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    BasinLesson,
    EveningCrest,
    JsyPlaybackGroup,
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
    JsyPlaybackGroup,
    StudyPair,
    TidalCinema,
  ],
  templateUrl: "./queue.html",
  host: { class: "jsy-manual" },
})
export class Queue {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, SaveHint, DatumNote, ChartTools],
  templateUrl: "./hints.html",
  host: { class: "jsy-manual" },
})
export class Hints {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    DeleteDraft,
    ArchiveReport,
    RetireStations,
  ],
  templateUrl: "./confirm.html",
  host: { class: "jsy-manual" },
})
export class ConfirmMessages {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    WindReadings,
    EveryState,
    ReportSearch,
  ],
  templateUrl: "./data-states.html",
  host: { class: "jsy-manual" },
})
export class DataStates {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, HarbourLead, RoundTeam],
  templateUrl: "./people.html",
  host: { class: "jsy-manual" },
})
export class People {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    PierPicture,
    CoastPictures,
    TidePictures,
    RouterLink,
  ],
  templateUrl: "./picture.html",
  host: { class: "jsy-manual" },
})
export class Picture {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    LastReading,
    HighWater,
    StationLink,
    RouterLink,
  ],
  templateUrl: "./time-connection.html",
  host: { class: "jsy-manual" },
})
export class TimeConnection {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, NewerOlder, RouterLink, TwoLanguages],
  templateUrl: "./words.html",
  host: { class: "jsy-manual" },
})
export class Words {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, RouterLink, StationHealth, TwoPlaces],
  templateUrl: "./formats.html",
  host: { class: "jsy-manual" },
})
export class Formats {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    DarkReading,
    ReaderSettings,
    RouterLink,
  ],
  templateUrl: "./preferences.html",
  host: { class: "jsy-manual" },
})
export class PreferencesPage {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    StationName,
    FieldNote,
    StationReport,
    RadioSettings,
  ],
  templateUrl: "./form-session.html",
  host: { class: "jsy-manual" },
})
export class FormSession {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, ReadingsWay, RouterLink, TourPlan],
  templateUrl: "./described-forms.html",
  host: { class: "jsy-manual" },
})
export class DescribedForms {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    NightLight,
    RouterLink,
    StationSettings,
  ],
  templateUrl: "./settings.html",
  host: { class: "jsy-manual" },
})
export class Settings {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    ArchivePages,
    RowsPerPage,
    ReportList,
    RouterLink,
  ],
  templateUrl: "./pagination.html",
  host: { class: "jsy-manual" },
})
export class Pagination {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, ReportHead, RouterLink],
  templateUrl: "./navigation.html",
  host: { class: "jsy-manual" },
})
export class Navigation {}

@Component({
  imports: [RouterLink],
  templateUrl: "./choose.html",
  host: { class: "jsy-manual" },
})
export class Choose {}

@Component({
  imports: [RouterLink],
  templateUrl: "./your-part.html",
  host: { class: "jsy-manual" },
})
export class YourPart {}

@Component({
  templateUrl: "./testing.html",
  host: { class: "jsy-manual" },
})
export class Testing {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    StationFinder,
    DeskCommands,
    LibrarySearch,
  ],
  templateUrl: "./search-and-commands.html",
  host: { class: "jsy-manual" },
})
export class SearchAndCommands {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, FilmFilter, LibraryFilters],
  templateUrl: "./filters.html",
  host: { class: "jsy-manual" },
})
export class Filters {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, WordList, HarbourLog],
  templateUrl: "./load-more.html",
  host: { class: "jsy-manual" },
})
export class LoadMore {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, TideTable, CrossingLog],
  templateUrl: "./long-table.html",
  host: { class: "jsy-manual" },
})
export class LongTable {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, ReportTicks, StationTray, ReportDesk],
  templateUrl: "./table-selection.html",
  host: { class: "jsy-manual" },
})
export class TableSelection {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, HarbourHeader, HarbourSite],
  templateUrl: "./site-header.html",
  host: { class: "jsy-manual" },
})
export class SiteHeader {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, QuayFilm, HarbourJournal],
  templateUrl: "./consent.html",
  host: { class: "jsy-manual" },
})
export class Consent {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, HarbourLetter, WatchInvitation],
  templateUrl: "./short-forms.html",
  host: { class: "jsy-manual" },
})
export class ShortForms {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    DeskApp,
    DeskBackups,
    DeskCodes,
    FirstPassword,
    GateCode,
    HarbourDesk,
  ],
  templateUrl: "./sign-in.html",
  host: { class: "jsy-manual" },
})
export class SignIn {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, DeskBell, WatchInbox],
  templateUrl: "./inbox.html",
  host: { class: "jsy-manual" },
})
export class Inbox {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    TideComments,
    VisitorNote,
    ArticleComments,
  ],
  templateUrl: "./comments.html",
  host: { class: "jsy-manual" },
})
export class Comments {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, PictureUpload, LibraryUpload],
  templateUrl: "./uploads.html",
  host: { class: "jsy-manual" },
})
export class Uploads {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, NightWatch, HarbourProgramme],
  templateUrl: "./live-events.html",
  host: { class: "jsy-manual" },
})
export class LiveEvents {}

@Component({
  imports: [GuideImports, GuideExample, GuideImplementation, FilmCard, StationFilms],
  templateUrl: "./previews.html",
  host: { class: "jsy-manual" },
})
export class Previews {}

@Component({
  imports: [
    GuideImports,
    GuideExample,
    GuideImplementation,
    FilmEvening,
    JsyPlaybackGroup,
    ShortFilm,
  ],
  templateUrl: "./embeds.html",
  host: { class: "jsy-manual" },
})
export class Embeds {}

@Component({
  imports: [
    RouterLink,
    GuideImports,
    GuideExample,
    GuideImplementation,
    HarbourOffice,
    StationFrame,
    WatchFrame,
  ],
  templateUrl: "./app-shell.html",
  host: { class: "jsy-manual" },
})
export class AppShell {}
