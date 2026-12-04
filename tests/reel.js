// Vraie capture d'écran (Poker Master, fournie par l'utilisateur, non publiée : ref.webp dans TF_ASSETS)
// placée dans des écrans réalistes : onglet Retina, écran entier Retina ou 1080p avec d'autres fenêtres, petite fenêtre,
// puis trois mains où le bouton et les pastilles de blindes (PB / GB) changent de joueur.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), SP = (process.env.TF_ASSETS || __dirname) + '/';
const NM = SP + 'ocr/node_modules/';
const SCEN = {
  onglet_retina: { W: 2000, H: 1416, scale: 1, ox: 0, oy: 0, desk: false },
  ecran_retina: { W: 2880, H: 1800, scale: 0.9, ox: 560, oy: 330, desk: true },
  ecran_1080: { W: 1920, H: 1080, scale: 0.6, ox: 420, oy: 150, desk: true },
  petite_fenetre: { W: 1440, H: 900, scale: 0.38, ox: 60, oy: 330, desk: true },
  fond_uni_cote: { W: 2560, H: 1600, scale: 0.55, ox: 1380, oy: 300, desk: true, wall: '#2f6fd6', other: false },
  sans_bouton_D: { W: 1200, H: 900, scale: 0.5, ox: 40, oy: 70, desk: false, noD: true }
};
const only = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ref = 'data:image/webp;base64,' + fs.readFileSync(SP + 'ref.webp').toString('base64');
  const summary = [];
  for (const [name, sc] of Object.entries(SCEN)) {
    if (only && only !== name) continue;
    const ctx = await b.newContext({ viewport: { width: 760, height: 1900 } });
    await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => {
      const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
      const m = /^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(u), file = m && NM + m[1] + '/' + m[2];
      if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(([ref, sc]) => {
      window.__cfg = Object.assign({ hand: 1 }, sc);
      if (sc.debug) window.__tfDebug = [];
      navigator.mediaDevices.getDisplayMedia = async () => {
        const img = new Image(); img.src = ref; await img.decode();
        const k = window.__cfg;
        const c = document.createElement('canvas'); c.width = k.W; c.height = k.H;
        c.style.cssText = 'position:fixed;left:-9000px;top:0'; document.body.appendChild(c);
        const x = c.getContext('2d');
        const off = document.createElement('canvas'); off.width = 2000; off.height = 1416; const o = off.getContext('2d');
        // pastilles : centre et rayon mesurés sur la capture ; places possibles à côté de chaque nom
        const BADGE = { D: [1350, 385, 18], PB: [1111, 925, 17], GB: [688, 385, 17] };
        const SPOT = { toi: [1111, 925], chloe: [688, 385], farid: [1035, 385], boris: [1350, 385] };
        const BG = { toi: '#14562e', chloe: '#113025', farid: '#16472d', boris: '#14462c' };
        const START = { D: 'boris', PB: 'toi', GB: 'chloe' };
        const HANDS = { 1: { D: 'boris', PB: 'toi', GB: 'chloe' }, 2: { D: 'toi', PB: 'chloe', GB: 'farid' }, 3: { D: 'chloe', PB: 'farid', GB: 'boris' } };
        o.drawImage(img, 0, 0);
        const disc = {};
        Object.entries(BADGE).forEach(([n, [cx, cy, r]]) => {
          const d = document.createElement('canvas'); d.width = d.height = r * 2 + 2; const g = d.getContext('2d');
          g.beginPath(); g.arc(r + 1, r + 1, r + 0.5, 0, Math.PI * 2); g.clip(); g.drawImage(img, cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2, 0, 0, r * 2 + 2, r * 2 + 2);
          disc[n] = d;
        });
        setInterval(() => {
          o.drawImage(img, 0, 0);
          // dos de cartes chez Farid et Boris : tout le monde a encore ses cartes
          o.drawImage(img, 590, 410, 120, 80, 590 + 333, 410, 120, 80); o.drawImage(img, 590, 410, 120, 80, 590 + 666, 410, 120, 80);
          Object.entries(START).forEach(([n, spot]) => { const [cx, cy] = SPOT[spot]; o.fillStyle = BG[spot]; o.beginPath(); o.arc(cx, cy, BADGE[n][2] + 3, 0, Math.PI * 2); o.fill(); });
          Object.entries(HANDS[k.hand]).forEach(([n, spot]) => { if (n === 'D' && k.noD) return; const [cx, cy] = SPOT[spot], r = BADGE[n][2]; o.drawImage(disc[n], cx - r - 1, cy - r - 1); });
          if (k.desk) {
            const gr = x.createLinearGradient(0, 0, k.W, k.H); gr.addColorStop(0, '#3a4d7a'); gr.addColorStop(1, '#a35f7c'); x.fillStyle = k.wall || gr; x.fillRect(0, 0, k.W, k.H);
            x.fillStyle = '#ececec'; x.fillRect(0, 0, k.W, k.H * 0.016);
            // une autre fenêtre ouverte à côté (texte, tableau)
            if (k.other !== false) {
            x.fillStyle = '#fff'; x.fillRect(k.W * 0.02, k.H * 0.08, k.ox - k.W * 0.04 > 200 ? k.ox - k.W * 0.04 : k.W * 0.25, k.H * 0.7);
            x.fillStyle = '#333'; x.font = Math.round(k.H * 0.014) + 'px sans-serif';
            for (let i = 0; i < 24; i++) x.fillText('Ligne de texte ' + (i + 1) + ' : 1 500 · 20 / 40 · Pot', k.W * 0.03, k.H * (0.11 + i * 0.026));
            }
          } else { x.fillStyle = '#202124'; x.fillRect(0, 0, k.W, k.H); }
          if (k.oy > 30) { x.fillStyle = '#35363a'; x.fillRect(k.ox, k.oy - 60 * k.scale - 8, 2000 * k.scale, 60 * k.scale + 8); }
          x.drawImage(off, k.ox, k.oy, 2000 * k.scale, 1416 * k.scale);
        }, 100);
        return c.captureStream(10);
      };
    }, [ref, Object.assign({ debug: !!process.env.TF_DEBUG }, sc)]);
    p.on('dialog', d => d.accept('Réel ' + name));
    await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
    await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
    await p.click('[data-s=start]'); await p.waitForTimeout(2000);
    await p.click('[data-z=detect]');
    for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); if (/détectée|Je ne trouve|échoué/.test(await p.textContent('.scr-msg'))) break; }
    const det = await p.textContent('.scr-msg');
    if (process.env.TF_DEBUG) (await p.evaluate(() => window.__tfDebug || [])).filter(e => new RegExp(process.env.TF_DEBUG).test(e.why)).forEach(e => console.log('   dbg', JSON.stringify(e).slice(0, +(process.env.TF_DEBUG_LEN || 400))));
    if (process.env.TF_OUT) await p.locator('.scr-view').screenshot({ path: path.join(process.env.TF_OUT, 'reel-' + name + '.png') });
    const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
    const truth = { 0: '8d', 1: 'Th' };
    let asks = 0;
    async function teach(ms) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        await p.waitForTimeout(500);
        const tb = p.locator('.scr-teach'); if (await tb.isHidden()) continue;
        const kind = await tb.getAttribute('data-kind'), at = +(await tb.getAttribute('data-at'));
        if (kind === 'card' && truth[at]) { await p.click(`.live-picker [data-c="${id(truth[at])}"]`); asks++; }
        else if (kind === 'seat') { asks++; await p.click('.scr-teach [data-s=seatin]'); }
        else { asks++; console.log('   question inattendue :', kind, at); await p.waitForTimeout(1500); }
      }
    }
    const state = () => p.evaluate(() => ({
      cards: [...document.querySelectorAll('.live-slots .pc')].slice(0, 2).map(e => e.getAttribute('aria-label')).join(', '),
      inp: Object.fromEntries(['pot', 'call', 'stack', 'bb'].map(f => [f, (document.querySelector('.live [data-f=' + f + ']') || {}).value])),
      pos: ((document.querySelector('[data-t=pos]') || {}).textContent || '').replace(/[()]|lue : /g, '').trim()
    }));
    await teach(9000);
    const s1 = await state();
    await p.evaluate(() => { window.__cfg.hand = 2; }); await teach(5000);
    const s2 = await state();
    await p.evaluate(() => { window.__cfg.hand = 3; }); await teach(5000);
    const s3 = await state();
    // diagnostic : une image PNG avec la capture, les zones et ce qui a été lu
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.click('[data-s=diag]')]);
    let diag = 'pas de fichier';
    if (dl) {
      const f = path.join(process.env.TF_OUT || SP, 'diag-' + name + '.png'); await dl.saveAs(f);
      const buf = fs.readFileSync(f), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      await p.waitForTimeout(300);
      diag = dl.suggestedFilename().replace(/\d{4}-\d\d-\d\d-\d{4}/, 'date') + ' ' + w + '×' + h + (/Diagnostic enregistré/.test(await p.textContent('.scr-diag')) ? ' ✓' : ' (message absent)');
    }
    const okCards = s1.cards === '8 de carreau, 10 de cœur', okAmt = s1.inp.pot === '30' && s1.inp.call === '10' && s1.inp.stack === '1500' && s1.inp.bb === '20';
    const want = ['SB', 'Bouton', 'Cutoff'], got = [s1.pos, s2.pos, s3.pos], okPos = got.every((g, i) => g === want[i]);
    const verdict = okCards && okAmt && okPos && !errs.length && dl ? 'OK' : 'ÉCHEC';
    console.log('[' + name + '] ' + sc.W + '×' + sc.H + ' détection : ' + det.replace(/\s+/g, ' ').slice(0, 200));
    console.log('   cartes : ' + s1.cards + ' | ' + JSON.stringify(s1.inp) + ' | positions : ' + got.join(' → ') + ' (attendu ' + want.join(' → ') + ') | questions : ' + asks + ' | diagnostic : ' + diag + ' | ' + verdict + (errs.length ? ' | erreurs : ' + errs.join(' / ') : ''));
    summary.push(name + ' ' + verdict);
    await ctx.close();
  }
  console.log('bilan : ' + summary.join(' · '));
  await b.close();
})();
