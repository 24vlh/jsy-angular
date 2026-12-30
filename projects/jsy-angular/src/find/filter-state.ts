export interface JsyFilterChoice {
  readonly value: string;
  readonly label: string;
  /** How many results this choice leaves together with the other questions. */
  readonly count?: number;
}

/** One question, such as the kind or the year. */
export interface JsyFilterGroup {
  /** The name of the question in the address. */
  readonly id: string;
  readonly label: string;
  readonly choices: readonly JsyFilterChoice[];
  /** Only one choice at a time. Otherwise several add up. */
  readonly single?: boolean;
  /** The words for no choice in a question with one answer, such as "Any year". */
  readonly any?: string;
}

/** The chosen values of each question. A question without an answer is missing. */
export type JsyFilters = Readonly<Record<string, readonly string[]>>;

/** What reading and writing an address needs to know about a question. */
export type JsyFilterName = Pick<JsyFilterGroup, "id" | "single"> & {
  readonly choices?: readonly Pick<JsyFilterChoice, "value">[];
};

const answersOf = (filters: JsyFilters, { id, single }: JsyFilterName): readonly string[] => {
  const values: unknown = Object.hasOwn(filters, id) ? filters[id] : undefined;
  const answers = Array.isArray(values) ? [...new Set(values as string[])] : [];
  return single ? answers.slice(0, 1) : answers;
};

/** The same filters with another answer to one question. */
export function setFilter(filters: JsyFilters, id: string, values: readonly string[]): JsyFilters {
  const { [id]: _, ...others } = filters;
  return values.length ? { ...others, [id]: [...new Set(values)] } : others;
}

/**
 * The filters in an address. Values that a question does not offer are left out.
 * Give only the IDs when the choices arrive later.
 */
export function readFilters(
  address: URLSearchParams | string,
  groups: readonly JsyFilterName[],
): JsyFilters {
  const params = new URLSearchParams(address);
  let filters: JsyFilters = {};
  for (const { id, single, choices } of groups) {
    const values = params
      .getAll(id)
      .filter((value) => value && (!choices || choices.some((choice) => choice.value === value)));
    filters = setFilter(filters, id, single ? values.slice(0, 1) : values);
  }
  return filters;
}

/** The address with these filters. Only the names of the questions change, the rest stays. */
export function writeFilters(
  address: URLSearchParams | string,
  groups: readonly JsyFilterName[],
  filters: JsyFilters,
): URLSearchParams {
  const params = new URLSearchParams(address);
  for (const group of groups) {
    params.delete(group.id);
    for (const value of answersOf(filters, group)) params.append(group.id, value);
  }
  return params;
}

/**
 * Filter a list that is already here and count what every choice would leave.
 * Answers to one question add up. Different questions narrow the list.
 */
export function applyFilters<Item>(
  items: readonly Item[],
  groups: readonly JsyFilterGroup[],
  filters: JsyFilters,
  valuesOf: (item: Item, id: string) => string | readonly string[] | null | undefined,
): { readonly items: readonly Item[]; readonly groups: readonly JsyFilterGroup[] } {
  const rows = items.map((item) => ({
    item,
    values: groups.map(({ id }) => [valuesOf(item, id) ?? []].flat() as readonly string[]),
  }));
  const fits = (values: readonly string[], index: number) => {
    const wanted = answersOf(filters, groups[index]);
    return !wanted.length || values.some((value) => wanted.includes(value));
  };
  return {
    items: rows.filter(({ values }) => values.every(fits)).map(({ item }) => item),
    groups: groups.map((group, own) => {
      // The own answers of a question do not count, or its other choices would all be zero.
      const others = rows.filter(({ values }) =>
        values.every((value, index) => index === own || fits(value, index)),
      );
      return {
        ...group,
        choices: group.choices.map((choice) => ({
          ...choice,
          count: others.filter(({ values }) => values[own].includes(choice.value)).length,
        })),
      };
    }),
  };
}

export interface ActiveFilter {
  readonly id: string;
  readonly value: string;
  readonly label: string;
}

/** Every answer in the order of the questions. An unknown value keeps its own name. */
export function activeFilters(
  groups: readonly JsyFilterGroup[],
  filters: JsyFilters,
): readonly ActiveFilter[] {
  return groups.flatMap((group) =>
    answersOf(filters, group).map((value) => ({
      id: group.id,
      value,
      label: group.choices.find((choice) => choice.value === value)?.label ?? value,
    })),
  );
}
