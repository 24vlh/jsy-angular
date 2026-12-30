import {
  type JsyBar,
  JsyBars,
  JsyChart,
  type JsyChartKind,
  type JsyChartSeries,
  type JsyPart,
  JsyShares,
} from "@24vlh/jsy-angular/charts";
import { Component, computed, signal } from "@angular/core";

const MONTHS = ["January", "February", "March", "April", "May", "June"].concat([
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);
const NAMES = [
  "Tagus",
  "Douro",
  "Minho",
  "Sado",
  "Mondego",
  "Guadiana",
  "Vouga",
  "Lima",
  "Ave",
  "Zezere",
  "Arade",
  "The long lower reach of the Tagus between Vila Franca and the bar of Lisbon",
];

/** Twelve rivers over a year, with a gap and with two that are equal in every month. */
const rivers = NAMES.map(
  (name, river): JsyChartSeries => ({
    name,
    values: MONTHS.map((_, month) => {
      if (river === 1 && (month === 3 || month === 5)) return null;
      const equal = river === 3 ? 2 : river;
      return Math.round((equal + 3) * (2 + Math.sin((month + equal) / 2)));
    }),
  }),
);

/** What came in and what went out, so some values lie below zero. */
const movement: readonly JsyChartSeries[] = [
  { name: "Arrived", values: [6, 4, 0, 7, 3, 9] },
  { name: "Left", values: [-4, -8, -2, null, -3, -6] },
];

const lengths: readonly JsyBar[] = [
  { name: "Tagus", value: 1007 },
  { name: "Douro, from its source in the Sierra de Urbión to Porto", value: 897 },
  { name: "Guadiana", value: 778 },
  { name: "Minho", value: 778 },
  { name: "Sado", value: null },
  { name: "Lima", value: 0 },
];

/** Pictures of numbers with everything that makes them difficult. */
@Component({
  selector: "parts-charts",
  // A page keeps its text off the edge. The mark of the last value stands half beside the picture.
  styles: ":host { display: block; padding-inline: 1rem }",
  imports: [JsyBars, JsyChart, JsyShares],
  template: `
    <h1>Charts</h1>
    <p>
      @for (one of kinds; track one) { <button type="button" id="{{ one }}" (click)="kind.set(one)">{{ one }}</button> }
      <button type="button" id="roll" (click)="start.set(start() + 1)">Next month</button>
      <button type="button" id="few" (click)="few.set(!few())">Few or all</button>
      <button type="button" id="unknown" (click)="unknown.set(!unknown())">One is unknown</button>
      <button type="button" id="empty" (click)="empty.set(!empty())">Nothing</button>
      <button type="button" id="many" (click)="many.set(!many())">A thousand days</button>
    </p>
    <jsy-chart id="rivers" heading="Level of the rivers" note="In April and June nobody read the Douro." unit="m"
      periodName="Month" headingLevel="2" [kind]="kind()" [periods]="periods()" [series]="series()"
      [(drawn)]="drawn"/>
    <jsy-chart id="ships" heading="Ships in the harbour" headingLevel="2" [kind]="kind()" [periods]="months"
      [series]="movement"/>
    <jsy-bars id="lengths" heading="Length of the rivers" headingLevel="2" unit="km" [bars]="empty() ? [] : lengths"/>
    <jsy-bars id="change" heading="Change since last year" headingLevel="2" unit="cm" [bars]="change"/>
    <jsy-shares id="disk" heading="412 GB of 512 GB in use" headingLevel="2" unit="GB" [parts]="parts()"/>
    <button type="button" id="after">After</button>
  `,
})
export class Charts {
  readonly kinds: readonly JsyChartKind[] = ["lines", "columns", "stacked"];
  readonly kind = signal<JsyChartKind>("lines");
  readonly few = signal(false);
  readonly unknown = signal(false);
  readonly empty = signal(false);
  readonly many = signal(false);
  readonly start = signal(0);
  readonly drawn = signal<readonly string[] | null>(null);
  readonly months = MONTHS.slice(0, 6);
  readonly movement = movement;
  readonly lengths = lengths;
  readonly change: readonly JsyBar[] = [
    { name: "Tagus", value: 12 },
    { name: "Douro", value: -30 },
    { name: "Minho", value: 0 },
    { name: "Sado", value: null },
  ];

  readonly periods = computed(() => {
    if (this.empty()) return [];
    if (this.many()) return Array.from({ length: 1000 }, (_, day) => `Day ${day + 1}`);
    return MONTHS.map((_, at) => {
      const month = at + this.start();
      const name = `${MONTHS[month % 12]} ${2025 + Math.floor(month / 12)}`;
      return { name, short: name.slice(0, 3) };
    });
  });
  readonly series = computed(() =>
    rivers.slice(0, this.few() ? 2 : 12).map(({ name, values }) => ({
      name,
      values: this.periods().map((_, at) => values[(at + this.start()) % 12]),
    })),
  );
  readonly parts = computed((): readonly JsyPart[] =>
    this.empty()
      ? []
      : [
          ...[150, 90, 70, 50, 30, 10, 8, 4].map((value, index) => ({
            name: `Folder ${index + 1}`,
            value: this.unknown() && index === 2 ? null : value,
          })),
          { name: "Free", value: 100, rest: true },
        ],
  );
}
