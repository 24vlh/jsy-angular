import {
  computed,
  isDevMode,
  linkedSignal,
  type Signal,
  signal,
  untracked,
  type WritableSignal,
} from "@angular/core";
import type { JsyFieldError } from "../forms/field-state";
import { fileIssue } from "../forms/file-state";
import { type JsyKeptOptions, keptFields } from "../forms/kept";
import type { JsySearchOption } from "../forms/search-state";
import type { JsyFileChooserLabels, JsySearchSelectLabels } from "../labels";
import { sameList, sameValue } from "../same";

interface Described<Kind extends string, Value> {
  readonly kind: Kind;
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly optional?: boolean;
  /** The field applies while each of these other fields has one of the listed values. */
  readonly when?: Readonly<Record<string, readonly (string | number | boolean | null)[]>>;
  /** What the field says while it is empty. */
  readonly missing?: string;
  /** A rule of the application. It gives the words for a wrong value, or null. */
  readonly check?: (value: Value) => string | null;
}

export interface JsyDescribedText extends Described<"text", string> {
  /** The whole text has to fit, as with the attribute "pattern". */
  readonly pattern?: string;
  /** What the field says when the text does not fit. */
  readonly wrong?: string;
  readonly maxLength?: number;
  readonly inputMode?: string;
  readonly autocomplete?: string;
}
export interface JsyDescribedNumber extends Described<"number", number> {
  readonly min?: number;
  readonly max?: number;
  /** 1 without your own, so only whole numbers fit. */
  readonly step?: number | "any";
  /** Stands behind the number, such as "minutes". */
  readonly unit?: string;
}
/** Yes or no. It is never missing, because an empty box says no. */
export interface JsyDescribedBox extends Described<"box", boolean> {}
/** A few options that all stay in view, so they have no groups. The value is the ID of one. */
export interface JsyDescribedChoice extends Described<"choice", string> {
  readonly options: readonly Omit<JsySearchOption, "group">[];
  /** Stands there while there is nothing to choose, for example while the options are on their way. */
  readonly none?: string;
}
/** One of many options, found by typing. */
export interface JsyDescribedSearch extends Described<"search", string> {
  readonly options: readonly JsySearchOption[];
  readonly labels?: Partial<JsySearchSelectLabels>;
}
export interface JsyDescribedFile extends Described<"file", readonly File[]> {
  /** The same list as for the native field, such as ".pdf,image/*". */
  readonly accept?: string;
  /** Largest size of one file in bytes. */
  readonly maxSize?: number;
  readonly multiple?: boolean;
  readonly maxFiles?: number;
  readonly labels?: Partial<JsyFileChooserLabels>;
}
/** A kind of the application. The template jsyDescribedKind with the same name draws it. */
export interface JsyDescribedOwn extends Described<"own", never> {
  readonly own: string;
  /** What stands for nothing. It also gives the type of the value. */
  readonly empty: unknown;
}

export type JsyDescribedField =
  | JsyDescribedText
  | JsyDescribedNumber
  | JsyDescribedBox
  | JsyDescribedChoice
  | JsyDescribedSearch
  | JsyDescribedFile
  | JsyDescribedOwn;

type Wide<Value> = Value extends string
  ? string
  : Value extends number
    ? number
    : Value extends boolean
      ? boolean
      : Value;

/** The value of one field. A number that nobody can read is NaN and never part of the result. */
export type JsyDescribedValue<Field> = Field extends { readonly kind: "text" }
  ? string
  : Field extends { readonly kind: "number" }
    ? number | null
    : Field extends { readonly kind: "box" }
      ? boolean
      : Field extends { readonly kind: "choice" | "search"; readonly options: infer Options }
        ? Options extends readonly { readonly id: infer Id }[]
          ? Id | null
          : never
        : Field extends { readonly kind: "file" }
          ? readonly File[]
          : Field extends { readonly kind: "own"; readonly empty: infer Empty }
            ? Wide<Empty>
            : never;

/** The values by the names of the description, so a wrong name does not compile. */
export type JsyDescribedValues<Fields extends readonly JsyDescribedField[]> = {
  readonly [Field in Fields[number] as Field["name"]]: JsyDescribedValue<Field>;
};

type Names<Fields extends readonly JsyDescribedField[]> = Fields[number]["name"];

/**
 * Compares every "when" with the description: a name that is not described and a value that its
 * field can never have do not compile. A list that comes from a server has no names to compare.
 */
export type JsyDescribedConditions<Fields extends readonly JsyDescribedField[]> =
  string extends Names<Fields>
    ? unknown
    : {
        readonly [Place in keyof Fields]: Fields[Place] extends { readonly when: infer When }
          ? {
              readonly when: {
                readonly [Name in keyof When]: Name extends Names<Fields>
                  ? readonly JsyDescribedValues<Fields>[Name][]
                  : never;
              };
            }
          : unknown;
      };

/** What the application sends: every field that applies, also an empty one that may stay empty. */
export type JsyDescribedResult<Fields extends readonly JsyDescribedField[]> = Partial<
  JsyDescribedValues<Fields>
