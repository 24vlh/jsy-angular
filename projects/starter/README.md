# Starter application

A small application to copy. It has a frame with navigation, a list with search, order, pages and a panel, a form that saves safely, display settings, and a test that uses all of it as a person would. The visits in it are samples.

## Copy it

1. Create an application with Angular 22 and download the three files that the [start page](../../README.md) names into its folder.

   ```sh
   pnpm dlx @angular/cli@22 new my-app --ssr --style css --package-manager pnpm
   ```

2. Replace the folder `src/app` and the files beside it with the `src` folder of this starter. Keep `src/server.ts`.
3. Install the packages, then run the test and the application.

   ```sh
   pnpm add --ignore-scripts --strict-peer-dependencies ./jsy-css-1.0.0-rc.2.build.214.tgz ./jsy-angular-1.0.0-rc.1.build.141.tgz
   pnpm add --save-dev @angular/cdk@22
   pnpm exec ng test --watch=false
   pnpm exec ng serve
   ```

## Make it yours

- `visits.ts` is the only file that knows where the records come from. Put your requests there.
- `words.ts` holds the words of the application and of the JSY controls.
- `config.ts` holds the routes, the name and address of the site and the first colours.
- A new name for the stored display settings belongs into `config.ts` and into the script in `index.html`. `jsyPreferencesScript()` writes that script.

## What the application has to do

- **Rights.** Hiding a button protects nothing. The server decides for every request who may read, change or delete a record.
- **Checks.** The rules in the form help people to fill it in. The server checks every value again and answers with a reason that people can read.
- **Data.** The samples are gone after a reload. The server keeps the records and says when somebody else changed one in the meantime. Throw `JsyConflict` in `save` for that, and the form lets people choose a version.
