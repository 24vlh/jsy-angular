import { JsyButton, provideJsyFormats } from "@24vlh/jsy-angular";
import {
  JsyCalendar,
  JsyDateField,
  type JsyPeriod,
  JsyPeriodField,
  periodMoments,
} from "@24vlh/jsy-angular/calendar";
import { Component, computed, LOCALE_ID, signal } from "@angular/core";

const closed = (day: string) => (day === "2027-01-01" ? "The archive is closed." : null);
const mark = (day: string) => (day === "2026-12-28" ? "Storm warning" : null);

@Component({
  selector: "parts-german",
  imports: [JsyCalendar],
  providers: [{ provide: LOCALE_ID, useValue: "de" }],
  template: `<jsy-calendar label="Kalender" [chosen]="day()" (dayRequested)="day.set($event)"/>`,
})
export class German {
  readonly day = signal("2027-03-16");
}

@Component({
  selector: "parts-arabic",
  imports: [JsyCalendar],
  providers: [{ provide: LOCALE_ID, useValue: "ar-EG" }],
  template: `<div dir="rtl" lang="ar" class="jsy-card__body">
    <jsy-calendar label="تقويم" [chosen]="day()" (dayRequested)="day.set($event)"/></div>
    <output id="arabic">{{ day() }}</output>`,
})
export class Arabic {
  readonly day = signal("2027-03-16");
}

@Component({
  selector: "parts-calendar",
  imports: [Arabic, German, JsyButton, JsyDateField, JsyPeriodField],
  providers: [provideJsyFormats({ timeZone: "Europe/Helsinki" })],
  template: `
    <h1>Calendar</h1>
    <form class="jsy-stack" novalidate (submit)="$event.preventDefault(); sent.set(sent() + 1)">
      <jsy-period-field label="Report period" earliest="2026-12-01" latest="2027-03-31" name="report" required [touched]="sent() > 0"
        [closed]="closed" [mark]="mark" [(value)]="period" (monthShown)="months.push($event)"/>
      <output id="period">{{ period() ? period()?.from + " " + period()?.to : "none" }}</output>
      <output id="hours">{{ hours() }}</output>
      <jsy-date-field label="Appears on" earliest="2027-01-04" latest="2027-02-10" required
        [touched]="sent() > 0" [closed]="closed" [(value)]="day"/>
      <output id="day">{{ day() ?? "none" }}</output>
      <div class="jsy-cluster">
        <button jsyButton type="submit" id="send">Send</button>
        <output id="sent">{{ sent() }}</output>
      </div>
    </form>
    <parts-german/>
    <parts-arabic/>
  `,
})
export class Calendars {
  readonly closed = closed;
  readonly mark = mark;
  readonly period = signal<JsyPeriod | null>(null);
  readonly day = signal<string | null>(null);
  readonly sent = signal(0);
  readonly months: string[] = [];
  readonly hours = computed(() => {
    const period = this.period();
    const moments = period && periodMoments(period, "Europe/Helsinki");
    return moments ? (+moments.until - +moments.from) / 3_600_000 : 0;
  });
}
