/**
 * Hardened DOM helpers.
 *
 * The project has exactly one rule about markup: untrusted values are never
 * assigned to `innerHTML`. Everything flows through `textContent`, and every
 * lookup fails loudly at mount time rather than silently half-rendering.
 */
export function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required interface element: ${selector}`);
  }
  return element;
}

/** Assigns text without ever interpreting it as markup. */
export function setText(node: Node, value: string): void {
  node.textContent = value;
}

export function clearChildren(node: Node): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}
