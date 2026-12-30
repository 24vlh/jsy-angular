// Compiled, never run: the shortest use of the parts that every application needs.
import {
  injectRetry,
  JsyAvatars,
  JsyButton,
  JsyConfirm,
  JsyConnectionStatus,
  JsyCopy,
  JsyDialog,
  JsyDialogTitle,
  JsyFolded,
  JsyHint,
  JsyMainButtons,
  JsyMenuButton,
  JsyNotify,
  JsyPerson,
  JsyPopover,
  JsyPreferences,
  JsySecondButtons,
  JsySelection,
  JsyState,
  JsyTabs,
  JsyTime,
  provideJsyLabels,
  provideJsyMainButtons,
  provideJsyPreferences,
  resourceState,
} from "@24vlh/jsy-angular";
import {
  JsyConsentGate,
  JsyConsentNotice,
  JsyConsentOpen,
  JsyIfAllowed,
  provideJsyConsent,
} from "@24vlh/jsy-angular/consent";
import {
  type JsyAnswerRequest,
  JsyBookmarks,
  JsyQuestion,
  JsyReading,
  JsyReadingSection,
  JsyRecall,
  JsySaved,
  JsySharing,
} from "@24vlh/jsy-angular/content";
import {
  JsyPagination,
  JsyPanelLayout,
  JsyResultWindow,
  JsyScopedSelection,
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySidePanel,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { JsyCodeBlock, JsyCodeFiles, JsyDeveloper } from "@24vlh/jsy-angular/developer";
import {
  JsyCommandDialog,
  JsyFilterBar,
  type JsyFilters,
  JsyLoadMore,
  JsyOpenCommands,
  JsySearch,
  pageCommands,
  readFilters,
  writeFilters,
} from "@24vlh/jsy-angular/find";
import { JsyUploads, uploadQueue } from "@24vlh/jsy-angular/forms";
import {
  JsyCarousel,
  JsyCarouselItem,
  JsyEmbed,
  JsyImageFigure,
  JsyImageViewer,
  JsyPicture,
  type JsyPlayback,
  JsyPlaybackGroup,
  JsyPlayer,
  JsyProgrammeQueue,
} from "@24vlh/jsy-angular/media";
import {
  injectJobs,
  JsyDays,
  JsyInspection,
  type JsyJob,
  JsyJobList,
  JsyJobNext,
  JsyJobRow,
  JsyJobStop,
  JsyJobView,
  JsyLiveLog,
  JsyLogBuffer,
  JsyMeter,
  JsyMetric,
  JsyOutcomes,
  JsyReview,
  JsySparkline,
  JsyTrend,
} from "@24vlh/jsy-angular/operations";
import {
  JsyBell,
  type JsyCommentData,
  JsyComments,
  type JsyInboxEntry,
  type JsyInboxRead,
  JsyLiveEvent,
  JsyLiveLabel,
  JsyPreview,
  JsyPreviewFrame,
  JsyShortForm,
} from "@24vlh/jsy-angular/people";
import {
  JsyNewPassword,
  JsyOneTimeCode,
  JsyPasskeyButton,
  JsyPassword,
  signInWithPasskey,
  suggestPassword,
} from "@24vlh/jsy-angular/sign-in";
import {
  JsyRouteProgress,
  JsySiteHeader,
  JsySiteSearch,
  JsySiteSlot,
  pageHead,
  provideJsyNavigation,
} from "@24vlh/jsy-angular/site";
import {
  type ApplicationConfig,
  Component,
  computed,
  inject,
  resource,
  signal,
  viewChild,
} from "@angular/core";
import { provideRouter } from "@angular/router";

export const config: ApplicationConfig = {
  providers: [
    provideRouter([]),
    provideJsyNavigation(),
    provideJsyPreferences({ key: "harbour-display", defaults: { theme: "teal" } }),
    provideJsyConsent({ purposes: [{ id: "films", label: "Films" }] }),
    provideJsyLabels({ menu: { back: "Zurück" }, confirm: { cancel: "Abbrechen" } }),
    provideJsyMainButtons("neutral"),
  ],
};

interface Station {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: "test-use",
  imports: [
    JsyAvatars,
    JsyButton,
    JsyCommandDialog,
    JsyConnectionStatus,
    JsyCopy,
    JsyDialog,
    JsyFolded,
    JsyDialogTitle,
    JsyFilterBar,
    JsyHint,
    JsyLoadMore,
    JsyMainButtons,
    JsySecondButtons,
    JsyMenuButton,
    JsyOpenCommands,
    JsyPagination,
    JsyPanelLayout,
    JsyPerson,
    JsyPicture,
    JsyPopover,
    JsyResultWindow,
    JsyRouteProgress,
    JsyScopedSelection,
    JsySearch,
    JsySelectionBar,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
    JsySidePanel,
    JsySiteHeader,
    JsySiteSearch,
    JsySiteSlot,
    JsySort,
    JsyState,
    JsyTabs,
    JsyTime,
  ],
  template: `
    <div id="menu" popover jsyFolded #menu="jsyFolded">{{ menu.opened() }}</div>
    <jsy-route-progress/>
    <jsy-connection [retry]="retry"/>
    <button jsyButton type="button" jsyHint="Removes the file for everyone" (click)="remove()">Delete</button>
    <button jsyButton type="button" [jsyPopover]="note">What is a datum?</button>
    <ng-template #note><h3>Datum</h3><p>The level that heights start from.</p></ng-template>
    <span jsySecondButtons="glass"><button jsyButton type="button" ground="line">Keep</button></span>
    <section jsyMainButtons="neutral"><a jsyButton variant="primary" colour="app" href="/plans">See the plans</a></section>
    <jsy-copy value="192.0.2.1" label="Copy the address"/>
    <time jsyTime="2026-12-24T12:00:00Z"></time>
    <jsy-menu-button iconOnly label="Actions" [commands]="commands" (commandRequested)="run($event)"/>
    <jsy-tabs label="Station" keep="visited" [items]="tabs" [(activeId)]="tab">
      <ng-template let-item>{{ item.label }}</ng-template>
    </jsy-tabs>
    <dialog jsyDialog [(opened)]="open"><h2 jsyDialogTitle>Rename</h2></dialog>
    <jsy-state skeleton="table" [state]="stations.state()" (actionRequested)="data.reload()">
      <ng-template>
        <jsy-result-window label="Stations" [total]="312" [(page)]="page" [(sort)]="sort">
          <table class="jsy-table"><thead><tr><th jsySort="label">Name</th></tr></thead></table>
        </jsy-result-window>
        <jsy-scoped-selection label="Stations" [items]="stations.value() ?? []" [(selection)]="chosen"
          [(activeId)]="active"/>
      </ng-template>
    </jsy-state>
    <jsy-pagination [total]="312" [(page)]="page" [(pageSize)]="size" [pageSizes]="[25, 50, 100]"/>
    <jsy-panel-layout listLabel="Stations">
      <section jsySidePanel heading="North basin" [(opened)]="open"></section>
    </jsy-panel-layout>
    <jsy-person detail="Harbour lead" href="/people/nadia" [person]="{ name: 'Nadia Berg' }"/>
    <ul label="On this round" [jsyAvatars]="[{ name: 'Nadia Berg' }]"></ul>
    <jsy-picture priority src="/pier.jpg" alt="The pier" ratio="4/3"/>
    <header jsySiteHeader hideOnScroll [sections]="[{ label: 'Stations', href: '/stations' }]">
      <a href="/">Harbour</a>
      <button jsyButton type="button" jsySiteSlot="account">Nadia Berg</button>
      <ng-template jsySiteSearch>
        <jsy-search label="Search" action="/results" recent="site" [source]="find"/>
      </ng-template>
    </header>
    <button type="button" jsyOpenCommands>Go to</button>
    <jsy-command-dialog [options]="[{ id: 'stations', label: 'Stations', href: '/stations' }]"/>
    <jsy-filter-bar label="Filter" [total]="312" [groups]="groups" [(value)]="filters"/>
    <table [(jsySelection)]="chosen" #table="jsySelection">
      <tr><th jsySelectShown></th></tr>
      <tr><td jsySelectRow="1" label="North basin"></td></tr>
    </table>
    <section jsySelectionBar label="Selected" [shown]="table.ids()" [matches]="312" [(selection)]="chosen">
      <button jsyButton type="button" (click)="remove()">Delete</button>
    </section>
    <jsy-load-more [shown]="25" [total]="312" (requested)="data.reload()"/>
  `,
})
export class Use {
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  readonly preferences = inject(JsyPreferences);
  readonly commands = [
    { id: "open", label: "Open", href: "/stations/1" },
    { id: "wind", label: "Show wind", kind: "check", checked: true },
  ] as const;
  readonly tabs = [
    { id: "log", label: "Log", count: 3 },
    { id: "notes", label: "Notes" },
  ];
  readonly tab = signal<string | null>("log");
  readonly open = signal(false);
  readonly page = signal(1);
  readonly size = signal(25);
  readonly sort = signal<JsySortState | null>(null);
  readonly chosen = signal(JsySelection.none);
  readonly active = signal<string | null>(null);
  readonly data = resource({
    params: () => this.page(),
    loader: async (): Promise<readonly Station[]> => [],
  });
  readonly stations = resourceState(this.data);
  readonly retry = injectRetry(() => fetch("/status"));
  readonly find = async (query: string, signal: AbortSignal): Promise<readonly Station[]> =>
    (await fetch(`/find?q=${query}`, { signal })).json();
  readonly groups = [{ id: "kind", label: "Kind", choices: [{ value: "film", label: "Films" }] }];
  readonly filters = signal<JsyFilters>(readFilters("?kind=film", this.groups));
  readonly address = computed(() => writeFilters("", this.groups, this.filters()).toString());

