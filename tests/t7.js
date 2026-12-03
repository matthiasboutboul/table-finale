const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 760, height: 2400 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
  async function setup(cards, f, pos, opp) {
    await p.click('[data-a=new]');
    for (const c of cards) await p.click(`.live-picker [data-c="${id(c)}"]`);
    for (const [k, v] of Object.entries(f)) await p.fill(`[data-f=${k}]`, v);
    await p.click(`.seg[data-k=posMode] [data-v=${pos}]`);
    await p.click(`.seg[data-k=oppMode] [data-v="${opp}"]`);
  }
  async function run(title) {
    console.log('== ' + title);
    for (const lv of ['bon', 'tres', 'pro', 'bot']) {
      await p.click(`.seg[data-k=lvl] [data-v=${lv}]`); await p.waitForTimeout(lv === 'bot' ? 1500 : 700);
      const r = await p.evaluate(() => ({ a: document.querySelector('.live-act .big').innerText, w: document.querySelector('.live-act p').innerText, l: [...document.querySelectorAll('.live-lines li')].map(x => x.textContent).slice(0, 3) }));
      console.log(' ' + lv.padEnd(5), '|', r.a, '|', r.w); r.l.forEach(x => console.log('        · ' + x));
    }
  }
  await setup(['Ks', '9d'], { pot: '1,5', call: '1', stack: '40', bb: '1' }, 'CO', 'auto'); await run('Préflop CO, K9o, personne n\'a relancé, 40 BB');
  await setup(['Kc', 'Td'], { pot: '1,5', call: '1', stack: '40', bb: '1' }, 'CO', 'auto'); await run('Préflop CO, KTo, 40 BB');
  await setup(['Kh', '6c'], { pot: '1,5', call: '0,5', stack: '9', bb: '1' }, 'SB', 'auto'); await run('Préflop SB, K6o, 9 BB, tout le monde couché');
  await setup(['Ah', '5h', 'Kh', '9h', '2c'], { pot: '10', call: '6', stack: '60', bb: '1' }, 'BTN', '1'); await run('Flop, tirage couleur max, mise de 6 dans 10');
  await setup(['Qd', 'Jc', 'Qs', '7h', '2c'], { pot: '6', call: '0', stack: '60', bb: '1' }, 'BTN', '1'); await run('Flop, paire max, personne n\'a misé');
  await setup(['Ac', '9d', 'Ks', '7h', '2c'], { pot: '6', call: '0', stack: '60', bb: '1' }, 'BTN', '1'); await run('Flop sec, hauteur As, personne n\'a misé');
  console.log('errors:', errs); await b.close();
})();
