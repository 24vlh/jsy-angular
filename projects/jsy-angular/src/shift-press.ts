import { DestroyRef, ElementRef, inject, Renderer2 } from "@angular/core";

/**
 * Says whether Shift was down for this press. The space bar presses a box too, and Firefox then
 * leaves Shift out of the click. The key itself still has it.
 */
export function injectShiftPress(): (click: MouseEvent) => boolean {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  let box: EventTarget | null = null;
  const end = inject(Renderer2).listen(host, "keyup", (event: KeyboardEvent) => {
    box = event.key === " " && event.shiftKey ? event.target : null;
  });
  inject(DestroyRef).onDestroy(end);
  return (click) => {
    const byKey = click.detail === 0 && box === click.target;
    box = null;
    return click.shiftKey || byKey;
  };
}