  constructor() {
    pageHead(() => ({ title: "Stations", address: "/stations" }));
    this.preferences.change({ density: "compact" });
    pageCommands(() => [{ id: "print", label: "Print", run: () => print() }]);
  }

  run(command: string) {
    this.notify.show(command);
  }

  async remove() {
    const yes = await this.confirm.ask({
      title: "Delete the report?",
      message: "Nobody can read it afterwards.",
      tone: "negative",
      labels: { confirm: "Delete" },
      run: () => fetch("/report", { method: "DELETE" }),
    });
    if (yes)
      this.notify.show({ title: "Report deleted", action: { label: "Undo", run: () => {} } });
  }
}

@Component({
  selector: "test-people",
  imports: [
    JsyBell,
    JsyComments,
    JsyConsentGate,
    JsyConsentNotice,
    JsyConsentOpen,
    JsyIfAllowed,
    JsyLiveEvent,
    JsyLiveLabel,
    JsyNewPassword,
    JsyOneTimeCode,
    JsyPasskeyButton,
    JsyPassword,
    JsyPreview,
    JsyPreviewFrame,
    JsyShortForm,
    JsyUploads,
  ],
  template: `
    <jsy-bell [icon]="bell" [entries]="news()" (readChange)="read($event)"/>
    <jsy-consent-gate purpose="films"><ng-template><video src="/tide.webm"></video></ng-template></jsy-consent-gate>
    <p *jsyIfAllowed="'films'">Films are on.</p>
    <jsy-short-form label="The harbour letter" [send]="join"/>
    <jsy-passkey [run]="signIn"/>
    <jsy-new-password label="New password" suggest [(value)]="secret"/>
    <jsy-new-password label="New password" [suggest]="own" [(value)]="secret"/>
    <jsy-password label="Password" autocomplete="off" [(value)]="secret"/>
    <jsy-one-time-code label="Code from the message" [(value)]="code"/>
    <section [jsyComments]="comments()" [send]="write"></section>
    <jsy-live-event stateOnPicture picture="/pier.jpg" heading="Night watch" start="2027-01-16T19:00:00Z" end="2027-01-16T20:00:00Z"/>
    <jsy-live-label onPicture start="2027-01-16T19:00:00Z" end="2027-01-16T20:00:00Z"/>
    <article jsyPreview><div label="First light" film="/light.webm" jsyPreviewFrame="/light.jpg"></div></article>
    <jsy-uploads label="Add to the library" [queue]="files"/>
    <button jsyConsentOpen>Privacy choices</button>
    <section jsyConsentNotice></section>
  `,
})
export class People {
  readonly bell = { d: "M4 17h16", solid: false, surface: "" };
  readonly news = signal<readonly JsyInboxEntry[] | null>(null);
  readonly comments = signal<readonly JsyCommentData[]>([]);
  readonly secret = signal("");
  readonly own = () => suggestPassword(20);
  readonly code = signal("");
  readonly files = uploadQueue({
    accept: "image/*",
    send: async (file, { signal }) =>
      (await fetch("/files", { method: "POST", body: file, signal })).ok,
  });
  readonly join = async () => "sent" as const;
  readonly write = async () => "waiting";
  readonly signIn = async (stop: AbortSignal) => {
    const options = await (await fetch("/passkey/options", { signal: stop })).json();
    const answer = await signInWithPasskey(options, { signal: stop });
    const { ok } = await fetch("/passkey", { method: "POST", body: JSON.stringify(answer) });
    return ok ? "done" : "unknown";
  };

