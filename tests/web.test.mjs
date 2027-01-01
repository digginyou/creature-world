import test from "node:test";
import assert from "node:assert/strict";

import { webNudge, webLines } from '../brain/web.mjs';
test('café computer nudge: pushes when never used, quiet after a recent lookup', () => {
  const now = new Date('2027-01-02T18:00:00Z');
  assert.match(webNudge({ web: { notes: [] } }, now), /never used/);
  const recent = { web: { notes: [{ at: '2027-01-02T12:00:00Z', q: 'q', answer: 'a' }] } };
  assert.equal(webNudge(recent, now), '');
  assert.match(webLines({ web: { notes: [] } }, ['town'], now), /café computer/);
  assert.equal(webLines({ web: { notes: [] } }, ['home'], now), '');
});
