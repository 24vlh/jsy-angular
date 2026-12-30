import { Injectable } from "@angular/core";

@Injectable()
export class ReportAttachmentsService {
  /** A rule of the application beside type, size and number. */
  readonly check = (file: File) => (file.size ? null : "This file is empty");

  samples() {
    return [
      new File(["station,depth\nPier,1.25\n"], "Tide log.csv"),
      new File(["Clear sky at the pier.\n"], "Field notes.txt"),
    ];
  }

  empty() {
    return new File([], "Empty notes.txt");
  }

  /** Stands in for an upload. A real one sends FormData and checks every file again. */
  async send(files: readonly File[]) {
    await new Promise((done) => setTimeout(done, 600));
    return files.length;
  }
}