>;

export interface JsyDescribedFormOptions<Values> extends JsyKeptOptions {
  /** What is known already, such as the present settings. A later answer fills what nobody touched. */
  readonly given?: () => Partial<Values> | null | undefined;
}

/** One field that is missing or wrong. jsy-form-problems takes a list of these. */
export interface JsyDescribedProblem extends JsyFieldError {
  readonly name: string;
  readonly label: string;
  readonly controlId: string;
}

const EMPTY = { text: "", number: null, box: false, choice: null, search: null, file: [] };
const emptyOf = (field: JsyDescribedField) =>
  field.kind === "own" ? field.empty : EMPTY[field.kind];

/** A mistake in the description shows while it is written and not when somebody fills in the form. */
function prove(fields: readonly JsyDescribedField[]) {
  const by = new Map(fields.map((field) => [field.name, field]));
  if (by.size !== fields.length) throw new Error("Two fields of a described form share a name");
  const follow = (name: string, way: readonly string[]) => {
    if (way.includes(name))
      throw new Error(`These fields wait for each other: ${[...way, name].join(", ")}`);
    const field = by.get(name);
    if (!field) throw new Error(`"${way.at(-1)}" depends on "${name}", which is not described`);
    for (const other of Object.keys(field.when ?? {})) follow(other, [...way, name]);
  };
  for (const { name } of fields) follow(name, []);
}

/** The fields that apply. One that depends on a field that does not apply does not apply either. */
export function applying<Field extends JsyDescribedField>(
  fields: readonly Field[],
  value: (field: Field) => unknown,
): readonly Field[] {
  const by = new Map(fields.map((field) => [field.name, field]));
  const known = new Map<string, boolean>();
  const applies = (field: Field | undefined): boolean => {
    if (!field) return false;
    const before = known.get(field.name);
    if (before !== undefined) return before;
    known.set(field.name, false);
    const all = Object.entries(field.when ?? {}).every(([name, wanted]) => {
      const other = by.get(name);
      return applies(other) && (wanted as readonly unknown[]).includes(other && value(other));
    });
    known.set(field.name, all);
    return all;
  };
  return fields.filter(applies);
}

function numberFault({ min, max, step = 1 }: JsyDescribedNumber, value: number) {
  if (min !== undefined && value < min) return { kind: "min", min };
  if (max !== undefined && value > max) return { kind: "max", max };
  if (step === "any") return null;
  const steps = (value - (min ?? 0)) / step;
  if (Math.abs(steps - Math.round(steps)) < 1e-9) return null;
  return { kind: step === 1 ? "whole" : "step" };
}

/** The first thing that is wrong with a value, or null. */
export function describedFault(field: JsyDescribedField, value: unknown): JsyFieldError | null {
  if (field.kind === "box") return ownFault(field, value);
  const blank = typeof value === "string" && !value.trim();
  if (blank || value === null || sameValue(value, emptyOf(field))) {
    if (field.optional) return null;
    return field.missing ? { kind: "required", message: field.missing } : { kind: "required" };
  }
  if (field.kind === "number") {
    const fault = numberFault(field, value as number);
    if (fault) return fault;
  }
  if (field.kind === "file") {
    // The chooser says beside the file why it does not fit.
    const { accept, maxSize, maxFiles = field.multiple ? null : 1 } = field;
    const issue = (file: File, index: number) =>
      fileIssue(file, index, { accept, maxSize, maxFiles });
    if ((value as readonly File[]).some(issue)) return { kind: "file" };
  }
  if (field.kind === "text") {
    const { pattern, wrong, maxLength } = field;
    if (maxLength !== undefined && (value as string).length > maxLength)
      return { kind: "maxLength", maxLength } as JsyFieldError;
    if (pattern && !new RegExp(`^(?:${pattern})$`, "v").test(value as string))
      return wrong ? { kind: "invalid", message: wrong } : { kind: "invalid" };
  }
  return ownFault(field, value);
}

function ownFault(field: JsyDescribedField, value: unknown) {
  const message = (field.check as ((value: unknown) => string | null) | undefined)?.(value);
  return message ? { kind: "own", message } : null;
}

/** The fields whose problem shows, or whose entry nobody can read. */
type Marks = WritableSignal<ReadonlySet<string>>;

/** The same value. A list of files is compared file by file. */
const alike = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? sameList(a, b) : Object.is(a, b);

/**
 * A form that the application describes as data. `<jsy-described-fields [form]="form"/>` draws it.
 * What somebody entered stays when its field does not apply any more, but it is never in the result.
 */
export class JsyDescribedForm<
  const Fields extends readonly JsyDescribedField[] = readonly JsyDescribedField[],
