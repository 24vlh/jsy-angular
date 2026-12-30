import { Injectable, signal } from "@angular/core";

@Injectable()
export class ReportEditorService {
  private readonly current = signal("Harbour observations");
  readonly title = this.current.asReadonly();

  async save(value: string, retry: boolean) {
    // Simulate one failed request per edit to exercise the retry path.
    await new Promise<void>((resolve) => setTimeout(resolve, 850));
    if (!retry) throw new Error("Save failed");
    this.current.set(value);
  }
}
