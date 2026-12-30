import { JsyButton, JsyIcon, type JsyIconContext, type JsyIconData } from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import desktop from "@24vlh/jsy-css/icons/desktop.json";
import saas from "@24vlh/jsy-css/icons/saas.json";
import social from "@24vlh/jsy-css/icons/social.json";
import website from "@24vlh/jsy-css/icons/website.json";
import { Component, signal } from "@angular/core";

interface Tool {
  label: string;
  icon: JsyIconData;
}

@Component({
  selector: "icon-controls",
  imports: [JsyButton, JsyIcon],
  template: `
    <div class="jsy-stack">
      <div class="jsy-cluster">
        <label class="jsy-field">
          <span class="jsy-field__label">Visual class</span>
          <select #style class="jsy-select" (change)="context.set(styles[style.selectedIndex].value)">
            @for (option of styles; track option.value) {
              <option [value]="option.value" [selected]="context() === option.value">{{ option.label }}</option>
            }
          </select>
        </label>
        <label class="jsy-field">
          <span class="jsy-field__label">Icon group</span>
          <select #group class="jsy-select" (change)="tools.set(groups[group.selectedIndex].tools)">
            @for (option of groups; track option.name) {
              <option>{{ option.name }}</option>
            }
          </select>
        </label>
      </div>
      <div class="jsy-cluster" role="group" aria-label="Choose shortcuts">
        @for (tool of tools(); track tool) {
          <button jsyButton type="button" [attr.aria-pressed]="pinned().includes(tool)"
            [variant]="pinned().includes(tool) ? 'primary' : 'default'" (click)="toggle(tool)">
            <svg [jsyIcon]="tool.icon" [context]="context()"></svg>
            {{ tool.label }}
          </button>
        }
      </div>
      <strong>My shortcuts</strong>
      <div class="jsy-cluster" role="group" aria-label="Pinned shortcuts">
        @for (tool of pinned(); track tool) {
          <button jsyButton type="button" [attr.aria-label]="'Unpin ' + tool.label"
            [title]="'Unpin ' + tool.label" (click)="toggle(tool)">
            <svg [jsyIcon]="tool.icon" [context]="context()" size="large"></svg>
            {{ tool.label }}
          </button>
        } @empty {
          <span>Choose an action above to pin it here.</span>
        }
      </div>
      <output>{{ pinned().length }} pinned</output>
    </div>
  `,
})
export class IconControls {
  readonly styles: { label: string; value: JsyIconContext }[] = [
    { label: "Standard", value: "standard" },
    { label: "Desktop", value: "desktop" },
    { label: "SaaS", value: "saas" },
    { label: "Workstation", value: "workstation" },
    { label: "Website", value: "website" },
    { label: "Social", value: "social" },
  ];
  readonly groups = [
    {
      name: "Desktop",
      tools: [
        { label: "Back up", icon: desktop.backup },
        { label: "Restore", icon: desktop.restore },
        { label: "Clone", icon: desktop.clone },
        { label: "Start", icon: desktop.start },
        { label: "Stop", icon: desktop.stop },
      ],
    },
    {
      name: "SaaS",
      tools: [
        { label: "Team", icon: saas.team },
        { label: "Billing", icon: saas.billing },
        { label: "Usage", icon: saas.usage },
      ],
    },
    {
      name: "Website",
      tools: [
        { label: "Home", icon: website.home },
        { label: "Articles", icon: website.article },
        { label: "Gallery", icon: website.gallery },
      ],
    },
    {
      name: "Social",
      tools: [
        { label: "Messages", icon: social.message },
        { label: "Mentions", icon: social.mention },
        { label: "Profile", icon: social.profile },
      ],
    },
    {
      name: "Core",
      tools: [
        { label: "Edit", icon: core.edit },
        { label: "Copy", icon: core.copy },
        { label: "Save", icon: core.save },
      ],
    },
  ];
  readonly context = signal<JsyIconContext>("standard");
  readonly tools = signal<Tool[]>(this.groups[0].tools);
  readonly pinned = signal<Tool[]>(this.tools().slice(0, 2));

  toggle(tool: Tool) {
    this.pinned.update((items) =>
      items.includes(tool) ? items.filter((item) => item !== tool) : [...items, tool],
    );
  }
}
