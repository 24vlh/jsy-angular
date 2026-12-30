import { JsyComparedPictures } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

/** Two drawings of the same basin. In your application these are two files of the same shape. */
function basin(water: number) {
  const boat = (x: number, colour: string) =>
    `<path fill="${colour}" d="M${x} ${water - 14}h70l-10 20h-50z"/><path stroke="#5b4636" stroke-width="3" d="M${x + 34} ${water - 14}v-52"/>`;
  const steps = Array.from({ length: 9 }, (_, step) => `M0 ${150 + step * 22}h${96 + step * 9}`);
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
    <path fill="#dbe7ee" d="M0 0h800v450H0z"/><path fill="#8c7b64" d="M0 390h800v60H0z"/>
    <path fill="#4f8198" d="M0 ${water}h800v${410 - water}H0z"/>
    <path fill="#a9a294" d="M0 130h90l100 270H0z"/><path stroke="#6f6a60" stroke-width="2" d="${steps.join("")}"/>
    <path stroke="#4a4a4a" stroke-width="12" d="M640 90v320M720 90v320"/><path stroke="#4a4a4a" stroke-width="10" d="M600 96h200"/>
    ${boat(300, "#b5462f")}${boat(450, "#2f5d50")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(drawing)}`;
}

@Component({
  selector: "tide-pictures",
  imports: [JsyComparedPictures],
  template: `
    <jsy-compared-pictures label="The basin at low and at high tide" [first]="low" [second]="high" [width]="800" [height]="450"/>
  `,
})
export class TidePictures {
  readonly low = { src: basin(340), label: "Low tide", alt: "Two boats lie deep below the pier" };
  readonly high = { src: basin(180), label: "High tide", alt: "The boats lie level with the pier" };
}
