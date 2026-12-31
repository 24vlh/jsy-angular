# Changelog

## 1.0.0-rc.4

31 December 2026. The fourth release candidate. It stands on JSY CSS 1.0.0-rc.5, build 221, like rc.3. No name, input or event of a control changed since rc.3, so replace the package of JSY Angular and nothing else.

**What is better**

- A review that opens right after a change shows the facts of now. In rc.3 `JsyReview` could open with the facts from before, say "The facts changed while this was open" and ask to start again, when its button was pressed before the page had drawn the change.
- "Confirm" in the same moment as a change approves nothing any more that is out of date. The dialog says that the facts changed. Before, your application got the old `reviewId` and had to refuse it itself. Keep that check, because the facts can also change on the way to your server.

**What it costs**

- Nothing that we know of. A page with one button loads as much of the library as in rc.3.

**How it was tested**

- The complete test of exactly this package ran on computers of GitHub with Linux, and in Chromium and Firefox also with Windows Server. It has 392 checks of single controls and 425 checks of the guide with every page wide and on a phone. Both sample applications also ran from start to end, and the README was followed word for word in a new Angular application, in each of the three browsers. Before that, 380 rule tests passed.

  | Browser                         | Passed     | Failed | Left out |
  | ------------------------------- | ---------- | ------ | -------- |
  | Chromium 161                    | 817 of 817 | 0      | 0        |
  | Firefox 162                     | 809 of 817 | 0      | 8        |
  | WebKit 27, the engine of Safari | 808 of 817 | 0      | 9        |
  | Chromium 161 on Windows         | 817 of 817 | 0      | 0        |
  | Firefox 162 on Windows          | 809 of 817 | 0      | 8        |

- Left out are touches of a finger or a pen that the test tool cannot make in that browser. All of them passed in Chromium.
- Four clean applications installed the package and were built with it. A server rendered every control.
- Built twice, with the same files both times.
- The new check of the review changes the facts and presses in one and the same moment. It fails with rc.3 in all three browsers.

**What to know**

- It works with exactly one build of JSY CSS, 1.0.0-rc.5. `pnpm peers check` says when another one is installed.
- "Select all" among very many pictures is still slow in WebKit: about 3 seconds with 2,000 pictures, and the page does not answer meanwhile. In Chromium it needs about 0.25 seconds and in Firefox about 0.4 to 0.6. A single key needs less than 0.3 seconds in all three. These are times of a quiet computer. The cause lies in JSY CSS.
- In the menu "More" of the application shell a word beside a warning sign stands at the right edge. The last point of a chart reaches 6 pixels over the edge of its field when it is the newest value. Both were so in rc.3, and both lie in JSY CSS.
- In your own table every row in the body of a `.jsy-table` is now the anchor for what stands in it with `position: absolute`. The controls of this library need no change.
- Pasting into the text editor brings the words and the bullets of a list. Bold words and headings of another page arrive as plain words.
- Firefox shows the sign of its own calendar beside the one of a date field and offers no way to hide it. Both work.
- Printing a long table puts every row into the page. 1,000 rows need little. 50,000 rows need 2 to 4 GB of memory and up to a minute.
- In browsers of early 2024, such as Chrome 123, Firefox 125 and Safari 17.5, a menu or a calendar opens in the middle of the window and not beside its button.
- Firefox 125 does not find the place in a long grid of pictures after a return. Firefox 162 does.
- The runs on Windows used Windows Server 2025. An earlier build passed on Windows 11.
- Not tried yet: Safari itself, a real phone, a real passkey, a real film service, a person who works with a screen reader and printing on real paper.

## 1.0.0-rc.3

31 December 2026. The third release candidate. It stands on JSY CSS 1.0.0-rc.5, build 221. No name, input or event of a control changed since rc.2, so replace both packages together and nothing else.

**What is better**

- An arrow key in a long list of choices concerns only the two rows between which it moves. Before, every row that was built was checked again at each key, about 100 of them.
- The note of a place on a picture opens beside the marked area and no longer covers it. This comes from the new JSY CSS and needs one thing from you: write the area directly before its number, as the example "Read the notes on a screen" does now. With another order the note opens at its number as before.
- The length of a film stays clear of its play sign in pictures from 160 pixels on, also with the text at 200 % and wide letters. In rc.2 this was so from 320 pixels. This comes from the new JSY CSS too.
- "Select all" among 2,000 pictures takes about 2.9 seconds in WebKit, the engine of Safari, and not 3.1.

**What it costs**

- Nothing that we know of. A page with one button loads as much of the library as in rc.2.

**How it was tested**

- The complete test of exactly this package ran on computers of GitHub with Linux. It has 391 checks of single controls and 425 checks of the guide with every page wide and on a phone. Both sample applications also ran from start to end, and the README was followed word for word in a new Angular application, in each of the three browsers. Before that, 380 rule tests passed.

  | Browser                         | Passed     | Failed | Left out |
  | ------------------------------- | ---------- | ------ | -------- |
  | Chromium 161                    | 816 of 816 | 0      | 0        |
  | Firefox 162                     | 808 of 816 | 0      | 8        |
  | WebKit 27, the engine of Safari | 807 of 816 | 0      | 9        |

- Left out are touches of a finger or a pen that the test tool cannot make in that browser. All of them passed in Chromium.
- Four clean applications installed the package and were built with it. A server rendered every control.
- Built twice, with the same files both times.
- Two checks of speed now count what the browser has to do and no longer the seconds, so a busy computer cannot decide about them. Each one was shown a slow version and noticed it.

**What to know**