  read({ ids, read }: JsyInboxRead) {
    this.news.update(
      (news) =>
        news?.map((entry) => (ids.includes(entry.id) ? { ...entry, unread: !read } : entry)) ??
        null,
    );
  }
}

@Component({
  selector: "test-operations",
  imports: [
    JsyCodeBlock,
    JsyCodeFiles,
    JsyDays,
    JsyDeveloper,
    JsyInspection,
    JsyJobList,
    JsyJobNext,
    JsyJobRow,
    JsyJobStop,
    JsyJobView,
    JsyLiveLog,
    JsyMeter,
    JsyMetric,
    JsyOutcomes,
    JsyReview,
    JsySparkline,
    JsyTrend,
  ],
  template: `
    <jsy-metric label="Free space" unit="GB" [value]="1240.5"/>
    <meter jsyMeter label="Disk in use" max="256" warnAt="200" criticalAt="240" [value]="150"></meter>
    <jsy-sparkline [values]="[1, 4, null, 2]"/>
    <jsy-trend [snapshot]="{ title: 'Load', primary: 'Load', unit: '%', samples: [{ label: '10:00', value: 4 }] }"/>
    <jsy-days label="Copies" [days]="[{ date: '2026-05-12', text: 'Copied', tone: 'positive' }]"/>
    <jsy-live-log label="Transfer log" [snapshot]="log.snapshot()"/>
    <jsy-job-list [jobs]="jobs.all()" [stop]="stop"/>
    <div [jsyJobRow]="jobs.find('disk')">Copied today</div>
    <jsy-job-stop short [job]="jobs.find('disk')" [stop]="stop"/>
    @for (job of jobs.active(); track job.id) {
      <jsy-job-view [job]="job" [stop]="stop" [retry]="stop" [labels]="{ retry: 'Copy again' }">
        <a jsyJobNext href="/disk">Open the disk</a>
      </jsy-job-view>
    }
    <jsy-live-log label="Build output" [snapshot]="[{ time: '10:00', source: 'build', message: 'Ready' }]"/>
    <jsy-review [snapshot]="{ reviewId: 1, target: 'Digest', changes: [{ label: 'Schedule', current: 'Weekly', proposed: 'Daily' }] }"
      (confirmRequested)="approve($event)"/>
    <jsy-outcomes [snapshot]="{ target: 'Archive', attemptId: '1', revision: 1, items: [{ id: 'a', label: 'Cover', status: 'Copied' }] }"/>
    <jsy-inspection [snapshot]="{ documentId: 'memo', revision: '3', title: 'Memo', report: null }"/>
    <jsy-code-block caption="Setup" language="shell" source="sudo setup"/>
    <jsy-code-files [files]="[{ id: 'reading', name: 'reading.ts', source: 'export {};' }]"/>
    <jsy-developer [views]="[{ id: 'start', label: 'Start', href: '/start' }]" [(activeId)]="topic"/>
  `,
})
export class UseOperations {
  readonly log = new JsyLogBuffer();
  readonly jobs = injectJobs({
    load: async (signal) => {
      const answer = await fetch("/api/jobs", { signal });
      return (await answer.json()) as readonly JsyJob[];
    },
    ended: (job) => console.log(job.title, job.result ?? job.state),
  });
  readonly stop = (job: JsyJob) => fetch(`/api/jobs/${job.id}/stop`, { method: "POST" });
  readonly topic = signal("start");

