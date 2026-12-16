import { afterNextRender, Component, DestroyRef, ElementRef, inject } from "@angular/core";
import { mount as buttons } from "./examples/buttons/native.js";
import { mount as dialogs } from "./examples/dialogs/native.js";
import { mount as display } from "./examples/display/native.js";
import { mount as fields } from "./examples/fields/native.js";

// Host the plain HTML and JavaScript files unchanged in the comparison.
function mountExample(mount: typeof dialogs | typeof buttons | typeof fields | typeof display) {
  const root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const destroy = inject(DestroyRef);
  afterNextRender(() => {
    const cleanup = mount(root);
    if (cleanup) destroy.onDestroy(cleanup);
  });
}

@Component({ selector: "native-dialogs", templateUrl: "./examples/dialogs/native.html" })
export class NativeDialogs {
  constructor() {
    mountExample(dialogs);
  }
}
@Component({ selector: "native-buttons", templateUrl: "./examples/buttons/native.html" })
export class NativeButtons {
  constructor() {
    mountExample(buttons);
  }
}
@Component({ selector: "native-fields", templateUrl: "./examples/fields/native.html" })
export class NativeFields {
  constructor() {
    mountExample(fields);
  }
}

@Component({ selector: "native-display", templateUrl: "./examples/display/native.html" })
export class NativeDisplay {
  constructor() {
    mountExample(display);
  }
}
