import { uniqueId } from "../ids";
import {
  type JsyDescribedConditions,
  type JsyDescribedField,
  JsyDescribedForm,
  type JsyDescribedFormOptions,
  type JsyDescribedValues,
} from "./described-form-state";

/**
 * The names and the kinds of the description decide which values exist and which type they have.
 * A function follows the signals that it reads, for a list that comes from a server or changes.
 * Call it where `inject()` works, such as in a field of a component.
 *
 * The conditions are part of the bound of `Fields` and not of the argument. Otherwise the compiler
 * would take a function for the list itself and lose every name and type in it. The options never
 * decide the description, so an option that is written down in `given` stays exact.
 */
export function describedForm<
  const Fields extends readonly JsyDescribedField[] & JsyDescribedConditions<Fields>,
>(
  fields: Fields | (() => Fields),
  options: NoInfer<JsyDescribedFormOptions<JsyDescribedValues<Fields>>> = {},
) {
  return new JsyDescribedForm<Fields>(uniqueId("described"), fields, options);
}
