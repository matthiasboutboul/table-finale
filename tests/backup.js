// Sauvegarde complète : télécharger, effacer, restaurer
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const URL0 = 'file://' + path.resolve(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL0 + '#coach'); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const d = Store.d; d.streak = 7; d.best = 9; d.live = [{ t: Date.now(), hero: [48, 44], board: [], site: 'test', steps: { pre: { k: 'raise', a: 'Relancer', eq: 60, c: 1, p: 1.5 } } }]; Store.save();
    localStorage.setItem('table-finale-coach', 'pro'); localStorage.setItem('table-finale-poche', JSON.stringify({ players: 3, bb: '20' }));
  });
  await p.goto(URL0 + '#stats'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bk-save')]);
  const file = path.join(process.env.TF_OUT || __dirname, 'sauvegarde-test.json'); await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log('fichier :', dl.suggestedFilename(), '| clés :', Object.keys(j.data).join(', '));
  // tout effacer, puis restaurer
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  console.log('après effacement, série :', await p.evaluate(() => Store.d.streak), '| mains :', await p.evaluate(() => (Store.d.live || []).length));
  await p.setInputFiles('#bk-file', file); await p.waitForTimeout(300);
  console.log('confirmation :', (await p.textContent('.bk-msg')).slice(0, 80));
  await Promise.all([p.waitForNavigation(), p.click('[data-bk=ok]')]); await p.waitForTimeout(400);
  console.log('après restauration, série :', await p.evaluate(() => Store.d.streak), '| mains :', await p.evaluate(() => Store.d.live.length), '| coach :', await p.evaluate(() => localStorage.getItem('table-finale-coach')), '| poche :', await p.evaluate(() => localStorage.getItem('table-finale-poche')));
  // mauvais fichier
  const bad = path.join(process.env.TF_OUT || __dirname, 'pas-une-sauvegarde.json'); fs.writeFileSync(bad, '{"x":1}');
  await p.goto(URL0 + '#stats'); await p.waitForTimeout(300);
  await p.setInputFiles('#bk-file', bad); await p.waitForTimeout(300);
  console.log('mauvais fichier :', await p.textContent('.bk-msg'));
  console.log('erreurs :', errs); await b.close();
})();
