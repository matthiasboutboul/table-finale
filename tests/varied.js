// Tables variées : couleur du tapis, forme, langue des textes, montants en jetons ou en BB, styles de cartes
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const NM = (process.env.TF_ASSETS || __dirname) + '/ocr/node_modules/';
const CASES = {
  vert_fr: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D' },
  bleu_en: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D' },
  rouge_bb: { felt: '#7a1f2a', shape: 'rect', lang: 'fr', unit: 'bb', style: 'center', backs: '#2a4fd0', dealer: 'D' },
  gris_en_bb: { felt: '#3b5f4a', shape: 'rect', lang: 'en', unit: 'bb', style: 'corner', backs: '#c02a8a', dealer: 'D' },
  // 9 joueurs, valeur et petit symbole côte à côte, police à empattements, face crème ; le bouton est 3 places avant toi (UTG)
  neuf_serif: { felt: '#173a5e', shape: 'oval', lang: 'en', unit: 'chips', style: 'inline', backs: '#4b4b4b', dealer: 'D', seats: 8, btn: 5, font: 'serif', face: '#f4efe1', want: ['UTG', 'Bouton'] },
  // fond très sombre, tapis violet, cartes gris clair, 6 joueurs ; tu es la grosse blinde
  // table chargée : tapis et mises de chaque joueur écrits autour des sièges
  chargee: { felt: '#22603a', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', busy: true, want: ['Hijack', 'Bouton'] },
  // petite fenêtre : tout est réduit à 60 % (cartes d'environ 38 x 55 pixels)
  petite: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', scale: 0.6, want: ['Hijack', 'Bouton'] },
  // trois boutons d'action côte à côte (se coucher, suivre, relancer à), en anglais
  boutons: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', buttons: true, want: ['Hijack', 'Bouton'] },
  // sans mise à payer, les boutons se décalent : « Parole » à gauche, « Miser 40 » à la place de « Suivre »
  boutons_decales: { felt: '#22603a', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', buttons: true, shiftBtns: true, want: ['Hijack', 'Bouton'] },
  // tes cartes 1,4 fois plus grandes que celles du tableau
  grandes: { felt: '#2d5f3c', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', heroScale: 1.4, want: ['Hijack', 'Bouton'] },
  // la fenêtre est réduite pendant la partie (avant la main 2) : tout passe à 75 %
  redim: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', resize: { w: 960, h: 600, s: 0.75, dx: 0, dy: 0 }, want: ['Hijack', 'Bouton'] },
  // la fenêtre est élargie pendant la partie : la table reste centrée, avec des marges sur les côtés
  elargie: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', resize: { w: 1600, h: 860, s: 1, dx: 160, dy: 30 }, want: ['Hijack', 'Bouton'] },
  // jeu à quatre couleurs : carreaux bleus, trèfles verts
  quatre_couleurs: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', colors4: true, want: ['Hijack', 'Bouton'] },
  // lettres françaises sur les cartes : R, D, V
  lettres_fr: { felt: '#22603a', shape: 'rect', lang: 'fr', unit: 'chips', style: 'corner', backs: '#2a4fd0', dealer: 'D', frRanks: true, want: ['Hijack', 'Bouton'] },
  // page claire autour de la table, gros montants avec séparateur de milliers
  fond_clair: { felt: '#2b6e4f', shape: 'rect', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', bg: '#eef0f3', ink: '#222', mult: 100, sep: ',', want: ['Hijack', 'Bouton'] },
  // 9 joueurs : tu te couches (tes cartes disparaissent) et deux adversaires du bas montrent les leurs à l'abattage
  abattage: { felt: '#1d5e44', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', seats: 8, btn: 2, showdown: true, want: ['UTG', 'Bouton'] },
  // dos de cartes à motifs (losanges blancs, bordure) et avatar rond coloré à côté de chaque joueur
  motifs: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#b0202e', dealer: 'D', pattern: true, avatars: true, want: ['Hijack', 'Bouton'] },
  // montants abrégés : « 73K », « 1.5K », « Blinds 500/1K »
  kilo: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', mult: 50, kfmt: true, want: ['Hijack', 'Bouton'] },
  // faces de cartes en dégradé (blanc vers gris) avec une ombre portée
  degrade: { felt: '#22603a', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', gradient: true, want: ['Hijack', 'Bouton'] },
  // capture un peu floue (partage d'écran redimensionné)
  flou: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', blur: 0.8, want: ['Hijack', 'Bouton'] },
  // table à 3 : le bouton est à ta droite, tu es petite blinde
  trois: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', seats: 2, btn: 1, want: ['SB', 'Bouton'] },
  // tête-à-tête : le bouton est en face (tu es grosse blinde), puis devant toi (tu es petite blinde et bouton)
  tete_a_tete: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', seats: 1, btn: 0, want: ['BB', 'SB'] },
  // écran haute définition (Retina) : la capture est deux fois plus grande (2560 x 1600)
  retina: { felt: '#22603a', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', scale: 2, want: ['Hijack', 'Bouton'] },
  // boutons du donneur d'autres styles : jeton doré, jeton rouge à D blanc, jeton marqué « DEALER »
  bouton_dore: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', dealerStyle: 'gold', want: ['Hijack', 'Bouton'] },
  bouton_rouge: { felt: '#1f4f8f', shape: 'oval', lang: 'en', unit: 'chips', style: 'corner', backs: '#5a5a5a', dealer: 'D', dealerStyle: 'red', want: ['Hijack', 'Bouton'] },
  bouton_rouge_plein: { felt: '#22603a', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#2a4fd0', dealer: 'D', dealerStyle: 'red2', want: ['Hijack', 'Bouton'] },
  bouton_dealer: { felt: '#22603a', shape: 'rect', lang: 'en', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', dealerStyle: 'word', want: ['Hijack', 'Bouton'] },
  // bouton gris semi-transparent (plus sombre qu'un jeton blanc), posé sur le tapis
  bouton_gris: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', dealerStyle: 'grey', want: ['Hijack', 'Bouton'] },
  // pastilles collées aux noms (D jaune, SB bleue, BB rouge), pas de jeton sur le tapis
  pastilles: { felt: '#173a5e', shape: 'rect', lang: 'en', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', badges: true, want: ['Hijack', 'Bouton'] },
  // montants en euros (« 14,60 € », « Blindes 0,10 €/0,20 € ») puis en dollars (« $0.10/$0.20 »)
  euros: { felt: '#1d6b3f', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', cur: '€', want: ['Hijack', 'Bouton'] },
  dollars: { felt: '#1f4f8f', shape: 'rect', lang: 'en', unit: 'chips', style: 'corner', backs: '#b8282e', dealer: 'D', cur: '$', want: ['Hijack', 'Bouton'] },
  // tapis gris anthracite presque sans couleur, sur une page noire bleutée
  anthracite: { felt: '#3a3d42', shape: 'oval', lang: 'fr', unit: 'chips', style: 'corner', backs: '#9c1c2a', dealer: 'D', bg: '#15171b', want: ['Hijack', 'Bouton'] },
  // tapis presque noir sur une page grise plus claire
  noir: { felt: '#1f2023', shape: 'rect', lang: 'en', unit: 'chips', style: 'corner', backs: '#2a4fd0', dealer: 'D', bg: '#4a4d52', want: ['Hijack', 'Bouton'] },
  violet_gris: { felt: '#4a2a6a', shape: 'rect', lang: 'fr', unit: 'chips', style: 'corner', backs: '#d0a020', dealer: 'D', seats: 5, btn: 3, font: 'sans-serif', face: '#dedede', bg: '#08090b', want: ['Grosse blinde', 'Bouton'] }
};
const C = CASES[process.argv[2] || 'vert_fr'];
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
  p.on('dialog', d => d.accept('Table ' + (process.argv[2] || 'vert_fr')));
  await p.addInitScript(C => {
    window.__tfDebug = [];
    window.__t = { hero: ['Js', '9h'], board: [], pot: 120, call: 40, stack: 1460, bb: 20, btn: 1, backs: [1, 1, 1, 1] };
    navigator.mediaDevices.getDisplayMedia = async () => {
      const SC = C.scale || 1, c = document.createElement('canvas'); c.width = Math.round(1280 * SC); c.height = Math.round(800 * SC);
      c.style.cssText = 'position:fixed;left:-3000px;top:0'; document.body.appendChild(c); window.__tc = c;
      const x = c.getContext('2d');
      const SY = { s: '♠', h: '♥', d: '♦', c: '♣' }, RED = { h: 1, d: 1 }, COL4 = { s: '#151515', h: '#cc1f2b', d: '#1f5fd0', c: '#1d8a3a' }, FR = { K: 'R', Q: 'D', J: 'V' };
      const F = C.font || 'sans-serif';
      const card = (str, X, Y) => {
        if (C.gradient) {
          const g = x.createLinearGradient(X, Y, X + 30, Y + 92); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfd3d8');
          x.save(); x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 8; x.shadowOffsetX = 3; x.shadowOffsetY = 4; x.fillStyle = g; x.beginPath(); x.roundRect(X, Y, 64, 92, 9); x.fill(); x.restore();
        } else { x.fillStyle = C.face || '#fafafa'; x.beginPath(); x.roundRect(X, Y, 64, 92, 6); x.fill(); }
        x.fillStyle = C.colors4 ? COL4[str[1]] : RED[str[1]] ? '#cc1f2b' : '#151515'; x.textAlign = 'center';
        const rk = str[0] === 'T' ? '10' : C.frRanks && FR[str[0]] ? FR[str[0]] : str[0];
        if (C.style === 'center') { x.font = 'bold 34px ' + F; x.fillText(rk, X + 32, Y + 40); x.font = '32px ' + F; x.fillText(SY[str[1]], X + 32, Y + 76); }
        else if (C.style === 'inline') { x.textAlign = 'left'; x.font = 'bold 20px ' + F; x.fillText(rk, X + 5, Y + 22); const w = x.measureText(rk).width; x.font = '17px ' + F; x.fillText(SY[str[1]], X + 7 + w, Y + 22); x.textAlign = 'center'; x.font = '42px ' + F; x.fillText(SY[str[1]], X + 34, Y + 72); }
        else { x.font = 'bold 20px ' + F; x.fillText(rk, X + 12, Y + 21); x.font = '16px ' + F; x.fillText(SY[str[1]], X + 12, Y + 39); x.font = '40px ' + F; x.fillText(SY[str[1]], X + 38, Y + 66); }
        x.textAlign = 'left';
      };
      const num = v => {
        const r = Math.round(v * (C.mult || 1));
        if (C.kfmt && r >= 1000) return (Math.round(r / 100) / 10).toString() + 'K';
        // argent réel affiché en centimes : « 0,20 € » ou « $0.20 »
        if (C.cur === '€') return (r / 100).toFixed(2).replace('.', ',') + ' €';
        if (C.cur === '$') return '$' + (r / 100).toFixed(2);
        const n = String(r); return C.sep ? n.replace(/\B(?=(\d{3})+$)/g, C.sep) : n;
      };
      const amt = v => C.unit === 'bb' ? (Math.round(v / window.__t.bb * 10) / 10).toString().replace('.', ',') + ' BB' : num(v);
      let SEATS = [[300, 175], [560, 120], [820, 120], [1000, 230]];
      let BTNS = [[380, 260], [640, 225], [900, 225], [960, 330], [745, 610]];
      if (C.seats) {
        // sièges répartis autour du tapis, dans le sens des aiguilles d'une montre après toi (en bas)
        SEATS = []; BTNS = [];
        for (let k = 1; k <= C.seats; k++) {
          const a = (90 + k * 360 / (C.seats + 1)) * Math.PI / 180, sx = 640 + 470 * Math.cos(a), sy = 380 + 225 * Math.sin(a);
          SEATS.push([Math.round(sx - 34), Math.round(sy - 23)]);
          BTNS.push([Math.round(640 + 360 * Math.cos(a)), Math.round(380 + 150 * Math.sin(a))]);
        }
        BTNS.push([745, 610]);
      }
      window.__t.btn = C.btn != null ? C.btn : 1; window.__t.backs = SEATS.map(() => 1); window.__t.heroBtn = BTNS.length - 1;
      setInterval(() => {
        const t = window.__t, V = t.view || { w: 1280 * SC, h: 800 * SC, s: SC, dx: 0, dy: 0 };
        if (c.width !== Math.round(V.w) || c.height !== Math.round(V.h)) { c.width = Math.round(V.w); c.height = Math.round(V.h); }
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.fillStyle = C.bg || '#121418'; x.fillRect(0, 0, c.width, c.height);
        x.setTransform(V.s, 0, 0, V.s, V.dx, V.dy);
        x.filter = C.blur ? 'blur(' + C.blur + 'px)' : 'none';
        x.fillStyle = C.felt; x.beginPath();
        if (C.shape === 'oval') x.ellipse(640, 380, 540, 280, 0, 0, 7); else x.roundRect(110, 110, 1060, 540, 40);
        x.fill();
        x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif';
        if (C.unit !== 'bb') { x.fillStyle = C.ink || '#fff'; x.fillText((C.lang === 'en' ? 'Blinds ' : 'Blindes ') + num(t.bb / 2) + '/' + num(t.bb), 40, 40); x.fillStyle = '#fff'; }
        x.fillText((C.lang === 'en' ? 'Pot: ' : 'Pot : ') + amt(t.pot), 580, 470);
        SEATS.forEach(([sx, sy], i) => {
          if (t.shown && t.shown[i]) t.shown[i].forEach((cs, j) => { x.save(); x.translate(sx - 8 + j * 46, sy - 10); x.scale(0.68, 0.68); card(cs, 0, 0); x.restore(); });
          else if (t.backs[i]) {
            [sx, sx + 36].forEach(bx0 => {
              x.fillStyle = C.backs; x.fillRect(bx0, sy, 32, 46);
              if (C.pattern) {
                x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(bx0 + 2, sy + 2, 28, 42); x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,0.7)';
                x.save(); x.beginPath(); x.rect(bx0 + 3, sy + 3, 26, 40); x.clip(); x.beginPath();
                for (let d = -46; d < 46; d += 8) { x.moveTo(bx0 + d, sy); x.lineTo(bx0 + d + 46, sy + 46); x.moveTo(bx0 + d + 46, sy); x.lineTo(bx0 + d, sy + 46); }
                x.stroke(); x.restore();
              }
            });
          }
          if (C.avatars) { const hue = (i * 77) % 360; x.fillStyle = 'hsl(' + hue + ',70%,55%)'; x.beginPath(); x.arc(sx - 26, sy + 24, 20, 0, 7); x.fill(); x.fillStyle = 'hsl(' + hue + ',60%,30%)'; x.beginPath(); x.arc(sx - 26, sy + 18, 8, 0, 7); x.fill(); }
          x.fillStyle = '#ddd'; x.font = '16px sans-serif'; x.fillText('Bot ' + (i + 1), sx + 8, sy - 8);
          if (C.busy) {
            // tapis sous le siège, mise devant lui (vers le centre) avec un jeton
            x.fillStyle = '#20242c'; x.fillRect(sx - 6, sy + 50, 82, 22); x.fillStyle = '#f0d070'; x.font = 'bold 15px sans-serif'; x.fillText(String(1180 + 135 * i).replace(/\B(?=(\d{3})+$)/g, ' '), sx + 8, sy + 66);
            const bx = sx + 34 + (640 - sx - 34) * 0.28, by = sy + 23 + (380 - sy - 23) * 0.35;
            x.fillStyle = '#e8c33a'; x.beginPath(); x.arc(bx - 14, by - 5, 7, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.fillText(String(20 * (i + 1)), bx - 4, by);
          }
        });
        const [bx, by] = BTNS[t.btn];
        if (C.badges) {
          // pastilles à droite du nom : bouton, petite blinde et grosse blinde (dans le sens des aiguilles d'une montre)
          const n = SEATS.length, roles = { [t.btn]: ['D', '#f2c94c', '#222'], [(t.btn + 1) % (n + 1)]: ['SB', '#2d9cdb', '#fff'], [(t.btn + 2) % (n + 1)]: ['BB', '#eb5757', '#fff'] };
          x.fillStyle = '#ddd'; x.font = '16px sans-serif'; x.fillText('Toi', 724, 600);
          Object.entries(roles).forEach(([k, [txt, bg, fg]]) => {
            k = +k;
            const [cx, cy] = k === n ? [724 + x.measureText('Toi').width + 16, 594] : (() => { x.font = '16px sans-serif'; return [SEATS[k][0] + 8 + x.measureText('Bot ' + (k + 1)).width + 15, SEATS[k][1] - 14]; })();
            x.fillStyle = bg; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill();
            x.fillStyle = fg; x.font = 'bold ' + (txt.length > 1 ? 9 : 12) + 'px Verdana, sans-serif'; x.textAlign = 'center'; x.fillText(txt, cx, cy + (txt.length > 1 ? 3 : 4)); x.textAlign = 'left';
          });
        }
        else if (C.dealerStyle === 'grey') { x.fillStyle = 'rgba(205,215,210,0.62)'; x.beginPath(); x.arc(bx, by, 13, 0, 7); x.fill(); x.fillStyle = '#1a2a22'; x.font = 'bold 15px sans-serif'; x.fillText('D', bx - 5, by + 5); }
        else if (C.dealerStyle === 'gold') { const g = x.createRadialGradient(bx - 4, by - 4, 2, bx, by, 14); g.addColorStop(0, '#ffe680'); g.addColorStop(1, '#c99a1a'); x.fillStyle = g; x.beginPath(); x.arc(bx, by, 14, 0, 7); x.fill(); x.strokeStyle = '#7a5a00'; x.lineWidth = 2; x.stroke(); x.lineWidth = 1; x.fillStyle = '#3a2a00'; x.font = 'bold 16px sans-serif'; x.fillText('D', bx - 5, by + 6); }
        else if (C.dealerStyle === 'red') { x.fillStyle = '#d0202a'; x.beginPath(); x.arc(bx, by, 13, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(bx, by, 11, 0, 7); x.stroke(); x.lineWidth = 1; x.fillStyle = '#fff'; x.font = 'bold 14px sans-serif'; x.fillText('D', bx - 5, by + 5); }
        else if (C.dealerStyle === 'red2') { x.fillStyle = '#c8202a'; x.beginPath(); x.arc(bx, by, 14, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 16px sans-serif'; x.fillText('D', bx - 5, by + 6); }
        else if (C.dealerStyle === 'word') { x.fillStyle = '#f4f4f4'; x.beginPath(); x.arc(bx, by, 16, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 8px sans-serif'; x.fillText('DEALER', bx - 15, by + 3); }
        else { x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, 13, 0, 7); x.fill(); x.fillStyle = '#000'; x.font = 'bold 15px sans-serif'; x.fillText('D', bx - 5, by + 5); }
        t.board.forEach((s, i) => { card(s, 460 + 74 * i, 330); if (t.dim && t.dim.includes(i)) { x.fillStyle = 'rgba(0,0,0,0.5)'; x.beginPath(); x.roundRect(460 + 74 * i, 330, 64, 92, 6); x.fill(); } });
        if (!t.hero) { /* couché : plus de cartes devant toi */ }
        else if (C.heroScale) { const hs = C.heroScale; [0, 1].forEach(i => { x.save(); x.translate(640 - 64 * hs - 4 + i * (64 * hs + 8), 650 - 92 * hs); x.scale(hs, hs); card(t.hero[i], 0, 0); x.restore(); }); }
        else { card(t.hero[0], 572, 555); card(t.hero[1], 644, 555); }
        x.fillStyle = C.ink || '#fff'; x.font = 'bold 18px sans-serif'; x.fillText(amt(t.stack), 600, 675);
        if (C.buttons) {
          const en = C.lang === 'en', btn = (bx, col, txt) => { x.fillStyle = col; x.fillRect(bx, 700, 200, 50); x.fillStyle = '#fff'; x.font = 'bold 19px sans-serif'; x.fillText(txt, bx + 18, 732); };
          if (C.shiftBtns && !t.call) { btn(320, '#2350d8', en ? 'Check' : 'Parole'); btn(540, '#c0392b', (en ? 'Bet ' : 'Miser ') + amt(t.bb * 2)); }
          else {
            btn(320, '#6b6f78', en ? 'Fold' : 'Se coucher');
            btn(540, '#2350d8', t.call ? (en ? 'Call ' : 'Suivre ') + amt(t.call) : (en ? 'Check' : 'Parole'));
            btn(760, '#c0392b', t.call ? (en ? 'Raise to ' : 'Relancer à ') + amt(t.call * 3) : (en ? 'Bet ' : 'Miser ') + amt(t.bb * 2));
          }
        } else {
          x.fillStyle = '#2350d8'; x.fillRect(540, 700, 220, 50); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif';
          x.fillText(t.call ? (C.lang === 'en' ? 'Call ' : 'Suivre ') + amt(t.call) : (C.lang === 'en' ? 'Check' : 'Parole'), 575, 732);
        }
      }, 100);
      return c.captureStream(10);
    };
  }, C);
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#outils'); await p.waitForTimeout(400);
  await p.click('.scr-manage summary'); await p.click('[data-s=pnew]'); await p.waitForTimeout(200);
  await p.click('[data-s=start]'); await p.waitForTimeout(1200);
  await p.click('[data-z=detect]');
  // même attente qu'avant (9 s), en notant quand la détection a fini
  const tDet = Date.now(); let detMs = null;
  while (Date.now() - tDet < 9000) { await p.waitForTimeout(250); if (detMs === null && /détectée|Je ne trouve|échoué/.test(await p.textContent('.scr-msg'))) detMs = Date.now() - tDet; }
  console.log('[' + process.argv[2] + '] détection' + (detMs !== null ? ' (' + (detMs / 1000).toFixed(1) + ' s)' : ' (pas finie en 9 s)') + ' :', (await p.textContent('.scr-msg')).slice(0, 220));
  if (process.env.TF_DEBUG) (await p.evaluate(() => window.__tfDebug || [])).filter(e => new RegExp(process.env.TF_DEBUG).test(e.why)).forEach(e => console.log('   dbg', JSON.stringify(e).slice(0, +(process.env.TF_DEBUG_LEN || 400))));
  if (process.env.TF_OUT) await p.locator('.scr-view').screenshot({ path: path.join(process.env.TF_OUT, 'varied-' + process.argv[2] + '.png') });
  const st = () => p.evaluate(() => ({ cards: [...document.querySelectorAll('.live-slots .pc')].map(e => e.getAttribute('aria-label')).join(', '), inp: Object.fromEntries([...document.querySelectorAll('.live [data-f]')].map(i => [i.dataset.f, i.value])), tags: [...document.querySelectorAll('.auto-tag')].map(e => e.textContent).join(' ') }));
  await p.evaluate(() => { window.__t.board = ['Ks', 'Qd', '4c']; window.__t.pot = 200; window.__t.call = 60; }); await p.waitForTimeout(12000);
  const s1 = await st();
  console.log('   flop :', s1.cards, '|', JSON.stringify(s1.inp), '|', s1.tags, C.want ? '| position attendue : ' + C.want[0] : '');
  // une question ouverte ? on y répond, comme le ferait le joueur
  const id = s => '23456789TJQKA'.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
  const truth = { 0: window_t => window_t.hero[0] };
  for (let k = 0; k < 3; k++) {
    if (await p.locator('.scr-teach').isHidden()) break;
    const at = +(await p.getAttribute('.scr-teach', 'data-at')), t = await p.evaluate(() => window.__t);
    const c = at < 2 ? t.hero[at] : t.board[at - 2];
    console.log('   réponse donnée pour la carte', at + 1, ':', c);
    await p.click('.live-picker [data-c="' + id(c) + '"]'); await p.waitForTimeout(2500);
  }
  // d'autres cartes du même symbole arrivent : elles doivent être lues seules
  await p.evaluate(() => { Object.assign(window.__t, { board: ['8s', '5c', 'Qs', 'Jc'] }); }); await p.waitForTimeout(12000);
  const s3 = await st();
  // personne n'a misé : « Parole » / « Check », la mise à payer doit tomber à 0
  await p.evaluate(() => { window.__t.call = 0; }); await p.waitForTimeout(5000);
  console.log('   parole : mise à payer =', JSON.stringify((await st()).inp.call));
  await p.evaluate(() => { window.__t.call = 60; }); await p.waitForTimeout(3000);
  console.log('   ensuite :', s3.cards, '| question :', !(await p.locator('.scr-teach').isHidden()));
  if (C.showdown) {
    await p.evaluate(() => { Object.assign(window.__t, { hero: null, board: ['8s', '5c', 'Qs', 'Jc', '2d'], shown: { 0: ['Kh', 'Kd'], 7: ['5s', '5d'] }, dim: [0, 2, 3] }); });
    let worst = '';
    for (let k = 0; k < 8; k++) { await p.waitForTimeout(1000); const c = (await st()).cards; if (/Roi de cœur|5 de pique/.test(c)) worst = c; }
    console.log('   abattage : cartes des adversaires prises pour les tiennes ?', worst ? 'OUI → ' + worst : 'non');
    const q = { cards: (await st()).cards, teach: !(await p.locator('.scr-teach').isHidden()) };
    console.log('   abattage, cartes perdantes assombries :', q.cards, '| question :', q.teach);
    await p.evaluate(() => { window.__t.shown = null; window.__t.dim = null; });
  }
  if (C.resize) { await p.evaluate(v => { window.__t.view = v; }, C.resize); await p.waitForTimeout(1500); }
  await p.evaluate(() => { Object.assign(window.__t, { hero: ['Ad', '7h'], board: [], pot: 30, call: 20, btn: window.__t.heroBtn, backs: window.__t.backs.map(() => 1) }); }); await p.waitForTimeout(9000);
  const s2 = await st();
  console.log('   debug :', JSON.stringify((await p.evaluate(() => window.__tfDebug)).filter(d => (d.why === 'amt' && d.k === 'pot') || /K/.test(d.toks || '')).slice(-6)));
  if (process.env.TF_DEBUG_END) (await p.evaluate(() => window.__tfDebug || [])).filter(e => new RegExp(process.env.TF_DEBUG_END).test(e.why)).forEach(e => console.log('   fin', JSON.stringify(e).slice(0, 500)));
  const vdim = await p.evaluate(() => window.__tc.width + 'x' + window.__tc.height);
  if (C.seats && C.seats <= 2) console.log('   conseil main 2 :', JSON.stringify(await p.evaluate(() => ((document.querySelector('.live-act') || {}).innerText || '').slice(0, 260))));
  console.log('   main 2 (' + vdim + ') :', s2.cards, '|', JSON.stringify(s2.inp), '|', s2.tags, C.want ? '| attendu : ' + C.want[1] : '', '| erreurs :', errs.length, errs.length ? '→ ' + [...new Set(errs)].slice(0, 3).join(' / ') : '');
  await b.close();
})();
