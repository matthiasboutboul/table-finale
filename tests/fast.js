// Partie rapide à 3 : on joue des parties entières en suivant le conseil du coach
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const dev of [{ viewport: { width: 1280, height: 900 } }, devices['iPhone 13']]) {
    const ctx = await b.newContext(dev); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#table'); await p.waitForTimeout(400);
    await p.click('[data-act=table][data-v=rapide]'); await p.waitForTimeout(200);
    const setup = await p.textContent('#view');
    console.log('écran de départ :', /500 jetons/.test(setup) ? '500 jetons ✓' : '?', /Lancer la partie rapide/.test(setup) ? '| bouton ✓' : '');
    await p.click('[data-act=go]'); await p.waitForTimeout(500);
    console.log('en-tête :', (await p.textContent('.tb-head')).replace(/\s+/g, ' ').trim());
    if (!dev.isMobile) await p.screenshot({ path: path.join(process.env.TF_OUT || __dirname, 'fast-desk.png') });
    let hu = 0, huAdvice = 0, steps = 0;
    for (; steps < 900; steps++) {
      const st = await p.evaluate(() => ({ over: !!document.querySelector('[data-act=again], .final, .tb-final') || /Victoire|Tu finis/.test(document.querySelector('#view').textContent), acts: [...document.querySelectorAll('[data-act=fold],[data-act=check],[data-act=call],[data-act=raise],[data-act=allin],[data-act=next],[data-act=hint]')].map(x => x.dataset.act), alive: (document.querySelector('.tb-head') || {}).textContent || '' }));
      if (st.over) break;
      if (/2 joueurs/.test(st.alive)) hu++;
      if (st.acts.includes('hint')) { await p.click('[data-act=hint]'); await p.waitForTimeout(60); }
      const txt = await p.evaluate(() => (document.querySelector('.fb.hint h3') || {}).textContent || '');
      if (/2 joueurs/.test(st.alive) && /conseille/.test(txt)) huAdvice++;
      const want = /coucher/.test(txt) ? 'fold' : /checker/.test(txt) ? 'check' : /payer/.test(txt) ? 'call' : /all-in|tout ton stack/.test(txt) ? 'allin' : /relancer/.test(txt) ? 'raise' : null;
      const order = [want, 'next', 'check', 'call', 'fold'].filter(Boolean);
      const act = order.find(a => st.acts.includes(a));
      if (!act) { await p.waitForTimeout(250); continue; }
      await p.click('[data-act=' + act + ']').catch(() => {}); await p.waitForTimeout(act === 'next' ? 150 : 60);
    }
    const fin = await p.evaluate(() => document.querySelector('#view').textContent.replace(/\s+/g, ' ').slice(0, 160));
    console.log((dev.isMobile ? '[téléphone] ' : '[ordinateur] ') + 'fin :', fin, '| conseils en tête-à-tête :', huAdvice, '| erreurs :', errs);
    await ctx.close();
  }
  await b.close();
})();
