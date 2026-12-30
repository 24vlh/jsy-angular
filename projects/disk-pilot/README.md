# Disk recovery

Use four simulated disks to practise reviewing a selection and recovering a missing reply. The app cannot enumerate, mount or change real disks. It runs in a browser and uses the installed JSY packages independently of the documentation.

## Start the app

Use the repository's Node.js and pnpm versions. From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm css
pnpm pilot
```

The command builds the Angular app and starts a loopback host with a separate connector process for each command. The pinned Node.js runtime includes the experimental SQLite module. No database server or registry publication is needed. Restart the command to pick up source changes.

Open [Disk recovery](http://127.0.0.1:4211/). Keep the server running while you close and reopen the window. Return to the same address in the same browser profile. Another port, a different browser or a private window has separate storage.

## Interrupt a connection

1. Open **Simulation controls**, select **Interrupt after the next commit** and choose **Done**. This applies once, in this window. It works on a first connection or a reviewed retry.
2. With the three default disks selected, choose **Review connection** and **Connect read-only**. The connector saves its decisions in SQLite and exits before replying. Look for **Confirmation pending**.
3. Close and reopen the window, or choose **Check saved requests**. Both paths look up existing records. Neither sends a connection command. You can also stop the host with Ctrl+C and restart it with `pnpm pilot` before reopening.
4. Check for one connection, one refusal and one unconfirmed disk. Continue with the steps for Cinder and Beacon below. The final history contains four requests across two attempts, including the single reviewed retry.

To repeat the exercise, use **Reset simulation** in **Simulation controls**. Earlier browser-only simulations remain available for inspection until reset. Their records cannot establish a connector result.

## Inspect the selection before connecting

1. Leave Atlas, Beacon and Cinder checked. Choose the **Delta** row to inspect it. The checkboxes choose targets independently of the disk you inspect.
2. Enter `Atlas` in **Filter disks**. Check that the summary reads **3 selected, 2 not shown**. **Clear those not shown** would remove these two targets from the plan.
3. Choose **Review connection**. Check the device and volume IDs of all three disks. Beacon and Cinder are marked as hidden. Delta stays out of the plan.
4. Choose **Connect read-only**. Close the window when **Request saved** appears. Reopen the app and wait for the results in **History**. Three requests were sent. Expand a disk name to see its request ID.

| Disk   | What happened                                                | What to do                                                                     |
| ------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Atlas  | The connector confirmed the connection.                      | Leave it connected.                                                            |
| Beacon | The connector refused the request because the disk was busy. | Choose **Release Beacon**. Retry stays unavailable while Cinder is unresolved. |
| Cinder | The connector recorded a result but the reply was lost.      | Try the conflicts below before choosing **Check receipt**.                     |

## Test an identity conflict

In **Simulation controls**, choose **Add duplicate**, then **Done**. NV-306 and NV-906 now report the same volume. The receipt check is blocked. Reopen the controls and choose **Remove duplicate**.

Try **Replace with NV-906**. There is now one matching volume, but its device ID differs from the original request. Choose **Restore NV-306** to restore the expected identity.

Select **Return an unrelated receipt**, choose **Done** and check Cinder's receipt. The request remains unconfirmed. Clear the same checkbox and check again. A matching receipt confirms Cinder. History still shows three requests.

## Retry the refusal

After releasing Beacon and confirming Cinder, choose **Select for retry** beside Beacon. Choose **Review retry**. Only NV-205 and VOL-52B5 should appear. **Cancel** sends nothing. **Retry connection** creates a fourth request in a second attempt linked to the first. The original refusal remains visible.

To start over, open **Simulation controls**, choose **Reset simulation**, then **Clear history and reset**. This clears the browser history for this simulation across windows sharing the profile and address. The next simulation uses a new run ID. Previous SQLite records remain isolated.

## Where a request lives

| Stage             | Owner                                           | What survives interruption                                                                                             |
| ----------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Review and submit | [Browser store](src/store.ts)                   | IndexedDB commits the targets and request IDs before the network call. A stale window cannot submit the same revision. |
| Accept            | [Connector](connector/ledger.mjs)               | One SQLite transaction inserts the decisions and simulated connections. Failure during the batch rolls back both.      |
| Recover           | [Session](src/session.ts)                       | The browser looks up the original attempt and stores only matching evidence. A missing reply stays unresolved.         |
| Retry             | [Recovery rules](src/recovery.ts) and connector | A new request must refer to the original released refusal. A confirmed disk stays connected once per run.              |

The [host](connector/host.mjs) binds to `127.0.0.1:4211`. Its same-origin JSON endpoint accepts only the pilot's fixed operations and synthetic identities. The [worker](connector/worker.mjs) exits after each command. It accepts a replay of an identical plan without inserting another effect. Reusing the same attempt for a different plan produces a conflict.

## Storage and recovery limits

The default database is `projects/disk-pilot/.data/connector.sqlite` relative to the repository root. Keep the directory out of version control. The database is created on first use and survives ordinary builds and restarts. For an isolated copy, stop the host, allow any worker to finish and copy the entire data directory, including any SQLite companion files. Preserve the matching browser profile. Never overwrite another run's files.

If a lookup is unavailable, restore the original host and database, then choose **Check saved requests**. A missing record can mean the browser stopped before delivery or the original database is unavailable. The app leaves the intent unresolved and does not automatically resubmit. Browser storage can be cleared or evicted. The connector cannot reconstruct a lost browser profile. This pilot tests a local simulated effect in SQLite. Physical device operations would need their own recovery guarantees.

## Verify the pilot

Run `pnpm test` for the decision rules, concurrent workers, rollback and transport checks. With Chromium installed and the packages prepared, run `pnpm run test:pilot`. The browser test uses a disposable profile and database. It stops the connector after commit, restarts the browser and host, checks the recorded effects and interrupts a retry. A separate exercise closes the browser before the acknowledgement reaches the app.
