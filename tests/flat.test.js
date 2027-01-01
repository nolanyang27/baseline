// The city without 3D repeats two small pieces of city.js. They have to stay the same.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'city', f), 'utf8'), three = read('city.js'), flat = read('flat.js');
const piece = (text, pattern) => { const m = text.match(pattern); assert.ok(m, 'not found: ' + pattern); return m[1].replace(/\s+/g, ''); };

test('the chart of trials has the same height in both', () => {
  const high = /high = (plan\.tall \* \([^)]*\))/;
  assert.equal(piece(flat, high), piece(three, high));
});
test('a point on the chart can sit above its floor in both', () => {
  const point = /chartPoint\b[^=:]*[=:] (\([^)]*\)) =>/;
  assert.equal(piece(flat, point), piece(three, point));
  assert.match(flat, /chartPoint: \(share, up\) => project\([^\n]*\(up \|\| 0\) \* chart\.rows, 0\)/);
});
test('roofs in front of the letters stay flat in both', () => {
  const roofs = /b\.layer === 1 \? (\(b\.mid \? 7 : \[[^\]]*\]\[b\.top\]\))/;
  assert.equal(piece(flat, roofs), piece(three, roofs));
});
