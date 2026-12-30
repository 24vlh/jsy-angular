import {
  injectRetry,
  JsyDialog,
  JsyDialogTitle,
  JsyFolded,
  JsyNotify,
  JsyPopover,
  JsySelection,
} from "@24vlh/jsy-angular";
import {
  JsyCalendar,
  JsyDateField,
  type JsyPeriod,
  JsyPeriodField,
} from "@24vlh/jsy-angular/calendar";
import { JsyReading, JsyReadingSection } from "@24vlh/jsy-angular/content";
import {
  JsyLongTable,
  JsyPanelLayout,
  JsyRows,
  JsyScopedSelection,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySidePanel,
} from "@24vlh/jsy-angular/data";
import { describedForm } from "@24vlh/jsy-angular/described";
import { JsyEditor } from "@24vlh/jsy-angular/editor";
import { JsyFilterBar, JsySearch } from "@24vlh/jsy-angular/find";
import {
  formSession,
  JsyDateTime,
  JsyFileChooser,
  JsyFormProblems,
  JsyFormStep,
  JsyGuidedForm,
  JsyMultiSelect,
  JsyQuantity,
  JsySearchSelect,
  JsyShowPassword,
  JsyTagField,
  setting,
  uploadQueue,
} from "@24vlh/jsy-angular/forms";
import {
  JsyEmbed,
  JsyImageFigure,
  JsyImageViewer,
  JsyPlaybackGroup,
  JsyPlayer,
  JsyProgrammeQueue,
} from "@24vlh/jsy-angular/media";
import { injectJobs, JsyLogBuffer, JsyTrend } from "@24vlh/jsy-angular/operations";
import {
  JsyComment,
  JsyComposer,
  JsyPreview,
  JsyPreviewFrame,
  JsyShortForm,
} from "@24vlh/jsy-angular/people";
import {
  JsyNewPassword,
  JsyOneTimeCode,
  JsyPassword,
  JsyRecoveryCodes,
} from "@24vlh/jsy-angular/sign-in";
import { JsySiteHeader } from "@24vlh/jsy-angular/site";
import { Component, inject, signal } from "@angular/core";

const PLACES = ["Bergen", "Brest"].map((label) => ({ id: label.toLowerCase(), label }));
const PICTURE = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

