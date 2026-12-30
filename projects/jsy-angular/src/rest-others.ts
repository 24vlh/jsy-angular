/**
 * Everything beside this part rests, so Tab and a screen reader stay inside it. Returns a function
 * that wakes the same parts again, and no others.
 */
export function restOthers(part: HTMLElement) {
  const { body } = part.ownerDocument;
  const resting: HTMLElement[] = [];
  for (let inside = part; inside !== body && inside.parentElement; inside = inside.parentElement) {
    for (const other of inside.parentElement.children) {
      if (other === inside || !("inert" in other) || other.inert) continue;
      const element = other as HTMLElement;
      element.inert = true;
      resting.push(element);
    }
  }
  return () => {
    for (const element of resting.splice(0)) element.inert = false;
  };
}
