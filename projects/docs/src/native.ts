import { afterNextRender, Component, DestroyRef, ElementRef, inject } from "@angular/core";
import { mount as buttons } from "./examples/buttons/native.js";
import { mount as panel } from "./examples/cards/native.js";
import { mount as dateTime } from "./examples/date-time/native.js";
import { mount as dialogs } from "./examples/dialogs/native.js";
import { mount as display } from "./examples/display/native.js";
import { mount as fields } from "./examples/fields/native.js";
import { mount as files } from "./examples/files/native.js";
import { mount as guided } from "./examples/guided-forms/native.js";
import { mount as menus } from "./examples/menus/native.js";
import { mount as notifications } from "./examples/notifications/native.js";
import { mount as outcomes } from "./examples/outcomes/native.js";
import { mount as quantities } from "./examples/quantities/native.js";
import { mount as records } from "./examples/record-inspector/native.js";
import { mount as results } from "./examples/records/native.js";
import { mount as reorder } from "./examples/reorder/native.js";
import { mount as review } from "./examples/review/native.js";
import { mount as search } from "./examples/searchable-selection/native.js";
import { mount as tabs } from "./examples/tabs/native.js";
import { mount as workspace } from "./examples/workspace/native.js";

// Host the plain HTML and JavaScript files unchanged in the comparison.
type Mount = ((root: HTMLElement) => void) | ((root: HTMLElement) => () => void);
function mountExample(mount: Mount) {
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

@Component({
  selector: "native-notifications",
  templateUrl: "./examples/notifications/native.html",
})
export class NativeNotifications {
  constructor() {
    mountExample(notifications);
  }
}

@Component({ selector: "native-tabs", templateUrl: "./examples/tabs/native.html" })
export class NativeTabs {
  constructor() {
    mountExample(tabs);
  }
}

@Component({ selector: "native-menus", templateUrl: "./examples/menus/native.html" })
export class NativeMenus {
  constructor() {
    mountExample(menus);
  }
}

@Component({
  selector: "native-search",
  templateUrl: "./examples/searchable-selection/native.html",
})
export class NativeSearch {
  constructor() {
    mountExample(search);
  }
}

@Component({ selector: "native-quantities", templateUrl: "./examples/quantities/native.html" })
export class NativeQuantities {
  constructor() {
    mountExample(quantities);
  }
}

@Component({ selector: "native-date-time", templateUrl: "./examples/date-time/native.html" })
export class NativeDateTime {
  constructor() {
    mountExample(dateTime);
  }
}

@Component({ selector: "native-guided-forms", templateUrl: "./examples/guided-forms/native.html" })
export class NativeGuidedForms {
  constructor() {
    mountExample(guided);
  }
}

@Component({ selector: "native-files", templateUrl: "./examples/files/native.html" })
export class NativeFiles {
  constructor() {
    mountExample(files);
  }
}

@Component({ selector: "native-records", templateUrl: "./examples/record-inspector/native.html" })
export class NativeRecords {
  constructor() {
    mountExample(records);
  }
}

@Component({ selector: "native-workspace", templateUrl: "./examples/workspace/native.html" })
export class NativeWorkspace {
  constructor() {
    mountExample(workspace);
  }
}

@Component({ selector: "native-results", templateUrl: "./examples/records/native.html" })
export class NativeResults {
  constructor() {
    mountExample(results);
  }
}
@Component({ selector: "native-panel", templateUrl: "./examples/cards/native.html" })
export class NativePanel {
  constructor() {
    mountExample(panel);
  }
}

@Component({ selector: "native-order", templateUrl: "./examples/reorder/native.html" })
export class NativeOrder {
  constructor() {
    mountExample(reorder);
  }
}

@Component({ selector: "native-review", templateUrl: "./examples/review/native.html" })
export class NativeReview {
  constructor() {
    mountExample(review);
  }
}

@Component({ selector: "native-outcomes", templateUrl: "./examples/outcomes/native.html" })
export class NativeOutcomes {
  constructor() {
    mountExample(outcomes);
  }
}
