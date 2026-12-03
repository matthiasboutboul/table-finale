const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // une ancienne session, 3 h plus tôt
  await p.addInitScript(() => {
    if (localStorage.getItem('table-finale-v1')) return;
    const t = Date.now() - 3 * 3600e3;
    localStorage.setItem('table-finale-v1', JSON.stringify({ live: [{ t, hero: [48, 44], board: [], site: 'téléphone', pos: 'BTN', steps: { pre: { k: 'raise', a: 'Relancer à 2,2 BB', eq: 65, c: 1, p: 1.5 } } }] }));
  });
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html') + '#coach'); await p.waitForTimeout(400);
  const R = { A: 12, K: 11, Q: 10, J: 9, T: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 3: 1, 2: 0 }, S = { s: 0, h: 1, d: 2, c: 3 };
  const card = async c => { await p.tap(`.pk-ranks [data-r="${R[c[0]]}"]`); await p.tap(`.pk-suits [data-s="${S[c[1]]}"]`); await p.waitForTimeout(450); };
  const act = () => p.evaluate(() => (document.querySelector('.pk-act') || {}).textContent);
  await p.tap('.pk-chips[data-k=pos] [data-v=UTG]');
  await card('7c'); await card('2d'); console.log('main 1 :', await act());
  await card('Kh'); await card('9s'); await card('3c'); await p.waitForTimeout(500);
  await p.tap('[data-p=next]'); await card('Jc'); await card('4d'); console.log('main 2 :', await act());
  await card('Js'); await card('8h'); await card('2c'); await p.waitForTimeout(500);
  await p.tap('[data-p=next]'); await card('Ah'); await card('Ad'); console.log('main 3 :', await act());
  await p.fill('[data-f=pot]', '40'); await card('Ks'); await card('7d'); await card('2h'); await card('9c'); await card('3s'); await p.waitForTimeout(500);
  await p.tap('[data-p=next]'); await card('Qh'); await card('Jh'); console.log('main 4 :', await act());
  await p.fill('[data-f=pot]', '10'); await card('Th'); await card('4h'); await card('2s'); await p.fill('[data-f=call]', '6'); await p.waitForTimeout(800);
  console.log('main 4 flop :', await act());
  await p.tap('.pk-bilan'); await p.waitForTimeout(500);
  const txt = () => p.evaluate(() => ({ meta: document.querySelector('#view > p').textContent, kv: [...document.querySelectorAll('.kv > div')].map(d => d.innerText.replace('\n', ': ')), retenir: document.querySelector('.panel').innerText.slice(0, 260), tags: [...document.querySelectorAll('.lh')].map(l => [...l.querySelectorAll('.lh-tags span')].map(s => s.textContent).join(', ')), pos: [...document.querySelectorAll('.ptab tbody tr')].map(r => r.innerText.replace(/\t/g, ' ')) , sess: [...document.querySelectorAll('[data-sess]')].map(x => x.textContent) }));
  console.log('BILAN', JSON.stringify(await txt(), null, 1));
  await p.screenshot({ path: __dirname + '/bilan.png', fullPage: true });
  await p.tap('.lh-f [data-v="0"] >> nth=0'); await p.waitForTimeout(200); await p.tap('.lh-f [data-v="1"] >> nth=2').catch(() => {}); await p.waitForTimeout(200);
  console.log('après marquage :', (await txt()).kv.join(' | '));
  await p.tap('[data-sess]:not(.on)'); await p.waitForTimeout(200);
  console.log('ancienne session :', (await txt()).meta);
  await p.tap('[data-sess] >> nth=0'); await p.waitForTimeout(200);
  const tr = p.locator('[data-train]').first();
  if (await tr.count()) { await tr.tap(); await p.waitForTimeout(500); console.log('entraînement ciblé :', await p.evaluate(() => location.hash), '| filtre :', await p.textContent('.chips button.on')); }
  console.log('errors:', errs); await b.close();
})();
