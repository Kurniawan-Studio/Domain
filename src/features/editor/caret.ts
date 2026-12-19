/**
 * Caret geometry for a plain `<textarea>`.
 *
 * A textarea cannot report where a character sits, so a hidden mirror div is
 * styled to match it exactly, filled with everything before the caret, and a
 * zero-width marker is read back. The mirror lives inside the editor panel and
 * is created on first use.
 */
export interface CaretBox {
  /** Distance from the left edge of the textarea. */
  readonly left: number;
  /** Distance from the top edge of the textarea, before scrolling. */
  readonly top: number;
  readonly lineHeight: number;
}

const MIRRORED_PROPERTIES = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'letter-spacing',
  'line-height',
  'text-transform',
  'word-spacing',
  'text-indent',
  'text-align',
  'direction',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'white-space',
  'tab-size',
] as const;

/** Measures where the caret sits, or null when the textarea has no box yet. */
export function measureCaret(
  textarea: HTMLTextAreaElement,
  mirror: HTMLDivElement,
  caret: number,
): CaretBox | null {
  const width = textarea.clientWidth;
  if (width <= 0) {
    return null;
  }

  const computed = getComputedStyle(textarea);

  mirror.style.width = `${width}px`;
  // Fallbacks first, then whatever the textarea actually computes.
  mirror.style.whiteSpace = 'pre';
  mirror.style.overflow = 'hidden';
  for (const property of MIRRORED_PROPERTIES) {
    const value = computed.getPropertyValue(property);
    if (value) {
      mirror.style.setProperty(property, value);
    }
  }

  const position = Math.max(0, Math.min(caret, textarea.value.length));

  mirror.textContent = textarea.value.slice(0, position);
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirror.append(marker);

  const mirrorBox = mirror.getBoundingClientRect();
  const markerBox = marker.getBoundingClientRect();

  mirror.replaceChildren();

  const lineHeight = parseLineHeight(computed.getPropertyValue('line-height')) ?? markerBox.height;

  return {
    left: markerBox.left - mirrorBox.left,
    top: markerBox.top - mirrorBox.top,
    lineHeight: lineHeight > 0 ? lineHeight : 16,
  };
}

function parseLineHeight(value: string): number | null {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
