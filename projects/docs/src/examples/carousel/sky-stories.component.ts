import { JsyCarousel, JsyCarouselItem, type JsyCarouselLabels } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "sky-stories",
  imports: [JsyCarousel, JsyCarouselItem],
  templateUrl: "./sky-stories.component.html",
})
export class SkyStories {
  readonly stories = [
    {
      id: "Aurora",
      title: "Ribbons of light",
      subject: "Auroras",
      clue: "Watch for curtains of green that fold across the northern sky.",
    },
    {
      id: "Sun_dog",
      title: "Three suns",
      subject: "Sun dogs",
      clue: "Look for a bright patch on either side of the winter sun.",
    },
    {
      id: "Moonbow",
      title: "Rainbows at night",
      subject: "Moonbows",
      clue: "Find a waterfall lit by a full moon and look into the spray.",
    },
    {
      id: "Green_flash",
      title: "A green horizon",
      subject: "Green flashes",
      clue: "The last sliver of a sunset can turn green for a moment.",
    },
    {
      id: "Light_pillar",
      title: "Columns of ice",
      subject: "Light pillars",
      clue: "On a frosty night, streetlights can appear to stretch into the sky.",
    },
  ];
  readonly labels: JsyCarouselLabels = {
    list: "Sky phenomena on Wikipedia",
    previous: "Previous article",
    next: "Next article",
    position: ({ first, last, total }) =>
      first === last ? `${first} of ${total}` : `${first}–${last} of ${total}`,
  };
}
