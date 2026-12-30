// Renders parts on a server, where window, storage and layout do not exist.
import "./built-package.mjs";
import "@angular/compiler";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  Component,
  inject,
  LOCALE_ID,
  provideZonelessChangeDetection,
  resource,
  signal,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideServerRendering, renderApplication } from "@angular/platform-server";
import { provideRouter, RouterOutlet } from "@angular/router";

const root = await import("@24vlh/jsy-angular");
const forms = await import("@24vlh/jsy-angular/forms");
const calendar = await import("@24vlh/jsy-angular/calendar");
const described = await import("@24vlh/jsy-angular/described");
const data = await import("@24vlh/jsy-angular/data");
const developer = await import("@24vlh/jsy-angular/developer");
const charts = await import("@24vlh/jsy-angular/charts");
const editor = await import("@24vlh/jsy-angular/editor");
const operations = await import("@24vlh/jsy-angular/operations");
const media = await import("@24vlh/jsy-angular/media");
const content = await import("@24vlh/jsy-angular/content");
const site = await import("@24vlh/jsy-angular/site");
const find = await import("@24vlh/jsy-angular/find");
const consent = await import("@24vlh/jsy-angular/consent");
const frame = await import("@24vlh/jsy-angular/frame");
const people = await import("@24vlh/jsy-angular/people");
const signIn = await import("@24vlh/jsy-angular/sign-in");

async function render(template, { imports = [], providers = [], state = {}, setup } = {}) {
  class Page {
    constructor() {
      Object.assign(this, state);
      setup?.(this);
    }
  }
  const Root = Component({ selector: "app-root", imports, template })(Page) ?? Page;
  const config = {
    providers: [provideZonelessChangeDetection(), provideServerRendering(), ...providers],
  };
  return renderApplication((context) => bootstrapApplication(Root, config, context), {
    document:
      '<!doctype html><html><head></head><body class="jsy"><app-root></app-root></body></html>',
    url: "http://localhost/",
    allowedHosts: ["localhost"],
  });
}

/** Runs the work while the application lives. The rendering ends after it. */
async function live(setup, work, providers = []) {
  const parts = {};
  let end;
  const pending = new Promise((done) => {
    end = done;
  });
  const html = render("{{ holding.status() }}", {
    providers,
    setup: (page) => {
      page.holding = resource({ loader: () => pending });
      Object.assign(parts, setup(), { ready: true });
    },
  });
  try {
    await until(() => "ready" in parts, true);
    await work(parts);
  } finally {
    end(null);
  }
  await html;
}
const pause = (time) => new Promise((done) => setTimeout(done, time));
/** The checks run side by side, so a fixed pause can be too short. */
async function until(read, expected) {
  for (let turn = 0; turn < 200 && read() !== expected; turn += 1) await pause(10);
  assert.equal(read(), expected);
}

