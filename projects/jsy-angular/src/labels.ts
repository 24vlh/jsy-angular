import {
  computed,
  type EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  type Signal,
} from "@angular/core";

/** The words of every control in one place. A control keeps its English words beside its code. */
export interface JsyFormatLabels {
  /** Stands where a time or a number would be. */
  readonly unknown: string;
}

export interface JsyLabels {
  readonly formats: JsyFormatLabels;
  readonly copy: JsyCopyLabels;
  readonly menu: JsyMenuLabels;
  readonly appMenu: JsyAppMenuLabels;
  readonly breadcrumbs: JsyBreadcrumbsLabels;
  readonly appearance: JsyAppearanceLabels;
  readonly segmented: JsySegmentedLabels;
  readonly notify: JsyNotifyLabels;
  readonly confirm: JsyConfirmLabels;
  readonly connection: JsyConnectionLabels;
  readonly field: JsyFieldLabels;
  readonly quantity: JsyQuantityLabels;
  readonly dateTime: JsyDateTimeLabels;
  readonly calendar: JsyCalendarLabels;
  readonly searchSelect: JsySearchSelectLabels;
  readonly multiSelect: JsyMultiSelectLabels;
  readonly tagField: JsyTagFieldLabels;
  readonly fileChooser: JsyFileChooserLabels;
  readonly formSession: JsyFormSessionLabels;
  readonly editor: JsyEditorLabels;
  readonly setting: JsySettingLabels;
  readonly describedForm: JsyDescribedFormLabels;
  readonly results: JsyResultLabels;
  readonly longTable: JsyLongTableLabels;
  readonly state: JsyStateLabels;
  readonly sidePanel: JsySidePanelLabels;
  readonly listDetails: JsyListDetailsLabels;
  readonly selection: JsySelectionLabels;
  readonly carousel: JsyCarouselLabels;
  readonly queue: JsyQueueLabels;
  readonly comparedPictures: JsyComparedPicturesLabels;
  readonly image: JsyImageLabels;
  readonly pictureGrid: JsyPictureGridLabels;
  readonly player: JsyPlayerLabels;
  readonly code: JsyCodeLabels;
  readonly codeFiles: JsyCodeFilesLabels;
  readonly review: JsyReviewLabels;
  readonly trend: JsyTrendLabels;
  readonly charts: JsyChartLabels;
  readonly metric: JsyMetricLabels;
  readonly days: JsyDaysLabels;
  readonly log: JsyLogLabels;
  readonly activity: JsyActivityLabels;
  readonly inspection: JsyInspectionLabels;
  readonly outcomes: JsyOutcomeLabels;
  readonly job: JsyJobLabels;
  readonly sharing: JsySharingLabels;
  readonly reorder: JsyReorderLabels;
  readonly developer: JsyDeveloperLabels;
  readonly bookmarks: JsyBookmarkLabels;
  readonly recall: JsyRecallLabels;
  readonly reading: JsyReadingLabels;
  readonly search: JsySearchLabels;
  readonly commands: JsyCommandLabels;
  readonly filters: JsyFilterLabels;
  readonly loadMore: JsyLoadMoreLabels;
  readonly bulk: JsyBulkLabels;
  readonly siteHeader: JsySiteHeaderLabels;
  readonly navigation: JsyNavigationLabels;
  readonly consent: JsyConsentLabels;
  readonly consentGate: JsyConsentGateLabels;
  readonly shortForm: JsyShortFormLabels;
  readonly passwords: JsyPasswordLabels;
  readonly proof: JsyProofLabels;
  readonly recoveryCodes: JsyRecoveryCodesLabels;
  readonly codeApp: JsyCodeAppLabels;
  readonly codeEntry: JsyCodeEntryLabels;
  readonly passkey: JsyPasskeyLabels;
  readonly inbox: JsyInboxLabels;
  readonly comments: JsyCommentLabels;
  readonly composer: JsyComposerLabels;
  readonly uploads: JsyUploadLabels;
  readonly live: JsyLiveLabels;
  readonly preview: JsyPreviewLabels;
  readonly question: JsyQuestionLabels;
  readonly embed: JsyEmbedLabels;
}

export interface JsyCopyLabels {
  readonly copied: string;
  /** Shown when the browser refuses and the value is selected instead. */
  readonly manual: string;
}

export interface JsyMenuLabels {
  readonly back: string;
}

