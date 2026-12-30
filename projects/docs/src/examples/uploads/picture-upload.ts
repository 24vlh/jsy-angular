import { JsyUploads, uploadQueue } from "@24vlh/jsy-angular/forms";
import { Component } from "@angular/core";

@Component({
  selector: "picture-upload",
  imports: [JsyUploads],
  template: `<jsy-uploads label="Pictures of the harbour" hint="Up to 5 MB each." [queue]="queue"/>`,
})
export class PictureUpload {
  readonly queue = uploadQueue({
    accept: "image/*",
    maxSize: 5_000_000,
    // Stands for your request.
    send: async (file, { progress }) => {
      for (let part = 1; part <= 10; part += 1) {
        await new Promise((done) => setTimeout(done, 200));
        progress((file.size * part) / 10);
      }
    },
  });
}
