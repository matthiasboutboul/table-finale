// Conseil après le flop avec la range probable de l'adversaire (style « selon ses coups ») :
// des mains jouées pas à pas (avant le flop, puis chaque tour), conseil attendu à la fin
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const C = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
    const cs = t => (t ? t.split(' ').map(C) : []);
    const BTN = [{ in: 1, a: 'raise', f: 1, p: 'BTN', s: 9000, ok: 1 }], CO = [{ in: 1, a: 'raise', f: 1, p: 'CO', s: 9000, ok: 1 }], HJ = [{ in: 1, a: 'raise', f: 1, p: 'HJ', s: 9000, ok: 1 }];
    const play = (hero, pos, steps, lvl, prof) => {
      const h = liveHist(false); let v;
      steps.forEach(s => {
        const o = { hero: cs(hero), board: cs(s.b), nOpp: s.n || 1, prof: prof || 'auto', lvl, sit: 'auto', pos, pot: s.pot, call: s.call, stack: 10000, bb: 100, players: 6, opps: s.opps || null };
        o.hist = h.see(o); v = liveAdvise(o); h.pre(v);
      });
      return { k: v.res && v.res.k, label: v.res && v.res.label, lines: (v.res && v.res.lines || []).join(' / '), note: v.note || '', why: v.res && v.res.why || '' };
    };
    const bbVsBtn = [{ b: '', pot: 400, call: 150, opps: BTN }];
    const S = [
      // [nom, main, position, étapes, niveau, attendu (k), texte attendu dans les lignes]
      ['roi-dame contre l\'ouverture du bouton, mise 3/4', 'Ks Qd', 'BB', bbVsBtn.concat([{ b: 'Kh 7c 2d', pot: 500, call: 0 }, { b: 'Kh 7c 2d', pot: 875, call: 375 }]), 'tres', ['call'], 'il a ouvert au Bouton'],
      ['as-roi sans rien sur 9-8-6, mise 3/4', 'As Kd', 'BB', bbVsBtn.concat([{ b: '9h 8h 6c', pot: 500, call: 0 }, { b: '9h 8h 6c', pot: 875, call: 375 }]), 'tres', ['fold'], 'mise 3/4 du pot au flop'],
      ['paire de 7 contre une 3-bet, A-K-5, mise 1/2', '7h 7d', 'CO', [{ b: '', pot: 400, call: 250 }, { b: '', pot: 1250, call: 550, opps: BTN }, { b: 'Ac Kd 5s', pot: 1750, call: 0 }, { b: 'Ac Kd 5s', pot: 2625, call: 875 }], 'tres', ['fold'], 'une 3-bet'],
      ['tirage couleur contre une mise d\'un tiers', 'Ah 5h', 'BB', [{ b: '', pot: 400, call: 150, opps: CO }, { b: 'Kh 9h 2c', pot: 500, call: 0 }, { b: 'Kh 9h 2c', pot: 665, call: 165 }], 'tres', ['call'], 'outs'],
      ['paire de 9 : mise au flop puis 3/4 au turn', '9s 9c', 'BB', [{ b: '', pot: 400, call: 150, opps: HJ }, { b: 'Qd 7c 3h', pot: 500, call: 0 }, { b: 'Qd 7c 3h', pot: 750, call: 250 }, { b: 'Qd 7c 3h 2s', pot: 1000, call: 0 }, { b: 'Qd 7c 3h 2s', pot: 1750, call: 750 }], 'tres', ['fold'], 'a misé 1/2 du pot au flop'],
      ['top paire contre trois mises (pot à la river)', 'Kc Ts', 'BB', [{ b: '', pot: 400, call: 150, opps: CO }, { b: 'Kh 8d 4c', pot: 500, call: 0 }, { b: 'Kh 8d 4c', pot: 750, call: 250 }, { b: 'Kh 8d 4c 2s', pot: 1000, call: 0 }, { b: 'Kh 8d 4c 2s', pot: 1667, call: 667 }, { b: 'Kh 8d 4c 2s 9d', pot: 2334, call: 0 }, { b: 'Kh 8d 4c 2s 9d', pot: 4668, call: 2334 }], 'tres', ['fold'], 'mise le pot à la river'],
      ['brelan contre une mise', '7s 7c', 'BB', bbVsBtn.concat([{ b: 'Kh 7d 2c', pot: 500, call: 0 }, { b: 'Kh 7d 2c', pot: 750, call: 250 }]), 'tres', ['raise'], 'Sa range probable'],
      ['relanceur au bouton, roi-7-2 sec : mise de continuation (pro)', 'As Qs', 'BTN', [{ b: '', pot: 150, call: 100 }, { b: 'Kd 7c 2h', pot: 550, call: 0 }], 'pro', ['bet'], 'il a payé ta relance'],
      ['relanceur au bouton, roi-7-2 sec : check, mise de continuation expliquée', 'As Qs', 'BTN', [{ b: '', pot: 150, call: 100 }, { b: 'Kd 7c 2h', pot: 550, call: 0 }], 'tres', ['check'], 'mise de continuation'],
      ['relanceur au bouton, 7-6-5 : tableau qui l\'aide', 'As Qs', 'BTN', [{ b: '', pot: 150, call: 100 }, { b: '7d 6c 5d', pot: 550, call: 0 }], 'tres', ['check'], 'Tableau bas et connecté'],
      ['brelan sur tableau pairé : petite mise', 'Ah Jd', 'BTN', [{ b: '', pot: 150, call: 100 }, { b: 'Js Jc 4d', pot: 550, call: 0 }], 'tres', ['bet'], 'Tableau pairé et sec'],
      ['pot limpé à trois, paire max', '8c 7c', 'BB', [{ b: '', pot: 300, call: 0 }, { b: '8d 5s 2h', pot: 300, call: 0, n: 2 }], 'tres', ['bet', 'check'], 'pot limpé'],
      ['tableau monocolore, grosse mise', 'Qs Jd', 'BB', bbVsBtn.concat([{ b: 'Qh 8h 3h', pot: 500, call: 0 }, { b: 'Qh 8h 3h', pot: 900, call: 400 }]), 'tres', ['call', 'fold'], 'montre souvent la couleur'],
      ['sans rien savoir d\'avant le flop', 'Ks Qd', 'BTN', [{ b: 'Kh 7c 2d', pot: 500, call: 250 }], 'tres', ['call', 'raise'], 'situation avant le flop inconnue']
    ];
    const out = S.map(([nom, hero, pos, st, lvl, exp, txt]) => { const v = play(hero, pos, st, lvl); return { nom, v, ok: exp.indexOf(v.k) >= 0 && (v.lines + ' ' + v.why).indexOf(txt) >= 0, exp, txt }; });
    // style choisi à la main : l'ancien calcul (top 30 %) reste le même
    const old = play('As Kd', 'BB', bbVsBtn.concat([{ b: '9h 8h 6c', pot: 500, call: 0 }, { b: '9h 8h 6c', pot: 875, call: 375 }]), 'tres', '30%');
    out.push({ nom: 'style « Normal » : top 30 %, sans range probable', v: old, ok: /top 30 %/.test(old.note) && !/Sa range probable/.test(old.lines), exp: ['note top 30 %'], txt: '' });
    // avant le flop : rien ne change avec le style automatique
    const pre = s => { const v = liveAdvise({ hero: cs('Qh Jh'), board: [], nOpp: 5, prof: s, lvl: 'tres', sit: 'auto', pos: 'CO', pot: 150, call: 100, stack: 10000, bb: 100, players: 6 }); return v.res.label + ' ' + Math.round(v.eq * 100); };
    out.push({ nom: 'avant le flop : même conseil qu\'avec « Normal »', v: { label: pre('auto') }, ok: pre('auto').split(' ')[0] === pre('30%').split(' ')[0], exp: [pre('30%')], txt: '' });
    // mémoire de la main (lecture d'écran) : pot du début du tour, plus grosse mise, nouvelle main
    const h = liveHist(false), o = (hero, b, pot, call) => ({ hero: cs(hero), board: cs(b), nOpp: 1, pot, call, bb: 100 });
    h.see(o('As Kd', '', 150, 100)); h.see(o('As Kd', 'Kh 7c 2d', 550, 0)); h.see(o('As Kd', 'Kh 7c 2d', 950, 400)); h.see(o('As Kd', 'Kh 7c 2d', 900, 350));
    const H = h.see(o('As Kd', 'Kh 7c 2d 3s', 1350, 0)), fl = H.st.flop;
    const H2 = h.see(o('Qs Qd', '', 150, 50));
    out.push({ nom: 'mémoire de la main', v: { label: JSON.stringify({ p0: fl.p0, f: Math.round(fl.f * 100), turn: H.st.turn.p0, nouvelle: !H2.st.flop }) }, ok: fl.p0 === 550 && Math.round(fl.f * 100) === 73 && H.st.turn.p0 === 1350 && !H2.st.flop, exp: ['p0 550, f 73, turn 1350, nouvelle main'], txt: '' });
    return out;
  });
  let bad = 0;
  r.forEach(x => { if (!x.ok) bad++; console.log((x.ok ? 'ok    ' : 'ÉCHEC ') + x.nom + ' : ' + x.v.label + (x.ok ? '' : ' | attendu ' + x.exp.join(' ou ') + (x.txt ? ' avec « ' + x.txt + ' »' : '') + ' | ' + (x.v.why || '') + ' | ' + (x.v.lines || ''))); });
  console.log('bilan post : ' + (r.length - bad) + '/' + r.length + ' | erreurs : ' + JSON.stringify(errs));
  await b.close();
  process.exit(bad || errs.length ? 1 : 0);
})();
