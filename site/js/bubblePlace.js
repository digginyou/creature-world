// Where a speech or thought bubble may sit on screen.
//
// The bubbles are positioned with transform: translate(-50%, -100%), so the
// CSS `left`/`top` we return are the bubble's horizontal centre and its
// BOTTOM edge; the box occupies [left - w/2, left + w/2] x [top - h, top].
//
// The status card (#status) floats at the top of the screen. A bubble whose
// box would cross it gets pushed below the card's bottom edge; if there is
// no room below the card, the bubble hides instead (the card already shows
// the same words). Away from the card, placement is the plain viewport clamp
// it always was, so wide views are unchanged.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// card: { left, right, bottom } in CSS pixels, or null when there is no card.
// margin: breathing room kept around the bubble box (the speech bubble uses
// 8, the thought bubble 12 — their tails reach a little past the box).
// bottomReserve: space kept clear at the viewport bottom for the controls.
export function placeBubbleBox({ x, y, w, h, viewW, viewH, card = null, margin = 8, bottomReserve = 90 }) {
  const half = w / 2 + margin;
  const left = clamp(x, half, Math.max(half, viewW - half));
  const maxTop = viewH - bottomReserve;
  let minTop = h + margin;
  if (card && left - w / 2 < card.right && left + w / 2 > card.left) {
    // horizontally over the card: the box's top edge must clear its bottom
    minTop = Math.max(minTop, card.bottom + margin + h);
  }
  const show = minTop <= maxTop;
  const top = clamp(y, minTop, Math.max(minTop, maxTop));
  // the tail (triangle / thought dots) slides toward his head when the box
  // had to move sideways, but never past the bubble's own edge
  const tailShift = clamp(x - left, -(w / 2 - 14), w / 2 - 14);
  return { left, top, show, tailShift };
}
