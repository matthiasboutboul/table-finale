// liveAdvise sans position : avant le flop, position déduite de la mise à payer ou conseil prudent
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
    const run = (h, call, pos, board) => { const v = liveAdvise({ hero: h.map(id), board: (board || []).map(id), nOpp: 5, prof: '30%', lvl: 'tres', sit: 'auto', pos, pot: 30, call, stack: 1500, bb: 20, players: 6 }); return (v.res ? v.res.label : v.msg) + ' | pos ' + v.pos + ' / supposée ' + v.posGuess + ' | ' + (v.note || '').slice(0, 90); };
    return [run(['As', 'Kd'], 20, null), run(['7c', '2d'], 20, null), run(['7c', '2d'], 0, null), run(['Qh', 'Jh'], 10, null), run(['As', 'Kd'], 20, 'BTN'), run(['As', 'Kd'], 0, null, ['Ac', '7d', '2s'])];
  });
  r.forEach(x => console.log(x)); console.log('erreurs', errs);
  await b.close();
})();