export interface JsyNotifyLabels {
  readonly region: string;
  readonly dismiss: string;
}

export interface JsyConfirmLabels {
  readonly confirm: string;
  readonly cancel: string;
  readonly type: (phrase: string) => string;
  readonly failed: string;
}

export interface JsyConnectionLabels {
  readonly offline: string;
  readonly offlineDetail: string;
  readonly online: string;
  readonly retry: string;
  readonly retryIn: (seconds: number) => string;
  readonly retrying: string;
}

export interface JsyFieldLabels {
  readonly optional: string;
  readonly count: (used: number, limit: number) => string;
  readonly required: string;
  readonly min: (limit: string) => string;
  readonly max: (limit: string) => string;
  readonly minLength: (limit: number) => string;
  readonly maxLength: (limit: number) => string;
  readonly email: string;
  readonly number: string;
  /** Only a whole number fits. */
  readonly whole: string;
  readonly step: string;
  /** Any other rule that gives no message of its own. */
  readonly invalid: string;
}

export interface JsyQuantityLabels {
  readonly decrease: (name: string) => string;
  readonly increase: (name: string) => string;
}

export interface JsyDateTimeLabels {
  readonly date: string;
  readonly time: string;
  readonly incomplete: string;
  /** Stands at the time where it may stay open. */
  readonly open: string;
  /** There is a time and no day. */
  readonly dateMissing: string;
  /** Someone began to type a time that may also stay open. */
  readonly timeUnfinished: string;
  /** The hours that hold on every day. One of the two can be missing. */
  readonly hours: (from: string | null, to: string | null) => string;
  readonly earliest: (limit: string) => string;
  readonly latest: (limit: string) => string;
}

/** The month, the field for a day and the field for a period. A day is written in the language of the page. */
export interface JsyCalendarLabels {
  readonly previous: string;
  readonly next: string;
  /** The button of a period. */
  readonly open: string;
  /** The name of the button inside the field for a day. */
  readonly pick: (label: string) => string;
  readonly done: string;
  /** What to do, and the name of the panel. */
  readonly day: string;
  readonly days: string;
  readonly first: string;
  readonly last: string;
  readonly chooseFirst: string;
  readonly chooseLast: string;
  readonly period: (from: string, to: string, days: number) => string;
  /** A day and what stands about it, such as "24 March 2027: Closed for repairs". */
  readonly about: (day: string, words: string) => string;
  readonly earliest: (limit: string) => string;
  readonly latest: (limit: string) => string;
  readonly unfinished: string;
  readonly incomplete: string;
  readonly order: string;
  /** The name of the list with the next five. */
  readonly ready: string;
  readonly today: string;
  readonly last7: string;
  readonly last30: string;
  readonly thisMonth: string;
  readonly lastMonth: string;
}

export interface JsySearchSelectLabels {
  readonly browse: string;
  readonly clear: string;
  readonly loading: string;
  readonly count: (results: number) => string;
  readonly none: string;
  readonly failed: string;
}

export interface JsyMultiSelectLabels extends JsySearchSelectLabels {
  /** Names the chosen options behind the field. */
  readonly chosen: (label: string) => string;
  readonly remove: (option: string) => string;
  readonly added: (option: string) => string;
  readonly removed: (option: string) => string;
  /** Shown in the open list when no further option fits. */
  readonly full: (limit: number) => string;
}

export interface JsyTagFieldLabels
  extends Pick<JsySearchSelectLabels, "loading" | "count" | "none" | "failed"> {
  /** Names the values in the field. */
  readonly chosen: (label: string) => string;
  /** The line in the list for a value that is not known yet. */
  readonly add: (tag: string) => string;
  readonly remove: (tag: string) => string;
  readonly added: (tags: readonly string[]) => string;
  readonly removed: (tag: string) => string;
  readonly again: (tags: readonly string[]) => string;
  /** Several values do not fit for the same reason, which comes from the application. */
  readonly refused: (tags: readonly string[], why: string) => string;
  readonly full: (limit: number) => string;
  readonly fewest: (limit: number) => string;
}

