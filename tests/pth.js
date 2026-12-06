// Vraies parties de PokerTH (jeu libre, hors ligne contre l'ordinateur) rejouées comme un partage d'écran :
// des dizaines de mains d'affilée, avec la vérité tirée du journal du jeu (cartes, tableau, position, pot, mise à payer, tapis).
// Les images ne sont pas publiées : TF_ASSETS/pth/runs/<session>/ (meta.jsonl, truth.json, f*.jpg).
// usage : node tests/pth.js [session…]   (TF_HOLD = temps passé sur chaque décision, en ms)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), SP = (process.env.TF_ASSETS || __dirname) + '/';
const NM = SP + 'ocr/node_modules/', RUNS = SP + 'pth/runs/';
const HOLD = +(process.env.TF_HOLD || 6000);
// écrans : fenêtre seule (partage d'onglet), fenêtre posée sur un bureau, écran Retina, fenêtre réduite
const SCREENS = [
  { name: 'fenêtre', desk: null, scale: 1 },
  { name: 'bureau 1080p', desk: [1920, 1080], scale: 1, at: [0.08, 0.06] },
  { name: 'Retina', desk: [2880, 1800], scale: 2, at: [0.02, 0.03] },
  { name: 'réduite', desk: [1920, 1080], scale: 0.8, at: [0.3, 0.12] }
];
const FR = { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }, RK = { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet', T: '10' };
const label = s => (RK[s[0]] || s[0]) + ' de ' + FR[s[1]];
const POSFR = { BTN: 'Bouton', SB: 'SB', BB: 'BB', CO: 'Cutoff', HJ: 'Hijack', UTG: 'UTG' };
const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
const num = v => { if (v == null || v === '') return null; const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(x) ? null : x; };
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(RUNS).filter(n => fs.existsSync(RUNS + n + '/truth.json')).sort();
(async () => {
  const b = await chromium.launch();
  const all = [];
  for (const [ri, name] of names.entries()) {
    const T = JSON.parse(fs.readFileSync(RUNS + name + '/truth.json', 'utf8'));
    const truthOf = {}; T.dec.forEach(d => { truthOf[d.f] = d; });
    const sc = SCREENS[(process.env.TF_SCREEN != null ? +process.env.TF_SCREEN : ri) % SCREENS.length];
    const W = T.cfg.W, H = T.cfg.H;
    const ctx = await b.newContext({ viewport: { width: 760, height: 1900 } });
    await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => {
      const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
      const m = /^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(u), file = m && NM + m[1] + '/' + m[2];
      if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Access-Control-Allow-Origin': '*' } });
    });
    await ctx.route('http://pth.local/**', route => {
      const f = RUNS + name + '/' + path.basename(new URL(route.request().url()).pathname);
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/pth\.local/.test(m.text()) && errs.push(m.text()));
    await p.addInitScript(([W, H, sc, dbg]) => {
      window.__img = null;
      window.__tfProbe = {};
      if (dbg) window.__tfDebug = [];
      window.__show = src => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { window.__img = im; res(true); }; im.onerror = () => res(false); im.src = src; });
      navigator.mediaDevices.getDisplayMedia = async () => {
        const DW = sc.desk ? sc.desk[0] : Math.round(W * sc.scale), DH = sc.desk ? sc.desk[1] : Math.round(H * sc.scale);
        const c = document.createElement('canvas'); c.width = DW; c.height = DH;
        c.style.cssText = 'position:fixed;left:-9000px;top:0'; document.body.appendChild(c);
        const x = c.getContext('2d');
        setInterval(() => {
          if (sc.desk) {
            const gr = x.createLinearGradient(0, 0, DW, DH); gr.addColorStop(0, '#2b3f63'); gr.addColorStop(1, '#6d4a6b'); x.fillStyle = gr; x.fillRect(0, 0, DW, DH);
            x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, DW, Math.round(DH * 0.018));
          } else { x.fillStyle = '#000'; x.fillRect(0, 0, DW, DH); }
          const ww = W * sc.scale, wh = H * sc.scale, ox = sc.desk ? Math.min(DW - ww, DW * sc.at[0]) : 0, oy = sc.desk ? Math.min(DH - wh, DH * sc.at[1]) : 0;
          if (sc.desk) { x.fillStyle = '#3c3c3c'; x.fillRect(ox, oy - 26 * sc.scale, ww, 26 * sc.scale); }
          if (window.__img) x.drawImage(window.__img, ox, oy, ww, wh);
        }, 100);
        return c.captureStream(10);
      };
    }, [W, H, sc, !!process.env.TF_DEBUG]);
    p.on('dialog', d => d.accept('PokerTH ' + name));
    await p.goto('file://' + (process.env.TF_HTML || path.resolve(__dirname, '..', 'index.html')) + '#outils'); await p.waitForTimeout(400);
    await p.evaluate(src => window.__show(src), 'http://pth.local/' + T.frames[0].f);
    await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
    await p.click('[data-s=start]'); await p.waitForTimeout(1500);
    const st = () => p.evaluate(() => ({
      cards: [...document.querySelectorAll('.live-slot')].map(e => { const c = e.querySelector('.pc'); return c ? c.getAttribute('aria-label') : null; }),
      inp: Object.fromEntries(['pot', 'call', 'stack', 'bb'].map(f => [f, (document.querySelector('.live [data-f=' + f + ']') || {}).value])),
      pos: ((document.querySelector('[data-t=pos]') || {}).textContent || '').replace(/[()]|lue : /g, '').trim()
    }));
    const tally = { dec: 0, ok: 0, q: 0, bad: 0, ghost: 0, posOk: 0, posBad: 0, posNone: 0, potOk: 0, potTot: 0, potBad: 0, potNone: 0, callOk: 0, callBad: 0, callNone: 0, stackOk: 0, stackBad: 0, stackNone: 0, oppOk: 0, oppBad: 0, oppNone: 0, bbOk: 0, bbBad: 0, effOk: 0, effBad: 0, sitOk: 0, sitBad: 0, sitNone: 0, vposOk: 0, vposBad: 0, vposNone: 0, goneOk: 0, goneBad: 0, asked: 0, seatQ: 0, other: 0 };
    let detected = false, det = '';
    const answer = async truth => {
      for (let k = 0; k < 4; k++) {
        const tb = p.locator('.scr-teach'); if (await tb.isHidden()) return;
        const kind = await tb.getAttribute('data-kind'), at = +(await tb.getAttribute('data-at'));
        if (kind === 'card') {
          const cs = at < 2 ? truth.cards[at] : truth.board[at - 2];
          if (!cs) { tally.other++; return; }
          await p.click('.live-picker [data-c="' + id(cs) + '"]'); tally.asked++;
        } else if (kind === 'seat') { tally.seatQ++; await p.click('.scr-teach [data-s=seatin]'); }
        else { tally.other++; return; }
        await p.waitForTimeout(1200);
      }
    };
    const lines = [];
    for (const fr of T.frames) {
      await p.evaluate(src => window.__show(src), 'http://pth.local/' + fr.f);
      if (fr.kind !== 'dec') { await p.waitForTimeout(350); continue; }
      const d = truthOf[fr.f];
      if (!detected) {
        await p.waitForTimeout(800);
        await p.click('[data-z=detect]');
        for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); if (/détectée|Je ne trouve|échoué/.test(await p.textContent('.scr-msg'))) break; }
        det = (await p.textContent('.scr-msg')).replace(/\s+/g, ' ').slice(0, 220); detected = true;
        if (process.env.TF_OUT) await p.locator('.scr-view').screenshot({ path: path.join(process.env.TF_OUT, 'pth-' + name + '.png') });
      }
      const t0 = Date.now();
      while (Date.now() - t0 < HOLD) { await p.waitForTimeout(400); if (d && d.truth) await answer(d.truth); }
      if (!d || !d.truth) continue;
      const tr = d.truth, s = await st(); tally.dec++;
      const pr = await p.evaluate(() => ({ adv: window.__tfProbe || {}, opps: window.__tfOpps || null }));
      // tapis des adversaires encore en jeu (sans regarder quelle place est laquelle), tapis effectif, situation préflop
      let oppTxt = '';
      if (tr.opp) {
        const want = tr.opp.filter(o => o.in).map(o => o.stack), got = (pr.opps || []).filter(q => q.in === 1 && q.s != null).map(q => q.s), left = got.slice();
        let ok = 0; want.forEach(v => { const k = left.indexOf(v); if (k >= 0) { ok++; left.splice(k, 1); } });
        const bad = Math.min(want.length - ok, left.length);
        tally.oppOk += ok; tally.oppBad += bad; tally.oppNone += want.length - ok - bad;
        const effGot = pr.adv.eff != null ? pr.adv.eff : num(s.inp.stack);
        if (num(s.inp.bb) === tr.bb) tally.bbOk++; else tally.bbBad++;
        const bbTxt = num(s.inp.bb) === tr.bb ? '' : ' | grosse blinde ' + s.inp.bb + ' (attendu ' + tr.bb + ')';
        if (effGot === tr.eff) tally.effOk++; else tally.effBad++;
        oppTxt = ' | adversaires ' + got.join('/') + (ok === want.length && !left.length ? '' : ' (attendu ' + want.join('/') + ')') + ' | effectif ' + effGot + (effGot === tr.eff ? '' : ' (attendu ' + tr.eff + ')') + bbTxt;
        if (tr.street === 0 && tr.sit && tr.n > 2) {
          const sg = pr.adv.sit || null;
          if (!sg) tally.sitNone++; else if (sg === tr.sit) tally.sitOk++; else tally.sitBad++;
          oppTxt += ' | situation ' + (sg || '—') + (sg === tr.sit ? '' : ' (attendu ' + tr.sit + ')');
          if (process.env.TF_OPPS) oppTxt += ' [' + (pr.opps || []).map(q => (q.in === 1 ? '+' : q.in === 0 ? '-' : '?') + (q.a || '') + '@' + (q.p || '?') + (q.f ? '' : '*')).join(' ') + ']';
          if (tr.vpos && /open|shove|3bet/.test(tr.sit)) {
            const vg = pr.adv.vpos || null;
            if (!vg) tally.vposNone++; else if (vg === tr.vpos) tally.vposOk++; else tally.vposBad++;
            oppTxt += ' | relanceur ' + (vg || '—') + (vg === tr.vpos ? '' : ' (attendu ' + tr.vpos + ')');
          }
        }
      }
      // joueurs sortis : places repérées au début et vides maintenant (sur PokerTH, toujours des éliminés)
      if (tr.opp && pr.opps) {
        const want = Math.max(0, pr.opps.length - tr.opp.length), g = pr.opps.filter(q => q.g), ge = g.filter(q => q.g === 'elim').length;
        if (want || g.length) {
          const good = g.length === want && ge === want;
          if (good) tally.goneOk++; else tally.goneBad++;
          oppTxt += ' | sortis ' + (g.map(q => q.g).join('/') || '—') + (good ? '' : ' (attendu ' + want + ' éliminé' + (want > 1 ? 's' : '') + ')');
        }
      }
      // tes deux cartes, dans n'importe quel ordre
      const hc = s.cards[0] === label(tr.cards[1]) && s.cards[1] === label(tr.cards[0]) ? [tr.cards[1], tr.cards[0]] : tr.cards;
      const want = hc.concat(tr.board), got = s.cards.slice(0, 7);
      const res = want.map((c, i) => !got[i] ? 'q' : got[i] === label(c) ? 'ok' : 'bad');
      res.forEach(r => tally[r]++);
      const ghosts = got.slice(2 + tr.board.length).filter(Boolean); if (ghosts.length) tally.ghost++;
      const wp = POSFR[tr.pos], gp = s.pos || null;
      if (!gp) tally.posNone++; else if (gp === wp) tally.posOk++; else tally.posBad++;
      const pot = num(s.inp.pot), call = num(s.inp.call), stack = num(s.inp.stack);
      if (pot == null) tally.potNone++; else if (pot === tr.pot) tally.potOk++; else if (pot === tr.potTotal && tr.potTotal !== tr.pot) tally.potTot++; else tally.potBad++;
      if (call == null) tally.callNone++; else if (call === tr.call) tally.callOk++; else tally.callBad++;
      if (stack == null) tally.stackNone++; else if (stack === tr.stack) tally.stackOk++; else tally.stackBad++;
      const cardTxt = want.map((c, i) => res[i] === 'ok' ? c : res[i] === 'q' ? c + '?' : c + '✗(' + got[i] + ')').join(' ');
      const bad = res.some(r => r !== 'ok') || ghosts.length || gp !== wp || pot !== tr.pot || call !== tr.call || stack !== tr.stack;
      if (bad && process.env.TF_DIAG && (tally.diag = (tally.diag || 0) + 1) <= +process.env.TF_DIAG) {
        const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.click('[data-s=diag]')]);
        if (dl) await dl.saveAs(path.join(process.env.TF_OUT || SP, 'diag-pth-' + name + '-' + fr.f.replace('.jpg', '.png')));
      }
      lines.push((bad ? '  ✗ ' : '    ') + fr.f + ' main ' + fr.hand + ' ' + ['préflop', 'flop', 'turn', 'river'][tr.street] + ' | ' + cardTxt + (ghosts.length ? ' | fantômes ' + ghosts.join('/') : '') +
        ' | position ' + (gp || '—') + (gp === wp ? '' : ' (attendu ' + wp + ')') + ' | pot ' + pot + (pot === tr.pot ? '' : ' (attendu ' + tr.pot + ')') + ' | à payer ' + call + (call === tr.call ? '' : ' (attendu ' + tr.call + ')') + ' | tapis ' + stack + (stack === tr.stack ? '' : ' (attendu ' + tr.stack + ')') + oppTxt);
    }
    if (process.env.TF_DEBUG) (await p.evaluate(() => window.__tfDebug || [])).filter(e => new RegExp(process.env.TF_DEBUG).test(e.why)).forEach(e => console.log('   dbg', JSON.stringify(e).slice(0, +(process.env.TF_DEBUG_LEN || 400))));
    const c = T.cfg, st2 = c.style || {};
    console.log('[' + name + '] ' + c.players + ' joueurs, ' + W + '×' + H + ', ' + (st2.lang === 'fr' ? 'français' : 'anglais') + ', cartes ' + (st2.deck ? st2.deck.split('/')[0] : 'intégrées') + ', table ' + (st2.table ? st2.table.split('/')[0] : 'verte') + ' | écran : ' + sc.name);
    console.log('   détection : ' + det);
    if (!process.env.TF_QUIET) lines.forEach(l => console.log(l)); else lines.filter(l => l.startsWith('  ✗')).forEach(l => console.log(l));
    console.log('   bilan ' + name + ' : décisions ' + tally.dec + ' | cartes justes ' + tally.ok + ', manquantes ' + tally.q + ', FAUSSES ' + tally.bad + ', fantômes ' + tally.ghost + ' | questions posées ' + tally.asked + ' (sièges ' + tally.seatQ + ', autres ' + tally.other + ')' +
      ' | position juste ' + tally.posOk + ', fausse ' + tally.posBad + ', absente ' + tally.posNone +
      ' | pot juste ' + tally.potOk + ', sans les mises ' + tally.potTot + ', faux ' + tally.potBad + ', absent ' + tally.potNone +
      ' | à payer juste ' + tally.callOk + ', faux ' + tally.callBad + ', absent ' + tally.callNone +
      ' | tapis juste ' + tally.stackOk + ', faux ' + tally.stackBad + ', absent ' + tally.stackNone +
      ' | tapis adverses juste ' + tally.oppOk + ', faux ' + tally.oppBad + ', absent ' + tally.oppNone + ' | tapis effectif juste ' + tally.effOk + ', faux ' + tally.effBad + ' | grosse blinde juste ' + tally.bbOk + ', fausse ' + tally.bbBad +
      ' | situation juste ' + tally.sitOk + ', fausse ' + tally.sitBad + ', absente ' + tally.sitNone + ' | relanceur juste ' + tally.vposOk + ', faux ' + tally.vposBad + ', absent ' + tally.vposNone + ' | sortis juste ' + tally.goneOk + ', faux ' + tally.goneBad + ' | erreurs ' + errs.length + (errs.length ? ' → ' + [...new Set(errs)].slice(0, 2).join(' / ') : ''));
    all.push([name, tally]);
    await ctx.close();
  }
  const S = k => all.reduce((a, [, t]) => a + t[k], 0);
  console.log('bilan total : ' + all.length + ' sessions, décisions ' + S('dec') + ' | cartes justes ' + S('ok') + ', manquantes ' + S('q') + ', FAUSSES ' + S('bad') + ', fantômes ' + S('ghost') + ' | questions ' + S('asked') +
    ' | position ' + S('posOk') + '/' + S('posBad') + '/' + S('posNone') + ' | pot ' + S('potOk') + '/' + S('potTot') + '/' + S('potBad') + '/' + S('potNone') + ' | à payer ' + S('callOk') + '/' + S('callBad') + '/' + S('callNone') + ' | tapis ' + S('stackOk') + '/' + S('stackBad') + '/' + S('stackNone') + ' | tapis adverses ' + S('oppOk') + '/' + S('oppBad') + '/' + S('oppNone') + ' | effectif ' + S('effOk') + '/' + S('effBad') + ' | grosse blinde ' + S('bbOk') + '/' + S('bbBad') + ' | situation ' + S('sitOk') + '/' + S('sitBad') + '/' + S('sitNone') + ' | relanceur ' + S('vposOk') + '/' + S('vposBad') + '/' + S('vposNone') + ' (juste/faux/absent) | sortis ' + S('goneOk') + '/' + S('goneBad'));
  await b.close();
})();