- It works with exactly one build of JSY CSS, 1.0.0-rc.5. `pnpm peers check` says when another one is installed.
- "Select all" among very many pictures is still slow in WebKit: about 3 seconds with 2,000 pictures, and the page does not answer meanwhile. In Chromium it needs about 0.25 seconds and in Firefox about 0.4 to 0.6. A single key needs less than 0.3 seconds in all three. These are times of a quiet computer. The cause lies in JSY CSS.
- In the menu "More" of the application shell a word beside a warning sign stands at the right edge. The last point of a chart reaches 6 pixels over the edge of its field when it is the newest value. Both were so in rc.2, and both lie in JSY CSS.
- In your own table every row in the body of a `.jsy-table` is now the anchor for what stands in it with `position: absolute`. The controls of this library need no change.
- Pasting into the text editor brings the words and the bullets of a list. Bold words and headings of another page arrive as plain words.
- Firefox shows the sign of its own calendar beside the one of a date field and offers no way to hide it. Both work.
- Printing a long table puts every row into the page. 1,000 rows need little. 50,000 rows need 2 to 4 GB of memory and up to a minute.
- In browsers of early 2024, such as Chrome 123, Firefox 125 and Safari 17.5, a menu or a calendar opens in the middle of the window and not beside its button.
- Firefox 125 does not find the place in a long grid of pictures after a return. Firefox 162 does.
- All of these runs were on Linux. An earlier build passed on Windows 11, this one has not run there yet.
- Not tried yet: Safari itself, a real phone, a real passkey, a real film service, a person who works with a screen reader and printing on real paper.

## 1.0.0-rc.2

31 December 2026. The second release candidate. It stands on JSY CSS 1.0.0-rc.4, build 219. No name, input or event of a control changed since rc.1, so replace both packages together and nothing else.

**What is better**

- Choosing among thousands of pictures answers at once. With 2,000 pictures one tick in Firefox shows after about 0.06 seconds and not after 0.6. For one choice the library looked at every picture nine times. Now it looks once, and a key that only moves looks at one picture. The new JSY CSS removed its own part of the wait.
- In Safari 17 and 18.0 messages appear, and in Safari 17 the picture before a film fills its frame.
- Keys that come faster than the page is drawn do what they would do on a quick computer. Enter right after the last letter sends a form, a press right after it reaches a button that has just become usable, a step of a guided form keeps the letter that came last, and Shift + Tab returns to the tool, the day or the line where somebody was.
- A long list of choices stays where it is when more rows arrive above and below at the same moment.
- `JsyLoadMore` says how many entries came only after somebody asked for more, and no longer when a filter is cleared.
- After "Stop" in the queue of films the focus returns to a button that can be used at once.
- The length of a film no longer touches its play sign on a phone with large and wide letters. The new JSY CSS makes the sign smaller in a small picture.
- With compact density a pressed quiet button stays inside its card, and the first entry of a table of contents keeps clear of the words above it. Both come from the new JSY CSS.
- A calendar, a menu or the search of the header that opens again just as it closes takes the focus. Chromium had refused it for that moment, and the focus stayed on the button.
- A log keeps showing the newest line, and a paused one keeps its place, when it scrolls in the moment in which the window changes its width.
- A row of a long table stays in its place to the pixel when all others come back.
- The disk sample says when it refuses a connection, because the facts changed while somebody confirmed.
- The README works in a new Angular application, and a check follows it there word for word. It also explains the warning about 500 kB.

**What it costs**

- A page with one button loads 2.9 KB of the library. In rc.1 it was 2.3 KB. The difference is what looks after Enter and an early press.

**How it was tested**

- The complete test of exactly this package ran on computers of GitHub with Linux. It has 390 checks of single controls and 425 checks of the guide with every page wide and on a phone. Both sample applications also ran from start to end, and the README was followed word for word in a new Angular application, in each of the three browsers. Before that, 380 rule tests passed.

  | Browser                         | Passed     | Failed | Left out |
  | ------------------------------- | ---------- | ------ | -------- |
  | Chromium 161                    | 815 of 815 | 0      | 0        |
  | Firefox 162                     | 807 of 815 | 0      | 8        |
  | WebKit 27, the engine of Safari | 806 of 815 | 0      | 9        |

- Left out are touches of a finger or a pen that the test tool cannot make in that browser. All of them passed in Chromium.
- Four clean applications installed the package and were built with it. A server rendered every control.
- Built twice, with the same files both times.

**What to know**

- It works with exactly one build of JSY CSS, 1.0.0-rc.4. `pnpm peers check` says when another one is installed.
- "Select all" among very many pictures is still slow in WebKit, the engine of Safari: about 3 seconds with 2,000 pictures, and the page does not answer meanwhile. In Chromium it needs about 0.25 seconds and in Firefox about 0.4. A single key needs less than 0.25 seconds in all three. These are times of a quiet computer. The cause lies in JSY CSS.
- In a picture narrower than 320 pixels, with the text at 200 % and wide letters, the length of a film can still reach over its play sign. The cause lies in JSY CSS.
- In your own table every row in the body of a `.jsy-table` is now the anchor for what stands in it with `position: absolute`. The controls of this library need no change.
- Pasting into the text editor brings the words and the bullets of a list. Bold words and headings of another page arrive as plain words.
- Firefox shows the sign of its own calendar beside the one of a date field and offers no way to hide it. Both work.
- Printing a long table puts every row into the page. 1,000 rows need little. 50,000 rows need 2 to 4 GB of memory and up to a minute.
- In browsers of early 2024, such as Chrome 123, Firefox 125 and Safari 17.5, a menu or a calendar opens in the middle of the window and not beside its button.
- Firefox 125 does not find the place in a long grid of pictures after a return. Firefox 162 does.
- All of these runs were on Linux. An earlier build passed on Windows 11, this one has not run there yet.
- Not tried yet: Safari itself, a real phone, a real passkey, a real film service, a person who works with a screen reader and printing on real paper.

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
