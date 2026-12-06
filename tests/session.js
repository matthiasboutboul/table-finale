// Session de plusieurs mains : le bouton fait le tour de la table, tes cartes changent à chaque main,
// tu te couches parfois (cartes retirées ou assombries). Tapis en dégradé avec un léger grain, table en perspective
// (le bouton est plus petit au fond de la table), mises en jetons devant les joueurs.
// Pour chaque main : cartes lues (justes, question ou fausses) et position lue.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = (process.env.TF_ASSETS || __dirname) + '/ocr/node_modules/';
const CASES = {
  six: { seats: 5, shape: 'oval', felt: ['#2f8a55', '#0f3d24'], persp: 0.7, chips: true, lang: 'fr' },
  // distribution animée (tes cartes arrivent de dos puis se retournent) et cartes soulevées quand c'est à toi
  six_anime: { seats: 5, shape: 'oval', felt: ['#2f8a55', '#0f3d24'], persp: 0.7, chips: true, lang: 'fr', anim: true, raise: true },
  neuf_anime: { seats: 8, shape: 'rect', felt: ['#2a5f9a', '#0d2340'], persp: 0.7, chips: true, lang: 'en', anim: true, raise: true, dealer: 'red' },
  neuf: { seats: 8, shape: 'rect', felt: ['#2a5f9a', '#0d2340'], persp: 0.7, chips: true, lang: 'en' },
  six_plat: { seats: 5, shape: 'oval', felt: ['#1d6b3f', '#1d6b3f'], persp: 1, chips: false, lang: 'fr' },
  neuf_gris: { seats: 8, shape: 'oval', felt: ['#4a4e55', '#1c1e22'], persp: 0.75, chips: true, lang: 'fr', dealer: 'grey' },
  // un joueur absent pendant la détection (pas de place repérée pour lui) montre une carte en petit quand tu es couché
  six_montre: { seats: 5, shape: 'oval', felt: ['#2f8a55', '#0f3d24'], persp: 0.7, chips: true, lang: 'fr', away: 0 },
  // figures dessinées (Valet, Dame, Roi : portrait en couleur sur presque toute la face), cartes côte à côte ou serrées
  six_figures: { seats: 5, shape: 'oval', felt: ['#2f8a55', '#0f3d24'], persp: 0.7, chips: true, lang: 'fr', faces: true },
  neuf_figures: { seats: 8, shape: 'rect', felt: ['#2a5f9a', '#0d2340'], persp: 0.7, chips: true, lang: 'en', faces: true, step: 44, anim: true, raise: true },
  six_rouge: { seats: 5, shape: 'rect', felt: ['#8a2a34', '#3a0c12'], persp: 0.7, chips: true, lang: 'en', dealer: 'red', backs: '#2a4fd0' }
};
const NAME = process.argv[2] || 'six', C = Object.assign({}, CASES[NAME], JSON.parse(process.env.TF_OPT || '{}')), HANDS = +(process.argv[3] || (C.seats + 3));
// mains distribuées (les mêmes à chaque essai)
const DECK = [['Js', '9h'], ['Ad', '7c'], ['Qh', 'Qs'], ['5d', '4d'], ['Kc', 'Th'], ['8s', '2h'], ['Ah', 'Ks'], ['6c', '6h'], ['Td', '3s'], ['Jh', 'Jc'], ['9c', '8d'], ['As', '2c']];
const FLOP = [['Ks', 'Qd', '4c'], ['7h', '7s', '2d'], ['Ac', '9d', '5s'], ['Jd', 'Tc', '3h'], ['8h', '6s', '2s'], ['Kd', '5c', '4h'], ['Qc', 'Jd', '9s'], ['3c', '3d', 'Ts'], ['Ah', '8c', '6d'], ['Kh', '9h', '2c'], ['Tc', '7d', '4s'], ['Qd', '5h', '5c']];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 900, height: 1900 } });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => {
    const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
    const m = /^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(u), file = m && NM + m[1] + '/' + m[2];
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Access-Control-Allow-Origin': '*' } });
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ').replace(/\s+/g, ' ').slice(0, 160)));
  p.on('dialog', d => d.accept('Session ' + NAME));
  // TF_NOBACK : table sans couleur de dos connue (sièges entourés à la main), les questions « a-t-il des cartes ? » sont posées
  if (process.env.TF_NOBACK) await p.addInitScript(() => { window.__tfNoBack = 1; });
  await p.addInitScript(C => {
    window.__tfDebug = [];
    window.__t = { hero: ['Js', '9h'], board: [], pot: 30, call: 20, stack: 1460, bb: 20, btn: 1, backs: [], bets: {}, heroDim: false };
    navigator.mediaDevices.getDisplayMedia = async () => {
      // image partagée : définition C.res (dessin fait en 1280×800 puis mis à l'échelle), flou C.blur
      const RES = C.res || [1280, 800], c = document.createElement('canvas'); c.width = RES[0]; c.height = RES[1];
      c.style.cssText = 'position:fixed;left:-3000px;top:0'; document.body.appendChild(c); window.__tc = c;
      const c0 = RES[0] === 1280 && RES[1] === 800 && !C.blur ? c : document.createElement('canvas'); c0.width = 1280; c0.height = 800;
      const x = c0.getContext('2d'), ox = c.getContext('2d');
      // grain fixe du tapis (bruit léger), calculé une fois
      const grain = document.createElement('canvas'); grain.width = 1280; grain.height = 800;
      { const g = grain.getContext('2d'), im = g.createImageData(1280, 800); let s = 7;
        for (let i = 0; i < im.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = s % 2 ? 255 : 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = (s >> 8) % 14; }
        g.putImageData(im, 0, 0); }
      const SY = { s: '♠', h: '♥', d: '♦', c: '♣' }, RED = { h: 1, d: 1 };
      // jeu « 4 couleurs » (C.four), police de la valeur (C.font), taille des cartes (C.cs)
      const INK = C.four ? { s: '#151515', h: '#cc1f2b', d: '#1f4fd0', c: '#1d8a3a' } : { s: '#151515', h: '#cc1f2b', d: '#cc1f2b', c: '#151515' }, FONT = C.font || 'sans-serif', CS = C.cs || 1;
      const card = (str, X, Y, dim) => {
        x.fillStyle = '#fafafa'; x.beginPath(); x.roundRect(X, Y, 64, 92, 6); x.fill();
        x.fillStyle = INK[str[1]]; x.textAlign = 'center';
        const rk = str[0] === 'T' ? '10' : str[0];
        x.font = 'bold 20px ' + FONT; x.fillText(rk, X + 12, Y + 21); x.font = '16px sans-serif'; x.fillText(SY[str[1]], X + 12, Y + 39);
        if (C.faces && 'JQK'.includes(str[0])) {
          // figure : un portrait en couleur occupe presque toute la face, seul le coin reste blanc
          const ink = INK[str[1]], px0 = X + 18, py0 = Y + 5, pw = 42, ph = 82;
          x.fillStyle = '#e8b830'; x.fillRect(px0, py0, pw, ph);
          [[0, 1], [1, -1]].forEach(([k, d]) => {
            x.save(); x.translate(px0 + pw / 2, py0 + ph / 2); x.scale(d, d);
            x.fillStyle = '#c8202a'; x.fillRect(-21, 4, 24, 37); x.fillStyle = '#2050b0'; x.fillRect(3, 4, 18, 37);
            x.fillStyle = '#1a1a1a'; x.fillRect(-9, -40, 18, 9); x.fillStyle = '#f0d4b0'; x.fillRect(-7, -31, 14, 16);
            x.fillStyle = '#2a9a50'; x.fillRect(-13, -15, 26, 19); x.fillStyle = ink; x.font = '12px sans-serif'; x.textAlign = 'center'; x.fillText(SY[str[1]], -13, -27);
            x.restore();
          });
          x.strokeStyle = '#333'; x.lineWidth = 1.5; x.strokeRect(px0, py0, pw, ph); x.lineWidth = 1; x.textAlign = 'center';
        } else { x.font = '40px sans-serif'; x.fillText(SY[str[1]], X + 38, Y + 66); }
        x.textAlign = 'left';
        if (dim) { x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.roundRect(X, Y, 64, 92, 6); x.fill(); }
      };
      // carte à la taille C.cs, coin haut gauche en (X, Y), penchée de rot degrés autour de son pied
      const cardAt = (str, X, Y, dim, rot) => {
        x.save(); x.translate(X, Y);
        if (rot) { x.translate(32 * CS, 92 * CS); x.rotate(rot * Math.PI / 180); x.translate(-32 * CS, -92 * CS); }
        x.scale(CS, CS); card(str, 0, 0, dim); x.restore();
      };
      const N = C.seats, SEATS = [], BTNS = [], BETS = [];
      for (let k = 1; k <= N; k++) {
        const a = (90 + k * 360 / (N + 1)) * Math.PI / 180, sx = 640 + 470 * Math.cos(a), sy = 380 + 225 * Math.sin(a);
        SEATS.push([Math.round(sx - 34), Math.round(sy - 23)]);
        BTNS.push([Math.round(640 + 360 * Math.cos(a) + 28 * Math.sin(a)), Math.round(380 + 150 * Math.sin(a))]);
        BETS.push([Math.round(640 + 330 * Math.cos(a) - 30 * Math.sin(a)), Math.round(380 + 135 * Math.sin(a))]);
      }
      BTNS.push([745, 610]); BETS.push([560, 520]);
      window.__t.backs = SEATS.map((_, i) => (i === C.away ? 0 : 1)); window.__t.heroBtn = N; window.__t.nSeats = N; window.__t.seatsPx = SEATS;
      // perspective : 1 en bas de la table, C.persp au fond
      const sc = y => C.persp + (1 - C.persp) * Math.max(0, Math.min(1, (y - 140) / 470));
      const chip = (cx, cy, r, col) => {
        x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
        x.strokeStyle = '#fff'; x.lineWidth = r * 0.35; x.setLineDash([r * 0.5, r * 0.55]); x.beginPath(); x.arc(cx, cy, r * 0.8, 0, 7); x.stroke(); x.setLineDash([]);
        x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r * 0.55, 0, 7); x.fill(); x.lineWidth = 1;
      };
      setInterval(() => {
        const t = window.__t;
        x.fillStyle = '#121418'; x.fillRect(0, 0, 1280, 800);
        const gr = x.createRadialGradient(640, 360, 40, 640, 380, 560); gr.addColorStop(0, C.felt[0]); gr.addColorStop(1, C.felt[1]);
        x.fillStyle = gr; x.beginPath();
        if (C.shape === 'oval') x.ellipse(640, 380, 540, 280, 0, 0, 7); else x.roundRect(110, 110, 1060, 540, 40);
        x.fill();
        x.save(); x.clip(); x.drawImage(grain, 0, 0); x.restore();
        // rebord de la table
        x.strokeStyle = '#3a2a1a'; x.lineWidth = 14; x.beginPath();
        if (C.shape === 'oval') x.ellipse(640, 380, 547, 287, 0, 0, 7); else x.roundRect(103, 103, 1074, 554, 46);
        x.stroke(); x.lineWidth = 1;
        x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif';
        x.fillText((C.lang === 'en' ? 'Blinds ' : 'Blindes ') + t.bb / 2 + '/' + t.bb, 40, 40);
        x.fillText((C.lang === 'en' ? 'Pot: ' : 'Pot : ') + t.pot, 580, 470);
        SEATS.forEach(([sx, sy], i) => {
          // un adversaire montre ses cartes en petit, serrées l'une sur l'autre, à côté de sa place
          if (t.small && t.small.seat === i) { x.save(); x.translate(sx - 50, sy + 2); x.scale(0.42, 0.42); card(t.small.cards[0], 0, 0); card(t.small.cards[1], 26, 0); x.restore(); }
          if (t.backs[i]) [sx, sx + 36].forEach(bx0 => { x.fillStyle = C.backs || '#9c1c2a'; x.fillRect(bx0, sy, 32, 46); x.strokeStyle = '#e8d8d8'; x.strokeRect(bx0 + 2, sy + 2, 28, 42); });
          x.fillStyle = '#ddd'; x.font = '16px sans-serif'; x.fillText(['Dana', 'Dodo', 'Eddy', 'Ada', 'Lou', 'Doris', 'Bob', 'Didi'][i], sx + 8, sy - 8);
          x.fillStyle = '#20242c'; x.fillRect(sx - 6, sy + 50, 82, 22); x.fillStyle = '#f0d070'; x.font = 'bold 15px sans-serif'; x.fillText(String(1180 + 135 * i), sx + 8, sy + 66);
        });
        // mises : petite pile de jetons et montant
        if (C.chips) Object.entries(t.bets || {}).forEach(([k, v]) => {
          const [cx, cy] = BETS[+k], s = sc(cy), cols = ['#c0392b', '#2350d8', '#1d8a3a', '#222', '#f4f4f4'];
          for (let j = 0; j < 3; j++) chip(cx, cy - j * 3 * s, 10 * s, cols[(+k + j) % cols.length]);
          x.fillStyle = '#fff'; x.font = Math.round(14 * s) + 'px sans-serif'; x.fillText(String(v), cx + 14 * s, cy + 5 * s);
        });
        // bouton du donneur, plus petit au fond de la table
        { const [bx, by] = BTNS[t.btn], s = sc(by), r = 13 * s;
          if (C.dealer === 'grey') { x.fillStyle = 'rgba(205,215,210,0.62)'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.fillStyle = '#1a2a22'; }
          else if (C.dealer === 'gold') { x.fillStyle = '#e0b84a'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.fillStyle = '#3a2a10'; }
          else if (C.dealer === 'red') { x.fillStyle = '#c8202a'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.fillStyle = '#fff'; }
          else { x.fillStyle = '#f4f4f4'; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.strokeStyle = '#999'; x.stroke(); x.fillStyle = '#000'; }
          x.font = 'bold ' + Math.round(15 * s) + 'px sans-serif'; x.textAlign = 'center'; x.fillText('D', bx, by + 5 * s); x.textAlign = 'left'; }
        t.board.forEach((s, i) => cardAt(s, 640 - 32 * CS + 74 * CS * (i - 2), 376 - 46 * CS));
        if (t.hero) [0, 1].forEach(i => {
          const st = (C.step || 72) * CS, X = 640 - st / 2 - 32 * CS + st * i, Y = 601 - 46 * CS - (C.raise && t.myTurn ? 12 : 0), pr = C.anim && t.dealAt ? (performance.now() - t.dealAt - i * 250) / 900 : 1;
          if (pr >= 1) return cardAt(t.hero[i], X, Y, t.heroDim, C.fan ? (i ? C.fan : -C.fan) : 0);
          if (pr < 0) return;
          // distribution : la carte part du centre de dos, grandit en venant vers toi, puis se retourne
          const m = Math.min(1, pr / 0.6), cx = 640 + (X + 32 * CS - 640) * m, cy = 300 + (Y + 46 * CS - 300) * m, k = (0.5 + 0.5 * m) * CS;
          const fl = pr < 0.6 ? 1 : Math.cos((pr - 0.6) / 0.4 * Math.PI), face = fl < 0;
          x.save(); x.translate(cx, cy); x.scale(k * Math.max(0.05, Math.abs(fl)), k); x.translate(-32, -46);
          if (face) card(t.hero[i], 0, 0); else { x.fillStyle = '#9c1c2a'; x.beginPath(); x.roundRect(0, 0, 64, 92, 6); x.fill(); x.strokeStyle = '#e8d8d8'; x.lineWidth = 3; x.strokeRect(5, 5, 54, 82); x.lineWidth = 1; }
          x.restore();
        });
        x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.fillText(String(t.stack), 600, 675);
        x.fillStyle = '#2350d8'; x.fillRect(540, 700, 220, 50); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif';
        x.fillText(t.call ? (C.lang === 'en' ? 'Call ' : 'Suivre ') + t.call : (C.lang === 'en' ? 'Check' : 'Parole'), 575, 732);
        if (c0 !== c) { ox.filter = C.blur ? 'blur(' + C.blur + 'px)' : 'none'; ox.drawImage(c0, 0, 0, RES[0], RES[1]); ox.filter = 'none'; }
      }, 100);
      return c.captureStream(10);
    };
  }, C);
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
  await p.click('[data-s=start]'); await p.waitForTimeout(1200);
  await p.click('[data-z=detect]');
  const tDet = Date.now();
  while (Date.now() - tDet < 9000) { await p.waitForTimeout(250); if (/détectée|Je ne trouve|échoué/.test(await p.textContent('.scr-msg'))) break; }
  console.log('[' + NAME + '] détection :', (await p.textContent('.scr-msg')).slice(0, 200));
  if (process.env.TF_OUT) await p.locator('.scr-view').screenshot({ path: path.join(process.env.TF_OUT, 'session-' + NAME + '.png') });
  const FR = { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }, RK = { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet', T: '10' };
  const label = s => (RK[s[0]] || s[0]) + ' de ' + FR[s[1]];
  const st = () => p.evaluate(() => ({ cards: [...document.querySelectorAll('.live-slot')].map(e => { const c = e.querySelector('.pc'); return c ? c.getAttribute('aria-label') : null; }), tags: ((document.querySelector('[data-t=pos]') || {}).textContent || ''), opp: ((document.querySelector('[data-t=opp]') || {}).textContent || '') }));
  const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
  const POS = { 0: 'Bouton', 1: 'SB', 2: 'BB' };
  const n = C.seats + 1, effPos = b => ['BB', 'SB', 'Bouton', 'Cutoff', 'Hijack', 'UTG'][Math.min(5, b)];
  const want = btnSeat => { const k = (n - btnSeat) % n; return k < 3 ? POS[k] : effPos(n - 1 - k + 3); };
  const tally = { ok: 0, q: 0, bad: 0, posOk: 0, posBad: 0, posNone: 0, ghost: 0, asked: 0 };
  // réponse à une question ouverte, comme le ferait le joueur
  const answer = async () => {
    let asked = 0;
    for (let k = 0; k < 3; k++) {
      if (await p.locator('.scr-teach').isHidden()) break;
      const at = +(await p.getAttribute('.scr-teach', 'data-at')), t = await p.evaluate(() => window.__t);
      if ((await p.getAttribute('.scr-teach', 'data-kind')) === 'seat') {
        // le siège de la table dessinée le plus proche de la zone lue : ses cartes sont-elles posées ?
        const z = await p.evaluate(at => { const m = JSON.parse(localStorage['table-finale-ecran'] || '{}'), q = m.profiles && m.profiles[m.cur], a = q && ((q.auto && q.auto.seats) || q.seats); return a && a[at]; }, at);
        let j = -1, bd = 1e9; if (z) t.seatsPx.forEach((s, k) => { const d = Math.hypot(s[0] + 34 - (z[0] + z[2] / 2) * 1280, s[1] + 23 - (z[1] + z[3] / 2) * 800); if (d < bd) { bd = d; j = k; } });
        await p.click('.scr-teach [data-s=' + (j >= 0 && t.backs[j] ? 'seatin' : 'seatout') + ']'); tally.seatQ = (tally.seatQ || 0) + 1; await p.waitForTimeout(800); continue;
      }
      const cs = at < 2 ? (t.hero || [])[at] : t.board[at - 2]; if (!cs) break;
      await p.click('.live-picker [data-c="' + id(cs) + '"]'); asked++; await p.waitForTimeout(1500);
    }
    return asked;
  };
  const judge = (got, truth, what) => {
    const g = got.slice(0, truth.length);
    const res = truth.map((s, i) => !g[i] ? 'q' : g[i] === label(s) ? 'ok' : 'bad');
    res.forEach(r => tally[r]++);
    return what + ' ' + truth.map((s, i) => res[i] === 'ok' ? s : res[i] === 'q' ? s + '?' : s + '✗(' + g[i] + ')').join(' ');
  };
  let btnSeat = 1; // 0 = toi, 1..n-1 = sièges dans le sens des aiguilles d'une montre
  for (let h = 0; h < HANDS; h++) {
    const hero = DECK[h % DECK.length], flop = FLOP[h % FLOP.length], fold = h % 3 === 2 ? 'dim' : h % 3 === 1 ? 'gone' : null;
    const bIdx = btnSeat === 0 ? n - 1 : btnSeat - 1;
    if (h > 0) {
      // entre deux mains : tout est ramassé
      await p.evaluate(() => Object.assign(window.__t, { hero: null, board: [], bets: {}, backs: window.__t.backs.map(() => 0), heroDim: false, small: null }));
      await p.waitForTimeout(1500);
    }
    // nouvelle main : blindes posées devant SB et BB
    const sbI = (btnSeat + 1) % n, bbI = (btnSeat + 2) % n, bi = s => (s === 0 ? n - 1 : s - 1);
    await p.evaluate(([hero, bIdx, sb, bb]) => Object.assign(window.__t, { hero, board: [], pot: 30, call: 20, btn: bIdx, backs: window.__t.backs.map(() => 1), bets: { [sb]: 10, [bb]: 20 }, heroDim: false, dealAt: performance.now(), myTurn: false }), [hero, bIdx, bi(sbI), bi(bbI)]);
    // c'est à toi de parler un peu plus tard : sur certaines tables, tes cartes se soulèvent
    await p.waitForTimeout(2500); await p.evaluate(() => { window.__t.myTurn = true; });
    await p.waitForTimeout(4500);
    let s = await st(); const q1 = await answer(); if (q1) s = await st(); tally.asked += q1;
    const seatsOk = (s, t) => { if (!process.env.TF_NOBACK) return ''; const g = (/lus : (\d+)/.exec(s.opp) || [])[1], w = t.backs.filter(Boolean).length; if (g == null) tally.oppNone = (tally.oppNone || 0) + 1; else if (+g === w) tally.oppOk = (tally.oppOk || 0) + 1; else tally.oppBad = (tally.oppBad || 0) + 1; return +g === w ? '' : ' | adversaires lus ' + (g == null ? '—' : g) + ' (attendu ' + w + ')'; };
    const sp = seatsOk(s, await p.evaluate(() => window.__t));
    const pre = judge(s.cards, hero, 'préflop') + sp, wp = want(btnSeat), gp = (/lue : (.*)\)/.exec(s.tags) || [])[1];
    if (!gp) tally.posNone++; else if (gp === wp || (wp === 'SB' && gp === 'SB') || (wp === 'BB' && gp === 'BB')) tally.posOk++; else tally.posBad++;
    // flop : deux adversaires se couchent
    await p.evaluate(flop => { const t = window.__t; t.myTurn = false; t.board = flop; t.pot = 90; t.call = 40; t.bets = {}; t.backs = t.backs.map((v, i) => (i % 3 === 1 ? 0 : v)); }, flop);
    await p.waitForTimeout(6000);
    let s2 = await st(); const q2 = await answer(); if (q2) s2 = await st(); tally.asked += q2;
    const fl = judge(s2.cards, hero.concat(flop), 'flop') + seatsOk(s2, await p.evaluate(() => window.__t));
    // tu te couches : cartes retirées ou assombries
    let gh = '', moved = '';
    const zone0 = await p.evaluate(() => { const m = JSON.parse(localStorage['table-finale-ecran'] || '{}'), a = m.profiles && m.profiles[m.cur] && m.profiles[m.cur].auto; return a && a.cards[0] ? a.cards[0].map(v => +v.toFixed(3)).join(',') : ''; });
    if (fold) {
      await p.evaluate(([fold, away]) => { const t = window.__t; if (fold === 'gone') { t.hero = null; if (away != null) { t.small = { seat: away, cards: ['4h', 'Kc'] }; t.backs[away] = 0; } } else t.heroDim = true; }, [fold, C.away]);
      for (let k = 0; k < (C.away != null ? 6 : 3); k++) {
        await p.waitForTimeout(1000);
        const c = (await st()).cards.slice(0, 2).filter(Boolean); if (c.some(l => !hero.map(label).includes(l))) gh = c.join('/');
        // tes zones de cartes déplacées ailleurs (sur la carte montrée par un adversaire)
        const z = await p.evaluate(() => { const m = JSON.parse(localStorage['table-finale-ecran'] || '{}'), a = m.profiles && m.profiles[m.cur] && m.profiles[m.cur].auto; return a && a.cards[0] ? a.cards[0].map(v => +v.toFixed(3)).join(',') : ''; });
        if (zone0 && z && z !== zone0) moved = z;
      }
      if (gh) tally.ghost++;
      if (moved) { tally.moved = (tally.moved || 0) + 1; gh += ' (zones déplacées : ' + zone0 + ' → ' + moved + ')'; }
    }
    console.log('   main ' + (h + 1) + ' | bouton ' + (btnSeat === 0 ? 'toi' : 'siège ' + btnSeat) + ' | position ' + (gp || '—') + (gp === wp ? '' : ' (attendu ' + wp + ')') + ' | ' + pre + ' | ' + fl + (fold ? ' | couché (' + fold + ')' + (gh ? ' → cartes fantômes ' + gh : '') : ''));
    btnSeat = (btnSeat + 1) % n; // le bouton passe au joueur suivant, dans le sens des aiguilles d'une montre
  }
  if (process.env.TF_DEBUG) (await p.evaluate(() => window.__tfDebug || [])).filter(e => new RegExp(process.env.TF_DEBUG).test(e.why)).forEach(e => console.log('   dbg', JSON.stringify(e).slice(0, +(process.env.TF_DEBUG_LEN || 400))));
  console.log('   bilan ' + NAME + ' : cartes justes ' + tally.ok + ', questions ' + tally.q + ', FAUSSES ' + tally.bad + ' | questions posées ' + tally.asked + (process.env.TF_NOBACK ? ' | questions sièges ' + (tally.seatQ || 0) + ' | adversaires lus juste ' + (tally.oppOk || 0) + ', faux ' + (tally.oppBad || 0) + ', absent ' + (tally.oppNone || 0) : '') + ' | position juste ' + tally.posOk + ', fausse ' + tally.posBad + ', absente ' + tally.posNone + ' | fantômes ' + tally.ghost + ' | zones déplacées ' + (tally.moved || 0) + ' | erreurs ' + errs.length + (errs.length ? ' → ' + [...new Set(errs)].slice(0, 2).join(' / ') : ''));
  await b.close();
})();