  approve(reviewId: number) {
    this.log.append([{ time: "10:00", source: "review", message: `Approved ${reviewId}` }]);
  }
}

@Component({
  selector: "test-media",
  imports: [
    JsyBookmarks,
    JsyButton,
    JsyCarousel,
    JsyCarouselItem,
    JsyEmbed,
    JsyImageFigure,
    JsyImageViewer,
    JsyPlaybackGroup,
    JsyPlayer,
    JsyProgrammeQueue,
    JsyQuestion,
    JsyReading,
    JsyReadingSection,
    JsyRecall,
    JsySaved,
    JsySharing,
  ],
  template: `
    <div jsyPlaybackGroup>
      <jsy-player #screen titleOnPicture lengthOnPicture headingLevel="1" [source]="film"/>
      <jsy-programme-queue lengthOnPicture [entries]="[film]" [(activeId)]="active" [player]="screen"/>
      <figure titleOnPicture lengthOnPicture [jsyEmbed]="{ id: 'b', title: 'Big Buck Bunny', href: 'https://youtu.be/aqz-KE-bpKQ' }"
        [(allowed)]="allowed"></figure>
    </div>
    <jsy-image-viewer [items]="[{ id: 'pier', title: 'The pier', alt: 'Six piles', src: '/pier.jpg' }]">
      <figure priority jsyImageFigure="pier"></figure>
    </jsy-image-viewer>
    <section jsyCarousel><h2 jsyCarouselHeading>Stories</h2>
      <ng-template jsyCarouselItem="pier"><a href="/pier">The pier</a></ng-template>
    </section>
    <article jsyReading="pier"><ng-template jsyReadingSection="piles" heading="The piles"><p>Six.</p></ng-template></article>
    <jsy-question [question]="question" (answerRequested)="check($event)"/>
    <jsy-recall [card]="{ id: 'datum', prompt: 'Datum?', answer: 'The level that heights start from.' }"/>
    <button jsyButton [(jsySaved)]="saved">Save</button>
    <jsy-bookmarks [collection]="{ profileId: 'reader', revision: 0, items: [] }"/>
    <jsy-sharing address="https://example.org/pier"/>
  `,
})
export class UseMedia {
  readonly film = { id: "a", title: "The pier", href: "/films/a", src: "/films/a.webm" };
  readonly active = signal<string | null>("a");
  readonly allowed = signal(false);
  readonly saved = signal(false);
  readonly screen = viewChild.required<JsyPlayback>("screen");
  readonly question = { id: "q", prompt: "How many?", options: [{ id: "6", label: "Six" }] };

  check(request: JsyAnswerRequest) {
    request.complete({ message: "Correct.", marks: [{ id: "6", state: "correct" }] });
  }
}
