# How JSY Angular is built

This page is for people who change the library. The guide explains how to use it.

## Who decides what

| Question                                                                      | Answered by                                 |
| ----------------------------------------------------------------------------- | ------------------------------------------- |
| How does it look, move and adapt to its place?                                | [JSY CSS](https://github.com/24vlh/jsy-css) |
| How do keyboard, focus, touch and a screen reader work? Which state is it in? | JSY Angular                                 |
| What does the content mean, who may act, what is saved, sent or tried again?  | The application                             |

The plain HTML examples of JSY CSS are the contract between the first two rows. A control renders the same elements, classes and states. When a look is missing, it is added to JSY CSS first. The library has no styles, colours or sizes of its own, and `pnpm boundaries` refuses them. A value that only the running page knows, such as a percentage, reaches the styles through a documented `--jsy-*` property. Only `position.ts` writes what it measured on the screen, such as the place of a hint.

## Contracts

Every control keeps to these. People who know one control know the others.

- **Native first.** A directive on a native element comes before a component. Values, events, validation and submission stay native where the browser has them.
- **Data in, wishes out.** Data and state come in through inputs. What a person wants comes out through an output. The application answers by changing the input. Until then, the control shows what is accepted. It never sends a request, asks for permission or repeats an action by itself.
- **A setting that is saved at once.** `setting()` shows the wish while the application saves it, and the row says that it is being saved. A refusal brings back what is confirmed, with the reason. When no answer comes in time, the row says that and claims neither success nor failure. What is confirmed always comes from the application.
- **A form from a description.** `describedForm()` takes the fields as data and holds what somebody entered. The names and types of the values come from the description. Only a field that applies can be missing, wrong or in the result. The part draws the fields with the other controls of this entry and adds no look of its own.
- **Values of forms.** A form control has a `value` model. Signal Forms, reactive forms and `ngModel` accept it, and the library does not import `@angular/forms`.
- **Other state.** An open panel or a chosen row is an input with a matching `…Change` output. `[(…)]` works, and so does an application that decides itself. What no application has to refuse, such as the order of comments, is a `model()`. An output without an input only reports and ends in `…Changed`.
- **Words.** English stands beside each control. The input `labels` wins over `provideJsyLabels`, and that wins over English. A set can have gaps. A word with a number is a function. `labels.ts` has the types of all of them.
- **Times and numbers.** `amounts.ts` forms every size, speed and duration, so a file, an upload, a job and a film read alike, with a no-break space before the unit. The zone and the unit of temperatures come from `provideJsyFormats`. An input `timeZone` on a control wins over it, and without both the zone of the reader counts. A value that nobody knows is written as a word and never as 0. The language is `LOCALE_ID` of Angular alone.
- **IDs.** `uniqueId()` counts anew for each page, so the server and the browser agree. An ID that a developer writes stays, and `aria-describedby` keeps its own entries.
- **A press.** Nothing moves while someone holds a button or a finger down, because a press only counts when it ends where it began. What appears or goes when a field loses the focus, and what a server changes at that moment, passes through `Press`: `steady()` for a value that is shown, `after()` for something to do.
- **Work of a server.** A job belongs to the server. The page shows a plain record and keeps no state of its own, so a reload and another device show the same. A record has no time of day, only seconds, because clocks differ. The names and states are those of `Job` in JSY Desktop. Change them in both.
- **Commands.** A public method that does something reads its signals in `untracked()`. Called in an effect, it never makes that effect run again. A method that only answers, such as `allows()`, may be followed. Whatever changes nothing writes nothing: a signal with a list or a record has an `equal` from `same.ts`, and the store gets a value only when it is new. `tests/commands.mjs` calls every public method in an effect and counts. A new method needs a line there.
- **Links.** A link is a real `a` with an address. The browser follows it unless `JSY_FOLLOW_LINK` takes it. `provideJsyNavigation()` gives that to the router. A new tab, a download and another website stay with the browser.
- **Storage.** A control reads and writes only through `JSY_STORE`, by default the local storage of the browser. When it is blocked, entries last as long as the page. A control stores nothing before the person or the application asked for it.
- **Focus.** What opens takes focus, what closes gives it back. When a pressed button disappears, the control names the next sensible place. Focus never falls back to the start of the page.
- **Speech.** A change that people can miss is said in a few words, politely unless it is an error. The first content of a page and a running count are not said.

## Entries

An application imports from the entry that has the control, and nothing loads that it does not import. Entries may use the root entry and never each other in a circle.

| Entry                                                                                                                      | What it loads beside its own controls                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                                                                        | Angular and the JSY CSS icons that its controls show                                                                                   |
| `/forms`, `/data`, `/find`, `/operations`, `/developer`, `/content`, `/media`, `/people`, `/sign-in`, `/frame`, `/consent` | The parts of the root entry and of `/forms` that they use. `/operations` also uses `/data`                                             |
| `/calendar`                                                                                                                | The field, the button and the panel of `/` and `/forms`. It stands apart, so that a page with a few plain fields does not load it      |
| `/charts`                                                                                                                  | The pages of `/data` for a long table. It stands apart, because few applications draw charts                                           |
| `/editor`                                                                                                                  | The pages of `/forms`. It stands apart, because it brings a reader for Markdown                                                        |
| `/described`                                                                                                               | The fields, the search list and the file chooser of `/forms`. It stands apart, so that a page with a few plain fields does not load it |
| `/site`                                                                                                                    | `@angular/router`. No other entry may import it                                                                                        |
| `/testing`                                                                                                                 | `@angular/cdk`. Only for tests, and no other entry may import it                                                                       |

Angular and JSY CSS are peers, the router and the CDK are optional ones. The library has no other dependency. `scripts/verify-package.mjs` lists the largest size of each entry and refuses an archive that breaks one of these rules.

## Rendering on a server

Every control renders without a browser, and the browser takes the page over without building it again. That needs four things:

- **The same first picture.** What only the browser knows comes after the first drawing: the size of the window, the zone, the storage, the time since a moment. `afterNextRender` and `afterRenderEffect` run only there.
- **No extra elements.** The template has to find exactly its own elements. A hint therefore adds its note later.
- **No global objects.** A control takes `DOCUMENT` from Angular and asks it for the window.
- **Nothing left behind.** Timers, listeners and observers start only in the browser and stop with the control.

A stored display setting is unknown to a server. `jsyPreferencesScript()` returns a short script that applies it before the first picture.

## Folders

| Folder                                        | What it has                                                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `projects/jsy-angular`                        | The library, one folder for each entry                                                                      |
| `projects/docs`                               | The guide with an example for every control                                                                 |
| `projects/starter`                            | The small application to begin with                                                                         |
| `projects/disk-pilot`, `projects/panel-pilot` | Two applications with sample data that use the packed library like anyone else                              |
| `tests`                                       | Rules, types, server rendering and browser checks. `tests/parts` is a page full of controls for the browser |
| `scripts`                                     | Building, checking and installing the package                                                               |

`values.json` is the copy of the values that all JSY libraries share. Change it when JSY CSS changes its values.

## Add a part

1. Look at the plain HTML example in JSY CSS. If the look or a state is missing, add it there first.
2. Choose the entry by the task of the person and not by the technique. Export the part and its types from `public-api.ts` there.
3. Put decisions without a screen into a `*-state.ts` file as plain functions. Test them in `tests/*.test.mjs`.
4. Add the English words to the control and their types to `labels.ts`.
5. Render it in `tests/server.mjs`.
6. Add a page to the guide: the shortest example that works, one realistic example, inputs and outputs, keyboard and screen reader. Register it in `catalogue.ts` and `pages.ts`, its styles in `stylesheets.ts`, and link it in `choose.html`.
7. Prove the examples in `tests/guide/<path>.mjs`. What no example shows goes to `tests/parts`.

## Checks

`pnpm check` runs everything. During work, run the part that your change can affect. Take the cheapest place that can prove a behaviour: a rule needs no control, a control needs no browser to render, and only focus, pointer and layout need Chromium.

On GitHub, **Verify** does the same for every change, divided among several computers. **Complete test** adds Firefox and WebKit. Somebody starts it by hand before each version. One computer builds the package, all the others test exactly these files, and one job says whether every check ran in exactly one part. Another one makes a new Angular application on that day and follows the README there word for word, because the packages around this library change without us.

The lock files of the four applications here name the package with its digest, so the same source builds the same package everywhere, and a changed one is refused. After a change in the library run `pnpm adopt`. It writes the new package into these files.

| Command                                        | What it proves                                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `pnpm test`                                    | The rules, the package and the stylesheets that each example names                        |
| `pnpm run test:types`                          | The public types in strict templates                                                      |
| `pnpm run test:server`                         | Rendering without a browser                                                               |
| `pnpm run test:harnesses`                      | The handles of `/testing`, the starter, both pilots, and every public method in an effect |
| `pnpm run verify:package`                      | The packed archive has the right files and sizes and installs in every application here   |
| `pnpm run test:small`                          | An application with one button loads one button                                           |
| `pnpm run test:parts`, `pnpm run test:browser` | Behaviour in Chromium: keyboard, pointer, touch, focus, dark, small and right to left     |
| `pnpm run test:pilot`, `pnpm run test:panel`   | Whole tasks in the two pilots in Chromium                                                 |
| `pnpm lint`, `pnpm boundaries`, `pnpm privacy` | Form of the code, no styles in the library, nothing private in the files                  |

In `tests`, the names say what a file needs. `*.test.mjs` runs in Node on the sources. `types` and `server.mjs` use the built library. `parts` is a page full of controls with its checks in `parts/checks`. `guide` has one file for each page of the guide, and the runner opens every page wide, on a phone and from right to left. The pilots run against the installed package.

`pnpm css` downloads the package of JSY CSS and compares its checksum. Before that version is public, `pnpm css <folder>` takes it from a folder. The checksum stays the same.

## Decisions and reasons

| Decision                                     | Reason                                                                                                         |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The library has no styles                    | A page without Angular and a page with it look the same, and a change happens in one place                     |
| One exact version of JSY CSS                 | A control depends on classes and states. A range would promise pairs that nobody has tested                    |
| The application accepts each change          | Only it knows the rights, the server and the other people who work on the same record                          |
| `@angular/forms` is not imported             | Controls work with every kind of form, and an application without forms does not load it                       |
| The router has its own entry                 | A tool without pages does not install it                                                                       |
| Icons come one by one                        | A set of icons weighs more than most controls                                                                  |
| Words stand beside the control               | An application without translations needs no setup and loads no unused words                                   |
| `resourceState()` keeps the last value       | People go on reading while something loads or fails. `subject` ends that when the page is about something else |
| A failed save is not repeated by itself      | The person sees the reason first. A lost connection is different, because no answer came                       |
| The archive is private and comes from GitHub | The tested file is the published one, and nobody can publish another one by accident                           |

## Versions

A fix without a change for applications raises the last number, an addition the middle one, a changed or removed contract the first one. The release notes name what an application has to change. The published archive is the one that passed the checks.
