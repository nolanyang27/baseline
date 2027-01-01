'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), vm = require('vm');
for (const f of ['parse', 'count', 'recover', 'odds', 'agree', 'printed', 'words', 'own-read', 'own-link']) require(path.join(__dirname, '../js', f + '.js'));
const B = globalThis.Baseline, L = B.link, PAGE = 'https://example.org/index.html';
const back = v => L.read(L.make(PAGE, v).slice(PAGE.length));
const TRICKY = [
  'Drug cuts deaths by 9% in trial of 20,127 patients',
  'Pill "halves" risk of stroke in 2,000 men\u2019s hearts, \u201cexperts\u201d say it\'s 50%',
  '<script>alert(1)</script><img src=x onerror=alert(1)> cuts risk 50%, 900 people',
  'Study #4: coffee & cake cut risk by 20% = good? 900 people; a+b %41 100%25',
  'Caf\u00e9 \u5065\u5eb7 \ud83d\udc8a cuts risk 20%, 900 people'
];

test('any headline comes back from its link exactly, with its interval', () => {
  for (const headline of TRICKY) assert.deepEqual(back({ headline, interval: '0.85 to 0.97' }), { headline, interval: '0.85 to 0.97' });
});
test('the text stays after the #, so no server is sent it, and nothing in it can end the link early', () => {
  for (const headline of TRICKY) {
    const url = L.make(PAGE, { headline });
    assert.equal(url.split('#').length, 2);
    assert.equal(new URL(url).search, '');
    assert.match(url.slice(PAGE.length), /^#headline=[\w.%-]+$/); // no quote, bracket or space for a chat app to trip on
  }
});
test('the page it links to loses its own query and hash', () => {
  assert.equal(L.make(PAGE + '?scene=flat#own', { headline: 'a' }), PAGE + '#headline=a');
  assert.equal(L.make('file:///C:/baseline/index.html#x', { headline: 'a' }), 'file:///C:/baseline/index.html#headline=a');
});
test('a very long text is cut, without leaving half a character', () => {
  assert.equal(back({ headline: 'x'.repeat(9000) }).headline.length, L.MAX);
  const half = 'x'.repeat(L.MAX - 1) + '\ud83d\udc8a';
  assert.equal(back({ headline: half }).headline, 'x'.repeat(L.MAX - 1));
  assert.equal(L.read('#headline=' + 'y'.repeat(100000)).headline.length, L.MAX); // also when someone made the link by hand
});
test('odd links are ignored, not guessed at', () => {
  for (const hash of ['', '#', '#own', '#results', '#headline', '#xheadline=a', '#headline=%', '#headline=%E0%A4%A', '#interval=0.8 to 0.9']) assert.equal(L.read(hash), null, hash);
  assert.deepEqual(L.read('#headline='), { headline: '' });
  assert.deepEqual(L.read('#headline=a&interval=%3Cb%3E&nt=-5&nc=1e9&direction=sideways&trial=maybe&change=abc&__proto__=x&count=lots'), { headline: 'a' });
});
test('line breaks become spaces, and hidden characters that could disguise the text are dropped', () => {
  assert.equal(L.read('#headline=' + encodeURIComponent('  Pill cuts\n\trisk\u202e by\u200b 50%\u0000 ')).headline, 'Pill cuts risk by 50%');
});
test('boxes the visitor changed, and a count they were sent, come along', () => {
  const v = { headline: TRICKY[0], change: '9.5', direction: 'lower odds', nt: '10,060', nc: '10,067', trial: false, rough: true, count: '1,613', of: '10,067' };
  assert.deepEqual(back(v), v);
});
test('only what differs from the headline is put in the link', () => {
  const reading = B.parse(TRICKY[0]), typed = B.own.fields(reading);
  assert.deepEqual(L.changed(typed, reading), {});
  assert.deepEqual(L.changed(Object.assign({}, typed, { nc: '10,067', trial: false }), reading), { nc: '10,067', trial: false });
});

// The bookmark runs on someone else's page, so it's run here against a made-up one
function press(selection, blocked) {
  const opened = [], page = {
    getSelection: () => ({ toString: () => selection }), encodeURIComponent, String, location: { href: 'https://news.example/story' },
    open: url => { opened.push(url); return blocked ? null : {}; }
  };
  const code = L.bookmark(PAGE + '?scene=flat#own');
  assert.match(code, /^javascript:/);
  vm.runInNewContext(decodeURIComponent(code.slice('javascript:'.length)), page);
  return { opened: opened[0], went: page.location.href };
}
test('the bookmark opens Baseline with the selected headline, whatever is in it', () => {
  for (const headline of TRICKY) {
    const { opened, went } = press('\n ' + headline + ' ');
    assert.ok(opened.startsWith(PAGE + '#headline='));
    assert.deepEqual(L.read(opened.slice(PAGE.length)), { headline });
    assert.equal(went, 'https://news.example/story');
  }
});
test('the bookmark opens an empty box when nothing is selected, cuts a whole page down, and gets past a popup blocker', () => {
  assert.deepEqual(L.read(press('').opened.slice(PAGE.length)), { headline: '' });
  assert.equal(L.read(press('x'.repeat(50000)).opened.slice(PAGE.length)).headline.length, L.MAX);
  assert.doesNotThrow(() => press('x'.repeat(L.MAX - 1) + '\ud83d\udc8a'));
  assert.equal(press('a', true).went, PAGE + '#headline=a');
});
test('an address with a quote in it can\u2019t break out of the bookmark', () => {
  const code = decodeURIComponent(L.bookmark("https://example.org/it's/a\"b/").slice(11));
  assert.doesNotThrow(() => new vm.Script(code));
});
