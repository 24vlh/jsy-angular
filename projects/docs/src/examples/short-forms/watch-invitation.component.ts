import { JsyShortForm } from "@24vlh/jsy-angular/people";
import { Component, inject } from "@angular/core";
import { InvitationService } from "./watch-invitation.service";

@Component({
  selector: "watch-invitation",
  imports: [JsyShortForm],
  providers: [InvitationService],
  templateUrl: "./watch-invitation.component.html",
})
export class WatchInvitation {
  private readonly server = inject(InvitationService);
  readonly fields = [
    { name: "name", label: "Your name", autocomplete: "name", error: "Write your name." },
    {
      name: "code",
      label: "Invitation code",
      type: "code",
      error: "Write the code of the letter.",
    },
  ] as const;
  readonly words = { again: "Use another code" };
  readonly accept = ({ name, code }: Readonly<Record<string, string>>) =>
    this.server.accept(name, code);
}
