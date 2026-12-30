import { Injectable, signal } from "@angular/core";

export interface News {
  readonly text: string;
}

const FIRST = `# The new breakwater

From Monday the crane works at the **outer wall**. Boats longer than 12 metres use the west entrance.

1. Call the harbour on channel 12
2. Wait for the green light

> Fishing from the wall is not possible until May.
`;

/** Stands for the server of an application. */
@Injectable()
export class HarbourNews {
  readonly published = signal<News>({ text: FIRST });
  /** Lets you see what a refusal looks like. */
  readonly full = signal(false);

  async publish(news: News) {
    await new Promise((done) => setTimeout(done, 500));
    if (this.full()) throw new Error("The server is full. Your text stays on this device.");
    this.published.set(news);
  }
}
