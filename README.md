# JSY Angular

The Angular component library of the JSY Design System. [JSY CSS](https://github.com/24vlh/jsy-css) supplies the visual rules. JSY Angular adds typed inputs, reusable interaction and accessible behaviour. The application decides what an action means.

**Design proposal.** This repository currently documents the intended interface. The package and interactive guide are still to be built.

## A button in a compact toolbar

Import `JsyButton` from `@24vlh/jsy-angular` in the consuming component. Load the CSS foundation and button styles once in the application.

```html
<div class="jsy" data-jsy-density="compact">
  <button jsyButton type="button" variant="primary" (click)="save()">Save changes</button>
</div>
```

The native button handles keyboard activation. `JsyButton` applies the documented button classes. The application supplies `save()` and decides when saving is allowed.

Read the [Angular architecture](ARCHITECTURE.md) for package boundaries, component responsibilities, documentation and testing.