export interface JsyEditorLabels {
  /** The name of the row of tools. */
  readonly tools: string;
  readonly heading: string;
  readonly bold: string;
  readonly italic: string;
  readonly bullets: string;
  readonly numbers: string;
  readonly quote: string;
  readonly link: string;
  readonly picture: string;
  readonly code: string;
  /** A tool with its keys, such as "Bold (Ctrl B)". */
  readonly withKeys: (tool: string, keys: string) => string;
  readonly preview: string;
  readonly fill: string;
  readonly leave: string;
  /** The number as text, such as "1,208", and as it is. */
  readonly words: (text: string, count: number) => string;
  readonly minutes: (text: string, count: number) => string;
  readonly used: (used: string, limit: string) => string;
  readonly over: (text: string, count: number) => string;
  readonly linkTitle: string;
  readonly pictureTitle: string;
  /** The words that a reader presses. */
  readonly linkWords: string;
  readonly address: string;
  readonly wrongAddress: string;
  /** What someone would see in the picture. */
  readonly description: string;
  readonly descriptionHint: string;
  readonly insert: string;
  readonly cancel: string;
}

export interface JsyFileChooserLabels {
  readonly choose: string;
  readonly drop: string;
  readonly remove: (name: string) => string;
  /** The size is null when nobody knows the size of a stored file. */
  readonly count: (files: number, size: string | null) => string;
  /** Stands beside the size of a file that the record already has. */
  readonly stored: string;
  /** A new file does not fit, and the earlier one stays. */
  readonly refused: (name: string, reason: string) => string;
  readonly tooLarge: (limit: string) => string;
  readonly wrongType: string;
  readonly tooMany: (limit: number) => string;
}

export interface JsyDescribedFormLabels {
  /** Stands in a question without a single option to choose. */
  readonly none: string;
}

export interface JsySettingLabels {
  readonly saving: string;
  /** The answer takes longer than usual, and nobody knows yet whether the change counts. */
  readonly late: string;
  /** The change was refused, and the application gave no reason. */
  readonly refused: string;
}

export interface JsyFormSessionLabels {
  readonly problems: (count: number) => string;
  readonly unchanged: string;
  readonly changed: string;
  readonly saving: string;
  readonly saved: string;
  readonly failed: string;
  readonly offline: string;
  readonly conflict: string;
  readonly restored: string;
  readonly save: string;
  readonly retry: string;
  readonly discard: string;
  readonly keepMine: string;
  readonly useTheirs: string;
  readonly leaveTitle: string;
  readonly leaveMessage: string;
  readonly leave: string;
  readonly stay: string;
}

export interface JsyCarouselLabels {
  readonly list: string;
  readonly previous: string;
  readonly next: string;
  readonly position: (range: {
    readonly first: number;
    readonly last: number;
    readonly total: number;
  }) => string;
}

export interface JsyQueueLabels {
  readonly title: string;
  readonly chapters: string;
  readonly findCurrent: string;
  readonly position: (index: number, total: number) => string;
  readonly earlier: string;
  readonly later: string;
  readonly loading: string;
  readonly failed: string;
  readonly retryEarlier: string;
  readonly retryLater: string;
  readonly cancel: string;
}

export interface JsyImageLabels {
  readonly title: string;
  readonly enlarge: (title: string) => string;
  readonly position: (number: number, total: number) => string;
  readonly previous: string;
  readonly next: string;
  readonly close: string;
  readonly detail: string;
  readonly fit: string;
  readonly loading: string;
  readonly unavailable: string;
  readonly retry: string;
}

export interface JsyPlayerLabels {
  readonly loading: string;
  readonly ready: string;
  readonly playing: string;
  readonly paused: string;
  readonly ended: string;
  readonly blocked: string;
  readonly failed: string;
  readonly live: string;
  /** The name of the picture that starts the film. The length is spoken, such as "3 minutes". */
  readonly enable: (title: string, length: string) => string;
  readonly play: string;
  readonly retry: string;
  readonly download: string;
  readonly transcript: string;
  readonly seek: (time: string) => string;
  readonly noCaptions: string;
}

export interface JsyEmbedLabels {
  /** The name of the picture that starts the film. The length is spoken, such as "3 minutes". */
  readonly enable: (title: string, site: string, length: string) => string;
  /** The words on the button when the title lies on the picture. */
  readonly play: string;
  /** The name of the player that the other site sends. */
  readonly player: (title: string, site: string) => string;
  readonly loading: string;
  readonly ready: string;
  /** Who sends the film and what that site learns, before and after a stored consent. */
  readonly source: (site: string, allowed: boolean) => string;
  readonly watch: (site: string) => string;
  readonly always: (site: string) => string;
  readonly blocked: string;
  readonly blockedReason: (site: string) => string;
  readonly retry: string;
  readonly missing: string;
  readonly missingReason: (site: string) => string;
}

