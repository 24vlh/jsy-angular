# Control panel

Review a service update, recover an interrupted release and check a gateway restart in a single browser tab. All reports, commands and faults are simulated. The panel does not connect to a device.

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

A configuration conflict, an incompatible build or a missing rollback copy also blocks the update. The pilot uses a fixed stable channel.

## Recover an interrupted release

1. Open **Simulation controls**, select **Interrupted release** under **Next report** and choose **Start over**.
2. **Review update** is disabled. Expand **Release details** to inspect the target. The same restriction applies there. A restart is still available.
3. Choose **Check recovery**. During repair the gateway also prohibits a restart. Choose **Check recovery** again. The new report lifts the hold.
4. To compare, select **Release warning only** and choose **Read report**. The warning leaves the actions available.

You can also interrupt an accepted update. Read an **Interrupted release** report before checking the running version. Follow **Check recovery** to resume verification of the original request.

## Reject a mismatched review

In **Simulation controls**, set **Change proposal** to **Wrong target** and choose **Read report**. A rejected proposal cannot open confirmation. **Refresh report** requests a new proposal. Try the other options to check action, operator session, report number, decision path and original operation.

Reading a report runs directly. Updating, restarting and rolling back always require review. The panel checks the proposal before displaying the review and checks it again when you confirm.

## Restore a verified update

1. Complete the update to 2.5.0. Open **Release details** and find the deployment number. Choose **Review rollback** and check that the review names that same update.
2. Choose **Restore 2.4.0**. The first **Check restored version** shows the rollback package applied while Relay is still running 2.5.0.
3. Choose **Check restored version** again. Only a later observation of the original build running 2.4.0 completes the reversal.

Use **Next report** to test a failure at the relevant point.

| When                   | Report                 | Expected result                                                                               |
| ---------------------- | ---------------------- | --------------------------------------------------------------------------------------------- |
| A change is pending    | Unrelated receipt      | Verification stops. Reconnect to check the original request.                                  |
| A change is pending    | Change failed          | The running version stays unchanged. No rollback is offered for a failed change.              |
| The package is applied | Service still starting | Verification stays open until the service reports the expected version.                       |
| The update is verified | Rollback copy retired  | Rollback disappears because the recovery copy is gone.                                        |
| The update is verified | Replacement deployment | Relay still runs 2.5.0 under a different deployment. The previous rollback no longer applies. |

## Verify a restart

Choose **Review restart**, then **Restart gateway**. Readings disappear while disconnected.

| Action       | Expected evidence                                                             |
| ------------ | ----------------------------------------------------------------------------- |
| Reconnect    | The gateway replies on the previous boot. The restart remains unconfirmed.    |
| Check boot   | The boot number increases. Access is still pending.                           |
| Check access | A later report confirms access on that same boot. Maintenance actions return. |

To interrupt verification, choose **Cached report** and **Read report**. Reconnect to continue without submitting the request again. Reloading checks the pending request against a new report. The activity list restarts on reload and retains up to 50 entries while open. Pausing the list freezes its view while new reports still arrive.

## Change a profile shared by two services

Choose **Client profile** in the header. Directory helps clients find each other. Relay carries traffic when a direct connection fails. Both use the same profile.

1. Choose **Edit profile** on either service. Enter a different Relay port, such as 4300, and choose **Continue**.
2. Select **Public endpoint** under **Reachability**. Enter `coast.example` and choose **Review profile**. Check the target gateway, both service names, the old and new values and the interruption warning.
3. Choose **Apply to both roles**. The client JSON disappears. Choose **Check Directory**. One verified report is insufficient, even after reloading the tab.
4. Choose **Check Relay**. Both reports must match the new revision, gateway boot, hostname and ports. **Copy settings** copies the displayed JSON. A successful copy says nothing about whether a client connected.
5. Edit from the other role and return to **Local network**. The public host disappears from the draft, review and subsequent client JSON. Verify both services again.

| Field                     | Rule                                                                                                                         | Blank value                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Directory and Relay ports | Different whole numbers from 1 to 65535                                                                                      | Restore 4100 and 4101 respectively       |
| Client label              | Up to 40 letters, digits, spaces, dots, underscores or hyphens                                                               | Remove the label                         |
| Public host               | Required for a public endpoint. Use a reserved name such as `coast.example`.                                                 | Correct the field or choose local access |
| Replacement passphrase    | Use at least eight invented characters. The pilot discards the text before review and simulates only the replacement choice. | Keep the current passphrase              |

### Check a missing or stale report

While viewing **Client profile**, open **Simulation controls**. Choose a service and a fault under **Role report**, then choose **Read role report**. Select the affected role in the warning to focus its check button.

Role reports expire after 60 seconds. A stopped service, a pending check, different revision, stale report or invalid endpoint removes the entire JSON block and copy action. Refresh an expired gateway report first, then check each affected service. A draft can stay open during rechecks. Reopen the review after refreshing expired evidence.

If clipboard access fails, use the keyboard to copy the selected text while both reports are current. The panel can withdraw the displayed text and ignore a late reply. It cannot retrieve a copy already handed to the operating system.

## Implementation and tests

- [Profile rules](src/profile-state.ts) define the field meanings and validate the reports. [The editor](src/profile-editor.ts) uses the installed guided form, field and review controls. [The profile](src/profile.ts) checks eligibility again on every copy request.
- [Report validation and command rules](src/panel.ts) check identity, schema, release, readings, chronology and the reviewed report number.
- [Simulated responses](src/simulator.ts) advance on explicit checks. This deterministic fixture cannot establish real network, device or update behaviour.
- [The application](src/app.ts) stores the report, verified update identity, pending request and simulated package job in tab storage. A reload checks the existing job without dispatching it again. [The template](src/app.html) renders the installed components with [JSY styles](src/styles.css).

Run `pnpm test` for the state transitions. After installing the consumers and Chromium as described in the [repository instructions](../../README.md), run `pnpm run test:panel` for the production and audit browser checks. The browser tests only serve files from the built panel.
