import { DOCUMENT } from "@angular/common";
import {
  computed,
  DestroyRef,
  type EnvironmentProviders,
  effect,
  Injectable,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  signal,
  untracked,
} from "@angular/core";
import {
  JSY_DISPLAY_OPTIONS,
  type JsyDisplayChoice,
  type JsyDisplaySettings,
  readDisplayChoice,
} from "./display-options";
import { safeJson } from "./safe-json";
import { sameRecord } from "./same";
import { JSY_STORE, writeChange } from "./store";

export interface JsyPreferenceOptions {
  /** Name of the entry in the store. */
  readonly key?: string;
  /** What people get before they choose. */
  readonly defaults?: JsyDisplayChoice;
}

const KEY = "jsy-display";
const OPTIONS = new InjectionToken<JsyPreferenceOptions>("JSY preferences", {
  providedIn: "root",
  factory: () => ({}),
});

const STANDARD: JsyDisplaySettings = {
  appearance: "system",
  theme: "rust",
  density: "regular",
  scale: "100",
  motion: "system",
};

/** The display settings of the reader, kept in the store and followed in every open tab. */
@Injectable({ providedIn: "root" })
export class JsyPreferences {
  private readonly options = inject(OPTIONS);
  private readonly store = inject(JSY_STORE);
  private readonly key = this.options.key ?? KEY;
  private readonly own = signal(this.read(), { equal: sameRecord });

  /** Only what the reader chose. */
  readonly choice = this.own.asReadonly();
  readonly settings = computed<JsyDisplaySettings>(() => ({
    ...STANDARD,
    ...this.options.defaults,
    ...this.own(),
  }));

  constructor() {
    const stop = this.store.watch?.(this.key, () => this.own.set(this.read()));
    if (stop) inject(DestroyRef).onDestroy(stop);
  }

  change(settings: JsyDisplayChoice) {
    untracked(() => this.keep({ ...this.own(), ...settings }));
  }

  reset() {
    untracked(() => this.keep({}));
  }

  private keep(choice: JsyDisplayChoice) {
    // The next visit reads it the same way, so nothing counts now that would be lost then.
    const next = readDisplayChoice(JSON.stringify(choice));
    this.own.set(next);
    writeChange(this.store, this.key, Object.keys(next).length ? JSON.stringify(next) : null);
  }

  private read() {
    return readDisplayChoice(this.store.read(this.key));
  }
}

/** Keep the display settings of the reader on the body of the page. */
export function provideJsyPreferences(options: JsyPreferenceOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: OPTIONS, useValue: options },
    provideEnvironmentInitializer(() => {
      const { body } = inject(DOCUMENT);
      const preferences = inject(JsyPreferences);
      effect(() => {
        const settings = preferences.settings();
        for (const name of Object.keys(JSY_DISPLAY_OPTIONS) as (keyof JsyDisplaySettings)[]) {
          if (name === "motion" && settings.motion === "system")
            body.removeAttribute("data-jsy-motion");
          else body.setAttribute(`data-jsy-${name}`, settings[name]);
        }
      });
    }),
  ]);
}

/**
 * Put this at the start of the body in index.html, as a script. It applies the stored settings
 * before the first picture, so a dark page never flashes white.
 */
export function jsyPreferencesScript(key = KEY) {
  const options = JSON.stringify(JSY_DISPLAY_OPTIONS);
  const name = safeJson(key);
  return `(()=>{try{const s=JSON.parse(localStorage.getItem(${name}))||{},o=${options};for(const n in o)if(o[n].includes(s[n])&&s[n]!=="system"||n==="appearance"&&s[n]==="system")document.body.setAttribute("data-jsy-"+n,s[n])}catch{}})()`;
}
