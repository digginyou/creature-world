import test from 'node:test';
import assert from 'node:assert/strict';
import { placeBubbleBox } from '../site/js/bubblePlace.js';

// The status card as rendered: phone portrait nearly full width, desktop a
// 340px card at the top left. Bottoms are representative measured values.
const PHONE = { viewW: 390, viewH: 844, card: { left: 12, right: 378, bottom: 210 } };
const TABLET = { viewW: 820, viewH: 1180, card: { left: 12, right: 352, bottom: 190 } };
const DESKTOP = { viewW: 1920, viewH: 1080, card: { left: 12, right: 352, bottom: 190 } };

const boxOf = ({ left, top }, w, h) => ({ left: left - w / 2, right: left + w / 2, top: top - h, bottom: top });
const hitsCard = (box, card) => box.left < card.right && box.right > card.left && box.top < card.bottom;

test('phone portrait: a bubble under his high head is pushed below the status card', () => {
  // the reported bug: head projected into the card, thought bubble on top of it
  const p = placeBubbleBox({ x: 195, y: 250, w: 257, h: 110, margin: 12, ...PHONE });
  assert.equal(p.show, true);
  assert.ok(p.top - 110 >= PHONE.card.bottom + 12, `box top ${p.top - 110} clears card bottom ${PHONE.card.bottom}`);
  assert.equal(hitsCard(boxOf(p, 257, 110), PHONE.card), false);
});

test('phone portrait: no room below the card hides the bubble instead of overlapping', () => {
  const p = placeBubbleBox({ x: 195, y: 250, w: 257, h: 200, margin: 12, viewW: 390, viewH: 500, card: PHONE.card });
  assert.equal(p.show, false);
});

test('desktop: clear of the card, placement is the plain viewport clamp', () => {
  const p = placeBubbleBox({ x: 960, y: 400, w: 240, h: 100, margin: 12, ...DESKTOP });
  assert.deepEqual(p, { left: 960, top: 400, show: true, tailShift: 0 });
  // beside the card horizontally, a high head needs no push-down
  const beside = placeBubbleBox({ x: 600, y: 150, w: 240, h: 100, margin: 12, ...DESKTOP });
  assert.equal(beside.top, 150);
});

test('desktop: a head over the card pushes the bubble below it', () => {
  const p = placeBubbleBox({ x: 180, y: 150, w: 240, h: 100, margin: 12, ...DESKTOP });
  assert.equal(p.show, true);
  assert.equal(p.top, DESKTOP.card.bottom + 12 + 100);
});

test('sideways clamp slides the tail toward his head, capped at the bubble edge', () => {
  const p = placeBubbleBox({ x: 20, y: 500, w: 240, h: 100, margin: 12, ...PHONE });
  assert.equal(p.left, 132); // half the bubble plus margin
  assert.equal(p.tailShift, -(240 / 2 - 14));
  const q = placeBubbleBox({ x: 250, y: 500, w: 240, h: 100, margin: 12, ...PHONE });
  assert.equal(q.tailShift, 250 - q.left);
});

test('no card: matches the old viewport-only clamp', () => {
  const p = placeBubbleBox({ x: 100, y: 40, w: 200, h: 80, viewW: 390, viewH: 844, card: null, margin: 8 });
  assert.equal(p.top, 88); // h + margin
  assert.equal(p.left, 108); // w/2 + margin
});

test('sweep: a shown bubble never intersects the card or leaves the viewport', () => {
  for (const view of [PHONE, TABLET, DESKTOP]) {
    for (const [w, h, margin] of [[257, 110, 12], [200, 70, 8], [270, 160, 8]]) {
      for (let x = -40; x <= view.viewW + 40; x += 37) {
        for (let y = -20; y <= view.viewH; y += 53) {
          const p = placeBubbleBox({ x, y, w, h, margin, ...view });
          if (!p.show) continue;
          const box = boxOf(p, w, h);
          assert.equal(hitsCard(box, view.card), false, `card hit at ${JSON.stringify({ view: view.viewW, x, y, w, h, p })}`);
          assert.ok(box.left >= margin - 0.001 && box.right <= view.viewW - margin + 0.001, 'inside viewport horizontally');
          assert.ok(box.top >= margin - 0.001, 'top edge inside viewport');
          assert.ok(box.bottom <= view.viewH - 90 + 0.001, 'bottom edge above the controls reserve');
          assert.ok(Math.abs(p.tailShift) <= w / 2 - 14 + 0.001, 'tail stays on the bubble');
        }
      }
    }
  }
});
