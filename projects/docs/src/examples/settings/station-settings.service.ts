import { Injectable, signal } from "@angular/core";

export interface StationState {
  readonly heater: boolean;
  readonly camera: boolean;
  readonly horn: boolean;
  readonly boats: number;
  readonly minutes: number;
}

/** Stands for a station that needs a moment, refuses one thing and never answers another. */
@Injectable()
export class Station {
  private readonly now = signal<StationState>({
    heater: false,
    camera: true,
    horn: false,
    boats: 6,
    minutes: 15,
  });
  readonly state = this.now.asReadonly();

  async change(part: Partial<StationState>) {
    if (part.horn !== undefined) await new Promise(() => {});
    await new Promise((done) => setTimeout(done, 900));
    if (part.camera !== undefined) throw new Error("The harbour office keeps the camera on.");
    this.now.update((state) => ({ ...state, ...part }));
  }
}
