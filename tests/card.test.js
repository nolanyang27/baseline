const test = require('node:test'), assert = require('node:assert');
const C = require('../js/card.js');
test('the picture’s city has exactly 10,000 windows, each in its own place, and the same ones every time', () => {
  const a = C.windows();
  assert.equal(a.length, 10000);
  assert.equal(new Set(a.map(String)).size, 10000);
  assert.deepEqual(C.windows().slice(0, 50), a.slice(0, 50));
  assert.ok(a.every(([x, y]) => x >= 0 && x < 119 && y >= 0));
});
test('a long headline is cut with a mark that says so', () => {
  const c = { measureText: s => ({ width: s.length * 10 }) };
  const l = C.lines(c, 'one two three four five six seven', 100, 2);
  assert.equal(l.length, 2); assert.match(l[1], /…$/); assert.ok(l.every(x => x.length <= 10));
  assert.deepEqual(C.lines(c, 'short one', 100, 2), ['short one']);
});
