/*
 * A link that opens "Try your own headline" with a headline already in it, and a
 * bookmark that makes that link from text selected on any page.
 *
 * Everything sits after the # sign. Browsers don't send that part to a server, so
 * this site never receives the headline, the same as when it's typed.
 * Whatever comes out of a link is only ever used as plain text.
 */
(function (root) {
  'use strict';
  const B = root.Baseline = root.Baseline || {};

  const MAX = 2000; // as much as the box holds
  // encodeURIComponent leaves these alone, and a chat app can end a link at them
  const encode = s => encodeURIComponent(s).replace(/[!'()*~]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const cut = (s, n) => s.slice(0, n).replace(/[\ud800-\udbff]$/, ''); // never half a character
  // Characters nobody can see, some of which turn text around
  const HIDDEN = /[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
  const clean = s => cut(s.slice(0, 20 * MAX).replace(HIDDEN, '').replace(/\s+/g, ' ').trim(), MAX).trim();

  const amount = s => B.own.plain(s) >= 0 && B.own.plain(s) <= B.MAX_PEOPLE, flag = s => s === '1' || s === '0';
  const CHECKS = {
    interval: s => s.length <= 60 && /\d/.test(s) && /^[\d.,%\s\w()\u2013-]+$/.test(s),
    change: amount, direction: s => /^(?:lower|higher)(?: odds)?$/.test(s), nt: amount, nc: amount, trial: flag, rough: flag,
    count: amount, of: amount
  };

  // values: headline, and any of the names above
  function make(page, values) {
    const text = v => v === true ? '1' : v === false ? '0' : String(v);
    return page.split(/[?#]/)[0] + '#headline=' + encode(clean(String(values.headline || ''))) +
      Object.keys(CHECKS).filter(k => values[k] != null && values[k] !== '').map(k => '&' + k + '=' + encode(text(values[k]))).join('');
  }

  // Returns null for anything that isn't one of these links
  function read(hash) {
    if (!/^#headline=/.test(hash)) return null;
    const out = {};
    try {
      for (const pair of hash.slice(1).split('&')) {
        const at = pair.indexOf('='), k = pair.slice(0, at), v = clean(decodeURIComponent(cut(pair.slice(at + 1), 200000)));
        if (k === 'headline') out.headline = v;
        else if (Object.prototype.hasOwnProperty.call(CHECKS, k) && CHECKS[k](v)) out[k] = k === 'trial' || k === 'rough' ? v === '1' : v;
      }
    } catch (e) { return null; }
    return out;
  }

  // The boxes that no longer say what the headline put in them
  function changed(typed, reading) {
    const was = B.own.fields(reading);
    return Object.fromEntries(Object.entries(typed).filter(([k, v]) => v !== was[k]));
  }

  // Runs on the page being read: takes the selected text, opens Baseline, and does nothing else
  function bookmark(page) {
    const code = '(function(){var s=String(getSelection()).trim().slice(0,' + MAX + ').replace(/[\\ud800-\\udbff]$/,""),u=' + JSON.stringify(page.split(/[?#]/)[0] + '#headline=') +
      '+encodeURIComponent(s);open(u)||(location.href=u)})()';
    return 'javascript:' + encodeURIComponent(code);
  }

  B.link = { MAX, make, read, changed, bookmark };
})(typeof window !== 'undefined' ? window : globalThis);
