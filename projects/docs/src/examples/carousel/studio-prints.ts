import { JsyCarousel, JsyCarouselItem, type JsyCarouselLabels } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "studio-prints",
  imports: [JsyCarousel, JsyCarouselItem],
  template: `
    <section jsyCarousel aria-labelledby="prints" trackId="posters" [labels]="labels" activeId="lagoon">
      <h3 jsyCarouselHeading id="prints">Free wallpapers</h3>
      @for (print of prints; track print.id) {
        <ng-template [jsyCarouselItem]="print.id">
          <div class="jsy-card">
            <div class="jsy-card__media">
              <img [src]="print.image" alt="" width="360" height="90"/>
            </div>
            <div class="jsy-card__body">
              <a class="jsy-link jsy-link--action" [href]="print.image" [download]="print.id + '.svg'">
                Download {{print.title}} · SVG
              </a>
            </div>
          </div>
        </ng-template>
      }
    </section>
  `,
})
export class StudioPrints {
  readonly labels: JsyCarouselLabels = {
    list: "Wallpaper designs",
    previous: "Previous design",
    next: "Next design",
    position: ({ first, last, total }) =>
      first === last ? `${first} / ${total}` : `${first}–${last} / ${total}`,
  };
  readonly prints = [
    this.print("ember", "Ember", "#b03825", "#ffae6c"),
    this.print("iris", "Iris", "#332678", "#c5afff"),
    this.print("lagoon", "Lagoon", "#0c615e", "#8ce1da"),
    this.print("dune", "Dune", "#854020", "#f7d287"),
    this.print("ink", "Ink", "#193054", "#7bb5db"),
  ];

  private print(id: string, title: string, paper: string, ink: string) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 90">
      <rect width="360" height="90" fill="${paper}"/>
      <path d="M0 90 Q90 -54 180 45 T360 0 V90Z" fill="${ink}"/>
      <circle cx="246" cy="31" r="20" fill="#fff3cd"/>
      <path d="M0 34 Q90 136 180 56 T360 45" fill="none" stroke="#fff3cd" stroke-width="3"/>
    </svg>`;
    return { id, title, image: `data:image/svg+xml,${encodeURIComponent(svg)}` };
  }
}
