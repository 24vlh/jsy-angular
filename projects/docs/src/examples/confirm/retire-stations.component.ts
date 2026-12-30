import { JsyButton, JsyConfirm, JsyNotify } from "@24vlh/jsy-angular";
import { Component, DestroyRef, inject, signal } from "@angular/core";

interface Station {
  readonly id: string;
  readonly name: string;
  readonly readings: number;
}

@Component({
  selector: "retire-stations",
  imports: [JsyButton],
  templateUrl: "./retire-stations.component.html",
})
export class RetireStations {
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private attempts = 0;

  readonly stations = signal<readonly Station[]>([
    { id: "north", name: "North basin", readings: 4210 },
    { id: "pier", name: "Outer pier", readings: 1873 },
  ]);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

  async retire(station: Station) {
    const done = await this.confirm.ask({
      title: `Retire ${station.name}?`,
      message: "The station stops sending. Its readings stay in the archive.",
      consequences: ["Three people lose their alerts", "The address becomes free after a day"],
      tone: "negative",
      phrase: station.name,
      labels: { confirm: "Retire the station" },
      run: () => this.askServer(),
    });
    if (!done) return;
    this.stations.update((list) => list.filter((item) => item !== station));
    this.notify.show({ title: `${station.name} is retired`, tone: "success" });
  }

  async export(station: Station) {
    const message = this.notify.show({
      id: `export-${station.id}`,
      title: `Exporting ${station.name}`,
      duration: "none",
    });
    await this.wait(2000);
    message.update({
      title: `${station.name} is exported`,
      message: `${station.readings} readings`,
      tone: "success",
      duration: undefined,
    });
  }

  /** Stands for your server. The first answer is a refusal. */
  private async askServer() {
    await this.wait(700);
    this.attempts += 1;
    if (this.attempts === 1) throw new Error("The office did not answer. The station still sends.");
  }

  private wait(time: number) {
    return new Promise<void>((done) => {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        done();
      }, time);
      this.timers.add(timer);
    });
  }
}
