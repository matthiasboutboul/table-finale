// Calculateur ICM : valeurs connues et outil tapis ou couché
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ ...devices['iPhone 13'] });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const f = a => a.map(x => Math.round(x * 100) / 100);
    return {
      'égalité à 2, prix 70/30': f(icmEV([1000, 1000], [70, 30])),
      'tapis 2:1, prix 70/30 (attendu 56,7 / 43,3)': f(icmEV([2000, 1000], [70, 30])),
      '3 joueurs égaux, 50/30/20': f(icmEV([1, 1, 1], [50, 30, 20])),
      'somme sur 4 joueurs': Math.round(icmEV([3200, 2100, 1400, 800], [50, 30, 20]).reduce((a, b) => a + b, 0) * 1000) / 1000,
      'un seul payé = part des jetons': f(icmEV([3000, 1000], [100]))
    };
  });
  Object.entries(r).forEach(([k, v]) => console.log(k.padEnd(46), JSON.stringify(v)));
  const t = await p.locator('#t6').innerText();
  console.log('tableau :', t.split('\n').filter(l => /Toi|Joueur|%/.test(l)).slice(0, 6).join(' | ').slice(0, 260));
  console.log('verdict A5s :', await p.textContent('#t6 .verdict'));
  await p.fill('#t6 [data-i=hand]', '72o'); await p.waitForTimeout(600);
  console.log('verdict 72o :', await p.textContent('#t6 .verdict'));
  await p.fill('#t6 [data-i=hand]', 'AA'); await p.waitForTimeout(600);
  console.log('verdict AA :', await p.textContent('#t6 .verdict'));
  await p.fill('#t6 [data-i=hand]', 'xx'); await p.waitForTimeout(300);
  console.log('main invalide :', await p.textContent('#t6 .pf-out'));
  await p.click('#t6 [data-hero="3"]'); await p.fill('#t6 [data-i=hand]', 'K9o'); await p.waitForTimeout(600);
  console.log('plus petit tapis, K9o :', await p.textContent('#t6 .verdict'));
  await p.locator('#t6').screenshot({ path: path.join(process.env.TF_OUT || __dirname, 'icm.png') });
  console.log('erreurs :', errs); await b.close();
})();
