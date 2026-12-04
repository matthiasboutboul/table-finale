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
        if (k.backs) { o.drawImage(img, 590, 410, 120, 80, 590 + 333, 410, 120, 80); o.drawImage(img, 590, 410, 120, 80, 590 + 666, 410, 120, 80); }
        x.fillStyle = '#202124'; x.fillRect(0, 0, 1200, 900);
        x.fillStyle = '#35363a'; x.fillRect(0, 0, 1200, k.oy - 8);  // barre du navigateur
        x.drawImage(off, k.ox, k.oy, 2000 * k.scale, 1416 * k.scale);
      }, 100);
      function card(rk, su, red, X, Y) { o.fillStyle = '#fff'; o.beginPath(); o.roundRect(X, Y, 90, 128, 8); o.fill(); o.fillStyle = red ? '#c8102e' : '#111'; o.font = 'bold 40px sans-serif'; o.textAlign = 'center'; o.fillText(rk, X + 45, Y + 58); o.font = '38px sans-serif'; o.fillText(su, X + 45, Y + 100); o.textAlign = 'left'; }
      return c.captureStream(10);
    };
  }, ref);
  p.on('dialog', d => d.accept('Autre site'));
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
  console.log('profil:', await p.$eval('.scr-sel', s => s.value));
  await p.evaluate(() => { window.__cfg.backs = true; });
  await p.click('[data-s=start]'); await p.waitForTimeout(1500);
  console.log('msg avant:', await p.textContent('.scr-msg'));
  await p.click('[data-z=detect]'); await p.waitForTimeout(9000);
  console.log('msg détection:', await p.textContent('.scr-msg'));
  await p.locator('.scr-view').screenshot({ path: SP + 'gen-view.png' });
  const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
  const truth = { 0: '8d', 1: 'Th', 2: 'Ks', 3: 'Qs', 4: '2c' };
  async function teach(n) {
    for (let i = 0; i < n; i++) {
      await p.waitForTimeout(700);
      const tb = p.locator('.scr-teach'); if (await tb.isHidden()) continue;
      const kind = await tb.getAttribute('data-kind'), at = +(await tb.getAttribute('data-at'));
      if (kind === 'card') { await p.click(`.live-picker [data-c="${id(truth[at])}"]`); console.log('appris carte', at, truth[at]); }
      else console.log('question inattendue', kind, at);
    }
  }
  const state = () => p.evaluate(() => ({
    cards: [...document.querySelectorAll('.live-slots .pc')].map(e => e.getAttribute('aria-label')).join(', '),
    inputs: Object.fromEntries([...document.querySelectorAll('.live [data-f]')].map(i => [i.dataset.f, i.value])),
    tags: [...document.querySelectorAll('.auto-tag')].map(e => e.textContent).join(' '),
    act: (document.querySelector('.live-act') || {}).innerText
  }));
  await teach(4); await p.waitForTimeout(3500);
  console.log('ECHELLE 0.5 préflop:', JSON.stringify(await state()));
  await p.locator('.scr-view').screenshot({ path: SP + 'pm-view.png' });
  await p.evaluate(() => { Object.assign(window.__cfg, { backs: false, board: [['K', '♠', 0], ['Q', '♠', 0], ['2', '♣', 0]] }); });
  await p.waitForTimeout(3000);
  console.log('msg flop:', await p.textContent('.scr-msg'));
  await teach(5); await p.waitForTimeout(2500);
  console.log('ECHELLE 0.5 flop:', JSON.stringify(await state()));
  await p.evaluate(() => { Object.assign(window.__cfg, { scale: 0.56, ox: 0, oy: 20 }); });
  await p.waitForTimeout(5000);
  console.log('ECHELLE 0.56 (fenêtre agrandie):', JSON.stringify(await state()));
  console.log('teach visible:', await p.locator('.scr-teach').isVisible(), 'errors:', errs);
  await b.close();
})();
