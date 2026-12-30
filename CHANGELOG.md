# Changelog

## 1.0.0-rc.1

30 December 2026. The first release candidate.

**What it is**

- Ready controls for Angular 22 with the look of JSY CSS. A control does the keyboard, the focus, the touch and the words for a screen reader. Your application keeps its data and decides about every change.
- Forms with their labels and errors, lists with search, several values in one field, dates and periods with a calendar, files and uploads, forms in steps, and saving that keeps the words after a failure and shows a conflict.
- A text editor with tools, keys and a preview. It stores plain Markdown and builds the page from it without HTML from the text.
- Tables of thousands of rows that sort, search, choose and print as if every row was there, a grid for thousands of pictures, pages, filters and joint actions.
- Live logs with search and saving, a history of changes, charts with their numbers in a table, measurements, running work and inspections.
- Dialogs, questions before an action, menus, tabs, messages, loading and error states, video and sound with captions, comments, signing in with passwords, codes and passkeys.
- It renders on a server. English words stand beside each control, and every one can be replaced.
- Eighteen entries, so that an application loads only what it imports. A page with one button loads 2.3 KB of the library.
- Handles for your own tests, a starter to copy, two sample applications and a guide with a working example of every control.

**How it was tested**

- The complete test of exactly this package ran on computers of GitHub with Linux. It has 383 checks of single controls and 425 checks of the guide with every page wide and on a phone. Both sample applications also ran from start to end, without a failure. Before that, 380 rule tests passed.

  | Browser                         | Passed     | Failed | Left out |
  | ------------------------------- | ---------- | ------ | -------- |
  | Chromium 161                    | 807 of 808 | 1      | 0        |
  | Firefox 162                     | 799 of 808 | 1      | 8        |
  | WebKit 27, the engine of Safari | 798 of 808 | 1      | 9        |

- Two checks failed, and what a person notices stands below. Choosing among 2,000 pictures is too slow in Firefox and WebKit. On a slow computer it is in Chromium too, which then passed 806. The length of a film touches its play sign in Chromium, on a phone with large and wide letters.
- Left out are touches of a finger or a pen that the test tool cannot make in that browser. All of them passed in Chromium.
- An earlier build also ran in Chromium 123, Firefox 125 and WebKit 17.4. What differs in such old browsers stands below.
- Four clean applications installed the package and were built with it. A server rendered every control.
- Built twice, with the same files both times.

**What to know**

- It works with exactly one build of JSY CSS. `pnpm peers check` says when another one is installed.
- The README inside the package and under the tag still shows the old command with `--strict-peer-dependencies`. In a new Angular application pnpm then stops because of two build tools of Angular. The command in the README of this repository is right.
- Pasting into the text editor brings the words and the bullets of a list. Bold words and headings of another page arrive as plain words.
- Firefox shows the sign of its own calendar beside the one of a date field and offers no way to hide it. Both work.
- In Safari 17 and 18.0 the first message of `JsyNotify` stays invisible, and buttons that come later into a comment can stay away. In Safari 17 the picture before a film is a low strip. The cause lies in JSY CSS 1.0.0-rc.2, and its next candidate corrects it.
- In a grid of very many pictures the marks of a choice show late. In Firefox one tick shows after about 0.3 seconds with 1,000 pictures and 0.6 seconds with 2,000. In Chromium, the engine of Chrome and Edge, one tick stays quick, and "Select all" needs a quarter of a second with 1,000 pictures and half a second with 2,000. In WebKit, the engine of Safari, "Select all" needs about one second with 250 pictures, four with 1,000 and up to nine with 2,000, and the page does not answer meanwhile. These times come from a busy computer. The cause lies in JSY CSS 1.0.0-rc.2. Its next candidate makes a single tick quick, and "Select all" in WebKit stays slow for now.
- When the length of a film stands on its picture, it can touch the edge of the round play sign. This happens on a phone with the text at 200 % and wide letters, such as Verdana. Both can still be read, and the whole picture can be pressed. The cause lies in JSY CSS.
- Printing a long table puts every row into the page. 1,000 rows need little. 50,000 rows need 2 to 4 GB of memory and up to a minute.
- In browsers of early 2024, such as Chrome 123, Firefox 125 and Safari 17.5, a menu or a calendar opens in the middle of the window and not beside its button.
- Firefox 125 does not find the place in a long grid of pictures after a return. Firefox 162 does.
- All of these runs were on Linux. An earlier build passed on Windows 11, this one has not run there yet.
- Not tried yet: Safari itself, a real phone, a real passkey, a real film service, a person who works with a screen reader and printing on real paper.
- Download the package from this repository. It is in no registry.
