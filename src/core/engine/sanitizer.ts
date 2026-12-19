/**
 * Text-safety helpers.
 *
 * The application never injects project content into the parent document as
 * markup: every dynamic value reaches the DOM through `textContent`. These
 * helpers cover the remaining place where a string is embedded into a
 * generated *document* (the preview bundle), which is the one context where a
 * naive substitution could break out of its container.
 */

// C0 controls except tab/newline/carriage return, plus DEL and the C1 block.
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;
const CLOSING_TAG = /<\/(script|style)/gi;

/** Prevents inlined code from terminating the tag it was placed inside. */
export function escapeForTagBody(code: string): string {
  return code.replace(CLOSING_TAG, '<\\/$1');
}

/** Removes control characters while preserving tab, newline and carriage return. */
export function sanitizePlainText(value: string): string {
  return value.replace(CONTROL_CHARACTERS, '');
}

/** Truncates for display, appending an ellipsis when it had to cut. */
export function clampText(value: string, max: number): string {
  const clean = sanitizePlainText(value).trim();
  if (clean.length <= max) {
    return clean;
  }
  return `${clean.slice(0, Math.max(0, max - 1))}\u2026`;
}

/**
 * True when a reference points outside the project (absolute URL, protocol
 * relative URL, or a fragment). External references are never inlined and are
 * left for the sandbox CSP to decide about.
 */
export function isExternalReference(reference: string): boolean {
  const trimmed = reference.trim();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  );
}
