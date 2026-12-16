import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Comparison } from "./comparison";
import { ReadingList } from "./examples/buttons/angular";
import { ReportEditor } from "./examples/dialogs/angular";
import { TitleCheck } from "./examples/fields/angular";
import { NativeButtons, NativeDialogs, NativeFields } from "./native";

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
  imports: [Comparison, TitleCheck, NativeFields],
  templateUrl: "./fields.html",
  host: { class: "jsy-stack" },
})
export class Fields {}

@Component({
  imports: [RouterLink],
  templateUrl: "./start.html",
  host: { class: "jsy-stack" },
})
export class Start {}
