/*
 * The first design of the recovery rule, kept as it was so the final one can be
 * compared with it. It knows only the plain risk-ratio formula:
 *   (ln(high / low) / 3.92)^2 = 1/c + 1/t - 1/nc - 1/nt,  with t = ratio * c * nt / nc
 * It stands alone on purpose and shares no code with js/recover.js.
 */
'use strict';

function recoverV1({ nc, nt }, { ratio, low, high, decimals: given }) {
  const decimals = given || Math.max(2, ...[ratio, low, high].map(v => (String(v).split('.')[1] || '').length));
  const u = 0.5 * Math.pow(10, -decimals);
  let least = Infinity, most = 0;
  for (const [a, b] of [[low - u, high + u], [low + u, high - u]]) {
    const width = a > 0 && b > a ? Math.pow(Math.log(b / a) / 3.92, 2) : a > 0 ? 0 : Infinity;
    for (const r of [ratio - u, ratio, ratio + u]) {
      const c = (1 + nc / (r * nt)) / (width + 1 / nc + 1 / nt);
      least = Math.min(least, c / nc);
      most = Math.max(most, c / nc);
    }
  }
  return [Math.min(1, least), Math.min(1, most)];
}

module.exports = { recoverV1 };
