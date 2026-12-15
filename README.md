# JSY Angular

The Angular component library of the JSY Design System. [JSY CSS](https://github.com/24vlh/jsy-css) supplies the visual rules. JSY Angular adds typed inputs, reusable interaction and accessible behaviour. The application decides what an action means.

**Build preview.** The library currently exports an empty module. Components and the interactive guide are planned. The preview archive is for testing and cannot be published.

## Verify a checkout

Use the Node.js version in `.node-version` and the pnpm version in `package.json`. Run both commands from the repository root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
```

`pnpm check` checks public files, runs Biome, checks the library for styling overrides and runs the tests. It type-checks templates and TypeScript, builds the library and inspects `dist/jsy-angular.tgz`. An offline installation in a temporary project verifies that the package entry resolves. This test skips automatic peer installation while the module is empty. Component integration will require the actual CSS and Angular peers.

Use `pnpm format` to apply formatting, `pnpm lint` to check it, `pnpm test` for focused tests and `pnpm typecheck` to run the Angular compiler. Run `pnpm build` followed by `pnpm run verify:package` to repeat the package checks.

Run `pnpm privacy` before pushing. It checks tracked and new non-ignored files for restricted paths, email addresses, credential patterns and unreviewed assets. Inspect staged changes and commit metadata yourself as well. The [verification workflow](.github/workflows/verify.yml) runs after a push and on pull requests. It has read-only access and never publishes a package.

## Proposed button API

Import `JsyButton` from `@24vlh/jsy-angular` in the consuming component. Load the CSS foundation and button styles once in the application.

```html
<div class="jsy" data-jsy-density="compact">
  <button jsyButton type="button" variant="primary" (click)="save()">Save changes</button>
</div>
```

The native button handles keyboard activation. `JsyButton` applies the documented button classes. The application supplies `save()` and decides when saving is allowed.

Read the [Angular architecture](ARCHITECTURE.md) for package boundaries, component responsibilities, documentation and testing.
