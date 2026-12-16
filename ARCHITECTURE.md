# JSY Angular architecture

The root entry provides buttons, dialogs, display controls, result announcements, tabs and command menus. The `forms` entry provides field feedback, searchable selection, quantity, date/time, guided forms and a file chooser. The `operations` entry provides scoped selection, record inspection, a resizable workspace, sortable results, reorderable lists and change reviews. The guide installs one Angular archive and one CSS archive. Content and media remain proposals.

## How an interaction crosses the boundary

Consider a panel that compares two records. The application reports a mismatch and supplies the available actions. A user selects **Review**. A dialog opens, places focus on the review content and presents the supplied details.

| Responsibility                                                                                   | Owner                                       |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Dialog surface, focus indicator, spacing, button variants and compact layout                     | [JSY CSS](https://github.com/24vlh/jsy-css) |
| Accessible names, keyboard interaction, focus movement, close requests and focus restoration     | JSY Angular                                 |
| What the mismatch means, who may act, whether to allow dismissal, when to retry and what to save | Application                                 |

In the [report editor](projects/docs/src/examples/dialogs/angular.ts) the application handles the form submission, simulates a failed request and keeps the draft for retry. Neither directive interprets a report, starts a request or writes a preference.

## Component contracts

- Prefer native controls. Use `Jsy` for exported class names, `jsyButton`-style attributes on native elements and `jsy-` element names for composite controls. Use standalone declarations, strict templates, typed inputs and outputs, and stable identifiers. Provide projection slots for content and actions.
- Keep keyboard focus, active tabs and other transient interaction state close to the control. Document who owns each value, the default, the events emitted and how cancellation works. Treat caller data as read-only.
- `button[jsyButton]` maps `variant` to default, primary, quiet or ink. Native `type`, accessible names and form behaviour belong to the markup. Either `busy` or `disabled` disables the control. Busy also sets `aria-busy`. There is no second activation event.
- `dialog[jsyDialog]` takes `opened` and `titleId`. Set `descriptionId`, `initialFocus` and `returnTarget` when needed. The native modal handles focus containment. Native cancellation emits `closeRequested("cancel")` and calling the exported directive’s `requestClose()` emits `closeRequested("button")`. Keep the dialog mounted and set `opened` to false to accept. The directive closes it, restores focus to the opener or fallback and emits `closed`. Direct native close commands and dialog-method forms bypass that agreement.
- `jsy-field` supplies the label, optional hint and active error for one projected input, select or textarea marked `jsyFieldControl`. Reserve a unique `controlId` and its `-hint` and `-error` suffixes. The directive combines any supplied description IDs with the current messages. The native element keeps its value, constraints and events. The host clears obsolete feedback and ignores stale responses.
- `[jsySurface]` maps the supplied subset of `JsyDisplaySettings` to a JSY CSS surface. Inheritance and system appearance follow CSS. `form[jsyDisplayControls]` reads a signal of accepted settings at the time of each request. It emits `changeRequested` for a supported choice or `resetRequested` on reset. Use form-local radios and single selects. The host picks which choices to offer, whether to accept a change and which settings to restore. The controls reflect the accepted settings after rendering.
- `jsy-announcements` groups incoming entries by ID. The last delivery of an ID supplies the content. The first determines its position. Only new IDs enter the polite or assertive live region. Optional timers count visible time, pause during interaction and emit `dismissRequested` once. The application supplies the labels, chooses urgency and duration and handles dismissals and actions. Removing a focused result moves focus to the next control, a previous one or the supplied return target.
- `jsy-tabs` links stable tab and panel IDs and maintains a single keyboard stop. Arrows, Home and End skip disabled items. Automatic activation requests a change on movement. Manual activation waits for Enter or Space. The host supplies `activeId`, handles `selectionRequested` and owns content, drafts and pending work. Only the active panel mounts its template. If the selected item disappears the list requests an eligible neighbour. The host can provide a focus target for an empty list.
- `jsy-command-menu` owns its native popover, submenu path, keyboard focus and typeahead. Commands have stable IDs. A disabled reason explains an unavailable command without removing it from navigation. An enabled leaf emits `commandRequested`. The host supplies availability and checks whether to run it. A projected primary action works independently.
- `jsy-search-select` owns the temporary query, highlight and popup. The host supplies the accepted option and search results. Each `queryChanged` event carries a request ID. Previous matches stay visible but unavailable while the next response is pending. `selectionRequested` includes the option and result IDs so the host can check both. Only the accepted value belongs in a form submission.
- `jsy-quantity` keeps the draft in a native number input. Named buttons step using the browser’s constraints and retain focus at a limit. `valueChanged` supplies the number or null and a native validity issue. The host decides whether to accept the reading. Changing a bound rechecks the current edit without writing over it.
- `jsy-date-time` groups two native fields with a shared hint and individual errors. `partsChanged` supplies the date and time strings, with null for each missing part and separate validity issues. The host sets required parts, handles availability and chooses any time zone policy.
- Both controls expose the current edit through `read()`. Native form submission reads the edited fields. Check validity before accepting the values. A form reset restores the values supplied by the host.
- `form[jsyGuidedForm]` builds an ordered list from projected `section[jsyFormStep]` elements. The host chooses branches, step IDs, allowed destinations and the accepted step. Navigation requests leave the draft and route with the host. The form focuses a new heading or the first invalid field after rendering. Focus outside the form stays where the user placed it.
- A guided form accepts one review request at a time. The host increments the draft revision on every edit, including a change of destination. A cancelled request, a superseded revision or a changed step invalidates its reply. Pass the original request to `finishReview` before applying a result. The host confirms only a matching reviewed revision and validates replacement data before changing any part of the draft.
- `jsy-file-chooser` presents a native file input and a drop target. Each `filesProposed` event contains one batch. The input clears after selection so the user can choose the same file again. Cancellation and removal requests are separate events. The control restores focus when the host removes the focused row.
- The application decides which files to keep, how to validate them and when to process them. Supply display metadata with unique IDs even for identical names. Keep any accepted file objects with the host for explicit submission. The guide uses metadata only. It never uploads a selection or puts filenames in the address, copied source or saved preferences.
- `jsy-scoped-selection` renders a checkbox and an inspection button for each visible record. A revision identifies the displayed records, the complete checked set and the inspected record. The control reports visible and hidden counts and requests changes against that revision. The application supplies the next accepted state and the inspector content.
- The host checks eligibility, resolves merged and missing records and retires outstanding work when the workspace changes. Preserve checked IDs across filters to review hidden records. Use stable IDs to restore focus after a reorder and provide a focus target for an empty list.
- `jsy-workspace` places the supplied list and detail content in two named panes. The host sets percentage limits, preferred width, a focus fallback and the collapsed state. Changing `listId` identifies a replacement workspace. Handle `sizeChanged`, `resetRequested` and `collapseRequested` in the host. The host chooses how long to remember a width and which record to show.
- Pointer capture keeps a drag local to its divider. The component previews a percentage against the current container and emits a single change on release. Cancellation, loss of capture, a different list, an updated preference or changed container width discards the preview. Keyboard and slider changes are immediate. The CSS container decides when panes stack.
- `jsy-result-window` takes the accepted `JsyResultSnapshot` separately from the transient `JsyResultState<Request>`. The host projects a native table, supplies translated labels and accepts a new snapshot and its rows together. Keep the last accepted snapshot during loading or failure. Discard stale replies by request identity.
- `th[jsySort]` renders a sort button and exposes `aria-sort` only for the current column. `sortRequested` carries a field name and `pageRequested` carries a page number. `cancelRequested` and `retryRequested` carry the original request. The host chooses how to order rows, count them, cancel a request or retry it.
- `jsy-reorder` keeps a working order while the host is in arrange mode. Named buttons and optional drag handles move items between allowed slots. `moveRequested` reports a draft move relative to the next movable ID. Only Save emits `orderProposed`. The host checks its revision and allowed positions before accepting it. Replacing the order, movable set or revision cancels any drag and starts a fresh draft. The host chooses destinations and handles persistence.
- `jsy-review` pins the scope, target, actor, revision, consequences and changes when the dialog opens. A changed snapshot invalidates confirmation even if the original facts return. The host supplies increasing review IDs, the current permission, blockers and any deadline. Optional confirmation text stays in the dialog. `confirmRequested` emits the review ID once. `cancelRequested` closes the review before submission. The host checks authority, timing and idempotency, performs the operation and retains the attempt. Only an unknown outcome offers `inspectRequested` with that attempt ID.
- The application supplies routes, data access, product text, artwork, authorisation, validation policy and persistent preferences. Components expose the choices and results. They never install a global theme, choose a product identity or silently write preferences.
- Guard browser-only work during server rendering. Release observers, timers, event listeners and media resources when their owner changes or is destroyed. Ignore late results for a previous resource. A media integration loads external resources only when the host explicitly enables it.

## Using CSS

The application loads one compatible installation of `@24vlh/jsy-css`. For the button example, use `all.css` or `foundation.css` plus `components/button.css`. Every Angular guide lists the exact styles its example needs.

Map inputs to public classes, attributes and native states. For instance, `variant="primary"` adds `jsy-button--primary` to `jsy-button`. The `negative` variant adds `jsy-button--negative`. The host defines the action and any necessary confirmation. `compactSteps` on a guided form applies `jsy-steps--compact` to its ordered list. Use documented part classes on the rendered HTML. Changing an Angular wrapper must leave the visual contract intact.

Keep all reusable styling in CSS. No component stylesheets, private selectors, hard-coded inline appearance or duplicate token values. For a runtime measurement, expose the measured value through a documented CSS custom property. The workspace passes a bounded percentage through `--jsy-workspace-list` and clears it on collapse. The styling check permits this specific numeric binding only in the workspace component. CSS owns the grid, spacing, stacking threshold and fallback.

## One package

Build `@24vlh/jsy-angular` with the Angular CLI library builder (`@angular/build:library`) in partial compilation mode following the [Angular Package Format](https://angular.dev/tools/libraries/angular-package-format). Publish a single package with explicit entry points. Add secondary entry points as the corresponding groups are implemented and tested.

| Import                          | Intended use                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `@24vlh/jsy-angular`            | Common primitives, links, tabs, disclosures, dialogs and other shared controls                                    |
| `@24vlh/jsy-angular/forms`      | Form integration, validation presentation and coordinated fields                                                  |
| `@24vlh/jsy-angular/content`    | Editorial collections, navigation and reading tools                                                               |
| `@24vlh/jsy-angular/media`      | Galleries, players and playlists                                                                                  |
| `@24vlh/jsy-angular/operations` | Scoped selection, record inspection, resizable workspaces, sortable results, reorderable lists and change reviews |

Secondary entries can use the root. The review reuses the button, dialog and labelled field. The package check matches each generated module and its source map to the entry points that consume it. Keep the root independent of them and avoid circular imports between groups. Export supported symbols explicitly. Keep demonstration services and fixtures outside the library. Importing a button must never initialise a player, load a dashboard or require a forms adapter.

Declare Angular core, common and JSY CSS as required peers. Isolate forms-specific imports and make the forms peer optional only after testing a consumer without it. Document any additional peer and stylesheet requirements per entry. Consumers install compatible versions and lock their selection. The library never bundles a second copy of CSS.

## Documentation and tests

| Location                | Responsibility                                                                  |
| ----------------------- | ------------------------------------------------------------------------------- |
| `projects/jsy-angular/` | Library sources, secondary entries and explicit public APIs                     |
| `projects/docs/`        | Angular documentation and test application, routes, examples and synthetic data |
| `tests/`                | Installed consumer checks, browser journeys and accessibility tests             |
| `scripts/`              | Build, local preview and verification commands                                  |

The `pnpm dev` server runs on loopback port 4200. Give each capability a direct URL with a live example, native HTML equivalent, imports, inputs, outputs, keyboard behaviour and failure cases. Show the actual packages side by side under the same theme and density. Link to the CSS reference for the visual contract. Keep examples usable at full page size. Both examples run locally even when the separate CSS guide is offline.

Every comparison uses the same installed CSS on each side. The plain examples include HTML and JavaScript. Angular examples include a template and component. A separate audit entry uses the package exports to check the installed component and directive instances. The production guide omits the audit entry. The application owns the comparison layout and display settings.

## Compatibility and releases

Build and pack the library. Install that archive and an exact CSS version in a clean consumer with its own lockfile. Before a CSS release exists, use a separately built CSS archive pinned to a specific build and checksum. Fail the check if the archive is unavailable or its checksum differs. Keep both builds independent of sibling directories and source aliases.

The preview tests Angular core, common, platform-browser and router at 22.3.3, the minimum and current locked combination. Test additional supported combinations before widening the tested range. Record exact versions in the test results. Compile a button-only application and inspect delivered code, styles and network requests. Then run the full guide against the installed packages. Check the package contents, declarations and source maps for unintended material.

Version Angular independently. Use a patch for compatible fixes, a minor release for additions and a major release for breaking contracts or removal of supported peers. Test any new CSS requirement before changing its peer range. A CSS-only fix does not require an Angular release.

For each release, tag the reviewed commit, preserve the tested archive and checksum, and document compatible versions and migration steps in release notes. Keep the guide focused on current usage. Applications upgrade deliberately and retain their previous dependency lock for rollback.
