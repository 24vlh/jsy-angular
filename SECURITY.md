# Security

Report a weakness privately with [Report a vulnerability](https://github.com/24vlh/jsy-angular/security/advisories/new), not in a public issue. Say which version you use, what somebody could do and the steps that show it. Leave out real passwords, keys and personal data.

The newest version gets the correction. JSY Angular looks for no updates by itself, so watch the [releases](https://github.com/24vlh/jsy-angular/releases).

The library sends no request by itself. Your application loads and saves, and its server decides who may do what. A hidden or closed button protects nothing.

These parts deserve the closest look:

- `JsyMarkdown` and the preview of the text editor. They read a text that somebody else may have written. They build Angular elements from it and never insert HTML, and they draw a link only when it opens a page, a mail or a call.
- The controls of `/sign-in`. They hand passwords, codes and passkeys to your application and store none of them.
- `JSY_STORE`. Display settings, drafts and saved places stand readable in the storage of the browser.
- `jsyPreferencesScript()`. A page with a content security policy has to allow this one script.
