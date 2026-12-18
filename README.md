# JSY Angular

JSY Angular adds typed behaviour to native controls styled by [JSY CSS](https://github.com/24vlh/jsy-css). The root entry provides buttons, icons, dialogs, display controls, result announcements, tabs and command menus. Import field feedback, searchable selection, quantity, date/time, guided forms and the file chooser from `@24vlh/jsy-angular/forms` in the same package. The `@24vlh/jsy-angular/operations` entry provides scoped selection, record inspection, a resizable workspace, sortable results, reorderable lists, change reviews, per-item outcomes, live logs, measurement status, trend inspection, inspection findings, developer interfaces and code files. Use `@24vlh/jsy-angular/content` for reading progress, bookmarks, section navigation, sharing previews, answer cards and saved items. Use `@24vlh/jsy-angular/media` for card carousels, image viewers, captioned video and programme queues.

## Install the release candidate

Use an Angular application with `@angular/core` and `@angular/common` in the range `^22.3.3`. The tested version is 22.3.3. Download these two archives and their accompanying `.sha256` files to your application root.

- [JSY CSS 1.0.0-rc.3](https://github.com/24vlh/jsy-css/releases/tag/v1.0.0-rc.3) provides `jsy-css-1.0.0-rc.3.tgz`.
- [JSY Angular 1.0.0-rc.3](https://github.com/24vlh/jsy-angular/releases/tag/v1.0.0-rc.3) provides `jsy-angular-1.0.0-rc.3.tgz` and requires this exact CSS version.

Compare each archive’s SHA-256 digest with its checksum. Install both packages in one command and keep both files available to your builds. Registry publishing remains disabled.

```sh
pnpm add ./jsy-css-1.0.0-rc.3.tgz ./jsy-angular-1.0.0-rc.3.tgz
```

Import the stylesheet once in the application’s global CSS.

```css
@import "@24vlh/jsy-css/all.css";
```

Use a standalone component to check styling and input handling. Import `Counter` in a parent component and place `<app-counter />` in its template. The button stops accepting clicks after five additions.

```ts
import { Component, signal } from "@angular/core";
import { JsyButton } from "@24vlh/jsy-angular";

@Component({
  selector: "app-counter",
  imports: [JsyButton],
  template: `
    <div class="jsy">
      <button jsyButton type="button" variant="primary"
        [disabled]="count() >= 5" (click)="add()">Add one</button>
      <output>{{ count() }} of 5</output>
    </div>
  `,
})
export class Counter {
  readonly count = signal(0);

  add() {
    this.count.update((value) => value + 1);
  }
}
```

## Choose an icon group and visual class

Import `JsyIcon` from the root entry and choose a group from JSY CSS. The drawing is inline, so the control also works offline. This button emits an event for the parent to handle. Import `BackupButton` in the parent and place `<backup-button (requested)="startBackup()" />` inside a `.jsy` container where `startBackup()` is your own handler.

```ts
import { Component, output } from "@angular/core";
import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import desktop from "@24vlh/jsy-css/icons/desktop.json";

@Component({
  selector: "backup-button",
  imports: [JsyButton, JsyIcon],
  template: `
    <button jsyButton type="button" (click)="requested.emit()">
      <svg [jsyIcon]="icons.backup" context="desktop"></svg> Back up
    </button>
  `,
})
export class BackupButton {
  readonly icons = desktop;
  readonly requested = output<void>();
}
```

The group supplies the drawing. The optional `context` input sets its visual class independently. Use `saas` (default), `desktop`, `workstation`, `website` or `social`. For example, keep `icons.backup` and change only `context` to `saas` for a lighter treatment. The `size` input accepts `compact`, `standard` (default) or `large`. Keep the action name on the button. The SVG is decorative.

Use a bundler with JSON imports. Enable `resolveJsonModule` in your TypeScript configuration if needed. Replace `desktop.json` with `core.json`, `website.json`, `saas.json` or `social.json` and choose a key from that group. The [CSS catalogue](http://127.0.0.1:4201/icons.html) lists keys. With selective CSS, load foundation, icon and button styles. The [Buttons guide](http://127.0.0.1:4200/buttons) includes a working example and the size and accessibility rules.

## Try disk recovery

The [disk recovery pilot](projects/disk-pilot/README.md) runs independently of the guides. It records attempts in the browser and runs a separate local connector with SQLite for simulated devices. With the tools and CSS prepared as below, run `pnpm pilot` and open [Disk recovery](http://127.0.0.1:4211/). Under **Simulation controls**, select **Interrupt after the next commit**. Review a connection and reopen the window to recover its results.

## Try the control panel

Run `pnpm panel` after preparing the tools and CSS below. Open the [control panel](http://127.0.0.1:4212/) and choose **Review restart**. The first reply still identifies the previous boot. Follow the [control panel walkthrough](projects/panel-pilot/README.md) to check startup failures, release restrictions, verified rollback, access after maintenance and the client profile shared by Directory and Relay. Choose **Remote access** to [test travel readiness](projects/panel-pilot/README.md#check-remote-access-before-travelling) after a certificate change. For sign-in and session checks, open [Practice sign-in](http://127.0.0.1:4212/?start=signin) in a fresh tab and follow the [sign-in walkthrough](projects/panel-pilot/README.md#sign-in-once). All readings and commands are simulated in the current tab.

## Try the guide

Use the Node.js version in `.node-version`, Git and the pnpm version in `package.json`. From this repository run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm css
pnpm dev
```

`pnpm css` builds an exact public CSS commit in a temporary directory, verifies the SHA-256 digests of the package, guide stylesheet, three example films and their posters, and keeps them in `.cache`. Run it once per CSS pin or when upgrading a cache without the guide films. The documentation app uses the same shell styles as the HTML guide. The Angular library ships no stylesheets or media. The [pin and checksum](scripts/css.mjs) let a clean clone work without a CSS checkout. `pnpm dev` builds the Angular archive, checks registry policy metadata for the guide lock, installs the guide offline from the prepared store and starts the [local guide](http://127.0.0.1:4200/). The separate HTML reference on port 4201 is optional.

- [Dialogs](http://127.0.0.1:4200/dialogs) lets you edit a report title. Press Escape after editing to see how the host declines dismissal. Save, inspect the simulated failure and retry. Focus returns to the opener.
- [Buttons](http://127.0.0.1:4200/buttons) covers a copy limit, a toggle, bulk archiving and a reading list. Change the read-only setting during a save to test independent busy and disabled inputs.
- [Labelled fields](http://127.0.0.1:4200/fields) shows how to present errors without losing a hint. Check `BAY-01`, then check `BAY-02` before the first reply arrives. Only the latest result applies.
- [Display settings](http://127.0.0.1:4200/display) shows how to adjust reading density, switch a weather card to night mode and preview a set of preferences. Enable **Confirm changes** in the article to apply or cancel a choice.
- [Result announcements](http://127.0.0.1:4200/notifications) shows two simultaneous results. Retry the export, dismiss the notices by keyboard and pause a timed reading.
- [Tabs](http://127.0.0.1:4200/tabs) lets you compare automatic and manual selection. Close Activity while the readings load. Focus moves to Notes and the previous reply stays out of that view.
- [Command menus](http://127.0.0.1:4200/menus) keeps the primary action separate. Enable **Refresh while open** to see a command become unavailable without losing focus.
- [Searchable selection](http://127.0.0.1:4200/searchable-selection) keeps the accepted station while you type. Replace `pier` with `outer` to try searches that finish in reverse order.
- [Quantity input](http://127.0.0.1:4200/quantities) lets you step in quarter metres. Refresh the limit during an edit, correct the reading and save zero.
- [Date and time](http://127.0.0.1:4200/date-time) lets you save a day without a time. Compare it with midnight, then change the date during a simulated availability check.
- [Guided forms](http://127.0.0.1:4200/guided-forms) shows how a destination changes the steps. Review a team folder, switch to this device and save. Import the sample and try a replacement with an unsupported version.
- [File chooser](http://127.0.0.1:4200/files) accepts files from the native picker or a drop. Choose **Try two files**, then **Try empty file**. The first list remains available. The preview keeps only names and sizes in memory.
- [Selection and inspection](http://127.0.0.1:4200/record-inspector) lets you check Basin log B24, inspect Pier survey P08 and filter by **Pier**. Choose **Review selected** to see B24 listed as hidden.
- [Resizable workspace](http://127.0.0.1:4200/workspace) lets you resize a list and inspect a reading. Open Pier survey P08, adjust the divider and narrow the window until the panes stack. Widen it again to recover the split and the reading.
- [Sortable results](http://127.0.0.1:4200/records) keeps the current page visible while a request runs. Sort by **Reports**, open page 2 and search for **Pier**. Choose a slow or failed reply to try Cancel and Retry.
- [Reorderable lists](http://127.0.0.1:4200/reorder) opens with two editable lists. Try saving a new export priority and reverting the next move. In **Quick access**, choose **Arrange**, then move **Files** up twice with the keyboard or drag it to the top. Compare **Cancel** with **Save order**, then try **Refresh tools** during a move.
- [Review and confirmation](http://127.0.0.1:4200/review) compares the verified and proposed schedules. Type **Harbour**, change the workspace and switch back. Start a fresh review with **Lost reply** and inspect the same attempt.
- [Outcomes and recovery](http://127.0.0.1:4200/outcomes) follows three reports through an archive transfer. Inspect the Wind log, retry it alone and compare both attempts before accepting the verified copy.
- [Developer interfaces](http://127.0.0.1:4200/developer) combines a handbook, a four-step setup, a file tree, a diff and a searchable reference. Select **Import a plan**, import Harbour and then try Estuary. Restore the last valid plan after the conflicting fields are reported.
- [Code files](http://127.0.0.1:4200/code) lets you compare the markup and script for a connection badge. Check **Hold next reply**, copy the script, load the next version and release the reply. Try manual selection in the export example.
- [Reading progress](http://127.0.0.1:4200/reading) follows a field journal. Save **The missing minute**, follow the second citation and return to it. Visit another page, then come back and choose **Resume**. The journal keeps your marks in memory until reload.
- [Sharing preview](http://127.0.0.1:4200/sharing) switches between an article, the whole programme and a specific second. Move the slider and inspect the address before copying it. Try **Get help link** to recover from a denied clipboard write.
- [Answer cards](http://127.0.0.1:4200/answer-cards) compares immediate feedback with a whole-card flip. Swap the diagrams, test your recall and try returning a delayed result after revising a set of answers.
- [Saved items and resume](http://127.0.0.1:4200/bookmarks) keeps saved passages and audio cues separate from optional playback history. Try a late removal after a catalogue change and preview the same notebook import twice.
- [Card carousel](http://127.0.0.1:4200/carousel) lets readers browse film notes, follow article links and download artwork. Load more films at either end and try the same controls on a narrow screen.
- [Programme queue](http://127.0.0.1:4200/queue) pairs films with chapter links. Open the poster, load an earlier film and retry the first later request. [Jump to the evening crest](http://127.0.0.1:4200/queue#tide-quay-13) to open the theatre paused at 13 seconds.
- [Video player](http://127.0.0.1:4200/video) pairs native controls with timed captions and a transcript. Jump to the crest at seven seconds, interrupt the recording and retry from the same frame.
- [Image viewer](http://127.0.0.1:4200/images) opens illustrations from a collection, allows inspection at original size and restores focus to the selected link. Try replacing a damaged proof on retry.
- [Inspection findings](http://127.0.0.1:4200/inspection) keeps the report conclusion separate from the selected finding. Choose **Editor**, select **Updated certificate** and check again. The document still needs review. Try **Hold reply**, switch documents and release the old reply.
- [Trend inspection](http://127.0.0.1:4200/trends) compares incoming and outgoing traffic at the same time. Select **Show incoming peak** and move five minutes later twice. Explore the missing readings at 09:04 and 09:06 in the first window with the slider or table.
- [Measurement status](http://127.0.0.1:4200/metrics) separates zero, missing and stale readings. Refresh Studio with **No response**. Dismiss the error and inspect the last confirmed sample. Choose **Hold reply**, refresh again, switch to Workshop and release the old reply.
- [Live activity](http://127.0.0.1:4200/live-logs) follows incoming messages without moving a paused window. Select lines 8 and 9, filter by **Copy** and review both lines. Add two batches to see the expiry count. Resume to return to the newest messages.
- [Application panels](http://127.0.0.1:4200/cards) shows an editable report and a chart with a data drawer. Copy its ID, edit the notes and check the actions in a short window.

Choose **Code** on any example to inspect and copy the files behind it. Each control page includes a **Quick implementation** with HTML, TypeScript and parent setup. The **Full implementation** separates the component, template and service. The API tables explain how the controls communicate with your application. The last section lists the imports for the full example. The [CSS guide](http://127.0.0.1:4201/) covers plain HTML. The guide stores display preferences locally when available. The examples keep data in memory.

## Use the controls

Import standalone components and directives from `@24vlh/jsy-angular`. The app loads `@24vlh/jsy-css/all.css` or the foundation and individual component styles. A single button needs only `foundation.css` and `components/button.css`.

```html
<div class="jsy">
  <button jsyButton type="button" variant="primary" [busy]="saving()" (click)="save()">
    Save changes
  </button>
</div>
```

Import `JsyField` and `JsyFieldControl` from `@24vlh/jsy-angular/forms`. Use `foundation.css` and `components/field.css` for the [label, native input and messages](projects/docs/src/examples/fields/report-fields.component.html). Supply a unique control ID. The application decides when to validate, what to display and where to move focus on submit. This entry needs no Angular Forms dependency.

`JsySurface` applies CSS settings to its element. For example, `[jsySurface]="{ density: 'compact' }"` sets the spacing and inherits the surrounding colours and text size. Pass the accepted settings signal to `[jsyDisplayControls]="settings"` on a separate form for each preview. The [example host](projects/docs/src/examples/display/reading-preview.component.ts) handles proposed changes, confirmation and reset.

Give `JsyAnnouncements` stable result IDs, text, a region label and a focusable return target. The [report example](projects/docs/src/examples/notifications/report-results.component.ts) handles dismissal and retry. Load the foundation, button, notice and toast styles.

Give `JsyTabs` an ordered list, a unique ID prefix, the accepted key and a [template for the active view](projects/docs/src/examples/tabs/station-views.component.html). Use the foundation and tabs styles. The [host](projects/docs/src/examples/tabs/station-views.component.ts) can decline a selection and owns the lifetime of the data.

Give `JsyCommandMenu` a labelled trigger, a unique menu ID and commands with stable IDs. The [station example](projects/docs/src/examples/menus/station-commands.component.html) projects a primary button and a trigger icon. Use the foundation, button, popover and menu styles. Include the icon styles when showing an icon.

Import `JsySearchSelect` from `@24vlh/jsy-angular/forms`. Pass the accepted option separately from the result list. The [search host](projects/docs/src/examples/searchable-selection/station-search.component.ts) returns the request ID with each result and validates the choice. Use the foundation, button, field and combobox styles.

Use `JsyQuantity` and `JsyDateTime` from the same forms entry. Each needs foundation and field styles plus `components/quantity.css` or `components/date-time.css` respectively. The [depth editor](projects/docs/src/examples/quantities/depth-editor.component.ts) rechecks the draft after a limit changes. The [visit editor](projects/docs/src/examples/date-time/visit-editor.component.ts) stores local date and clock strings and ignores replies for superseded edits.

Use `JsyGuidedForm` on a native form with a `JsyFormStep` section for each eligible step. Both come from the forms entry. Load the foundation and steps styles. The [report plan](projects/docs/src/examples/guided-forms/report-plan.component.html) also uses field, choice, button and disclosure styles. Its [host](projects/docs/src/examples/guided-forms/report-plan.component.ts) handles validation, review and saving. The [service](projects/docs/src/examples/guided-forms/report-plan.service.ts) provides the sample and import rules.

Use `JsyFileChooser` from the forms entry. Load the foundation, field, file and button styles. The [example](projects/docs/src/examples/files/report-attachments.component.html) also uses choice and icon styles. Each picker or drop proposes a complete batch. Your application checks it and supplies accepted rows with stable IDs. The [example rules](projects/docs/src/examples/files/report-attachments.service.ts) simulate a delayed decision and discard superseded results.

Import `JsyScopedSelection` from `@24vlh/jsy-angular/operations`. Load the foundation, button, choice and collection styles. The [archive desk](projects/docs/src/examples/record-inspector/archive-desk.component.html) also uses field, notice and dialog styles. Send the visible records, all checked IDs and the inspected ID together with a revision. The [sample application](projects/docs/src/examples/record-inspector/archive-desk.service.ts) checks that revision before accepting a request and reconciles merged or retired records during refresh.

Import `JsyWorkspace` from the operations entry. Load the foundation, button and field styles plus `patterns/workspace.css`. The [reading layout](projects/docs/src/examples/workspace/log-workspace.component.html) also uses `components/data.css` for the measurements. Project the list and details separately. The example uses `components/icon.css` for the optional Sidebar SVG in `jsyWorkspaceToggleIcon`. The [example host](projects/docs/src/examples/workspace/log-workspace.component.ts) sets the allowed percentages, keeps the width in memory and chooses which reading to inspect.

Import `JsyResultWindow` and `JsySort` from the operations entry. Load foundation, button, table and pagination styles. The [station table](projects/docs/src/examples/records/station-table.component.html) also uses field styles for search. Supply one accepted snapshot alongside the matching rows. The [example host](projects/docs/src/examples/records/station-table.service.ts) handles filtering, sort order, pagination, cancellation and late replies.

Import `JsyReorder` from the operations entry. Load foundation, button, icon and reorder styles. The [shortcut example](projects/docs/src/examples/reorder/quick-access.component.html) also uses card, choice and launcher styles. Pass the saved order, movable IDs and revision together. The component keeps a draft while you arrange the shortcuts. The [proposal check](projects/docs/src/examples/reorder/tools.ts) verifies the revision, IDs and fixed positions before accepting a new order.

Import `JsyReview` from the operations entry. Load foundation, button, field, comparison, dependencies, dialog and notice styles. The [delivery example](projects/docs/src/examples/review/report-schedule.component.html) also loads `components/card.css` for the workspace heading. It supplies the reviewed facts and a unique ID prefix. This example requires the workspace name. Omit `phrase` when a confirmation button is sufficient. The [example host](projects/docs/src/examples/review/report-schedule.service.ts) accepts one request per review ID and keeps the last verified schedule visible while the outcome is unknown.

Import `JsyOutcomes` from the operations entry. Load foundation, button, status, outcomes, progress and choice styles. The [archive example](projects/docs/src/examples/outcomes/archive-results.component.html) also uses `components/card.css` for the batch heading, field styles for history and the `JsyReview` styles for retry confirmation. Supply one immutable snapshot with an action for each eligible row. The [report archive](projects/docs/src/examples/outcomes/archive-results.service.ts) checks replies against the original request, retains each attempt and accepts verified reports individually.

Import `JsyReading` and `JsyReadingSection` from the content entry. Use foundation, contents, prose, link and document styles. Include button for saving, choice and progress for read marks, and figure for the [journal](projects/docs/src/examples/reading/light-journal.component.html) illustration. The [service](projects/docs/src/examples/reading/light-journal.service.ts) accepts marks and a bookmark for one edition. The [print guide](projects/docs/src/examples/reading/print-guide.component.html) shows the bookmark on its own.

Import `JsySharing` from the content entry. Load foundation, field, segmented, button, icon and actions styles. The [article](projects/docs/src/examples/sharing/article-link.component.ts) supplies one public address. The [film](projects/docs/src/examples/sharing/film-links.component.html) adds the figure style and a [service](projects/docs/src/examples/sharing/film-links.service.ts) to build timed links and handle device requests. The [help dialog](projects/docs/src/examples/sharing/help-link.ts) uses the dialog style.

Import `JsyQuestion` and `JsyRecall` from the content entry. Load foundation and answer-card for [recall](projects/docs/src/examples/answer-cards/mental-recall.ts). Include button, choice and the question pattern for [answer selection](projects/docs/src/examples/answer-cards/tide-practice.component.html). The [service](projects/docs/src/examples/answer-cards/tide-practice.service.ts) evaluates each selection and returns option marks and a message.

Import `JsyProgrammeQueue` from the media entry. The [study pair](projects/docs/src/examples/queue/study-pair.component.html) places an ordered list alongside one player. The [theatre](projects/docs/src/examples/queue/tidal-cinema.component.html) uses a native dialog and the [service](projects/docs/src/examples/queue/tidal-cinema.service.ts) pages the catalogue. The [listening notes](projects/docs/src/examples/queue/chapter-notes.ts) use the queue without a mounted video. Load the playlist pattern alongside the component styles shown in the guide.

Import `JsyPlayer` from the media entry. Load foundation, icon, button, figure, video, notice and disclosure. The [quick example](projects/docs/src/examples/video/basin-lesson.component.ts) builds captions from the transcript. The [studio](projects/docs/src/examples/video/tide-studio.component.html) also uses field and card. Its [service](projects/docs/src/examples/video/tide-studio.service.ts) switches recordings and refreshes the stream URL. Save the downloads shown in each example in `public/films/` or supply your own media.

Import `JsyImageViewer` and `JsyImageFigure` from the media entry. Load foundation, icon, button, dialog, figure and the gallery pattern. The [route map](projects/docs/src/examples/images/route-map.component.html) has a single opener. The [harbour collection](projects/docs/src/examples/images/harbour-prints.component.html) shares one viewer across its prints. The [proof](projects/docs/src/examples/images/proof-copy.ts) replaces an unavailable image.

Import `JsyCarousel` and `JsyCarouselItem` from the media entry. Load foundation, icon, button, card, link and the carousel pattern. The [reading list](projects/docs/src/examples/carousel/sky-stories.component.html) renders one link per template. The [film programme](projects/docs/src/examples/carousel/film-programme.component.html) uses a [service](projects/docs/src/examples/carousel/film-programme.service.ts) to add titles while leaving the current link in place.

Use `JsySave` alongside `JsyButton` and bind `JsyBookmarks` to the same collection. The [article](projects/docs/src/examples/bookmarks/save-article.component.ts) uses foundation, icon, button, link and collection styles. The [sound journal](projects/docs/src/examples/bookmarks/sound-journal.component.html) adds choice, contents, prose, field, figure and the document pattern. Its [service](projects/docs/src/examples/bookmarks/sound-journal.service.ts) holds bookmarks and playback history in memory. The [import example](projects/docs/src/examples/bookmarks/import-places.ts) uses `compareBookmarks` and the review dialog.

Import `JsyInspection` from the operations entry. Load foundation, button, field, data, status, progress, disclosure and dialog styles plus `patterns/workspace.css`. The [backup example](projects/docs/src/examples/inspection/backup-check.component.ts) supplies a read-only report. The [document example](projects/docs/src/examples/inspection/document-review.component.html) adds the file and icon styles. Its [service](projects/docs/src/examples/inspection/document-review.service.ts) simulates checks, cancellation and output. Selecting a local file only displays its name. All findings are fictional.

Import `JsyTrend` from the operations entry. Load foundation, button, field, table, disclosure and trend styles. The [queue](projects/docs/src/examples/trends/queue-depth.component.ts) supplies one regular series with explicit gaps. The [gateway](projects/docs/src/examples/trends/gateway-history.component.html) adds a comparison series, a source selector and an application command. Its [service](projects/docs/src/examples/trends/gateway-history.service.ts) decides which period to show and how to identify a peak.

Import `JsyMetric` from the operations entry. Load foundation, data, status and button styles. The [gateway](projects/docs/src/examples/metrics/gateway-monitor.component.html) adds the field, notice, toast and dialog styles for its controls. The [service](projects/docs/src/examples/metrics/gateway-monitor.service.ts) handles the simulated clock, per-source reports, failed requests and replies arriving out of order. See [port counters](projects/docs/src/examples/metrics/port-counters.component.ts) for passive measurements.

For a navigation icon, assign the complete group entry to `JsyDeveloperLink.icon`, for example `icon: core.terminal` after importing `core` from `@24vlh/jsy-css/icons/core.json`. The Workstation class draws both paths. Omit `icon` for text-only links.

Import `JsyDeveloper` and `JsyCodeBlock` from the operations entry. Load `@24vlh/jsy-css/developer.css` on its own or use the existing `all.css`. The [handbook](projects/docs/src/examples/developer/kit-handbook.component.html) supplies the header and content. Its [service](projects/docs/src/examples/developer/kit-handbook.service.ts) accepts destination IDs and owns the draft. The [command example](projects/docs/src/examples/developer/command-sample.component.ts) handles a copy request and reports clipboard failure.

Import `JsyCodeFiles` from the operations entry. Load foundation, icon, button, tabs and code styles. The [JSON and TypeScript pair](projects/docs/src/examples/code/sample-pair.component.ts) writes the original text to the clipboard. The [badge example](projects/docs/src/examples/code/badge-source.component.html) adds the choice style and a [service](projects/docs/src/examples/code/badge-source.service.ts) to change versions and delay replies.

Import `JsyLiveLog` from the operations entry. Load foundation, button, status and log styles. Add choice styles for optional line selection. The [build log](projects/docs/src/examples/live-logs/build-log.component.ts) publishes a new immutable snapshot for each file. The [transfer service](projects/docs/src/examples/live-logs/transfer-monitor.service.ts) sorts and deduplicates simulated batches. The [monitor](projects/docs/src/examples/live-logs/transfer-monitor.component.ts) filters the held window and opens a review before copying. Give every new source or access scope a different stream ID.

The [application panel](projects/docs/src/examples/cards/report-panel.component.html) uses `JsyButton` with `variant="negative"` for Discard edits. Add `.jsy-dialog--scroll` to a native dialog with `jsyDialog`. Keep the header, scrolling body and footer as siblings. Use `[compactSteps]="true"` on a guided form to shorten the progress indicator.

The [report editor template](projects/docs/src/examples/dialogs/report-editor.component.html) and [host component](projects/docs/src/examples/dialogs/report-editor.component.ts) show how to open a native modal, supply its name, accept or decline a close request and handle a failed operation. See the [architecture](ARCHITECTURE.md) for the responsibility and packaging boundaries.

## Verify and develop

Run `pnpm css` after installing the tools. It verifies the pinned archive and prepares its Core icon data for type checking. The built controls import icons from the CSS peer in the consuming application. Then run

```sh
pnpm exec playwright install --only-shell chromium
pnpm check
```

Set `CHROMIUM_PATH` to an existing Chromium executable to use that instead. The full check covers public files, formatting, styling boundaries, unit tests, Angular compilation, packed files and installed browser journeys. It builds the guide, both standalone pilots, their test entries for checking installed component and directive instances and a button-only consumer. The [verification workflow](.github/workflows/verify.yml) runs the same checks with read-only repository access.

- `pnpm build` compiles the library. `pnpm run verify:package` packs it and checks the frozen dependency locks, peer resolution and installed bytes for the guide, disk pilot and control panel.
- After changing the library, review the source, run `pnpm adopt` to update all three consumer locks and restart any running previews. Commit the reviewed locks with the change. Changes to consumer code alone require no adoption.
- `pnpm run build:docs` builds the prepared app in `dist/docs/browser`. Serve its routes from the site root with an index fallback. Only the guide needs the additional layout stylesheet.
- `pnpm privacy` checks tracked and new non-ignored files. Review staged content and commit metadata before pushing. No verification command publishes a package or deploys the guide.