/** One of each control that an application can give an order. tests/commands.mjs gives them all. */
@Component({
  selector: "parts-commands",
  imports: [
    JsyCalendar,
    JsyComment,
    JsyComposer,
    JsyDateField,
    JsyDateTime,
    JsyDialog,
    JsyDialogTitle,
    JsyEmbed,
    JsyFileChooser,
    JsyFilterBar,
    JsyFolded,
    JsyFormProblems,
    JsyFormStep,
    JsyGuidedForm,
    JsyImageFigure,
    JsyImageViewer,
    JsyMultiSelect,
    JsyNewPassword,
    JsyOneTimeCode,
    JsyPassword,
    JsyPeriodField,
    JsyRecoveryCodes,
    JsyShowPassword,
    JsyPanelLayout,
    JsyPlaybackGroup,
    JsyPlayer,
    JsyPopover,
    JsyPreview,
    JsyPreviewFrame,
    JsyProgrammeQueue,
    JsyQuantity,
    JsyReading,
    JsyReadingSection,
    JsyScopedSelection,
    JsyLongTable,
    JsyRows,
    JsySearch,
    JsySearchSelect,
    JsyTagField,
    JsyEditor,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
    JsyShortForm,
    JsySidePanel,
    JsySiteHeader,
    JsyTrend,
  ],
  template: `
    <header jsySiteHeader [sections]="[{ label: 'Films', href: '/films' }]"></header>
    <dialog jsyDialog [(opened)]="opened"><h2 jsyDialogTitle>Rename</h2></dialog>
    <button type="button" [jsyPopover]="note">Why?</button><ng-template #note>Because.</ng-template>
    <div id="commands-menu" popover jsyFolded></div>
    <article jsyReading="notes"><ng-template jsyReadingSection="wind" heading="Wind">Calm.</ng-template></article>

    <jsy-panel-layout listLabel="Stations">
      <section jsySidePanel heading="Brest" [(opened)]="opened"><p>Depth</p></section>
    </jsy-panel-layout>
    <jsy-scoped-selection label="Files" [items]="files" [(selection)]="scoped" [(activeId)]="active"/>
    <table [(jsySelection)]="chosen">
      <thead><tr><th jsySelectShown></th></tr></thead>
      <tbody><tr><td jsySelectRow="one" label="One"></td></tr></tbody>
    </table>
    <jsy-long-table label="Readings"><table><tbody>
      <tr *jsyRows="let row of readings; id: idOf"><td>{{ row }}</td></tr>
    </tbody></table></jsy-long-table>
    <jsy-search label="Search" action="/find"/>
    <jsy-filter-bar label="Filter" [groups]="[]" [total]="3" [(value)]="filters"/>

    <jsy-date-time label="Start" timeZone="UTC" [(value)]="start"/>
    <jsy-calendar label="March" chosen="2027-03-16"/>
    <jsy-date-field label="Day" [(value)]="day"/>
    <jsy-period-field label="Report" [(value)]="period"/>
    <jsy-file-chooser label="Papers" [(value)]="papers"/>
    <jsy-form-problems [problems]="[]"/>
    <jsy-multi-select label="Harbours" [options]="places" [(value)]="harbours"/>
    <jsy-quantity label="Seats" [(value)]="seats"/>
    <jsy-search-select label="Place" [options]="places" [(value)]="place"/>
    <jsy-tag-field label="Tags" [(value)]="tags"/>
    <jsy-editor label="Notes" [session]="session" [(value)]="notes"/>
    <form jsyGuidedForm progressLabel="Print" [(currentId)]="step">
      <section jsyFormStep="paper" stepLabel="Paper"><h3>Paper</h3></section>
      <section jsyFormStep="summary" stepLabel="Check"><h3>Ready</h3></section>
    </form>

    <div jsyPlaybackGroup>
      <jsy-player #player [source]="film"/>
      <figure [jsyEmbed]="outside" [allowed]="true"></figure>
      <jsy-programme-queue [entries]="programme" activeId="north" [player]="player"/>
    </div>
    <jsy-image-viewer [items]="pictures" [(activeId)]="shown"><figure jsyImageFigure="teal"></figure></jsy-image-viewer>
    <jsy-trend [snapshot]="load"/>

    <article [jsyComment]="comment"></article>
    <form jsyComposer label="Your comment" [send]="write"></form>
    <jsy-new-password label="New password"/>
    <jsy-password label="Password"/>
    <jsy-recovery-codes application="Harbour" [codes]="[]"/>
    <input #secret type="password" aria-label="Secret"><button jsyButton type="button" aria-label="Show" [jsyShowPassword]="secret"></button>
    <jsy-one-time-code label="Code" [(value)]="code"/>
    <jsy-short-form label="The letter" [send]="join"/>
    <article jsyPreview><div label="A card" [jsyPreviewFrame]="picture" [second]="picture"></div></article>
  `,
})
export class Commands {
  readonly notify = inject(JsyNotify);
  readonly retry = injectRetry(async () => {});
  readonly jobs = injectJobs();
  readonly started = this.jobs.take({
    id: "copy",
    title: "Copy",
    state: "running",
    records: ["disk"],
  });
  readonly record = { name: "Kittiwake" };
  readonly draft = signal(this.record);
  readonly session = formSession({
    draft: this.draft,
    save: async () => {},
    keepAs: "parts-draft",
  });
  readonly dark = signal(false);
  readonly light = setting({
    value: () => this.dark(),
    save: () => new Promise<void>(() => {}),
  });
  readonly described = describedForm(
    [
      { kind: "text", name: "host", label: "Host" },
      { kind: "number", name: "port", label: "Port" },
    ],
    { given: () => ({ host: "north" }) },
  );
  readonly queue = uploadQueue({ send: async () => {} });
  readonly buffer = new JsyLogBuffer();

  readonly opened = signal(false);
  readonly chosen = signal(JsySelection.none);
  readonly scoped = signal(JsySelection.none);
  readonly active = signal<string | null>("one");
  readonly files = [{ id: "one", label: "One" }];
  readonly filters = signal({});
  readonly readings = Array.from({ length: 900 }, (_, index) => `r${index + 1}`);
  readonly idOf = (row: string) => row;
  readonly places = PLACES;
  readonly start = signal<string | null>(null);
  readonly papers = signal<readonly File[]>([]);
  readonly harbours = signal<readonly string[]>([]);
  readonly seats = signal<number | null>(2);
  readonly place = signal<string | null>(null);
  readonly tags = signal<readonly string[]>([]);
  readonly notes = signal("Two lamps");
  readonly day = signal<string | null>("2027-03-16");
  readonly period = signal<JsyPeriod | null>({ from: "2027-03-01", to: "2027-03-16" });
  readonly step = signal("paper");
  readonly code = signal("");
  readonly shown = signal<string | null>(null);
  readonly picture = PICTURE;
  readonly film = { id: "north", title: "Two peaks", src: "/films/north.webm" };
  readonly outside = { id: "bunny", title: "Big Buck Bunny", href: "https://youtu.be/aqz-KE-bpKQ" };
  readonly programme = [{ id: "north", title: "Two peaks", href: "/north" }];
  readonly pictures = [
    { id: "teal", title: "Teal", alt: "Only teal", src: PICTURE, width: 80, height: 60 },
  ];
  readonly comment = {
    id: "oona",
    author: { name: "Oona Kask" },
    time: "2026-12-20T11:05:00Z",
    text: "Two lamps",
  };
  readonly write = async () => {};
  readonly join = async () => "sent" as const;
  readonly load = {
    title: "Load",
    primary: "Load",
    unit: "%",
    samples: [
      { id: "a", label: "Ten", value: 2 },
      { id: "b", label: "Eleven", value: 4 },
    ],
  };
}