export interface JsyCodeLabels {
  readonly wrap: string;
  readonly copy: string;
  readonly copyName: (filename: string) => string;
  readonly copied: (filename: string) => string;
  readonly manual: string;
}

export interface JsyCodeFilesLabels extends JsyCodeLabels {
  readonly files: string;
  readonly empty: string;
}

export interface JsyReviewLabels {
  readonly open: string;
  readonly title: string;
  readonly cancel: string;
  readonly confirm: string;
  readonly inspect: string;
  readonly current: string;
  readonly proposed: string;
  readonly stale: string;
  readonly denied: string;
  readonly expired: string;
  readonly type: (phrase: string) => string;
}

export interface JsyTrendLabels {
  readonly inspect: string;
  readonly time: string;
  readonly table: string;
  readonly missing: string;
  readonly empty: string;
  readonly preview: string;
  /** The chosen time left the period. */
  readonly expired: (time: string) => string;
  readonly earlier: string;
  readonly later: string;
}

/** For pictures of numbers: `jsy-chart`, `jsy-bars` and `jsy-shares`. */
export interface JsyChartLabels {
  /** The name of the slider over the picture. */
  readonly inspect: (heading: string) => string;
  /** Heads the first column of a table, when you name none. */
  readonly period: string;
  readonly name: string;
  readonly value: string;
  readonly share: string;
  readonly total: string;
  /** Head the two sides of bars, when one of them is negative. */
  readonly below: string;
  readonly above: string;
  readonly table: string;
  readonly missing: string;
  readonly empty: string;
  /** Someone took every series out of the picture. */
  readonly none: string;
  /** In place of the shares, when a part has no value. */
  readonly unknown: string;
  /** All series or parts that are not drawn one by one. */
  readonly others: (count: number) => string;
  readonly choose: (drawn: number, all: number) => string;
  readonly most: (count: number) => string;
}

export interface JsyMetricLabels {
  readonly stale: string;
  readonly missing: string;
  /** The value is old or missing and nobody said why. */
  readonly unexplained: string;
  readonly refresh: string;
  readonly refreshing: string;
  readonly inspect: string;
}

export interface JsyDaysLabels {
  readonly summary: (days: { readonly good: number; readonly total: number }) => string;
}

/** What stands at the beginning of a saved log. */
export interface JsyLogFileAbout {
  readonly name: string;
  /** The first and the last line, as moments with their distance from UTC when the lines have them. */
  readonly from: string;
  readonly to: string;
  /** The zone of the times. Missing when the application gave only texts and no zone. */
  readonly timeZone?: string;
  readonly lines: number;
  /** All lines that are kept, also those that a filter hides. */
  readonly kept: number;
  /** Earlier lines that are no longer kept. */
  readonly expired: number;
}

/** The words of a search inside a long list. */
export interface JsyRowFindLabels {
  /** Names the field and stands in it while it is empty. */
  readonly search: string;
  readonly clearSearch: string;
  readonly previousMatch: string;
  readonly nextMatch: string;
  /** `at` is the place of the current match, from 1, or 0 while nobody has gone to one. */
  readonly matches: (at: number, total: number) => string;
}

export interface JsyLongTableLabels extends JsyRowFindLabels {
  /** The rows that can be read now, from 1. `first` is 0 while nobody knows. */
  readonly rows: (range: {
    readonly first: number;
    readonly last: number;
    readonly total: number;
  }) => string;
}

export interface JsyLogLabels extends JsyRowFindLabels {
  readonly region: string;
  readonly pause: string;
  readonly resume: string;
  /** Follow again while lines are ticked. */
  readonly resumeAndClear: string;
  readonly following: string;
  readonly paused: (newEntries: number) => string;
  readonly expired: (expiredEntries: number) => string;
  readonly empty: string;
  readonly select: (line: { readonly source: string; readonly message: string }) => string;
  readonly review: (count: number, hidden: number) => string;
  readonly clear: string;
  readonly save: string;
  /** Only the lines that the filter of the application lets through. */
  readonly saveShown: string;
  /** The beginning of a saved file. Each line of it gets a # in front. */
  readonly file: (about: JsyLogFileAbout) => string;
}

