# JSY Angular

JSY Angular gives Angular applications ready controls with the look of [JSY CSS](https://github.com/24vlh/jsy-css): dialogs, menus, tabs, searchable lists, forms, a text editor, tables, live logs, charts, video and more. Each control works with keyboard, touch and screen readers. Your application keeps its data and its decisions.

> **This is 1.0.0-rc.3, a release candidate.** Everything planned for 1.0.0 is in it. Its files carry the number of the build that was tested, `1.0.0-rc.3.build.155`. How it was tested and what nobody has tried yet stands in the [changelog](CHANGELOG.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/pictures/guide-dark.png">
  <img src=".github/pictures/guide-light.png" width="860" alt="A page of the guide: the list of controls, and beside it a chart with two lines of boats through the locks. The month that nobody counted leaves a gap">
</picture>

## Install

You need Angular 22.3.3 or a later version 22. JSY Angular works with one exact build of JSY CSS, so install both together. Download these three files into your application folder.

- [jsy-css-1.0.0-rc.5.build.221.tgz](https://github.com/24vlh/jsy-css/releases/download/v1.0.0-rc.5/jsy-css-1.0.0-rc.5.build.221.tgz)
- [jsy-angular-1.0.0-rc.3.build.155.tgz](https://github.com/24vlh/jsy-angular/releases/download/v1.0.0-rc.3/jsy-angular-1.0.0-rc.3.build.155.tgz)
- [SHA256SUMS.txt](https://github.com/24vlh/jsy-angular/releases/download/v1.0.0-rc.3/SHA256SUMS.txt), which knows both packages

The first command says whether the packages are complete and unchanged. The second one installs them.

```sh
sha256sum --check SHA256SUMS.txt
pnpm add --ignore-scripts ./jsy-css-1.0.0-rc.5.build.221.tgz ./jsy-angular-1.0.0-rc.3.build.155.tgz
```

When the two do not fit, pnpm names `@24vlh/jsy-css` among the peer dependencies with issues, and `pnpm peers check` says which version does. In a new Angular application it can also name `@emnapi/core` and `@emnapi/runtime`. They belong to the build tools of Angular and change nothing here. Leave out `--strict-peer-dependencies` there, because it then refuses every package.

Import the styles once in the global stylesheet of the application. The second line adds IBM Plex Sans and is optional.

```css
@import "@24vlh/jsy-css";
@import "@24vlh/jsy-css/fonts.css";
```

The build of a new Angular application then warns that it is larger than 500 kB. That limit counts every file before it is compressed. The whole stylesheet has 440 kB there and travels as about 50 kB. When you accept that, raise `maximumWarning` under `budgets` in `angular.json`.

Put the class `jsy` on the body in `index.html`.

```html
<body class="jsy" data-jsy-theme="teal">
  <app-root></app-root>
</body>
```

## Write your first control

```ts
import { Component, inject, signal } from "@angular/core";
import { JsyButton, JsyIcon, JsyNotify } from "@24vlh/jsy-angular";
import { downloadIcon } from "@24vlh/jsy-css/icons/core.js";

@Component({
  selector: "app-root",
  imports: [JsyButton, JsyIcon],
  template: `
    <button jsyButton type="button" variant="primary" [busy]="working()" (click)="backUp()">
      <svg [jsyIcon]="icon"></svg> Back up
    </button>
  `,
})
export class App {
  private readonly notify = inject(JsyNotify);
  protected readonly icon = downloadIcon;
  protected readonly working = signal(false);

  protected async backUp() {
    this.working.set(true);
    // Your own work belongs here.
    await new Promise((done) => setTimeout(done, 1000));
    this.working.set(false);
    this.notify.show("Backed up");
  }
}
```

The button keeps the keyboard focus while it works and ignores more presses. The message leaves after a while and a screen reader reads it.

To begin with a whole application, copy the [starter](projects/starter/README.md). It has navigation, a list with search, a form and a test.

## Import what you need

Nothing loads that you do not import.

| Import from                     | What it has                                                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `@24vlh/jsy-angular`            | Buttons, icons, hints, dialogs, questions before an action, menus, tabs, messages, loading and error states, people, times, display settings |
| `@24vlh/jsy-angular/forms`      | Labels and errors, lists with search, numbers, dates, files and uploads, forms in steps, saving with conflicts                               |
| `@24vlh/jsy-angular/data`       | Tables of thousands of rows, pages, sorting, selection and joint actions, a list beside its details, order by dragging                       |
| `@24vlh/jsy-angular/find`       | Search with suggestions, filters, a command search for the keyboard                                                                          |
| `@24vlh/jsy-angular/operations` | Live logs with search and saving, a history of changes, measurements, trends, running work, reviews, results of each item, inspections       |
| `@24vlh/jsy-angular/developer`  | Code with colours and copying, code in several files, a frame for reference pages                                                            |
| `@24vlh/jsy-angular/content`    | Reading progress, saved items, sharing, questions and answer cards                                                                           |
| `@24vlh/jsy-angular/media`      | Pictures, image viewer, carousels, video and sound with captions, playlists                                                                  |
| `@24vlh/jsy-angular/people`     | Comments, notifications, short forms, live events, previews                                                                                  |
| `@24vlh/jsy-angular/sign-in`    | Passwords, codes from a message or an app, passkeys, recovery codes, a proof before something important                                      |
| `@24vlh/jsy-angular/frame`      | The menu, the way back, light and dark, one choice in every width, how much room there is                                                    |
| `@24vlh/jsy-angular/consent`    | Asking before something is stored or loaded from elsewhere                                                                                   |
| `@24vlh/jsy-angular/calendar`   | A day, a period, a month in the page                                                                                                         |
| `@24vlh/jsy-angular/charts`     | Lines, columns, stacks, bars and shares, each with its table                                                                                 |
| `@24vlh/jsy-angular/editor`     | A text with tools and a preview, stored as Markdown, and the page that shows it                                                              |
| `@24vlh/jsy-angular/described`  | A form whose fields are described as data                                                                                                    |
| `@24vlh/jsy-angular/site`       | Titles and previews for search engines, focus on a new page, the header of a site. Needs `@angular/router`                                   |
| `@24vlh/jsy-angular/testing`    | Handles for your own tests. Needs `@angular/cdk`                                                                                             |

## See every control

The guide shows each control with working examples, code to copy and its inputs and outputs. Its page “Which part do I need?” goes from a task to the control. Run it on your computer with the versions of Node.js and pnpm named in `.node-version` and `package.json`.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm css
pnpm dev
```

Open <http://127.0.0.1:4200/>. `pnpm css` downloads the matching JSY CSS and checks it.

Two small applications show the controls at work, with sample data only. `pnpm panel` starts a [control panel](projects/panel-pilot/README.md) and `pnpm pilot` starts a [disk manager](projects/disk-pilot/README.md) that recovers from interruptions.

## Change JSY Angular

[Architecture](ARCHITECTURE.md) explains who decides what between a control and an application, and how a release is checked. `pnpm check` runs every check. It needs Chromium, which `pnpm exec playwright install --only-shell chromium` downloads.

## Browsers

JSY Angular needs a browser from 2024 or later: Chrome and Edge 123, Firefox 125, Safari 17.5 or newer. Every release is tested in Chromium, in Firefox and in WebKit, the engine of Safari, on Linux. What is still open in one of them stands in the [changelog](CHANGELOG.md). The oldest of these browsers cannot place a panel beside its button, so a menu opens in the middle of the window there. Nobody has tried Safari itself yet.

## Questions and faults

Open an [issue](https://github.com/24vlh/jsy-angular/issues). Report a weakness that somebody could abuse [privately](SECURITY.md) instead.

## Licence

JSY Angular has the [MIT licence](LICENSE). Keep the notice when you pass the files on.