> {
  /** The fields that apply now, in the order of the description. */
  readonly fields: Signal<readonly Fields[number][]>;
  /** Every value, also of the fields that do not apply. */
  readonly values: Signal<JsyDescribedValues<Fields>>;
  /** What is missing or wrong now, whether it shows already or not. */
  readonly problems: Signal<readonly JsyDescribedProblem[]>;
  /** What can be sent. Null while something is missing or wrong. */
  readonly result: Signal<JsyDescribedResult<Fields> | null>;
  /** @internal Whose values these are. */
  readonly subject: Signal<unknown>;
  /** @internal What the controls hold. A number that nobody can read leaves the last one here. */
  readonly entered: Signal<Readonly<Record<string, unknown>>>;
  /** @internal */
  readonly shown: Signal<ReadonlySet<string>>;
  /** @internal Counts the checks that found a problem, so that the fields lead to the first one. */
  readonly attempts: Signal<number>;

  private readonly entries: WritableSignal<Record<string, unknown>>;
  private readonly left: Marks;
  private readonly unreadable: Marks;
  private readonly tried = signal(0);
  private readonly id: string;

  /** @internal */
  constructor(
    id: string,
    fields: Fields | (() => Fields),
    { given, subject = () => null }: JsyDescribedFormOptions<JsyDescribedValues<Fields>> = {},
  ) {
    this.id = id;
    const all = computed(() => {
      const list: readonly Fields[number][] = typeof fields === "function" ? fields() : fields;
      if (isDevMode()) prove(list);
      return list;
    });
    this.subject = computed(subject, { equal: sameValue });
    this.entries = keptFields<Record<string, unknown>>(
      () => {
        const known = (given?.() ?? {}) as Readonly<Record<string, unknown>>;
        return Object.fromEntries(
          all().map((field) => [field.name, known[field.name] ?? emptyOf(field)]),
        );
      },
      { subject: this.subject },
    );
    this.entered = this.entries.asReadonly();
    const entry = (field: JsyDescribedField) => {
      const value = this.entries()[field.name];
      if (field.kind !== "choice" && field.kind !== "search") return value;
      // An option that is not offered, or not yet, is no answer. It counts when it is there.
      const options: readonly JsySearchOption[] = field.options;
      return options.some(({ id, disabled }) => id === value && !disabled) ? value : null;
    };
    // A number that is half typed keeps its last value here, so no field comes and goes meanwhile.
    this.fields = computed(() => applying(all(), entry), { equal: sameList });
    this.left = this.marks();
    this.unreadable = this.marks();
    const values = computed(() =>
      Object.fromEntries(
        all().map((field) => [field.name, this.unreadable().has(field.name) ? null : entry(field)]),
      ),
    );
    this.values = values as Signal<JsyDescribedValues<Fields>>;
    this.problems = computed(() =>
      this.fields().flatMap((field) => {
        const { name, label } = field;
        const fault = this.unreadable().has(name)
          ? { kind: "number" }
          : describedFault(field, values()[name]);
        return fault ? [{ ...fault, name, label, controlId: this.controlId(name) }] : [];
      }),
    );
    this.result = computed(() => {
      if (this.problems().length) return null;
      const sent = this.fields().map(({ name }) => [name, values()[name]]);
      return Object.fromEntries(sent) as JsyDescribedResult<Fields>;
    });
    this.shown = this.left.asReadonly();
    this.attempts = this.tried.asReadonly();
  }

  /** Changes one value, as if somebody had entered it. */
  set<Name extends Names<Fields>>(name: Name, value: JsyDescribedValues<Fields>[Name]) {
    untracked(() => {
      this.mark(this.unreadable, name, false);
      if (alike(this.entries()[name], value)) return;
      this.entries.update((entries) => ({ ...entries, [name]: value }));
    });
  }

  /**
   * Call it before you send. When something is missing or wrong, every problem shows, the first of
   * these fields gets the focus and the answer is false.
   */
  check() {
    return untracked(() => {
      const problems = this.problems();
      for (const { name } of problems) this.mark(this.left, name, true);
      if (problems.length) this.tried.update((count) => count + 1);
      return !problems.length;
    });
  }

  /** @internal Somebody left the field, so its problem may show. */
  leave(name: string) {
    untracked(() => this.mark(this.left, name, true));
  }

  /** @internal The browser holds something that is no number. */
  unread(name: string) {
    untracked(() => this.mark(this.unreadable, name, true));
  }

  /** @internal */
  readable(name: string) {
    return !this.unreadable().has(name);
  }

  /** @internal */
  controlId(name: string) {
    return `${this.id}-${name.replace(/[^\w-]/g, "-")}`;
  }

  /** A field that goes takes its mark along. Another subject starts without any. */
  private marks(): Marks {
    return linkedSignal<
      { readonly names: readonly string[]; readonly subject: unknown },
      ReadonlySet<string>
    >({
      source: () => ({
        names: this.fields().map(({ name }) => name),
        subject: this.subject(),
      }),
      computation: (now, last) => {
        const still = last && sameValue(last.source.subject, now.subject) ? last.value : [];
        return new Set([...still].filter((name) => now.names.includes(name)));
      },
    });
  }

  private mark(marks: Marks, name: string, on: boolean) {
    if (marks().has(name) === on) return;
    marks.update((names) => new Set(on ? [...names, name] : [...names].filter((n) => n !== name)));
  }
}