export interface JsyActivityLabels {
  /** The name when nobody knows who it was. */
  readonly unknown: string;
  /** Stands in brackets after the name of a program. */
  readonly program: string;
  /** Opens the changes of an entry that has more than two. */
  readonly changes: (count: number) => string;
  /** In place of a secret value. */
  readonly secret: string;
  readonly added: string;
  readonly removed: string;
  /** Neither the value before nor the one after is known. */
  readonly changed: string;
  /** In place of a value that has no letters. */
  readonly blank: string;
  /** The heading over entries whose time cannot be read. */
  readonly undated: string;
  readonly none: string;
  readonly fresh: (count: number) => string;
  readonly earlier: string;
  readonly failed: string;
}

export interface JsyInspectionLabels {
  readonly list: string;
  readonly detail: string;
  readonly back: string;
  readonly previous: string;
  readonly next: string;
  readonly empty: string;
  /** There is no report about this revision. */
  readonly missing: string;
  /** The report that came is about another document or revision, so it does not show. */
  readonly foreign: string;
  /** There is no report and nobody said why. */
  readonly unexplained: string;
  readonly evidence: string;
  readonly help: string;
  readonly close: string;
}

export interface JsyOutcomeLabels {
  readonly list: string;
  readonly inspect: string;
  readonly acknowledge: string;
  readonly select: string;
  readonly retry: string;
}

export interface JsyJobLabels {
  readonly waiting: string;
  readonly running: string;
  readonly noAnswer: string;
  readonly stopping: string;
  readonly done: string;
  readonly stopped: string;
  readonly partly: string;
  readonly failed: string;
  readonly unknown: string;
  readonly unfinished: string;
  /** A step that an ended job never came to. */
  readonly notReached: string;
  /** The server is silent about a job that runs. */
  readonly quiet: string;
  /** The page cannot reach the server. */
  readonly lost: string;
  readonly after: (title: string) => string;
  readonly of: (done: string, total: string) => string;
  readonly left: (time: string) => string;
  readonly soon: string;
  readonly soFar: (time: string) => string;
  readonly took: (time: string) => string;
  readonly step: (number: number, total: number, title: string) => string;
  readonly retry: string;
  readonly restart: string;
  readonly continue: string;
  /** The stop button of a job that waits. */
  readonly takeBack: string;
  /** The short stop button of a row. */
  readonly stop: string;
  readonly refused: string;
  /** Names the list in the header. */
  readonly list: string;
  readonly count: (running: number) => string;
}

export interface JsySharingLabels {
  readonly scope: string;
  readonly address: string;
  readonly unavailable: string;
  readonly copy: string;
  readonly copying: string;
  readonly copied: string;
  readonly manual: string;
  readonly share: string;
  readonly sharing: string;
  readonly handedOff: string;
  readonly failed: string;
}

export interface JsyReorderLabels {
  readonly fixed: string;
  readonly save: string;
  readonly cancel: string;
  readonly move: (item: string, direction: "up" | "down") => string;
  readonly position: (item: string, position: number, total: number) => string;
}

export interface JsyDeveloperLabels {
  readonly views: string;
  readonly navigation: string;
  readonly browse: string;
}

export interface JsyBookmarkLabels {
  readonly heading: string;
  readonly empty: string;
  readonly remove: string;
  readonly history: string;
  readonly historyEmpty: string;
  readonly remember: string;
  readonly clear: string;
}

export interface JsyQuestionLabels {
  readonly correct: string;
  readonly incorrect: string;
  /** Marks a right answer that nobody chose. */
  readonly missed: string;
  readonly instruction: (multiple: boolean) => string;
  readonly check: string;
  readonly checking: string;
  readonly reset: string;
  readonly unavailable: string;
}

export interface JsyRecallLabels {
  readonly reveal: string;
  readonly hide: string;
  /** A line under the question. Empty shows none. */
  readonly caption: string;
}

export interface JsyReadingLabels {
  readonly contents: string;
  readonly back: string;
  readonly position: (position: number, total: number) => string;
  readonly read: string;
  readonly progress: (count: number, total: number) => string;
  readonly save: string;
  readonly resume: string;
}

export interface JsyResultLabels {
  readonly range: (range: {
    readonly first: number;
    readonly last: number;
    readonly total: number;
  }) => string;
  readonly navigation: string;
  readonly page: (number: number) => string;
  readonly previous: string;
  readonly next: string;
  readonly pageSize: string;
  readonly loading: string;
  readonly failed: string;
  readonly retry: string;
  readonly cancel: string;
}

