import {
  booleanAttribute,
  Component,
  computed,
  input,
  linkedSignal,
  numberAttribute,
} from "@angular/core";
import { JsyIcon, type JsyIconData } from "./icon";
import { injectLinkFollower } from "./links";
import { initials, toneOf } from "./person-state";

export interface JsyPersonData {
  /** Keeps the colour when a name changes. */
  readonly id?: string;
  readonly name: string;
  readonly picture?: string | null;
}

/** The picture of a person, their initials or a sign for a team. */
@Component({
  selector: "jsy-avatar",
  imports: [JsyIcon],
  host: {
    class: "jsy-avatar",
    "[class.jsy-avatar--small]": 'size() === "small"',
    "[class.jsy-avatar--large]": 'size() === "large"',
    "[class.jsy-avatar--square]": "!!icon()",
    "[attr.data-jsy-tone]": "icon() ? null : tone()",
    "[attr.title]": "named() ? person().name : null",
    "[attr.aria-hidden]": "named() ? null : true",
  },
  template: `
    @if (icon(); as sign) { <svg [jsyIcon]="sign"></svg> }
    @else { <span aria-hidden="true">{{ letters() }}</span> }
    @if (picture(); as address) { <img alt="" loading="lazy" decoding="async" [src]="address" (error)="failed.set(true)"> }
    @if (named()) { <span class="jsy-sr-only">{{ person().name }}</span> }
    <ng-content/>
  `,
})
export class JsyAvatar {
  readonly person = input.required<JsyPersonData>();
  readonly size = input<"small" | "regular" | "large">("regular");
  /** A sign for a team or a service. */
  readonly icon = input<JsyIconData | null>(null);
  /** Say the name, when no text beside the picture does. */
  readonly named = input(false, { transform: booleanAttribute });

  protected readonly letters = computed(() => initials(this.person().name));
  protected readonly tone = computed(() => toneOf(this.person().id ?? this.person().name));
  protected readonly failed = linkedSignal({
    source: () => this.person().picture,
    computation: () => false,
  });
  protected readonly picture = computed(() => (this.failed() ? null : this.person().picture));
}

/** Several people in little room, with the number of those who do not fit. */
@Component({
  selector: "ul[jsyAvatars]",
  imports: [JsyAvatar],
  host: { class: "jsy-avatar-stack", "[attr.aria-label]": "label()" },
  template: `
    @for (person of shown(); track person.id ?? person.name) {
      <li><jsy-avatar named size="small" [person]="person"/></li>
    }
    @if (people().length > shown().length) {
      <li><span class="jsy-avatar jsy-avatar--small jsy-avatar--more">+{{ people().length - shown().length }}</span></li>
    }
  `,
})
export class JsyAvatars {
  readonly people = input.required<readonly JsyPersonData[]>({ alias: "jsyAvatars" });
  /** Such as "Six people on this round". */
  readonly label = input.required<string>();
  readonly max = input(4, { transform: numberAttribute });
  protected readonly shown = computed(() => {
    const people = this.people();
    // "+1" would take the room of the person it hides.
    return people.length <= this.max() + 1 ? people : people.slice(0, this.max());
  });
}

/** One row with picture, name and a second line. Project a button or a menu for the end. */
@Component({
  selector: "jsy-person",
  imports: [JsyAvatar],
  host: { class: "jsy-person" },
  template: `
    <jsy-avatar [person]="person()" [icon]="icon()"><ng-content select=".jsy-dot"/></jsy-avatar>
    <span class="jsy-person__text">
      @if (href(); as address) {
        <a class="jsy-person__name jsy-link" [href]="address" (click)="follow($event)">{{ person().name }}</a>
      } @else {
        <span class="jsy-person__name">{{ person().name }}</span>
      }
      <span class="jsy-person__detail">{{ detail() }}<ng-content select="[jsyPersonDetail]"/></span>
    </span>
    <span class="jsy-person__end"><ng-content/></span>
  `,
})
export class JsyPerson {
  readonly person = input.required<JsyPersonData>();
  readonly detail = input("");
  readonly href = input<string | null>(null);
  readonly icon = input<JsyIconData | null>(null);
  protected readonly follow = injectLinkFollower();
}
