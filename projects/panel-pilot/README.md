# Control panel

Run a gateway update and restart in a single browser tab. All reports, commands and faults are simulated. The panel does not connect to a device.

## Run locally

Use the repository’s [Node.js version](../../.node-version) and [pnpm version](../../package.json). From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm css
pnpm panel
```

Open [Control panel](http://127.0.0.1:4212/). The app installs the packed JSY Angular and CSS libraries against its own lockfile. Neither guide needs to be running.

## Open the intended workspace

1. Open **Simulation controls** and set **Next report** to **Different gateway**. Choose **Start over** to try that response at startup.
2. Check that the warning identifies the mismatch and that readings and maintenance actions are absent.
3. Choose **Reconnect**. A valid report from GW-07 opens the workspace. Try the other startup faults in the same way.

**Read report** injects a single response into the current session. **Start over** clears the request and activity in this tab first. The compatibility setting lasts until you change it. After 90 seconds, readings expire and an open review can no longer submit. **Refresh report** obtains a new observation.

## Verify the running service

1. In **Simulation controls**, select **Missing dependency** under **Update compatibility** and choose **Read report**. Open **Review update**. The dependency is named and installation is disabled.
2. Cancel. Select **No conflict** and read a new report. Open a fresh review and choose **Install update**.
3. Check **Last observed**. Relay is still at 2.4.0. Choose **Check version** once to see the old release running, then again to verify 2.5.0.

A configuration conflict, an incompatible build or a missing rollback copy also blocks the update. The pilot uses a fixed stable channel and shows whether rollback is available. It does not execute a rollback.

## Verify a restart

Choose **Review restart**, then **Restart gateway**. Readings disappear while disconnected.

| Action       | Expected evidence                                                             |
| ------------ | ----------------------------------------------------------------------------- |
| Reconnect    | The gateway replies on the previous boot. The restart remains unconfirmed.    |
| Check boot   | The boot number increases. Access is still pending.                           |
| Check access | A later report confirms access on that same boot. Maintenance actions return. |

To interrupt verification, choose **Cached report** and **Read report**. Reconnect to continue without submitting the request again. Reloading checks the pending request against a new report. The activity list restarts on reload and retains up to 50 entries while open. Pausing the list freezes its view while new reports still arrive.

## Implementation and tests

- [Report validation and command rules](src/panel.ts) check identity, schema, release, readings, chronology and the reviewed report number.
- [Simulated responses](src/simulator.ts) advance on explicit checks. This deterministic fixture cannot establish real network, device or update behaviour.
- [The application](src/app.ts) stores the baseline and pending request in session storage. [The template](src/app.html) renders the installed components with [JSY styles](src/styles.css).

Run `pnpm test` for the state transitions. After installing the consumers and Chromium as described in the [repository instructions](../../README.md), run `pnpm run test:panel` for the production and audit browser checks. The browser tests only serve files from the built panel.