export interface JsyStateLabels {
  readonly loading: string;
  readonly refreshing: string;
  readonly ready: string;
  readonly stale: string;
  readonly staleDetail: string;
  readonly empty: string;
  readonly noMatch: string;
  readonly failed: string;
  readonly failedDetail: string;
  readonly offline: string;
  readonly offlineDetail: string;
  readonly noAccess: string;
  readonly retry: string;
}

export interface JsySidePanelLabels {
  readonly back: string;
  readonly close: string;
}

export interface JsyListDetailsLabels {
  /** The name of the line and of the slider. */
  readonly width: string;
  readonly usual: string;
  readonly hide: string;
  readonly show: string;
  /** Read aloud for the share of the list. */
  readonly percent: (share: number) => string;
}

export interface JsySelectionLabels {
  readonly selectShown: string;
  readonly clearHidden: string;
  readonly empty: string;
  readonly summary: (counts: { readonly checked: number; readonly hidden: number }) => string;
}

export interface JsySearchLabels {
  readonly clear: string;
  /** Below the header of a narrow window, where the search closes as well. */
  readonly leave: string;
  /** Names the list for a screen reader. */
  readonly list: string;
  readonly recent: string;
  readonly forget: string;
  readonly forgotten: string;
  readonly loading: string;
  readonly count: (results: number) => string;
  /** The last entry of a group that has more. */
  readonly all: (results: number) => string;
  /** The way to the page with all results. */
  readonly search: (query: string) => string;
  /** The same way when no suggestion fits. The page may know more than the suggestions do. */
  readonly searchOn: (query: string) => string;
  readonly none: (query: string) => string;
  readonly noneDetail: string;
  readonly failed: string;
  readonly failedDetail: string;
  readonly retry: string;
  /** What the keys do, below the list. */
  readonly choose: string;
  readonly open: string;
  readonly close: string;
}

export interface JsyCommandLabels {
  readonly title: string;
  readonly field: string;
  readonly placeholder: string;
  readonly close: string;
  /** The group of entries with an address and the group of all others. */
  readonly pages: string;
  readonly commands: string;
}

export interface JsyFilterLabels {
  readonly title: string;
  readonly any: string;
  readonly active: string;
  readonly remove: (choice: string) => string;
  readonly clear: string;
  readonly results: (total: number) => string;
  /** The button that closes the drawer. */
  readonly show: (total: number) => string;
  readonly close: string;
}

export interface JsyLoadMoreLabels {
  readonly more: string;
  readonly count: (shown: number, total: number) => string;
  readonly loading: string;
  readonly added: (added: number) => string;
  readonly failed: string;
  readonly retry: string;
}

export interface JsyBulkLabels {
  readonly row: (name: string) => string;
  readonly shown: string;
  readonly count: (selected: number) => string;
  readonly elsewhere: (count: number) => string;
  readonly every: (matches: number) => string;
  readonly clear: string;
  readonly none: string;
  readonly remove: (name: string) => string;
  /** The empty place in a tray. */
  readonly room: (places: number) => string;
}

export interface JsySiteHeaderLabels {
  readonly navigation: string;
  readonly menu: string;
  readonly closeMenu: string;
  readonly search: string;
  readonly searchField: string;
  readonly cancel: string;
}

export interface JsyNavigationLabels {
  /** The name of the bar while the next page loads. */
  readonly loading: string;
}

export interface JsyConsentLabels {
  readonly title: string;
  readonly message: string;
  readonly refuse: string;
  readonly accept: string;
  readonly choose: string;
  readonly purposes: string;
  readonly needed: string;
  readonly neededDetail: string;
  readonly save: string;
  readonly keep: string;
}

export interface JsyConsentGateLabels {
  readonly title: string;
  readonly allow: (purpose: string) => string;
}

export interface JsyShortFormLabels {
  readonly email: string;
  readonly send: string;
  readonly sending: string;
  readonly failed: string;
  readonly sentTitle: string;
  readonly sentMessage: (entry: string) => string;
  readonly alreadyTitle: string;
  readonly alreadyMessage: string;
  readonly doneTitle: string;
  readonly doneMessage: string;
  readonly again: string;
}

export interface JsyRecoveryCodesLabels {
  readonly title: string;
  readonly explain: string;
  readonly copy: string;
  readonly copied: string;
  readonly manual: string;
  readonly print: string;
  readonly save: string;
  /** The name of the saved file, with its ending. */
  readonly file: (application: string) => string;
  readonly saved: (file: string) => string;
  readonly kept: string;
  readonly leaveTitle: string;
  readonly leaveMessage: string;
  readonly leave: string;
  readonly stay: string;
}

