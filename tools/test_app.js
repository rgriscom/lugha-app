// End-to-end check in Firefox. Usage: node tools/test_app.js <path-to-playwright-module> <screenshot-dir>
// Serves app/ itself, then SHUTS THE SERVER DOWN to prove that saved content works offline.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const {firefox} = require(process.argv[2]), shots = process.argv[3], root = path.join(__dirname, '../app');
const T = {html:'text/html', js:'text/javascript', css:'text/css', json:'application/json', webmanifest:'application/manifest+json', mp3:'audio/mpeg', jpg:'image/jpeg', png:'image/png'};
let extra = ''; const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, {'Content-Type': T[f.split('.').pop()] || 'text/plain', Connection: 'close'}); r.end(extra && f.endsWith('.css') ? d + extra : d); }); });
const pack = JSON.parse(fs.readFileSync(root + '/packs/swa/pack.json'));
let n = 0; const ok = (c, m) => { assert(c, 'FAILED: ' + m); console.log('ok', ++n, m); };
(async () => {
  for (const f of [...pack.entries.map(e => e.audio).filter(Boolean), ...pack.stories.flatMap(s => s.pages.flatMap(p => [p.img, p.audio]))]) assert(fs.statSync(root + '/packs/swa/' + f).size > 500, f);
  const ids = new Set(pack.entries.map(e => e.id)); for (const s of pack.stories) for (const p of s.pages) for (const [, e] of p.t) assert(!e || ids.has(e), e);
  ok(true, 'every media file and word link in the pack exists');
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${srv.address().port}/`;
  const b = await firefox.launch({firefoxUserPrefs: {'media.autoplay.default': 0, 'media.volume_scale': '0.0'}}), cx = await b.newContext({viewport: {width: 375, height: 740}, deviceScaleFactor: 1});
  const pg = await cx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e)));
  const shot = x => pg.screenshot({path: `${shots}/${x}.png`});
  const go = async h => { await pg.goto(U + '#/' + h); await pg.waitForTimeout(150); };
  const wide = async x => ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll: ' + x);
  const heard = () => pg.waitForFunction(() => { const a = document.querySelector('#player'); return a.currentTime > 0.05 || a.ended; }, null, {timeout: 8000});
  await pg.goto(U); await pg.waitForSelector('.cover'); await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForFunction(() => navigator.serviceWorker.controller);
  ok(await pg.locator('.cover').count() === pack.stories.length, 'stories listed'); await wide('stories'); await shot('1-stories');
  await go('story/0141/1'); await wide('reader'); await shot('2-reader');
  await pg.click('.snd.big'); await heard(); ok(true, 'story narration plays');
  await pg.locator('.w', {hasText: 'marafiki'}).click(); ok((await pg.textContent('#sheet h2')) === 'rafiki', 'tapping "marafiki" opens "rafiki"'); await shot('3-entry'); await pg.click('[data-close]');
  await go('dict'); const spoken = pack.entries.find(e => e.audio); await pg.fill('#q', spoken.hw); await pg.click('#list li .row');
  await pg.click('#sheet .snd.big'); await heard(); ok(true, 'word recording plays'); await pg.click('[data-close]');
  for (const [q, w] of [['friend', 'rafiki'], ['watoto', 'mtoto'], ['ng’ombe', "ng'ombe"], ['walikuwa', 'kuwa']]) { await pg.fill('#q', q); ok((await pg.textContent('#list li b')) === w, `search "${q}" finds "${w}"`); }
  await pg.fill('#q', ''); await wide('dictionary'); await shot('4-dict');
  await go('sounds'); await wide('sounds'); await shot('5-sounds'); await go('learn'); await shot('6-learn');
  for (const l of pack.lessons) { await go('practice/' + l.id); let k = 0;
    while (!(await pg.locator('#re').count())) { assert(k++ < 12);
      if (await pg.locator('.opts').count()) { if (l.id === 'wanyama' && k === 5) await shot('7-picture'); await pg.locator('.opts button').first().click(); }
      else { while (await pg.locator('.pool button:enabled').count()) await pg.locator('.pool button:enabled').first().click(); if (l.id === 'wanyama') await shot('8-build'); await pg.click('#chk'); }
      await pg.click('#fb .btn'); } }
  ok(true, 'all lessons can be completed'); await wide('practice');
  ok(pack.entries.every(e => e.g.sw?.length), 'every entry has a Swahili definition');
  const english = () => pg.evaluate(() => [...document.querySelectorAll('main [lang=en], dialog [lang=en]')].map(e => e.textContent.trim()).filter(Boolean));
  for (const h of ['stories', 'story/0141/1', 'dict', 'learn', 'sounds', 'lesson/wanyama', 'offline']) { await go(h); const x = await english(); assert(!x.length, h + ' shows English: ' + x.slice(0, 3)); }
  await go('story/0141/1'); await pg.locator('.w', {hasText: 'marafiki'}).click(); assert(!(await english()).length); await shot('3-entry'); await pg.click('[data-close]');
  ok(true, 'no English content in the Swahili interface');
  await go('dict'); await shot('4-dict');
  await pg.click('#lang'); ok((await pg.textContent('#list .row span')) === pack.entries[0].g.en[0][1], 'English interface shows English definitions'); ok((await pg.textContent('#tabs a')).trim() === 'Stories', 'interface switches to English'); await pg.click('#lang');
  await go('offline'); await pg.click('[data-sv="0141"]'); await pg.waitForSelector('[data-rm="0141"]', {timeout: 20000}); await shot('9-offline'); await wide('offline');
  await pg.click('#off [data-all]'); await pg.waitForFunction(() => !document.querySelector('[data-sv],#off progress,#off [data-all]'), null, {timeout: 60000}); ok(true, 'save everything finishes');
  extra = '\n/* updated */';
  await pg.reload(); await pg.waitForTimeout(800); await pg.reload(); await pg.waitForSelector('#off li'); ok((await pg.evaluate(async () => (await (await fetch('style.css')).text()))).includes('updated'), 'an updated file reaches returning users'); extra = '';
  srv.closeAllConnections(); await new Promise(r => srv.close(r));
  await assert.rejects(new Promise((r, j) => http.get(U, r).on('error', j))); await pg.close(); const p2 = await cx.newPage(); p2.on('pageerror', e => errs.push(String(e)));
  await p2.goto(U + '#/story/0110/3'); await p2.waitForSelector('.pic'); ok(await p2.evaluate(async () => { const i = document.querySelector('.pic'); await i.decode(); return i.naturalWidth > 0; }), 'server off: app reopens with story picture');
  await p2.click('.snd.big'); await p2.waitForFunction(() => document.querySelector('#player').currentTime > 0.05); ok(true, 'server off: narration plays');
  const r = await p2.evaluate(async f => { const x = await fetch(f, {headers: {Range: 'bytes=10-19'}}); return [x.status, (await x.blob()).size]; }, 'packs/swa/' + pack.stories[0].pages[0].audio); ok(r[0] === 206 && r[1] === 10, 'server off: byte ranges served (needed by iPhones)');
  await p2.goto(U + '#/dict'); await p2.fill('#q', spoken.hw); await p2.click('#list .snd'); await p2.waitForFunction(() => document.querySelector('#player').currentTime > 0.05); ok(true, 'server off: dictionary search and word audio');
  ok(!errs.length, 'no script errors ' + errs.join()); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
