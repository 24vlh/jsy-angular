import {
  JsyAvatars,
  JsyButton,
  JsyNotify,
  JsyPerson,
  type JsyPersonData,
  JsyTime,
} from "@24vlh/jsy-angular";
import { teamIcon } from "@24vlh/jsy-css/icons/saas.js";
import { Component, inject } from "@angular/core";

const picture = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="#bcd6dc" d="M0 0h40v40H0z"/>
  <path fill="#22505d" d="M5 40c0-9 6-14 15-14s15 5 15 14z"/><circle cx="20" cy="17" r="8" fill="#e3b28f"/></svg>`,
)}`;

interface Member extends JsyPersonData {
  readonly id: string;
  readonly role: string;
  readonly here: boolean;
  readonly seen: number;
}

const minutesAgo = (minutes: number) => Date.now() - minutes * 60_000;

@Component({
  selector: "round-team",
  imports: [JsyAvatars, JsyButton, JsyPerson, JsyTime],
  templateUrl: "./round-team.component.html",
})
export class RoundTeam {
  private readonly notify = inject(JsyNotify);
  readonly night = { icon: teamIcon, team: { id: "night", name: "Night watch" } };
  readonly members: readonly Member[] = [
    {
      id: "p1",
      name: "Nadia Berg",
      role: "Harbour lead",
      picture,
      here: true,
      seen: minutesAgo(0),
    },
    { id: "p2", name: "Tomas Lind", role: "Instruments", here: false, seen: minutesAgo(48) },
    { id: "p3", name: "Ines Roy", role: "Forecast", here: false, seen: minutesAgo(1500) },
  ];
  readonly round: readonly JsyPersonData[] = [
    ...this.members,
    ...["Ola Winter", "Mara Stein", "Kim Ode"].map((name) => ({ name })),
  ];

  write(name: string) {
    this.notify.show(`A message to ${name} would open here`);
  }
}
