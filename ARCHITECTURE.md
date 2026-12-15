# JSY Angular architecture

**Proposed contract for review.** The paths and examples below describe the target for the first implementation.

## How an interaction crosses the boundary

Consider a panel that compares two records. The application reports a mismatch and supplies the available actions. A user selects **Review**. A dialog opens, places focus on the review content and presents the supplied details.

| Responsibility                                                                                   | Owner                                       |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Dialog surface, focus indicator, spacing, button variants and compact layout                     | [JSY CSS](https://github.com/24vlh/jsy-css) |
| Accessible names, keyboard interaction, focus movement, close requests and focus restoration     | JSY Angular                                 |
| What the mismatch means, who may act, whether to allow dismissal, when to retry and what to save | Application                                 |

If the user requests a retry, the component emits the record identifier. The application performs the operation and supplies pending, success or failure state. A mismatch alone can never cause a component to change a record, grant permission or start another operation.

## Component contracts

- Prefer native controls. Use `Jsy` for exported class names, `jsyButton`-style attributes on native elements and `jsy-` element names for composite controls. Use standalone declarations, strict templates, typed inputs and outputs, and stable identifiers. Provide projection slots for content and actions.
- Keep keyboard focus, active tabs and other transient interaction state close to the control. Document who owns each value, the default, the events emitted and how cancellation works. Treat caller data as read-only.
- A controlled dialog receives `opened` and emits `closeRequested` with a reason. It remains open until the caller accepts. Restore focus after close, with a fallback if the opener disappeared.
- The application supplies routes, data access, product text, artwork, authorisation, validation policy and persistent preferences. Components expose the choices and results. They never install a global theme, choose a product identity or silently write preferences.
- Guard browser-only work during server rendering. Release observers, timers, event listeners and media resources when their owner changes or is destroyed. Ignore late results for a previous resource. A media integration loads external resources only when the host explicitly enables it.

## Using CSS

The application loads one compatible installation of `@24vlh/jsy-css`. For the button example, use `all.css` or `foundation.css` plus `components/button.css`. Every Angular guide lists the exact styles its example needs.

Map inputs to public classes, attributes and native states. For instance, `variant="primary"` adds `jsy-button--primary` to `jsy-button`. Use documented part classes on the rendered HTML. Changing an Angular wrapper must leave the visual contract intact.

Keep all reusable styling in CSS. No component stylesheets, private selectors, hard-coded inline appearance or duplicate token values. If an overlay genuinely needs a runtime measurement, expose the measured value through a documented CSS custom property. CSS owns its interpretation and fallback. Clear the value when the measurement expires.

## One package

Build `@24vlh/jsy-angular` with the Angular CLI library builder (`@angular/build:library`) in partial compilation mode following the [Angular Package Format](https://angular.dev/tools/libraries/angular-package-format). Publish a single package with explicit entry points. Start with the root. Add secondary entry points as the corresponding groups are implemented and tested.

| Import                          | Intended use                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `@24vlh/jsy-angular`            | Common primitives, links, tabs, disclosures, dialogs and other shared controls |
| `@24vlh/jsy-angular/forms`      | Form integration, validation presentation and coordinated fields               |
| `@24vlh/jsy-angular/content`    | Editorial collections, navigation and reading tools                            |
| `@24vlh/jsy-angular/media`      | Galleries, players and playlists                                               |
| `@24vlh/jsy-angular/operations` | Application shells, panes, metrics, status, progress and review controls       |

Secondary entries can use the root. Keep the root independent of them and avoid circular imports between groups. Export supported symbols explicitly. Keep demonstration services and fixtures outside the library. Importing a button must never initialise a player, load a dashboard or require a forms adapter.

Declare Angular core, common and JSY CSS as required peers. Isolate forms-specific imports and make the forms peer optional only after testing a consumer without it. Document any additional peer and stylesheet requirements per entry. Consumers install compatible versions and lock their selection. The library never bundles a second copy of CSS.

## Documentation and tests

| Location                | Responsibility                                                                  |
| ----------------------- | ------------------------------------------------------------------------------- |
| `projects/jsy-angular/` | Library sources, secondary entries and explicit public APIs                     |
| `projects/docs/`        | Angular documentation and test application, routes, examples and synthetic data |
| `tests/`                | Installed consumer checks, browser journeys and accessibility tests             |
| `scripts/`              | Build, local preview and verification commands                                  |

The planned `pnpm dev` server runs on loopback port 4200. Give each capability a direct URL with a live example, native HTML equivalent, imports, inputs, outputs, keyboard behaviour and failure cases. Show the actual packages side by side under the same theme and density. Link to the CSS reference for the visual contract. Keep examples usable at full page size. Both examples run locally even when the separate CSS guide is offline.

Provide a website example and an operational panel. In the panel, open a review with the keyboard, reject dismissal, simulate a failed retry, retry successfully and return focus. Verify loading, empty and stale data, narrow windows, zoom, reduced motion and keyboard-only use. Assert that the component leaves input records unchanged. Check that the actual shared component handled the interaction.

## Compatibility and releases

Build and pack the library. Install that archive and an exact CSS version in a clean consumer with its own lockfile. Before a CSS release exists, use a separately built CSS archive pinned to a specific build and checksum. Fail the check if the archive is unavailable or its checksum differs. Keep both builds independent of sibling directories and source aliases.

Test the minimum supported peers and the current supported combination. Record exact versions in the test results. Compile a button-only application and inspect delivered code, styles and network requests. Then run the full guide against the installed packages. Check the package contents, declarations and source maps for unintended material.

Version Angular independently. Use a patch for compatible fixes, a minor release for additions and a major release for breaking contracts or removal of supported peers. Test any new CSS requirement before changing its peer range. A CSS-only fix does not require an Angular release.

For each release, tag the reviewed commit, preserve the tested archive and checksum, and document compatible versions and migration steps in release notes. Keep the guide focused on current usage. Applications upgrade deliberately and retain their previous dependency lock for rollback.
