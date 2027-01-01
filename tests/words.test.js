'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'trials', 'examples', 'words']) require('../js/' + f + '.js');
const B = globalThis.Baseline, W = B.words;

const k = { kind: 'interval', ratio: 0.55, low: 0.43, high: 0.69, decimals: 2 };
const claim = B.makeClaim({ measure: 'odds', change: '45', direction: 'lower', people: 2000 });
const found = B.workBack(claim, k, { measure: 'odds', assumed: true });
const answer = B.answerParts(claim, k, found, B.count(Object.assign({}, claim, { significance: 'any' }), [k]));

test('an odds headline says odds, and its two possible risks share one base', () => {
  assert.equal(W.changeText(claim), '45% lower odds');
  assert.match(W.risks(answer.parts, B.groupNames.own), /^Either \d+(?: to \d+)? or \d+(?: to \d+)? in every 100 people in the comparison group had the outcome\.$/);
  const s = W.say.fullHeadline({ people: 2000, parts: answer.parts, helped: answer.helped, claim, names: B.groupNames.own });
  assert.match(s, /either .* or .* in every 100 in the comparison group\. Whichever it was, [\d,]+ to [\d,]+ of every 10,000 treated were helped\.$/);
});

test('the chance note gives about 75 to 245 for SPRINT, and never a narrower range than rounding does', () => {
  const sprint = { ratio: 0.75, low: 0.64, high: 0.89 }, c = B.makeClaim({ change: 25, direction: 'lower', people: 9361 });
  const s = W.say.chance(B.workBack(c, sprint), sprint, c), [, a, b] = /from ([\d,]+) to ([\d,]+) in every 10,000/.exec(s);
  assert.ok(Number(a) <= 75 && Number(a) > 55 && Number(b) >= 240 && Number(b) < 300, s);
  const o = /from ([\d,]+) to ([\d,]+) in/.exec(W.say.chance(found, k, claim)).slice(1).map(n => Number(n.replace(/,/g, '')));
  assert.ok(o[0] < answer.helped[0] && o[1] > answer.helped[1]);
});

test('every problem the code can give has words', () => {
  for (const id of ['cluster', 'impossible', 'too-coarse', 'wrong-method', 'not-an-interval', 'ratio-outside']) assert.ok(W.problems[id], id);
  assert.equal(W.problems.odds, undefined);
});

test('a group where nobody had the outcome keeps a base people can read', () => {
  const s = W.say.fullHeadline({ people: 200, risk: [0.2, 0.2], treated: [0, 0], names: B.groupNames.own, exact: true });
  assert.match(s, /20 in every 100 in the comparison group, and 0 in every 100/);
});

test('what chance allows is never narrower than the answer itself', () => {
  const s = B.parse('Vaccine 95% effective in trial of 36,523 people'), claim = B.makeClaim({ change: s.change, direction: s.direction, people: s.people });
  const k = B.readInterval('90.3% to 97.6%', claim), found = B.workBack(claim, k, { assumed: true });
  const helped = B.answerParts(claim, k, found, B.count(Object.assign({}, claim, { significance: 'any' }), [k])).helped;
  const [, low] = /from ([\d,]+) to/.exec(B.words.say.chance(found, k, claim, helped));
  assert.ok(Number(low) <= Math.ceil(helped[0]), low + ' above ' + helped[0]);
});
