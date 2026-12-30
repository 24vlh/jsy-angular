import { JsyButton } from "@24vlh/jsy-angular";
import { describedForm, JsyDescribedFields } from "@24vlh/jsy-angular/described";
import { Component, signal } from "@angular/core";

@Component({
  selector: "readings-way",
  imports: [JsyButton, JsyDescribedFields],
  template: `
    <form class="jsy-stack" novalidate (submit)="send($event)">
      <jsy-described-fields [form]="link"/>
      <div><button jsyButton type="submit">Connect</button></div>
      <p role="status">{{ sent() }}</p>
    </form>
  `,
})
export class ReadingsWay {
  protected readonly sent = signal("");
  protected readonly link = describedForm([
    {
      kind: "choice",
      name: "way",
      label: "How does the station send its readings?",
      options: [
        { id: "radio", label: "By radio", detail: "Up to 40 km" },
        { id: "cable", label: "By cable" },
      ],
    },
    {
      kind: "number",
      name: "channel",
      label: "Channel",
      min: 1,
      max: 16,
      when: { way: ["radio"] },
    },
    {
      kind: "text",
      name: "socket",
      label: "Socket",
      hint: "It stands above the socket.",
      pattern: "[A-F][0-9]",
      wrong: "Write a letter from A to F and a digit, such as B4.",
      when: { way: ["cable"] },
    },
  ]);

  protected send(event: Event) {
    event.preventDefault();
    const link = this.link.check() && this.link.result();
    if (!link) return;
    this.sent.set(link.way === "radio" ? `Channel ${link.channel}` : `Socket ${link.socket}`);
  }
}