const checks = {
  async "a form from a description sends the fields that apply, without a message"() {
    const html = await render(
      `<jsy-described-fields [form]="form">
        <p *jsyDescribedKind="'tide' of form; let value = value; let id = controlId" [id]="id">Tide {{ value }}</p>
      </jsy-described-fields>`,
      {
        imports: [described.JsyDescribedFields, described.JsyDescribedKind],
        setup: (page) => {
          page.form = described.describedForm([
            { kind: "box", name: "night", label: "At night" },
            { kind: "text", name: "lamp", label: "Lamp", when: { night: [true] } },
            { kind: "number", name: "crew", label: "Crew", unit: "people" },
            { kind: "own", own: "tide", name: "tide", label: "Tide", empty: "low" },
            { kind: "text", name: "buoy", label: "Buoy" },
          ]);
          page.form.set("crew", 4);
          page.form.set("buoy", "North 7");
        },
      },
    );
    assert.match(html, /At night/);
    assert.doesNotMatch(html, /Lamp/);
    assert.match(html, /<label[^>]*>[^<]*Crew/);
    assert.match(html, /Tide low/);
    assert.match(html, /<input[^>]*value="4"/);
    assert.match(html, /<input[^>]*value="North 7"/);
    assert.doesNotMatch(html, /Fill in this field/);
  },
  async "a picture of numbers has its values before any script runs"() {
    const html = await render(
      `<jsy-chart heading="Level" unit="m" [periods]="['May', 'June']" [series]="series"/>
       <jsy-chart heading="Ships" kind="columns" [periods]="['May', 'June']" [series]="series"/>
       <jsy-bars heading="Rain" [bars]="bars"/>
       <jsy-shares heading="Disk" [parts]="bars"/>
       <jsy-shares heading="Nothing" [parts]="[]"/>`,
      {
        imports: [charts.JsyChart, charts.JsyBars, charts.JsyShares],
        state: {
          series: [
            { name: "Tagus", values: [4, 2] },
            { name: "Douro", values: [1, null] },
          ],
          bars: [
            { name: "Porto", value: 30 },
            { name: "Faro", value: 10 },
          ],
        },
      },
    );
    assert.match(html, /<path[^>]*d="M0 0 L100 50"/);
    assert.match(html, /aria-valuetext="June\. Tagus 2(&nbsp;| )m, Douro No value"/);
    assert.match(html, /--jsy-value: ?30/);
    assert.match(html, /<bdi[^>]*>30<\/bdi>/);
    assert.match(html, /No values yet/);
    assert.match(html, /jsy-chart__missing/);
  },
  async "an editor sends its text, and a page its Markdown without a script"() {
    const html = await render(
      `<jsy-editor label="Notice" maxLength="40" [value]="text"/>
       <jsy-editor label="Open" previewShown [value]="text"/>
       <jsy-markdown [text]="text"/>`,
      {
        imports: [editor.JsyEditor, editor.JsyMarkdown],
        state: {
          text: "# Tide\n\n<script>hit()</script> [no](javascript:hit()) [yes](/tides) **now**",
        },
      },
    );
    assert.match(html, /<textarea[^>]*># Tide/);
    assert.match(html, /characters too many/);
    assert.match(html, /<h2[^>]*>.*?Tide/);
    assert.match(html, /<a[^>]*href="\/tides"/);
    assert.match(html, /<strong[^>]*>.*?now/);
    assert.doesNotMatch(html, /<script>hit|href="javascript/);
  },
  async "a history sends its days with their dates and never a secret"() {
    const html = await render(
      `<jsy-activity [entries]="entries" timeZone="Europe/Helsinki" more/>
       <jsy-activity [entries]="[]"/>`,
      {
        imports: [operations.JsyActivity],
        state: {
          entries: [
            {
              id: "late",
              time: "2026-12-29T22:30:00Z",
              by: { name: "Ines Roy" },
              what: ["moved ", { label: "North basin", href: "/north" }, ", then left"],
              changes: [
                { label: "Port", before: "80", after: "443" },
                { label: "Password", secret: true, before: "winter-7", after: "summer-9" },
              ],
            },
            { id: "early", time: "2026-12-29T21:30:00Z", by: { program: "Copy" }, what: "ended" },
            { id: "nobody", time: "soon", by: null, what: "opened the lid" },
          ],
        },
      },
    );
    // Neither "Today" nor the day in the zone of the server.
    const days = [...html.matchAll(/<h3[^>]*>([^<]*)</g)].map(([, day]) =>
      day.replaceAll("&nbsp;", " "),
    );
    assert.deepEqual(days, [
      "Wednesday, December 30, 2026",
      "Tuesday, December 29, 2026",
      "Without a time",
    ]);
    assert.match(html, /<a[^>]*href="\/north"[^>]*>North basin</);
    assert.match(html, /<del[^>]*>80<\/del>/);
    assert.match(html, /changed, not shown/);
    assert.doesNotMatch(html, /winter-7|summer-9/);
    assert.match(html, /Unknown person/);
    assert.match(html, /Show earlier entries/);
    assert.match(html, /No entries/);
  },
  async "a long table and a log send their first rows, their number and no wrong place"() {
    const html = await render(
      `<jsy-long-table label="Readings" query="wind 7">
        <table [(jsySelection)]="chosen"><thead><tr><th jsySelectShown></th><th jsySort="name">Name</th></tr></thead>
        <tbody><tr *jsyRows="let row of rows; id: idOf; text: idOf; let place = index">
          <td [jsySelectRow]="row" [label]="row"></td><th scope="row">{{ place }} {{ row }}</th></tr></tbody></table>
      </jsy-long-table>
      <jsy-live-log label="Transfer" searchable saveAs="Transfer" [snapshot]="lines"/>`,
      {
        imports: [
          data.JsyLongTable,
          data.JsyRows,
          data.JsySelectionTable,
          data.JsySelectRow,
          data.JsySelectShown,
          data.JsySort,
          operations.JsyLiveLog,
        ],
        state: {
          rows: Array.from({ length: 20_000 }, (_, index) => `Wind ${index + 1}`),
          idOf: (row) => row,
          chosen: root.JsySelection.none,
          lines: Array.from({ length: 5000 }, (_, index) => ({
            time: `T${index + 1}`,
            source: "Copy",
            message: "Done",
          })),
        },
      },
    );
    assert.match(html, /<strong[^>]*>20,000 rows</);
    assert.match(html, /<table[^>]* aria-rowcount="20001"/);
    assert.match(html, /<tr[^>]* aria-rowindex="2"/);
    assert.match(html, />0 Wind 1</);
    const drawn = html.match(/aria-rowindex=/g).length;
    assert.ok(drawn > 40 && drawn < 150, `${drawn} rows`);
    // One space stands for all the others, and it says nothing.
    assert.equal(html.match(/<tr[^>]* aria-hidden="true"/g).length, 1);
    assert.match(html, /matches</);
    assert.match(html, />T5000</);
    assert.doesNotMatch(html, />T1</);
  },
  async "buttons, tabs, menu, time and copy"() {
    const html = await render(
      `<a jsyButton href="/plans" variant="primary">Plans</a>
       <button jsyButton busy>Save</button>
       <button jsyButton jsyHint="Removes the file">Delete</button>
       <button jsyButton [jsyPopover]="note">What is this?</button><ng-template #note><h3>Note</h3></ng-template>
       <jsy-tabs label="Ticket" keep="all" [items]="tabs"><ng-template let-tab>Panel {{ tab.id }}</ng-template></jsy-tabs>
       <jsy-menu-button label="Actions" [commands]="commands"/>
       <time [jsyTime]="moment"></time>
       <jsy-tabs label="Written"><ng-template jsyTab="a" label="First">Shown</ng-template>
         <ng-template jsyTab="b" label="Second" disabled>Not shown</ng-template></jsy-tabs>
       <jsy-copy value="192.0.2.1" label="Copy the address"/>
       <jsy-connection/>
       <div id="menu" popover jsyFolded><a href="/tides">Tides</a></div>`,
      {
        imports: [
          root.JsyButton,
          root.JsyFolded,
          root.JsyHint,
          root.JsyPopover,
          root.JsyTab,
          root.JsyTabs,
          root.JsyMenuButton,
          root.JsyTime,
          root.JsyCopy,
          root.JsyConnectionStatus,
        ],
        state: {
          tabs: [
            { id: "one", label: "One", count: 3 },
            { id: "two", label: "Two" },
          ],
          commands: [{ id: "open", label: "Open", href: "/open" }],
          moment: "2026-12-24T12:00:00Z",
        },
      },
    );
    assert.match(html, /<a[^>]*href="\/plans"[^>]*class="jsy-button jsy-button--primary"/);
    assert.match(html, /aria-busy="true"/);
    assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*aria-busy/);
    // An element that the template does not know would stop the browser from taking the page over.
    assert.doesNotMatch(html, /role="tooltip"/);
    assert.match(html, /Panel one/);
    assert.match(html, /Panel two/);
    assert.match(html, /<small[^>]*>3<\/small>/);
    assert.match(html, /role="tab"[^>]*>(?:<!--container-->)?\s*First/);
    assert.match(html, />Shown</);
    assert.doesNotMatch(html, /Not shown/);
    assert.match(html, /<jsy-connection[^>]* hidden/);
    assert.match(
      html,
      /datetime="2026-12-24T12:00:00\.000Z"[^>]*>Dec(?:&nbsp;|\u00a0)24,(?:&nbsp;|\u00a0)2026</,
    );
    assert.match(html, /192\.0\.2\.1/);
    assert.match(html, /id="menu"[^>]*popover[^>]*>.*Tides/s);
  },
  async "a month and the fields for a day and a period"() {
    const drawn = await render(
      `<jsy-calendar label="March" chosen="2027-03-16" latest="2027-03-20" [mark]="mark"/>
       <jsy-date-field label="Day" name="day" value="2027-03-16"/>
       <jsy-period-field label="Report" name="report" [value]="period" hint="Both days count"/>`,
      {
        imports: [calendar.JsyCalendar, calendar.JsyDateField, calendar.JsyPeriodField],
        state: {
          mark: (day) => (day === "2027-03-02" ? "Storm" : null),
          period: { from: "2026-12-28", to: "2027-01-03" },
        },
      },
    );
    const html = drawn.replaceAll("&nbsp;", " ");
    assert.match(html, /<strong[^>]*>March 2027<\/strong>/);
    assert.match(html, /aria-label="Tuesday, March 2, 2027, Storm"/);
    assert.match(html, /aria-label="Sunday, March 21, 2027, Choose March 20, 2027 or earlier\."/);
    assert.match(html, /December 28, 2026 to January 3, 2027, 7 days/);
    assert.match(html, /name="report-from"/);
  },
  async "form controls with values"() {
    const html = await render(
      `<jsy-field label="Name" optional hint="As on the door" [limit]="20" error="Taken">
         <input jsyFieldControl value="Ana"></jsy-field>
       <jsy-quantity label="Seats" min="1" [value]="3"/>
       <jsy-search-select label="Language" value="fi" [options]="languages"/>
       <jsy-date-time label="Start" value="2027-03-01T09:00" timeZone="Europe/Helsinki"/>
       <jsy-date-time label="End" value="2027-03-02" timeOptional required minTime="09:00" timeError="Too early"/>
       <jsy-multi-select label="Days" name="day" [value]="['mo', 'x']" [options]="days"/>
       <jsy-tag-field label="Tags" name="tag" maxLength="5" [value]="['tide', 'fog', 'tide']" [options]="['storm']"/>
       <jsy-file-chooser label="Papers" required [stored]="stored"/>
       <fieldset jsyFieldGroup label="Kind" hint="One is enough"></fieldset>`,
      {
        imports: [
          forms.JsyField,
          forms.JsyFieldControl,
          forms.JsyFieldGroup,
          forms.JsyQuantity,
          forms.JsySearchSelect,
          forms.JsyMultiSelect,
          forms.JsyTagField,
          forms.JsyDateTime,
          forms.JsyFileChooser,
        ],
        state: {
          languages: [{ id: "fi", label: "Finnish" }],
          days: [{ id: "mo", label: "Monday" }],
          stored: [
            { id: "a", name: "Plan.pdf", size: 2000, href: "/plan.pdf" },
            { id: "b", name: "Old.pdf" },
          ],
        },
      },
    );
    const [, id] = /<label[^>]*for="([^"]+)"[^>]*>Name/.exec(html);
    assert.match(html, new RegExp(`<input[^>]*id="${id}"`));
    assert.match(html, new RegExp(`aria-describedby="${id}-hint ${id}-error"`));
    assert.match(html, /<small[^>]*>Optional</);
    assert.match(html, /<legend[^>]*>Kind/);
    assert.match(html, /Europe\/Helsinki/);
    const end = html.slice(html.indexOf('aria-label="End"'));
    assert.match(end, /^[^>]*data-jsy-state="open"/);
    const [date, time] = ["date", "time"].map(
      (type) => new RegExp(`<input[^>]*type="${type}"[^>]*>`).exec(end)[0],
    );
    assert.deepEqual([/ required/.test(date), / required/.test(time)], [true, false]);
    assert.deepEqual([/aria-invalid/.test(date), /aria-invalid/.test(time)], [false, true]);
    assert.match(time, /min="09:00"/);
    assert.match(end, /Leave it empty while the time is open\..*Too early/s);
    assert.match(html, /role="combobox"[^>]*value="Finnish"/);
    assert.match(html, /<a[^>]*href="\/plan\.pdf"[^>]*><bdi[^>]*>Plan\.pdf/);
    assert.match(html, />2&nbsp;kB · Stored</);
    // The size of one is unknown, so there is no sum. The record has files, so nothing is missing.
    assert.match(html, />2 files</);
    assert.doesNotMatch(/<input[^>]*type="file"[^>]*>/.exec(html)[0], / required/);
    assert.match(html, /aria-label="Remove Monday"/);
    // A form that is sent before the script runs has the chosen IDs.
    assert.match(html, /<input[^>]*type="hidden"[^>]*name="day"[^>]*value="mo"/);
    assert.match(html, /<input[^>]*type="hidden"[^>]*name="tag"[^>]*value="fog"/);
    // A value that is there twice is one value.
    assert.equal(html.match(/aria-label="Remove tide"/g)?.length, 1);
    assert.match(html, />2 of 5</);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, "Every ID is unique");
    // The same page twice gives the same IDs, or the browser could not take over.
    assert.equal(
      ids.some((name) => name.includes("undefined")),
      false,
    );
  },
  async "tables with pages as links"() {
    const html = await render(
      `<jsy-result-window label="Stations" [total]="312" [page]="2" [href]="address" [sort]="sort">
         <table class="jsy-table"><thead><tr><th jsySort="name">Name</th></tr></thead></table>
       </jsy-result-window>
       <jsy-scoped-selection label="Files" [items]="items" [selection]="chosen"/>
       <jsy-pagination [total]="312" [pageSizes]="[10, 25, 50]"/>
       <jsy-reorder label="Stops" [order]="['Pier', 'Quay', 'Pier']" [fixed]="['Quay']"/>`,
      {
        imports: [
          data.JsyResultWindow,
          data.JsySort,
          data.JsyScopedSelection,
          data.JsyPagination,
          data.JsyReorder,
        ],
        state: {
          address: (page) => `/stations?page=${page}`,
          sort: { field: "name", direction: "ascending" },
          items: [
            { id: "a", label: "A" },
            { id: "b", label: "B", disabledReason: "In use" },
          ],
          chosen: root.JsySelection.of(["a", "z"]),
        },
      },
    );
    assert.match(html, /26 to 50 of 312/);
    assert.match(html, /href="\/stations\?page=3"/);
    assert.match(html, /aria-sort="ascending"/);
    assert.match(html, /<option[^>]*value="25"[^>]*selected/);
    assert.doesNotMatch(html, /<option[^>]*value="10"[^>]*selected/);
    assert.match(html, /2 selected, 1 not shown/);
    // An entry that a server sends twice is one row.
    assert.equal(html.match(/aria-label="Move Pier up"/g)?.length, 1);
    assert.match(html, /Stays here/);
  },
  async "states, people and pictures"() {
    const html = await render(
      `<jsy-state state="loading" skeleton="table"><ng-template>never</ng-template></jsy-state>
       <jsy-state state="stale"><ng-template>Old rows</ng-template></jsy-state>
       <jsy-state state="empty" [messages]="{ empty: { title: 'No reports yet' } }"><ng-template>never</ng-template></jsy-state>
       <jsy-person [person]="{ name: 'Nadia Berg' }" detail="Harbour lead" href="/people/nadia"/>
       <ul [jsyAvatars]="people" label="On this round" max="2"></ul>
       <jsy-picture src="/pier.jpg" alt="The pier" priority ratio="4/3" srcset="/pier-2.jpg 2x"/>`,
      {
        imports: [root.JsyState, root.JsyPerson, root.JsyAvatars, media.JsyPicture],
        state: { people: ["Ana", "Bo", "Cy", "Di"].map((name) => ({ name })) },
      },
    );
    assert.match(html, /jsy-skeleton--table/);
    assert.match(html, /This may be out of date/);
    assert.match(html, /Old rows/);
    assert.match(html, /No reports yet/);
    assert.doesNotMatch(html, /never/);
    assert.match(html, />NB</);
    assert.match(html, /\+2</);
    assert.match(html, /<img[^>]*fetchpriority="high"[^>]*src="\/pier\.jpg"/);
    // JSY CSS reads the plain name.
    assert.match(html, /<jsy-picture[^>]*style="[^"]*--jsy-media-ratio: ?4\/3/);
    // Without a script the picture has to be visible.
    assert.doesNotMatch(html, /<jsy-picture[^>]*data-jsy-state/);
  },
  async "a sparkline with and without a label"() {
    const html = await render(
      `<jsy-sparkline [values]="[1, 4, null, 2]" label="Load in the last hour"/>
       <jsy-sparkline [values]="[1, 4]" wide/>`,
      { imports: [operations.JsySparkline] },
    );
    assert.match(html, /<svg[^>]*role="img"[^>]*aria-label="Load in the last hour"/);
    assert.match(html, /<svg[^>]*class="jsy-sparkline jsy-sparkline--wide"[^>]*aria-hidden="true"/);
    assert.match(html, /<circle[^>]*cx="100%"/);
  },
  async "measurements, a trend, days and a log"() {
    const buffer = new operations.JsyLogBuffer({ capacity: 3 });
    buffer.append(
      ["one", "two", "three", "four"].map((message) => ({
        time: "10:00",
        source: "copy",
        message,
      })),
    );
    const html = await render(
      `<jsy-metric label="Free space" [value]="1240.5" unit="GB" tone="positive"/>
       <jsy-metric label="Humidity" [value]="null" unit="%"/>
       <section><jsy-metric label="Pressure" [value]="null" reason="The station is off"/></section>
       <meter jsyMeter label="Disk" [value]="250" max="256" warnAt="200" criticalAt="240"></meter>
       <jsy-days label="Copies" [days]="days"/>
       <jsy-trend [snapshot]="load"/>
       <jsy-live-log label="Transfer log" [snapshot]="buffer.snapshot()"/>
       <jsy-live-log label="Build output" [snapshot]="lines"/>`,
      {
        imports: [
          operations.JsyMetric,
          operations.JsyMeter,
          operations.JsyDays,
          operations.JsyTrend,
          operations.JsyLiveLog,
        ],
        state: {
          buffer,
          days: [
            { date: "2026-05-01", text: "Copied", tone: "positive" },
            { date: "2026-05-02", text: "The disk was full", tone: "negative" },
          ],
          load: {
            title: "Load",
            primary: "Load",
            unit: "%",
            samples: [
              { label: "10:00", value: 4 },
              { label: "10:01", value: null },
            ],
          },
          lines: [{ time: "10:00", source: "build", message: "Page 1 is ready" }],
        },
      },
    );
    assert.match(html, /1,240\.5/);
    assert.match(html, /No data/);
    assert.equal(html.split("The reason is unknown").length, 2);
    const [pressure] = /<section><jsy-metric.*?<\/section>/s.exec(html);
    assert.match(pressure, /No data.*The station is off/s);
    assert.doesNotMatch(pressure, /unknown/);
    assert.match(html, /<meter[^>]*class="[^"]*jsy-meter--negative/);
    assert.match(html, /The disk was full/);
    assert.match(html, /type="range"/);
    assert.match(html, /Page 1 is ready/);
    assert.match(html, />four</);
    assert.doesNotMatch(html, />one</);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, "Every ID is unique");
  },
  async "a job with its steps, in a row and in the header"() {
    const job = {
      id: "7",
      title: "Install Home Assistant",
      state: "running",
      seconds: 72,
      left: 180,
      stopWords: "Stop downloading",
      stopEffect: "What was downloaded stays.",
      amount: { done: 62, total: 100, unit: "percent" },
      steps: [
        { title: "Check", state: "complete", seconds: 12 },
        { title: "Download", state: "running" },
        { title: "Start", state: "waiting" },
      ],
    };
    const html = await render(
      `<jsy-job-list [jobs]="[job]"/>
       <jsy-job-view [job]="job" [stop]="stop"/>
       <div [jsyJobRow]="job"></div><div [jsyJobRow]="null">Not added</div>
       <jsy-job-view [job]="ended" [retry]="stop"><a jsyJobNext href="/log">See the log</a></jsy-job-view>`,
      {
        imports: [
          operations.JsyJobList,
          operations.JsyJobView,
          operations.JsyJobRow,
          operations.JsyJobNext,
        ],
        state: {
          job,
          ended: { ...job, id: "8", state: "failed", result: "The card is full." },
          stop: async () => {},
        },
      },
    );
    assert.match(html, /1 running/);
    assert.match(html, /<li[^>]*class="jsy-step--running"[^>]*aria-current="step"/);
    assert.match(html, /<progress[^>]*value="62"/);
    assert.match(html, /62% · about 3&nbsp;minutes left/);
    assert.match(html, /Stop downloading/);
    assert.match(html, /What was downloaded stays\./);
    assert.match(html, /Not added/);
    assert.match(html, /jsy-notice--error/);
    assert.match(html, /Try again/);
    assert.match(html, /See the log/);
    // What a page opens with is no news.
    assert.doesNotMatch(html, /role="status"[^>]*>[^<]/);
  },
  async "a picture with places on it, and words that stay whole"() {
    const html = await render(
      `<div jsySpots width="800" height="500"><img alt="" src="/a.png">
         <button look="number" settled [jsySpot]="{ x: 21, y: 33 }">1</button>
         <span look="area" [jsySpot]="{ x: 5, y: 6, width: 7, height: 8 }"></span>
         <div class="jsy-spots__whole"><button look="number" [jsySpot]="null">2</button></div></div>
       <jsy-copy label="Copy" value="gauge read --station harbour"/>
       <jsy-copy label="Copy" value="http://192.0.2.10:21114"/>`,
      { imports: [media.JsySpot, media.JsySpots, root.JsyCopy] },
    );
    assert.match(html, /--jsy-picture-width: ?800; ?--jsy-picture-height: ?500/);
    assert.match(
      html,
      /--jsy-spot-x: ?21; ?--jsy-spot-y: ?33;?"[^>]*data-jsy-tone="positive"|data-jsy-tone="positive"[^>]*--jsy-spot-x: ?21; ?--jsy-spot-y: ?33;?"/,
    );
    assert.match(html, /--jsy-spot-width: ?7; ?--jsy-spot-height: ?8/);
    // Angular leaves comments between the pieces.
    const shown = html.split(/<!--.*?-->/s).join("");
    assert.match(shown, /<span class="jsy-whole">--station<\/span>/);
    // A line ends before the port and never inside it.
    assert.match(shown, /<span class="jsy-whole">http:\/\/<wbr>192.*?<wbr>:21114<\/span>/);
  },
  async "a review, results, findings, code and a handbook"() {
    const report = { documentId: "memo", revision: "3", attemptId: "a" };
    const html = await render(
      `<jsy-review [snapshot]="plan" headingLevel="2"/>
       <jsy-outcomes label="Copies" [snapshot]="results"/>
       <jsy-inspection [snapshot]="{ documentId: 'memo', revision: '3', title: 'Memo', report }"/>
       <jsy-inspection [snapshot]="{ documentId: 'memo', revision: '4', title: 'Newer memo', report }"/>
       <jsy-inspection [snapshot]="{ documentId: 'plan', revision: '1', title: 'Plan', report: null }"/>
       <jsy-inspection [snapshot]="{ documentId: 'map', revision: '1', title: 'Map', report: null, reason: 'Nobody checked it' }"/>
       <jsy-code-block caption="Setup" source="sudo setup" language="shell"/>
       <jsy-code-files [files]="files"/>
       <jsy-developer activeId="install" [views]="views">Install it</jsy-developer>`,
      {
        imports: [
          operations.JsyReview,
          operations.JsyOutcomes,
          operations.JsyInspection,
          developer.JsyCodeBlock,
          developer.JsyCodeFiles,
          developer.JsyDeveloper,
        ],
        state: {
          plan: {
            reviewId: 1,
            target: "Station",
            changes: [{ label: "Interval", current: "10 min", proposed: "5 min" }],
          },
          results: {
            target: "Archive",
            attemptId: "1",
            revision: 1,
            items: [
              { id: "tide", label: "Tide", status: "Unknown", action: "inspect" },
              { id: "tide", label: "Tide again", status: "Twice" },
            ],
          },
          report: {
            ...report,
            conclusion: { label: "Incomplete", tone: "warning" },
            findings: [
              { id: "one", label: "Signature", status: { label: "Valid" }, detail: "Signed." },
            ],
          },
          files: [
            { id: "type", name: "reading.ts", source: "export interface Reading {}" },
            { id: "data", name: "reading.json", source: "{}" },
          ],
          views: [
            {
              id: "start",
              label: "Start",
              href: "/start",
              groups: [
                {
                  id: "first",
                  label: "First steps",
                  links: [{ id: "install", label: "Install", href: "/install" }],
                },
              ],
            },
          ],
        },
      },
    );
    assert.match(html, /aria-label="Check Tide"/);
    // A server that sends an ID twice does not stop the page.
    assert.doesNotMatch(html, /Tide again/);
    // A report about another revision is no evidence.
    assert.equal(html.match(/Incomplete/g).length, 1);
    // Without a report the page says why, or that nobody knows.
    assert.deepEqual(html.match(/No report yet[^<]*/g), [
      "No report yet · The report that came is about another version",
      "No report yet · The reason is unknown",
      "No report yet · Nobody checked it",
    ]);
    assert.match(html, /sudo setup/);
    assert.match(html, /role="tab"/);
    assert.match(html, /<a[^>]*href="\/install"[^>]*aria-current="page"/);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, "Every ID is unique");
  },
  async "a film, its chapters and a film from another site"() {
    const film = { id: "pier", title: "The pier", src: "/pier.webm", duration: 123.456 };
    const cues = [
      { seconds: 0, text: "Waves" },
      { seconds: -1, text: "never" },
    ];
    const html = await render(
      `<div jsyPlaybackGroup>
         <jsy-player #player [source]="film" headingLevel="1"/>
         <jsy-programme-queue activeId="pier" [player]="player" [entries]="[entry]"/>
         <jsy-player [source]="spoken" [startAllowed]="false"/>
         <jsy-player [source]="live"/>
         <figure [jsyEmbed]="outside"></figure>
         <figure [jsyEmbed]="outside" [allowed]="true"></figure>
         <section><jsy-player titleOnPicture lengthOnPicture [source]="pictured"/></section>
         <article><jsy-player [source]="waves"/></article>
       </div>`,
      {
        imports: [media.JsyPlaybackGroup, media.JsyPlayer, media.JsyProgrammeQueue, media.JsyEmbed],
        state: {
          film: { ...film, sources: [{ src: "/pier.av1.webm", type: "video/webm" }] },
          spoken: { ...film, id: "spoken", title: "Spoken", cues, language: "en" },
          live: { id: "live", title: "The harbour now", src: "/now.m3u8", live: true },
          waves: { ...film, id: "waves", title: "Only waves", wordless: true },
          pictured: {
            ...film,
            id: "pictured",
            title: "3 boats",
            src: "/boats.webm",
            poster: "/boats.png",
          },
          entry: {
            ...film,
            href: "/films/pier",
            chapters: [{ title: "First wave", seconds: 4, href: "/films/pier?t=4" }],
          },
          outside: {
            id: "tide",
            title: "Tide",
            href: "https://youtu.be/aqz-KE-bpKQ",
            duration: 200,
          },
        },
      },
    );
    assert.match(html, /<h1[^>]*class="jsy-video__title"[^>]*><bdi>The pier</);
    assert.match(html, /<source[^>]*src="\/pier\.av1\.webm"[^>]*><source[^>]*src="\/pier\.webm"/);
    assert.match(html, /This film has no captions\./);
    const [waves] = /<article><jsy-player.*?<\/article>/s.exec(html);
    assert.match(waves, /Only waves/);
    assert.doesNotMatch(waves, /captions/);
    assert.match(html, />2:03</);
    assert.match(html, /aria-label="Play Spoken, 2&nbsp;minutes 3&nbsp;seconds"/);
    assert.match(html, /Waves/);
    assert.doesNotMatch(html, /never/);
    assert.match(html, />Live</);
    // One film alone shows its chapters without a list of films.
    assert.match(html, /<jsy-programme-queue[^>]*aria-label="Chapters"/);
    assert.match(html, /First wave/);
    assert.doesNotMatch(html, /Playlist/);
    // Words lie on a picture and never on a film, so this one waits for its press.
    const [pictured] = /<section><jsy-player.*?<\/jsy-player><\/section>/s.exec(html);
    assert.match(pictured, /class="jsy-scene__title"[^>]*><bdi>3 boats</);
    assert.equal(pictured.match(/3 boats</g).length, 1);
    assert.equal(pictured.match(/>2:03</g).length, 1);
    assert.doesNotMatch(pictured, /<video|boats\.webm/);
    // Nothing is asked of the other site, not even with a consent. The link works without a script.
    assert.doesNotMatch(html, /<iframe|youtube-nocookie/);
    assert.equal(html.match(/data-jsy-state="poster"/g).length, 2);
    assert.match(html, /<a[^>]*class="jsy-poster"[^>]*href="https:\/\/youtu\.be\/aqz-KE-bpKQ"/);
    assert.match(html, /Play Tide, 3&nbsp;minutes 20&nbsp;seconds, from YouTube/);
  },
  async "pictures with a viewer and a row of cards"() {
    const html = await render(
      `<jsy-image-viewer [items]="items" activeId="late">
         <figure jsyImageFigure="pier" priority></figure><figure jsyImageFigure="none"></figure>
       </jsy-image-viewer>
       <section jsyCarousel><h2 jsyCarouselHeading>More</h2>
         @for (id of ["a", "b", "a"]; track $index) {
           <ng-template [jsyCarouselItem]="id">Card {{ id }}</ng-template>
         }
       </section>`,
      {
        imports: [
          media.JsyImageViewer,
          media.JsyImageFigure,
          media.JsyCarousel,
          media.JsyCarouselItem,
        ],
        state: {
          items: [
            { id: "pier", title: "Pier", alt: "The pier", src: "/pier.jpg", srcset: "/s.jpg 640w" },
          ],
        },
      },
    );
    assert.match(html, /<img[^>]*fetchpriority="high"[^>]*srcset="\/s\.jpg 640w"/);
    assert.match(html, /<a[^>]*href="\/pier\.jpg"[^>]*aria-label="Enlarge Pier"/);
    assert.equal(html.match(/Card a/g).length, 1);
  },
  async "an article, a question, saved items and sharing"() {
    const html = await render(
      `<article jsyReading="tides" [readIds]="['rise']" [savedId]="null">
         <h1 jsyReadingHeader>Tides</h1>
         <ng-template jsyReadingSection="rise" heading="The rise"><p>Water comes.</p></ng-template>
         <ng-template jsyReadingSection="fall" heading="The fall"><p>Water goes.</p></ng-template>
       </article>
       <jsy-question [question]="question"/>
       <jsy-recall [card]="{ id: 'low', prompt: 'Low water?', answer: 'Noon' }"/>
       <button jsyButton [jsySaved]="true">Save</button>
       <button jsyButton [jsySave]="list.items[0]" [collection]="list">Save</button>
       <jsy-bookmarks [collection]="list" [history]="{ enabled: true, items: [] }"/>
       <jsy-sharing address="https://example.org/tides" heading="Tides"/>`,
      {
        imports: [
          root.JsyButton,
          content.JsyReading,
          content.JsyReadingSection,
          content.JsyQuestion,
          content.JsyRecall,
          content.JsySaved,
          content.JsySave,
          content.JsyBookmarks,
          content.JsySharing,
        ],
        state: {
          question: {
            id: "unit",
            prompt: "Which unit?",
            options: [
              { id: "m", label: "Metres" },
              { id: "m", label: "never" },
            ],
          },
          list: {
            profileId: "reader",
            revision: 1,
            items: [
              { id: "tides", version: "1", label: "Tides", href: "/tides" },
              { id: "tides", version: "1", label: "never" },
            ],
          },
        },
      },
    );
    assert.match(html, /<h2[^>]*id="rise"[^>]*>The rise</);
    assert.match(html, /1 of 2 read/);
    assert.match(html, /Check the answer/);
    assert.match(html, /Choose one answer\./);
    assert.match(html, /<button[^>]*aria-pressed="true"/);
    assert.match(html, /Nothing watched yet/);
    assert.match(html, /<input[^>]*readonly[^>]*value="https:\/\/example\.org\/tides"/);
    assert.doesNotMatch(html, /never/);
  },
  async "words of the application win over English"() {
    const german = signal({ menu: { back: "Zurück" }, field: { optional: "Freiwillig" } });
    const html = await render(
      `<jsy-field label="Name" optional><input jsyFieldControl></jsy-field>
       <jsy-field label="Ort" optional [labels]="{ optional: 'Kann leer bleiben' }"><input jsyFieldControl></jsy-field>`,
      {
        imports: [forms.JsyField, forms.JsyFieldControl],
        providers: [root.provideJsyLabels(() => german)],
      },
    );
    assert.match(html, />Freiwillig</);
    assert.match(html, />Kann leer bleiben</);
  },
  async "consent waits for the browser"() {
    let started = false;
    const html = await render(
      `<jsy-consent-gate purpose="films"><ng-template>never</ng-template></jsy-consent-gate>
       <p *jsyIfAllowed="'films'; else wait">never</p><ng-template #wait>never</ng-template>
       <button jsyConsentOpen>Privacy choices</button>
       <section jsyConsentNotice></section>`,
      {
        imports: [
          consent.JsyConsentGate,
          consent.JsyConsentNotice,
          consent.JsyConsentOpen,
          consent.JsyIfAllowed,
        ],
        providers: [
          consent.provideJsyConsent({
            purposes: () => [{ id: "films", label: "Films", detail: "From Harbour Films." }],
          }),
        ],
        setup: () =>
          consent.whenAllowed("films", () => {
            started = true;
          }),
      },
    );
    assert.equal(started, false);
    assert.doesNotMatch(html, /never/);
    // Neither the question nor the frame says anything that the answer could change.
    assert.match(html, /<section[^>]*jsyconsentnotice=""[^>]*hidden=""/);
    assert.doesNotMatch(html, /Allow: Films/);
    assert.match(html, /data-jsy-state="waiting"/);
    // Nothing is chosen for the reader and both answers look the same.
    assert.doesNotMatch(html, /<input[^>]*name="purpose"[^>]*checked/);
    const [, refuse, accept] =
      /class="([^"]*)"[^>]*>Refuse all<.*?class="([^"]*)"[^>]*>Accept all</s.exec(html);
    assert.equal(refuse, accept);
  },
  async "signing in and short forms"() {
    const html = await render(
      `<jsy-short-form label="The harbour letter" note="Only for the letter." [send]="send"/>
       <jsy-short-form label="Join" [send]="send" [fields]="fields" state="already"/>
       <section [jsySignIn]="'entry'">
         <jsy-passkey [run]="send"><div class="jsy-separator">or</div></jsy-passkey>
         <jsy-new-password label="New password" suggest [avoid]="['Ines']"/>
         <jsy-password label="Password" name="word"/>
         <jsy-one-time-code label="Code" length="8"/>
         <button jsyButton jsyResend="30"></button>
         <jsy-recovery-codes application="Harbour desk" [codes]="['first-anchor', 'second-anchor']"/>
         <jsy-code-app key="ANCHORABCD" link="https://harbour.example" picture="key.svg"/>
       </section>`,
      {
        imports: [
          people.JsyShortForm,
          signIn.JsySignIn,
          signIn.JsyPasskeyButton,
          signIn.JsyNewPassword,
          signIn.JsyPassword,
          signIn.JsyOneTimeCode,
          signIn.JsyResend,
          signIn.JsyRecoveryCodes,
          signIn.JsyCodeApp,
          root.JsyButton,
        ],
        state: {
          send: async () => "done",
          fields: [{ name: "code", label: "Code", type: "code" }],
        },
      },
    );
    // An address must never end up in a link or a log, also without a script.
    assert.match(html, /<form[^>]*method="post"[^>]*aria-label="The harbour letter"/);
    assert.match(html, /<input[^>]*autocomplete="email"/);
    assert.match(html, /You are already on the list/);
    assert.match(html, /autocomplete="new-password"/);
    assert.match(html, /<input[^>]*type="password"[^>]*autocomplete="current-password"/);
    assert.match(html, /<button[^>]*type="button"[^>]*>Suggest one</);
    assert.match(html, /12 characters or more/);
    assert.match(html, /--jsy-code-length: ?8/);
    assert.match(html, /autocomplete="one-time-code"/);
    assert.match(html, /Sign in with a passkey/);
    assert.match(html, /<button[^>]*type="button"[^>]*>Send a new code</);
    assert.match(html, /first-anchor\nsecond-anchor<\/code>/);
    assert.match(html, /I have kept them in a safe place/);
    assert.match(html, /<img[^>]*src="key.svg"[^>]*alt="Picture for the camera of the app"/);
    assert.match(html, /ANCH ORAB CD/);
    assert.doesNotMatch(html, /<a[^>]*harbour\.example/);
  },
  async "the frame of an application begins in the form that the server expects"() {
    const page = (providers) =>
      render(
        `<div class="jsy-shell"><jsy-app-menu [entries]="entries" address="/boats/north"/></div>
         <nav jsyBreadcrumbs [steps]="[{ href: '/boats', label: 'Boats' }]" here="North"></nav>
         <jsy-appearance-button/>
         <jsy-segmented label="Boat" name="boat" [options]="boats" value="tern"/>`,
        {
          imports: [
            frame.JsyAppMenu,
            frame.JsyBreadcrumbs,
            frame.JsyAppearanceButton,
            frame.JsySegmented,
          ],
          providers,
          state: {
            entries: ["Today", "Boats", "Tides", "Lamps", "Crew", "Letters"].map((label) => ({
              href: `/${label.toLowerCase()}`,
              label,
            })),
            boats: [
              { value: "skua", label: "Skua under repair" },
              { value: "tern", label: "Tern on her way to us" },
            ],
          },
        },
      );
    const wide = await page([]);
    assert.doesNotMatch(wide, /<button[^>]*popovertarget[^>]*>[\s\S]*>More</);
    assert.match(wide, /<a[^>]*href="\/boats"[^>]*aria-current="true"/);
    assert.match(wide, /<input[^>]*type="radio"[^>]*value="tern"[^>]*checked/);
    assert.match(wide, /<nav[^>]*aria-label="Where you are"/);
    assert.match(wide, /aria-current="page"[^>]*>North</);
    assert.match(wide, /aria-label="Appearance: /);
    const narrow = await page([frame.provideJsyFirstRoom(() => 24)]);
    assert.match(narrow, />More</);
    assert.match(narrow, /<select[^>]*name="boat"/);
    assert.match(narrow, /<option[^>]*value="tern"[^>]*selected/);
    assert.doesNotMatch(narrow, /type="radio"/);
  },
  async "notifications and comments"() {
    const html = await render(
      `<jsy-bell [icon]="icon" [entries]="entries" [unread]="140" allHref="/notifications"/>
       <section filter [jsyInbox]="[]"></section>
       <section [jsyComments]="comments" [send]="send" [href]="address" [limit]="600"
         [orders]="[{ id: 'old', label: 'Oldest' }, { id: 'new', label: 'Newest' }]" order="new"></section>`,
      {
        imports: [people.JsyBell, people.JsyInbox, people.JsyComments],
        state: {
          icon: { d: "M4 17h16", solid: false, surface: "" },
          entries: [
            {
              id: "a",
              title: "Tomas replied",
              time: "2026-12-24T10:55:00Z",
              unread: true,
              href: "/a",
            },
            { id: "b", title: "A copy is complete", time: "not a time" },
          ],
          send: async () => {},
          address: (id) => `/articles/tide#comment-${id}`,
          comments: [
            {
              id: "1",
              author: { name: "Oona Kask" },
              time: "2026-05-16T11:05:00Z",
              text: "<img src=x onerror=alert(1)> Hello",
              replies: [
                {
                  id: "2",
                  author: { name: "Nadia Berg" },
                  time: "bad",
                  text: "Yes",
                  role: "Author",
                },
              ],
            },
            { id: "3", author: { name: "Pavel" }, time: 0, text: "secret words", state: "removed" },
          ],
        },
      },
    );
    assert.match(html, /aria-label="Notifications, 99\+ unread"/);
    assert.match(html, /Thursday, December(?:&nbsp;|\u00a0)24,(?:&nbsp;|\u00a0)2026/);
    assert.match(html, /No notifications yet/);
    assert.doesNotMatch(html, /<img src/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; Hello/);
    assert.doesNotMatch(html, /secret words/);
    assert.match(html, /This comment was removed/);
    assert.match(html, /<article[^>]*id="comment-2"/);
    assert.match(html, /href="\/articles\/tide#comment-1"/);
    assert.match(html, /<summary[^>]*>1 reply</);
    // Before the application starts, a list shows what is chosen and not its first line.
    assert.match(html, /<option[^>]*value="new"[^>]*selected/);
    assert.doesNotMatch(html, /<option[^>]*value="old"[^>]*selected/);
  },
  async "events, previews and uploads"() {
    const html = await render(
      `<jsy-live-event heading="Night watch" start="2099-01-16T19:00:00Z" end="2099-01-16T20:00:00Z"
         timeZone="Europe/Helsinki" [viewers]="3"/>
       <jsy-live-event heading="Broken" start="soon" end="later"/>
       <jsy-live-label start="2020-01-16T19:00:00Z" end="2020-01-16T20:00:00Z" state="recording"/>
       <article jsyPreview><div label="First light" jsyPreviewFrame="/a.png" film="/a.webm"></div></article>
       <jsy-uploads label="Add to the library" [queue]="queue"/>`,
      {
        imports: [
          people.JsyLiveEvent,
          people.JsyLiveLabel,
          people.JsyPreview,
          people.JsyPreviewFrame,
          forms.JsyUploads,
        ],
        setup: (page) => {
          page.queue = forms.uploadQueue({ send: async () => {} });
        },
      },
    );
    assert.match(
      html,
      /Friday, January(?:&nbsp;|\u00a0)16,(?:&nbsp;|\u00a0)2099 at 9:00\s*(?:&nbsp;)?PM \(Helsinki\)/u,
    );
    assert.match(html, /download="night-watch\.ics"/);
    assert.match(html, /href="data:text\/calendar/);
    assert.match(html, /data-jsy-state="recording"[^>]*>Recording</);
    // The film has no address before somebody asks for it.
    assert.match(html, /<video/);
    assert.doesNotMatch(html, /<(?:video|source)[^>]*\ssrc=/);
    assert.match(html, /aria-label="Preview of First light"/);
    assert.match(html, /Add to the library/);
  },
  async "page head, preferences and router"() {
    const html = await render(`<jsy-route-progress/><router-outlet/>`, {
      imports: [site.JsyRouteProgress, RouterOutlet],
      providers: [
        provideRouter([]),
        site.provideJsyNavigation(),
        root.provideJsyPreferences({ defaults: { theme: "teal" } }),
        { provide: site.JSY_SITE, useValue: { name: "Harbour", address: "https://example.org" } },
      ],
      setup: () =>
        site.pageHead(() => ({ title: "Tides", address: "/tides", data: { name: "</script>" } })),
    });
    assert.match(html, /<title>Tides · Harbour<\/title>/);
    assert.match(html, /rel="canonical" href="https:\/\/example\.org\/tides"/);
    // A value must not end the script around it.
    const [, facts] = /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s.exec(html);
    assert.equal(JSON.parse(facts).name, "</script>");
    assert.match(html, /<body[^>]*data-jsy-theme="teal"/);
  },
  async "the start script in the guide is the one of the library"() {
    const page = await readFile("projects/docs/src/examples/preferences/body-start.html", "utf8");
    const [, script] = /<script>(.*?)<\/script>/is.exec(page);
    assert.equal(script, root.jsyPreferencesScript());
  },
  async "times and numbers follow the language, its plurals and the zone of the application"() {
    const formats = signal({ timeZone: "Europe/Helsinki" });
    const copies = { one: "copie", few: "copii", other: "de copii" };
    // The browsers and Node do not use the same kind of space everywhere.
    const plain = (text) => text.replaceAll(/\s/g, " ");
    await live(
      () => root.injectFormats(),
      async (say) => {
        assert.deepEqual(
          [0, 1, 3, 20, 101].map((count) => plain(say.count(count, copies))),
          ["0 copii", "1 copie", "3 copii", "20 de copii", "101 copii"],
        );
        assert.equal(plain(say.count(1240, copies)), "1.240 de copii");
        assert.deepEqual(
          [0, 40, 200, 3599.7, 4830, 99_000, 273_600].map((time) => plain(say.duration(time))),
          [
            "0 secunde",
            "40 de secunde",
            "3 minute 20 de secunde",
            "1 oră",
            "1 oră 21 de minute",
            "1 zi 4 ore",
            "3 zile 4 ore",
          ],
        );
        assert.equal(plain(say.size(2_440_000)), "2,4 MB");
        assert.equal(plain(say.percent(0.42)), "42 %");
        assert.equal(plain(say.list(["Nord", "Sud", "Est"])), "Nord, Sud și Est");
        const now = Date.UTC(2026, 11, 20, 22, 30);
        assert.equal(say.moment("2026-12-20T01:15:00Z", now), "ieri la 03:15");
        // The zone arrives later, for example with the first answer of a device.
        formats.set({ timeZone: "Europe/London", temperature: "fahrenheit" });
        assert.equal(say.moment("2026-12-20T01:15:00Z", now), "azi la 01:15");
        assert.equal(plain(say.temperature(100)), "212 °F");
        assert.equal(plain(say.temperature(-17.8)), "0 °F");
        for (const missing of [null, undefined, Number.NaN, Infinity])
          for (const name of ["number", "percent", "size", "temperature", "duration", "moment"])
            assert.equal(say[name](missing), "necunoscut", `${name} of ${missing}`);
        assert.equal(say.count(null, copies), "necunoscut");
        assert.equal(say.moment("no date"), "necunoscut");
      },
      [
        { provide: LOCALE_ID, useValue: "ro" },
        root.provideJsyFormats(() => formats),
        root.provideJsyLabels({ formats: { unknown: "necunoscut" } }),
      ],
    );
  },
  async "a draft waits until its record arrives"() {
    const kept = JSON.stringify({ base: { name: "Ana" }, draft: { name: "Ana Maria" } });
    const entries = new Map([["visit", kept]]);
    const store = {
      read: (key) => entries.get(key) ?? null,
      write: (key, value) => (value === null ? entries.delete(key) : entries.set(key, value)),
    };
    await live(
      () => {
        const draft = signal({ name: "" });
        const save = async () => {};
        return { draft, session: forms.formSession({ draft, keepAs: "visit", save }) };
      },
      async ({ draft, session }) => {
        assert.equal(entries.get("visit"), kept);
        session.load({ name: "Ana" });
        assert.equal(draft().name, "Ana Maria");
        assert.equal(session.restored(), true);
        session.load({ name: "Bo" });
        assert.equal(draft().name, "Bo");
        await until(() => entries.size, 0);
      },
      [{ provide: root.JSY_STORE, useValue: store }],
    );
  },
  async "a failed list loads again when the connection is back"() {
    await live(
      () => {
        const connection = inject(root.JsyConnection);
        const list = resource({
          loader: async () => {
            if (!connection.online()) throw new Error("No answer");
            return ["row"];
          },
        });
        connection.report(false);
        return { connection, list: root.resourceState(list) };
      },
      async ({ connection, list }) => {
        await until(list.state, "offline");
        connection.report(true);
        await until(list.state, "ready");
      },
    );
  },
  async "a page about another record does not show the one before"() {
    const answers = new Map();
    await live(
      () => {
        const id = signal("north");
        const record = resource({
          params: id,
          loader: ({ params }) =>
            new Promise((done) => {
              answers.set(params, () => done(params));
            }),
        });
        return {
          id,
          list: root.resourceState(record),
          page: root.resourceState(record, { subject: id }),
        };
      },
      async ({ id, list, page }) => {
        await until(() => answers.has("north"), true);
        answers.get("north")();
        await until(list.value, "north");
        assert.equal(page.value(), "north");
        id.set("pier");
        await until(list.state, "refreshing");
        assert.equal(list.value(), "north");
        assert.equal(page.value(), undefined);
        assert.equal(page.state(), "loading");
        await until(() => answers.has("pier"), true);
        answers.get("pier")();
        await until(page.value, "pier");
      },
    );
  },
  async "search, commands, filters and more"() {
    const html = await render(
      `<jsy-search label="Search the library" action="/results" recent="library" inline [options]="options" value="old pi"/>
       <button jsyOpenCommands>Go to a page</button>
       <jsy-command-dialog [options]="options"/>
       <jsy-filter-bar label="Filter the library" [groups]="groups" [total]="3" [value]="{ kind: ['film'] }"/>
       <jsy-load-more [shown]="10" [total]="40" href="?shown=20"/>`,
      {
        imports: [
          find.JsySearch,
          find.JsyOpenCommands,
          find.JsyCommandDialog,
          find.JsyFilterBar,
          find.JsyLoadMore,
        ],
        state: {
          options: [
            { id: "old", label: "Old pier", href: "/stations/old", group: "Stations" },
            { id: "new", label: "New quay", href: "/stations/new", group: "Stations" },
          ],
          groups: [
            {
              id: "kind",
              label: "Kind",
              choices: [
                { value: "film", label: "Films", count: 3 },
                { value: "report", label: "Reports", count: 0 },
              ],
            },
          ],
        },
        setup: () => find.pageCommands(() => [{ id: "print", label: "Print" }]),
      },
    );
    assert.match(html, /<form[^>]*action="\/results"/);
    assert.match(html, /<input[^>]*role="combobox"[^>]*name="q"[^>]*value="old pi"/);
    assert.match(html, /<mark[^>]*>Old<\/mark>/);
    assert.doesNotMatch(html, /New quay/);
    assert.match(html, /<dialog[^>]*jsy-search-dialog/);
    assert.match(html, /<input[^>]*type="checkbox"[^>]*name="kind"[^>]*value="film"/);
    assert.match(html, /aria-label="Remove Films"/);
    assert.match(html, /10 of 40/);
    assert.match(html, /<a[^>]*rel="next"[^>]*href="\?shown=20"/);
  },
  async "rows to tick and the bar below them"() {
    const html = await render(
      `<table [jsySelection]="chosen"><thead><tr><th jsySelectShown></th></tr></thead>
         <tbody>@for (id of ids; track id) { <tr><td [jsySelectRow]="id" [label]="'Report ' + id"></td></tr> }</tbody></table>
       <section jsySelectionBar label="Selected reports" [selection]="chosen" [shown]="ids" [matches]="312"></section>
       <section jsySelectionBar label="To compare" [selection]="chosen" [items]="items" limit="3"></section>
       <section jsySelectionBar label="Nothing" [selection]="none"></section>`,
      {
        imports: [
          data.JsySelectionTable,
          data.JsySelectShown,
          data.JsySelectRow,
          data.JsySelectionBar,
        ],
        state: {
          ids: ["a", "b"],
          chosen: root.JsySelection.of(["a", "z"]),
          none: root.JsySelection.none,
          items: [
            { id: "a", label: "Report a" },
            { id: "z", label: "Report z" },
          ],
        },
      },
    );
    assert.match(html, /aria-label="Select Report b"/);
    assert.match(html, /2 selected/);
    assert.match(html, /1 not shown here/);
    assert.match(html, /aria-label="Remove Report z"/);
    assert.match(html, /Room for one more/);
    assert.match(html, /<section(?=[^>]*aria-label="Nothing")[^>]* hidden/);
  },
  async "site header with the section of this page"() {
    const html = await render(
      `<header jsySiteHeader [sections]="sections" searchAction="/results" hideOnScroll>
         <a class="jsy-identity" href="/">Harbour</a>
         <div jsySiteSlot="account">Nadia</div><div jsySiteSlot="foot">Sign out</div>
       </header>`,
      {
        imports: [site.JsySiteHeader, site.JsySiteSlot],
        providers: [provideRouter([{ path: "**", children: [] }]), site.provideJsyNavigation()],
        state: {
          sections: [
            { label: "Stations", groups: [{ links: [{ label: "North", href: "/north" }] }] },
            { label: "Home", href: "/" },
          ],
        },
      },
    );
    assert.match(
      html,
      /<header[^>]*class="jsy-masthead jsy-masthead--sticky"[^>]*data-jsy-away="false"/,
    );
    assert.match(html, /<a[^>]*href="\/"[^>]*aria-current="page"[^>]*>Home</);
    assert.match(html, /<div[^>]*class="jsy-masthead__account"[^>]*>Nadia</);
    assert.match(html, /<form[^>]*role="search"[^>]*action="\/results"/);
    assert.match(html, /<a[^>]*class="jsy-identity"/);
    const own = await render(
      `<header jsySiteHeader sticky [sections]="[]">
         <ng-template jsySiteSearch><jsy-search label="Search the harbour" action="/results"/></ng-template>
       </header>`,
      {
        imports: [site.JsySiteHeader, site.JsySiteSearch, find.JsySearch],
        providers: [provideRouter([{ path: "**", children: [] }])],
      },
    );
    assert.match(own, /jsy-masthead__search[\s\S]*<label[^>]*>Search the harbour<[\s\S]*>Cancel</);
  },
};

const results = await Promise.allSettled(Object.values(checks).map((check) => check()));
let failed = 0;
for (const [index, name] of Object.keys(checks).entries()) {
  const { status, reason } = results[index];
  console.log(status === "fulfilled" ? "ok" : "FAILED", name);
  if (status === "rejected") {
    failed += 1;
    console.error(String(reason?.stack ?? reason).slice(0, 1500));
  }
}
process.exitCode = failed ? 1 : 0;
