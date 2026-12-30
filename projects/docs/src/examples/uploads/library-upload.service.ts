import { type JsyUploadContext, uploadQueue } from "@24vlh/jsy-angular/forms";
import { Injectable, signal } from "@angular/core";

/** Stands for your server. In a service of the whole application, files travel on between pages. */
@Injectable()
export class LibraryService {
  readonly line = signal("fast");
  private readonly broke = new WeakSet<File>();
  readonly queue = uploadQueue({
    parallel: 2,
    maxSize: 200_000_000,
    maxFiles: 10,
    check: (file) => (file.name.startsWith(".") ? "Hidden files stay on your device" : null),
    send: (file, context) => this.send(file, context),
  });

  private async send(file: File, { signal, progress }: JsyUploadContext) {
    const speed = this.line() === "slow" ? 40 : 10;
    for (let part = 1; part <= 100; part += 1) {
      await new Promise((done) => setTimeout(done, speed));
      signal.throwIfAborted();
      progress(part, 100);
      if (part === 41 && this.line() === "breaks" && !this.broke.has(file)) {
        this.broke.add(file);
        throw new TypeError("Failed to fetch");
      }
    }
    return { address: `/library/${encodeURIComponent(file.name)}` };
  }
}
