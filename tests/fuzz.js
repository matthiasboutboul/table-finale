// Tables tirées au hasard : couleur du tapis, nombre de joueurs, taille et police des cartes, figures dessinées,
// cartes serrées ou en éventail, définition d'écran, flou, style du bouton du donneur…
// Chaque table joue quelques mains (tests/session.js) ; le bilan liste les tables où quelque chose a mal été lu.
// usage : node tests/fuzz.js [premier numéro] [nombre de tables] [en parallèle] [mains par table]
const { spawn } = require('child_process'), path = require('path');
const FROM = +(process.argv[2] || 1), COUNT = +(process.argv[3] || 12), PAR = +(process.argv[4] || 3), HANDS = +(process.argv[5] || 5);
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
function config(n) {
  const r = rng(n * 7919 + 13);
  const grey = r() < 0.15, hue = Math.floor(r() * 360), sat = grey ? Math.round(r() * 8) : Math.round(35 + r() * 40);
  const l1 = Math.round(26 + r() * 16), l2 = Math.round(7 + r() * 10);
  return {
    seats: 2 + Math.floor(r() * 7), shape: pick(r, ['oval', 'rect']),
    felt: ['hsl(' + hue + ',' + sat + '%,' + l1 + '%)', 'hsl(' + hue + ',' + sat + '%,' + l2 + '%)'],
    backs: 'hsl(' + ((hue + 150 + Math.floor(r() * 60)) % 360) + ',70%,40%)',
    persp: Math.round((0.65 + r() * 0.35) * 100) / 100, chips: r() < 0.7, lang: pick(r, ['fr', 'en']),
    anim: r() < 0.3, raise: r() < 0.3, dealer: pick(r, ['white', 'red', 'grey', 'gold']),
    faces: r() < 0.6, step: pick(r, [72, 66, 56, 44]), cs: pick(r, [0.75, 0.9, 1, 1.15, 1.35]),
    font: pick(r, ['sans-serif', 'serif', 'monospace', 'Georgia', 'Verdana']), four: r() < 0.2,
    fan: pick(r, [0, 0, 0, 5, 9]), res: pick(r, [[1280, 800], [1280, 800], [1920, 1200], [1024, 640], [1440, 900], [2560, 1600]]),
    blur: pick(r, [0, 0, 0, 0.5, 0.8])
  };
}
const short = c => [c.seats + 1 + ' joueurs', c.shape, c.felt[0], 'cartes ×' + c.cs, c.font, c.faces ? 'figures' : '', c.four ? '4 couleurs' : '', 'pas ' + c.step, c.fan ? 'éventail ' + c.fan + '°' : '', c.res.join('×'), c.blur ? 'flou ' + c.blur : '', 'bouton ' + c.dealer, c.anim ? 'animé' : '', c.raise ? 'soulevées' : '', 'persp ' + c.persp].filter(Boolean).join(', ');
if (require.main !== module) { module.exports = { config, short }; return; }
const run = n => new Promise(res => {
  const c = config(n), env = Object.assign({}, process.env, { TF_OPT: JSON.stringify(c) });
  const ch = spawn('timeout', ['900', 'node', path.join(__dirname, 'session.js'), 'fuzz' + n, String(HANDS)], { env });
  let out = ''; ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
  ch.on('close', code => res({ n, c, out, code }));
});
(async () => {
  const todo = Array.from({ length: COUNT }, (_, i) => FROM + i), done = [];
  await Promise.all(Array.from({ length: PAR }, async () => {
    for (let n; (n = todo.shift()) !== undefined;) {
      const r = await run(n); done.push(r);
      const b = /bilan[^:]*: (.*)/.exec(r.out), det = /détection[^:]*: (.*)/.exec(r.out);
      console.log('#' + n + ' | ' + short(r.c));
      console.log('   ' + (b ? b[1] : 'PAS DE BILAN (code ' + r.code + ') ' + r.out.slice(-300).replace(/\s+/g, ' ')));
      if (!/Tout est en place|pas encore tes cartes/.test(det ? det[1] : '')) console.log('   détection : ' + (det ? det[1].slice(0, 160) : '?'));
      r.out.split('\n').filter(l => /✗|\?|attendu|fantômes →|zones déplacées :/.test(l) && /main \d/.test(l)).forEach(l => console.log('  ' + l.trim().slice(0, 260)));
    }
  }));
  const bad = done.filter(r => { const b = /FAUSSES (\d+).*fausse (\d+), absente (\d+).*fantômes (\d+).*zones déplacées (\d+).*erreurs (\d+)/.exec(r.out); const q = /questions (\d+)/.exec(r.out), qa = /questions posées (\d+)/.exec(r.out); return !b || +b[1] || +b[2] || +b[3] || +b[4] || +b[5] || +b[6] || (q && +q[1] > 2) || (qa && +qa[1] > 2); });
  console.log('\nbilan : ' + (done.length - bad.length) + ' tables sans erreur sur ' + done.length + (bad.length ? ' ; à revoir : ' + bad.map(r => '#' + r.n).sort().join(' ') : ''));
})();
