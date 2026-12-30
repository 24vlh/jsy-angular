import { JsyButton } from "@24vlh/jsy-angular";
import { describedForm, JsyDescribedFields, JsyDescribedKind } from "@24vlh/jsy-angular/described";
import { JsyFieldGroup, type JsySearchOption } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

type Day = "Friday" | "Saturday" | "Sunday";

@Component({
  selector: "tour-plan",
  imports: [JsyButton, JsyDescribedFields, JsyDescribedKind, JsyFieldGroup],
  templateUrl: "./tour-plan.component.html",
})
export class TourPlan {
  protected readonly week: readonly Day[] = ["Friday", "Saturday", "Sunday"];
  protected readonly sent = signal("");
  /** Stands for a list that your server sends a moment later. */
  private readonly harbours = signal<readonly JsySearchOption[]>([]);

  protected readonly plan = describedForm(() => [
    { kind: "text", name: "title", label: "Name of the tour", missing: "Give the tour a name." },
    { kind: "search", name: "from", label: "Starts in", options: this.harbours() },
    { kind: "own", own: "days", name: "days", label: "Runs on", empty: [] as readonly Day[] },
    { kind: "number", name: "seats", label: "Seats", min: 2, max: 40, unit: "people" },
    { kind: "box", name: "children", label: "Children can come along" },
    {
      kind: "number",
      name: "age",
      label: "From which age",
      min: 3,
      max: 17,
      unit: "years",
      when: { children: [true] },
    },
    {
      kind: "file",
      name: "map",
      label: "Map of the way",
      accept: ".pdf,.png",
      maxSize: 5_000_000,
      optional: true,
      labels: { choose: "Choose a file", drop: "or drop it here" },
    },
  ]);

  constructor() {
    setTimeout(() => {
      this.harbours.set(
        ["Bergen", "Brest", "Bristol", "Cadiz", "Calais"].map((label) => ({ id: label, label })),
      );
    }, 800);
  }

  protected turn(days: readonly Day[], day: Day) {
    return days.includes(day) ? days.filter((one) => one !== day) : [...days, day];
  }

  protected send(event: Event) {
    event.preventDefault();
    const plan = this.plan.check() && this.plan.result();
    if (!plan) return;
    const age = plan.age ? `, from ${plan.age} years` : "";
    this.sent.set(`${plan.title} starts in ${plan.from} with ${plan.seats} seats${age}.`);
  }
}
