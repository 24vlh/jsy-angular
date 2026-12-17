import type { JsyDateTimeParts } from "@24vlh/jsy-angular/forms";
import { Injectable, signal } from "@angular/core";

@Injectable()
export class VisitEditorService {
  readonly saved = signal<JsyDateTimeParts | null>(null);
  isFull(date: string) {
    return date === "2027-06-12";
  }
}
