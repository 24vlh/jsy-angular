import { JsySurface } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Comparison } from "./comparison";
import { ReadingList } from "./examples/buttons/angular";
import { ReportEditor } from "./examples/dialogs/angular";
import { ReadingPreview } from "./examples/display/angular";
import { ReportFields } from "./examples/fields/angular";
import { NativeButtons, NativeDialogs, NativeDisplay, NativeFields } from "./native";

@Component({
  imports: [Comparison, ReportEditor, NativeDialogs],
  templateUrl: "./dialogs.html",
  host: { class: "jsy-stack" },
})
export class Dialogs {}

@Component({
  imports: [Comparison, ReadingList, NativeButtons],
  templateUrl: "./buttons.html",
  host: { class: "jsy-stack" },
})
export class Buttons {}

@Component({
  imports: [Comparison, ReportFields, NativeFields],
  templateUrl: "./fields.html",
  host: { class: "jsy-stack" },
})
export class Fields {}

@Component({
  imports: [RouterLink, JsySurface],
  templateUrl: "./start.html",
  host: { class: "jsy-stack" },
})
export class Start {}

@Component({
  imports: [Comparison, ReadingPreview, NativeDisplay],
  templateUrl: "./surfaces.html",
  host: { class: "jsy-stack" },
})
export class Surfaces {}
