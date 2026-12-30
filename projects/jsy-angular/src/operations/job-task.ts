import { linkedSignal, signal, untracked } from "@angular/core";
import type { JsyJob } from "./job-state";

/** What a button of a job does. The promise ends when the server took it, and not with the job. */
export type JsyJobTask = (job: JsyJob) => Promise<unknown>;

/** A button that is busy until the server answered and says when it did not take the order. */
export function jobTask(job: () => JsyJob | null | undefined, task: () => JsyJobTask | null) {
  // An answer to a job or a state that is gone says nothing about the present one.
  const turn = () => {
    const now = job();
    return now && `${now.id} ${now.state}`;
  };
  const sent = signal(0);
  const busy = linkedSignal({ source: turn, computation: () => false });
  const refused = linkedSignal({ source: turn, computation: () => false });
  const run = async () => {
    const [record, does] = [untracked(job), untracked(task)];
    if (!record || !does || untracked(busy)) return;
    const [mine, at] = [untracked(sent) + 1, untracked(turn)];
    const current = () => untracked(sent) === mine && untracked(turn) === at;
    sent.set(mine);
    refused.set(false);
    busy.set(true);
    try {
      await does(record);
    } catch {
      if (current()) refused.set(true);
    } finally {
      if (current()) busy.set(false);
    }
  };
  return { busy: busy.asReadonly(), refused: refused.asReadonly(), run };
}
