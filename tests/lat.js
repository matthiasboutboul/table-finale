const { chromium } = require('playwright');
const fs = require('fs'), SP = (process.env.TF_ASSETS || __dirname) + '/';
const NM = SP + 'ocr/node_modules/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 760, height: 1900 } });
  await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => {
    const u = new URL(route.request().url()).pathname.replace(/^\/npm\//, '');
    const m = /^(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(u), file = m && NM + m[1] + '/' + m[2];
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'Content-Type': file.endsWith('.js') ? 'application/javascript' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', 'Access-Control-Allow-Origin': '*' } });
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const ref = 'data:image/webp;base64,' + fs.readFileSync(SP + 'ref.webp').toString('base64');
  await p.addInitScript(ref => {
    window.__cfg = { scale: 0.5, ox: 40, oy: 70, board: [] };
    navigator.mediaDevices.getDisplayMedia = async () => {
      const img = new Image(); img.src = ref; await img.decode();
      const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
      c.style.cssText = 'position:fixed;left:-3000px;top:0'; document.body.appendChild(c);
      const x = c.getContext('2d');
      const off = document.createElement('canvas'); off.width = 2000; off.height = 1416; const o = off.getContext('2d');
      setInterval(() => {
        const k = window.__cfg;
        o.drawImage(img, 0, 0);
        k.board.forEach((cd, i) => card(cd[0], cd[1], cd[2], 728 + 105 * i, 643));
        if (k.call) { o.fillStyle = '#1d4fd8'; o.fillRect(720, 1180, 520, 66); o.fillStyle = '#fff'; o.font = 'bold 30px sans-serif'; o.textAlign = 'center'; o.fillText(k.call, 982, 1224); o.textAlign = 'left'; }
        if (k.hero) k.hero.forEach((cd, i) => { o.fillStyle = '#123'; o.fillRect(822 + 103 * i, 931, 94, 132); card(cd[0], cd[1], cd[2], 824 + 103 * i, 933); });
        x.fillStyle = '#202124'; x.fillRect(0, 0, 1200, 900);
        x.fillStyle = '#35363a'; x.fillRect(0, 0, 1200, k.oy - 8);  // barre du navigateur
        x.drawImage(off, k.ox, k.oy, 2000 * k.scale, 1416 * k.scale);
      }, 100);
      function card(rk, su, red, X, Y) { o.fillStyle = '#fff'; o.beginPath(); o.roundRect(X, Y, 90, 128, 8); o.fill(); o.fillStyle = typeof red === 'string' ? red : red ? '#c8102e' : '#111'; o.font = 'bold 40px sans-serif'; o.textAlign = 'center'; o.fillText(rk, X + 45, Y + 58); o.font = '38px sans-serif'; o.fillText(su, X + 45, Y + 100); o.textAlign = 'left'; }
      return c.captureStream(10);
    };
  }, ref);
  await p.addInitScript(() => { window.__tfDebug = []; }); await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  console.log('profil:', await p.$eval('.scr-sel', s => s.value));
  await p.selectOption('.scr-sel', 'Poker Master'); // table Poker Master : ses zones toutes prêtes
  await p.click('[data-s=start]'); await p.waitForTimeout(1500);
  console.log('msg:', await p.textContent('.scr-msg'));
  const state = () => p.evaluate(() => ({
    cards: [...document.querySelectorAll('.live-slots .pc')].map(e => e.getAttribute('aria-label')).join(', '),
    question: !document.querySelector('.scr-teach').hidden,
    note: (document.querySelector('.scr-msg').textContent.match(/Dernière carte[^.]*\./) || [''])[0]
  }));
  const C = { S: '#111', C: '#2f5d46', D: '#e2641c', H: '#d21f2f' }, SY = { S: '♠', C: '♣', D: '♦', H: '♥' };
  const cd = t => [t[0] === 'T' ? '10' : t[0], SY[t[1]], C[t[1]]];
  const setT = (hero, board, extra) => p.evaluate(([h, b, x]) => { Object.assign(window.__cfg, { hero: h, board: b }, x || {}); }, [hero.map(cd), board.map(cd), extra]);
  const wait = async (pred, arg) => { const t0 = Date.now(); await p.waitForFunction(pred, arg, { timeout: 20000, polling: 50 }); return Date.now() - t0; };
  const nCards = () => p.evaluate(() => document.querySelectorAll('.live-slots .pc').length);
  // apprentissage des cartes utilisées
  await setT(['AH', 'KC'], ['7D', '3S', '9H', 'JD', '5C']); await p.waitForTimeout(25000);
  await setT(['QS', 'QD'], ['8C', '2H', '4S']); await p.waitForTimeout(15000);
  console.log('cartes apprises, on mesure');
  await setT(['AH', 'KC'], []); await p.waitForTimeout(3000);
  const ms = [];
  for (let k = 0; k < 3; k++) {
    await setT(['AH', 'KC'], []); await p.waitForFunction(() => document.querySelectorAll('.live-slots .pc').length === 2, null, { timeout: 20000, polling: 50 });
    await p.waitForTimeout(1200);
    await setT(['AH', 'KC'], ['7D', '3S', '9H']);
    ms.push(await wait(() => document.querySelectorAll('.live-slots .pc').length === 5 && /Équité/.test((document.querySelector('.live-out') || {}).textContent || ''), null));
  }
  console.log('flop déjà connu -> conseil à jour :', ms.join(', '), 'ms');
  const ms2 = [];
  for (const v of ['Suivre 40', 'Suivre 80', 'Suivre 20']) {
    await setT(['AH', 'KC'], ['7D', '3S', '9H'], { call: v });
    const want = v.split(' ')[1];
    ms2.push(await wait(w => (document.querySelector('[data-f=call]') || {}).value === w, want));
  }
  console.log('mise à payer qui change -> lue :', ms2.join(', '), 'ms');
  await setT(['AH', 'KC'], ['7D', '3S', '9H', '6H']);
  console.log('carte jamais vue (6♥) -> lue :', await wait(() => document.querySelectorAll('.live-slots .pc').length === 6, null), 'ms');


  console.log('errors:', errs);
  await b.close();
})();
