// « Mes mains » : des mains jouées au coach de poche deviennent des exercices dans Entraîner
const { chromium, devices } = require('playwright');
const path = require('path');
const URL0 = 'file://' + path.resolve(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // sans historique : message d'accueil
  await p.goto(URL0 + '#entrainer'); await p.waitForTimeout(300);
  await p.tap('.chips [data-f=mine]'); await p.waitForTimeout(200);
  console.log('sans main :', (await p.textContent('#tr')).trim().slice(0, 70));
  // quelques mains au coach de poche
  await p.goto(URL0 + '#coach'); await p.waitForTimeout(300);
  const R = { A: 12, K: 11, Q: 10, J: 9, T: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 3: 1, 2: 0 }, S = { s: 0, h: 1, d: 2, c: 3 };
  const card = async c => { await p.tap(`.pk-ranks [data-r="${R[c[0]]}"]`); await p.tap(`.pk-suits [data-s="${S[c[1]]}"]`); await p.waitForTimeout(350); };
  await card('Ah'); await card('Qh'); await p.fill('[data-f=pot]', '6,5'); await card('Kh'); await card('7h'); await card('2c'); await p.fill('[data-f=call]', '4'); await p.waitForTimeout(600);
  await p.tap('[data-p=next]'); await card('7c'); await card('2d'); await p.waitForTimeout(500);
  await p.tap('[data-p=next]'); await card('Kd'); await card('Kc'); await p.waitForTimeout(500);
  await p.tap('[data-p=next]'); await p.waitForTimeout(300);
  // rejouer
  await p.goto(URL0 + '#entrainer'); await p.waitForTimeout(300);
  console.log('pastille :', await p.textContent('.chips [data-f=mine]'));
  await p.tap('.chips [data-f=mine]'); await p.waitForTimeout(300);
  let ok = 0;
  for (let i = 0; i < 6; i++) {
    const sit = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#tr .hand-zone .pc')].map(e => e.getAttribute('aria-label')).join(', '), opts: [...document.querySelectorAll('#tr .opt')].map(o => o.textContent) }));
    await p.tap('#tr .opt >> nth=0'); await p.waitForTimeout(200);
    const fb = await p.evaluate(() => ({ tag: document.querySelector('.fb .tag').textContent, h: document.querySelector('.fb h3').textContent, l: [...document.querySelectorAll('.fb p')].map(x => x.textContent).slice(0, 2) }));
    if (fb.tag !== 'Pas tout à fait') ok++;
    console.log(' ', sit.cards, '|', sit.opts.join('/'), '→', fb.tag, '|', fb.h, '|', fb.l.join(' / ').slice(0, 120));
    if (i === 0) await p.screenshot({ path: path.join(process.env.TF_OUT || __dirname, 'mine.png'), fullPage: true });
    await p.tap('[data-a=next]'); await p.waitForTimeout(200);
  }
  console.log('précision affichée :', await p.textContent('#tr .scoreline'));
  // depuis le bilan
  await p.goto(URL0 + '#bilan'); await p.waitForTimeout(300);
  await p.tap('[data-train=mine]'); await p.waitForTimeout(400);
  console.log('depuis le bilan :', await p.evaluate(() => location.hash), '| filtre :', await p.textContent('.chips button.on'));
  console.log('erreurs :', errs);
  await b.close();
})();
