import { JsyButton } from "@24vlh/jsy-angular";
import { JsyUploads } from "@24vlh/jsy-angular/forms";
import { Component, inject } from "@angular/core";
import { LibraryService } from "./library-upload.service";

@Component({
  selector: "library-upload",
  imports: [JsyButton, JsyUploads],
  providers: [LibraryService],
  templateUrl: "./library-upload.component.html",
})
export class LibraryUpload {
  readonly library = inject(LibraryService);

  /** Files for a try without your own. */
  samples() {
    this.library.queue.add(
      ["north-basin.csv", "outer-pier.csv", "south-quay.csv", "empty.csv"].map(
        (name) => new File(name === "empty.csv" ? [] : ["1.6 m\n".repeat(400_000)], name),
      ),
    );
  }
}
