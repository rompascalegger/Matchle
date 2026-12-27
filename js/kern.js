/* Matchle – Regelkern.
   Reine Spiellogik ohne DOM: läuft im Browser und im Web Worker.
   Alles Zufällige kommt aus dem Zustand selbst (S.r). Gleicher Startwert und
   gleiche Züge ergeben darum immer dieselbe Partie – nur so lassen sich
   Lösungen speichern und nachprüfen. */
(function (G) {
  'use strict';
  const M = G.Matchle = G.Matchle || {};

  // ---------- Feuerwerk auf dem Brett ----------
  const RH = 1, RV = 2, FROSCH = 3, BOELLER = 4, RAD = 5, KOMET = 6, NOVA = 7, WINKEL = 8, DREIZACK = 9, SCHWAERMER = 10, ZWILLING = 11, SCHLANGE = 12, KREUZ = 13, RING = 14, ECKEN = 15, SCHERE = 16, ACHTSTERN = 17, KONFETTI = 18, BLITZ = 19, MUEHLE = 20, METEOR = 21;
  const SP = { RH, RV, FROSCH, BOELLER, RAD, KOMET, NOVA, WINKEL, DREIZACK, SCHWAERMER, ZWILLING, SCHLANGE, KREUZ, RING, ECKEN, SCHERE, ACHTSTERN, KONFETTI, BLITZ, MUEHLE, METEOR };
  /* Aus vier Steinen lassen sich 5 Formen legen, aus fünf 12, gedreht und gespiegelt gezählt als eine. Jede hat ihr eigenes
     Feuerwerk. Die geraden Reihen stehen nicht in der Tabelle: vier geben die Rakete, fünf das Feuerrad.
     Sechs Steine (35 Formen) geben den Kometen, sieben (108) den Meteor: Beide schlagen in der Form ein, die gelegt wurde. */
  const FORMEN = {
    [FROSCH]: ['XX', 'XX'], [WINKEL]: ['X.', 'X.', 'XX'], [DREIZACK]: ['XXX', '.X.'], [SCHWAERMER]: ['XX.', '.XX'],
    [BOELLER]: ['XX', 'XX', 'X.'], [ZWILLING]: ['X.', 'X.', 'X.', 'XX'], [SCHLANGE]: ['XX..', '.XXX'], [KREUZ]: ['XXX', '.X.', '.X.'], [RING]: ['X.X', 'XXX'], [ECKEN]: ['X..', 'X..', 'XXX'],
    [SCHERE]: ['X..', 'XX.', '.XX'], [ACHTSTERN]: ['.X.', 'XXX', '.X.'], [KONFETTI]: ['..X.', 'XXXX'], [BLITZ]: ['XX.', '.X.', '.XX'], [MUEHLE]: ['.XX', 'XX.', '.X.'],
  };
  // Dieselbe Form gibt immer denselben Schlüssel, egal wie sie gedreht oder gespiegelt liegt. z: [Reihe, Spalte]…
  function formSchluessel(z) {
    let best = null;
    for (let d = 0; d < 8; d++) { const q = z.map(([r, c]) => { if (d & 1) c = -c; if (d & 2) r = -r; return d & 4 ? [c, r] : [r, c]; }), a = Math.min(...q.map((v) => v[0])), b = Math.min(...q.map((v) => v[1])), s = q.map(([r, c]) => String.fromCharCode(97 + r - a, 97 + c - b)).sort().join(''); if (best === null || s < best) best = s; }
    return best;
  }
  const FORMART = {}; for (const s in FORMEN) { const z = []; FORMEN[s].forEach((t, r) => [...t].forEach((x, c) => { if (x === 'X') z.push([r, c]); })); FORMART[formSchluessel(z)] = +s; }

  // Deckel liegen über einem Stein.  match: Stein darunter passt noch in Reihen, zug: Stein ist beweglich
  const DECKEL = {
    kette: { match: 1, zug: 0 },
    netz: { match: 1, zug: 0 },
    eis: { match: 0, zug: 0 },
    schaum: { match: 0, zug: 0 },
    katze: { match: 0, zug: 0 },
    rauch: { match: 1, zug: 1 },
  };

  const GLUT = 3;          // so viele Züge glüht ein Feld
  const NACHBAR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const RUND = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]];

  // ---------- Zufall ----------
  function rnd(S) {
    let t = (S.r = (S.r + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (S, n) => Math.floor(rnd(S) * n);
  function mische(S, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = ri(S, i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------- Zustand ----------
  const leer = () => ({ bed: 0, hon: 0, gl: 0, gb: 0, it: null, cov: null, wr: 0, wb: 0, w: 0 });

  function klon(S) {
    const T = Object.assign({}, S);
    const n = S.z.length, z = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = S.z[i];
      if (!a) { z[i] = null; continue; }
      const b = z[i] = { bed: a.bed, hon: a.hon, gl: a.gl, gb: a.gb, it: null, cov: null, wr: a.wr, wb: a.wb, w: a.w };
      const t = a.it;
      if (t) b.it = { id: t.id, k: t.k, c: t.c, sp: t.sp, t: t.t, hp: t.hp, x: t.x, neu: t.neu, fm: t.fm };
      if (a.cov) b.cov = { t: a.cov.t, hp: a.cov.hp };
    }
    T.z = z;
    T.ziele = S.ziele.map((g) => ({ t: g.t, c: g.c, n: g.n, r: g.r }));
    if (S.maul) T.maul = Object.assign({}, S.maul);
    if (S.regen) T.regen = Object.assign({}, S.regen);
    T.stat = Object.assign({}, S.stat);
    if (S.el) T.el = Object.assign({}, S.el);
    return T;
  }

  /* Leveldaten:
     w,h      Brettgrösse          loch  Felder ohne Brett (Liste von Indizes)
     f        Farben               zg    Züge
     ziele    [[typ, menge, farbe?]…]
     d        [[typ, wert, [felder]]…]   Aufbau
     band     [[felder…]…]         tor   [[ein, aus]…]     regen [spalte, richtung]
     maul     [löcher…]            aus   Felder mit Paketrutsche  */
  function statik(L) {
    if (L._st) return L._st;
    const { w, h } = L, n = w * h;
    const on = new Array(n).fill(true);
    (L.loch || []).forEach((i) => { on[i] = false; });
    const auf = new Array(n).fill(-1), ab = new Array(n).fill(-1), quell = new Array(n).fill(false);
    for (let c = 0; c < w; c++) {
      let last = -1;
      for (let r = 0; r < h; r++) {
        const i = r * w + c;
        if (!on[i]) continue;
        if (last < 0) quell[i] = true; else { auf[i] = last; ab[last] = i; }
        last = i;
      }
    }
    const torEin = {}, torAus = {};
    (L.tor || []).forEach(([a, b]) => {
      torEin[a] = b; torAus[b] = a;
      if (auf[b] >= 0) ab[auf[b]] = -1;
      if (ab[a] >= 0) auf[ab[a]] = -1;
      auf[b] = a; ab[a] = b; quell[b] = false;
    });
    const band = new Array(n).fill(-1);
    (L.band || []).forEach((p, k) => p.forEach((i) => { band[i] = k; }));
    const aus = new Array(n).fill(false);
    (L.aus || []).forEach((i) => { aus[i] = true; });
    const st = { on, auf, ab, quell, torEin, torAus, band, aus };
    Object.defineProperty(L, '_st', { value: st, enumerable: false });
    return st;
  }

  function neuerStein(S, c) {
    return { id: ++S.nid, k: 0, c, sp: 0, t: '', hp: 0, x: 0, neu: 0 };
  }
  function ziehFarbe(S) {
    let f = S.f;
    if (S.filter && S.zugNr < S.filter.bis) f = f.filter((c) => c !== S.filter.c);
    return f[ri(S, f.length)];
  }

  function neu(L, seed, opt) {
    opt = opt || {};
    const st = statik(L), n = L.w * L.h;
    const S = {
      L, w: L.w, h: L.h, z: new Array(n), r: seed | 0, f: L.f, nid: 0, wid: 0, phase: 1,
      mv: L.zg + (opt.extra || 0), zugNr: 0, punkte: 0, glut: opt.glut || GLUT, schirm: 0,
      ziele: L.ziele.map(([t, m, c]) => ({ t, c: c == null ? -1 : c, n: m, r: m })),
      schl: 0, birne: 1, maul: null, regen: null, filter: null, status: 'spiel', kasc: 0,
      stat: { fw: 0, glut: 0, kasc: 0 },
      // Endlos: n verdiente Züge, bei wie vielen Punkten der nächste kommt
      el: L.endlos ? { n: 0, ab: 0, naechst: L.endlos.punkte } : null,
    };
    for (let i = 0; i < n; i++) S.z[i] = st.on[i] ? leer() : null;
    if (L.regen) S.regen = { c: L.regen[0], d: L.regen[1] };
    if (L.maul) {
      S.maul = { p: 0, hp: L.maulhp || 3 };
      L.maul.forEach((i, k) => { S.z[i].it = { id: ++S.nid, k: 2, c: -1, sp: 0, t: 'maulwurf', hp: 1, x: k, neu: 0 }; });
    }
    const merk = [];     // Steine mit Besonderheit: erst nach dem Füllen setzen
    for (const [t, v, felder] of L.d || []) {
      felder.forEach((i, k) => {
        const z = S.z[i];
        if (!z) return;
        if (t === 'asche') z.bed = v;
        else if (t === 'honig') z.hon = 1;
        else if (t === 'mauerR') z.wr = 1;
        else if (t === 'mauerU') z.wb = 1;
        else if (DECKEL[t]) z.cov = { t, hp: v };
        else if (t === 'zuender' || t === 'schluessel' || t === 'chamaeleon') merk.push([t, v, i]);
        else if (t === 'kohle' || t === 'paket' || t === 'kugel') z.it = { id: ++S.nid, k: 1, c: -1, sp: 0, t, hp: v, x: 0, neu: 0 };
        else if (t === 'laterne' || t === 'speier') {
          z.it = { id: ++S.nid, k: 2, c: -1, sp: 0, t, hp: v, x: v, neu: 0 };
          for (const j of [i + 1, i + L.w, i + L.w + 1]) S.z[j].it = { id: ++S.nid, k: 2, c: -1, sp: 0, t: 'teil', hp: 1, x: i, neu: 0 };
        } else if (t === 'siegel') z.it = { id: ++S.nid, k: 2, c: v % 10, sp: 0, t, hp: Math.floor(v / 10) || 1, x: 0, neu: 0 };
        else if (t === 'birne') z.it = { id: ++S.nid, k: 2, c: -1, sp: 0, t, hp: 1, x: v + k, neu: 0 };
        else if (t === 'zwilling') z.it = { id: ++S.nid, k: 2, c: -1, sp: 0, t, hp: 1, x: v, neu: 0, };
        else z.it = { id: ++S.nid, k: 2, c: -1, sp: 0, t, hp: v, x: v, neu: 0 };
      });
    }
    // füllen: keine fertigen Treffer, aber mindestens drei mögliche Züge
    for (let v = 0; v < 200; v++) {
      for (let i = 0; i < n; i++) if (S.z[i] && S.z[i].it && S.z[i].it.k === 0) S.z[i].it = null;
      for (let i = 0; i < n; i++) {
        const z = S.z[i];
        if (!z || z.it) continue;
        let it = null;
        for (let q = 0; q < 30; q++) {
          it = neuerStein(S, S.f[ri(S, S.f.length)]);
          z.it = it;
          if (!passtRueckwaerts(S, i, it.c)) break;
        }
      }
      if (zuege(S, 3).length >= 3 && !gruppen(S).length) break;
    }
    for (const [t, v, i] of merk) {
      const it = S.z[i].it;
      if (!it || it.k !== 0) continue;
      it.t = t; it.hp = v;
      if (t === 'schluessel') S.schl++;
    }
    return S;
  }
  // beim Füllen: ergäbe Farbe c auf Feld i nach links/oben schon einen Treffer?
  function passtRueckwaerts(S, i, c) {
    const w = S.w, r = (i / w) | 0, s = i % w;
    const f = (rr, ss) => (rr >= 0 && ss >= 0 && rr < S.h && ss < w ? farbe(S, rr * w + ss) : -1);
    if (f(r, s - 1) === c && f(r, s - 2) === c) return true;
    if (f(r - 1, s) === c && f(r - 2, s) === c) return true;
    if (f(r, s + 1) === c && (f(r, s + 2) === c || f(r, s - 1) === c)) return true;
    if (f(r + 1, s) === c && (f(r + 2, s) === c || f(r - 1, s) === c)) return true;
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) if (f(r + a, s) === c && f(r, s + b) === c && f(r + a, s + b) === c) return true;
    return false;
  }

  // ---------- Abfragen ----------
  function farbe(S, i) {
    const z = S.z[i];
    if (!z || !z.it || z.it.k !== 0 || z.it.sp) return -1;
    if (z.cov && !DECKEL[z.cov.t].match) return -1;
    return z.it.c;
  }
  // darf der Spieler den Stein bewegen?
  function greifbar(S, i) {
    const z = S.z[i];
    if (!z || !z.it || z.hon) return false;
    if (z.cov && !DECKEL[z.cov.t].zug) return false;
    return z.it.k === 0 || (z.it.k === 1 && z.it.t === 'paket');
  }
  // fällt / verschiebt sich der Inhalt?
  function beweglich(S, i) {
    const z = S.z[i];
    if (!z || !z.it || z.hon) return false;
    if (z.cov && !DECKEL[z.cov.t].zug) return false;
    return z.it.k !== 2;
  }
  const imRegen = (S, i) => !!S.regen && S.schirm <= 0 && i % S.w === S.regen.c;
  function wandZwischen(S, a, b) {
    if (a > b) { const t = a; a = b; b = t; }
    if (b - a === 1) return !!S.z[a].wr;
    if (b - a === S.w) return !!S.z[a].wb;
    return false;
  }
  function nachbarn(S, a, b) {
    const w = S.w;
    if (!S.z[a] || !S.z[b]) return false;
    const d = Math.abs(a - b);
    return (d === 1 && ((a / w) | 0) === ((b / w) | 0)) || d === w;
  }

  function trifftBei(S, i, col) {
    const c = col(i);
    if (c < 0) return false;
    const w = S.w, h = S.h, r = (i / w) | 0, s = i % w;
    let a = 1;
    for (let x = s - 1; x >= 0 && col(r * w + x) === c; x--) a++;
    for (let x = s + 1; x < w && col(r * w + x) === c; x++) a++;
    if (a >= 3) return true;
    a = 1;
    for (let y = r - 1; y >= 0 && col(y * w + s) === c; y--) a++;
    for (let y = r + 1; y < h && col(y * w + s) === c; y++) a++;
    if (a >= 3) return true;
    const u = r > 0 && col(i - w) === c, d = r < h - 1 && col(i + w) === c;
    const l = s > 0 && col(i - 1) === c, e = s < w - 1 && col(i + 1) === c;
    return (u && l && col(i - w - 1) === c) || (u && e && col(i - w + 1) === c) ||
      (d && l && col(i + w - 1) === c) || (d && e && col(i + w + 1) === c);
  }

  // Gleiche Farbe, Kante an Kante: ab vier Steinen gilt jede Form, wenn der getauschte Stein dazugehört
  function haufen(S, i, col, genug) {
    const c = col(i), w = S.w, n = S.z.length;
    if (c < 0) return [];
    const li = [i], da = new Set(li);
    for (let k = 0; k < li.length && li.length < genug; k++) {
      const q = li[k], s = q % w;
      for (const j of [q - w, q + w, s > 0 ? q - 1 : -1, s < w - 1 ? q + 1 : -1]) if (j >= 0 && j < n && !da.has(j) && col(j) === c) { da.add(j); li.push(j); }
    }
    return li;
  }
  function erlaubt(S, m) {
    const { a, b } = m;
    const za = S.z[a];
    if (b == null) return !!za && !!za.it && za.it.k === 0 && za.it.sp > 0 && greifbar(S, a) && !imRegen(S, a);
    if (!nachbarn(S, a, b) || !greifbar(S, a) || !greifbar(S, b) || wandZwischen(S, a, b)) return false;
    const zb = S.z[b];
    // Feuerwerk zündet beim Tauschen – ausser es landet im Regen
    if (za.it.sp && zb.it.sp) return !imRegen(S, b);
    if (za.it.sp && !imRegen(S, b)) return true;
    if (zb.it.sp && !imRegen(S, a)) return true;
    const col = (i) => farbe(S, i === a ? b : i === b ? a : i);
    // die Farbe folgt dem Stein, der Deckel bleibt auf dem Feld (nur Rauch ist hier möglich)
    return trifftBei(S, a, col) || trifftBei(S, b, col) || haufen(S, a, col, 4).length >= 4 || haufen(S, b, col, 4).length >= 4;
  }

  function zuege(S, max) {
    const out = [], w = S.w, n = S.z.length;
    for (let i = 0; i < n; i++) {
      const z = S.z[i];
      if (!z || !z.it) continue;
      if (z.it.sp && erlaubt(S, { a: i })) { out.push({ a: i }); if (max && out.length >= max) return out; }
      if (i % w < w - 1 && S.z[i + 1] && erlaubt(S, { a: i, b: i + 1 })) { out.push({ a: i, b: i + 1 }); if (max && out.length >= max) return out; }
      if (i + w < n && S.z[i + w] && erlaubt(S, { a: i, b: i + w })) { out.push({ a: i, b: i + w }); if (max && out.length >= max) return out; }
    }
    return out;
  }

  // ---------- Treffergruppen ----------
  /* Reihen ab drei und Viererquadrate zünden immer. `von` sind die Felder, die der Spieler gerade getauscht hat:
     Dort zählt jede zusammenhängende Form ab vier Steinen. Angrenzende Steine gleicher Farbe brennen mit. */
  function gruppen(S, von) {
    const w = S.w, h = S.h, n = w * h;
    const col = new Int8Array(n);
    let any = false;
    for (let i = 0; i < n; i++) col[i] = farbe(S, i);
    const p = new Int16Array(n).fill(-1);
    const finde = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
    const eins = (a, b) => {
      if (p[a] < 0) p[a] = a; if (p[b] < 0) p[b] = b;
      a = finde(a); b = finde(b); if (a !== b) p[b] = a; any = true;
    };
    const mh = {}, mv = {}, qu = {};
    const laeufe = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w;) {
      const i = r * w + c, f = col[i]; let e = c + 1;
      while (e < w && col[r * w + e] === f) e++;
      if (f >= 0 && e - c >= 3) { for (let x = c + 1; x < e; x++) eins(i, r * w + x); laeufe.push([i, e - c, 0]); }
      c = e;
    }
    for (let c = 0; c < w; c++) for (let r = 0; r < h;) {
      const i = r * w + c, f = col[i]; let e = r + 1;
      while (e < h && col[e * w + c] === f) e++;
      if (f >= 0 && e - r >= 3) { for (let y = r + 1; y < e; y++) eins(i, y * w + c); laeufe.push([i, e - r, 1]); }
      r = e;
    }
    const quad = [];
    for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) {
      const i = r * w + c, f = col[i];
      if (f >= 0 && col[i + 1] === f && col[i + w] === f && col[i + w + 1] === f) { eins(i, i + 1); eins(i, i + w); eins(i, i + w + 1); quad.push(i); }
    }
    if (von) for (const i of von) if (col[i] >= 0 && p[i] < 0) { const li = haufen(S, i, (q) => col[q], 99); if (li.length >= 4) for (const q of li) eins(i, q); }
    if (!any) return [];
    for (let i = 0, li = []; i < n; i++) if (p[i] >= 0) { li.push(i); while (li.length) { const q = li.pop(), s = q % w; for (const j of [q - w, q + w, s > 0 ? q - 1 : -1, s < w - 1 ? q + 1 : -1]) if (j >= 0 && j < n && col[j] === col[q] && (p[j] < 0 || finde(j) !== finde(q))) { eins(q, j); li.push(j); } } }
    for (const [i, l, v] of laeufe) { const k = finde(i); const m = v ? mv : mh; if (!(m[k] >= l)) m[k] = l; }
    for (const i of quad) qu[finde(i)] = 1;
    const g = {};
    for (let i = 0; i < n; i++) if (p[i] >= 0) { const k = finde(i); (g[k] = g[k] || { c: col[i], z: [], h: mh[k] || 0, v: mv[k] || 0, q: qu[k] || 0 }).z.push(i); }
    return Object.values(g);
  }
  // Welche Form gibt welches Feuerwerk? Drei Steine geben nichts, jede Form ab vier gibt etwas.
  function lohn(g, w) {
    const n = g.z.length;
    if (n < 4) return 0;
    if (n >= 8) return NOVA;
    if (n === 7) return METEOR;
    if (n === 6) return KOMET;
    if (n === 4 && g.h === 4) return RV;
    if (n === 4 && g.v === 4) return RH;
    if (g.h === 5 || g.v === 5) return RAD;
    return FORMART[formSchluessel(g.z.map((i) => [(i / w) | 0, i % w]))];
  }
  // Die gelegte Form, gemessen von dem Stein aus, der ihrer Mitte am nächsten liegt
  function formVon(z, w) {
    const q = z.map((i) => [(i / w) | 0, i % w]), r = q.reduce((s, v) => s + v[0], 0) / q.length, c = q.reduce((s, v) => s + v[1], 0) / q.length;
    let m = q[0]; for (const v of q) if (Math.hypot(v[0] - r, v[1] - c) < Math.hypot(m[0] - r, m[1] - c) - 1e-9) m = v;
    return q.map((v) => [v[0] - m[0], v[1] - m[1]]);
  }
  const BAUPUNKTE = [0, 0, 0, 0, 80, 140, 200, 260, 320];

  // ---------- Ablauf ----------
  function lauf(S, rec) { return { S, ph: rec ? [] : null, ev: null, q: [], qh: 0, ende: 0, ziel: new Set() }; }
  function ev(R, at, e, d) { if (R.ev) { d = d || {}; d.e = e; d.at = at; R.ev.push(d); } if (at > R.ende) R.ende = at; }
  function phaseAuf(R, p) { if (R.ph) { R.ev = []; R.ph.push({ p, ev: R.ev, d: 0 }); } R.ende = 0; R.S.phase++; }
  function phaseZu(R) {
    const S = R.S;
    if (S.fest != null) S.punkte = S.fest;
    // Endlos-Level: Punkte bringen Züge, jeder weitere kostet etwas mehr
    if (S.el) while (S.punkte >= S.el.naechst) { S.mv++; S.el.n++; S.el.ab = S.el.naechst; S.el.naechst += S.L.endlos.punkte + S.el.n * S.L.endlos.mehr; ev(R, R.ende, 'extrazug', { mv: S.mv, n: S.el.n }); }
    if (R.ph) { const p = R.ph[R.ph.length - 1]; p.d = R.ende; p.s = S.punkte; }
  }

  function plan(R, at, i, art, w, f) {
    const q = R.q, t = { at, i, art, w, f, fn: null };
    let lo = R.qh, hi = q.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (q[m].at <= at) lo = m + 1; else hi = m; }
    q.splice(lo, 0, t);
    return t;
  }
  function planFn(R, at, fn) { plan(R, at, -1, '', 0, 0).fn = fn; }
  function abarbeiten(R) {
    let g = 0;
    while (R.qh < R.q.length && g++ < 6000) {
      const t = R.q[R.qh++];
      if (t.fn) t.fn(t.at); else treffer(R, t.i, t.art, t.at, t.w, t.f);
      if (R.qh > 200) { R.q.splice(0, R.qh); R.qh = 0; }
    }
    R.q.length = 0; R.qh = 0;
  }

  function zielTreffer(R, at, t, i, c) {
    for (const g of R.S.ziele) {
      if (g.r > 0 && g.t === t && (t !== 'farbe' || g.c === c)) { g.r--; ev(R, at, 'ziel', { t, i, c: c == null ? -1 : c, r: g.r }); return; }
    }
  }
  // Ein Stein zählt 20 Punkte, mit jeder Stufe der Kettenreaktion die Hälfte mehr, höchstens das Dreifache
  const RESTPUNKTE = 2000, FWPUNKTE = 500, STEINPUNKTE = 20, kette = (k) => Math.min(3, 1 + 0.5 * Math.max(0, k - 1));
  function punkte(R, at, i, p) { R.S.punkte += p; if (p >= 100) ev(R, at, 'punkte', { i, p }); }

  /* art: 'm' Stein auf dem Feld ist Teil eines Treffers, 'n' Treffer nebenan, 'x' Feuer (Feuerwerk, Glut, Werkzeug) */
  function treffer(R, i, art, at, w, f) {
    const S = R.S, z = S.z[i];
    if (!z || z.w === w) return;
    z.w = w;
    if (art !== 'n') waende(R, i, at);
    if (z.cov) {
      const t = z.cov.t;
      if (t === 'rauch') {
        z.cov = null; ev(R, at, 'deckelweg', { i, t }); zielTreffer(R, at, t, i);
        if (art === 'n') return;
      } else if (t === 'katze') {
        if (art === 'm') return;
        katzeSpringt(R, i, at); return;
      } else {
        if (art === 'n' && DECKEL[t].match) return;       // Kette und Netz: nur der Stein selbst zählt
        if (--z.cov.hp <= 0) { z.cov = null; ev(R, at, 'deckelweg', { i, t }); zielTreffer(R, at, t, i); }
        else ev(R, at, 'deckel', { i, t, hp: z.cov.hp });
        S.punkte += 20;
        return;
      }
    }
    const it = z.it;
    if (!it) { if (art !== 'n') boden(R, i, at); return; }
    if (it.k === 0) {
      if (art === 'n') return;
      if (it.sp) {
        if (it.neu === S.phase || imRegen(S, i)) return;
        zuenden(R, i, it, at, {});
        return;
      }
      z.it = null;
      S.punkte += STEINPUNKTE * kette(S.kasc);
      ev(R, at, 'weg', { i, id: it.id, c: it.c, t: it.t, art });
      zielTreffer(R, at, 'farbe', i, it.c);
      if (it.t) {
        zielTreffer(R, at, it.t, i);
        if (it.t === 'schluessel') { if (--S.schl === 0) gitterAuf(R, at + 260); }
      }
      boden(R, i, at);
      return;
    }
    if (it.k === 1) {
      if (it.t === 'paket') return;
      if (it.t === 'kugel' && art !== 'x') return;
      if (--it.hp <= 0) { z.it = null; ev(R, at, 'bruch', { i, id: it.id, t: it.t }); zielTreffer(R, at, it.t, i); S.punkte += 40; }
      else ev(R, at, 'riss', { i, id: it.id, t: it.t, hp: it.hp });
      return;
    }
    block(R, i, it, art, at, w, f);
  }

  function waende(R, i, at) {
    const S = R.S, z = S.z[i], w = S.w;
    if (z.wr) { z.wr = 0; ev(R, at, 'mauer', { i, s: 'r' }); zielTreffer(R, at, 'mauer', i); }
    if (z.wb) { z.wb = 0; ev(R, at, 'mauer', { i, s: 'u' }); zielTreffer(R, at, 'mauer', i); }
    if (i % w > 0 && S.z[i - 1] && S.z[i - 1].wr) { S.z[i - 1].wr = 0; ev(R, at, 'mauer', { i: i - 1, s: 'r' }); zielTreffer(R, at, 'mauer', i); }
    if (i >= w && S.z[i - w] && S.z[i - w].wb) { S.z[i - w].wb = 0; ev(R, at, 'mauer', { i: i - w, s: 'u' }); zielTreffer(R, at, 'mauer', i); }
  }

  function boden(R, i, at) {
    const S = R.S, z = S.z[i];
    if (z.hon) { z.hon = 0; ev(R, at, 'honigweg', { i }); zielTreffer(R, at, 'honig', i); }
    else if (z.bed > 0) {
      z.bed--; ev(R, at, 'asche', { i, hp: z.bed }); S.punkte += 20;
      if (z.bed === 0) zielTreffer(R, at, 'asche', i);
    }
    if (z.gl > 0 && z.gb < S.zugNr) glutBrand(R, i, at);
  }

  // Die zusammenhängende Glut brennt vom getroffenen Feld aus ab
  function glutBrand(R, i, at) {
    const S = R.S, w = S.w, reg = [[i, 0]], da = new Set([i]);
    for (let k = 0; k < reg.length; k++) {
      const [j, d] = reg[k], r = (j / w) | 0, c = j % w;
      for (const [a, b] of NACHBAR) {
        const rr = r + a, cc = c + b, q = rr * w + cc;
        if (rr < 0 || cc < 0 || rr >= S.h || cc >= w || da.has(q)) continue;
        const z = S.z[q];
        if (z && z.gl > 0 && z.gb < S.zugNr) { da.add(q); reg.push([q, d + 1]); }
      }
    }
    const wl = ++S.wid;
    S.stat.glut++;
    ev(R, at, 'glutbrand', { z: reg });
    for (const [j, d] of reg) { S.z[j].gl = 0; plan(R, at + 120 + d * 55, j, 'x', wl, -1); }
    S.punkte += 15 * reg.length;
  }

  function katzeSpringt(R, i, at) {
    const S = R.S, z = S.z[i], hp = z.cov.hp - 1;
    z.cov = null;
    if (hp <= 0) { ev(R, at, 'katze', { i, j: -1, hp: 0 }); zielTreffer(R, at, 'katze', i); S.punkte += 100; return; }
    const o = [];
    for (let j = 0; j < S.z.length; j++) if (j !== i && normalFrei(S, j)) o.push(j);
    const j = o.length ? o[ri(S, o.length)] : i;
    S.z[j].cov = { t: 'katze', hp };
    S.z[j].w = z.w;
    ev(R, at, 'katze', { i, j, hp });
  }
  // gewöhnlicher Stein ohne Deckel, auf den sich etwas setzen darf
  function normalFrei(S, j) {
    const z = S.z[j];
    return !!z && !!z.it && z.it.k === 0 && !z.it.sp && !z.it.t && !z.cov && !z.hon && S.L._st.band[j] < 0;
  }

  function gitterAuf(R, at) {
    const S = R.S;
    for (let j = 0; j < S.z.length; j++) {
      const it = S.z[j] && S.z[j].it;
      if (it && it.t === 'gitter') { S.z[j].it = null; ev(R, at, 'bruch', { i: j, id: it.id, t: 'gitter' }); zielTreffer(R, at, 'gitter', j); }
    }
  }

  function block(R, i, it, art, at, w, f) {
    const S = R.S;
    let wo = i;
    if (it.t === 'teil') {
      wo = it.x; it = S.z[wo].it;
      if (S.z[wo].w === w && wo !== i) return;
      S.z[wo].w = w;
    }
    const z = S.z[wo], t = it.t;
    const weg = () => { z.it = null; ev(R, at, 'bruch', { i: wo, id: it.id, t, c: it.c }); zielTreffer(R, at, t, wo); S.punkte += 50; };
    const riss = () => { ev(R, at, 'riss', { i: wo, id: it.id, t, hp: it.hp }); S.punkte += 20; };
    switch (t) {
      case 'gitter': ev(R, at, 'klirr', { i: wo, t }); return;
      case 'granit': case 'geist':
        if (art !== 'x') { ev(R, at, 'klirr', { i: wo, t }); return; }
        break;
      case 'siegel':
        if (art === 'n' && f !== it.c) { ev(R, at, 'klirr', { i: wo, t }); return; }
        break;
      case 'tresor':
        if (it.hp === 2 && art !== 'x') { ev(R, at, 'klirr', { i: wo, t }); return; }
        break;
      case 'birne':
        if (it.x !== S.birne) { ev(R, at, 'klirr', { i: wo, t }); return; }
        S.birne++; weg(); ev(R, at, 'birne', { n: S.birne }); return;
      case 'maulwurf':
        if (!S.maul || S.maul.p !== it.x || S.maul.taub) return;
        S.maul.hp--; S.maul.taub = 1;
        ev(R, at, 'maulwurf', { i: wo, hp: S.maul.hp }); zielTreffer(R, at, 'maulwurf', wo); S.punkte += 60;
        if (S.maul.hp <= 0) {
          S.L.maul.forEach((j) => { const q = S.z[j].it; if (q && q.t === 'maulwurf') { S.z[j].it = null; ev(R, at + 200, 'bruch', { i: j, id: q.id, t: 'maulwurf' }); } });
          S.maul = null;
        }
        return;
      case 'zwilling': {
        let j = -1;
        for (let k = 0; k < S.z.length; k++) { const q = S.z[k] && S.z[k].it; if (k !== wo && q && q.t === 'zwilling' && q.x === it.x) j = k; }
        if (j >= 0 && S.z[j].it.hp > 1) {
          const q = S.z[j].it; S.z[j].it = null; weg();
          ev(R, at, 'bruch', { i: j, id: q.id, t }); zielTreffer(R, at, t, j);
        } else if (j < 0) weg();
        else { it.hp = 3; ev(R, at, 'riss', { i: wo, id: it.id, t, hp: 3 }); }
        return;
      }
      case 'wachs': S.wachsNass = 1; break;
      case 'laterne': case 'speier':
        if (--it.hp > 0) { riss(); return; }
        for (const j of [wo + 1, wo + S.w, wo + S.w + 1]) S.z[j].it = null;
        weg(); S.punkte += 300;
        { const wl = ++S.wid, gr = t === 'speier' ? 9 : 1;
          const r0 = (wo / S.w) | 0, c0 = wo % S.w;
          ev(R, at, 'boom', { s: t === 'speier' ? NOVA : BOELLER, i: wo, gross: 1 });
          for (let r = r0 - gr; r <= r0 + 1 + gr; r++) for (let c = c0 - gr; c <= c0 + 1 + gr; c++) {
            if (r < 0 || c < 0 || r >= S.h || c >= S.w) continue;
            const dr = r < r0 ? r0 - r : Math.max(0, r - r0 - 1), dc = c < c0 ? c0 - c : Math.max(0, c - c0 - 1);
            plan(R, at + 160 + 45 * Math.max(dr, dc), r * S.w + c, 'x', wl, -1);
          } }
        return;
    }
    if (--it.hp <= 0) weg(); else riss();
  }

  // ---------- Feuerwerk ----------
  function haeufigste(S, ohne) {
    const n = {}; let b = -1;
    for (let i = 0; i < S.z.length; i++) { const c = farbe(S, i); if (c >= 0 && c !== ohne) n[c] = (n[c] || 0) + 1; }
    for (const c of S.f) if (n[c] && (b < 0 || n[c] > n[b])) b = c;
    return b;
  }
  function zuenden(R, i, it, at, o) {
    const S = R.S, z = S.z[i];
    if (z.it === it) z.it = null;
    S.stat.fw++;
    punkte(R, at, i, 40);
    wirkung(R, i, it.sp, at, Object.assign({ fm: it.fm }, o), it.id);
  }
  /* Welche Felder trifft ein Feuerwerk am Feld i, und wann? [Reihe, Spalte, Millisekunden]…
     Frosch, Feuerrad und Kettenblitz suchen sich ihre Felder selbst und stehen darum in wirkung(). */
  const MITTE = [[-1, -1], [0, -1], [1, -1], [0, 0], [-1, 1], [0, 1], [1, 1]];
  function muster(sp, i, w, h, fm) {
    const r = (i / w) | 0, c = i % w, o = [[r, c, 0]], x = (a, b, t) => o.push([r + a, c + b, t]);
    const zeile = (a, t, ms) => { for (let k = 0; k < w; k++) x(a, k - c, t + Math.abs(k - c) * ms); }, spalte = (b, t, ms) => { for (let k = 0; k < h; k++) x(k - r, b, t + Math.abs(k - r) * ms); };
    const strahl = (a, b, n, ms) => { for (let k = 1; k <= n; k++) x(a * k, b * k, k * ms); }, seit = c >= w - 1 - c ? -1 : 1, hoch = r >= h - 1 - r ? -1 : 1;
    const einschlag = (t) => { for (const [a, b] of fm || MITTE) for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 1]]) x(2 * a + p, 2 * b + q, t + 45 * Math.round(Math.hypot(2 * a + p, 2 * b + q))); };
    switch (sp) {
      case RH: zeile(0, 0, 54); break;
      case RV: spalte(0, 0, 54); break;
      case BOELLER: for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a) + Math.abs(b) < 4) x(a, b, 120 + 65 * Math.max(Math.abs(a), Math.abs(b))); break;
      case KOMET: if (fm) { einschlag(340); zeile(0, 340, 55); spalte(0, 340, 55); } else for (let a = -1; a <= 1; a++) { zeile(a, 340, 50); spalte(a, 340, 50); } break;
      case METEOR: einschlag(340); zeile(0, 340, 55); spalte(0, 340, 55); break;
      case NOVA: for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) x(a - r, b - c, 520 + 72 * Math.round(Math.hypot(a - r, b - c))); break;
      case WINKEL: strahl(0, seit, w, 58); strahl(hoch, 0, h, 58); break;                       // zwei Strahlen im rechten Winkel
      case DREIZACK: strahl(0, -1, 4, 62); strahl(0, 1, 4, 62); strahl(hoch, 0, 4, 62); break;
      case SCHWAERMER: for (let k = 0; k < w; k++) x((k - c) & 1 ? hoch : 0, k - c, Math.abs(k - c) * 62); break;
      case ZWILLING: for (const a of [-1, 1]) zeile(r + a < 0 || r + a >= h ? 0 : a, 60, 54); break;
      case SCHLANGE: for (let k = -9; k <= 9; k++) { const a = [0, 1, 0, -1][((k % 4) + 4) % 4]; x(a, k, Math.abs(k) * 60); x(k, a, 40 + Math.abs(k) * 60); } break;
      case KREUZ: zeile(0, 0, 54); spalte(0, 0, 54); break;
      case RING: { let k = 0; const p = [-2, -2]; for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let q = 0; q < 4; q++) { x(p[0], p[1], 120 + 42 * k++); p[0] += a; p[1] += b; } break; }
      case ECKEN: for (const a of [0, h - 1]) for (const b of [0, w - 1]) for (let p = 0; p < 3; p++) for (let q = 0; p + q < 3; q++) x(a + (a ? -p : p) - r, b + (b ? -q : q) - c, 420 + 80 * (p + q)); break;
      case SCHERE: for (const a of [-1, 1]) for (const b of [-1, 1]) strahl(a, b, 9, 62); break;
      case ACHTSTERN: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) strahl(a, b, 9, 58); break;
      case KONFETTI: for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.abs(a) + Math.abs(b); if (d && d < 5 && !(d & 1)) x(a, b, 100 + 95 * (d >> 1) + ((a * 3 + b * 5 + 40) % 4) * 28); } break;
      case MUEHLE: for (let k = 0; k < 4; k++) [[-1, 0], [-2, 0], [-2, 1], [-3, 1], [-3, 2]].forEach(([a, b], q) => { for (let d = 0; d < k; d++) [a, b] = [b, -a]; x(a, b, 90 + 80 * q); }); break;
    }
    return o;
  }
  // Wirkung eines Feuerwerks am Feld i (id: Sprite, das dabei verschwindet)
  function wirkung(R, i, sp, at, o, id) {
    const S = R.S, w = S.w, h = S.h, r = (i / w) | 0, c = i % w, wl = ++S.wid;
    const x = (rr, cc, t) => { if (rr >= 0 && cc >= 0 && rr < h && cc < w) plan(R, at + t, rr * w + cc, 'x', wl, -1); };
    o = o || {};
    if (sp === RAD) {
      let f = o.f == null ? -1 : o.f;
      if (f < 0) f = haeufigste(S);
      const zi = [];
      for (let j = 0; j < S.z.length; j++) if (f >= 0 && farbe(S, j) === f) zi.push(j);
      ev(R, at, 'boom', { s: sp, i, id, f, z: zi });
      x(r, c, 0);
      zi.forEach((j, k) => plan(R, at + 440 + k * 34, j, 'x', wl, -1));
      return;
    }
    if (sp === FROSCH) {
      ev(R, at, 'boom', { s: sp, i, id });
      x(r, c, 0); for (const [a, b] of NACHBAR) x(r + a, c + b, 60);
      const n = o.n || 1;
      for (let k = 0; k < n; k++) froschSprung(R, i, at + 90 + k * 110, o.last, o.fm);
      return;
    }
    if (sp === BLITZ) {                                 // springt über die sechs wichtigsten Felder
      const zi = []; for (let k = 0; k < 6; k++) { const j = zielfeld(S, R.ziel, i); if (j < 0) break; R.ziel.add(j); zi.push(j); }
      ev(R, at, 'boom', { s: sp, i, id, z: zi }); x(r, c, 0);
      zi.forEach((j, k) => plan(R, at + 180 + k * 120, j, 'x', wl, -1));
      return;
    }
    ev(R, at, 'boom', { s: sp, i, id });
    for (const [rr, cc, t] of muster(sp, i, w, h, o.fm)) x(rr, cc, t);
    // Der Meteor schlägt ein zweites Mal in seiner Form ein, auf dem wichtigsten Ziel
    if (sp === METEOR && !o.zweiter) planFn(R, at + 720, (t) => { const j = zielfeld(S, R.ziel, i); if (j < 0) return; R.ziel.add(j); wirkung(R, j, METEOR, t, { fm: o.fm, zweiter: 1 }, 0); });
  }
  function froschSprung(R, i, at, last, fm) {
    const S = R.S;
    planFn(R, at, (t0) => {
      const j = zielfeld(S, R.ziel, i);
      if (j < 0) return;
      R.ziel.add(j);
      ev(R, t0, 'sprung', { i, j, last: last || 0 });
      const t1 = t0 + 560;
      ev(R, t1, 'landung', { j });
      if (last) planFn(R, t1, (t2) => { wirkung(R, j, last, t2, { fm }, 0); });
      else plan(R, t1, j, 'x', ++S.wid, -1);
    });
  }
  // wohin springt der Frosch? Offene Ziele zuerst
  function zielfeld(S, tabu, von) {
    let best = 0, li = [];
    const will = {}, farb = {};
    for (const g of S.ziele) if (g.r > 0) { if (g.t === 'farbe') farb[g.c] = 1; else will[g.t] = 1; }
    for (let i = 0; i < S.z.length; i++) {
      const z = S.z[i];
      if (!z || tabu.has(i) || i === von) continue;
      let v = 0; const it = z.it;
      if (z.cov) v = Math.max(v, will[z.cov.t] ? 12 : 4);
      if (z.bed && !z.cov && (!it || it.k === 0)) v = Math.max(v, will.asche ? 10 : 1);
      if (z.hon && !z.cov) v = Math.max(v, will.honig ? 10 : 3);
      if (it) {
        if (it.k === 0 && !z.cov) {
          if (it.sp) v = Math.max(v, 0.5);
          else {
            v = Math.max(v, farb[it.c] ? 3 : 1);
            if (it.t) v = Math.max(v, will[it.t] || (it.t === 'schluessel' && will.gitter) ? 12 : 5);
            const u = S.L._st.auf[i];
            if (will.paket && u >= 0 && S.z[u] && S.z[u].it && S.z[u].it.t === 'paket') v = Math.max(v, 11);
          }
        } else if (it.k === 1) { if (it.t !== 'paket') v = Math.max(v, will[it.t] ? 12 : 3); }
        else if (it.k === 2) {
          let t = it.t; if (t === 'teil') t = S.z[it.x].it.t;
          if (t === 'gitter') v = 0;
          else if (t === 'birne') v = it.x === S.birne ? 13 : 0;
          else if (t === 'maulwurf') v = S.maul && S.maul.p === it.x && !S.maul.taub ? 13 : 0;
          else v = Math.max(v, will[t] ? (t === 'granit' || t === 'geist' || t === 'tresor' ? 14 : 12) : 4);
        }
      }
      if ((z.wr || z.wb) && will.mauer) v = Math.max(v, 11);
      if (v > best) { best = v; li = [i]; } else if (v === best && v > 0) li.push(i);
    }
    return li.length ? li[ri(S, li.length)] : -1;
  }

  // Zwei Feuerwerke zusammen. Mitte ist Feld i. Regel: Jedes Paar vereint beide Wirkungen, meist verstärkt.
  function kombo(R, i, a, b, at) {
    const S = R.S, w = S.w, h = S.h, r = (i / w) | 0, c = i % w;
    if (a.sp > b.sp) { const t = a; a = b; b = t; }
    const A = a.sp, B = b.sp, rak = (s) => s === RH || s === RV;
    S.stat.fw += 2;
    punkte(R, at, i, 200);
    ev(R, at, 'kombo', { i, a: A, b: B, ia: a.id, ib: b.id });
    let wl = ++S.wid;
    const x = (rr, cc, t) => { if (rr >= 0 && cc >= 0 && rr < h && cc < w) plan(R, at + t, rr * w + cc, 'x', wl, -1); };
    // Kreuz aus Reihen und Spalten, je Seite q0 Felder breiter
    const kreuz = (q0, t, ms) => { for (let q = -q0; q <= q0; q++) { for (let k = 0; k < w; k++) x(r + q, k, t + Math.abs(k - c) * ms); for (let k = 0; k < h; k++) x(k, c + q, t + Math.abs(k - r) * ms); } };
    const raketen = (q0) => { const o = q0 ? { gross: 1 } : {}; ev(R, at, 'boom', Object.assign({ s: RH, i }, o)); ev(R, at, 'boom', Object.assign({ s: RV, i }, o)); kreuz(q0, q0 ? 90 : 0, 54); };
    const grossBoeller = (t) => { ev(R, at + t, 'boom', { s: BOELLER, i, gross: 1 }); for (let q = -4; q <= 4; q++) for (let k = -4; k <= 4; k++) if (Math.abs(q) + Math.abs(k) < 7) x(r + q, c + k, t + 120 + 62 * Math.max(Math.abs(q), Math.abs(k))); };
    const grossKomet = (q0, t) => { ev(R, at + t, 'boom', { s: KOMET, i, gross: 1 }); kreuz(q0, t + 340, 50); };
    // Feuerrad mit Partner: Steine der häufigsten Farbe werden selbst zum Partner. Sind es mehr als `viele`, verbrennt der Rest.
    const verwandle = (art, viele, fm) => {
      const f = haeufigste(S), zi = [];
      for (let j = 0; j < S.z.length; j++) if (f >= 0 && farbe(S, j) === f && S.z[j].it && !S.z[j].cov) zi.push(j);
      ev(R, at, 'boom', { s: RAD, i, f, z: zi });
      const n = Math.min(viele, zi.length), wer = new Set(); for (let k = 0; k < n; k++) wer.add(zi[Math.floor((k + 0.5) * zi.length / n)]);
      let nr = 0;
      zi.forEach((j, k) => {
        if (!wer.has(j)) { plan(R, at + 440 + k * 34, j, 'x', wl, -1); return; }
        const m = nr++;
        planFn(R, at + 440 + k * 34, (t) => {
          const z = S.z[j];
          if (!z.it || z.it.k !== 0 || z.it.sp) return;
          const alt = z.it, sp = rak(art) ? (m % 2 ? RV : RH) : art;
          zielTreffer(R, t, 'farbe', j, alt.c);
          if (alt.t) { zielTreffer(R, t, alt.t, j); if (alt.t === 'schluessel' && --S.schl === 0) gitterAuf(R, t + 260); }
          z.it = { id: ++S.nid, k: 0, c: -1, sp, t: '', hp: 0, x: 0, neu: S.phase, fm };
          ev(R, t, 'mach', { i: j, id: z.it.id, s: sp, alt: alt.id, fm });
          const it = z.it;
          planFn(R, at + 840 + zi.length * 34 + m * (sp === KOMET || sp === NOVA || sp === METEOR ? 340 : 70), (t2) => { if (S.z[j].it === it) zuenden(R, j, it, t2, {}); });
        });
      });
    };
    x(r, c, 0);
    if (B >= WINKEL) {
      // Die übrigen Feuerwerke folgen vier einfachen Regeln, je nach Partner
      if (A === RAD) verwandle(B, B === METEOR ? 3 : B === ACHTSTERN ? 6 : 99, b.fm);
      else if (A === FROSCH) wirkung(R, i, FROSCH, at + 60, { last: B, n: 2, fm: b.fm }, 0);
      else if (A === NOVA) { wirkung(R, i, B, at, { fm: b.fm }, 0); wirkung(R, i, NOVA, at + 480, {}, 0); wirkung(R, i, NOVA, at + 1100, {}, 0); }
      else {                                            // beide zugleich, danach noch einmal beide auf dem wichtigsten Ziel
        const beide = (q, t) => { wirkung(R, q, A, t, { fm: a.fm }, 0); wirkung(R, q, B, t + 40, { fm: b.fm }, 0); };
        beide(i, at); planFn(R, at + 640, (t) => { const j = zielfeld(S, R.ziel, i); if (j < 0) return; R.ziel.add(j); beide(j, t); });
      }
    } else if (B === NOVA) {
      if (A === NOVA) for (let k = 0; k < 3; k++) wirkung(R, i, NOVA, at + 60 + k * 560, {}, 0);
      else if (A === RAD) verwandle(NOVA, 3);
      else if (A === FROSCH) { wirkung(R, i, NOVA, at + 60, {}, 0); wirkung(R, i, FROSCH, at + 620, { last: NOVA }, 0); }
      else {
        if (rak(A)) raketen(1); else if (A === BOELLER) grossBoeller(0); else grossKomet(2, 0);
        const t = A === KOMET ? 640 : 380; wirkung(R, i, NOVA, at + t, {}, 0); wirkung(R, i, NOVA, at + t + 560, {}, 0);
      }
    } else if (B === KOMET) {
      if (A === KOMET) { grossKomet(3, 0); wl = ++S.wid; grossKomet(3, 560); }
      else if (A === RAD) verwandle(KOMET, 5);
      else if (A === FROSCH) wirkung(R, i, FROSCH, at + 60, { last: KOMET, n: 2 }, 0);
      else { if (A === BOELLER) grossBoeller(0); else { ev(R, at, 'boom', { s: RH, i, gross: 1 }); ev(R, at, 'boom', { s: RV, i, gross: 1 }); } grossKomet(2, 0); }
    } else if (B === RAD) {
      if (A === RAD) {                                  // zwei Räder holen zwei Farben, dann alles übrige
        const f1 = haeufigste(S), f2 = haeufigste(S, f1);
        [f1, f2].forEach((f, k) => { const zi = []; for (let j = 0; j < S.z.length; j++) if (f >= 0 && farbe(S, j) === f) zi.push(j); if (!zi.length) return; ev(R, at + k * 240, 'boom', { s: RAD, i, f, z: zi }); zi.forEach((j, q) => plan(R, at + k * 240 + 440 + q * 34, j, 'x', wl, -1)); });
        wirkung(R, i, NOVA, at + 700, {}, 0); wirkung(R, i, NOVA, at + 1260, {}, 0);
      } else verwandle(A, 99);
    } else if (rak(A) && rak(B)) raketen(0);
    else if (A === FROSCH && B === FROSCH) wirkung(R, i, FROSCH, at, { n: 3 }, 0);
    else if (A === FROSCH) wirkung(R, i, FROSCH, at, { last: B }, 0);
    else if (B === FROSCH) wirkung(R, i, FROSCH, at, { last: A }, 0);
    else if (rak(A) && B === BOELLER) { raketen(1); ev(R, at, 'boom', { s: BOELLER, i }); }
    else grossBoeller(0);                               // Böller + Böller
  }

  // ---------- Schwerkraft ----------
  function fallen(R) {
    const S = R.S, st = S.L._st, w = S.w, n = S.z.length;
    const weg = R.ph ? {} : null, tief = {};
    let tick = 0, bewegt = false;
    const frisch = S.el ? new Set() : null;
    const frei = (i) => { const z = S.z[i]; return !!z && !z.it; };
    // kommt von oben noch etwas nach?
    const speist = (i) => {
      for (let k = i, g = 0; g < 99; g++) {
        if (st.quell[k]) return true;
        const u = st.auf[k];
        if (u < 0) return false;
        if (k - u === w && S.z[u].wb) return false;
        if (S.z[u].it) return beweglich(S, u);
        // leeres Feld mit Honig oder Deckel lässt nichts durch
        if (S.z[u].hon || (S.z[u].cov && !DECKEL[S.z[u].cov.t].zug)) return false;
        k = u;
      }
      return false;
    };
    for (; tick < 240; tick++) {
      let los = false;
      const zog = {};
      const nimm = (von, nach) => {
        const it = S.z[von].it; S.z[von].it = null; S.z[nach].it = it; zog[it.id] = 1; los = true;
        if (it.t === 'kugel') tief[it.id] = (tief[it.id] || 0) + 1;
        if (weg) { const p = weg[it.id] = weg[it.id] || { id: it.id, p: [[tick, von]] }; if (p.p[p.p.length - 1][0] < tick) p.p.push([tick, von]); p.p.push([tick + 1, nach]); }
      };
      for (let i = n - 1; i >= 0; i--) {
        if (!frei(i)) continue;
        const u = st.auf[i];
        if (u >= 0) {
          const wand = i - u === w && S.z[u].wb;
          const it = S.z[u].it;
          if (!wand && it && !zog[it.id] && beweglich(S, u)) { nimm(u, i); continue; }
        } else if (st.quell[i]) {
          const it = neuerStein(S, ziehFarbe(S)); S.z[i].it = it; zog[it.id] = 1; los = true;
          if (frisch) frisch.add(it.id);
          if (weg) weg[it.id] = { id: it.id, neu: it.c, p: [[tick, -1 - i], [tick + 1, i]] };
          continue;
        }
        if (st.torAus[i] != null || speist(i)) continue;
        // schräg nachrutschen
        const c = i % w; if (i < w) continue;
        const li = (tick + i) & 1 ? [-1, 1] : [1, -1];
        for (const d of li) {
          if (c + d < 0 || c + d >= w) continue;
          const q = i - w + d, unter = i + d;
          if (!S.z[q] || !S.z[q].it || zog[S.z[q].it.id] || !beweglich(S, q)) continue;
          if (S.z[unter] && !S.z[unter].it && !S.z[q].wb) continue;             // fällt selber gerade
          if (st.torEin[q] != null && !S.z[st.torEin[q]].it) continue;
          const obenrum = !(d < 0 ? S.z[q].wr : (S.z[i - w] && S.z[i - w].wr)) && !(S.z[i - w] && S.z[i - w].wb);
          const untenrum = !S.z[q].wb && !(d < 0 ? (S.z[unter] && S.z[unter].wr) : S.z[i].wr);
          if (!obenrum && !untenrum) continue;
          nimm(q, i); break;
        }
      }
      if (!los) break;
      bewegt = true;
    }
    // Mit nur drei Farben würde die Kettenreaktion nie enden: Je länger sie läuft, desto eher
    // fällt eine Farbe nach, die gerade nicht zündet.
    if (frisch && frisch.size) {
      const dicht = Math.min(0.96, S.L.endlos.dicht + 0.13 * S.kasc);
      for (let i = 0; i < n; i++) {
        const it = S.z[i] && S.z[i].it; if (!it || !frisch.has(it.id) || !passtRueckwaerts(S, i, it.c) || rnd(S) >= dicht) continue;
        const f = mische(S, S.f.slice()).find((c) => !passtRueckwaerts(S, i, c));
        if (f != null) { it.c = f; if (weg) weg[it.id].neu = f; }
      }
    }
    if (bewegt && R.ph) R.ph.push({ p: 'fall', mv: Object.values(weg), t: tick });
    // Glaskugeln, die tief genug gefallen sind
    const bruch = [], ab = [];
    for (let i = 0; i < n; i++) {
      const it = S.z[i] && S.z[i].it;
      if (!it || it.k !== 1) continue;
      if (it.t === 'kugel' && tief[it.id] >= 2) bruch.push(i);
      if (it.t === 'paket' && st.aus[i]) ab.push(i);
    }
    if (bruch.length || ab.length) {
      phaseAuf(R, 'hit');
      for (const i of bruch) { const it = S.z[i].it; S.z[i].it = null; ev(R, 0, 'bruch', { i, id: it.id, t: 'kugel' }); zielTreffer(R, 0, 'kugel', i); S.punkte += 80; }
      for (const i of ab) { const it = S.z[i].it; S.z[i].it = null; ev(R, 0, 'abgabe', { i, id: it.id }); zielTreffer(R, 0, 'paket', i); punkte(R, 0, i, 200); }
      ev(R, 160, 'ende', {});
      phaseZu(R);
      fallen(R);
    }
    return bewegt;
  }

  // ---------- Treffer auflösen, bis Ruhe ist ----------
  function aufloesen(R, von) { R.von = von; for (let runde = 0; runde < 60 && loese(R); runde++); }
  // dasselbe mit Halt nach jeder Runde: Hier darf der Spieler reinfunken
  function* schrittweise(R, von) { R.von = von; R.offen = true; for (let runde = 0; runde < 90 && loese(R); runde++) yield; R.offen = false; }
  // Eine Runde: Treffer suchen, abbrennen, nachfallen lassen. false, wenn nichts mehr brennt
  function loese(R) {
    const S = R.S, von = R.von;
    {
      const gr = gruppen(S, von);
      if (!gr.length && !R.q.length) return false;
      phaseAuf(R, 'hit');
      if (gr.length) { S.kasc++; if (S.kasc > S.stat.kasc) S.stat.kasc = S.kasc; }
      const neuGlut = [];
      for (const g of gr) {
        const w = ++S.wid, sp = lohn(g, S.w);
        let platz = -1;
        if (sp) {
          const kann = (i) => { const z = S.z[i]; return !z.cov || DECKEL[z.cov.t].zug; };
          if (von) for (const i of von) if (g.z.includes(i) && kann(i)) { platz = i; break; }
          if (platz < 0) { const k = g.z.filter(kann); if (k.length) platz = k[k.length >> 1]; }
        }
        ev(R, 0, 'treffer', { z: g.z, c: g.c, k: S.kasc, mach: platz, s: sp });
        // erst die Steine selbst …
        for (const i of g.z) treffer(R, i, 'm', 0, w, g.c);
        if (platz >= 0 && !S.z[platz].it) {
          const it = { id: ++S.nid, k: 0, c: -1, sp, t: '', hp: 0, x: 0, neu: S.phase, fm: sp === KOMET || sp === METEOR ? formVon(g.z, S.w) : undefined };
          S.z[platz].it = it;
          ev(R, 200, 'mach', { i: platz, id: it.id, s: sp, fm: it.fm, form: 1 });
          S.punkte += BAUPUNKTE[Math.min(8, g.z.length)];
        }
        // … dann die Nachbarfelder
        for (const i of g.z) {
          const r = (i / S.w) | 0, c = i % S.w;
          for (const [a, b] of NACHBAR) {
            const rr = r + a, cc = c + b;
            if (rr >= 0 && cc >= 0 && rr < S.h && cc < S.w) plan(R, 90, rr * S.w + cc, 'n', w, g.c);
          }
        }
        if (von && von.some((i) => g.z.includes(i))) neuGlut.push(...g.z);
      }
      abarbeiten(R);
      const gz = [];
      for (const i of neuGlut) {
        const z = S.z[i];
        if (z.it && z.it.k === 2) continue;
        if (imRegen(S, i) || z.cov && !DECKEL[z.cov.t].match) continue;
        z.gl = S.glut; z.gb = S.zugNr; gz.push(i);
      }
      if (gz.length) ev(R, R.ende, 'glut', { z: gz, n: S.glut });
      ev(R, Math.max(R.ende, gr.length ? 230 : 120), 'ende', {});
      phaseZu(R);
      fallen(R);
      R.von = null;
    }
    return true;
  }
  const gewonnen = (S) => !S.el && S.ziele.every((g) => g.r <= 0);

  // ---------- Rundenende: die Hindernisse sind dran ----------
  function rundenende(R) {
    const S = R.S, st = S.L._st, w = S.w, n = S.z.length;
    phaseAuf(R, 'runde');
    const ruhe = S.schirm > 0;
    if (ruhe) { S.schirm--; ev(R, 0, 'schirm', { n: S.schirm }); }
    // Förderbänder laufen immer
    (S.L.band || []).forEach((p, k) => {
      const its = p.map((i) => S.z[i].it);
      if (its.some((t, q) => t && !beweglich(S, p[q]))) return;
      p.forEach((i, q) => { S.z[i].it = its[(q + p.length - 1) % p.length]; });
      ev(R, 0, 'band', { k, ids: its.map((t) => (t ? t.id : 0)), z: p });
      ev(R, 260, 'ende', {});
    });
    if (!ruhe) {
      const alle = (t) => { const o = []; for (let i = 0; i < n; i++) if (S.z[i] && S.z[i].it && S.z[i].it.t === t) o.push(i); return o; };
      const umkreis = (i, rad) => {
        const r = (i / w) | 0, c = i % w, o = [];
        for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) { const rr = r + a, cc = c + b; if (rr >= 0 && cc >= 0 && rr < S.h && cc < w && (a || b)) o.push(rr * w + cc); }
        return o;
      };
      // Zwillinge heilen
      for (const i of alle('zwilling')) { const it = S.z[i].it; if (it.hp > 1) { it.hp--; if (it.hp === 1) ev(R, 0, 'heil', { i, id: it.id }); else ev(R, 0, 'riss', { i, id: it.id, t: 'zwilling', hp: it.hp, still: 1 }); } }
      // Maulwurf wechselt das Loch
      if (S.maul) { S.maul.p = (S.maul.p + 1) % S.L.maul.length; S.maul.taub = 0; ev(R, 0, 'maulauf', { i: S.L.maul[S.maul.p], p: S.maul.p }); }
      // Zeitzünder ticken
      for (const i of alle('zuender')) {
        const it = S.z[i].it;
        if (--it.hp <= 0) {
          S.mv = Math.max(0, S.mv - 3); it.hp = 9;
          ev(R, 0, 'knall', { i, id: it.id, mv: S.mv, hp: it.hp });
        } else ev(R, 0, 'tick', { i, id: it.id, hp: it.hp });
      }
      // Wachs wächst, wenn es in Ruhe gelassen wurde
      const wa = alle('wachs');
      if (wa.length && !S.wachsNass) {
        const o = [];
        for (const i of wa) for (const [a, b] of NACHBAR) {
          const r = ((i / w) | 0) + a, c = (i % w) + b, j = r * w + c;
          if (r >= 0 && c >= 0 && r < S.h && c < w && normalFrei(S, j) && !st.aus[j]) o.push([i, j]);
        }
        if (o.length) {
          const [i, j] = o[ri(S, o.length)], alt = S.z[j].it;
          S.z[j].it = { id: ++S.nid, k: 2, c: -1, sp: 0, t: 'wachs', hp: 1, x: 1, neu: 0 };
          for (const g of S.ziele) if (g.t === 'wachs') { g.r++; if (g.r > g.n) g.n = g.r; }
          ev(R, 0, 'wuchs', { i, j, id: S.z[j].it.id, alt: alt.id });
        }
      }
      // Honig tropft jede zweite Runde ein Feld tiefer
      if (S.zugNr % 2 === 0) for (let i = n - 1; i >= 0; i--) {
        const z = S.z[i], j = i + w;
        if (!z || !z.hon || j >= n || !S.z[j] || S.z[j].hon || st.band[j] >= 0) continue;
        const q = S.z[j];
        if (q.cov || (q.it && q.it.k === 2)) continue;
        z.hon = 0; q.hon = 1; ev(R, 0, 'tropf', { i, j });
      }
      // Spinnen weben
      if (S.zugNr % 2 === 0) for (const i of alle('spinne')) {
        const o = umkreis(i, 2).filter((j) => normalFrei(S, j));
        if (o.length) { const j = o[ri(S, o.length)]; S.z[j].cov = { t: 'netz', hp: 1 }; ev(R, 60, 'web', { i, j, t: 'netz' }); }
      }
      // Feuerlöscher sprühen
      if (S.zugNr % 3 === 0) for (const i of alle('loescher')) {
        const o = mische(S, umkreis(i, 3).filter((j) => normalFrei(S, j))).slice(0, 2);
        for (const j of o) { S.z[j].cov = { t: 'schaum', hp: 1 }; ev(R, 60, 'web', { i, j, t: 'schaum' }); }
        const aus = umkreis(i, 2).filter((j) => S.z[j] && S.z[j].gl > 0);
        for (const j of aus) { S.z[j].gl = 0; ev(R, 60, 'zisch', { i: j }); }
      }
      // Wasserspeier: Eis und nasse Glut
      if (S.zugNr % 4 === 0) for (const i of alle('speier')) {
        const o = [];
        for (let j = 0; j < n; j++) if (normalFrei(S, j)) o.push(j);
        for (const j of mische(S, o).slice(0, 2)) { S.z[j].cov = { t: 'eis', hp: 1 }; ev(R, 120, 'web', { i, j, t: 'eis' }); }
        for (let j = 0; j < n; j++) if (S.z[j] && S.z[j].gl > 0) { S.z[j].gl = 0; ev(R, 120, 'zisch', { i: j }); }
      }
      // Chamäleons wechseln die Farbe
      for (const i of alle('chamaeleon')) { const it = S.z[i].it; it.c = S.f[(S.f.indexOf(it.c) + 1) % S.f.length]; ev(R, 60, 'farbe', { i, id: it.id, c: it.c }); }
      // Wirbelwinde drehen ihre Nachbarn
      for (const i of alle('wirbel')) {
        const r = (i / w) | 0, c = i % w, ring = [];
        for (const [a, b] of RUND) { const rr = r + a, cc = c + b, j = rr * w + cc; if (rr >= 0 && cc >= 0 && rr < S.h && cc < w && S.z[j] && S.z[j].it && beweglich(S, j) && st.band[j] < 0) ring.push(j); }
        if (ring.length < 3) continue;
        const its = ring.map((j) => S.z[j].it);
        ring.forEach((j, k) => { S.z[j].it = its[(k + ring.length - 1) % ring.length]; });
        ev(R, 80, 'wirbel', { i, z: ring, ids: its.map((t) => t.id) });
        ev(R, 380, 'ende', {});
      }
      // Gespenster schweben weiter
      for (const i of alle('geist')) {
        const o = [];
        for (const [a, b] of NACHBAR) { const r = ((i / w) | 0) + a, c = (i % w) + b, j = r * w + c; if (r >= 0 && c >= 0 && r < S.h && c < w && S.z[j] && S.z[j].it && S.z[j].it.k === 0 && beweglich(S, j) && st.band[j] < 0 && !st.aus[j]) o.push(j); }
        if (!o.length) continue;
        const j = o[ri(S, o.length)], g = S.z[i].it, t = S.z[j].it;
        S.z[i].it = t; S.z[j].it = g;
        ev(R, 80, 'spuk', { i, j, id: g.id, id2: t.id });
        ev(R, 360, 'ende', {});
      }
      // Die Regenwolke zieht weiter
      if (S.regen) {
        const q = S.regen;
        if (q.c + q.d < 0 || q.c + q.d >= w) q.d = -q.d;
        q.c += q.d;
        ev(R, 60, 'regen', { c: q.c, d: q.d });
        for (let r = 0; r < S.h; r++) { const z = S.z[r * w + q.c]; if (z && z.gl > 0) { z.gl = 0; ev(R, 200, 'zisch', { i: r * w + q.c }); } }
      }
    }
    S.wachsNass = 0;
    // Glut kühlt ab (nicht in der Runde, in der sie entstanden ist)
    const kalt = [];
    for (let i = 0; i < n; i++) { const z = S.z[i]; if (z && z.gl > 0 && z.gb < S.zugNr) { z.gl--; kalt.push([i, z.gl]); } }
    if (kalt.length) ev(R, 0, 'kuehl', { z: kalt });
    phaseZu(R);
    fallen(R);
  }

  // Kein Zug mehr möglich: neu mischen
  function mischen(R, zwang) {
    const S = R.S, n = S.z.length;
    const pl = [];
    for (let i = 0; i < n; i++) { const z = S.z[i]; if (z && z.it && z.it.k === 0 && beweglich(S, i) && (zwang ? 1 : !z.it.sp)) pl.push(i); }
    const vor = pl.map((i) => S.z[i].it);
    for (let v = 0; v < 80; v++) {
      const its = mische(S, vor.slice());
      pl.forEach((i, k) => { S.z[i].it = its[k]; });
      if (!gruppen(S).length && zuege(S, 1).length) break;
      if (v === 79) {
        // Notausgang: ein Knallfrosch geht immer
        const j = pl.find((i) => !imRegen(S, i) && !S.z[i].it.t && !S.z[i].it.sp);
        if (j != null) { const alt = S.z[j].it; alt.sp = FROSCH; alt.c = -1; if (R.ph) R.notfrosch = { i: j, id: alt.id }; }
      }
    }
    if (R.ph) {
      phaseAuf(R, 'mischen');
      ev(R, 0, 'mischen', { z: pl.map((i) => [S.z[i].it.id, i]) });
      if (R.notfrosch) { ev(R, 500, 'wandel', { i: R.notfrosch.i, id: R.notfrosch.id, s: FROSCH }); R.notfrosch = null; }
      phaseZu(R);
    }
  }
  function spielbar(R) {
    for (let k = 0; k < 4; k++) {
      if (zuege(R.S, 1).length) return;
      mischen(R);
      aufloesen(R, null);
    }
  }

  function abschluss(R) {
    const S = R.S;
    if (gewonnen(S)) { S.status = 'sieg'; return; }
    if (S.mv <= 0) { S.status = 'aus'; return; }
    S.status = 'spiel';
    spielbar(R);
    if (gewonnen(S)) S.status = 'sieg';
  }

  // Zug ansetzen: tauschen oder antippen. Gibt die Felder zurück, die dabei bewegt wurden
  function ansetzen(R, m) {
    const S = R.S;
    S.zugNr++; S.mv--;
    if (m.b == null) {
      const it = S.z[m.a].it;
      if (R.ph) R.ph.push({ p: 'tipp', a: m.a, id: it.id });
      planFn(R, 0, (t) => zuenden(R, m.a, it, t, {}));
      return [m.a];
    }
    const a = m.a, b = m.b, A = S.z[a].it, B = S.z[b].it;
    S.z[a].it = B; S.z[b].it = A;
    if (R.ph) R.ph.push({ p: 'tausch', a, b, ia: A.id, ib: B.id });
    if (A.sp && B.sp) { planFn(R, 0, (t) => { S.z[a].it = null; S.z[b].it = null; kombo(R, b, A, B, t); }); }
    else if (A.sp && !imRegen(S, b)) planFn(R, 0, (t) => { if (S.z[b].it === A) zuenden(R, b, A, t, { f: B.k === 0 ? B.c : -1 }); });
    else if (B.sp && !imRegen(S, a)) planFn(R, 0, (t) => { if (S.z[a].it === B) zuenden(R, a, B, t, { f: A.k === 0 ? A.c : -1 }); });
    return [b, a];
  }
  // Halt ausserhalb der Kettenreaktion: Funkt der Spieler hier rein, brennt sein Zug gleich ab
  function* halt(R) { R.von = null; R.offen = true; yield; if (R.von) yield* schrittweise(R, R.von); }
  // Die Hindernisse sind dran. Wer währenddessen weiterspielt, löst danach die nächste Runde Hindernisse aus.
  function* hindernisse(R) {
    for (let n = -1; !gewonnen(R.S) && n !== (R.funken || 0);) { n = R.funken || 0; rundenende(R); yield* halt(R); yield* schrittweise(R, null); }
  }
  function* zugLauf(R, m) {
    const S = R.S;
    S.kasc = 0;
    yield* schrittweise(R, ansetzen(R, m));
    yield* hindernisse(R);
    abschluss(R);
  }

  /** Ein Zug. m = {a,b} Tausch oder {a} Feuerwerk antippen. Gibt die Phasen für die Anzeige zurück (nur mit rec). */
  function zug(S, m, rec) {
    const R = lauf(S, rec);
    for (const _ of zugLauf(R, m)) { /* ohne Halt durchspielen */ }
    return R.ph;
  }

  /* Derselbe Zug zum Mitspielen: weiter() liefert die Phasen bis zum nächsten Halt, am Ende null.
     Bei jedem Halt darf der Spieler mit funke(m) einen weiteren Zug einwerfen. Er kostet einen Zug, führt aber
     die Kettenreaktion samt Punktefaktor weiter. Ist das Level schon geschafft, zählt er zusätzlich als übriger Zug.
     Im Schlussfeuerwerk geht das auch ohne übrigen Zug weiter, höchstens zwölf Mal. */
  function ablauf(S, m) { const R = lauf(S, true); return mitspiel(R, m.wz ? werkzeugLauf(R, m.wz, m.o || {}) : zugLauf(R, m)); }
  function mitspiel(R, g) {
    const S = R.S; let aus = false; R.funken = 0;
    return {
      weiter() { if (aus) return null; aus = !!g.next().done; const ph = R.ph; R.ph = []; R.ev = null; return ph; },
      darf: (z) => !aus && !!R.offen && (S.mv > 0 || (S.fest != null && R.funken < 12)) && erlaubt(S, z),
      funke(z) {
        const n = ++R.funken, p = 100 * n + (gewonnen(S) && S.mv > 0 ? RESTPUNKTE : 0); if (S.mv <= 0) S.mv = 1; if (S.fest != null) S.punkte = S.fest += p; else S.punkte += p;
        R.ph.push({ p: 'funkt', n, i: z.b == null ? z.a : z.b, s: S.punkte, mv: S.mv - 1, plus: p });
        R.von = ansetzen(R, z);
      },
    };
  }

  // ---------- Werkzeuge (kosten keinen Zug) ----------
  // Reihenfolge, in der zwei kombinierte Werkzeuge wirken: erst Vorbereitendes, dann Feuer
  const FOLGE = ['zange', 'blasebalg', 'sanduhr', 'schirm', 'farbpulver', 'brennglas', 'spiegelkugel'];
  const rangWz = (id) => { const k = FOLGE.indexOf(id); return k < 0 ? 99 : k; };
  /* o: { i } Feld, { i, j } Tausch, { pfad } Zündschnur, { mit } zweites Werkzeug.
     Kombiniert wirken beide Werkzeuge am selben Ort. Mit der Zange liegt er dort, wo der gezogene Stein landet,
     mit der Zündschnur an ihrem Ende. Die Spiegelkugel lässt das andere Werkzeug zweimal wirken. */
  function werkzeug(S, id, o, rec) {
    const R = lauf(S, rec);
    for (const _ of werkzeugLauf(R, id, o || {})) { /* ohne Halt durchspielen */ }
    return R.ph;
  }
  function* werkzeugLauf(R, id, o) {
    const S = R.S, w = S.w;
    S.kasc = 0;
    const ids = (o.mit ? [id, o.mit] : [id]).sort((a, b) => rangWz(a) - rangWz(b)), kombi = ids.length > 1;
    let ziel = o.i, von = null;
    if (ids.includes('zange')) {
      const A = S.z[o.i].it, B = S.z[o.j].it;
      S.z[o.i].it = B; S.z[o.j].it = A;
      if (R.ph) R.ph.push({ p: 'tausch', a: o.i, b: o.j, ia: A.id, ib: B.id });
      ziel = o.j; von = [o.j, o.i];
    }
    if (ids.includes('blasebalg')) mischen(R);
    if (o.pfad) ziel = o.pfad[o.pfad.length - 1];
    const rest = ids.filter((q) => q !== 'zange' && q !== 'blasebalg');
    if (rest.length) {
      phaseAuf(R, 'hit');
      let t = 0;
      for (const q of rest) {
        ev(R, t, 'werkzeug', { w: q, i: ziel == null ? -1 : ziel, pfad: o.pfad });
        wirke(R, q, ziel, t, o.pfad, kombi);
        if (kombi && ids.includes('spiegelkugel') && q !== 'spiegelkugel') {
          const sp = (k) => { if (k == null) return null; const m = ((k / w) | 0) * w + w - 1 - k % w; return S.z[m] ? m : k; };
          ev(R, t + 260, 'werkzeug', { w: q, i: ziel == null ? -1 : sp(ziel), pfad: o.pfad && o.pfad.map(sp) });
          wirke(R, q, sp(ziel), t + 260, o.pfad && o.pfad.map(sp), kombi);
        }
        t += q === 'farbpulver' ? 420 : q === 'spiegelkugel' ? 500 : o.pfad && q === 'zuendschnur' ? 100 + o.pfad.length * 90 : 280;
      }
      abarbeiten(R);
      ev(R, Math.max(R.ende, 160), 'ende', {});
      phaseZu(R);
      fallen(R);
      if (!von) { R.von = null; R.offen = true; yield; von = R.von; }
    }
    yield* schrittweise(R, von);
    // Hat der Spieler reingefunkt, war das ein echter Zug: Dann sind auch die Hindernisse dran
    if (R.funken) { yield* hindernisse(R); abschluss(R); return; }
    if (gewonnen(S)) S.status = 'sieg'; else { S.status = 'spiel'; spielbar(R); if (gewonnen(S)) S.status = 'sieg'; }
  }
  // Wirkung eines Werkzeugs ab Zeit t0 innerhalb der offenen Phase
  function wirke(R, id, i, t0, pfad, kombi) {
    const S = R.S, w = S.w, h = S.h, n = S.z.length, r = i == null ? 0 : (i / w) | 0, c = i == null ? 0 : i % w, wl = ++S.wid;
    const x = (rr, cc, t) => { if (rr >= 0 && cc >= 0 && rr < h && cc < w && S.z[rr * w + cc]) plan(R, t0 + t, rr * w + cc, 'x', wl, -1); };
    const quadrat = (fn) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const rr = r + a, cc = c + b, q = rr * w + cc; if (rr >= 0 && cc >= 0 && rr < h && cc < w && S.z[q]) fn(q, Math.abs(a) + Math.abs(b)); } };
    const farbeHier = () => { const f = i == null ? -1 : farbe(S, i); if (f >= 0) return f; for (const q of pfad || []) if (farbe(S, q) >= 0) return farbe(S, q); return haeufigste(S); };
    switch (id) {
      case 'zuendholz': x(r, c, 260); break;
      case 'zuendschnur': pfad.forEach((q, k) => plan(R, t0 + 120 + k * 90, q, 'x', wl, -1)); break;
      case 'wunderkerze': quadrat((q, d) => plan(R, t0 + 200 + 60 * d, q, 'x', wl, -1)); break;
      case 'farbpulver': {
        const f = farbeHier();
        quadrat((q, d) => { const t = S.z[q].it; if (t && t.k === 0 && !t.sp && farbe(S, q) >= 0 && t.c !== f) { t.c = f; ev(R, t0 + 120 + 50 * d, 'farbe', { i: q, id: t.id, c: f }); } });
        ev(R, t0 + 420, 'ende', {}); break;
      }
      case 'brennglas': {
        // allein glüht es für die nächsten Züge, mit einem zweiten Werkzeug zündet die Glut sofort
        const li = [];
        quadrat((q) => { if (imRegen(S, q)) return; S.z[q].gl = Math.max(S.glut, 5); S.z[q].gb = kombi ? S.zugNr - 1 : S.zugNr; li.push(q); });
        ev(R, t0 + 200, 'glut', { z: li, n: 5 }); ev(R, t0 + 420, 'ende', {}); break;
      }
      case 'kreuzfeuer': for (let k = -9; k <= 9; k++) { x(r + k, c + k, 100 + Math.abs(k) * 45); x(r + k, c - k, 100 + Math.abs(k) * 45); } break;
      case 'bengal': { const f = farbeHier(); let k = 0; for (let q = 0; q < n; q++) if (farbe(S, q) === f) plan(R, t0 + 160 + 26 * k++, q, 'x', wl, -1); break; }
      case 'fontaene': for (let k = h - 1; k >= 0; k--) for (let b = -1; b <= 1; b++) if (b === 0 || k > h - 4) x(k, c + b, 80 + (h - 1 - k) * 50); break;
      case 'lava': for (let k = 0; k < w; k++) { let m = 0; for (let q = h - 1; q >= 0 && m < 2; q--) if (S.z[q * w + k]) { x(q, k, 100 + k * 50 + m * 60); m++; } } break;
      case 'sanduhr': S.mv += 5; ev(R, t0, 'zuege', { mv: S.mv }); ev(R, t0 + 300, 'ende', {}); break;
      case 'funkenregen': for (let k = 0; k < 6; k++) planFn(R, t0 + 80 + k * 130, (t) => {
        const q = zielfeld(S, R.ziel, -1); if (q < 0) return; R.ziel.add(q);
        ev(R, t, 'funke', { j: q }); plan(R, t + 260, q, 'x', ++S.wid, -1);
      }); break;
      case 'spiegelkugel': {
        const fw = []; for (let q = 0; q < n; q++) if (S.z[q] && S.z[q].it && S.z[q].it.sp) fw.push([q, S.z[q].it.sp, S.z[q].it.fm]);
        if (!fw.length) fw.push([-1, RH], [-1, BOELLER]);
        fw.slice(0, 8).forEach(([q, sp, fm], k) => zaubere(R, sp, t0 + 150 + k * 90, q, fm));
        ev(R, t0 + 700, 'ende', {}); break;
      }
      case 'tauwetter': for (let q = 0; q < n; q++) if (S.z[q] && S.z[q].cov) plan(R, t0 + 120 + ((q / w) | 0) * 60, q, 'x', wl, -1); break;
      case 'presslufthammer': for (let q = 0; q < n; q++) { const t = S.z[q] && S.z[q].it; if (t && (t.k === 2 || t.t === 'kohle' || t.t === 'kugel') && t.t !== 'maulwurf') plan(R, t0 + 120 + (q % w) * 55, q, 'x', wl, -1); } break;
      case 'schirm': S.schirm += 4; ev(R, t0, 'schirm', { n: S.schirm }); ev(R, t0 + 300, 'ende', {}); break;
      // Im Endlos-Level gekauft: Das Feuerwerk liegt danach auf dem angetippten Stein
      case 'rakete': case 'frosch': case 'boeller': case 'rad': case 'komet': case 'nova': {
        const it = S.z[i].it; it.sp = { rakete: ri(S, 2) ? RH : RV, frosch: FROSCH, boeller: BOELLER, rad: RAD, komet: KOMET, nova: NOVA }[id]; it.c = -1; it.neu = S.phase;
        ev(R, t0 + 60, 'wandel', { i, id: it.id, s: it.sp, von: -2 }); ev(R, t0 + 620, 'ende', {}); break;
      }
      // Starthilfen
      case 'raketenstart': [RH, RV, RH].forEach((s, k) => zaubere(R, s, t0 + 100 + k * 160, -1)); ev(R, t0 + 600, 'ende', {}); break;
      case 'boellerstart': [BOELLER, BOELLER].forEach((s, k) => zaubere(R, s, t0 + 100 + k * 160, -1)); ev(R, t0 + 500, 'ende', {}); break;
      case 'radstart': zaubere(R, RAD, t0 + 100, -1); ev(R, t0 + 400, 'ende', {}); break;
      case 'extraholz': S.mv += 3; ev(R, t0, 'zuege', { mv: S.mv }); break;
      case 'dauerglut': S.glut = 6; break;
      case 'farbfilter': {
        const zf = S.ziele.filter((g) => g.t === 'farbe').map((g) => g.c), sf = [];
        for (const z of S.z) if (z && z.it && z.it.t === 'siegel') sf.push(z.it.c);
        const k = S.f.filter((f) => !zf.includes(f) && !sf.includes(f));
        S.filter = { c: (k.length ? k : S.f)[ri(S, (k.length ? k : S.f).length)], bis: S.zugNr + 12 };
        ev(R, t0, 'filter', { c: S.filter.c }); break;
      }
    }
  }
  // verwandelt einen gewöhnlichen Stein in Feuerwerk
  function zaubere(R, sp, at, von, fm) {
    const S = R.S, o = [];
    for (let q = 0; q < S.z.length; q++) if (normalFrei(S, q) && !imRegen(S, q)) o.push(q);
    if (!o.length) return;
    const q = o[ri(S, o.length)], it = S.z[q].it;
    it.sp = sp; it.c = -1; it.neu = S.phase; it.fm = fm;
    ev(R, at, 'wandel', { i: q, id: it.id, s: sp, von, fm });
  }

  // Abschlussfeuerwerk: Jeder übrige Zug wird zu einem Feuerwerk und bringt starke Punkte.
  // Punkte gibt es fest: je übrigen Zug und je Feuerwerk, das beim Sieg noch auf dem Brett liegt. Der Zufall zählt nicht mit.
  const SCHAU = [RH, RV, BOELLER, WINKEL, DREIZACK, ZWILLING, KREUZ, RING, SCHERE, KONFETTI, MUEHLE, ACHTSTERN];
  function finale(S, rec) { const R = lauf(S, rec); for (const _ of finaleLauf(R)) { /* ohne Halt durchspielen */ } return R.ph; }
  // dasselbe zum Mitspielen: Wer reinfunkt, zündet einen der übrigen Züge selber und bekommt die Funkpunkte dazu
  function schluss(S) { const R = lauf(S, true); return mitspiel(R, finaleLauf(R)); }
  function* finaleLauf(R) {
    const S = R.S;
    const alle = S.mv; S.ziele = []; S.fest = S.punkte + FWPUNKTE * S.z.filter((z) => z && z.it && z.it.sp && !z.cov).length; let nachher = 0;
    if (alle) yield* halt(R);
    for (let k = 0; k < 6; k++) {
      const m = Math.min(S.mv, Math.max(4, Math.ceil(alle / 4)));
      const da = []; for (let q = 0; q < S.z.length; q++) if (S.z[q] && S.z[q].it && S.z[q].it.sp && !S.z[q].cov) da.push(q);
      if (!m && (!da.length || nachher++)) break; // nach dem letzten Zug nur noch eine Runde, sie bringt keine Punkte mehr
      phaseAuf(R, 'hit');
      for (let j = 0; j < m; j++) { zaubere(R, SCHAU[ri(S, SCHAU.length)], j * 90, -2); S.mv--; S.fest += RESTPUNKTE; ev(R, j * 90, 'restzug', { mv: S.mv, s: S.fest, p: (alle - S.mv) * RESTPUNKTE }); }
      ev(R, m * 90 + 260, 'ende', {}); phaseZu(R); yield* halt(R);
      phaseAuf(R, 'hit');
      let q2 = 0;
      for (let q = 0; q < S.z.length; q++) { const it = S.z[q] && S.z[q].it; if (it && it.sp && !S.z[q].cov) { const qq = q; planFn(R, 70 * q2++, (t) => { if (S.z[qq].it === it) zuenden(R, qq, it, t, {}); }); } }
      abarbeiten(R); ev(R, R.ende + 60, 'ende', {}); phaseZu(R);
      fallen(R);
      yield* halt(R); yield* schrittweise(R, null);
    }
    S.punkte = S.fest;
  }

  // Lösungen kompakt: zwei Zeichen je Zug (Feld, Richtung 0 Tipp / 1 rechts / 2 unten)
  const ZEI = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}~';
  const packe = (S, ms) => ms.map((m) => {
    const d = m.b == null ? 0 : Math.abs(m.b - m.a) === 1 ? 1 : 2;
    const a = m.b == null ? m.a : Math.min(m.a, m.b), um = m.b != null && m.a > m.b;
    return ZEI[a] + (um ? d + 2 : d);
  }).join('');
  const entpacke = (w, s) => {
    const o = [];
    for (let k = 0; k < s.length; k += 2) {
      const a = ZEI.indexOf(s[k]), d = +s[k + 1];
      if (!d) o.push({ a }); else { const b = a + ((d & 1) ? 1 : w); o.push(d > 2 ? { a: b, b: a } : { a, b }); }
    }
    return o;
  };

  M.Kern = { SP, FORMEN, formSchluessel, formVon, muster, RESTPUNKTE, FWPUNKTE, STEINPUNKTE, kette, DECKEL, GLUT, ZEI, neu, klon, zug, ablauf, werkzeug, finale, schluss, zuege, erlaubt, greifbar, beweglich, farbe, gruppen, lohn, gewonnen, statik, packe, entpacke, imRegen, nachbarn, wandZwischen, zielfeld, rnd, ri };
})(typeof self !== 'undefined' ? self : this);
