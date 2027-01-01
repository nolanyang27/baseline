/*
 * The one run of the test on real headlines. Rules: ../rules/headlines-100-goals.md
 *
 *   node results/headlines-100/run.js headlines.json answers.json http://localhost:8000/
 *
 * Each headline goes in word for word through the page's own link, in a fresh page. If the page offers a choice
 * of people, the first one is pressed once. Nothing else is pressed. Everything the page shows is saved as text.
 * Needs Playwright and a server on this folder. The first file is a list of { id, headline }.
 */
'use strict';
const fs = require('fs'), { chromium } = require('playwright');
const [, , from, to, site] = process.argv;

(async () => {
  const list = JSON.parse(fs.readFileSync(from, 'utf8')), items = Array.isArray(list) ? list : list.headlines, out = [];
  if (fs.existsSync(to)) throw new Error(to + ' exists. There is one run.');
  const browser = await chromium.launch();
  for (const item of items) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(site + 'index.html#headline=' + encodeURIComponent(item.headline));
    await page.waitForFunction('window.ready');
    await page.waitForTimeout(700);
    const look = () => page.evaluate(() => {
      const step = [...document.querySelectorAll('.own-step')].find(s => !s.hidden);
      return { step: step.dataset.step, text: step.innerText.replace(/\s*\n\s*/g, '\n').trim(), choice: step.dataset.step === 'usual' && document.getElementById('usual-out').hidden && !document.getElementById('usual-list').hidden };
    });
    let seen = await look(), tapped = '';
    if (seen.choice) {
      const first = page.locator('#usual-list button:visible').first();
      tapped = await first.innerText();
      await first.click();
      await page.waitForTimeout(200);
      seen = await look();
    }
    out.push({ id: item.id, headline: item.headline, tapped, step: seen.step, text: seen.text, errors });
    await page.close();
  }
  await browser.close();
  fs.writeFileSync(to, JSON.stringify(out, null, 1) + '\n');
  console.log(out.length + ' headlines, ' + out.filter(o => o.tapped).length + ' after one tap, ' + out.filter(o => o.errors.length).length + ' with errors');
})();
