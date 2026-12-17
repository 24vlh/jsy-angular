# Disk recovery

Use four simulated disks to practise reviewing a selection and recovering a missing reply. The app cannot enumerate, mount or change real disks. It runs in a browser and uses the installed JSY packages independently of the documentation.

## Start the app

Use the repository's Node.js and pnpm versions. From the repository root run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm css
pnpm pilot
```

Open [Disk recovery](http://127.0.0.1:4211/). Keep the server running while you close and reopen the window. Return to the same address in the same browser profile. Another port, a different browser or a private window has separate storage.

## Recover a connection

1. Leave Atlas, Beacon and Cinder checked. Choose the **Delta** row to inspect it. The checkboxes choose targets independently of the disk you inspect.
2. Enter `Atlas` in **Filter disks**. Check that the summary reads **3 selected · 2 hidden**. **Clear hidden** would remove the two hidden targets from the plan.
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

To start over, open **Simulation controls**, choose **Reset simulation**, then **Clear history and reset**. This clears the pilot's saved attempts for all windows sharing this profile and address.

## Storage and verification

[Recovery rules](src/recovery.ts) compare the operation, request ID, device and volume before accepting evidence. The [store](src/store.ts) checks the saved revision in the same IndexedDB transaction that records the requests and simulated replies. The [session](src/session.ts) collects replies after a short delay, including after a restart. Another window can invalidate a review. Unreadable records or unavailable storage block further connections.

Browser storage can be cleared or evicted. This simulation cannot demonstrate crash recovery across a real device boundary. A real connector would need its own durable request lookup and duplicate protection.

Run `pnpm test` for the decision rules. With Chromium installed and the packages prepared, run `pnpm run test:pilot` for the production browser journey and installed-component checks. The browser test closes Chromium and reopens the same temporary profile, then removes that profile when it finishes.