export interface JsyCodeAppLabels {
  readonly explain: string;
  readonly scan: string;
  /** What a screen reader says for the picture. */
  readonly picture: string;
  readonly lost: string;
  readonly noCamera: string;
  readonly elsewhere: string;
  readonly open: string;
  readonly useKey: string;
  readonly copyKey: string;
  readonly code: string;
  readonly wrong: string;
  readonly expired: string;
  readonly expiredDetail: string;
  readonly renew: string;
}

export interface JsyProofLabels {
  readonly title: string;
  /** Goes on with the action. Name it, such as Delete. */
  readonly confirm: string;
  readonly cancel: string;
  readonly passkey: string;
  readonly or: string;
  readonly password: string;
  readonly code: string;
  readonly missing: string;
  readonly failed: string;
  /** What to do when the passkey did not work. */
  readonly otherWay: string;
}

export interface JsyPasswordLabels {
  readonly show: string;
  readonly length: (count: number) => string;
  readonly avoid: string;
  readonly common: string;
  readonly open: (rules: string) => string;
  readonly met: string;
  readonly suggest: string;
  readonly suggested: string;
  readonly copy: string;
  readonly copied: string;
  readonly manual: string;
}

export interface JsyCodeEntryLabels {
  readonly hint: (digits: number) => string;
  readonly resend: string;
  readonly resendIn: (seconds: number) => string;
}

export interface JsyPasskeyLabels {
  readonly start: string;
  readonly waiting: string;
  readonly waitingDetail: string;
  readonly stop: string;
  readonly cancelled: string;
  readonly cancelledDetail: string;
  readonly unknown: string;
  readonly unknownDetail: string;
  readonly exists: string;
  readonly existsDetail: string;
  readonly unsupported: string;
  readonly unsupportedDetail: string;
  readonly failed: string;
  readonly failedDetail: string;
}

export interface JsyInboxLabels {
  readonly title: string;
  /** The name of the bell. The number is "0" or "99+" at its ends. */
  readonly bell: (unread: string) => string;
  /** Said before an unread entry. */
  readonly unread: string;
  readonly readAll: string;
  readonly undo: string;
  readonly read: string;
  readonly unreadAgain: string;
  readonly show: string;
  readonly showAll: string;
  readonly showUnread: string;
  readonly none: string;
  readonly noneDetail: string;
  readonly noneUnread: string;
  readonly all: string;
  readonly arrived: (count: number, title: string) => string;
}

export interface JsyCommentLabels {
  readonly title: string;
  readonly write: string;
  readonly placeholder: string;
  readonly comment: string;
  readonly reply: string;
  readonly replyTo: (name: string) => string;
  readonly replies: (count: number) => string;
  readonly helpful: string;
  readonly more: (name: string) => string;
  readonly copyLink: string;
  readonly linkCopied: string;
  readonly edit: string;
  readonly editLabel: string;
  readonly save: string;
  readonly delete: string;
  readonly hide: string;
  readonly report: string;
  readonly edited: string;
  readonly waiting: string;
  readonly removed: string;
  readonly hidden: string;
  readonly unhide: string;
  readonly reported: string;
  readonly readAll: string;
  readonly readLess: string;
  readonly order: string;
  readonly older: string;
  readonly olderFailed: string;
  readonly published: string;
  readonly sentWaiting: string;
  readonly changed: string;
  readonly reportTitle: string;
  readonly reportQuestion: string;
  /** The usual reasons. The input "reasons" replaces them. */
  readonly unkind: string;
  readonly private: string;
  readonly spam: string;
  readonly reportNote: string;
  readonly reportSend: string;
  readonly cancel: string;
  readonly none: string;
}

export interface JsyComposerLabels {
  readonly send: string;
  readonly cancel: string;
  readonly count: (used: number, limit: number) => string;
  readonly over: (count: number) => string;
  readonly draft: string;
  readonly draftSaved: string;
  readonly sending: string;
  readonly failed: string;
  readonly failedDetail: string;
  readonly retry: string;
}

