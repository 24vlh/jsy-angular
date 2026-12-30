import type { JsyJob, JsyJobStep } from "@24vlh/jsy-angular/operations";

/** How the copy goes. The example lets you choose it, your server finds out. */
export type CopyLine = "good" | "full" | "silent";

interface Order {
  readonly id: string;
  readonly station: string;
  readonly began: number;
  readonly line: CopyLine;
  readonly stopped?: number;
}

const STEPS = [
  { title: "Reach the station", seconds: 2 },
  { title: "Copy the readings", seconds: 14 },
  { title: "Compare the copy", seconds: 4 },
];
const SIZES: Readonly<Record<string, number>> = {
  "North basin": 24_000_000,
  "Outer pier": 86_000_000,
  "South quay": 41_000_000,
};
const pause = (time: number) => new Promise((done) => setTimeout(done, time));

/**
 * Stands for your server. It keeps the orders in the storage of the browser and works out how far
 * each one is from the time that has passed. So a page that you load again and a second tab show
 * the same work.
 */
export class CopyServer {
  constructor(private readonly key: string) {}

  async list(): Promise<readonly JsyJob[]> {
    await pause(60);
    return this.orders().map((order) => this.job(order));
  }

  async start(station: string, line: CopyLine): Promise<JsyJob> {
    await pause(200);
    const order = { id: `${station} ${Date.now()}`, station, began: Date.now(), line };
    this.write([...this.orders().filter((old) => old.station !== station), order]);
    return this.job(order);
  }

  async stop({ id }: JsyJob) {
    await pause(200);
    const stop = (order: Order) => (order.id === id ? { ...order, stopped: Date.now() } : order);
    this.write(this.orders().map(stop));
  }

  private job(order: Order): JsyJob {
    const { id, station, line, stopped } = order;
    const passed = ((stopped ?? Date.now()) - order.began) / 1000;
    const base = {
      id,
      title: `Copy ${station}`,
      records: [station],
      seconds: Math.floor(passed),
    };
    const size = SIZES[station];
    // Half of the readings fit on the full disk.
    const end = line === "full" ? 9 : STEPS.reduce((sum, step) => sum + step.seconds, 0);
    const over = Math.min(passed, end);
    let from = 0;
    const steps = STEPS.map(({ title, seconds }): JsyJobStep => {
      const into = over - from;
      from += seconds;
      if (into >= seconds) return { title, state: "complete", seconds };
      if (into < 0) return { title, state: "waiting" };
      const state = stopped ? "cancelled" : passed >= end ? "failed" : "running";
      return { title, state, seconds: into };
    });
    if (stopped)
      return { ...base, state: "stopped", steps, result: "Stopped. The copy of yesterday stays." };
    if (passed >= end && line === "full")
      return {
        ...base,
        state: "failed",
        steps,
        seconds: end,
        result: `The disk has no room for ${size / 1e6} MB. The copy of yesterday stays. Free some space and try again.`,
      };
    if (passed >= end)
      return { ...base, state: "done", steps, seconds: end, result: `${station} is copied.` };
    const share = Math.max(0, Math.min(1, (passed - STEPS[0].seconds) / STEPS[1].seconds));
    const copies = steps[1].state === "running";
    return {
      ...base,
      state: "running",
      steps,
      ...(copies && {
        amount: { done: share * size, total: size, unit: "byte" },
        stopWords: "Stop copying",
        stopEffect: "The copy of yesterday stays. This one is deleted.",
      }),
    };
  }

  private orders(): readonly Order[] {
    return JSON.parse(localStorage.getItem(this.key) ?? "[]");
  }

  private write(orders: readonly Order[]) {
    localStorage.setItem(this.key, JSON.stringify(orders));
  }
}
