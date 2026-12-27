/* Matchle – Levelbau (Worker).
   Entwirft ein Level, lässt den Rechenspieler Probe spielen, legt danach die Zugzahl fest
   und speichert nur Startwerte, für die eine nachgespielte Lösung vorliegt. */
'use strict';
importScripts('../js/texte.js', '../js/kern.js', '../js/bot.js');
const { Kern: K, Bot: B, SCHACHTELN } = self.Matchle;

// ---------- Brettformen ----------
const FORM = {
  q7: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  q8: ['........', '........', '........', '........', '........', '........', '........', '........'],
  q9: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'],
  hoch: ['.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  breit: ['.........', '.........', '.........', '.........', '.........', '.........', '.........'],
  rund: ['##.....##', '#.......#', '.........', '.........', '.........', '.........', '.........', '#.......#', '##.....##'],
  ecken: ['#.......#', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '#.......#'],
  kreuz: ['##.....##', '##.....##', '.........', '.........', '.........', '.........', '.........', '##.....##', '##.....##'],
  raute: ['###...###', '##.....##', '#.......#', '.........', '.........', '.........', '#.......#', '##.....##', '###...###'],
  herz: ['#..###..#', '....#....', '.........', '.........', '.........', '#.......#', '##.....##', '###...###'],
  sanduhr: ['.........', '.........', '#.......#', '##.....##', '##.....##', '##.....##', '#.......#', '.........', '.........'],
  auge: ['.........', '.........', '.........', '....#....', '...###...', '....#....', '.........', '.........', '.........'],
  fenster: ['.........', '.........', '..#...#..', '.........', '.........', '.........', '..#...#..', '.........', '.........'],
  ha: ['...###...', '...###...', '.........', '.........', '.........', '.........', '.........', '...###...', '...###...'],
  krone: ['.##...##.', '..#...#..', '.........', '.........', '.........', '.........', '.........', '.........'],
  flasche: ['###...###', '###...###', '##.....##', '#.......#', '.........', '.........', '.........', '.........', '#.......#'],
  flamme: ['####.####', '###...###', '##.....##', '#.......#', '.........', '.........', '.........', '#.......#', '##.....##'],
  pilz: ['##.....##', '#.......#', '.........', '.........', '.........', '##.....##', '##.....##', '##.....##'],
  schmetter: ['..#####..', '...###...', '....#....', '.........', '.........', '.........', '....#....', '...###...', '..#####..'],
  turm: ['.#.#.#.', '.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  tal: ['...###...', '....#....', '.........', '.........', '.........', '.........', '.........', '.........'],
  zahn: ['.........', '.........', '.........', '.........', '.........', '.........', '..#...#..', '..#...#..'],
  punkte: ['.........', '.........', '.........', '.#..#..#.', '.........', '.........', '.........', '.........'],
  bruecke: ['.........', '.........', '.........', '.........', '.........', '.........', '...###...', '..#####..'],
};
const FORMEN = Object.keys(FORM).filter((k) => k !== 'schmetter');
const KLEIN = ['q7', 'q8', 'hoch', 'breit', 'krone', 'pilz', 'herz'];

// ---------- Zufall fürs Entwerfen ----------
function wuerfel(seed) { const o = { r: seed | 0 }; const f = () => K.rnd(o); f.n = (n) => Math.floor(f() * n); f.aus = (a) => a[f.n(a.length)]; f.von = (a, b) => a + f.n(b - a + 1); return f; }

// ---------- Muster: Reihenfolge, in der Felder belegt werden ----------
const MUSTER = {
  unten: (r, c, w, h) => -r * 10 + Math.abs(c - (w - 1) / 2),
  mitte: (r, c, w, h) => Math.hypot(r - h / 2, c - (w - 1) / 2),
  rand: (r, c, w, h) => Math.min(c, w - 1 - c) * 10 - r,
  ecken: (r, c, w, h) => Math.min(c, w - 1 - c) + Math.min(r, h - 1 - r),
  reihen: (r, c, w, h) => (r % 2 ? 0 : 50) + Math.abs(r - h * 0.6) * 3 + Math.abs(c - (w - 1) / 2) * 0.2,
  spalten: (r, c, w, h) => ((c - ((w - 1) >> 1)) % 2 ? 50 : 0) + Math.abs(r - h * 0.65),
  schach: (r, c, w, h) => ((r + c) % 2 ? 50 : 0) + Math.hypot(r - h * 0.6, c - (w - 1) / 2),
  kreuz: (r, c, w, h) => Math.min(Math.abs(r - (h >> 1)), Math.abs(c - (w - 1) / 2)) * 10 + Math.abs(r - h / 2) * 0.3,
  ring: (r, c, w, h) => Math.abs(Math.max(Math.abs(r - h / 2), Math.abs(c - (w - 1) / 2)) - 2) * 10 - r * 0.1,
  xform: (r, c, w, h) => Math.abs(Math.abs(r - (h - 1) / 2) - Math.abs(c - (w - 1) / 2)) * 10 + Math.abs(r - h / 2) * 0.2,
  saeulen: (r, c, w, h) => Math.abs(Math.abs(c - (w - 1) / 2) - 2) * 10 - r * 0.2,
  bogen: (r, c, w, h) => Math.abs(Math.hypot((r - h) * 0.9, c - (w - 1) / 2) - 3.6) * 8,
  zickzack: (r, c, w, h) => Math.abs(r - (h * 0.55 + (Math.abs(c - ((w - 1) >> 1)) % 2 ? 1 : -1))) * 10,
  streu: null,
};

function entwurf(nr, versuch, kraft) {
  const b = Math.floor((nr - 1) / 10), p = (nr - 1) % 10;
  const W = wuerfel(nr * 7919 + versuch * 104729 + 5);
  const neu = SCHACHTELN[b].h;
  const f0 = W.n(6);
  const L = { nr, w: 0, h: 0, loch: [], f: [], zg: 60, ziele: [], d: [] };
  const alt = SCHACHTELN.slice(0, b).map((s) => s.h);

  // ---- Form ----
  const gross = ['laterne', 'speier', 'band', 'tor', 'wirbel', 'maulwurf'];
  let form;
  if (nr <= 4) form = ['q7', 'q7', 'q8', 'krone'][nr - 1];
  else if (p === 0) form = W.aus(KLEIN);
  else if (neu === 'band' || neu === 'speier') form = W.aus(['q8', 'q9', 'breit', 'ecken', 'hoch', 'bruecke']);
  else form = W.aus(FORMEN);
  let F = FORM[form];
  L.h = F.length; L.w = F[0].length;
  const w = L.w, h = L.h, n = w * h;
  const loch = new Set();
  F.forEach((z, r) => [...z].forEach((ch, c) => { if (ch === '#') loch.add(r * w + c); }));

  // ---- Welche Hindernisse? ----
  const stufe = [0.15, 0.3, 0.45, 0.55, 0.7, 0.35, 0.65, 0.85, 0.6, 1][p] * kraft;
  const mit = [neu];
  const nAlt = b === 0 ? 0 : [0, 0, 1, 1, 1, 1, 2, 2, 1, 2][p];
  const einzel = ['laterne', 'speier', 'band', 'tor', 'regen', 'maulwurf', 'gitter', 'birne', 'paket', 'wirbel'];
  const klotz = ['kiste', 'granit', 'siegel', 'tresor', 'wachs', 'zwilling', 'geist', 'gitter', 'birne', 'spinne', 'loescher', 'maulwurf', 'laterne', 'speier', 'wirbel'];
  const nurWelt = ['band', 'tor', 'regen'].includes(neu);
  const holAlt = nurWelt ? Math.max(1, nAlt) : nAlt;
  for (let g = 0; g < 40 && mit.length < 1 + holAlt; g++) {
    // jüngere Hindernisse kommen öfter wieder dran
    const x = alt[Math.min(alt.length - 1, Math.floor(alt.length * Math.sqrt(W())))];
    if (mit.includes(x)) continue;
    if (einzel.includes(x) && mit.some((y) => einzel.includes(y))) continue;
    if (klotz.includes(x) && mit.filter((y) => klotz.includes(y)).length >= 2) continue;
    if (x === 'tor' && (mit.includes('paket') || mit.includes('kugel'))) continue;
    if ((x === 'paket' || x === 'kugel') && mit.includes('tor')) continue;
    if (nurWelt && ['band', 'tor', 'regen'].includes(x)) continue;
    if (mit.includes('mauer') && x === 'tor') continue;
    mit.push(x);
  }

  // ---- Farben ----
  const platz = n - loch.size;
  let nf = platz > 66 ? (W() < 0.65 ? 6 : 5) : 5;
  if (nr <= 3 || (p === 0 && platz < 52)) nf = 4;
  if (mit.includes('siegel') || mit.includes('chamaeleon') || mit.includes('kugel')) nf = Math.min(nf, 5);
  if (nr <= 12) nf = Math.min(nf, 5);
  if (versuch > 25) nf = Math.max(4, nf - 1);
  for (let k = 0; k < nf; k++) L.f.push((f0 + k) % 6);
  L.f.sort((x, y) => x - y);

  const belegt = new Set(), nah = new Set();
  const ok = (r, c) => r >= 0 && c >= 0 && r < h && c < w && !loch.has(r * w + c);
  const frei = (i) => !loch.has(i) && !belegt.has(i);

  // ---- Kaminrohre ändern die Form ----
  if (mit.includes('tor')) {
    loch.clear(); L.tor = [];
    const art = W.n(3);
    if (art === 0) {                                   // oben fällt nach unten gespiegelt weiter
      const q = h >= 8 ? 4 : 3;
      for (let c = 0; c < w; c++) loch.add(q * w + c);
      for (let c = 0; c < w; c++) L.tor.push([(q - 1) * w + c, (q + 1) * w + (w - 1 - c)]);
    } else if (art === 1) {                            // links speist rechts
      const m = w >> 1;
      for (let r = 0; r < h; r++) loch.add(r * w + m);
      const re = w - m - 1;
      for (let c = 0; c < re; c++) L.tor.push([(h - 1) * w + Math.min(c, m - 1), m + 1 + c]);
      if (m !== re) { L.tor.pop(); for (let r = 0; r < h; r++) loch.add(r * w + w - 1); }
    } else {                                           // nur die drei mittleren Spalten
      const m = w >> 1, q = 3;
      for (let c = m - 1; c <= m + 1; c++) { loch.add(q * w + c); L.tor.push([(q - 1) * w + c, (q + 1) * w + (2 * m - c)]); }
    }
    L.tor.forEach(([a, b2]) => { nah.add(a); nah.add(b2); });
  }
  L.loch = [...loch].sort((x, y) => x - y);
  const offen = n - loch.size;
  const oben = [], unten = [];
  for (let c = 0; c < w; c++) {
    for (let r = 0; r < h; r++) if (!loch.has(r * w + c)) { oben[c] = r; break; }
    for (let r = h - 1; r >= 0; r--) if (!loch.has(r * w + c)) { unten[c] = r; break; }
  }

  // Felder nach Muster holen, links und rechts gespiegelt
  function felder(anz, muster, o) {
    o = o || {};
    const li = [], fn = MUSTER[muster] || (() => W() * 100);
    for (let r = 0; r < h; r++) for (let c = 0; c <= (w - 1) >> 1; c++) {
      const c2 = w - 1 - c, i = r * w + c, j = r * w + c2;
      const paar = c === c2 ? [i] : [i, j];
      const g = paar.filter((q) => frei(q) && !(o.nichtNah && nah.has(q)) && (!o.ab || ((q / w) | 0) >= oben[q % w] + o.ab) && (!o.filter || o.filter(q)));
      if (!g.length) continue;
      li.push([fn(r, c, w, h) + W() * 0.01, g]);
    }
    li.sort((x, y) => x[0] - y[0]);
    const out = [];
    for (const [, g] of li) { if (out.length >= anz) break; for (const q of g) if (out.length < anz) out.push(q); }
    return out;
  }
  const zahl = (a, b2) => Math.max(1, Math.round(a + (b2 - a) * Math.min(1.7, stufe) * (0.85 + W() * 0.3)));
  const muster = () => W.aus(['unten', 'mitte', 'rand', 'ecken', 'reihen', 'spalten', 'schach', 'kreuz', 'ring', 'xform', 'saeulen', 'bogen', 'zickzack']);
  const lege = (t, v, li) => { if (li.length) L.d.push([t, v, li]); };
  const nimm = (li) => { li.forEach((i) => belegt.add(i)); return li; };
  const ziel = (t, m, c) => { if (m > 0) L.ziele.push(c == null ? [t, m] : [t, m, c]); };

  const SETZE = {
    asche(q) {
      const li = felder(Math.min(offen, zahl(8, offen * 0.75) * q | 0), nr === 1 ? 'mitte' : muster(), { filter: (i) => !L.d.some((e) => e[0] === 'asche' && e[2].includes(i)) });
      const zwei = stufe > 0.5 ? li.filter((i, k) => k < li.length * 0.45) : [];
      lege('asche', 2, zwei); lege('asche', 1, li.filter((i) => !zwei.includes(i))); ziel('asche', li.length);
    },
    kiste(q) {
      const li = nimm(felder(zahl(6, 22) * q | 0, muster(), { ab: 2, nichtNah: 1 }));
      const st = [[], [], []]; li.forEach((i, k) => st[stufe < 0.3 ? 0 : stufe < 0.6 ? (k % 3 ? 0 : 1) : (k % 4 === 0 ? 2 : k % 2 ? 1 : 0)].push(i));
      st.forEach((x, k) => lege('kiste', k + 1, x)); ziel('kiste', li.length);
    },
    kette(q) { const li = nimm(felder(zahl(6, 20) * q | 0, muster(), { nichtNah: 1 })); const z = stufe > 0.6 ? li.filter((i, k) => k % 3 === 0) : []; lege('kette', 2, z); lege('kette', 1, li.filter((i) => !z.includes(i))); ziel('kette', li.length); },
    kohle(q) { const li = nimm(felder(zahl(6, 18) * q | 0, muster(), {})); const z = stufe > 0.65 ? li.filter((i, k) => k % 3 === 0) : []; lege('kohle', 2, z); lege('kohle', 1, li.filter((i) => !z.includes(i))); ziel('kohle', li.length); },
    eis(q) { const li = nimm(felder(zahl(6, 22) * q | 0, muster(), { ab: 1, nichtNah: 1 })); const z = stufe > 0.5 ? li.filter((i, k) => k % 3 === 0) : []; lege('eis', 2, z); lege('eis', 1, li.filter((i) => !z.includes(i))); ziel('eis', li.length); },
    wachs(q) { const li = nimm(felder(zahl(4, 14) * q | 0, W.aus(['unten', 'mitte', 'ecken', 'rand', 'saeulen']), { ab: 2, nichtNah: 1 })); lege('wachs', 1, li); ziel('wachs', li.length); },
    siegel(q) {
      const li = nimm(felder(zahl(4, 12) * q | 0, muster(), { ab: 2, nichtNah: 1 })), je = {};
      li.forEach((i, k) => { const c = L.f[(k >> 1) % Math.min(3, L.f.length)], v = c + 10 * (stufe > 0.7 && k % 4 < 2 ? 2 : 1); (je[v] = je[v] || []).push(i); });
      Object.keys(je).forEach((v) => lege('siegel', +v, je[v])); ziel('siegel', li.length);
    },
    mauer(q) {
      let soll = zahl(6, 22) * q | 0; const u = [], re = [];
      const art = W.n(4), q1 = W.von(2, Math.max(2, h - 4));
      const versuchU = (r, c) => { const i = r * w + c; if (soll > 0 && ok(r, c) && ok(r + 1, c) && !u.includes(i) && !L.d.some((e) => e[0] === 'laterne')) { u.push(i); soll--; } };
      const versuchR = (r, c) => { const i = r * w + c; if (soll > 0 && ok(r, c) && ok(r, c + 1) && !re.includes(i)) { re.push(i); soll--; } };
      const m = (w - 1) / 2;
      if (art === 0) for (let k = 0; k < 4 && soll > 0; k++) for (let c = 0; c < w; c++) if ((Math.abs(c - m) | 0) % 2 === k % 2) versuchU(Math.min(h - 2, q1 + k), c);
      if (art === 1) for (let k = 0; k <= (w >> 1) && soll > 0; k++) for (let r = 2; r < h - 1; r += 1) if ((r + k) % 3) { const c = (w >> 1) - 1 - k; if (c >= 0) { versuchR(r, c); versuchR(r, w - 2 - c); } }
      if (art === 2) for (let r = q1; r < h && soll > 0; r += 3) for (let c = 1; c < w - 1; c += 3) { versuchU(r - 1, c); versuchR(r, c - 1); versuchR(r, c); versuchU(r, c); }
      for (let g = 0; g < 200 && soll > 0; g++) { const r = W.von(1, h - 2), c = W.n(Math.ceil(w / 2)); if (W() < 0.5) { versuchU(r, c); versuchU(r, w - 1 - c); } else if (c < w - 1) { versuchR(r, c); versuchR(r, w - 2 - c); } }
      lege('mauerU', 1, u); lege('mauerR', 1, re); ziel('mauer', u.length + re.length);
    },
    zuender(q) { const li = nimm(felder(Math.max(1, zahl(2, 7) * q | 0), W.aus(['mitte', 'unten', 'rand', 'kreuz', 'streu']), { ab: 1 })); li.forEach((i, k) => lege('zuender', Math.round(17 - 7 * Math.min(1, stufe)) + (k % 3) * 2, [i])); ziel('zuender', li.length); },
    paket(q) {
      const m = Math.max(1, Math.min(4, zahl(1, 4) * q | 0)), sp = [];
      for (let c = 0; c < w; c++) if (frei(oben[c] * w + c) && unten[c] - oben[c] >= 3) sp.push(c);
      const li = []; const mitteS = (w - 1) / 2;
      sp.sort((x, y) => Math.abs(Math.abs(x - mitteS) - (m > 1 ? 2 : 0)) - Math.abs(Math.abs(y - mitteS) - (m > 1 ? 2 : 0)));
      sp.slice(0, m).forEach((c) => li.push(oben[c] * w + c));
      nimm(li); lege('paket', 1, li); L.aus = []; for (let c = 0; c < w; c++) if (unten[c] != null) L.aus.push(unten[c] * w + c); ziel('paket', li.length);
    },
    granit(q) { const li = nimm(felder(zahl(3, 10) * q | 0, W.aus(['mitte', 'kreuz', 'schach', 'saeulen', 'ring', 'xform', 'ecken']), { ab: 2, nichtNah: 1 })); lege('granit', stufe > 0.8 ? 2 : 1, li); ziel('granit', li.length); },
    rauch(q) { const li = felder(zahl(8, offen * 0.6) * q | 0, muster(), {}); lege('rauch', 1, li.filter((i) => !belegt.has(i))); ziel('rauch', li.length); },
    laterne(q) {
      const m = Math.max(1, zahl(1, 4) * Math.min(1, q + 0.3) | 0), li = [];
      const pl = m === 1 ? [[0.5, 0]] : m === 2 ? [[0.45, -1], [0.45, 1]] : m === 3 ? [[0.3, -1], [0.3, 1], [0.7, 0]] : [[0.3, -1], [0.3, 1], [0.72, -1], [0.72, 1]];
      const dr = W.von(-1, 1) * (m < 3 ? 1 : 0);
      for (const [y, s] of pl) {
        const r = Math.max(1, Math.min(h - 2, Math.round(y * (h - 1)) + dr)), c = s === 0 ? (w >> 1) - 1 : s < 0 ? 1 : w - 3;
        const q4 = [r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1];
        if (r + 1 < h && q4.every((i) => frei(i) && !nah.has(i))) { li.push(q4[0]); nimm(q4); }
      }
      lege('laterne', zahl(4, 8), li); ziel('laterne', li.length);
    },
    band() {
      L.band = [];
      const ring = (r0, c0, r1, c1) => { const o = []; for (let c = c0; c <= c1; c++) o.push([r0, c]); for (let r = r0 + 1; r <= r1; r++) o.push([r, c1]); for (let c = c1 - 1; c >= c0; c--) o.push([r1, c]); for (let r = r1 - 1; r > r0; r--) o.push([r, c0]); return o; };
      const cand = [
        [ring(2, 1, h - 3, w - 2)], [ring(1, 1, 3, w - 2)], [ring(h - 4, 2, h - 2, w - 3)],
        [ring(2, 0, 4, 2), ring(2, w - 3, 4, w - 1).reverse()],
        [[...Array(w).keys()].map((c) => [h >> 1, c])],
        [[...Array(w).keys()].map((c) => [2, c]), [...Array(w).keys()].map((c) => [h - 3, w - 1 - c])],
        [[...Array(h - 1).keys()].map((r) => [h - 1 - r, 1]), [...Array(h - 1).keys()].map((r) => [h - 1 - r, w - 2])],
      ];
      const start = W.n(cand.length);
      for (let k = 0; k < cand.length; k++) {
        const g = cand[(start + k) % cand.length].map((q) => q.map(([r, c]) => (ok(r, c) ? r * w + c : -1)));
        if (g.every((q) => q.length > 3 && q.every((i) => i >= 0 && frei(i) && !nah.has(i)))) { L.band = g; g.forEach(nimm); break; }
      }
      if (!L.band.length) L.schlecht = 1;
    },
    gitter(q) {
      const li = nimm(felder(zahl(4, 14) * q | 0, W.aus(['unten', 'mitte', 'ring', 'saeulen', 'kreuz']), { ab: 3, nichtNah: 1 }));
      lege('gitter', 1, li);
      const s = nimm(felder(zahl(2, 5), W.aus(['ecken', 'rand', 'streu']), { ab: 0 })); lege('schluessel', 1, s); ziel('gitter', li.length); if (!li.length || !s.length) L.schlecht = 1;
    },
    spinne(q) { const li = nimm(felder(Math.max(1, zahl(1, 4) * q | 0), W.aus(['mitte', 'saeulen', 'kreuz']), { ab: 2, nichtNah: 1 })); lege('spinne', 3, li); ziel('spinne', li.length); },
    tor() { /* schon in der Form */ },
    honig(q) { const li = felder(zahl(6, 18) * q | 0, W.aus(['reihen', 'mitte', 'spalten', 'zickzack', 'bogen', 'schach']), { nichtNah: 1 }); lege('honig', 1, li); ziel('honig', li.length); },
    katze(q) { const li = nimm(felder(Math.max(1, zahl(1, 4) * q | 0), W.aus(['mitte', 'saeulen', 'unten']), { ab: 1 })); lege('katze', 3, li); ziel('katze', li.length); },
    chamaeleon(q) { const li = nimm(felder(zahl(4, 12) * q | 0, muster(), {})); lege('chamaeleon', 1, li); ziel('chamaeleon', li.length); },
    tresor(q) { const li = nimm(felder(Math.max(1, zahl(2, 6) * q | 0), W.aus(['mitte', 'saeulen', 'kreuz', 'unten']), { ab: 2, nichtNah: 1 })); lege('tresor', 3, li); ziel('tresor', li.length); },
    wirbel(q) {
      const m = Math.max(1, zahl(1, 3) * q | 0);
      const li = nimm(felder(m, W.aus(['mitte', 'saeulen', 'kreuz']), { ab: 2, nichtNah: 1, filter: (i) => { const r = (i / w) | 0, c = i % w; return ok(r - 1, c) && ok(r + 1, c) && ok(r, c - 1) && ok(r, c + 1) && Math.abs(c - (w - 1) / 2) !== 1; } }));
      lege('wirbel', 3, li); ziel('wirbel', li.length);
    },
    regen() { L.regen = [W.n(w), W() < 0.5 ? 1 : -1]; },
    birne() {
      const m = zahl(5, 11), li = felder(m, W.aus(['bogen', 'reihen', 'zickzack', 'kreuz', 'ring']), { ab: 2, nichtNah: 1 });
      li.sort((x, y) => (x % w) - (y % w) || x - y); nimm(li); lege('birne', 1, li); ziel('birne', li.length);
    },
    kugel(q) { const li = nimm(felder(zahl(3, 9) * q | 0, W.aus(['schach', 'spalten', 'saeulen', 'streu']), { filter: (i) => ((i / w) | 0) <= unten[i % w] - 3 })); lege('kugel', 1, li); ziel('kugel', li.length); },
    maulwurf() { const li = nimm(felder(W.von(3, 5), W.aus(['saeulen', 'mitte', 'kreuz', 'schach']), { ab: 2, nichtNah: 1 })); L.maul = li; L.maulhp = zahl(3, 8); ziel('maulwurf', L.maulhp); if (li.length < 3) L.schlecht = 1; },
    loescher(q) { const li = nimm(felder(Math.max(1, zahl(1, 3) * q | 0), W.aus(['mitte', 'saeulen', 'unten']), { ab: 2, nichtNah: 1 })); lege('loescher', 4, li); ziel('loescher', li.length); },
    zwilling(q) {
      const m = Math.max(1, zahl(1, 4) * q | 0); let k = 0;
      const li = felder(m * 2 + 4, W.aus(['saeulen', 'rand', 'ecken', 'schach']), { ab: 2, nichtNah: 1, filter: (i) => { const c = i % w, j = ((i / w) | 0) * w + w - 1 - c; return c !== w - 1 - c && frei(j) && !nah.has(j); } });
      for (let q2 = 0; q2 + 1 < li.length && k < m; q2 += 2) { const [x, y] = [li[q2], li[q2 + 1]]; if (((x / w) | 0) === ((y / w) | 0) && x % w === w - 1 - (y % w)) { nimm([x, y]); lege('zwilling', ++k, [x, y]); } }
      ziel('zwilling', k * 2); if (!k) L.schlecht = 1;
    },
    geist(q) { const li = nimm(felder(Math.max(1, zahl(2, 6) * q | 0), W.aus(['mitte', 'schach', 'saeulen']), { ab: 1, nichtNah: 1 })); lege('geist', 1, li); ziel('geist', li.length); },
    speier() {
      const c = (w >> 1) - 1; let r = W.von(2, Math.max(2, h - 4));
      for (let g = 0; g < h; g++, r = 2 + ((r - 1) % (h - 4))) { const q4 = [r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1]; if (q4.every((i) => frei(i) && !nah.has(i))) { nimm(q4); lege('speier', zahl(8, 20), [q4[0]]); ziel('speier', 1); return; } }
      L.schlecht = 1;
    },
  };

  // grosse und ortsfeste Dinge zuerst
  const rang = (t) => (gross.includes(t) ? 0 : t === 'paket' ? 1 : t === 'gitter' ? 2 : ['asche', 'honig', 'mauer', 'rauch'].includes(t) ? 9 : 5);
  const folge = mit.slice().sort((x, y) => rang(x) - rang(y));
  const alsZiel = {};
  for (const t of folge) {
    const vor = L.ziele.length;
    SETZE[t](t === neu ? 1 : p >= 6 ? 0.6 : 0.5);
    if (L.ziele.length > vor) alsZiel[t] = L.ziele.pop();
  }
  // ---- Ziele ----
  if (alsZiel[neu]) L.ziele.push(alsZiel[neu]);
  mit.forEach((t) => { if (t !== neu && alsZiel[t] && L.ziele.length < 3 && (nurWelt || p === 9 || W() < 0.65)) L.ziele.push(alsZiel[t]); });
  const farbziel = p === 5 || nurWelt || !L.ziele.length;
  if (farbziel && L.ziele.length < 3) {
    const cs = L.f.slice().sort(() => W() - 0.5).slice(0, p === 5 && L.ziele.length < 2 ? 2 : 1);
    cs.forEach((c) => L.ziele.push(['farbe', Math.round(16 + 26 * Math.min(1.7, stufe)), c]));
  }
  if (nr === 2) L.ziele = [['farbe', 12, L.f[0]], ...L.ziele];
  // zu kurz geraten? Dann kommt eine Farbe zum Sammeln dazu
  if (versuch > 14 && L.ziele.length < 3 && !L.ziele.some((z) => z[0] === 'farbe')) L.ziele.push(['farbe', Math.round(20 + 24 * Math.min(1.7, stufe)), W.aus(L.f)]);
  if (offen - belegt.size < 26) L.schlecht = 1;
  return L;
}

// ---------- Probe spielen ----------
const ANTEIL = [0.95, 0.9, 0.82, 0.75, 0.66, 0.9, 0.66, 0.55, 0.8, 0.5];   // so oft soll der Rechenspieler gewinnen
const VON = [7, 11, 13, 14, 15, 13, 15, 17, 14, 18], BIS = [17, 22, 25, 27, 29, 26, 29, 32, 27, 34];   // Zielbereich für die mittlere Zugzahl
const KAPPE = 52, PATZER = 0.4;

// Punkte für Bronze, Silber und Gold aus den gewonnenen Probepartien samt Abschlussfeuerwerk:
// Gold erreichen rund drei von vier Partien, Bronze fast jede.
const schluss = (L, s) => { const T = K.klon(s.S); T.mv = L.zg - s.n; K.finale(T, false); return T.punkte; };
function schwellen(L, sp) {
  const pk = sp.filter((s) => s.n <= L.zg).map((s) => schluss(L, s)).sort((x, y) => x - y), rund = (x) => Math.max(500, Math.round(x / 500) * 500), q = (a) => pk[Math.min(pk.length - 1, Math.floor(pk.length * a))];
  const gold = rund(q(0.25) * 0.97), silber = rund(gold * 0.8), bronze = rund(gold * 0.6); return [bronze, silber, gold];
}
// Lösungen, die nach einer Regeländerung nicht mehr aufgehen, durch neue ersetzen: erst auf demselben Startbrett, sonst auf einem anderen
function flicke(nr, L) {
  const passt = (seed, pk) => { const t = B.pruefe(L, seed, pk); return t.ok && t.rest >= 1; };
  const suche = (seed) => { for (const p of [0, 0.2, 0.4, 0.6]) { const e = B.partie(L, seed, L.zg - 1, { patzer: p }); if (e.ok) { const pk = K.packe(K.neu(L, seed, {}), e.ms); if (passt(seed, pk)) return [seed, pk]; } } return null; };
  let n = 0; const lo = L.lo.map(([seed, pk]) => { if (passt(seed, pk)) return [seed, pk]; n++; let neu = suche(seed); for (let k = 0; !neu && k < 80; k++) neu = suche(nr * 1013 + k * 7331 + 700001); if (!neu) throw new Error('keine neue Lösung gefunden'); return neu; });
  return { lo, n };
}
// Nur die Schwellen eines fertigen Levels neu bestimmen und kaputte Lösungen flicken. Dazu zum Vergleich: Goldanteil für geübte und für unaufmerksame Spieler
function neueSchwellen(nr, L) {
  const spiele = (p, ab) => { const li = []; for (let k = 0; k < 40; k++) { const seed = nr * 1009 + k * 9176 + ab, e = B.partie(L, seed, KAPPE, { patzer: p }); if (e.ok) li.push({ n: e.n, S: e.S }); } return li; };
  const a = spiele(PATZER, 1), b = spiele(0.8, 5003), alt = L.st, fl = flicke(nr, L); L = Object.assign({}, L, { st: schwellen(L, a), lo: fl.lo }); const teil = (li, st, k) => { const g = li.filter((s) => s.n <= L.zg); return g.length ? g.filter((s) => schluss(L, s) >= st[k]).length / g.length : 0; };
  const g = b.filter((s) => s.n <= L.zg); return { L, med: a.map((s) => s.n).sort((x, y) => x - y)[a.length >> 1], quote: a.filter((s) => s.n <= L.zg).length / 40, versuche: 0, kraft: 0, alt, geflickt: fl.n, gold: teil(a, L.st, 2), goldSchwach: teil(b, L.st, 2), bronzeSchwach: teil(b, L.st, 0), jeZug: g.length ? g.reduce((s, x) => s + x.S.punkte / x.n, 0) / g.length : 0 };
}

function baue(nr) {
  const p = (nr - 1) % 10, PROBEN = 40;
  let kraft = 1, bestes = null; const woran = {}, zaehl = (g) => { woran[g] = (woran[g] || 0) + 1; };
  for (let v = 0; v < 130; v++) {
    const L = entwurf(nr, v, kraft);
    if (L.schlecht || !L.ziele.length) { zaehl('Entwurf'); kraft = Math.max(0.35, kraft * 0.96); continue; }
    const sp = [];
    let niete = 0;
    for (let k = 0; k < PROBEN; k++) {
      const seed = nr * 1009 + k * 9176 + 1;
      const e = B.partie(L, seed, KAPPE, { patzer: PATZER });
      if (e.ok) sp.push({ seed, n: e.n, ms: e.ms, w: L.w, S: e.S }); else if (++niete > 4) break;
    }
    if (niete > 4) { zaehl('zu schwer'); kraft = Math.max(0.35, kraft * 0.88); continue; }
    sp.sort((a, b) => a.n - b.n);
    const med = sp[sp.length >> 1].n;
    if (med > BIS[p]) { zaehl('zu lang'); kraft = Math.max(0.35, kraft * 0.9); continue; }
    // findet sich lange nichts, darf es auch etwas kürzer sein
    const min = (nr <= 3 ? 3 + nr : nr <= 10 ? Math.min(10, VON[p]) : VON[p]) - Math.floor(v / 12) - Math.max(0, Math.floor((v - 50) / 5));
    if (med < min) { zaehl('zu kurz'); kraft = Math.min(5, kraft * 1.12); continue; }
    // Zugzahl aus der Verteilung, dazu etwas Luft für Menschen
    const q = sp[Math.min(sp.length - 1, Math.ceil(ANTEIL[p] * PROBEN) - 1)].n;
    if (q > 41) { zaehl('Streuung'); kraft = Math.max(0.35, kraft * 0.93); continue; }
    const luft = nr <= 10 ? 5 : p === 0 ? 4 : p === 9 || p === 7 ? 1 : 2;
    L.zg = Math.max(8, q + luft);
    L.st = schwellen(L, sp);
    // fünf Startwerte mit belegter Lösung, die noch mindestens einen Zug übrig lässt
    const lo = [];
    const nimm = (s) => {
      if (lo.length >= 5 || s.n > L.zg - 1) return;
      const S = K.neu(L, s.seed, {}), pk = K.packe(S, s.ms);
      const t = B.pruefe(L, s.seed, pk);
      if (t.ok && t.rest >= 1) lo.push([s.seed, pk]);
    };
    // Das erste Brett ist eher knifflig, nach jedem Fehlversuch kommt ein etwas freundlicheres
    const gut = sp.filter((x) => x.n <= L.zg - 1), dran = new Set();
    for (const a of [0.72, 0.6, 0.48, 0.36, 0.2]) { let i = Math.floor(gut.length * a); while (dran.has(i) && i > 0) i--; if (gut[i] && !dran.has(i)) { dran.add(i); nimm(gut[i]); } }
    for (let i = gut.length >> 1; i >= 0 && lo.length < 5; i--) if (!dran.has(i)) { dran.add(i); nimm(gut[i]); }
    for (let k = 0; lo.length < 5 && k < 60; k++) { const seed = nr * 1013 + k * 7331 + 400001; const e = B.partie(L, seed, L.zg - 1, { patzer: PATZER }); if (e.ok) nimm({ seed, n: e.n, ms: e.ms }); }
    if (lo.length < 5) { zaehl('Lösungen'); kraft *= 0.93; continue; }
    L.lo = lo;
    bestes = { L, med, quote: sp.filter((s) => s.n <= L.zg).length / PROBEN, versuche: v + 1, kraft };
    break;
  }
  if (!bestes) throw new Error('kein Entwurf gefunden: ' + JSON.stringify(woran));
  return bestes;
}

self.onmessage = (e) => {
  const { nr, L } = e.data;
  const t = Date.now();
  try {
    const r = L ? neueSchwellen(nr, L) : baue(nr);
    postMessage({ nr, r, ms: Date.now() - t });
  } catch (x) { postMessage({ nr, fehler: String(x && x.stack || x) }); }
};