export interface JsyUploadLabels {
  readonly list: string;
  readonly all: string;
  readonly count: (done: number, wanted: number) => string;
  readonly left: (time: string) => string;
  readonly troubled: (files: number) => string;
  readonly idle: string;
  readonly cancelAll: string;
  readonly clear: string;
  readonly waiting: (size: string) => string;
  readonly starting: string;
  readonly sending: (sent: string, size: string) => string;
  readonly timeLeft: (time: string) => string;
  readonly done: (size: string) => string;
  /** Used when the application gives no reason. */
  readonly failed: (percent: number) => string;
  readonly cancelled: (percent: number) => string;
  readonly tooLarge: (limit: string) => string;
  readonly wrongType: string;
  readonly tooMany: (limit: number) => string;
  readonly empty: string;
  readonly again: string;
  readonly againAll: string;
  readonly againName: (name: string) => string;
  readonly cancelName: (name: string) => string;
  readonly removeName: (name: string) => string;
  readonly finished: (name: string) => string;
  readonly broken: (name: string) => string;
  readonly complete: string;
}

export interface JsyLiveLabels {
  readonly planned: string;
  readonly soon: string;
  readonly live: string;
  readonly ended: string;
  readonly recording: string;
  /** The number as text, such as "1,208", and as it is. */
  readonly watching: (text: string, count: number) => string;
  readonly waiting: (text: string, count: number) => string;
  readonly untilStart: string;
  readonly yourTime: (place: string) => string;
  readonly placeTime: (time: string, place: string) => string;
  readonly calendar: string;
  readonly enter: string;
  readonly watch: string;
  readonly watchRecording: string;
}

export interface JsyPreviewLabels {
  readonly film: (title: string) => string;
  readonly second: (title: string) => string;
}

/** Words for one language. Leave out what may stay English. */
export type JsyLabelSet = { readonly [Part in keyof JsyLabels]?: Partial<JsyLabels[Part]> };

const JSY_LABELS = new InjectionToken<() => JsyLabelSet>("JSY labels", {
  providedIn: "root",
  factory: () => () => ({}),
});

/**
 * Give every control its words. A function may read signals, so a new language appears at once.
 * It runs where inject() works.
 */
export function provideJsyLabels(
  labels: JsyLabelSet | (() => Signal<JsyLabelSet>),
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: JSY_LABELS,
      useFactory: () => (typeof labels === "function" ? labels() : () => labels),
    },
  ]);
}

/** English words, then the words of the application, then the words of this one control. */
export function mergeLabels<Words extends object>(
  ...sets: readonly (Partial<Words> | undefined)[]
): Words {
  const words: Record<string, unknown> = {};
  for (const set of sets) {
    for (const [name, word] of Object.entries(set ?? {})) {
      if (word !== undefined) words[name] = word;
    }
  }
  return words as Words;
}

export function injectLabels<Part extends keyof JsyLabels>(
  part: Part,
  english: JsyLabels[Part],
  own: () => Partial<JsyLabels[Part]> = () => ({}),
): Signal<JsyLabels[Part]> {
  const provided = inject(JSY_LABELS);
  return computed(() => mergeLabels<JsyLabels[Part]>(english, provided()[part], own()));
}

export interface JsyAppMenuLabels {
  /** The name of the menu. */
  readonly name: string;
  /** Shows the pages that have no room in the bar. */
  readonly more: string;
}

export interface JsyAppearanceLabels {
  /** The name of the button, with what is on. */
  readonly label: (now: string) => string;
  readonly system: string;
  readonly light: string;
  readonly dark: string;
  readonly contrast: string;
}

export interface JsyBreadcrumbsLabels {
  readonly name: string;
}

export interface JsySegmentedLabels {
  /** The first line of the list while nothing is chosen. */
  readonly choose: string;
  /** Why an option cannot be chosen now. */
  readonly reason: (option: string, why: string) => string;
}

export interface JsyComparedPicturesLabels {
  readonly form: string;
  readonly over: string;
  readonly beside: string;
  readonly turn: string;
  /** Which of the two shows while they take turns. */
  readonly which: string;
  readonly line: string;
  /** What a screen reader says for the line. */
  readonly share: (name: string, percent: number) => string;
  readonly failed: (name: string) => string;
}

export interface JsyPictureGridLabels {
  readonly select: (picture: string) => string;
  /** What a screen reader says for a chosen picture. */
  readonly chosen: string;
  readonly every: (count: number) => string;
  /** How the keys work, where something can be chosen. */
  readonly keys: string;
  readonly keysToOpen: string;
}
