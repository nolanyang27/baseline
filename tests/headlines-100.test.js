'use strict';
const test = require('node:test'), assert = require('node:assert'), { settle, count } = require('../results/headlines-100/score.js');

test('the headline test counts its marks, and rounds its goals against Baseline', () => {
  const ids = Array.from({ length: 95 }, (_, i) => String(i)), first = {};
  ids.forEach((id, i) => { first[id] = { mark: i < 24 ? 'people' : i < 76 ? 'question' : i < 86 ? 'no help' : 'wrong', confident: i > 92 }; });
  const second = Object.assign({}, first, { 3: { mark: 'question' } });
  assert.throws(() => settle(first, second, {}, ids), /Not settled: 3/);
  const { final, differ } = settle(first, second, { 3: { mark: 'people' } }, ids), r = count(final, ids);
  assert.deepStrictEqual(differ, ['3']);
  assert.deepStrictEqual([r.helped, r.people, r.wrong, r.confident], [76, 24, 9, 2]);
  assert.deepStrictEqual(r.goals, [true, true, true, true]);
  final[0] = { mark: 'wrong', confident: true };
  assert.deepStrictEqual(count(final, ids).goals, [false, false, false, false]);
});
