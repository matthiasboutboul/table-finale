// Table de test « coins » : cartes en main qui se chevauchent / inclinées / coupées / décalées
const { chromium } = require('playwright');
const fs = require('fs'), SP = (process.env.TF_ASSETS || __dirname) + '/', NM = SP + 'ocr/node_modules/';
const MODE = process.argv[2] || 'overlap';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 900, height: 1900 } });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => {
    const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
    const m = /^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(u), file = m && NM + m[1] + '/' + m[2];
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Access-Control-Allow-Origin': '*' } });
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept('Table coins'));
  await p.addInitScript(([MODE, DUMP]) => {
    window.__tfDebug = [];
    if (DUMP) window.__tfDump = [];
    window.__t = { hero: ['Js', '9h'], board: [], shift: 0, mode: MODE, backs: [1, 1, 1] };
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 800;
      c.style.cssText = 'position:fixed;left:-3000px;top:0'; document.body.appendChild(c);
      const x = c.getContext('2d');
      const SY = { s: '♠', h: '♥', d: '♦', c: '♣' }, RED = { h: 1, d: 1 };
      const card = (str, X, Y, ang, cut, shadow) => {
        x.save(); x.translate(X + 35, Y + 50); x.rotate((ang || 0) * Math.PI / 180); x.translate(-35, -50);
        if (cut) { x.beginPath(); x.rect(-20, -20, 120, 20 + 100 - cut); x.clip(); }
        // ombre portée de la carte sur celle d'en dessous
        if (shadow) { x.save(); x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 7; x.shadowOffsetX = -3; x.shadowOffsetY = 1; x.fillStyle = '#fafafa'; x.beginPath(); x.roundRect(0, 0, 70, 100, 6); x.fill(); x.restore(); }
        x.fillStyle = '#fafafa'; x.beginPath(); x.roundRect(0, 0, 70, 100, 6); x.fill(); x.strokeStyle = shadow ? '#888' : '#bbb'; x.lineWidth = shadow ? 1.5 : 1; x.stroke();
        x.fillStyle = RED[str[1]] ? '#cc1f2b' : '#151515';
        x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText(str[0] === 'T' ? '10' : str[0], 13, 22);
        x.font = '17px sans-serif'; x.fillText(SY[str[1]], 13, 41);
        x.font = '44px sans-serif'; x.fillText(SY[str[1]], 42, 70);
        x.restore();
      };
      setInterval(() => {
        const t = window.__t;
        x.fillStyle = '#16181d'; x.fillRect(0, 0, 1280, 800);
        x.fillStyle = '#1d6b3f'; x.beginPath(); x.ellipse(640, 380, 520, 270, 0, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'left';
        x.fillText('Blindes 10/20', 40, 40);
        x.fillText('Pot : 120', 590, 480);
        [[330, 190], [600, 140], [870, 190]].forEach(([sx, sy], i) => { if (t.backs[i]) { x.fillStyle = '#9c1c2a'; x.fillRect(sx, sy, 34, 48); x.fillRect(sx + 38, sy, 34, 48); } x.fillStyle = '#ddd'; x.font = '16px sans-serif'; x.fillText('Bot ' + (i + 1), sx + 10, sy - 8); });
        x.fillStyle = '#fff'; x.beginPath(); x.arc(560, 560, 13, 0, 7); x.fill(); x.fillStyle = '#000'; x.font = 'bold 15px sans-serif'; x.fillText('D', 555, 565);
        t.board.forEach((s, i) => card(s, 452 + 76 * i, 330));
        const hx = 590 + t.shift + (t.dx || 0), hy = 560 + (t.shift ? 4 : 0) + (t.dy || 0);
        if (t.hidden) { x.fillStyle = '#2350d8'; x.fillRect(560, 700, 180, 50); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.fillText('Suivre 40', 600, 732); return; }
        if (t.mode === 'overlap') { card(t.hero[0], hx, hy); card(t.hero[1], hx + 30, hy); }
        else if (t.mode === 'tilt') { card(t.hero[0], hx - 8, hy, -8); card(t.hero[1], hx + 34, hy, 8); }
        // en éventail : la seconde carte recouvre presque toute la première, les deux sont inclinées
        else if (t.mode === 'fan') { card(t.hero[0], hx - 4, hy + 6, -12); card(t.hero[1], hx + 26, hy, 6); }
        // très serrées : seuls 24 pixels de la première carte dépassent
        else if (t.mode === 'deep') { card(t.hero[0], hx, hy); card(t.hero[1], hx + 24, hy); }
        // serrées, avec une ombre et un bord gris foncé qui séparent nettement les deux cartes
        else if (t.mode === 'shadow') { card(t.hero[0], hx, hy, 0, 0, true); card(t.hero[1], hx + 26, hy, 0, 0, true); }
        else if (t.mode === 'cut') { card(t.hero[0], hx - 4, hy + 30, 0, 38); card(t.hero[1], hx + 72, hy + 30, 0, 38); x.fillStyle = '#2a2f3a'; x.fillRect(hx - 30, hy + 92, 210, 50); x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.fillText('Moi  1 500', hx + 10, hy + 122); }
        else { card(t.hero[0], hx, hy); card(t.hero[1], hx + 76, hy); }
        if (t.mode === 'late' || t.mode === 'move') {}
        x.fillStyle = '#2350d8'; x.fillRect(560, 700, 180, 50); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.fillText('Suivre 40', 600, 732);
      }, 100);
      return c.captureStream(10);
    };
  }, [MODE, !!process.env.TF_DUMP]);
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
  await p.click('[data-s=start]'); await p.waitForTimeout(1200);
  if (MODE === 'late') { await p.evaluate(() => { window.__t.hidden = true; }); await p.waitForTimeout(1200); }
  await p.click('[data-z=detect]'); await p.waitForTimeout(9000);
  if (MODE === 'late') { console.log('  détection sans cartes :', (await p.textContent('.scr-msg')).slice(0, 110)); await p.evaluate(() => { window.__t.hidden = false; }); }
  console.log('[' + MODE + '] détection :', (await p.textContent('.scr-msg')).slice(0, 150));
  await p.locator('.scr-view').screenshot({ path: SP + 'hole-' + MODE + '.png' });
  const st = () => p.evaluate(() => ({ cards: [...document.querySelectorAll('.live-slots .pc')].map(e => e.getAttribute('aria-label')).join(', '), q: !document.querySelector('.scr-teach').hidden }));
  if (MODE === 'overlap' || MODE === 'cut' || MODE === 'tilt' || MODE === 'fan' || MODE === 'deep' || MODE === 'shadow') {
    // le tableau montre des cartes entières : l'outil y apprend les petits symboles de coin du site
    await p.evaluate(() => { window.__t.board = ['Ks', 'Qc', 'Th', '4d', '8s']; }); await p.waitForTimeout(14000);
    await p.evaluate(() => { window.__t.board = ['3c', '6h', 'Ad', 'Jc', '5s']; }); await p.waitForTimeout(14000);
    await p.evaluate(() => { window.__t.board = []; }); await p.waitForTimeout(2000);
    console.log('  apprentissage sur le tableau :', (await p.evaluate(() => { const m = JSON.parse(localStorage['table-finale-ecran']); return JSON.stringify(Object.fromEntries(Object.entries(m.profiles[m.cur].suitSmall || {}).map(([k, v]) => [k, v.length]))); })));
  }
  const hands = [[['Js', '9h'], 0], [['Ad', 'Kc'], 6], [['7c', '7h'], -5], [['Qd', 'Ts'], 3], [['2s', '5d'], 0]];
  if (MODE === 'move') hands.forEach((h, i) => { h[2] = i >= 2 ? [170, -40] : [0, 0]; });
  let ok = 0;
  for (const [h, sh, mv] of hands) {
    await p.evaluate(([h, sh, mv]) => { Object.assign(window.__t, { hero: h, shift: sh, dx: mv ? mv[0] : 0, dy: mv ? mv[1] : 0 }); }, [h, sh, mv || null]);
    await p.waitForTimeout(6000);
    const s = await st();
    const want = h.map(c => ({ A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet', T: '10' }[c[0]] || c[0]) + ' de ' + { s: 'pique', h: 'cœur', d: 'carreau', c: 'trèfle' }[c[1]]).join(', ');
    // (cartes déplacées après coup : les zones de tes cartes ne les suivent pas — rien de lu, jamais une carte fausse)
    const kept = MODE === 'move' && mv && mv[0] && !s.cards;
    const good = s.cards === want || kept; if (good) ok++;
    console.log('  main', h.join(' '), mv && mv[0] ? '(cartes déplacées)' : '', 'décalage', sh, '→', s.cards || '(rien)', kept ? 'OK (zones gardées)' : good ? 'OK' : 'ATTENDU ' + want, s.q ? '| question' : '');
  }
  console.log('[' + MODE + '] ' + ok + '/5 mains lues correctement | erreurs JS :', errs.length);
  const dbg = await p.evaluate(() => window.__tfDebug.filter(d => d.why !== 'ok').slice(0, 8));
  dbg.forEach(d => console.log('   dbg', JSON.stringify(d).slice(0, +(process.env.TF_DEBUG_LEN || 160))));
  // images vues par le lecteur de cartes (TF_DUMP=motif cherché dans les infos)
  if (process.env.TF_DUMP) {
    const seen = new Set();
    (await p.evaluate(() => window.__tfDump || [])).filter(e => new RegExp(process.env.TF_DUMP).test(e.why + ' ' + e.info)).forEach((e, i) => {
      if (seen.has(e.info) || seen.size >= 6) return; seen.add(e.info);
      const f = SP + 'dump-' + MODE + '-' + seen.size + '.png'; fs.writeFileSync(f, Buffer.from(e.img.split(',')[1], 'base64'));
      console.log('   dump', f, e.why, e.info.slice(0, 300), JSON.stringify(e.boxes));
    });
  }
  if (process.env.TF_DEBUG) (await p.evaluate(() => window.__tfDebug)).filter(d => new RegExp(process.env.TF_DEBUG).test(d.why + ' ' + (d.rank || '') + ' ' + (d.toks || ''))).forEach(d => console.log('   all', JSON.stringify(d).slice(0, 700)));
  await b.close();
})();
