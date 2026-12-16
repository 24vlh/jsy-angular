import {
  afterRenderEffect,
  Directive,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from "@angular/core";

/** Supported CSS settings. The application chooses which options to present. */
export const JSY_DISPLAY_OPTIONS = {
  appearance: ["light", "dark", "contrast", "system"],
  theme: ["rust", "blue", "green", "teal", "indigo", "violet"],
  density: ["regular", "compact"],
  scale: ["100", "125", "150", "200"],
} as const;

export type JsyDisplaySettings = {
  readonly [Key in keyof typeof JSY_DISPLAY_OPTIONS]: (typeof JSY_DISPLAY_OPTIONS)[Key][number];
};

/** Apply only the supplied settings. The remaining values inherit through JSY CSS. */
@Directive({
  selector: "[jsySurface]",
  host: {
    class: "jsy",
    "[attr.data-jsy-appearance]": "jsySurface().appearance ?? null",
    "[attr.data-jsy-theme]": "jsySurface().theme ?? null",
    "[attr.data-jsy-density]": "jsySurface().density ?? null",
    "[attr.data-jsy-scale]": "jsySurface().scale ?? null",
  },
})
export class JsySurface {
  readonly jsySurface = input.required<Partial<JsyDisplaySettings>>();
}

function setting(name: string): name is keyof JsyDisplaySettings {
  return Object.hasOwn(JSY_DISPLAY_OPTIONS, name);
}

function choice(control: Element | null): control is HTMLInputElement | HTMLSelectElement {
  return (
    (control instanceof HTMLInputElement && control.type === "radio") ||
    (control instanceof HTMLSelectElement && !control.multiple)
  );
}

/** Native form ownership isolates radio groups, even with multiple editors on one page. */
@Directive({
  selector: "form[jsyDisplayControls]",
  host: {
    "(change)": "request($event)",
    "(reset)": "reset($event)",
  },
})
export class JsyDisplayControls {
  readonly jsyDisplayControls = input.required<JsyDisplaySettings>();
  readonly changeRequested = output<JsyDisplaySettings>();
  readonly resetRequested = output<void>();
  private readonly form = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;

  private readonly revision = signal(0);

  constructor() {
    afterRenderEffect(() => {
      this.revision();
      this.restore(this.jsyDisplayControls());
    });
  }

  protected request(event: Event) {
    const target = event.target;
    if (!(target instanceof Element) || !choice(target) || target.form !== this.form) return;
    const { name, value } = target;
    if (!setting(name)) return;
    const accepted = this.jsyDisplayControls();
    // Reconcile after the host renders. Even a declined request changes native
    // controls, so refresh them when the accepted settings stay the same.
    this.revision.update((value) => value + 1);
    const allowed: readonly string[] = JSY_DISPLAY_OPTIONS[name];
    if (!target.matches(":disabled") && allowed.includes(value) && accepted[name] !== value) {
      this.changeRequested.emit({ ...accepted, [name]: value });
    }
  }

  protected reset(event: Event) {
    event.preventDefault();
    this.resetRequested.emit();
  }

  private restore(settings: JsyDisplaySettings) {
    for (const control of Array.from(this.form.elements)) {
      if (!choice(control) || !setting(control.name)) continue;
      const value = settings[control.name];
      if (control instanceof HTMLSelectElement) control.value = value;
      else control.checked = control.value === value;
    }
  }
}
