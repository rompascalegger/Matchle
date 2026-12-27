/* Matchle – Brettanzeige.
   Bekommt vom Regelkern fertige Phasen (Tausch, Treffer, Fallen, Runde) und spielt sie als Animation ab.
   Führt dafür eine eigene Kopie des Bretts (feld, steine) und gleicht sie am Ende jedes Zuges ab. */
(function () {
  'use strict';
  const M = self.Matchle, K = M.Kern, E = M.Effekte, B = M.Zeichnen, TAU = Math.PI * 2;
  const F = M.FARBEN;
  let leinwand, c, dpr = 1, BW = 0, BH = 0, platz;
  let S = null, w = 0, h = 0, f = 60, x0 = 0, y0 = 0, st = null;
  let feld = [], steine = new Map(), grund = null;
  let zeit = 0, tempo = 1, letzt = 0, laeuft = false;
  let uhr = [], tweens = [];
  let maul = null, birne = 1, regen = null, schirm = 0, dunkel = 0, dunkelZiel = 0;
  let wahl = -1, zug = null, sperre = false, puffer = null, funkbar = null, wahlId = 0, werkzeug = null, pfad = [], tipp = null, tippZeit = 0, zeiger = -1, zeigen = false;
  let holz = null, sammel = null, auftritt = 0;
  const H = {};                 // Rückrufe der App: zug, werkzeug, zielFlug, zielStand, zuege, nein

  // Geräusche. Beim Vorholen einer Runde kommt jedes nur einmal, sonst träfen alle auf denselben Augenblick
  const ton = (n, a) => { if (springt) { if (springt.has(n)) return; springt.add(n); } M.Ton.spiel(n, a); };

  /* Worte erscheinen in der Zeile über dem Brett, nie auf den Steinen. Ein neues Wort löst das alte ab. */
  let wortDa = null;
  function wort(t, farbe, d) {
    if (!S) return; const el = document.getElementById('hinweis'), r = el && el.getBoundingClientRect(), hoch = r && r.height ? r.height : f * 0.7, y = r && r.height ? r.top + r.height / 2 : y0 - f * 0.7; d = d || 1.15;
    if (wortDa) wortDa.l = Math.min(wortDa.l, 0.04); wortDa = E.text(x0 + w * f / 2, y, t, farbe, Math.min(36, hoch * 0.74, BW * 1.25 / Math.max(6, t.length)), { d, vy: 0 }); if (H.wort) H.wort(d * 1000);
  }
  /* Punkte sichtbar machen: Jede Runde einer Kettenreaktion zeigt über dem Brett, was sie gebracht hat und wie stark
     die Kette zählt. Am Ende eines Zuges mit mehreren Runden steht die Summe da. */
  const gut = { plus: 0, k: 0, alt: 0, zug: 0, runden: 0 };
  function punktwort(titel, farbe) { const f = M.Kern.kette(gut.k), z = gut.plus > 0 ? '+' + M.zahl(gut.plus) + (f > 1 ? (titel ? ' × ' : '  Kette × ') + String(f).replace('.', ',') : '') : ''; if (titel || z) wort([titel, z].filter(Boolean).join(' '), farbe || (gut.k > 1 ? '#ffc93c' : '#fff3c0'), 1.25); }
  function runde(p) {
    if (p.s == null) return; gut.plus = p.s - gut.alt; gut.alt = p.s; const t = p.ev && p.ev.find((e) => e.e === 'treffer'); if (t) gut.k = t.k;
    if (gut.plus <= 0 || (p.ev && p.ev.some((e) => e.e === 'restzug'))) return; gut.zug += gut.plus; gut.runden++; if (p.p !== 'funkt') punktwort();
  }
  const zuf = E.zuf, X = (i) => x0 + (i % w + 0.5) * f, Y = (i) => y0 + (((i / w) | 0) + 0.5) * f;
  // hx, hy: Rückstand der Anzeige nach einem Vorholen, er schmilzt in Sekundenbruchteilen weg
  const px = (s) => x0 + (s.x + 0.5 + s.ox + s.hx) * f, py = (s) => y0 + (s.y + 0.5 + s.oy + s.hy) * f;

  // ---------- Zeit ----------
  const aus = { raus: (t) => 1 - (1 - t) ** 3, rein: (t) => t * t * t, sanft: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), ueber: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, feder: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 13)), gerade: (t) => t };
  const nach = (ms, fn) => { if (ms <= 0) fn(); else uhr.push({ t: zeit + ms, fn }); };
  const pause = (ms) => new Promise((r) => { uhr.push({ t: zeit + ms, fn: r }); });
  function tw(o, ziel, ms, e, warte, fertig) { tweens.push({ o, ziel, von: null, ms, e: e || aus.raus, t: -(warte || 0), fertig }); }
  let finale = null; // Schlussfeuerwerk: { t: echte Sekunden seit Beginn, tipp: vorspulen }
  let springt = null, dann = null, eilig = false, funkZahl = 0, seit = 0, laengst = 0; // Vorholen läuft (gespielte Geräusche), was danach kommt, nächster Tausch kürzer, Zähler
  const zeitlupe = (t, ms) => { if (E.ruhig || springt) return; tempo = t; setTimeout(() => { tempo = 1; }, ms); };

  // ---------- Aufbau ----------
  function neuerStein(it, i) { return { id: it.id, k: it.k, c: it.c, sp: it.sp, fm: it.fm, t: it.t, hp: it.hp, x0: it.x, x: i % w, y: (i / w) | 0, ox: 0, oy: 0, hx: 0, hy: 0, vx: 0, vy: 0, sx: 1, sy: 1, r: 0, al: 1, weiss: 0, sq: 0, vsq: 0, ph: Math.random() * 9, i, bahn: null, weg: 0, z: 0, rad: 0 }; }
  function lade(zustand) {
    S = zustand; gut.alt = S.punkte; w = S.w; h = S.h; st = S.L._st; steine.clear(); uhr = []; tweens = []; E.leeren(); zoom = 0; wahl = -1; zug = null; puffer = null; funkbar = null; werkzeug = null; tipp = null; sammel = null; wortDa = null; dann = null; eilig = false; tempo = 1; finale = null; dunkel = dunkelZiel = 0;
    feld = S.z.map((z) => (z ? { bed: z.bed, hon: z.hon, gl: z.gl, glz: z.gl ? 1 : 0, cov: z.cov && { t: z.cov.t, hp: z.cov.hp }, cs: 1, wr: z.wr, wb: z.wb, zuck: 0 } : null));
    S.z.forEach((z, i) => { if (z && z.it) steine.set(z.it.id, neuerStein(z.it, i)); });
    maul = S.maul && { p: S.maul.p, taub: S.maul.taub, auf: 1 }; birne = S.birne; regen = S.regen && { c: S.regen.c, d: S.regen.d, x: S.regen.c }; schirm = S.schirm;
    masse();
  }
  /** Nach jedem Zug: Anzeige und Regelkern müssen dasselbe Brett zeigen. */
  function abgleich() {
    if (abw) vergleiche();
    const da = new Set();
    S.z.forEach((z, i) => {
      if (!z) return; const v = feld[i];
      v.bed = z.bed; v.hon = z.hon; v.gl = z.gl; v.wr = z.wr; v.wb = z.wb; if (!z.cov) v.cov = null; else if (!v.cov || v.cov.t !== z.cov.t || v.cov.hp !== z.cov.hp) v.cov = { t: z.cov.t, hp: z.cov.hp };
      if (z.it) {
        da.add(z.it.id); let s = steine.get(z.it.id); if (!s) { s = neuerStein(z.it, i); steine.set(z.it.id, s); }
        s.c = z.it.c; s.sp = z.it.sp; s.fm = z.it.fm; s.t = z.it.t; s.hp = z.it.hp; s.i = i; s.weg = 0; s.bahn = null; s.al = 1; const zx = i % w, zy = (i / w) | 0;
        if (Math.abs(s.x - zx) + Math.abs(s.y - zy) > 0.01) { s.x = zx; s.y = zy; }
      }
    });
    for (const [id, s] of steine) if (!da.has(id) && !s.weg) steine.delete(id);
    if (S.maul) { maul = maul || {}; maul.p = S.maul.p; maul.taub = S.maul.taub; } else maul = null;
    birne = S.birne; schirm = S.schirm;
    if (wahl >= 0) { const z = S.z[wahl]; if (!z || !z.it || z.it.id !== wahlId) wahl = feldVon(wahlId); }
  }

  // Nur für Tests: zeichnet auf, wo die Anzeige vom Regelkern abweicht (siehe tools/anzeige.html)
  let abw = null;
  function vergleiche() {
    const da = new Set(), sag = (t, i) => abw.push(`Level ${S.L.nr}, Zug ${S.zugNr}, Feld ${i}: ${t}`);
    S.z.forEach((z, i) => {
      if (!z) return; const v = feld[i], ct = (q) => (q ? q.t + q.hp : '-');
      if (v.bed !== z.bed) sag(`Asche ${v.bed} statt ${z.bed}`, i); if (!v.hon !== !z.hon) sag('Honig', i); if ((v.gl > 0) !== (z.gl > 0)) sag(`Glut ${v.gl} statt ${z.gl}`, i); if (ct(v.cov) !== ct(z.cov)) sag(`Deckel ${ct(v.cov)} statt ${ct(z.cov)}`, i); if (!v.wr !== !z.wr || !v.wb !== !z.wb) sag('Mauer', i);
      const it = z.it; if (!it) return; da.add(it.id); const s = steine.get(it.id); if (!s || s.weg) return sag(`${it.t || 'Stein'} fehlt`, i);
      if (Math.abs(s.x - i % w) + Math.abs(s.y - ((i / w) | 0)) > 0.02) sag(`${it.t || 'Stein'} steht falsch (${s.x.toFixed(2)}/${s.y.toFixed(2)})`, i); if (s.sp !== it.sp || s.t !== it.t || (s.k === 0 && !s.sp && s.c !== it.c)) sag(`falsches Bild ${s.c}/${s.sp}/${s.t} statt ${it.c}/${it.sp}/${it.t}`, i); if (it.t && it.t !== 'maulwurf' && s.hp !== it.hp) sag(`${it.t}: Zustand ${s.hp} statt ${it.hp}`, i);
      if (s.i !== i) sag('Feldnummer', i); if (Math.abs(s.sx - 1) + Math.abs(s.sy - 1) > 0.5 || s.al < 0.9) sag(`Grösse ${s.sx.toFixed(2)}`, i);
    });
    for (const [id, s] of steine) if (!da.has(id) && !s.weg) sag(`${s.t || 'Stein'} zu viel`, s.i);
  }

  // ---------- Masse und fester Untergrund ----------
  function masse() {
    dpr = Math.min(2, window.devicePixelRatio || 1); BW = window.innerWidth; BH = window.innerHeight;
    if (leinwand.width !== Math.round(BW * dpr) || leinwand.height !== Math.round(BH * dpr)) { leinwand.width = Math.round(BW * dpr); leinwand.height = Math.round(BH * dpr); }
    if (!S) return;
    const r = platz.getBoundingClientRect(), rand = 0.36;
    const nf = Math.max(20, Math.floor(Math.min((r.width - 4) / (w + 0.4), (r.height - 8) / (h + rand * 2), 88)));
    if (nf !== f) B.leeren(); f = nf;
    x0 = Math.round(r.left + (r.width - w * f) / 2); y0 = Math.round(r.top + (r.height - h * f) / 2);
    maleGrund();
  }
  // Umriss aller offenen Felder als ein Pfad mit runden Ecken
  function umriss(dick) {
    const p = new Path2D(), on = (r, q) => r >= 0 && q >= 0 && r < h && q < w && st.on[r * w + q];
    for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) {
      if (!on(r, q)) continue; const o = on(r - 1, q), u = on(r + 1, q), l = on(r, q - 1), e = on(r, q + 1), R = f * 0.2 + dick;
      p.roundRect(q * f - dick, r * f - dick, f + dick * 2, f + dick * 2, [o || l ? 0 : R, o || e ? 0 : R, u || e ? 0 : R, u || l ? 0 : R]);
    }
    return p;
  }
  let klipp = null;
  function maleGrund() {
    const rd = f * 0.7, W = w * f + rd * 2, HH = h * f + rd * 2;
    grund = document.createElement('canvas'); grund.width = Math.ceil(W * dpr); grund.height = Math.ceil(HH * dpr); grund.rd = rd;
    const g = grund.getContext('2d'); g.scale(dpr, dpr); g.translate(rd, rd);
    // Schachtelrand: Tusche, Karton, Reibfläche
    g.save(); g.translate(0, f * 0.1); g.fillStyle = 'rgba(10,4,24,.5)'; g.fill(umriss(f * 0.3)); g.restore();
    g.fillStyle = B.TUSCHE; g.fill(umriss(f * 0.29)); g.fillStyle = B.PAPIER; g.fill(umriss(f * 0.235)); g.fillStyle = '#d8352a'; g.fill(umriss(f * 0.15)); g.fillStyle = B.TUSCHE; g.fill(umriss(f * 0.075));
    klipp = umriss(0);
    for (let i = 0; i < w * h; i++) {
      if (!st.on[i]) continue; const q = i % w, r = (i / w) | 0;
      g.fillStyle = (q + r) % 2 ? '#352a5c' : '#3d3168'; g.fillRect(q * f, r * f, f, f);
      g.fillStyle = 'rgba(255,255,255,.045)'; g.beginPath(); g.roundRect(q * f + f * 0.06, r * f + f * 0.06, f * 0.88, f * 0.88, f * 0.16); g.fill();
      if (st.band[i] >= 0) { g.fillStyle = '#4e5880'; g.fillRect(q * f, r * f, f, f); g.fillStyle = '#5f6b98'; g.fillRect(q * f + f * 0.07, r * f + f * 0.07, f * 0.86, f * 0.86); }
      if (st.aus[i]) { g.fillStyle = '#ffc93c'; g.strokeStyle = B.TUSCHE; g.lineWidth = f * 0.05; const m = q * f + f / 2, y = r * f + f * 1.13; g.beginPath(); g.moveTo(m - f * 0.17, y - f * 0.09); g.lineTo(m + f * 0.17, y - f * 0.09); g.lineTo(m, y + f * 0.12); g.closePath(); g.stroke(); g.fill(); }
    }
    // Kaminrohre: Öffnungen in Paarfarben
    const rohr = ['#3b7fe0', '#e23b3f', '#2fa866', '#f7b51c', '#a350c9', '#ff8a3c', '#4fc3c7', '#ff7ab0', '#e9e0cf'];
    (S.L.tor || []).forEach(([a, b], k) => {
      for (const [i, unten] of [[a, 1], [b, 0]]) { const q = i % w, r = (i / w) | 0, y = unten ? (r + 1) * f - f * 0.09 : r * f - f * 0.09; g.fillStyle = B.TUSCHE; g.beginPath(); g.roundRect(q * f + f * 0.05, y - f * 0.03, f * 0.9, f * 0.24, f * 0.07); g.fill(); g.fillStyle = rohr[k % 9]; g.beginPath(); g.roundRect(q * f + f * 0.1, y + f * 0.02, f * 0.8, f * 0.14, f * 0.04); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(q * f + f * 0.16, y + f * 0.04, f * 0.4, f * 0.035); }
    });
  }

  // ---------- Ereignisse ----------
  const SPLITTER = { kiste: ['#c98a4a', '#e3a963', '#8d5524'], kette: ['#aeb9d2', '#f0b23a', '#7f8bab'], kohle: ['#3c3450', '#5a5074', '#ff8a3c'], eis: ['#d9f3ff', '#a9d8f5', '#ffffff'], wachs: ['#ffe6b0', '#fffaf0', '#dfa75c'], siegel: ['#fbeed3', '#e23b3f', '#dcc08d'], mauer: ['#d35b3e', '#93301f', '#f3cfa8'], granit: ['#8a90a6', '#b0b6c9', '#5f657f'], laterne: ['#e23b3f', '#ffd65a', '#f0b23a'], gitter: ['#8490b4', '#cdd6ee', '#f0b23a'], spinne: ['#8a5cc7', '#cfb0f5', '#f1ecff'], netz: ['#f1ecff', '#cfc8de'], schaum: ['#f4fbff', '#b9d3e6'], tresor: ['#4b7f8c', '#6fa9b3', '#f0b23a'], wirbel: ['#d8f1f0', '#7cbfc8', '#3f8498'], birne: ['#ffd23f', '#fff6c8', '#2f9e5a'], kugel: ['#4fc3c7', '#d6fbff', '#e23b3f'], maulwurf: ['#9a6238', '#d09a66', '#5e3516'], loescher: ['#e23b3f', '#c8d2ea', '#50466b'], zwilling: ['#f06aa8', '#ffc1dc', '#a72a6d'], geist: ['#eef0ff', '#a9aee0', '#ffffff'], speier: ['#8f98b5', '#6e7793', '#ffd23f'], paket: ['#d8a262', '#e23b3f'], rauch: ['#cfc8de'], katze: ['#7c69b3', '#b2a2e2'] };
  const KLANG = { kiste: 'holz', kohle: 'stein', granit: 'stein', eis: 'glas', kugel: 'glas', zwilling: 'glas', birne: 'glas', kette: 'klirr', gitter: 'klirr', tresor: 'klirr', loescher: 'klirr', siegel: 'holz', mauer: 'stein', speier: 'stein', maulwurf: 'holz', laterne: 'glas' };
  const stoss = (x, y, kraft, rad) => { if (E.ruhig) kraft *= 0.3; for (const s of steine.values()) { if (s.k === 2 || s.weg) continue; const dx = s.x + 0.5 - (x - x0) / f, dy = s.y + 0.5 - (y - y0) / f, d = Math.hypot(dx, dy); if (d > rad || d < 0.1) continue; const q = kraft * (1 - d / rad); s.vx += dx / d * q; s.vy += dy / d * q; } };
  const splitter = (i, t, n, kraft) => E.scherben(X(i), Y(i), SPLITTER[t] || ['#fff'], n, kraft || f * 5.4, f * 0.12);
  const amStein = (i) => { for (const s of steine.values()) if (s.i === i && !s.weg) return s; return null; };
  function entferne(s, ms) { s.weg = 1; nach(ms, () => steine.delete(s.id)); }
  // Einfache Treffer ziehen sich schnell zusammen. Von Feuerwerk getroffene Steine blähen sich auf, glühen und bersten
  function verbrenne(s, art) {
    const g = F[s.c] ? F[s.c].f : '#ffc93c', x = px(s), y = py(s), X2 = art === 'x';
    s.weiss = 1; tw(s, { sx: X2 ? 1.5 : 1.28, sy: X2 ? 1.5 : 1.28 }, X2 ? 120 : 70, aus.raus); tw(s, { sx: 0, sy: 0, r: zuf(-0.9, 0.9) }, X2 ? 200 : 150, aus.rein, X2 ? 120 : 70); entferne(s, X2 ? 325 : 225);
    nach(X2 ? 110 : 55, () => {
      E.funken(x, y, g, X2 ? 11 : 7, f * (X2 ? 7 : 5.2)); E.flammen(x, y, f * (X2 ? 0.5 : 0.42), 3); E.licht(x, y, f * 0.95, g, X2 ? 0.24 : 0.3); if (F[s.c]) E.scherben(x, y, [F[s.c].g, F[s.c].h, F[s.c].d], X2 ? 5 : 3, f * (X2 ? 6 : 4.2), f * 0.1);
      if (art === 'm') E.ring(x, y, f * 0.62, g, { d: 0.3, b: 4 }); if (X2) nach(zuf(150, 340), () => { E.blitz(x + zuf(-0.3, 0.3) * f, y + zuf(-0.3, 0.3) * f, f * 0.42, '#fff6d6', 0.34); E.funken(x, y, g, 3, f * 2.4, { g: 90, dauer: 1.5 }); });
    });
  }
  /* Nachspiel jeder Explosion: Das Brett springt kurz auf dich zu, die Zeit stockt einen Moment, dann laufen zwei Druckwellen
     nach und Glitzer regnet herab. n: Wucht von 1 bis 3 */
  let zoom = 0;
  function pracht(x, y, n, farbe) {
    zoom = Math.min(0.075, Math.max(zoom, 0.014 + n * 0.015)); zeitlupe(0.3, 40 + n * 25); ton('knistern', n); E.licht(x, y, f * (1.4 + n * 0.6), farbe, 0.16);
    for (let q = 0; q < n + 1; q++) nach(110 + q * 130, () => E.ring(x, y, f * (1.5 + n * 0.9 + q * 0.9), q % 2 ? '#ffffff' : farbe, { b: 6 + n * 3, d: 0.55 }));
    for (let q = 0; q < 5 + n * 5; q++) nach(200 + q * 38, () => { const a = zuf(0, TAU), r = f * zuf(0.4, 1.4 + n * 1.1), u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; E.blitz(u, v, f * zuf(0.2, 0.46), q % 3 ? '#fff6d6' : farbe, 0.42); E.funken(u, v, q % 2 ? farbe : '#ffe27a', 3, f * 2, { g: 170, dauer: 1.7 }); });
    if (n > 1) nach(120, () => E.konfetti(x, y, 8 * n, null, f * 8));
  }
  const zielBild = (t, col) => (t === 'farbe' ? ['stein' + col] : ['_' + t]);

  const EV = {
    treffer(e) {
      ton('treffer', e.k);
      if (e.mach >= 0) { sammel = sammel || new Map(); e.z.forEach((i) => sammel.set(i, e.mach)); }
      let mx = 0, my = 0; e.z.forEach((i) => { mx += X(i); my += Y(i); }); mx /= e.z.length; my /= e.z.length;
      E.licht(mx, my, f * (1.2 + e.z.length * 0.22), F[e.c].f, 0.4);
      if (e.k >= 3 && EV.wort !== e.k) { EV.wort = e.k; const q = Math.min(4, e.k - 3); punktwort(['Heiss!', 'Lodernd!', 'Feurig!', 'Inferno!', 'Matchle!'][q], ['#ffe27a', '#ffc93c', '#ff9a3c', '#ff6a3c', '#ff5fa2'][q]); E.ruettel(Math.min(10, 2 + e.k)); }
    },
    weg(e) {
      const s = steine.get(e.id); if (!s) return;
      if (sammel && sammel.has(e.i) && e.art === 'm') { const j = sammel.get(e.i); s.weiss = 0.7; s.z = 2; tw(s, { x: j % w, y: (j / w) | 0, sx: 0.55, sy: 0.55 }, 190, aus.rein); entferne(s, 195); E.funken(px(s), py(s), F[s.c].f, 3, f * 3); } else verbrenne(s, e.art);
      if (e.art === 'x') ton('funke'); if (e.t === 'zuender') wort('Entschärft', '#8fe0a0'); if (e.t === 'schluessel') E.blitz(X(e.i), Y(e.i), f, '#ffd23f', 0.5);
    },
    mach(e) {
      const alt = e.alt && steine.get(e.alt); if (alt) steine.delete(e.alt);
      const s = neuerStein({ id: e.id, k: 0, c: -1, sp: e.s, fm: e.fm, t: '', hp: 0, x: 0 }, e.i); s.sx = s.sy = 0.2; s.weiss = 1; s.z = 1; steine.set(e.id, s); tw(s, { sx: 1, sy: 1 }, 420, aus.feder);
      ton('mach'); E.ring(X(e.i), Y(e.i), f * 1.05, '#ffd76a', { b: 6 }); E.blitz(X(e.i), Y(e.i), f * 1.1, '#fff3b0', 0.4); E.funken(X(e.i), Y(e.i), '#ffc93c', 14, f * 5.5); sammel = null;
      if (e.form) { wort(M.PU[M.FWNAME[e.s]].n + '!', '#ffd76a', 1); for (let q = 0; q < 8; q++) { const a = q * TAU / 8; nach(60 + q * 22, () => E.blitz(X(e.i) + Math.cos(a) * f * 0.8, Y(e.i) + Math.sin(a) * f * 0.8, f * 0.3, '#fff3b0', 0.4)); } }
      if (H.neuesFeuerwerk) H.neuesFeuerwerk(e.s);
    },
    wandel(e) {
      const s = steine.get(e.id); if (!s) return; const los = () => { s.c = -1; s.sp = e.s; s.fm = e.fm; s.sx = s.sy = 0.3; s.weiss = 1; tw(s, { sx: 1, sy: 1 }, 380, aus.feder); E.funken(X(e.i), Y(e.i), '#ffc93c', 12, f * 5); E.ring(X(e.i), Y(e.i), f, '#ffd76a', {}); ton('mach'); };
      if (e.von === -2 && holz) { const p = holzSpitze(); E.flug({ x1: p.x, y1: p.y, x2: X(e.i), y2: Y(e.i), by: -40, d: 260, g: f * 0.22, spur: '#ffb52e', fertig: los }); } else if (e.von >= 0) E.flug({ x1: X(e.von), y1: Y(e.von), x2: X(e.i), y2: Y(e.i), by: -f, d: 220, g: f * 0.2, spur: '#cfe0ff', fertig: los }); else los();
    },
    ziel(e) { if (H.zielFlug) H.zielFlug(e, X(e.i), Y(e.i), zielBild(e.t, e.c)); },
    punkte(e) { if (H.punktFlug) H.punktFlug(X(e.i), Y(e.i), e.p); },
    extrazug(e) { if (H.zuege) H.zuege(e.mv); wort('+1 Zug', '#8fe0a0', 1.3); ton('zielvoll'); if (holz) { const p = holzSpitze(); E.funken(p.x, p.y, '#8fe0a0', 22, 280); E.licht(p.x, p.y, 70, '#ffd76a', 0.5); } },
    glut(e) { ton('glimm'); e.z.forEach((i) => { const v = feld[i]; v.gl = e.n; tw(v, { glz: 1 }, 320); E.funken(X(i), Y(i), '#ff9a3c', 3, f * 1.6, { g: -90 }); }); },
    glutbrand(e) {
      ton('glut'); E.ruettel(3 + e.z.length * 0.5); if (e.z.length >= 5) punktwort('Glutbrand!', '#ffb04a');
      for (const [i] of e.z) feld[i].gl = 0;
      for (const [i, d] of e.z) nach(d * 55, () => { const v = feld[i]; if (!v.gl) tw(v, { glz: 0 }, 260); E.flammen(X(i), Y(i) + f * 0.2, f * 0.62, 7, { v: 1.7 }); E.licht(X(i), Y(i), f * 1.15, '#ff7a1f', 0.45); E.funken(X(i), Y(i), '#ffc93c', 5, f * 4, { hoch: f * 3 }); });
    },
    kuehl(e) { for (const [i, g] of e.z) { feld[i].gl = g; if (!g) tw(feld[i], { glz: 0 }, 420); } },
    zisch(e) { if (!feld[e.i]) return; feld[e.i].gl = 0; tw(feld[e.i], { glz: 0 }, 200); E.rauch(X(e.i), Y(e.i), f * 0.5, 4); ton('zisch'); },
    asche(e) { feld[e.i].bed = e.hp; ton('asche'); E.rauch(X(e.i), Y(e.i), f * 0.42, 3, { a: 0.7 }); E.scherben(X(e.i), Y(e.i), ['#b7b0c4', '#8d859b', '#6d657d'], 5, f * 3.6, f * 0.075, { rund: 1 }); },
    honigweg(e) { feld[e.i].hon = 0; E.scherben(X(e.i), Y(e.i), ['#ffab1f', '#ffd76a', '#d97c06'], 9, f * 4, f * 0.12, { rund: 1 }); },
    tropf(e) { feld[e.i].hon = 0; feld[e.j].hon = 1; feld[e.j].cs = 0.3; tw(feld[e.j], { cs: 1 }, 300, aus.ueber); },
    deckelweg(e) { const v = feld[e.i]; v.cov = null; ton(KLANG[e.t] || 'asche'); if (e.t === 'rauch') E.rauch(X(e.i), Y(e.i), f * 0.7, 6, { w: 3 }); else { splitter(e.i, e.t, 9); E.ring(X(e.i), Y(e.i), f * 0.7, '#ffffff', { d: 0.25, b: 4 }); } const s = amStein(e.i); if (s) { s.vsq = 9; } },
    deckel(e) { const v = feld[e.i]; v.cov = { t: e.t, hp: e.hp }; v.zuck = 1; splitter(e.i, e.t, 5, f * 4); ton(KLANG[e.t] || 'klirr'); },
    mauer(e) { const v = feld[e.i], r = e.s === 'r'; if (r) v.wr = 0; else v.wb = 0; const x = X(e.i) + (r ? f / 2 : 0), y = Y(e.i) + (r ? 0 : f / 2); E.scherben(x, y, SPLITTER.mauer, 9, f * 4.4, f * 0.11); E.rauch(x, y, f * 0.3, 2); ton('stein'); },
    bruch(e) {
      const s = steine.get(e.id), gr = e.t === 'laterne' || e.t === 'speier'; if (s) steine.delete(e.id); if (gr) for (const q of [...steine.values()]) if (q.t === 'teil' && q.x0 === e.i) steine.delete(q.id);
      const x = X(e.i) + (gr ? f / 2 : 0), y = Y(e.i) + (gr ? f / 2 : 0);
      E.scherben(x, y, SPLITTER[e.t] || ['#fff'], gr ? 26 : 12, f * (gr ? 9 : 5.6), f * (gr ? 0.2 : 0.13)); E.ring(x, y, f * (gr ? 2.4 : 0.85), '#fff3d0', { b: gr ? 14 : 6 }); E.rauch(x, y, f * (gr ? 1.2 : 0.45), gr ? 9 : 3); ton(KLANG[e.t] || 'holz'); E.ruettel(gr ? 16 : 2.5); stoss(x, y, gr ? 14 : 3, gr ? 5 : 1.6);
      if (e.t === 'geist') E.rauch(x, y, f * 0.8, 7, { a: 0.9 }); if (e.t === 'gitter') ton('zielvoll');
    },
    riss(e) { const s = steine.get(e.id); if (!s) return; s.hp = e.hp; if (e.still) return; s.weiss = 0.8; s.vsq = 12; s.rad = 1; splitter(e.i, e.t, s.t === 'laterne' || s.t === 'speier' ? 9 : 5, f * 4.4); ton(KLANG[e.t] || 'holz'); if (e.t === 'laterne') E.flammen(X(e.i) + f / 2, Y(e.i) + f / 2, f * 0.8, 6); if (e.t === 'speier') E.ruettel(5); },
    klirr(e) { const s = amStein(e.i); if (s) { s.rad = 0.7; s.vsq = 5; } E.funken(X(e.i), Y(e.i), '#dfe8ff', 4, f * 3); ton('klirr'); },
    heil(e) { const s = steine.get(e.id); if (s) { s.hp = 1; s.weiss = 0.7; } E.blitz(X(e.i), Y(e.i), f * 0.8, '#ffc1dc', 0.4); },
    katze(e) {
      feld[e.i].cov = null; ton('miau'); wort(e.j < 0 ? 'Miau!' : 'Mrrr!', '#e5d8ff', 0.9);
      const von = { x1: X(e.i), y1: Y(e.i), bild: B.bild('katze', Math.round(f * dpr), e.hp), bg: Math.round(f * dpr) * 1.5, g: f * 1.5, hop: 0.35 };
      if (e.j < 0) E.flug(Object.assign(von, { x2: X(e.i) + (e.i % w < w / 2 ? -1 : 1) * BW * 0.6, y2: Y(e.i) - f, by: -f * 4, d: 700, dreh: 0.4 }));
      else { const v = feld[e.j], q = v.cov = { t: 'katze', hp: e.hp }; v.cs = 0; E.flug(Object.assign(von, { x2: X(e.j), y2: Y(e.j), by: -f * 2.2, d: 360, fertig: () => { if (v.cov !== q) return; v.cs = 1.25; tw(v, { cs: 1 }, 260, aus.ueber); } })); }
    },
    // Der Frosch steigt hoch, bleibt am Scheitel fast stehen und saust dann aufs Ziel, um das sich ein Kreis zusammenzieht
    sprung(e) {
      ton('sprung'); const n = Math.round(f * dpr), x2 = X(e.j), y2 = Y(e.j), bahn = { x1: X(e.i), y1: Y(e.i), x2, y2, by: -f * 3.3, d: 550, ease: (t) => (t < 0.62 ? 0.56 * (1 - Math.pow(1 - t / 0.62, 2)) : 0.56 + 0.44 * Math.pow((t - 0.62) / 0.38, 2)) };
      E.zielkreis(x2, y2, f * 0.62, '#b6f2a6', 0.56);
      E.flug(Object.assign({ g: f * 1.5, bg: n * 1.5, hop: 0.95, bild: B.bild('fw3', n), spur: '#8fe07a', spurr: f * 0.22, dreh: TAU }, bahn));
      if (e.last) E.flug(Object.assign({ g: f * 0.95, bg: n * 1.5, bild: B.bild('fw' + e.last, n) }, bahn, { y1: bahn.y1 - f * 0.4, y2: y2 - f * 0.4 }));
    },
    landung(e) { const x = X(e.j), y = Y(e.j); ton('landung'); E.ring(x, y, f * 1.7, '#b6f2a6', { b: 10 }); E.ring(x, y, f * 0.95, '#ffffff', { b: 6, d: 0.26 }); E.licht(x, y, f * 1.7, '#b6f2a6', 0.34); E.funken(x, y, '#d6ffb0', 20, f * 7.5); E.rauch(x, y + f * 0.3, f * 0.7, 5, { w: 3, a: 0.45 }); E.ruettel(8); stoss(x, y, 9, 2.8); },
    kombo(e) { for (const id of [e.ia, e.ib]) steine.delete(id); const x = X(e.i), y = Y(e.i); E.licht(x, y, f * 3, '#fff3b0', 0.5); E.blitz(x, y, f * 2.6, '#ffffff', 0.45); E.ring(x, y, f * 2.6, '#ffd76a', { b: 12 }); E.aufblitzen(0.4, '#fff3d0'); zeitlupe(0.42, 260); E.ruettel(8); },
    boom(e) {
      if (e.id) steine.delete(e.id); const x = X(e.i), y = Y(e.i), G = e.gross;
      if (e.s === 1 || e.s === 2) {
        ton('rakete'); const b = B.bild('fw2', Math.round(f * dpr)), hz = e.s === 1; E.licht(x, y, f * 1.6, '#ffc93c', 0.35); E.ring(x, y, f * 0.9, '#ffe9a0', {});
        for (const q of G ? [-1, 0, 1] : [0]) for (const s of [-1, 1]) { const weit = hz ? (s < 0 ? x - x0 + f : x0 + w * f - x + f) : (s < 0 ? y - y0 + f : y0 + h * f - y + f); E.flug({ x1: x + (hz ? 0 : q * f), y1: y + (hz ? q * f : 0), x2: hz ? x + s * weit : x + q * f, y2: hz ? y + q * f : y + s * weit, d: weit / f * 54 + 20, warte: G ? 90 : 0, g: f * (G ? 1.7 : 1.45), bg: Math.round(f * dpr) * 1.5, bild: b, dreh: true, spur: '#ffa63c', spurr: f * 0.36, dicht: 4, funkt: 1 }); }
        E.ruettel(G ? 12 : 6); pracht(x, y, G ? 2 : 1, '#ffa63c');
      } else if (e.s === 3) { ton('landung'); E.ring(x, y, f * 1.5, '#b6f2a6', { b: 8 }); E.funken(x, y, '#d6ffb0', 14, f * 6); }
      else if (e.s === 4) {
        const R = f * (G ? 4.6 : 2.7); ton('boeller'); dunkelStoss(0.3, 220); E.licht(x, y, R * 1.25, '#ff8a2a', 0.5); E.licht(x, y, R * 0.6, '#ffffff', 0.14); E.ring(x, y, R, '#fff3c0', { b: 18 }); E.ring(x, y, R * 0.8, '#ff8a2a', { b: 12, d: 0.55 });
        E.flammen(x, y, f * (G ? 2.2 : 1.4), G ? 20 : 10, { v: 1.2, f: '#ff6a1f' }); E.funken(x, y, '#ffd23f', G ? 60 : 34, f * (G ? 15 : 10)); E.rauch(x, y, f * 1.5, G ? 14 : 8, { w: 3 }); E.scherben(x, y, ['#3a2a5e', '#f7b51c', '#8a78c4'], 9, f * 9, f * 0.13); E.ruettel(G ? 28 : 18); E.aufblitzen(G ? 0.5 : 0.26, '#fff0c0'); stoss(x, y, G ? 20 : 14, G ? 7 : 4.6); pracht(x, y, G ? 3 : 2, '#ffd23f'); nach(170, () => { E.flammen(x, y, R * 0.75, G ? 16 : 9, { v: 1.6, f: '#e8431a' }); E.funken(x, y, '#ff8a2a', 20, f * 8, { dauer: 1.4 }); });
      } else if (e.s === 5) {
        ton('rad'); dunkelStoss(0.5, 760 + (e.z || []).length * 34); const s = B.bild('fw5', Math.round(f * dpr)), r = { x1: x, y1: y, x2: x, y2: y, d: 480 + (e.z || []).length * 34, g1: f * 1.5, g2: f * 2.1, g: f * 1.6, bg: Math.round(f * dpr) * 1.5, bild: s, dreh: 26, fertig: () => { E.ring(x, y, f * 2, '#ffffff', { b: 12 }); E.konfetti(x, y, 26, null, f * 9); E.licht(x, y, f * 2.4, '#ffd76a', 0.4); pracht(x, y, 2, '#ffd76a'); } }; E.flug(r);
        const col = F[e.f] ? F[e.f].f : '#ffd76a'; (e.z || []).forEach((j, k) => nach(240 + k * 34, () => { E.zacken(x, y, X(j), Y(j), col, 0.34); E.licht(X(j), Y(j), f * 0.9, col, 0.4); const q = amStein(j); if (q) { q.weiss = 0.9; q.rad = 0.8; } })); E.ruettel(6);
      } else if (e.s === 6 || e.s === 21) {
        const M2 = e.s === 21, C1 = M2 ? '#6cc6ff' : '#ff8a2a', C2 = M2 ? '#d8f6ff' : '#fff3c0'; ton('komet'); dunkelStoss(0.45, 640); E.flug({ x1: x + BW * 0.45, y1: y - BH * 0.7, x2: x, y2: y, d: 335, g1: f * 3.4, g2: f * 2.2, g: f * 2.4, bg: Math.round(f * dpr) * 1.5, bild: B.bild('fw' + e.s, Math.round(f * dpr)), spur: C1, spurr: f * 0.8, dicht: 6, funkt: 1, fertig: () => { E.licht(x, y, f * 4.4, M2 ? '#2f7fe8' : '#ff6a1f', 0.7); E.ring(x, y, f * 4.6, C2, { b: 22, d: 0.7 }); E.flammen(x, y, f * 2.1, 14, { v: 1.4, f: M2 ? '#2f7fe8' : '#ff6a1f' }); E.funken(x, y, '#ffc93c', 64, f * 15); E.rauch(x, y, f * 2, 12, { w: 4 }); E.ruettel(30); pracht(x, y, 3, C1); E.aufblitzen(0.4, C2); stoss(x, y, 22, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) E.flug({ x1: x, y1: y, x2: x + a * w * f, y2: y + b * h * f, d: 430, g: f * 0.8, spur: C1, spurr: f * 0.9, dicht: 5 }); } });
      } else if (e.s === 7) {
        ton('nova'); dunkelStoss(0.65, 640); const b = Math.round(f * dpr); E.flug({ x1: x, y1: y, x2: x, y2: y, d: 515, g1: f * 1.4, g2: f * 3.6, g: f * 2, bg: b * 1.5, bild: B.bild('fw7', b), dreh: 5, ease: aus.rein, fertig: () => { pracht(x, y, 3, '#ffc93c'); zeitlupe(0.4, 230); E.aufblitzen(0.9, '#fff6d6'); E.licht(x, y, f * 9, '#ffd76a', 0.8); for (let q = 0; q < 3; q++) nach(q * 90, () => E.ring(x, y, f * (6 + q * 2), ['#ffffff', '#ffc93c', '#ff6a3c'][q], { b: 26, d: 0.7 })); E.funken(x, y, '#ffe27a', 110, f * 22, { dauer: 1.5 }); E.flammen(x, y, f * 3, 50, { v: 1.5 }); E.konfetti(x, y, 50, null, f * 14); E.ruettel(36); stoss(x, y, 30, 12); } });
        for (let q = 0; q < 26; q++) { const a = q * TAU / 26, r = f * zuf(3, 5); E.flug({ x1: x + Math.cos(a) * r, y1: y + Math.sin(a) * r, x2: x, y2: y, d: zuf(280, 500), g: f * 0.12, spur: '#ffe27a', spurr: f * 0.12, dicht: 1 }); }
      } else if (e.s > 7) NEUES(e, x, y);
    },
    abgabe(e) { const s = steine.get(e.id); if (s) { s.z = 3; tw(s, { y: s.y + 1.5, sx: 0.8, sy: 0.8, al: 0 }, 420, aus.rein); entferne(s, 430); } ton('zielvoll'); E.konfetti(X(e.i), Y(e.i) + f * 0.5, 16, null, f * 8); },
    maulwurf(e) { ton('holz'); if (maul) { maul.taub = 1; tw(maul, { auf: 0 }, 160, aus.rein, 220); } const s = amStein(e.i); if (s) { s.weiss = 1; s.vsq = 16; } for (let q = 0; q < 4; q++) E.blitz(X(e.i) + zuf(-0.4, 0.4) * f, Y(e.i) - zuf(0.1, 0.5) * f, f * 0.4, '#ffe27a', 0.5); wort('Erwischt!', '#ffe27a', 0.9); },
    maulauf(e) { if (!maul) return; const los = () => { maul.p = e.p; maul.taub = 0; maul.auf = 0; tw(maul, { auf: 1 }, 260, aus.ueber); E.scherben(X(e.i), Y(e.i) + f * 0.2, SPLITTER.maulwurf, 4, f * 3, f * 0.08, { rund: 1 }); }; tw(maul, { auf: 0 }, 130, aus.rein, 0, los); },
    birne(e) { birne = e.n; for (const s of steine.values()) if (s.t === 'birne' && s.x0 === e.n) { s.weiss = 1; s.vsq = 12; E.licht(px(s), py(s), f * 1.3, '#ffd23f', 0.6); } },
    schirm(e) { schirm = e.n; if (H.schirm) H.schirm(e.n); },
    band(e) { ton('schub'); e.ids.forEach((id, q) => { const s = steine.get(id); if (!s) return; const ziel = e.z[(q + 1) % e.z.length], zx = ziel % w, zy = (ziel / w) | 0; s.i = ziel; if (Math.abs(s.x - zx) + Math.abs(s.y - zy) > 1.5) { tw(s, { sx: 0, sy: 0 }, 110, aus.rein, 0, () => { s.x = zx; s.y = zy; tw(s, { sx: 1, sy: 1 }, 140, aus.ueber); }); } else tw(s, { x: zx, y: zy }, 240, aus.sanft); }); EV.bandlauf = 240; },
    knall(e) { const s = steine.get(e.id); if (s) s.hp = e.hp; ton('knall'); E.licht(X(e.i), Y(e.i), f * 2, '#ff5a2a', 0.5); E.flammen(X(e.i), Y(e.i), f, 14); E.ruettel(16); wort('−3 Züge', '#ff8d7e', 1.5); if (H.zuege) H.zuege(e.mv); },
    tick(e) { const s = steine.get(e.id); if (s) { s.hp = e.hp; s.vsq = e.hp < 4 ? 9 : 3; if (e.hp === 3) ton('warn'); } },
    wuchs(e) { ton('wuchs'); const a = steine.get(e.alt); if (a) { tw(a, { sx: 0.2, sy: 0.2 }, 180); entferne(a, 190); } const s = neuerStein({ id: e.id, k: 2, c: -1, sp: 0, t: 'wachs', hp: 1, x: 1 }, e.j); s.x = e.i % w; s.y = (e.i / w) | 0; s.sx = s.sy = 0.4; steine.set(e.id, s); tw(s, { x: e.j % w, y: (e.j / w) | 0, sx: 1, sy: 1 }, 340, aus.ueber); if (H.zielStand) H.zielStand('wachs'); },
    web(e) { const v = feld[e.j], q = v.cov = { t: e.t, hp: 1 }; v.cs = 0; const f2 = { netz: '#f1ecff', schaum: '#e6f6ff', eis: '#a9d8f5' }[e.t], s = amStein(e.i); if (s) s.vsq = 10; ton(e.t === 'netz' ? 'sprung' : 'zisch'); const g = s && s.t === 'speier' ? f / 2 : 0; E.flug({ x1: X(e.i) + g, y1: Y(e.i) + g, x2: X(e.j), y2: Y(e.j), by: -f, d: 260, g: f * 0.3, spur: f2, spurr: f * 0.26, fertig: () => { if (v.cov !== q) return; v.cs = 0.2; tw(v, { cs: 1 }, 260, aus.ueber); } }); },
    farbe(e) { const s = steine.get(e.id); if (!s) return; tw(s, { sx: 0 }, 90, aus.rein, 0, () => { s.c = e.c; s.weiss = 0.6; tw(s, { sx: 1 }, 190, aus.ueber); }); E.funken(X(e.i), Y(e.i), F[e.c].f, 6, f * 3); },
    wirbel(e) { ton('schub'); const s0 = amStein(e.i); if (s0) s0.wirb = 1; e.ids.forEach((id, q) => { const s = steine.get(id); if (!s) return; const j = e.z[(q + 1) % e.z.length]; s.i = j; tw(s, { x: j % w, y: (j / w) | 0 }, 300, aus.sanft); }); E.rauch(X(e.i), Y(e.i), f, 5, { w: 3, a: 0.4 }); },
    spuk(e) { const a = steine.get(e.id), b = steine.get(e.id2); if (a) { a.i = e.j; tw(a, { x: e.j % w, y: (e.j / w) | 0 }, 300, aus.sanft); } if (b) { b.i = e.i; tw(b, { x: e.i % w, y: (e.i / w) | 0 }, 300, aus.sanft); } },
    regen(e) { if (regen) { regen.d = e.d; regen.c = e.c; tw(regen, { x: e.c }, 520, aus.sanft); } },
    zuege(e) { if (H.zuege) H.zuege(e.mv); if (holz) { const p = holzSpitze(); E.funken(p.x, p.y, '#ffd76a', 24, 300); E.licht(p.x, p.y, 70, '#ffd76a', 0.5); } ton('kauf'); },
    // Schlussfeuerwerk: Die Punkte der übrigen Züge zählen über dem Brett hoch und fliegen vom Zündholz zum Punktestand
    restzug(e) { if (H.zuege) H.zuege(e.mv); if (H.punkte) H.punkte(e.s); wort(`Übrige Züge: +${M.zahl(e.p)}`, '#ffd23f', 1.8); const n = e.p / M.Kern.RESTPUNKTE; ton('rest', n); E.ruettel(Math.min(12, 2 + n * 0.7)); if (holz) { const p = holzSpitze(); E.funken(p.x, p.y, '#ffd76a', 8, 240); if (H.punktFlug) H.punktFlug(p.x, p.y); } },
    filter(e) { wort('Weniger ' + F[e.c].z, F[e.c].h, 1.7); },
    werkzeug(e) { WZ(e); },
    funke(e) { const p = { x: x0 + w * f / 2, y: y0 - f }; E.flug({ x1: p.x, y1: p.y, x2: X(e.j), y2: Y(e.j), bx: zuf(-2, 2) * f, by: -f, d: 255, g: f * 0.24, spur: '#ffd23f', spurr: f * 0.24, funkt: 1, fertig: () => { E.licht(X(e.j), Y(e.j), f, '#ffd23f', 0.3); E.funken(X(e.j), Y(e.j), '#ffe27a', 10, f * 5); } }); ton('funke'); },
    ende() {},
  };
  // Auftritte der Feuerwerke aus Winkeln, Kreuzen und Treppen. Zeiten und Felder wie in muster() im Regelkern
  function NEUES(e, x, y) {
    const n = Math.round(f * dpr), cx = e.i % w, cy = (e.i / w) | 0, seit = cx >= w - 1 - cx ? -1 : 1, hoch = cy >= h - 1 - cy ? -1 : 1, feuer = B.bild('fw2', n);
    const rakete = (dx, dy, weit, ms, farbe, ax, ay, warte) => { if (weit <= 0) return; E.flug({ x1: x + (ax || 0) * f, y1: y + (ay || 0) * f, x2: x + ((ax || 0) + dx * (weit + 0.7)) * f, y2: y + ((ay || 0) + dy * (weit + 0.7)) * f, d: (weit + 0.7) * ms, warte: warte || 0, g: f * 1.3, bg: n * 1.5, bild: feuer, dreh: true, spur: farbe, spurr: f * 0.36, dicht: 4, funkt: 1 }); };
    const rand = (dx, dy) => Math.min(dx > 0 ? w - 1 - cx : dx < 0 ? cx : 99, dy > 0 ? h - 1 - cy : dy < 0 ? cy : 99);
    const knall = (u, v, farbe, r) => { E.licht(u, v, f * (r || 1.2), farbe, 0.45); E.flammen(u, v, f * 0.5, 6, { v: 1.3 }); E.funken(u, v, farbe, 8, f * 6); };
    const start = (klang, farbe, wucht, beben) => { ton(klang); dunkelStoss(0.2 + wucht * 0.08, 380); E.licht(x, y, f * 2.4, farbe, 0.45); E.ring(x, y, f * 1.3, '#fff3c0', { b: 9 }); E.funken(x, y, farbe, 22, f * 9); E.ruettel(beben); stoss(x, y, 6 + wucht * 3, 2.5 + wucht); pracht(x, y, wucht, farbe); };
    const alleFelder = (farbe) => { for (const [r, s, t] of M.Kern.muster(e.s, e.i, w, h)) if (r >= 0 && s >= 0 && r < h && s < w && t) nach(t, () => knall(X(r * w + s), Y(r * w + s), farbe)); };
    switch (e.s) {
      case 8: start('rakete', '#ff8a2a', 1, 8); rakete(seit, 0, rand(seit, 0), 58, '#ffa63c'); rakete(0, hoch, rand(0, hoch), 58, '#ffa63c'); break;
      case 9: start('rakete', '#3fe0cf', 1, 9); for (const [a, b] of [[-1, 0], [1, 0], [0, hoch]]) rakete(a, b, Math.min(4, rand(a, b)), 62, '#3fe0cf'); break;
      case 10: { start('rakete', '#cf7bf0', 1, 8); for (const s of [-1, 1]) for (let k = 0; k < w; k++) { const p = (q) => [x + s * q * f, y + (q & 1 ? hoch : 0) * f], [u, v] = p(k), [u2, v2] = p(k + 1); if (cx + s * (k + 1) < 0 || cx + s * (k + 1) >= w) break; nach(k * 62, () => { E.zacken(u, v, u2, v2, '#cf7bf0', 0.42); knall(u2, v2, '#cf7bf0'); }); } break; }
      case 11: start('rakete', '#ffc93c', 2, 11); for (const q of [-1, 1]) { const ay = cy + q < 0 || cy + q >= h ? 0 : q; for (const s of [-1, 1]) rakete(s, 0, rand(s, 0), 54, '#ffc93c', 0, ay, 60); } break;
      case 12: start('rad', '#8fe07a', 2, 9); alleFelder('#8fe07a'); break;
      case 13: start('rakete', '#ff6a4d', 2, 13); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rakete(a, b, rand(a, b), 54, '#ff6a4d'); break;
      case 14: start('glut', '#ff8a2a', 2, 10); alleFelder('#ff8a2a'); nach(120, () => E.ring(x, y, f * 2.5, '#ffb04a', { b: 20, d: 0.9, r0: f * 1.6 })); break;
      case 15: start('rakete', '#ffd23f', 2, 9); for (const a of [0, w - 1]) for (const b of [0, h - 1]) { const u = x0 + (a + 0.5) * f, v = y0 + (b + 0.5) * f; E.flug({ x1: x, y1: y, x2: u, y2: v, by: -f * 2, d: 410, g: f * 1.2, bg: n * 1.5, bild: feuer, dreh: true, spur: '#ffd23f', spurr: f * 0.34, dicht: 4, funkt: 1, fertig: () => { knall(u, v, '#ffd23f', 2.6); E.ring(u, v, f * 2.4, '#fff3c0', { b: 14 }); E.konfetti(u, v, 10, null, f * 7); E.ruettel(12); } }); } break;
      case 16: start('rakete', '#6cc6ff', 2, 12); for (const a of [-1, 1]) for (const b of [-1, 1]) rakete(a, b, rand(a, b), 62, '#6cc6ff'); break;
      case 17: start('nova', '#cf7bf0', 3, 20); E.aufblitzen(0.4, '#f3dcff'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) rakete(a, b, rand(a, b), 58, a && b ? '#cf7bf0' : '#ffd23f'); break;
      case 18: start('boeller', '#ff5fa2', 2, 15); E.konfetti(x, y, 60, null, f * 12); alleFelder('#ff9bc0'); break;
      case 19: { start('glut', '#9fe3ff', 2, 9); let von = [x, y]; (e.z || []).forEach((j, k) => { const a = von, b = [X(j), Y(j)]; von = b; nach(110 + k * 120, () => { E.zacken(a[0], a[1], b[0], b[1], '#9fe3ff', 0.5); E.zacken(a[0], a[1], b[0], b[1], '#ffffff', 0.3); knall(b[0], b[1], '#9fe3ff', 1.7); E.ruettel(7); }); }); break; }
      case 20: start('rad', '#ff6a4d', 2, 11); E.flug({ x1: x, y1: y, x2: x, y2: y, d: 620, g1: f * 1.4, g2: f * 5.4, g: f * 2, bg: n * 1.5, bild: B.bild('fw20', n), dreh: 11 }); alleFelder('#ffb04a'); break;
    }
  }
  // Auftritte der Werkzeuge
  function WZ(e) {
    const i = e.i, x = i >= 0 ? X(i) : 0, y = i >= 0 ? Y(i) : 0, mx = x0 + w * f / 2, my = y0 + h * f / 2, bg = Math.round(f * dpr) * 1.5, b = B.bild(e.w, Math.round(f * dpr));
    const komm = (o) => E.flug(Object.assign({ x1: x + f * 2.4, y1: y - f * 2.4, x2: x, y2: y, d: 250, g: f * 2, bg, bild: b, ease: aus.rein }, o));
    switch (e.w) {
      case 'zuendholz': ton('strich'); komm({ dreh: -1.6, spur: '#ffb52e', spurr: f * 0.3, fertig: () => { E.flammen(x, y, f * 0.7, 14, { v: 1.6 }); E.licht(x, y, f * 1.4, '#ffb52e'); } }); break;
      case 'wunderkerze': ton('strich'); komm({ d: 190, x2: x, y2: y, fertig: () => { for (let q = 0; q < 6; q++) nach(q * 45, () => { E.funken(x, y, '#fff3b0', 22, f * 11); E.blitz(x, y, f * 1.6, '#ffffff', 0.25); }); } }); break;
      case 'fontaene': ton('glut'); for (let q = 0; q < h; q++) nach(80 + q * 50, () => { E.flammen(x, y0 + (h - q - 0.5) * f, f * 0.8, 9, { v: 2.6 }); E.funken(x, y0 + (h - q - 0.5) * f, '#ffd23f', 7, f * 7, { w: -Math.PI / 2, s: 0.7 }); }); E.ruettel(9); break;
      case 'zuendschnur': ton('strich'); (e.pfad || []).forEach((j, q) => nach(120 + q * 90, () => { E.funken(X(j), Y(j), '#ffd23f', 14, f * 6); E.flammen(X(j), Y(j), f * 0.5, 6); })); break;
      case 'bengal': ton('rad'); dunkelStoss(0.45, 700); E.licht(mx, my, f * 7, '#ff5fa2', 0.9); E.ring(x, y, f * 6, '#ff9bc0', { b: 16, d: 0.8 }); break;
      case 'kreuzfeuer': ton('rakete'); for (const [a, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) E.flug({ x1: x, y1: y, x2: x + a * f * 9, y2: y + q * f * 9, warte: 80, d: 410, g: f * 0.8, spur: '#ff8a2a', spurr: f * 0.6, dicht: 5, funkt: 1 }); E.ruettel(9); break;
      case 'lava': ton('glut'); for (let q = 0; q < w; q++) nach(80 + q * 50, () => { for (let r = h - 1, m = 0; r >= 0 && m < 2; r--) if (st.on[r * w + q]) { m++; E.flammen(X(r * w + q), Y(r * w + q), f * 0.8, 8, { v: 1.1 }); E.licht(X(r * w + q), Y(r * w + q), f * 1.2, '#ff5a2a', 0.6); } }); E.ruettel(13); break;
      case 'tauwetter': ton('rad'); E.licht(mx, y0, f * 8, '#ffd76a', 1.1); E.flug({ x1: mx, y1: y0 - f * 2, x2: mx, y2: my, d: 620, g1: f * 2, g2: f * 4.4, g: f * 3, bg, bild: b, dreh: 1.4 }); break;
      case 'presslufthammer': for (let q = 0; q < w; q++) nach(100 + q * 55, () => { E.ruettel(9); ton('stein'); }); E.flug({ x1: x0, y1: my, x2: x0 + w * f, y2: my, by: -f, d: 120 + w * 55, g: f * 3, bg, bild: b }); break;
      case 'schirm': case 'sanduhr': case 'spiegelkugel': case 'brennglas': case 'farbpulver': { ton('mach'); const zx = i >= 0 ? x : mx, zy = i >= 0 ? y : my; E.flug({ x1: zx, y1: zy + f, x2: zx, y2: zy, d: 480, g1: f * 1.2, g2: f * 3, g: f * 2, bg, bild: b, ease: aus.raus, dreh: e.w === 'spiegelkugel' ? 4 : 0 }); E.blitz(zx, zy, f * 2.4, '#fff3b0', 0.5); break; }
      case 'raketenstart': case 'boellerstart': case 'radstart': ton('schub'); break;
      default: ton('mach');
    }
  }
  function dunkelStoss(a, ms) { if (E.ruhig) return; dunkelZiel = Math.max(dunkelZiel, a); nach(ms, () => { dunkelZiel = 0; }); }

  // ---------- Phasen abspielen ----------
  const RUHE = { wuchs: 350, web: 420, tropf: 180, maulauf: 280, farbe: 300, knall: 500, tick: 60, heil: 120, wirbel: 310, spuk: 310, regen: 260, band: 250, zisch: 120 };
  async function spiele(ph) { const bin = S; sperre = true; tipp = null; EV.wort = 0; await abspielen(ph); if (S !== bin) return; abgleich(); sperre = false; }
  /* Schlussfeuerwerk: beginnt gemütlich und wird immer schneller. Wer wischt, zündet übrige Züge selber,
     ein Tipp ohne Zug spult vor. */
  async function spieleFinale(a) {
    let z = -1; const ab = () => { z = funkZahl; }, auf = () => { if (finale && z === funkZahl) finale.tipp = true; }, taste = (e) => { if (finale && !e.key.startsWith('Arrow')) finale.tipp = true; };
    finale = { t: 0, tipp: false }; window.addEventListener('pointerdown', ab, true); window.addEventListener('pointerup', auf); window.addEventListener('keydown', taste);
    try { await spieleAblauf(a); } finally { finale = null; window.removeEventListener('pointerdown', ab, true); window.removeEventListener('pointerup', auf); window.removeEventListener('keydown', taste); }
  }
  // Wie schnell die Spielzeit gegenüber der echten läuft
  function gang(dt) { if (!finale) return tempo; finale.t += dt; return finale.tipp ? 8 : Math.min(6, 1.2 + Math.max(0, finale.t - 2.5) * 0.7); }
  /* Spielt einen Ablauf aus dem Regelkern Runde für Runde. Zwischen zwei Runden darf der Spieler reinfunken.
     Warten muss er darauf nie: vorholen() bringt die laufende Runde im selben Augenblick zu Ende. */
  async function spieleAblauf(a) {
    const bin = S; sperre = true; funkbar = a; tipp = null; EV.wort = 0; gut.alt = S.punkte; gut.k = gut.zug = gut.runden = 0;
    for (let ph; (ph = a.weiter());) {
      await abspielen(ph); if (S !== bin) return; abgleich(); eilig = false;
      const m = puffer && pufferZug(); if (puffer && !m) puffer = null; if (m && a.darf(m)) { puffer = null; a.funke(m); eilig = true; laengst = Math.max(laengst, performance.now() - seit); }
    }
    funkbar = null; sperre = false; if (gut.runden > 1 && !finale) wort(`Zug: +${M.zahl(gut.zug)}`, '#ffe27a', 1.8);
  }
  /* Vorholen: Alles, was von der laufenden Runde noch fehlt, geschieht jetzt gleich. Die Steine gleiten danach von dort,
     wo man sie eben noch sah, an ihren neuen Platz, während der Zug des Spielers schon zündet. */
  async function vorholen() {
    if (springt) return; springt = new Set(); tempo = 1; const bin = S, vor = new Map(), tief = {}; let still = 0;
    for (const s of steine.values()) if (!s.weg) vor.set(s.id, [s.x + s.ox + s.hx, s.y + s.oy + s.hy]);
    for (let k = 0; k < 1200 && (puffer || dann) && sperre && S === bin && still < 4; k++) { still = uhr.length || tweens.length ? 0 : still + 1; uhrwerk(20); E.fliege(0.02, true); for (let q = 0; q < 8; q++) await null; }
    springt = null; if (S !== bin) return;
    for (const s of steine.values()) if (!vor.has(s.id) && s.oben) tief[s.x] = Math.max(tief[s.x] || 0, s.y + 1);
    for (const s of steine.values()) { const a = vor.get(s.id); if (a) { s.hx = a[0] - s.x - s.ox; s.hy = a[1] - s.y - s.oy; } else if (s.oben) s.hy = -tief[s.x]; s.oben = 0; }
    if (dann && !sperre) { const fn = dann; dann = null; fn(); }
  }
  /** Führt fn aus, sobald das Brett ruht, und holt dafür alles Laufende vor */
  function sofort(fn) { if (!sperre) return fn(); dann = fn; vorholen(); }
  async function abspielen(ph) {
    const bin = S;
    for (const p of ph) {
      if (S !== bin) return; if (p.s != null && H.punkte) H.punkte(p.s); runde(p);
      if (p.p === 'tausch') { await tausche(p); }
      else if (p.p === 'tipp') { const s = steine.get(p.id); if (s) { s.weiss = 1; tw(s, { sx: 1.3, sy: 1.3 }, 90); } await pause(90); }
      else if (p.p === 'fall') await falle(p);
      else if (p.p === 'funkt') { if (H.zuege) H.zuege(p.mv); wort(`Reingefunkt${p.n > 1 ? ' × ' + p.n : '!'} +${M.zahl(p.plus)}`, '#9fe3ff', 1.1); ton('funkt', p.n); const x = X(p.i), y = Y(p.i); E.blitz(x, y, f * 1.5, '#9fe3ff', 0.4); E.ring(x, y, f * 1.3, '#9fe3ff', { b: 7, d: 0.35 }); E.funken(x, y, '#d8f6ff', 16, f * 7); if (H.funkt) H.funkt(p.n); }
      else if (p.p === 'mischen') {
        ton('schub'); const mx = (w - 1) / 2, my = (h - 1) / 2;
        for (const [id, i] of p.ev[0].z) { const s = steine.get(id); if (!s) continue; s.i = i; const a = zuf(0, TAU); tw(s, { x: mx + Math.cos(a) * 1.4, y: my + Math.sin(a) * 1.4, r: 3 }, 300, aus.rein, zuf(0, 80)); tw(s, { x: i % w, y: (i / w) | 0, r: 0 }, 380, aus.ueber, 400 + zuf(0, 90)); }
        wort('Neu gemischt', '#fff3c0', 1.3); await pause(900); for (const e of p.ev.slice(1)) if (EV[e.e]) EV[e.e](e); await pause(p.ev.length > 1 ? 300 : 0);
      } else {
        if (p.p === 'runde' && !p.ev.length) continue;
        for (const e of p.ev) { const los = EV[e.e]; if (los) nach(e.at, () => los(e)); }
        // am Rundenende so lange warten, bis die langsamste Bewegung steht, sonst bis das letzte Feuerwerk angeflogen ist
        await pause(p.p === 'runde' ? p.ev.reduce((m, e) => Math.max(m, e.at + (RUHE[e.e] || 0)), p.d) : p.ev.reduce((m, e) => (e.e === 'wandel' ? Math.max(m, e.at + 300) : m), p.d + 25)); sammel = null;
      }
    }
  }
  async function tausche(p) {
    const a = steine.get(p.ia), b = steine.get(p.ib), ti = eilig ? 0.62 : 1; ton('tausch');
    const lauf = (s, i, z) => { if (!s) return; s.i = i; s.z = z; s.ox = s.oy = 0; tw(s, { x: i % w, y: (i / w) | 0 }, 165 * ti, aus.sanft); tw(s, { sx: z ? 1.16 : 0.88, sy: z ? 1.16 : 0.88 }, 80 * ti); tw(s, { sx: 1, sy: 1 }, 95 * ti, aus.raus, 82 * ti, () => { s.z = 0; }); };
    if (a && zug && zug.s === a) { a.x += a.ox; a.y += a.oy; } lauf(a, p.b, 1); lauf(b, p.a, 0); await pause(160 * ti);
  }
  async function falle(p) {
    const T = [0]; for (let k = 0; k < p.t; k++) T.push(T[k] + Math.max(37, 92 - k * 11));
    for (const m of p.mv) {
      let s = steine.get(m.id); if (!s) { const i = m.p[m.p.length - 1][1]; s = neuerStein({ id: m.id, k: 0, c: m.neu, sp: 0, t: '', hp: 0, x: 0 }, i); s.oben = 1; steine.set(m.id, s); const q = -1 - m.p[0][1]; s.x = q % w; s.y = ((q / w) | 0) - 1; }
      const pt = m.p.map(([t, i]) => (i < 0 ? [T[t], (-1 - i) % w, (((-1 - i) / w) | 0) - 1, -1] : [T[t], i % w, (i / w) | 0, i])); s.i = m.p[m.p.length - 1][1]; s.bahn = { p: pt, t0: zeit, k: 0 }; s.sx = s.sy = 1;
    }
    await pause(T[p.t] + 70);
  }
  const torSprung = (a, b) => a >= 0 && st.torEin[a] === b;
  function bewege(s) {
    const b = s.bahn, t = zeit - b.t0; while (b.k < b.p.length - 2 && t >= b.p[b.k + 1][0]) b.k++;
    const [t1, xa, ya, ia] = b.p[b.k], [t2, xb, yb, ib] = b.p[b.k + 1], q = Math.min(1, Math.max(0, (t - t1) / (t2 - t1 || 1)));
    if (torSprung(ia, ib)) { if (q < 0.5) { s.x = xa; s.y = ya + q * 1.2; s.sx = s.sy = 1 - q * 1.7; } else { s.x = xb; s.y = yb - (1 - q) * 1.2; s.sx = s.sy = 1 - (1 - q) * 1.7; } if (!b.ph && q > 0.4) { b.ph = 1; E.rauch(x0 + (xb + 0.5) * f, y0 + yb * f, f * 0.4, 2); } } else { s.x = xa + (xb - xa) * q; s.y = ya + (yb - ya) * q; const v = yb > ya && t < b.p[b.p.length - 1][0] ? Math.min(0.13, 5 / (t2 - t1)) : 0; s.sy = 1 + v; s.sx = 1 - v * 0.7; }
    if (t >= b.p[b.p.length - 1][0]) { const l = b.p[b.p.length - 1], n = b.p.length; s.x = l[1]; s.y = l[2]; s.sx = s.sy = 1; s.bahn = null; s.sq = 0.03 * Math.min(6, n); s.vsq = 2.2 + Math.min(7, n); ton('fall'); if (s.t === 'kohle' || s.t === 'paket') E.rauch(px(s), py(s) + f * 0.4, f * 0.3, 1); }
  }

  // ---------- Bild für Bild ----------
  // Zeitgeber, Bewegungen und fallende Steine
  function uhrwerk(ms) {
    zeit += ms;
    if (uhr.length) { uhr.sort((a, b) => a.t - b.t); while (uhr.length && uhr[0].t <= zeit) uhr.shift().fn(); }
    for (let i = 0; i < tweens.length; i++) { const t = tweens[i]; t.t += ms; if (t.t < 0) continue; if (!t.von) { t.von = {}; for (const k in t.ziel) t.von[k] = t.o[k]; } const q = Math.min(1, t.t / t.ms), e = t.e(q); for (const k in t.ziel) t.o[k] = t.von[k] + (t.ziel[k] - t.von[k]) * e; if (q >= 1) { tweens.splice(i--, 1); if (t.fertig) t.fertig(); } }
    for (const s of steine.values()) if (s.bahn) bewege(s);
  }
  function rechne(dt) {
    const ms = dt * 1000; uhrwerk(ms);
    dunkel += (dunkelZiel - dunkel) * Math.min(1, dt * 11);
    if (EV.bandlauf > 0) { EV.bandweg = (EV.bandweg || 0) + ms / 240; EV.bandlauf -= ms; }
    const fd = Math.min(dt, 0.033), nah = Math.exp(-dt * 14);
    for (const s of steine.values()) {
      if (s.hx || s.hy) { s.hx *= nah; s.hy *= nah; if (Math.abs(s.hx) + Math.abs(s.hy) < 0.01) s.hx = s.hy = 0; }
      if (s.weiss > 0) s.weiss = Math.max(0, s.weiss - dt * 4.2); if (s.rad > 0) s.rad = Math.max(0, s.rad - dt * 3.4);
      if (!(zug && zug.s === s && !sperre)) { s.vx += (-s.ox * 420 - s.vx * 17) * fd; s.vy += (-s.oy * 420 - s.vy * 17) * fd; s.ox += s.vx * fd; s.oy += s.vy * fd; }
      s.vsq += (-s.sq * 520 - s.vsq * 15) * fd; s.sq += s.vsq * fd;
    }
    for (const v of feld) if (v && v.zuck > 0) v.zuck = Math.max(0, v.zuck - dt * 4);
    zoom *= Math.exp(-dt * 5.5); E.schritt(dt);
  }
  const bl = (n, a, b, g) => B.bild(n, Math.round(f * dpr), a, b, g);
  function setz(b, x, y, sx, sy, r, al) { const g = b.width / dpr; c.save(); c.translate(x, y); if (r) c.rotate(r); if (sx !== 1 || sy !== 1) c.scale(sx, sy); if (al != null && al < 1) c.globalAlpha = Math.max(0, al); c.drawImage(b, -g / 2, -g / 2, g, g); c.restore(); }
  function maleStein(s) {
    if (s.t === 'teil') return;
    const gr = s.t === 'laterne' || s.t === 'speier'; let x = px(s) + (gr ? f / 2 : 0), y = py(s) + (gr ? f / 2 : 0), b, r = s.r, sx = s.sx * (1 + s.sq * 0.9), sy = s.sy * (1 - s.sq * 0.9);
    if (s.rad > 0) x += Math.sin(zeit * 0.075) * s.rad * f * 0.075;
    y += (sy < 1 ? (1 - sy) * f * 0.36 : 0);
    if (s.k === 0) {
      if (s.sp) { b = bl('fw' + s.sp); const a = zeit * 0.004 + s.ph; if (s.sp === 5 || s.sp === 20) r += zeit * 0.0011; else if (s.sp === 7 || s.sp === 17) { r += Math.sin(a * 0.7) * 0.14; const q = 1 + Math.sin(a * 1.4) * 0.05; sx *= q; sy *= q; } else if (s.sp === 3) sy *= 1 + Math.sin(a * 1.5) * 0.045; else r += Math.sin(a) * 0.055; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.34 + Math.sin(a * 1.3) * 0.1; const g = f * 0.85; c.drawImage(E.schein('#ffb040'), x - g, y - g, g * 2, g * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (Math.random() < 0.028 && !s.bahn) E.funken(x + f * 0.24, y - f * 0.3, '#ffd76a', 1, f * 1.6, { g: 160 }); }
      else b = bl('stein' + s.c);
    } else if (s.t === 'siegel') b = bl('siegel', s.c + 10 * s.hp); else if (s.t === 'laterne') b = bl('laterne', Math.round((1 - s.hp / s.x0) * 6) / 6, 0, 2.5); else if (s.t === 'speier') { b = bl('speier', 0, 0, 2.5); y += Math.sin(zeit * 0.0022) * f * 0.03; } else if (s.t === 'birne') b = bl('birne', s.x0 === birne ? 1 : 0);
    else if (s.t === 'maulwurf') b = bl('loch'); else if (s.t === 'zwilling') b = bl('zwilling', s.hp > 1 ? 2 : 1, s.x > (w - 1) / 2 ? 1 : 0); else if (s.t === 'geist') { b = bl('geist'); y += Math.sin(zeit * 0.0034 + s.ph) * f * 0.07; r += Math.sin(zeit * 0.0023 + s.ph) * 0.07; } else if (s.t === 'wirbel') { b = bl('wirbel'); sx *= 1 + Math.sin(zeit * 0.011 + s.ph) * 0.1; r += Math.sin(zeit * 0.007 + s.ph) * 0.09; } else if (s.t === 'wachs') { b = bl('wachs'); sy *= 1 + Math.sin(zeit * 0.003 + s.ph) * 0.02; } else b = bl(s.t, s.hp);
    setz(b, x, y, sx, sy, r, s.al);
    // Komet und Meteor tragen die Form, in der sie einschlagen
    if (s.sp && s.fm && s.al > 0.5) { c.save(); c.translate(x - f * 0.25 * sx, y + f * 0.27 * sy); c.scale(f / 230 * sx, f / 230 * sy); B.formBild(c, s.fm, '#fff6d6'); c.restore(); }
    if (s.t === 'maulwurf' && maul && s.x0 === maul.p && maul.auf > 0.02) { c.save(); c.beginPath(); c.rect(x - f, y - f * 1.2, f * 2, f * 1.36); c.clip(); setz(bl('maulwurf'), x, y + (1 - maul.auf) * f * 0.5, sx, sy, maul.taub ? Math.sin(zeit * 0.03) * 0.12 : 0, Math.min(1, maul.auf * 2)); c.restore(); } else if (s.t === 'maulwurf' && maul && s.x0 === (maul.p + 1) % S.L.maul.length && Math.sin(zeit * 0.006) > 0.72) E.scherben(x, y + f * 0.1, ['#9a6238', '#d09a66'], 1, f * 1.6, f * 0.05, { rund: 1 });
    if (s.t === 'zuender') setz(bl('zuender', s.hp), x + (s.hp < 4 ? Math.sin(zeit * 0.05) * f * 0.018 : 0), y, sx, sy, r, s.al); else if (s.t === 'schluessel') setz(bl('schluessel'), x, y, sx, sy, r, s.al); else if (s.t === 'chamaeleon') setz(bl('chamaeleon', S.f[(S.f.indexOf(s.c) + 1) % S.f.length]), x, y, sx, sy, r, s.al);
    if (s.t === 'speier') { const q = s.hp / s.x0, bx = x - f * 0.72, by = y + f * 0.84; c.fillStyle = B.TUSCHE; c.beginPath(); c.roundRect(bx - 3, by - 3, f * 1.44 + 6, f * 0.17 + 6, 6); c.fill(); c.fillStyle = q > 0.35 ? '#6cc6ff' : '#ff6a4d'; c.beginPath(); c.roundRect(bx, by, Math.max(4, f * 1.44 * q), f * 0.17, 4); c.fill(); }
    if (s.weiss > 0) { c.save(); c.globalCompositeOperation = 'lighter'; setz(b, x, y, sx, sy, r, s.weiss * 0.9 * s.al); c.restore(); }
  }
  function maleBrett() {
    c.drawImage(grund, x0 - grund.rd, y0 - grund.rd, grund.width / dpr, grund.height / dpr);
    // Förderbänder: laufende Pfeile
    (S.L.band || []).forEach((p) => p.forEach((i, k) => { const j = p[(k + 1) % p.length]; let dx = j % w - i % w, dy = ((j / w) | 0) - ((i / w) | 0); if (Math.abs(dx) + Math.abs(dy) > 1) { const v = p[k - 1]; dx = i % w - v % w; dy = ((i / w) | 0) - ((v / w) | 0); } const a = Math.atan2(dy, dx), ph = ((EV.bandweg || 0) + zeit * 0.00012) % 1; c.save(); c.beginPath(); c.rect(X(i) - f / 2, Y(i) - f / 2, f, f); c.clip(); c.translate(X(i), Y(i)); c.rotate(a); c.strokeStyle = 'rgba(255,201,60,.55)'; c.lineWidth = f * 0.07; c.lineCap = 'round'; c.lineJoin = 'round'; for (let q = -1; q <= 1; q++) { const x = (q + ph) * f; c.beginPath(); c.moveTo(x - f * 0.1, -f * 0.2); c.lineTo(x + f * 0.1, 0); c.lineTo(x - f * 0.1, f * 0.2); c.stroke(); } c.restore(); }));
    for (let i = 0; i < feld.length; i++) {
      const v = feld[i]; if (!v) continue; const x = X(i), y = Y(i);
      if (v.bed) setz(bl('asche', Math.min(2, v.bed)), x, y, 1, 1, 0);
      if (v.glz > 0.01) { const q = v.glz * (0.55 + 0.15 * Math.min(3, v.gl || 1)), fl = 0.82 + 0.18 * Math.sin(zeit * 0.009 + i * 1.7) * Math.sin(zeit * 0.0037 + i); c.globalCompositeOperation = 'lighter'; c.globalAlpha = q * fl * 0.95; const g = f * 0.86; c.drawImage(E.schein('#ff5a1a'), x - g, y - g, g * 2, g * 2); c.globalAlpha = q * 0.5; c.fillStyle = '#ff7a22'; c.beginPath(); c.roundRect(x - f * 0.44, y - f * 0.44, f * 0.88, f * 0.88, f * 0.14); c.fill(); c.globalAlpha = q * fl; c.strokeStyle = '#ffd76a'; c.lineWidth = f * 0.035; c.beginPath(); const k = f * 0.44, d = (i * 37) % 5 * f * 0.05; c.moveTo(x - k, y - k * 0.3 + d); c.lineTo(x - k * 0.35, y - k * 0.1); c.lineTo(x, y - k * 0.6 + d); c.lineTo(x + k * 0.3, y - k); c.moveTo(x - k * 0.35, y - k * 0.1); c.lineTo(x - k * 0.1, y + k * 0.5); c.lineTo(x + k * 0.55, y + k * 0.4 - d); c.lineTo(x + k, y + k * 0.7); c.moveTo(x - k * 0.1, y + k * 0.5); c.lineTo(x - k * 0.4, y + k); c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (Math.random() < 0.02 * v.glz) E.funken(x + zuf(-0.3, 0.3) * f, y + f * 0.2, '#ff9a3c', 1, f * 0.7, { hoch: f * 0.9, g: -60 }); }
    }
    // Lichterkette: Kabel
    const bi = [...steine.values()].filter((s) => s.t === 'birne').sort((a, b) => a.x0 - b.x0);
    if (bi.length > 1) { c.lineWidth = f * 0.06; c.strokeStyle = '#2f9e5a'; c.beginPath(); bi.forEach((s, k) => { const x = px(s), y = py(s) - f * 0.4; if (!k) c.moveTo(x, y); else { const v = bi[k - 1], a = px(v), b = py(v) - f * 0.4; c.quadraticCurveTo((a + x) / 2, Math.max(b, y) + f * 0.32, x, y); } }); c.stroke(); }
    // Steine
    const li = [...steine.values()], rein = (s) => s.bahn || s.y < 0 || s.y + s.hy < -0.05, fall = li.filter(rein), oben = [];
    if (fall.length) { c.save(); c.translate(x0, y0); c.clip(klipp); c.translate(-x0, -y0); fall.forEach(maleStein); c.restore(); }
    for (const s of li) { if (rein(s)) continue; if (s.z || (zug && zug.s === s) || s.t === 'geist') oben.push(s); else maleStein(s); }
    // Honig, Deckel
    for (let i = 0; i < feld.length; i++) { const v = feld[i]; if (!v) continue; const x = X(i) + (v.zuck ? Math.sin(zeit * 0.08) * v.zuck * f * 0.07 : 0), y = Y(i); if (v.hon) setz(bl('honig'), x, y + (v.cs < 1 && !v.cov ? (v.cs - 1) * f * 0.6 : 0), 1, v.cov ? 1 : v.cs); if (v.cov && v.cov.t !== 'rauch') { const a = v.cov.t === 'katze' ? 1 + Math.sin(zeit * 0.0028) * 0.025 : 1; setz(bl(v.cov.t, v.cov.t === 'netz' || v.cov.t === 'schaum' ? null : v.cov.hp), x, y, v.cs, v.cs * a, 0); } }
    for (let i = 0; i < feld.length; i++) { const v = feld[i]; if (!v) continue; if (v.wb) setz(bl('mauerU'), X(i), Y(i) + f / 2, 1, 1, 0); if (v.wr) setz(bl('mauerR'), X(i) + f / 2, Y(i), 1, 1, 0); }
    oben.sort((a, b) => a.z - b.z).forEach(maleStein);
    // Rauch schwebt über allem
    for (let i = 0; i < feld.length; i++) { const v = feld[i]; if (!v || !v.cov || v.cov.t !== 'rauch') continue; const b = rauchBild(); for (let q = 0; q < 3; q++) { const a = zeit * 0.0006 * (q % 2 ? -1 : 1) + i * 1.3 + q * 2.1; setz(b, X(i) + Math.cos(a) * f * 0.13, Y(i) + Math.sin(a * 1.3) * f * 0.1, 1 + q * 0.07, 1 + q * 0.07, a * 0.6, 0.88); } }
    if (regen) maleRegen();
  }
  let rb = null, rbf = 0;
  function rauchBild() { const n = Math.round(f * dpr * 1.6); if (rb && rbf === n) return rb; rbf = n; rb = document.createElement('canvas'); rb.width = rb.height = n; const g = rb.getContext('2d'); g.translate(n / 2, n / 2); g.scale(n / 160, n / 160); for (const [x, y, r, k] of [[-20, 12, 40, '#8d85a8'], [22, 14, 38, '#8d85a8'], [0, -14, 44, '#aaa2c2'], [-12, 6, 30, '#c6bfda'], [16, -4, 26, '#c6bfda']]) { const q = g.createRadialGradient(x, y, r * 0.3, x, y, r); q.addColorStop(0, k); q.addColorStop(1, k + '00'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } return rb; }
  function maleRegen() {
    const x = x0 + (regen.x + 0.5) * f, y = y0 - f * 0.42; c.save(); c.globalAlpha = schirm > 0 ? 0.35 : 1; const g = c.createLinearGradient(0, y0, 0, y0 + h * f); g.addColorStop(0, 'rgba(108,170,255,.36)'); g.addColorStop(1, 'rgba(108,170,255,.1)'); c.fillStyle = g; c.fillRect(x - f / 2, y0, f, h * f);
    c.strokeStyle = 'rgba(190,225,255,.8)'; c.lineWidth = f * 0.035; c.lineCap = 'round'; c.beginPath(); for (let q = 0; q < 13; q++) { const a = ((q * 0.618 + zeit * 0.0011) % 1), rx = x + ((q * 0.377) % 1 - 0.5) * f * 0.86; c.moveTo(rx, y0 + a * (h * f - f * 0.3)); c.lineTo(rx - f * 0.03, y0 + a * (h * f - f * 0.3) + f * 0.24); } c.stroke();
    c.restore(); setz(bl('wolke'), x + Math.sin(zeit * 0.002) * 2, y, 1.12, 1.12, 0); c.save(); c.fillStyle = '#ffd23f'; c.strokeStyle = B.TUSCHE; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); const p = x + regen.d * f * 0.74; c.moveTo(p, y - f * 0.12); c.lineTo(p + regen.d * f * 0.16, y); c.lineTo(p, y + f * 0.12); c.closePath(); c.stroke(); c.fill(); c.restore();
  }

  // ---------- Das brennende Holz: Zuganzeige und Maskottchen in einem ----------
  // Links sitzt das Gesicht, rechts davon steht jeder Zug für ein Stück Holz zwischen zwei Kerben.
  const holzX = (a) => holz.x + holz.kopf + (holz.l - holz.kopf) * a;
  const holzSpitze = () => ({ x: holzX(holz.a), y: holz.y });
  function setzeHolz(o) { if (!holz) holz = { a: 1, ziel: 1, fr: 0, metall: 0, x: 0, y: 0, l: 0, kopf: 0, puff: 0 }; if (o.ziel != null && o.ziel < holz.ziel - 0.001) holz.puff = 1; Object.assign(holz, o); }
  function maleHolz(dt) {
    const el = document.getElementById('holz'); if (!el || !holz) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    const hh = Math.min(r.height, 60), b = hh * 0.4, L = r.width - hh * 0.75, y = r.top + r.height * 0.68;
    holz.x = r.left + hh * 0.24; holz.y = y; holz.l = L; holz.kopf = b * 2.15; holz.a += (holz.ziel - holz.a) * Math.min(1, dt * 5); holz.puff = Math.max(0, holz.puff - dt * 1.7); holz.fr = Math.max(0, holz.fr - dt);
    const xs = holz.x, xe = xs + L, xf = holzX(holz.a), voll = Math.max(1, holz.voll || 20), angst = holz.zg <= 5 && holz.lebt, rot = E.ruhig ? 0 : 1, zit = angst ? Math.sin(zeit * 0.045) * 1.3 * rot : 0, o = y - b / 2, u = y + b / 2;
    c.save(); c.translate(0, zit); c.lineCap = 'round'; c.lineJoin = 'round';
    // abgebrannter Rest: dünner, gekrümmt, mit hellem Rand, damit er auch vor dunklem Grund zu sehen ist
    const weg = 1 - holz.a;
    const gold = holz.metall === 3;      // Gold ist kein abgebranntes Holz, sondern ein ganzes Streichholz
    if (weg > 0.004 && !gold) {
      const kr = hh * 0.34 * Math.min(1, weg * 2.2), len = xe - xf + b * 0.3, k = B.kohle((q) => [xf + len * q, y - Math.sin(q * 1.55) * kr], len, b * 0.42);
      c.strokeStyle = 'rgba(255,236,206,.24)'; c.lineWidth = 9; c.stroke(k.p); c.strokeStyle = B.TUSCHE; c.lineWidth = 5.5; c.stroke(k.p); k.male(c);
      // Risse, in denen es noch glimmt
      const glimmt = holz.metall ? 0 : Math.min(xe - xf, b * 5); c.lineWidth = Math.max(1.4, b * 0.08); for (let q = 0; q < 5; q++) { const d = (q + 0.6) / 5, x = xf + glimmt * d; if (x > xe - 4) break; const t = (x - xf) / Math.max(1, xe - xf), yy = y - Math.sin(t * 1.55) * kr; c.globalAlpha = (1 - d) * (0.55 + 0.45 * Math.sin(zeit * 0.006 + q * 2.1)) * (holz.lebt ? 1 : 0.25); c.strokeStyle = q % 2 ? '#ff7a2a' : '#ffb347'; c.beginPath(); c.moveTo(x - b * 0.1, yy - b * 0.22); c.lineTo(x + b * 0.08, yy - b * 0.02); c.lineTo(x - b * 0.04, yy + b * 0.2); c.stroke(); } c.globalAlpha = 1;
    }
    // Holz: Kante, Fläche, Schatten
    const holzform = new Path2D(); holzform.roundRect(xs, o, Math.max(b, xf - xs), b, [b * 0.34, b * 0.12, b * 0.12, b * 0.34]);
    c.strokeStyle = 'rgba(255,236,206,.2)'; c.lineWidth = 10; c.stroke(holzform); c.strokeStyle = B.TUSCHE; c.lineWidth = 6; c.stroke(holzform);
    const me = holz.metall ? M.METALL[holz.metall] : null, g = c.createLinearGradient(0, o, 0, u); if (me) { g.addColorStop(0, me.h); g.addColorStop(0.27, me.h); g.addColorStop(0.29, me.g); g.addColorStop(0.74, me.g); g.addColorStop(0.76, me.d); g.addColorStop(1, me.d); } else { g.addColorStop(0, '#ffeec4'); g.addColorStop(0.26, '#ffe2a8'); g.addColorStop(0.28, '#f2c987'); g.addColorStop(0.74, '#e7b56c'); g.addColorStop(0.76, '#c98d48'); g.addColorStop(1, '#bb7d3b'); } c.fillStyle = g; c.fill(holzform);
    c.save(); c.clip(holzform);
    c.strokeStyle = 'rgba(150,92,40,.34)'; c.lineWidth = 1.4; c.beginPath(); for (let q = 0; q < 3; q++) { const yy = y + b * (-0.08 + q * 0.13); for (let x = xs + holz.kopf + q * 31; x < xf; x += 92) { c.moveTo(x, yy); c.quadraticCurveTo(x + 24, yy + (q % 2 ? 2 : -2), x + 46, yy); } } c.stroke();
    if (!gold) for (let k = 1; k < voll; k++) { const x = holzX(k / voll); if (x > xf - 3) break; const f5 = k % 5 === 0; c.strokeStyle = f5 ? 'rgba(110,60,24,.85)' : 'rgba(110,60,24,.42)'; c.lineWidth = f5 ? 2.4 : 1.6; c.beginPath(); c.moveTo(x, u); c.lineTo(x, u - b * (f5 ? 0.6 : 0.34)); c.stroke(); }
    // verkohlt zur Flamme hin
    const vk = c.createLinearGradient(xf - b * 2.3, 0, xf, 0); vk.addColorStop(0, 'rgba(96,48,20,0)'); vk.addColorStop(0.55, 'rgba(88,42,20,.6)'); vk.addColorStop(1, 'rgba(26,14,30,.96)'); if (holz.a < 0.985 && !holz.metall) { c.fillStyle = vk; c.fillRect(xf - b * 2.3, o, b * 2.3, b); if (holz.lebt) { c.strokeStyle = Math.sin(zeit * 0.013) > 0 ? '#ff8a2a' : '#ffb347'; c.lineWidth = b * 0.16; c.beginPath(); for (let q = 0; q <= 6; q++) { const yy = o + b * q / 6, x = xf - b * 0.09 + Math.sin(q * 2.4 + zeit * 0.004) * b * 0.07; q ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); } }
    c.restore();
    // Zündkopf, solange noch kein Zug gemacht ist, und immer beim goldenen Holz
    if (holz.a > 0.985 || gold) { const p = new Path2D(); p.ellipse(xf + b * 0.12, y, b * 0.82, b * 0.72, 0, 0, TAU); c.strokeStyle = B.TUSCHE; c.lineWidth = 6; c.stroke(p); c.fillStyle = gold ? me.k : '#e23b3f'; c.fill(p); c.save(); c.clip(p); c.fillStyle = gold ? me.kd : '#a3182c'; c.fillRect(xf - b, y + b * 0.28, b * 2.4, b); c.restore(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(xf - b * 0.14, y - b * 0.34, b * 0.24, b * 0.11, -0.3, 0, TAU); c.fill(); }
    // Gesicht: schaut zur Flamme und wird nervös, wenn sie näher kommt
    const gx = xs + b * 1.02, ge = b * 0.31, zu = (zeit % 3900) < 130, froh = holz.fr > 0 || gold, blick = Math.min(1, 0.45 + (1 - holz.a) * 0.6);
    c.fillStyle = 'rgba(240,96,84,.5)'; for (const q of [-1, 1]) { c.beginPath(); c.ellipse(gx + q * b * 0.78, y + b * 0.17, b * 0.15, b * 0.1, 0, 0, TAU); c.fill(); }
    for (const q of [-1, 1]) {
      const ex = gx + q * b * 0.4, ey = y - b * 0.13; c.strokeStyle = B.TUSCHE; c.lineWidth = 2.4;
      if (froh) { c.beginPath(); c.arc(ex, ey + ge * 0.3, ge * 0.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else if (zu || !holz.lebt) { c.beginPath(); c.moveTo(ex - ge * 0.7, ey); c.lineTo(ex + ge * 0.7, ey); c.stroke(); }
      else { c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, ge * (angst ? 1.12 : 1), 0, TAU); c.stroke(); c.fill(); c.fillStyle = B.TUSCHE; c.beginPath(); c.arc(ex + ge * 0.42 * blick, ey, ge * (angst ? 0.34 : 0.56), 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + ge * 0.42 * blick - ge * 0.16, ey - ge * 0.2, ge * 0.17, 0, TAU); c.fill(); }
    }
    c.strokeStyle = B.TUSCHE; c.lineWidth = 2.4; c.beginPath(); if (angst && !froh) { c.fillStyle = '#7a1f2c'; c.ellipse(gx, y + b * 0.3, b * 0.12, b * 0.1, 0, 0, TAU); c.fill(); } else c.arc(gx, y + b * 0.12, b * (froh ? 0.24 : 0.17), 0.25, Math.PI - 0.25); c.stroke();
    if (angst && !froh) { c.fillStyle = '#6cc6ff'; c.strokeStyle = B.TUSCHE; c.lineWidth = 1.6; const t = (zeit * 0.0011) % 1; c.globalAlpha = 1 - t; c.beginPath(); c.ellipse(gx - b * 0.98, y - b * 0.42 + t * b * 0.7, b * 0.09, b * 0.13, 0, 0, TAU); c.fill(); c.stroke(); c.globalAlpha = 1; }
    c.restore();
    if (holz.lebt) {
      const auf = 1 + holz.puff * 0.55, fy = y - hh * 0.3 * auf, w1 = Math.sin(zeit * 0.021) * 0.07 * rot, w2 = Math.sin(zeit * 0.017 + 1) * 0.1 * rot, neig = (Math.sin(zeit * 0.006) * 0.1 + Math.sin(zeit * 0.013) * 0.05) * rot - holz.puff * 0.22;
      c.globalCompositeOperation = 'lighter'; const gl = hh * (0.95 + Math.sin(zeit * 0.02) * 0.07 * rot) * auf; c.globalAlpha = 0.62; c.drawImage(E.schein('#ff8a2a'), xf - gl, fy - gl, gl * 2, gl * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      const n = Math.round(hh * 1.2 * dpr); setz(B.bild('flammeHud', n), xf + b * 0.05, fy, (1 + w1) * auf * 0.94, (1 + w2) * auf, neig); setz(B.bild('flammeKern', n), xf + b * 0.05, fy + hh * 0.05, (1 - w1 * 1.6) * auf, (1 - w2 * 1.3) * auf, neig * 1.5);
      if (rot && Math.random() < 0.11 + holz.puff * 0.5) E.funken(xf, y - hh * 0.4, '#ffc93c', 1, 40 + holz.puff * 90, { hoch: 60, g: -30 });
      if (rot && weg > 0.03 && Math.random() < 0.02) E.rauch(xf + b * 1.4, y - b * 0.5, b * 0.34, 1, { a: 0.3 });
    }
  }
  B.Z.flammeHud = (q) => B.flamme(q, 0, 4, 1.42, '#ff6a1f', '#ffb02e');
  B.Z.flammeKern = (q) => { q.save(); q.translate(0, 10); q.scale(1.05, 1.05); q.fillStyle = '#ffe98f'; q.fill(new Path2D('M1 -10 C4 -2 9 0 8 8 C7 14 4 17 0 17 C-5 17 -8 13 -8 8 C-8 3 -2 0 1 -10Z')); q.translate(0, 6); q.scale(0.52, 0.52); q.fillStyle = '#fffbe6'; q.fill(new Path2D('M1 -10 C4 -2 9 0 8 8 C7 14 4 17 0 17 C-5 17 -8 13 -8 8 C-8 3 -2 0 1 -10Z')); q.restore(); };

  function maleZeiger() {
    const rahmen = (i, k, a) => { c.strokeStyle = k; c.lineWidth = Math.max(3, f * 0.06); c.globalAlpha = a; const g = f * (0.47 + Math.sin(zeit * 0.007) * 0.015); c.beginPath(); c.roundRect(X(i) - g, Y(i) - g, g * 2, g * 2, f * 0.18); c.stroke(); c.globalAlpha = 1; };
    if (wahl >= 0 && !sperre) rahmen(wahl, '#fff3c0', 1);
    if (sperre) for (const [id, k] of [[wahl >= 0 ? wahlId : 0, '#fff3c0'], [puffer && puffer.ia, '#9fe3ff'], [puffer && puffer.ib, '#9fe3ff']]) { const s = id && steine.get(id); if (!s || s.weg) continue; const g = f * (0.46 + Math.sin(zeit * 0.02) * 0.025); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(E.schein(k), px(s) - f * 0.8, py(s) - f * 0.8, f * 1.6, f * 1.6); c.restore(); c.strokeStyle = k; c.lineWidth = Math.max(3, f * 0.065); c.beginPath(); c.roundRect(px(s) - g, py(s) - g, g * 2, g * 2, f * 0.18); c.stroke(); } if (zeigen && zeiger >= 0 && !sperre) rahmen(zeiger, '#6cc6ff', 0.95);
    if (werkzeug && !sperre) { for (let i = 0; i < feld.length; i++) if (feld[i] && passt(i)) { c.globalAlpha = 0.1 + 0.06 * Math.sin(zeit * 0.006 + i * 0.4); c.fillStyle = '#ffd76a'; c.fillRect(X(i) - f / 2 + 2, Y(i) - f / 2 + 2, f - 4, f - 4); } c.globalAlpha = 1; }
    if (pfad.length) { c.lineCap = 'round'; c.lineJoin = 'round'; for (const [k, b] of [[B.TUSCHE, 0.26], ['#f3e3bd', 0.14]]) { c.strokeStyle = k; c.lineWidth = f * b; c.beginPath(); pfad.forEach((i, q) => (q ? c.lineTo(X(i), Y(i)) : c.moveTo(X(i), Y(i)))); if (pfad.length === 1) c.lineTo(X(pfad[0]) + 0.1, Y(pfad[0])); c.stroke(); } }
    if (tipp && !sperre) { const q = (zeit - tippZeit) % 1700, a = q < 700 ? Math.sin(q / 700 * Math.PI) : 0; const s1 = amStein(tipp.a), s2 = tipp.b != null ? amStein(tipp.b) : null; if (s1 && !zug) { const dx = tipp.b == null ? 0 : tipp.b % w - tipp.a % w, dy = tipp.b == null ? 0 : ((tipp.b / w) | 0) - ((tipp.a / w) | 0); s1.ox = dx * a * 0.24; s1.oy = dy * a * 0.24; s1.vx = s1.vy = 0; if (s2) { s2.ox = -dx * a * 0.24; s2.oy = -dy * a * 0.24; s2.vx = s2.vy = 0; } if (tipp.hand) { const b = bl('hand'), t = Math.min(1, q / 700); setz(b, X(tipp.a) + dx * f * t + f * 0.12, Y(tipp.a) + dy * f * t + f * 0.42, 1, 1, 0, q < 1100 ? 1 : 0.25); } else rahmen(tipp.a, '#ffffff', a * 0.8); } }
  }
  let fern = [];
  function bild(t) {
    if (!laeuft) return; requestAnimationFrame(bild);
    const dt = Math.max(0, Math.min(0.05, (t - letzt) / 1000 || 0.016)); letzt = t; rechne(dt * gang(dt)); if (S && sperre && (puffer || dann)) vorholen();
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, BW, BH);
    if (S) {
      c.save(); if (E.beben) c.translate(zuf(-1, 1) * E.beben * 0.45, zuf(-1, 1) * E.beben * 0.45); if (zoom > 0.001 && !E.ruhig) { const zx = x0 + w * f / 2, zy = y0 + h * f / 2; c.translate(zx, zy); c.scale(1 + zoom, 1 + zoom); c.translate(-zx, -zy); }
      if (auftritt) { c.translate(0, auftritt); }
      maleBrett(); if (dunkel > 0.01) { c.fillStyle = `rgba(12,5,30,${dunkel * 0.8})`; c.save(); c.translate(x0, y0); c.fill(klipp); c.restore(); } maleZeiger(); c.restore(); maleHolz(dt);
    }
    E.male(c); if (E.hell > 0) { c.globalAlpha = E.hell * 0.75; c.fillStyle = E.hellf; c.fillRect(0, 0, BW, BH); c.globalAlpha = 1; }
    for (const fn of fern) fn(c, dt, BW, BH);
  }

  // ---------- Eingabe ----------
  function feldBei(x, y) { const q = Math.floor((x - x0) / f), r = Math.floor((y - y0) / f); return q >= 0 && r >= 0 && q < w && r < h && st.on[r * w + q] ? r * w + q : -1; }
  function passt(i) { const z = S.z[i]; if (!z) return false; const a = werkzeug.wahl; if (a === 'stein') return K.farbe(S, i) >= 0; if (a === 'paar') return K.greifbar(S, i); return true; }
  function nein(a, b) { ton('nein'); const s = amStein(a), t = b >= 0 ? amStein(b) : null; if (s && b >= 0) { const dx = b % w - a % w, dy = ((b / w) | 0) - ((a / w) | 0); s.ox = s.oy = 0; s.vx = dx * 11; s.vy = dy * 11; if (t && t.k !== 2) { t.vx = -dx * 7; t.vy = -dy * 7; } } else if (s) s.rad = 1; }
  // Der Tausch bringt nichts: Beide Steine wechseln sichtbar die Plätze und rutschen wieder zurück. Kostet keinen Zug.
  async function hinUndZurueck(a, b) {
    const s = amStein(a), t = amStein(b), bin = S; if (!s || !t) return nein(a, b);
    sperre = true; ton('tausch'); if (zug && zug.s) zug = null;
    const weg = (q, i, vorn, ms, e) => { q.z = vorn ? 1 : 0; q.ox = q.oy = q.vx = q.vy = 0; tw(q, { x: i % w, y: (i / w) | 0 }, ms, e || aus.sanft); };
    s.x += s.ox; s.y += s.oy; weg(s, b, 1, 170); weg(t, a, 0, 170); await pause(235); if (S !== bin) return;
    ton('nein'); s.rad = t.rad = 0.8; weg(s, a, 0, 200); weg(t, b, 1, 200); await pause(215); if (S !== bin) return;
    s.z = t.z = 0; s.x = a % w; s.y = (a / w) | 0; t.x = b % w; t.y = (b / w) | 0; sperre = false;
    const p = puffer && pufferZug(); puffer = null; if (p) versuche(p);
  }
  // Reinfunken: Während es brennt, zeigen die Steine auf dem Bild noch den alten Ort, der Regelkern kennt schon den neuen.
  // Darum läuft hier alles über die Nummer des Steins.
  const feldVon = (id) => S.z.findIndex((z) => z && z.it && z.it.id === id);
  function steinBei(x, y) { let best = null, bd = 0.62; for (const s of steine.values()) { if (s.weg || s.t === 'teil') continue; const d = Math.hypot((x - px(s)) / f, (y - py(s)) / f); if (d < bd) { bd = d; best = s; } } return best; }
  function pufferZug() { const a = feldVon(puffer.ia), b = puffer.ib ? feldVon(puffer.ib) : null; if (a < 0 || b === -1) return null; const m = b == null ? { a } : { a, b }; return K.erlaubt(S, m) ? m : null; }
  // Ein Zug, während noch etwas läuft: Er wartet nicht, sondern holt den Rest der Runde vor und zündet sofort
  function vormerken(m) {
    const a = S.z[m.a] && S.z[m.a].it, b = m.b != null && S.z[m.b] ? S.z[m.b].it : null; wahl = -1; if (!a || (m.b != null && !b)) return;
    if (!(funkbar && funkbar.darf(m)) && (S.mv <= 0 || !K.erlaubt(S, m))) { if (K.gewonnen(S)) return; const s = steine.get(a.id), t = b && steine.get(b.id); if (s && t) { const dx = Math.sign(px(t) - px(s)), dy = Math.sign(py(t) - py(s)), q = Math.abs(px(t) - px(s)) > Math.abs(py(t) - py(s)); for (const [u, v] of [[s, 11], [t, -7]]) if (u.k !== 2) { u.vx = q ? dx * v : 0; u.vy = q ? 0 : dy * v; } } else if (s) s.rad = 0.8; ton('nein'); return; }
    puffer = { ia: a.id, ib: b ? b.id : 0 }; funkZahl++; seit = performance.now(); if (finale) finale.tipp = false; vorholen();
  }
  function versuche(m) {
    if (sperre) { if (H.zug) vormerken(m); return; }
    wahl = -1; if (!H.zug) return; if (!K.erlaubt(S, m)) { if (m.b != null && K.greifbar(S, m.a) && K.greifbar(S, m.b) && K.nachbarn(S, m.a, m.b) && !K.wandZwischen(S, m.a, m.b)) { tipp = null; hinUndZurueck(m.a, m.b); return; } if (zug && zug.s) { zug.s.ox = zug.s.oy = 0; } nein(m.a, m.b); return; }
    tipp = null; H.zug(m);
  }
  function runter(e) {
    if (!S || !H.zug) return; M.Ton.start(); const i = feldBei(e.clientX, e.clientY), da = sperre && !werkzeug ? steinBei(e.clientX, e.clientY) : null; zeigen = false; if (i < 0 && !da) { wahl = -1; return; }
    const altId = wahl >= 0 ? wahlId : 0;
    // Es zählt der Stein, den man sieht, auch wenn er gerade erst über den oberen Rand hereinfällt.
    // Brennt er schon ab, zählt der, der dort landet
    if (sperre && !werkzeug) { const s = da, j = s ? feldVon(s.id) : -1, it = j >= 0 ? S.z[j].it : i >= 0 ? S.z[i].it : null; if (!it) return; if (j >= 0) { s.vsq = -4; ton('waehl'); } zug = { id: it.id, x: e.clientX, y: e.clientY, s: null, altId, fertig: 0 }; return; }
    if (sperre) { const p = { clientX: e.clientX, clientY: e.clientY }; sofort(() => { if (werkzeug) runter(p); }); return; }
    if (werkzeug) { if (werkzeug.wahl === 'pfad') { pfad = passt(i) ? [i] : []; zug = { i, pfad: 1 }; return; } if (werkzeug.wahl !== 'paar') { if (passt(i)) H.werkzeug({ i }); else nein(i, -1); return; } }
    tipp = null; const s = amStein(i); zug = { i, x: e.clientX, y: e.clientY, s: K.greifbar(S, i) ? s : null, altId, fertig: 0 }; if (zug.s) { zug.s.vsq = -4; ton('waehl'); }
  }
  function schiebe(e) {
    if (!zug || !S) return;
    if (zug.pfad) { const i = feldBei(e.clientX, e.clientY); if (i < 0) return; const l = pfad[pfad.length - 1]; if (pfad.length > 1 && i === pfad[pfad.length - 2]) pfad.pop(); else if (pfad.length < 6 && !pfad.includes(i) && l != null && K.nachbarn(S, l, i)) { pfad.push(i); ton('waehl'); } return; }
    if (zug.fertig) return; const dx = (e.clientX - zug.x) / f, dy = (e.clientY - zug.y) / f, q = Math.abs(dx) > Math.abs(dy);
    if (zug.s) { zug.s.ox = q ? Math.max(-0.5, Math.min(0.5, dx)) : 0; zug.s.oy = q ? 0 : Math.max(-0.5, Math.min(0.5, dy)); zug.s.vx = zug.s.vy = 0; }
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.34) { const j = zug.i + (q ? Math.sign(dx) : Math.sign(dy) * w), r = (zug.i / w) | 0; zug.fertig = 1; if (zug.id) { gleite(q ? Math.sign(dx) : 0, q ? 0 : Math.sign(dy)); return; } if (j >= 0 && j < w * h && (!q || ((j / w) | 0) === r) && S.z[j]) { if (werkzeug) paar(zug.i, j); else versuche({ a: zug.i, b: j }); } zug = null; }
  }
  /* Gewischt, während noch etwas läuft: Zuerst zählt das Paar, das man sieht. Reisst es die Runde auseinander, zählt der
     Nachbar, der danach neben einem der beiden liegt. */
  function gleite(dx, dy) {
    const z = zug, d = dx + dy * w, i = feldVon(z.id), t = steinBei(z.x + dx * f, z.y + dy * f), k = t && t.id !== z.id ? feldVon(t.id) : -1; zug = null;
    const li = [[i, k], [i, i + d], [k - d, k]].filter(([a, b]) => a >= 0 && b >= 0 && S.z[a] && S.z[b] && S.z[a].it && S.z[b].it && K.nachbarn(S, a, b)).map(([a, b]) => ({ a, b })); if (li.length) versuche(li.find((m) => K.erlaubt(S, m)) || li[0]);
  }
  function paar(a, b) { if (K.greifbar(S, a) && K.greifbar(S, b) && K.nachbarn(S, a, b) && !K.wandZwischen(S, a, b)) { wahl = -1; H.werkzeug({ i: a, j: b }); } else nein(a, b); }
  function hoch() {
    if (!zug || !S) { zug = null; return; } const z = zug; zug = null;
    if (z.pfad) { const p = pfad; pfad = []; if (p.length > 1) H.werkzeug({ i: p[0], pfad: p }); else if (p.length) nein(p[0], -1); return; }
    if (z.fertig) return; const i = z.id ? feldVon(z.id) : z.i, alt = z.altId ? feldVon(z.altId) : -1; if (i < 0) return;
    if (alt >= 0 && alt !== i && K.nachbarn(S, alt, i)) { if (werkzeug) paar(alt, i); else versuche({ a: alt, b: i }); return; }
    if (!werkzeug && S.z[i].it && S.z[i].it.sp) { versuche({ a: i }); return; }
    waehle(alt === i || !K.greifbar(S, i) ? -1 : i);
  }
  function waehle(i) { wahl = i; wahlId = i >= 0 && S.z[i].it ? S.z[i].it.id : 0; }
  function taste(e) {
    if (!S || !H.zug || document.querySelector('.karte-hg.auf')) return; const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -w, ArrowDown: w }[e.key];
    if (d) { e.preventDefault(); if (zeiger < 0) zeiger = st.on.indexOf(true); zeigen = true; tipp = null; const quer = Math.abs(d) === 1; let j = zeiger + d; if (werkzeug && pfad.length) { if (pfad.length < 6 && j >= 0 && j < w * h && S.z[j] && !pfad.includes(j) && K.nachbarn(S, zeiger, j)) { pfad.push(j); zeiger = j; ton('waehl'); } return; } if (wahl >= 0) { if (j >= 0 && j < w * h && S.z[j] && K.nachbarn(S, wahl, j)) { const a = wahl; wahl = -1; if (werkzeug) paar(a, j); else versuche({ a, b: j }); zeiger = j; } return; } while (j >= 0 && j < w * h && (!quer || ((j / w) | 0) === ((zeiger / w) | 0))) { if (S.z[j]) { zeiger = j; break; } j += d; } }
    else if ((e.key === ' ' || e.key === 'Enter') && zeigen && zeiger >= 0 && !(document.activeElement && document.activeElement.closest('button'))) { e.preventDefault(); if (werkzeug && werkzeug.wahl !== 'paar') { if (werkzeug.wahl === 'pfad') { if (!pfad.length) pfad = [zeiger]; else if (pfad.length > 1) { const p = pfad; pfad = []; H.werkzeug({ i: p[0], pfad: p }); } } else if (passt(zeiger)) H.werkzeug({ i: zeiger }); return; } if (S.z[zeiger].it && S.z[zeiger].it.sp && !werkzeug) versuche({ a: zeiger }); else waehle(wahl === zeiger ? -1 : K.greifbar(S, zeiger) ? zeiger : -1); }
    else if (e.key === 'Escape') { wahl = -1; pfad = []; if (H.abbruch) H.abbruch(); }
  }

  M.Brett = {
    init(canvas, platzEl) { leinwand = canvas; c = canvas.getContext('2d'); platz = platzEl; platz.addEventListener('pointerdown', runter); window.addEventListener('pointermove', schiebe); window.addEventListener('pointerup', hoch); window.addEventListener('pointercancel', () => { zug = null; pfad = []; }); window.addEventListener('keydown', taste); window.addEventListener('resize', masse); masse(); laeuft = true; requestAnimationFrame(bild); },
    lade, spiele, spieleFinale, spieleAblauf, sofort, wort, zeitlupe, abgleich, masse, hooks: H, setzeHolz, holzSpitze: () => (holz ? holzSpitze() : { x: 0, y: 0 }), nach, pause, tw, aus,
    leer() { S = null; holz = null; puffer = dann = null; uhr = []; tweens = []; E.leeren(); },
    /** Alles fällt von oben ins Brett */
    regne() { let m = 0; for (const s of steine.values()) { const y = s.y, d = (s.x * 26) + (h - y) * 42; m = Math.max(m, d); if (s.k === 2) { s.sx = s.sy = 0; tw(s, { sx: 1, sy: 1 }, 380, aus.ueber, 160 + d * 0.8); } else { s.y = y - h - 1.5; tw(s, { y }, 430, (t) => (t < 0.72 ? (t / 0.72) ** 2 : 1 - Math.sin((t - 0.72) / 0.28 * Math.PI) * 0.035), d, () => { s.vsq = 6; ton('fall'); }); } } for (const v of feld) if (v && v.cov) { v.cs = 0; tw(v, { cs: 1 }, 320, aus.ueber, m + 300); } sperre = true; return pause(m + 640).then(() => { sperre = false; }); },
    /** Sprung zurück (Phönixfeder) */
    zurueck(alt) { for (const s of steine.values()) E.flammen(px(s), py(s), f * 0.4, 1); lade(alt); for (const s of steine.values()) { s.sx = s.sy = 0; tw(s, { sx: 1, sy: 1 }, 340, aus.ueber, zuf(0, 160)); } E.ring(x0 + w * f / 2, y0 + h * f / 2, f * 6, '#ff9a3c', { b: 18, d: 0.7 }); },
    setzeWerkzeug(p) { werkzeug = p; dann = null; wahl = -1; pfad = []; tipp = null; }, setzeTipp(m, hand) { tipp = m ? { a: m.a, b: m.b, hand } : null; tippZeit = zeit; }, hatTipp: () => !!tipp,
    gesperrt: () => sperre, sperren(v) { sperre = v; }, holPuffer() { const p = puffer && pufferZug(); puffer = null; return p; }, zustand: () => S, freue(s) { if (holz) holz.fr = s || 1; }, mitte: () => ({ x: x0 + w * f / 2, y: y0 + h * f / 2, f }), ort: (i) => ({ x: X(i), y: Y(i), f }), fern: (fn) => { fern.push(fn); return () => { fern = fern.filter((q) => q !== fn); }; },
    _test: { vormerken, wartezeit: () => laengst, an: () => (abw = []), takt: (dt) => rechne(dt), bildtakt: (dt) => rechne(dt * gang(dt)), male: () => { const l = laeuft; laeuft = true; const q = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; try { bild(letzt + 16); } finally { window.requestAnimationFrame = q; laeuft = l; } }, halt: () => { laeuft = false; } },
    _pruef: () => ({ steine: steine.size, kern: S ? S.z.filter((z) => z && z.it).length : 0, tweens: tweens.length, uhr: uhr.length, sperre, teilchen: E.zahl(), zeit }),
  };
})();
