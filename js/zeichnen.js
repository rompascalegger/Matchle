/* Matchle – Zeichnungen.
   Alles ist Vektorkunst im Stil alter Zündholzetiketten: dunkle Tuschelinie,
   flache Druckfarben, versetzter Schatten und Rasterpunkte.
   Koordinaten: Mitte = 0/0, ein Feld ist 100 Einheiten breit. */
(function (G) {
  'use strict';
  const M = G.Matchle;
  const TUSCHE = '#1f1235', PAPIER = '#fbeed3';
  const TAU = Math.PI * 2;

  // ---------- Werkzeugkasten ----------
  const P = (d) => new Path2D(d);
  function kreis(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }
  function eck(x, y, w, h, r) { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; }
  function sternPfad(R, r, n, dreh, rund) {
    const pt = [], p = new Path2D();
    for (let i = 0; i < n * 2; i++) { const a = dreh + i * Math.PI / n, q = i % 2 ? r : R; pt.push([Math.cos(a) * q, Math.sin(a) * q]); }
    const k = rund || 0.25;
    pt.forEach(([x, y], i) => {
      const [a, b] = pt[(i + pt.length - 1) % pt.length], [e, f] = pt[(i + 1) % pt.length];
      const x1 = x + (a - x) * k, y1 = y + (b - y) * k, x2 = x + (e - x) * k, y2 = y + (f - y) * k;
      if (i) p.lineTo(x1, y1); else p.moveTo(x1, y1);
      p.quadraticCurveTo(x, y, x2, y2);
    });
    p.closePath(); return p;
  }
  function raster(c, farbe, x0, y0, x1, y1, schritt, max) {
    c.fillStyle = farbe; c.beginPath();
    let z = 0;
    for (let y = -56; y <= 56; y += schritt, z++) for (let x = -56 + (z % 2) * schritt * 0.5; x <= 56; x += schritt) {
      const t = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2);
      const r = Math.min(1, Math.max(0, t)) * max;
      if (r > 0.35) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
    }
    c.fill();
  }
  // Grundform: Tuschekontur, Farbe, versetzter Schatten, Raster, Licht
  function form(c, p, g, d, h, o) {
    o = o || {};
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = o.tusche || TUSCHE; c.lineWidth = o.rand == null ? 9 : o.rand; if (c.lineWidth) c.stroke(p);
    c.fillStyle = g; c.fill(p);
    c.clip(p);
    if (d) {
      const v = o.v == null ? 6 : o.v;
      c.fillStyle = d; c.fill(p);
      c.save(); c.translate(-v * 0.75, -v); c.fillStyle = g; c.fill(p); c.restore();
      if (o.raster !== 0) { c.globalAlpha = 0.5; raster(c, d, -14, -18, 34, 42, 8.2, 3.4); c.globalAlpha = 1; }
    }
    if (h) { c.save(); c.lineWidth = 5; c.strokeStyle = h; c.globalAlpha = 0.85; c.translate(2.6, 3.4); c.stroke(p); c.restore(); }
    c.restore();
  }
  function strich(c, d, farbe, w) { c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = farbe; c.lineWidth = w; c.stroke(typeof d === 'string' ? P(d) : d); c.restore(); }
  function fuell(c, d, farbe) { c.fillStyle = farbe; c.fill(typeof d === 'string' ? P(d) : d); }
  function glanz(c, x, y, rx, ry, dreh, a) { c.save(); c.globalAlpha = a || 0.9; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, rx, ry, dreh || 0, 0, TAU); c.fill(); c.restore(); }
  function flamme(c, x, y, s, aussen, innen) {
    c.save(); c.translate(x, y); c.scale(s, s);
    form(c, P('M0 -30 C6 -16 18 -10 16 6 C15 17 8 22 0 22 C-9 22 -16 16 -16 6 C-16 -2 -10 -6 -9 -14 C-4 -12 -3 -20 0 -30Z'), aussen || '#ff7a1f', null, null, { rand: 8 });
    fuell(c, 'M1 -10 C4 -2 9 0 8 8 C7 14 4 17 0 17 C-5 17 -8 13 -8 8 C-8 3 -2 0 1 -10Z', innen || '#ffe27a'); c.restore();
  }
  function schrift(c, t, x, y, g, farbe, rand) {
    c.save(); c.font = `400 ${g}px "Bowlby One", "Arial Black", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (rand) { c.strokeStyle = TUSCHE; c.lineWidth = rand; c.strokeText(t, x, y); }
    c.fillStyle = farbe; c.fillText(t, x, y); c.restore();
  }

  // ---------- Glücksbringer ----------
  const HERZ = P('M0 41 C-20 26 -45 8 -43 -14 C-41 -34 -16 -42 0 -21 C16 -42 41 -34 43 -14 C45 8 20 26 0 41Z');
  const STERN = sternPfad(46, 25, 5, -Math.PI / 2, 0.3);
  const KLEE = (() => { const p = new Path2D(); for (const [x, y] of [[-17, -19], [17, -19], [-17, 13], [17, 13]]) { p.moveTo(x + 20, y); p.arc(x, y, 20, 0, TAU); } p.addPath(P('M-5 12 C0 28 4 34 12 42 L20 37 C10 30 7 22 7 10Z')); return p; })();
  const MOND = P('M10 -41 A42 42 0 1 0 41 14 A33 33 0 0 1 10 -41Z');
  const BLUME = (() => { const p = new Path2D(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - Math.PI / 2, x = Math.cos(a) * 25, y = Math.sin(a) * 25; p.moveTo(x + 17, y); p.arc(x, y, 17, 0, TAU); } p.moveTo(20, 0); p.arc(0, 0, 20, 0, TAU); return p; })();
  const HUF = P('M-41 -36 C-50 12 -32 42 0 42 C32 42 50 12 41 -36 L18 -36 C26 2 18 17 0 17 C-18 17 -26 2 -18 -36Z');
  const UMRISS = [HERZ, STERN, KLEE, MOND, BLUME, HUF];

  const Z = {};
  function stein(c, i) {
    const f = M.FARBEN[i];
    form(c, UMRISS[i], f.g, f.d, f.h);
    if (i === 0) { glanz(c, -21, -17, 9, 6, -0.7); strich(c, 'M-33 2 Q-28 12 -18 20', f.h, 4); }
    if (i === 1) { fuell(c, sternPfad(20, 10, 5, -Math.PI / 2, 0.3), f.h); glanz(c, -9, -21, 4, 7, 0.4, 0.95); }
    if (i === 2) { strich(c, 'M-17 -19 L0 -3 L17 -19 M-17 13 L0 -3 L17 13', f.d, 4); glanz(c, -22, -26, 6, 4, -0.7); glanz(c, 13, -27, 5, 3.4, -0.7, 0.75); }
    if (i === 3) {
      strich(c, 'M-20 2 q4 4 8 1', TUSCHE, 3.6); strich(c, 'M-15 17 Q-6 24 3 18', TUSCHE, 3.6);
      glanz(c, -27, -13, 5, 9, 0.45); fuell(c, kreis(-24, 13, 5), 'rgba(255,150,170,.55)');
      c.save(); c.translate(24, -20); form(c, sternPfad(13, 6, 5, -Math.PI / 2, 0.3), '#ffd95e', null, null, { rand: 6 }); c.restore();
    }
    if (i === 4) { for (let q = 0; q < 6; q++) { const a = q * TAU / 6 - Math.PI / 2; strich(c, `M${Math.cos(a) * 17} ${Math.sin(a) * 17} L${Math.cos(a) * 30} ${Math.sin(a) * 30}`, f.d, 3.4); } form(c, kreis(0, 0, 12), '#ffd24a', '#d18a12', null, { rand: 6, v: 4, raster: 0 }); glanz(c, -4, -31, 6, 4, -0.2); glanz(c, -3, -4, 3.4, 2.6, -0.5); }
    if (i === 5) { strich(c, 'M-31 -26 C-36 8 -24 30 0 30 C24 30 36 8 31 -26', '#d9482b', 5); for (const [x, y] of [[-32, -14], [-29, 8], [-15, 26], [15, 26], [29, 8], [32, -14]]) fuell(c, kreis(x, y, 3.8), TUSCHE); glanz(c, -35, -29, 3, 5, 0, 1); }
  }
  for (let i = 0; i < 6; i++) Z['stein' + i] = (c) => stein(c, i);

  // ---------- Feuerwerk ----------
  Z.fw1 = (c) => { c.rotate(Math.PI / 2); Z.fw2(c); };
  Z.fw2 = (c) => {          // Rakete, Spitze oben
    strich(c, 'M14 0 L14 46', TUSCHE, 9); strich(c, 'M14 0 L14 46', '#e8c48a', 4);
    form(c, P('M-17 18 L-31 36 L-15 32Z M17 18 L31 36 L15 32Z'), '#2c5fb8', '#1a3d85', null, { raster: 0 });
    form(c, P('M-17 -20 L17 -20 L17 30 L-17 30Z'), PAPIER, '#d9bd8b', null, {});
    c.save(); c.clip(P('M-17 -20 L17 -20 L17 30 L-17 30Z')); for (let y = -30; y < 40; y += 17) fuell(c, P(`M-20 ${y + 10} L20 ${y - 6} L20 ${y + 3} L-20 ${y + 19}Z`), '#e23b3f'); c.restore();
    form(c, P('M-22 -20 Q-6 -34 0 -48 Q6 -34 22 -20Z'), '#f7b51c', '#c47a08', '#ffe9a0', {});
    glanz(c, -10, -4, 2.6, 13, 0, 0.8);
  };
  Z.fw3 = (c) => {          // Knallfrosch
    strich(c, 'M10 -30 Q22 -46 34 -38', TUSCHE, 8); strich(c, 'M10 -30 Q22 -46 34 -38', '#f3e3bd', 3.6); flamme(c, 36, -38, 0.42);
    form(c, P('M-34 28 C-50 24 -46 2 -30 4 L30 4 C46 2 50 24 34 28Z'), '#2f9e5a', '#14683a', null, {});
    form(c, P('M-36 14 C-40 -14 -22 -26 0 -26 C22 -26 40 -14 36 14 C34 34 14 38 0 38 C-14 38 -34 34 -36 14Z'), '#55c46b', '#208a4b', '#b6f2a6');
    for (const s of [-1, 1]) { form(c, kreis(s * 19, -26, 12.5), '#fff', null, null, { rand: 8 }); fuell(c, kreis(s * 19 + 2, -25, 6.2), TUSCHE); glanz(c, s * 19, -28, 2.4, 2.4); }
    strich(c, 'M-20 10 Q0 26 20 10', TUSCHE, 4.5); fuell(c, kreis(-25, 9, 4.5), 'rgba(255,120,120,.65)'); fuell(c, kreis(25, 9, 4.5), 'rgba(255,120,120,.65)');
  };
  Z.fw4 = (c) => {          // Böller
    strich(c, 'M10 -28 Q14 -46 30 -40', TUSCHE, 9); strich(c, 'M10 -28 Q14 -46 30 -40', '#f3e3bd', 4); flamme(c, 34, -38, 0.5);
    form(c, kreis(-2, 7, 35), '#3a2a5e', '#1b1036', '#8a78c4');
    form(c, eck(-3, -36, 20, 12, 3), '#e23b3f', '#a3182c', null, { rand: 7, raster: 0, v: 3 });
    c.save(); c.clip(kreis(-2, 7, 35)); fuell(c, P('M-50 0 Q-2 16 50 0 L50 18 Q-2 34 -50 18Z'), '#f7b51c'); strich(c, 'M-50 0 Q-2 16 50 0 M50 18 Q-2 34 -50 18', TUSCHE, 3); c.restore();
    schrift(c, 'BUMM', -2, 17.5, 12, TUSCHE); glanz(c, -18, -12, 9, 6, -0.7);
  };
  Z.fw5 = (c) => {          // Feuerrad
    const fs = ['#e23b3f', '#f7b51c', '#2fa866', '#3b7fe0', '#a350c9', '#ff8a3c'];
    fuell(c, kreis(0, 0, 47), TUSCHE);
    for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); fuell(c, 'M0 0 L0 -43 Q24 -42 37 -21.5Z', fs[i]); fuell(c, 'M0 0 L0 -43 Q8 -43 14 -40Z', 'rgba(255,255,255,.45)'); strich(c, 'M0 0 L0 -43', TUSCHE, 3.4); c.restore(); }
    form(c, kreis(0, 0, 13), PAPIER, '#d9bd8b', null, { rand: 7, v: 3, raster: 0 }); fuell(c, sternPfad(9, 4.4, 5, -Math.PI / 2, 0.2), '#e23b3f');
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; fuell(c, kreis(Math.cos(a) * 43, Math.sin(a) * 43, 5), '#fff2c0'); }
  };
  Z.fw6 = (c) => {          // Komet
    form(c, P('M46 -46 C28 -40 -4 -34 -22 -12 C-40 10 -36 34 -14 38 C10 42 30 24 34 0 C36 -14 40 -30 46 -46Z'), '#ff7a1f', '#d23a12', '#ffd07a');
    fuell(c, 'M36 -36 C16 -28 0 -22 -14 -4 C-26 14 -20 28 -8 28 C10 28 22 12 26 -6 C28 -16 32 -26 36 -36Z', '#ffd23f');
    form(c, kreis(-10, 14, 19), '#fff3c9', '#f3b63c', null, { rand: 6 }); fuell(c, kreis(-16, 10, 4), '#f3b63c'); fuell(c, kreis(-4, 20, 5), '#f3b63c'); fuell(c, kreis(-5, 6, 2.6), '#f3b63c');
  };
  Z.fw7 = (c) => {          // Supernova
    form(c, sternPfad(49, 32, 12, 0, 0.1), '#ff5a2a', '#c41f1f', null); fuell(c, sternPfad(41, 28, 12, TAU / 24, 0.1), '#ffc12e');
    form(c, kreis(0, 0, 25), '#fff6d6', '#ffd257', null, { rand: 6 });
    strich(c, 'M-10 -4 q4 -5 8 0 M4 -4 q4 -5 8 0', TUSCHE, 3.6); strich(c, 'M-9 6 Q1 16 11 6', TUSCHE, 3.8); fuell(c, kreis(-14, 5, 3.6), '#ff9d86'); fuell(c, kreis(16, 5, 3.6), '#ff9d86');
  };

  // Pfeil vom Mittelpunkt nach oben, für alles, was Strahlen schiesst
  const pfeil = (c, w, l, b, g, d) => { c.save(); c.rotate(w); form(c, P(`M${-b} -8 V${-l + 17} H${-b - 9} L0 ${-l} L${b + 9} ${-l + 17} H${b} V-8Z`), g, d, null, { rand: 8, raster: 0, v: 4 }); c.restore(); };
  const gesicht = (c, x, y) => { strich(c, `M${x - 9} ${y - 3} q3.5 -5 7 0 M${x + 2} ${y - 3} q3.5 -5 7 0`, TUSCHE, 3.2); strich(c, `M${x - 6} ${y + 5} Q${x} ${y + 11} ${x + 6} ${y + 5}`, TUSCHE, 3.2); };
  Z.fw8 = (c) => {          // Winkelblitz: zwei Pfeile im rechten Winkel
    c.translate(-17, 17); for (const w of [0, Math.PI / 2]) pfeil(c, w, 62, 10, '#ff7a1f', '#c93a12'); form(c, kreis(0, 0, 19), '#ffd23f', '#e08a10', '#fff3b8', { rand: 8 }); gesicht(c, 0, 0);
  };
  Z.fw9 = (c) => {          // Dreizack
    c.translate(0, 12); for (const w of [-Math.PI / 2, 0, Math.PI / 2]) pfeil(c, w, w ? 47 : 60, 9, '#23a7a0', '#0f6a6c'); form(c, kreis(0, 0, 19), '#c9f6e6', '#6cc9b4', null, { rand: 8 }); gesicht(c, 0, 0);
  };
  Z.fw10 = (c) => {         // Schwärmer: Zickzackrohr mit brennendem Ende
    const d = 'M-36 24 L-16 -12 L4 24 L26 -14'; strich(c, d, TUSCHE, 31); strich(c, d, '#a350c9', 21); strich(c, 'M-37 19 L-17 -17 M3 19 L24 -18', '#dc9cf0', 5); for (const [x, y, w] of [[-26, 6, 0.55], [-6, 6, -0.55], [15, 5, 0.55]]) { c.save(); c.translate(x, y); c.rotate(w); fuell(c, eck(-11, -4, 22, 8, 2), '#ffd23f'); c.restore(); } flamme(c, 34, -28, 0.8);
  };
  Z.fw11 = (c) => { for (const s of [-1, 1]) { c.save(); c.translate(s * 21, s * 5); c.scale(0.7, 0.86); Z.fw2(c); c.restore(); } };          // Zwillingsrakete
  Z.fw12 = (c) => {         // Feuerschlange
    const d = 'M-36 30 C-8 48 -4 24 -14 10 C-26 -8 -4 -20 8 -8 C20 4 32 -4 24 -24'; strich(c, d, TUSCHE, 27); strich(c, d, '#2f9e5a', 17); c.save(); c.setLineDash([7, 12]); strich(c, d, '#ffd23f', 9); c.restore();
    form(c, P('M6 -28 C6 -46 40 -48 42 -30 C43 -16 30 -10 22 -10 C12 -10 6 -18 6 -28Z'), '#55c46b', '#208a4b', '#b6f2a6', { rand: 8 }); for (const x of [17, 32]) { fuell(c, kreis(x, -31, 5.4), '#fff'); fuell(c, kreis(x + 1, -30, 3), TUSCHE); } strich(c, 'M25 -12 V-3 M25 -3 l-4 6 M25 -3 l4 6', '#e23b3f', 3.4);
  };
  Z.fw13 = (c) => { for (let k = 0; k < 4; k++) pfeil(c, k * Math.PI / 2, 49, 10, k % 2 ? PAPIER : '#e23b3f', k % 2 ? '#d9bd8b' : '#a3182c'); form(c, kreis(0, 0, 17), '#ffd23f', '#e08a10', null, { rand: 8 }); gesicht(c, 0, 0); };          // Kreuzrakete
  Z.fw14 = (c) => {         // Feuerring
    c.lineWidth = 1; for (const [b, f] of [[27, TUSCHE], [17, '#ff7a1f'], [7, '#ffd23f']]) { c.strokeStyle = f; c.lineWidth = b; c.stroke(kreis(0, 2, 30)); }
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 - Math.PI / 2; c.save(); c.translate(Math.cos(a) * 34, 2 + Math.sin(a) * 34); c.rotate(a + Math.PI / 2); flamme(c, 0, -5, 0.56); c.restore(); }
  };
  Z.fw15 = (c) => {         // Eckenzünder: Kiste, an jeder Ecke ein Stern
    form(c, eck(-28, -28, 56, 56, 9), '#3a2a5e', '#1b1036', '#8a78c4', {}); strich(c, 'M-17 -17 L17 17 M17 -17 L-17 17', '#f3e3bd', 5); for (const [x, y] of [[-29, -29], [29, -29], [-29, 29], [29, 29]]) { c.save(); c.translate(x, y); form(c, sternPfad(19, 9, 5, -Math.PI / 2, 0.2), '#ffd23f', '#f28a1c', null, { rand: 7, raster: 0, v: 3 }); c.restore(); } form(c, kreis(0, 0, 10), '#e23b3f', '#a3182c', null, { rand: 6, raster: 0, v: 3 });
  };
  Z.fw16 = (c) => { for (let k = 0; k < 4; k++) pfeil(c, Math.PI / 4 + k * Math.PI / 2, 57, 8, k % 2 ? '#3b7fe0' : '#7fc4ff', k % 2 ? '#1c4aa3' : '#3b7fe0'); form(c, kreis(0, 0, 14), '#fff6d6', '#e9c46a', null, { rand: 8, raster: 0 }); fuell(c, kreis(0, 0, 5), '#e23b3f'); };          // Scherenfeuer
  Z.fw17 = (c) => { form(c, sternPfad(50, 24, 8, -Math.PI / 2, 0.06), '#a350c9', '#6a2590', '#e5a8f2'); fuell(c, sternPfad(35, 18, 8, -Math.PI / 2, 0.06), '#ffd23f'); form(c, kreis(0, 0, 18), '#fff6d6', '#ffd257', null, { rand: 6 }); gesicht(c, 0, 0); };          // Achtstern
  Z.fw18 = (c) => {         // Konfettibombe
    strich(c, 'M8 -28 Q12 -44 26 -42', TUSCHE, 9); strich(c, 'M8 -28 Q12 -44 26 -42', '#f3e3bd', 4); flamme(c, 32, -40, 0.46); const p = kreis(-2, 7, 35); form(c, p, '#fff4dc', '#dcb98a', null); c.save(); c.clip(p); const f = ['#e23b3f', '#3b7fe0', '#2fa866', '#f7b51c', '#a350c9']; let k = 0; for (let y = -22; y < 44; y += 15) for (let x = -34 + (k % 2) * 8; x < 36; x += 17) { c.save(); c.translate(x, y); c.rotate(k * 1.3); fuell(c, eck(-4.5, -3, 9, 6, 1.5), f[k++ % 5]); c.restore(); } c.restore(); glanz(c, -18, -12, 8, 5, -0.7);
  };
  Z.fw19 = (c) => { form(c, kreis(0, 0, 41), '#2c4f9e', '#16295e', '#7fb0ff'); form(c, P('M10 -47 L-27 7 L-5 7 L-15 47 L29 -11 L6 -11Z'), '#ffd23f', '#f28a1c', '#fff6c8', { rand: 8, raster: 0 }); };          // Kettenblitz
  Z.fw20 = (c) => { for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * Math.PI / 2); form(c, P('M0 2 L-4 -46 Q22 -46 34 -22 Q18 -22 6 0Z'), k % 2 ? '#ffd23f' : '#e23b3f', k % 2 ? '#e08a10' : '#a3182c', null, { rand: 8, raster: 0, v: 4 }); c.restore(); } form(c, kreis(0, 0, 11), PAPIER, '#d9bd8b', null, { rand: 7, raster: 0, v: 3 }); };          // Feuermühle
  Z.fw21 = (c) => {         // Meteor: Felsbrocken mit blauem Schweif
    form(c, P('M46 -46 C30 -42 -2 -36 -20 -14 C-40 10 -36 34 -14 38 C10 42 32 24 36 0 C38 -14 40 -30 46 -46Z'), '#3b7fe0', '#1c4aa3', '#a5d2ff'); fuell(c, 'M36 -36 C16 -30 0 -22 -12 -4 L22 4 C28 -12 32 -26 36 -36Z', '#b9ecff');
    form(c, P('M-34 6 L-22 -8 L-2 -8 L12 4 L12 22 L-2 36 L-22 35 L-35 22Z'), '#8a6f8f', '#4f3a5e', '#c9aecb', { rand: 8 }); for (const [x, y, r] of [[-20, 12, 5], [-3, 22, 6.5], [-2, 5, 3.4]]) fuell(c, kreis(x, y, r), '#4f3a5e');
  };
  // Eine Steinform als Kästchen. m: Zeilen mit X oder Felder [Reihe, Spalte]
  function formBild(c, m, farbe) {
    const q = typeof m[0] === 'string' ? m.flatMap((t, r) => [...t].map((x, s) => (x === 'X' ? [r, s] : null)).filter(Boolean)) : m, a = Math.min(...q.map((v) => v[0])), b = Math.min(...q.map((v) => v[1])), hh = Math.max(...q.map((v) => v[0])) - a + 1, ww = Math.max(...q.map((v) => v[1])) - b + 1, g = Math.min(26, 88 / Math.max(hh, ww));
    for (const rand of [1, 0]) for (const [r, s] of q) { const x = (s - b - ww / 2) * g, y = (r - a - hh / 2) * g; if (rand) { c.strokeStyle = TUSCHE; c.lineWidth = g * 0.3; c.stroke(eck(x + g * 0.06, y + g * 0.06, g * 0.88, g * 0.88, g * 0.2)); } else { fuell(c, eck(x + g * 0.06, y + g * 0.06, g * 0.88, g * 0.88, g * 0.2), farbe || '#ffc93c'); fuell(c, eck(x + g * 0.16, y + g * 0.14, g * 0.68, g * 0.2, g * 0.1), 'rgba(255,255,255,.6)'); } }
  }
  Z.form = (c, id) => formBild(c, M.PU[id].mu);

  // ---------- Hindernisse ----------
  Z.asche = (c, hp) => {
    const p = P('M-47 -38 Q-40 -49 -18 -46 Q6 -50 30 -46 Q48 -46 47 -26 Q50 0 47 24 Q48 46 28 46 Q4 50 -22 47 Q-47 48 -46 26 Q-50 -4 -47 -38Z');
    fuell(c, p, hp > 1 ? '#5d5570' : '#8d859b'); c.save(); c.clip(p);
    raster(c, hp > 1 ? '#3f3852' : '#6d657d', -40, -40, 40, 50, 9, 3.6);
    for (const [x, y, r] of [[-28, -26, 7], [20, -32, 5], [30, 14, 8], [-14, 26, 6], [-34, 12, 4], [6, -4, 5]]) { fuell(c, kreis(x, y, r), hp > 1 ? '#7a7191' : '#b7b0c4'); }
    if (hp > 1) { strich(c, 'M-40 -10 q20 10 40 0 t40 4 M-36 32 q16 -8 34 0 t34 -2', '#9a92ae', 4); }
    c.restore();
  };
  Z.kiste = (c, hp) => {
    form(c, eck(-42, -42, 84, 84, 6), '#c98a4a', '#8d5524', null);
    c.save(); c.clip(eck(-42, -42, 84, 84, 6)); for (const y of [-15, 13]) strich(c, `M-42 ${y} L42 ${y}`, '#7a4619', 4);
    strich(c, 'M-30 -30 q14 5 28 0 M4 0 q14 4 26 -1 M-28 28 q18 5 34 0', '#a86c33', 3);
    if (hp >= 2) { fuell(c, 'M-42 -42 L-24 -42 L42 24 L42 42 L24 42 L-42 -24Z', '#e3a963'); strich(c, 'M-24 -42 L42 24 M-42 -24 L24 42', '#7a4619', 4); }
    if (hp >= 3) { for (const x of [-34, 24]) { fuell(c, P(`M${x} -42h11v84h-11z`), '#6d7690'); strich(c, `M${x} -42v84 M${x + 11} -42v84`, TUSCHE, 2.5); for (const y of [-32, 0, 32]) fuell(c, kreis(x + 5.5, y, 2.8), '#c8d2ea'); } }
    if (hp === 1) strich(c, 'M14 -40 L4 -22 L16 -12 L6 4', '#4d2a0d', 4);
    c.restore(); strich(c, 'M-37 -36 L30 -36', 'rgba(255,240,200,.6)', 3.4);
  };
  Z.kette = (c, hp) => {
    const gl = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); strich(c, eck(-11, -6.5, 22, 13, 6.5), TUSCHE, 10); strich(c, eck(-11, -6.5, 22, 13, 6.5), hp > 1 ? '#f0b23a' : '#aeb9d2', 5); c.restore(); };
    for (let k = -2; k <= 2; k++) gl(k * 18, k * 18, Math.PI / 4); if (hp > 1) for (let k = -2; k <= 2; k++) gl(-k * 18, k * 18, -Math.PI / 4);
    form(c, eck(-13, -8, 26, 21, 4), hp > 1 ? '#f0b23a' : '#c8d2ea', hp > 1 ? '#b4731a' : '#7f8bab', null, { rand: 7, raster: 0, v: 4 }); strich(c, 'M0 0 L0 5', TUSCHE, 5);
  };
  Z.kohle = (c, hp) => {
    form(c, P('M-36 -18 L-14 -40 L18 -36 L40 -12 L36 22 L10 40 L-22 36 L-42 12Z'), '#3c3450', '#1a1328', '#8c82aa');
    fuell(c, 'M-14 -40 L18 -36 L6 -12 L-20 -10Z', '#5a5074'); fuell(c, 'M-20 -10 L6 -12 L2 18 L-26 14Z', '#463d5d');
    if (hp > 1) strich(c, 'M-30 8 L-6 26 L18 20', '#7d739b', 4); else strich(c, 'M-12 -36 L-4 -14 L-16 4 L0 16 L-6 36 M-4 -14 L20 -6 L34 -14', '#ff8a3c', 4);
  };
  Z.eis = (c, hp) => {
    const p = eck(-45, -45, 90, 90, 14); c.save(); c.globalAlpha = hp > 1 ? 0.78 : 0.5; fuell(c, p, hp > 1 ? '#a9d8f5' : '#bfe8ff'); c.restore();
    strich(c, p, TUSCHE, 6); strich(c, eck(-40, -40, 80, 80, 10), 'rgba(255,255,255,.85)', 4);
    strich(c, 'M-28 -6 L-6 -28 M-28 10 L-18 0', '#fff', 6); strich(c, 'M34 8 L10 34 M34 24 L26 32', 'rgba(255,255,255,.7)', 4);
    if (hp > 1) { strich(c, 'M-34 24 L-14 14 L-4 30 M14 -34 L20 -16 L36 -14', '#5c9fd0', 3.6); for (const x of [-26, 0, 24]) fuell(c, P(`M${x - 8} 40 L${x + 8} 40 L${x} 54Z`), '#d9f3ff'); }
  };
  Z.wachs = (c) => {
    form(c, P('M-44 -20 C-46 -44 -20 -46 0 -43 C22 -47 46 -42 44 -18 C48 4 44 12 42 30 C40 44 28 42 27 30 C26 22 18 22 17 32 C16 48 0 48 -1 34 C-2 24 -12 24 -13 34 C-14 46 -28 46 -30 34 C-30 22 -42 24 -43 8Z'), '#ffe6b0', '#dfa75c', '#fffaf0');
    strich(c, 'M0 -26 L0 -8', TUSCHE, 5); flamme(c, 0, -30, 0.5); strich(c, 'M-15 10 q4 -6 8 0 M8 10 q4 -6 8 0', TUSCHE, 3.6); strich(c, 'M-6 18 Q1 13 8 18', TUSCHE, 3.4); glanz(c, -29, -24, 6, 8, 0.6, 0.9);
  };
  Z.siegel = (c, v) => {
    const f = M.FARBEN[v % 10], hp = (v / 10) | 0;
    form(c, eck(-43, -34, 86, 68, 5), PAPIER, '#dcc08d', null); strich(c, 'M-42 -32 L0 6 L42 -32', '#c9a76c', 4.5);
    if (hp > 1) { fuell(c, 'M-43 -6h86v12h-86z', '#e23b3f'); strich(c, 'M-43 -6h86 M-43 6h86', TUSCHE, 3); }
    form(c, sternPfad(33, 28, 11, 0, 0.5), f.g, f.d, f.h, { rand: 7 }); strich(c, kreis(0, 0, 21), f.d, 3);
    c.save(); c.scale(0.42, 0.42); strich(c, UMRISS[v % 10], TUSCHE, 12); fuell(c, UMRISS[v % 10], v % 10 === 5 ? '#d9482b' : f.h); c.restore();
  };
  Z.mauerU = (c) => {       // liegt auf der Unterkante eines Feldes (Mitte = Kante)
    form(c, eck(-50, -10, 100, 20, 3), '#d35b3e', '#93301f', null, { rand: 6, raster: 0, v: 4 }); strich(c, 'M-24 -9V0 M8 -9V0 M38 -9V0 M-40 0V9 M-8 0V9 M24 0V9 M-49 0H49', '#f3cfa8', 3);
  };
  Z.mauerR = (c) => { c.rotate(Math.PI / 2); Z.mauerU(c); };
  Z.zuender = (c, n) => {   // Abzeichen über dem Stein
    strich(c, 'M20 -18 Q26 -44 40 -42', TUSCHE, 7); strich(c, 'M20 -18 Q26 -44 40 -42', '#f3e3bd', 3); form(c, kreis(17, 15, 23), n < 4 ? '#e23b3f' : PAPIER, n < 4 ? '#a3182c' : '#d9bd8b', null, { rand: 8, v: 4, raster: 0 });
    schrift(c, String(n), 17, 17, n > 9 ? 24 : 30, n < 4 ? '#fff' : TUSCHE);
  };
  Z.paket = (c) => {
    form(c, eck(-40, -34, 80, 72, 5), '#d8a262', '#a06a2f', '#f3cf9c'); fuell(c, 'M-7 -34h14v72h-14z M-40 -4h80v13h-80z', '#e23b3f'); strich(c, 'M-7 -34v72 M7 -34v72 M-40 -4h80 M-40 9h80', TUSCHE, 3);
    form(c, P('M0 -32 C-12 -52 -34 -46 -26 -32Z M0 -32 C12 -52 34 -46 26 -32Z'), '#e23b3f', '#a3182c', null, { rand: 7, raster: 0 }); form(c, eck(14, 14, 19, 17, 1), '#8fd0c4', null, null, { rand: 4 });
  };
  Z.granit = (c, hp) => {
    form(c, P('M-42 -24 L-28 -42 L26 -42 L43 -22 L43 26 L28 42 L-26 42 L-43 24Z'), '#8a90a6', '#4c5169', '#d5dbea');
    fuell(c, 'M-28 -42 L26 -42 L14 -20 L-18 -20Z', '#b0b6c9'); fuell(c, 'M-18 -20 L14 -20 L18 16 L-20 18Z', '#9aa0b6'); strich(c, 'M-18 -20 L-20 18 L-26 42 M14 -20 L18 16 L28 42 M-20 18 L18 16', '#5f657f', 3.4);
    if (hp > 1) { fuell(c, eck(-30, -7, 60, 13, 3), '#4c5169'); for (const x of [-22, 0, 22]) fuell(c, kreis(x, -0.5, 3.6), '#d5dbea'); }
  };
  Z.laterne = (c, a) => {   // 2 × 2, a = 0…1 wie hell
    c.save(); c.scale(1.9, 1.9);
    strich(c, 'M-12 -41 Q0 -56 12 -41', TUSCHE, 8); strich(c, 'M-12 -41 Q0 -56 12 -41', '#f0b23a', 3.6);
    form(c, P('M-22 -30 L-14 -42 L14 -42 L22 -30Z'), '#e23b3f', '#a3182c', null, { rand: 7, raster: 0 });
    form(c, P('M-30 -28 L30 -28 L36 26 L-36 26Z'), a > 0.66 ? '#ffd65a' : a > 0.33 ? '#c98d4a' : '#4a3d6a', a > 0.66 ? '#f29a24' : a > 0.33 ? '#8a5a35' : '#2c2147', null, { rand: 7 });
    if (a > 0) { c.save(); c.globalAlpha = 0.5 + a * 0.5; flamme(c, 0, 4, 0.45 + a * 0.55); c.restore(); } else strich(c, 'M0 22 V8', TUSCHE, 5);
    strich(c, 'M-10 -28 L-13 26 M10 -28 L13 26', TUSCHE, 3.6); form(c, eck(-40, 26, 80, 15, 4), '#e23b3f', '#a3182c', null, { rand: 7, raster: 0, v: 4 }); strich(c, 'M-24 -20 L-28 14', 'rgba(255,255,255,.65)', 4);
    c.restore();
  };
  Z.gitter = (c) => {
    fuell(c, eck(-44, -44, 88, 88, 6), 'rgba(20,10,40,.6)');
    for (const x of [-30, -10, 10, 30]) { strich(c, `M${x} -44 V44`, TUSCHE, 13); strich(c, `M${x} -44 V44`, '#8490b4', 7); strich(c, `M${x - 1.6} -42 V42`, '#cdd6ee', 2.4); }
    for (const y of [-26, 26]) { strich(c, `M-44 ${y} H44`, TUSCHE, 12); strich(c, `M-44 ${y} H44`, '#6c779c', 6); }
    form(c, eck(-13, -12, 26, 25, 5), '#f0b23a', '#b4731a', null, { rand: 7, raster: 0, v: 4 }); fuell(c, kreis(0, -2, 4.4), TUSCHE); strich(c, 'M0 0 V7', TUSCHE, 4);
  };
  Z.schluessel = (c) => { c.save(); c.translate(14, 14); c.rotate(-0.7); strich(c, 'M-6 0 H24 M16 0 V9 M24 0 V9', TUSCHE, 14); strich(c, kreis(-15, 0, 9), TUSCHE, 15); strich(c, 'M-6 0 H24 M16 0 V9 M24 0 V9', '#ffd23f', 6.4); strich(c, kreis(-15, 0, 9), '#ffd23f', 7); strich(c, 'M-22 -5 A9 9 0 0 1 -12 -9', '#fff', 3); c.restore(); };
  Z.spinne = (c, hp) => {
    strich(c, 'M-46 -46 L46 46 M46 -46 L-46 46 M0 -48 V48 M-48 0 H48', 'rgba(230,225,250,.55)', 2.6); for (const r of [20, 34, 47]) strich(c, sternPfad(r, r * 0.86, 8, 0, 0.02), 'rgba(230,225,250,.5)', 2.4);
    for (const s of [-1, 1]) for (const [x, y, x2, y2] of [[22, -14, 38, -34], [26, -2, 44, -10], [26, 10, 44, 20], [20, 18, 34, 40]]) { strich(c, `M${s * 12} ${y / 2} Q${s * x} ${y - 10} ${s * x2} ${y2}`, TUSCHE, 7); strich(c, `M${s * 12} ${y / 2} Q${s * x} ${y - 10} ${s * x2} ${y2}`, '#7a4fb0', 2.6); }
    form(c, P('M0 -26 C24 -26 30 -6 28 8 C26 28 12 32 0 32 C-12 32 -26 28 -28 8 C-30 -6 -24 -26 0 -26Z'), '#8a5cc7', '#553085', '#cfb0f5');
    for (const s of [-1, 1]) { form(c, kreis(s * 10, -4, 9), '#fff', null, null, { rand: 5 }); fuell(c, kreis(s * 9, -2, 4.4), TUSCHE); }
    strich(c, 'M-8 14 Q0 20 8 14', TUSCHE, 3.6); fuell(c, 'M-5 15 l3 6 l2 -5z M5 15 l-3 6 l-2 -5z', '#fff'); lebenspunkte(c, hp, 3, 38);
  };
  Z.netz = (c) => { strich(c, 'M-46 -46 L46 46 M46 -46 L-46 46 M0 -48 V48 M-48 0 H48', TUSCHE, 6); for (const r of [18, 32, 46]) strich(c, sternPfad(r, r * 0.84, 8, 0, 0.02), TUSCHE, 6); strich(c, 'M-46 -46 L46 46 M46 -46 L-46 46 M0 -48 V48 M-48 0 H48', '#f1ecff', 3); for (const r of [18, 32, 46]) strich(c, sternPfad(r, r * 0.84, 8, 0, 0.02), '#f1ecff', 3); };
  Z.honig = (c) => {
    const p = P('M-48 -48 H48 V14 C48 30 34 30 33 16 C32 6 22 6 21 18 C20 42 4 42 3 22 C2 10 -10 10 -11 20 C-12 34 -26 34 -27 18 C-28 8 -38 10 -39 20 C-40 32 -48 28 -48 16Z');
    c.save(); c.globalAlpha = 0.78; fuell(c, p, '#ffab1f'); c.restore(); strich(c, p, '#b35c00', 4.5); strich(c, 'M-36 -36 H20', '#ffe9a8', 5); glanz(c, 30, -34, 6, 4, 0, 0.85); glanz(c, 12, 22, 2.4, 6, 0, 0.7);
  };
  Z.katze = (c, hp) => {
    form(c, P('M30 26 C52 24 52 -2 38 -6 C44 6 36 14 24 14Z'), '#5a4a86', '#33265a', null, { raster: 0 });
    form(c, P('M-40 18 C-42 -14 -18 -22 4 -20 C30 -18 40 2 38 20 C36 38 16 40 -4 40 C-26 40 -38 36 -40 18Z'), '#6f5da3', '#3f2f6d', '#b2a2e2');
    form(c, P('M-42 -8 L-44 -40 L-26 -28 C-20 -31 -10 -31 -4 -28 L14 -40 L12 -8 C12 10 0 18 -15 18 C-30 18 -42 10 -42 -8Z'), '#7c69b3', '#46357a', null);
    fuell(c, 'M-39 -32 L-31 -25 L-38 -18Z M9 -32 L1 -25 L8 -18Z', '#ff9db0');
    strich(c, 'M-32 -7 q5 5 10 0 M-8 -7 q5 5 10 0', TUSCHE, 4); fuell(c, 'M-19 1 h8 l-4 5z', '#ff9db0'); strich(c, 'M-46 0 L-33 2 M-46 9 L-33 7 M16 0 L3 2 M16 9 L3 7', '#efe8ff', 2.4); lebenspunkte(c, hp, 3, 40);
  };
  Z.chamaeleon = (c, f) => { const q = M.FARBEN[f]; strich(c, 'M-40 34 C-52 0 -44 -44 0 -47 C40 -48 52 -14 46 10', TUSCHE, 11); strich(c, 'M-40 34 C-52 0 -44 -44 0 -47 C40 -48 52 -14 46 10', q.g, 6); strich(c, 'M-40 34 C-52 0 -44 -44 0 -47 C40 -48 52 -14 46 10', '#fff', 1.6); form(c, kreis(29, 29, 17), q.g, q.d, q.h, { rand: 7, raster: 0, v: 3 }); fuell(c, kreis(30, 28, 7.6), '#fff'); fuell(c, kreis(32, 28, 4), TUSCHE); };
  Z.tresor = (c, hp) => {
    form(c, eck(-43, -43, 86, 86, 9), '#4b7f8c', '#234a58', '#a4dbe2'); form(c, eck(-32, -32, 64, 64, 6), '#6fa9b3', '#3a6c7a', null, { rand: 5 });
    form(c, kreis(-3, 2, 18), PAPIER, '#d0b07a', null, { rand: 6, v: 4, raster: 0 }); c.save(); c.translate(-3, 2); c.rotate((3 - hp) * 0.9); strich(c, 'M-12 0 H12 M0 -12 V12', TUSCHE, 5); fuell(c, kreis(0, 0, 5), '#e23b3f'); c.restore();
    for (let k = 0; k < 3; k++) { const an = k < 3 - hp, x = -20 + k * 20; form(c, kreis(x, -30, 6.5), an ? '#59e08a' : k === 1 ? '#ff8a3c' : '#ffd95e', null, null, { rand: 5 }); }
    if (hp === 2) flamme(c, 25, 22, 0.55);
  };
  Z.wirbel = (c) => { const b = ['#d8f1f0', '#a9d9dc', '#7cbfc8', '#5aa3b3', '#3f8498']; [[-34, 44, 11], [-16, 36, 10], [1, 27, 9], [17, 18, 8], [32, 9, 6]].forEach(([y, rx, ry], k) => { const p = new Path2D(); p.ellipse((k % 2 ? 4 : -3), y, rx, ry, 0.08, 0, TAU); form(c, p, b[k], null, null, { rand: 7 }); strich(c, `M${-rx * 0.6} ${y - ry * 0.2} Q0 ${y + ry * 0.7} ${rx * 0.6} ${y - ry * 0.3}`, 'rgba(255,255,255,.75)', 3); }); fuell(c, kreis(-10, -32, 4.6), TUSCHE); fuell(c, kreis(10, -32, 4.6), TUSCHE); };
  Z.wolke = (c) => { form(c, P('M-44 18 C-60 14 -58 -12 -38 -12 C-38 -36 -8 -42 2 -24 C18 -38 44 -24 38 -4 C58 -4 58 20 42 20Z'), '#a9b8dc', '#6275aa', '#eef4ff'); strich(c, 'M-16 -2 l8 4 M16 -2 l-8 4', TUSCHE, 4); strich(c, 'M-7 12 Q0 6 7 12', TUSCHE, 3.8); };
  Z.birne = (c, an) => {
    form(c, eck(-13, -46, 26, 20, 4), '#2f9e5a', '#14683a', null, { rand: 7, raster: 0 });
    form(c, P('M-14 -28 H14 C36 -8 34 34 0 42 C-34 34 -36 -8 -14 -28Z'), an ? '#ffd23f' : '#6b5f8a', an ? '#f28a1c' : '#40355f', an ? '#fff6c8' : '#a79bc9'); glanz(c, -15, -3, 5, 10, 0.3, an ? 1 : 0.5); if (an) strich(c, 'M-8 14 L-3 4 L3 14 L8 4', '#c4520a', 3.6);
  };
  Z.kugel = (c) => {
    form(c, eck(-9, -47, 18, 14, 3), '#f0b23a', '#b4731a', null, { rand: 7, raster: 0, v: 3 }); const p = kreis(0, 5, 38); form(c, p, '#4fc3c7', '#1f7f92', '#d6fbff');
    c.save(); c.clip(p); fuell(c, 'M-40 2 L-26 -8 L-13 2 L0 -8 L13 2 L26 -8 L40 2 V14 L26 4 L13 14 L0 4 L-13 14 L-26 4 L-40 14Z', '#fff'); fuell(c, 'M-40 20 H40 V26 H-40Z', '#e23b3f'); c.restore(); glanz(c, -17, -13, 9, 6, -0.7);
  };
  Z.loch = (c) => { form(c, P('M-46 34 C-44 6 -26 -4 0 -4 C26 -4 44 6 46 34 C30 44 -30 44 -46 34Z'), '#9a6238', '#5e3516', '#d09a66'); const p = new Path2D(); p.ellipse(0, 12, 27, 11, 0, 0, TAU); form(c, p, '#2a1430', null, null, { rand: 5 }); };
  Z.maulwurf = (c) => {     // schaut heraus
    Z.loch(c); c.save(); c.beginPath(); c.rect(-50, -60, 100, 74); c.clip(); form(c, P('M-22 24 C-26 -20 -16 -42 0 -42 C16 -42 26 -20 22 24Z'), '#6b5a78', '#3e3050', '#b3a3c4'); c.restore();
    strich(c, kreis(-9, -20, 7), TUSCHE, 5); strich(c, kreis(9, -20, 7), TUSCHE, 5); fuell(c, kreis(-9, -20, 6), '#dff4ff'); fuell(c, kreis(9, -20, 6), '#dff4ff'); fuell(c, kreis(-8, -19, 2.6), TUSCHE); fuell(c, kreis(10, -19, 2.6), TUSCHE); form(c, kreis(0, -8, 7), '#ff8f9f', '#d14f68', null, { rand: 5, raster: 0, v: 2 });
    for (const s of [-1, 1]) form(c, P(`M${s * 14} 14 C${s * 14} 4 ${s * 30} 4 ${s * 30} 14Z`), '#ffb3a6', null, null, { rand: 5 });
  };
  Z.loescher = (c, hp) => {
    strich(c, 'M2 -30 C30 -36 38 -16 32 8', TUSCHE, 11); strich(c, 'M2 -30 C30 -36 38 -16 32 8', '#50466b', 5); form(c, P('M26 4 L40 4 L43 20 L23 20Z'), '#50466b', null, null, { rand: 6 });
    form(c, eck(-26, -24, 44, 66, 13), '#e23b3f', '#9c1526', '#ff9b8d'); form(c, eck(-13, -41, 18, 18, 3), '#c8d2ea', '#7f8bab', null, { rand: 7, raster: 0, v: 3 }); strich(c, 'M-20 -44 L10 -48', TUSCHE, 8);
    fuell(c, eck(-22, 0, 36, 22, 3), PAPIER); strich(c, 'M-15 8 l6 3 M7 8 l-6 3', TUSCHE, 4); strich(c, 'M-10 18 Q-4 13 2 18', TUSCHE, 3.4); lebenspunkte(c, hp, 4, 40);
  };
  Z.schaum = (c) => { const p = new Path2D(); for (const [x, y, r] of [[-26, -22, 22], [4, -28, 21], [28, -16, 19], [-30, 10, 20], [0, 4, 26], [30, 14, 19], [-16, 29, 18], [14, 30, 18]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); } c.save(); c.globalAlpha = 0.93; form(c, p, '#f4fbff', '#b9d3e6', null, { rand: 7 }); c.restore(); for (const [x, y, r] of [[-22, -20, 6], [12, -26, 4], [22, 12, 7], [-10, 18, 5], [-34, 8, 3], [4, 0, 4]]) strich(c, kreis(x, y, r), '#9cc0da', 2.6); };
  Z.zwilling = (c, hp, sp) => { c.scale(sp ? -1 : 1, 1); form(c, P('M-30 -30 L2 -45 L34 -16 L30 24 L0 45 L-32 22Z'), hp > 1 ? '#ff9ac2' : '#f06aa8', '#a72a6d', '#ffd6e8'); fuell(c, 'M2 -45 L10 -10 L34 -16Z', '#ffc1dc'); fuell(c, 'M-30 -30 L2 -45 L10 -10 L-10 6Z', '#ff8fc0'); fuell(c, 'M10 -10 L34 -16 L30 24Z', '#d4498c'); strich(c, 'M-30 -30 L-10 6 L10 -10 L2 -45 M-10 6 L0 45 M10 -10 L30 24 M10 -10 L34 -16 M-10 6 L-32 22', '#7d1c50', 2.8); if (hp > 1) { strich(c, 'M-22 -34 L-8 -14 L-20 0 L-2 14 L-10 34 M-2 14 L22 20', TUSCHE, 6); strich(c, 'M-22 -34 L-8 -14 L-20 0 L-2 14 L-10 34 M-2 14 L22 20', '#fff', 2.6); } glanz(c, -14, -28, 6, 3, -0.4); };
  Z.geist = (c) => { c.save(); c.globalAlpha = 0.95; form(c, P('M-34 36 C-40 -6 -30 -45 0 -45 C30 -45 40 -6 34 36 C28 46 22 34 14 34 C6 34 6 46 -2 44 C-10 42 -8 32 -16 33 C-24 34 -28 46 -34 36Z'), '#eef0ff', '#a9aee0', '#ffffff'); c.restore(); const p = new Path2D(); p.ellipse(-12, -13, 6, 9, 0, 0, TAU); p.ellipse(12, -13, 6, 9, 0, 0, TAU); fuell(c, p, TUSCHE); const m = new Path2D(); m.ellipse(0, 9, 7, 9, 0, 0, TAU); fuell(c, m, TUSCHE); fuell(c, kreis(-22, 1, 4.6), '#ffb7cf'); fuell(c, kreis(22, 1, 4.6), '#ffb7cf'); };
  Z.speier = (c) => {       // 2 × 2
    c.save(); c.scale(1.92, 1.92);
    form(c, P('M-20 -8 C-40 -34 -48 -20 -48 4 C-42 -2 -36 0 -34 8 C-30 2 -26 4 -22 10Z M20 -8 C40 -34 48 -20 48 4 C42 -2 36 0 34 8 C30 2 26 4 22 10Z'), '#6e7793', '#434a66', null, { rand: 6 });
    form(c, P('M-24 40 C-34 10 -28 -10 -20 -20 L-26 -44 L-9 -31 C-4 -33 4 -33 9 -31 L26 -44 L20 -20 C28 -10 34 10 24 40Z'), '#8f98b5', '#535b7a', '#dfe5f5', { rand: 6 });
    strich(c, 'M-18 -17 L-5 -11 M18 -17 L5 -11', TUSCHE, 4.6); for (const s of [-1, 1]) { fuell(c, kreis(s * 10, -7, 4.6), '#ffd23f'); fuell(c, kreis(s * 9.4, -6.6, 2), TUSCHE); }
    form(c, P('M-14 5 Q0 -2 14 5 Q13 22 0 23 Q-13 22 -14 5Z'), '#25304f', null, null, { rand: 5 }); fuell(c, 'M-11 5 l3 7 l3 -8z M11 5 l-3 7 l-3 -8z', '#fff'); fuell(c, 'M-6 16 Q0 12 6 16 L5 30 Q0 34 -5 30Z', '#6cc6ff');
    form(c, eck(-32, 36, 64, 11, 3), '#6e7793', '#434a66', null, { rand: 6, raster: 0, v: 3 }); c.restore();
  };
  function lebenspunkte(c, hp, max, y) { if (hp == null) return; const b = (max - 1) * 11; for (let k = 0; k < max; k++) form(c, kreis(-b / 2 + k * 11, y, 4), k < hp ? '#ff6a4d' : '#4a3d6a', null, null, { rand: 4 }); }

  // ---------- Werkzeuge und Starthilfen ----------
  function streichholz(c, l, an) { strich(c, `M0 ${l} V-10`, TUSCHE, 15); strich(c, `M0 ${l} V-10`, '#efcf95', 8); strich(c, `M-2 ${l} V-6`, '#fff0cc', 2.4); const p = new Path2D(); p.ellipse(0, -18, 10, 13, 0, 0, TAU); form(c, p, '#e23b3f', '#a3182c', null, { rand: 7, raster: 0, v: 4 }); if (an) flamme(c, 0, -24, 0.95); }
  Z.zuendholz = (c) => { c.rotate(0.5); c.translate(0, 6); streichholz(c, 42, 1); };
  Z.wunderkerze = (c) => { strich(c, 'M-36 42 L6 -8', TUSCHE, 10); strich(c, 'M-36 42 L6 -8', '#a5aecb', 4); strich(c, 'M-14 16 L10 -13', TUSCHE, 15); strich(c, 'M-14 16 L10 -13', '#6d657d', 8); c.save(); c.translate(12, -16); form(c, sternPfad(32, 12, 10, 0.2, 0.05), '#ffc93c', null, null, { rand: 6 }); fuell(c, sternPfad(18, 8, 8, 0, 0.1), '#fff'); c.restore(); };
  Z.blasebalg = (c) => { form(c, P('M-40 -26 L10 -10 L10 12 L-40 30Z'), '#b85a34', '#7a3318', null); strich(c, 'M-30 -20 L-18 22 M-12 -14 L-4 14', '#7a3318', 4); form(c, P('M10 -8 H34 V8 H10Z'), '#f0b23a', '#b4731a', null, { raster: 0, rand: 7 }); strich(c, 'M-46 -34 L4 -14 M-46 36 L4 16', TUSCHE, 11); strich(c, 'M-46 -34 L4 -14 M-46 36 L4 16', '#e3a963', 5); strich(c, 'M36 -18 q8 6 14 0 M38 0 h12 M36 18 q8 -6 14 0', '#d8f1f0', 5); };
  Z.fontaene = (c) => { form(c, P('M-20 42 L-13 8 H13 L20 42Z'), '#e23b3f', '#a3182c', null); fuell(c, 'M-15.5 20 H15.5 L17 28 H-17Z', '#ffd23f'); for (const [x, y, s] of [[-24, -14, 0.55], [24, -14, 0.55], [0, -18, 1.05]]) flamme(c, x, y, s); for (const [x, y] of [[-36, -34], [36, -32], [-16, -44], [18, -46]]) fuell(c, kreis(x, y, 3.6), '#ffd23f'); };
  Z.zange = (c) => { strich(c, 'M-30 42 C-20 14 -8 6 14 -24 M30 42 C20 14 8 6 -14 -24', TUSCHE, 16); strich(c, 'M-30 42 C-20 14 -8 6 14 -24 M30 42 C20 14 8 6 -14 -24', '#a5b2d3', 9); strich(c, 'M-30 42 L-25 28 M30 42 L25 28', '#e23b3f', 9); form(c, kreis(0, 4, 7), '#f0b23a', null, null, { rand: 6 }); strich(c, 'M-34 -28 q-10 -14 4 -18 M34 -28 q10 -14 -4 -18', '#ffd23f', 6); };
  Z.feder = (c) => { form(c, P('M-34 42 C-40 0 -10 -44 38 -46 C40 -10 14 22 -18 28Z'), '#ff7a1f', '#c92f12', '#ffd07a'); fuell(c, 'M-12 14 C-8 -10 8 -28 28 -36 C24 -14 10 6 -12 14Z', '#ffd23f'); strich(c, 'M-34 42 C-20 6 0 -16 26 -34', TUSCHE, 4); strich(c, 'M-10 8 L-12 -10 M4 -8 L4 -26 M-4 2 L14 -2', TUSCHE, 3); };
  Z.bengal = (c) => { form(c, eck(-12, 2, 24, 42, 4), '#3b7fe0', '#1c4aa3', null, { raster: 0 }); fuell(c, 'M-12 14h24v8h-24z', PAPIER); form(c, P('M-40 -14 C-34 -40 -12 -36 0 -48 C14 -36 36 -40 40 -14 C30 -2 14 4 0 2 C-14 4 -30 -2 -40 -14Z'), '#ff5fa2', '#b8236b', '#ffc1dc'); flamme(c, 0, -14, 0.75, '#fff0b8', '#ff8a3c'); };
  Z.zuendschnur = (c) => { const d = 'M-38 36 C-6 44 -34 4 -6 6 C22 8 -4 -28 26 -28'; strich(c, d, TUSCHE, 15); strich(c, d, '#f3e3bd', 8); c.save(); c.setLineDash([5, 9]); strich(c, d, '#c7793b', 8); c.restore(); flamme(c, 32, -30, 0.8); };
  Z.farbpulver = (c) => { form(c, P('M-32 40 L-24 -2 H24 L32 40Z'), '#d8a262', '#a06a2f', null); form(c, P('M-28 -2 C-30 -22 -14 -30 0 -28 C14 -30 30 -22 28 -2Z'), '#a350c9', '#6a2590', '#e5a8f2'); for (const [x, y, r, f] of [[-32, -30, 7, '#e23b3f'], [-12, -42, 5, '#f7b51c'], [16, -42, 7, '#3b7fe0'], [36, -26, 5, '#2fa866']]) form(c, kreis(x, y, r), f, null, null, { rand: 5 }); schrift(c, '✶', 0, 20, 26, PAPIER); };
  Z.sanduhr = (c) => { form(c, P('M-24 -34 H24 C24 -12 6 -8 6 0 C6 8 24 12 24 34 H-24 C-24 12 -6 8 -6 0 C-6 -8 -24 -12 -24 -34Z'), '#d8f1f0', '#8fc4cc', null, { raster: 0 }); fuell(c, 'M-15 -20 H15 C12 -10 4 -8 0 -2 C-4 -8 -12 -10 -15 -20Z M-19 32 C-16 20 -4 20 0 12 C4 20 16 20 19 32Z', '#f7b51c'); for (const y of [-42, 32]) form(c, eck(-32, y, 64, 11, 4), '#c98a4a', '#8d5524', null, { rand: 7, raster: 0, v: 3 }); schrift(c, '+5', 28, 14, 26, '#fff', 8); };
  Z.tauwetter = (c) => { form(c, sternPfad(40, 27, 10, 0, 0.1), '#ffc12e', '#ee7d1b', null); form(c, kreis(0, 0, 20), '#fff0b0', null, null, { rand: 5 }); for (const x of [-24, 0, 24]) form(c, P(`M${x} 22 C${x + 10} 36 ${x + 8} 46 ${x} 46 C${x - 8} 46 ${x - 10} 36 ${x} 22Z`), '#6cc6ff', null, null, { rand: 6 }); };
  Z.brennglas = (c) => { strich(c, 'M14 14 L38 40', TUSCHE, 18); strich(c, 'M14 14 L38 40', '#8d5524', 10); form(c, kreis(-8, -8, 30), '#f0b23a', '#b4731a', null, { raster: 0 }); form(c, kreis(-8, -8, 21), '#c9ecf7', null, null, { rand: 5 }); flamme(c, -8, -5, 0.62); glanz(c, -18, -18, 4, 7, 0.7); };
  Z.kreuzfeuer = (c) => { for (const s of [1, -1]) { c.save(); c.rotate(s * Math.PI / 4); form(c, P('M-50 0 Q0 -17 50 0 Q0 17 -50 0Z'), '#ff7a1f', null, null, { rand: 8 }); fuell(c, 'M-36 0 Q0 -8 36 0 Q0 8 -36 0Z', '#ffe27a'); c.restore(); } form(c, kreis(0, 0, 11), '#fff6d6', null, null, { rand: 5 }); };
  Z.presslufthammer = (c) => { strich(c, 'M-26 -38 H26', TUSCHE, 16); strich(c, 'M-26 -38 H26', '#50466b', 8); form(c, eck(-15, -36, 30, 44, 5), '#f7b51c', '#c47a08', '#ffe489'); fuell(c, 'M-15 -14h30v8h-30z', TUSCHE); form(c, eck(-9, 8, 18, 12, 2), '#a5b2d3', null, null, { rand: 6 }); form(c, P('M-6 20 H6 L3 42 H-3Z'), '#c8d2ea', null, null, { rand: 7 }); strich(c, 'M-16 44 l-12 -8 M16 44 l12 -8 M-14 34 l-16 -12 M14 34 l16 -12', '#ffd23f', 4.5); };
  Z.lava = (c) => { form(c, P('M-44 40 L-18 -14 H18 L44 40Z'), '#6b4a5e', '#3b2338', null); form(c, P('M-20 -16 C-12 -6 12 -6 20 -16 C22 0 30 8 26 22 C22 30 16 18 12 10 C8 26 4 40 -4 28 C-8 18 -10 8 -14 12 C-20 24 -26 18 -22 4Z'), '#ff5a2a', '#c41f1f', null, { rand: 6 }); for (const [x, y, s] of [[-14, -30, 0.55], [12, -34, 0.7]]) flamme(c, x, y, s); };
  Z.funkenregen = (c) => { for (const [x, y, s] of [[-26, 20, 0.62], [4, 26, 0.9], [30, 4, 0.55], [-8, -8, 0.7], [20, -26, 0.5]]) { strich(c, `M${x} ${y - 10} L${x + 12} ${y - 42 * s - 12}`, 'rgba(255,190,60,.8)', 7 * s); c.save(); c.translate(x, y); c.scale(s, s); form(c, sternPfad(20, 8, 4, 0, 0.1), '#fff0b0', '#ffb52e', null, { rand: 8, raster: 0 }); c.restore(); } };
  Z.schirm = (c) => { strich(c, 'M0 -36 V30 Q0 42 12 40 Q20 38 18 30', TUSCHE, 11); strich(c, 'M0 -36 V30 Q0 42 12 40 Q20 38 18 30', '#e3a963', 5); form(c, P('M-45 6 C-44 -46 44 -46 45 6 Q34 -6 22 6 Q11 -6 0 6 Q-11 -6 -22 6 Q-34 -6 -45 6Z'), '#e23b3f', '#a3182c', '#ff9b8d'); strich(c, 'M-22 5 Q-18 -24 0 -34 Q18 -24 22 5', TUSCHE, 3.4); };
  Z.spiegelkugel = (c) => { strich(c, 'M0 -48 V-34', TUSCHE, 6); const p = kreis(0, 4, 37); form(c, p, '#b9c6ea', '#6b7bb0', null); c.save(); c.clip(p); const f = ['#fff', '#ff9bc0', '#9fd8ff', '#ffe08a', '#c6a5f5']; let k = 0; for (let y = -34; y < 44; y += 13) for (let x = -38; x < 40; x += 13) { k += 7; if (k % 3) { c.globalAlpha = 0.85; fuell(c, eck(x, y, 10.5, 10.5, 2), f[(k * 5 + (y | 0) * 3 + 99) % 5]); } } c.globalAlpha = 1; strich(c, 'M-40 4 Q0 18 40 4', 'rgba(31,18,53,.35)', 2.4); c.restore(); glanz(c, -15, -12, 7, 5, -0.7); };
  Z.extraholz = (c) => { c.save(); c.translate(-12, 0); c.rotate(-0.12); c.scale(0.9, 1); streichholz(c, 46, 0); c.restore(); schrift(c, '+3', 22, 10, 32, '#ffd23f', 9); };
  Z.raketenstart = (c) => { for (const [x, y, s, a] of [[-24, 10, 0.62, -0.3], [24, 10, 0.62, 0.3], [0, -4, 0.8, 0]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); Z.fw2(c); c.restore(); } };
  Z.boellerstart = (c) => { for (const [x, y, s] of [[-18, -8, 0.64], [16, 12, 0.72]]) { c.save(); c.translate(x, y); c.scale(s, s); Z.fw4(c); c.restore(); } };
  Z.radstart = (c) => { strich(c, 'M0 0 V48', TUSCHE, 13); strich(c, 'M0 0 V48', '#e8c48a', 6); c.save(); c.translate(0, -10); c.scale(0.76, 0.76); Z.fw5(c); c.restore(); };
  Z.dauerglut = (c) => { form(c, P('M-44 34 C-40 14 40 14 44 34 C40 46 -40 46 -44 34Z'), '#4a3d6a', '#2c2147', null, { raster: 0 }); for (const [x, y, r] of [[-22, 30, 9], [2, 27, 11], [24, 31, 8]]) form(c, kreis(x, y, r), '#ff7a1f', '#d23a12', null, { rand: 5, raster: 0, v: 3 }); flamme(c, -16, -2, 0.8); flamme(c, 15, -8, 1.1); };
  Z.farbfilter = (c) => { form(c, P('M-42 -36 H42 L12 6 V40 L-12 30 V6Z'), '#6fa9b3', '#3a6c7a', '#c6eef0'); for (const [x, f] of [[-22, '#e23b3f'], [0, '#f7b51c'], [22, '#3b7fe0']]) form(c, kreis(x, -24, 8.5), f, null, null, { rand: 5 }); strich(c, 'M12 -34 L32 -14 M32 -34 L12 -14', '#fff', 6); };
  // Oberfläche
  Z.funke = (c) => { form(c, sternPfad(44, 18, 4, 0, 0.12), '#ffd23f', '#f28a1c', '#fff3b8', { raster: 0 }); fuell(c, sternPfad(17, 8, 4, 0, 0.1), '#fff'); };
  Z.stern = (c, an) => form(c, STERN, an ? '#ffc93c' : '#4a3d6a', an ? '#e58a10' : '#33285a', an ? '#fff0b0' : null);
  /* Das Hölzchen als Lohn eines Levels: abgebrannt in 0 normal, 1 Bronze oder 2 Silber. 3 Gold ist ein ganzes Streichholz */
  const METALL = M.METALL = [
    { n: 'Normal', g: '#e7b56c', d: '#b97a38', h: '#ffeec4', k: '#4a3d5e', kd: '#2c2240', kh: '#8f80ab' },
    { n: 'Bronze', g: '#cf6f38', d: '#8a3a17', h: '#ffc79a', k: '#b8682e', kd: '#74380f', kh: '#f5b27a' },
    { n: 'Silber', g: '#cfd9ea', d: '#8391ad', h: '#ffffff', k: '#a9b6ce', kd: '#66738f', kh: '#f4f8ff' },
    { n: 'Gold', g: '#ffce3a', d: '#d18a0c', h: '#fff6c2', k: '#f0ab1c', kd: '#a8650a', kh: '#ffe98f' },
  ];
  /* Verkohltes Stück eines Streichholzes: rau, wird dünner und endet in einem kleinen, eingefallenen Kopf.
     ort(u) gibt die Mittellinie von der Brandkante (0) bis zur Spitze (1), len ihre Länge, r die halbe Dicke des Holzes.
     Die Rauheit hängt am Abstand zur Spitze, damit nichts flimmert, während das Holz abbrennt. */
  const KOHLE = { g: '#554b5b', d: '#322a39', h: '#a79db0' };
  function kohle(ort, len, r) {
    const N = Math.max(6, Math.min(90, Math.ceil(len / (r * 0.42)))), an = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, [x, y] = ort(u), [xa, ya] = ort(Math.max(0, u - 0.02)), [xb, yb] = ort(Math.min(1, u + 0.02)), l = Math.hypot(xb - xa, yb - ya) || 1, s = (1 - u) * len / r;
      const ende = s < 0.8 ? Math.sqrt(Math.max(0, 1 - ((0.8 - s) / 0.8) ** 2)) : 1, h = (0.94 - 0.4 * Math.min(1, u * 1.25) + 0.3 * Math.exp(-(((s - 1.25) / 0.95) ** 2))) * ende, rau = (q) => (0.075 * Math.sin(s * 2.1 + q) + 0.06 * Math.sin(s * 4.7 + q * 2.3)) * ende * Math.min(1, u * 6);
      an.push({ u, x, y, nx: (yb - ya) / l, ny: -(xb - xa) / l, a: r * (h + rau(1)), b: r * (h + rau(4)) });      // n zeigt zur Lichtseite
    }
    const p = new Path2D(); for (const e of an) p.lineTo(e.x + e.nx * e.a, e.y + e.ny * e.a); for (const e of an.slice().reverse()) p.lineTo(e.x - e.nx * e.b, e.y - e.ny * e.b); p.closePath();
    const linie = (q, von, bis) => { const w = new Path2D(); let k = 0; for (const e of an) if (e.u >= von && e.u <= bis) { const m = q > 0 ? e.a : e.b, x = e.x + e.nx * m * q, y = e.y + e.ny * m * q; k++ ? w.lineTo(x, y) : w.moveTo(x, y); } return w; };
    return { p, male(c) {
      c.save(); c.clip(p); c.fillStyle = KOHLE.g; c.fill(p); strich(c, linie(-0.75, 0, 1), KOHLE.d, r * 0.62);
      // Schwundrisse quer, abwechselnd von beiden Seiten
      for (let k = 3, q = 0; k < N - 1; k += 3, q++) { const e = an[N - k], s = q % 2 ? 1 : -1, m = s > 0 ? e.a : e.b; strich(c, `M${e.x + e.nx * m * s} ${e.y + e.ny * m * s} L${e.x - e.nx * m * s * 0.15} ${e.y - e.ny * m * s * 0.15}`, KOHLE.d, r * 0.17); }
      c.save(); c.setLineDash([r * 0.9, r * 0.75]); strich(c, linie(0.5, 0.1, 0.94), KOHLE.h, r * 0.17); c.restore(); c.restore();
    } };
  }
  /* Abgebranntes Streichholz: gerades, kantiges Holz oder Metall, angesengter Rand, darüber dünne Kohle. Steht im Ursprung
     und wächst nach oben. L: Länge, D: Dicke, m: Farben des heilen Teils, o: ab (Anteil heil), krumm, rand, schein (heller Saum) */
  function brandholz(c, L, D, m, o) {
    const r = D / 2, y = -L * o.ab, len = L * (1 - o.ab), rand = o.rand, holz = eck(-r, y, D, -y, D * 0.12);
    const k = kohle((u) => [o.krumm * (1.15 * u * u - 0.15 * Math.sin(u * Math.PI)), y + D * 0.1 - (len + D * 0.1) * u], len, r);
    c.save(); c.lineJoin = c.lineCap = 'round';
    if (o.schein) { c.strokeStyle = `rgba(255,240,214,${o.schein})`; c.lineWidth = rand + 5; c.stroke(holz); c.stroke(k.p); }
    c.strokeStyle = TUSCHE; c.lineWidth = rand; c.stroke(holz); c.stroke(k.p);
    c.save(); c.clip(holz); c.fillStyle = m.g; c.fillRect(-r, y, D, -y); c.fillStyle = m.d; c.fillRect(r * 0.4, y, D, -y); c.fillStyle = m.h; c.fillRect(-r * 0.72, y, D * 0.13, -y - D * 0.3);
    // angesengt: erst braun, dann schwarz, mit gezackter Kante
    const g = c.createLinearGradient(0, y + D * 1.5, 0, y); g.addColorStop(0, 'rgba(120,58,22,0)'); g.addColorStop(0.55, 'rgba(112,54,24,.75)'); g.addColorStop(1, 'rgba(60,34,34,1)'); c.fillStyle = g; c.fillRect(-r, y, D, D * 1.5);
    const f = (a, b) => `${a * r} ${y + b * D}`; fuell(c, `M${f(-1.2, -0.2)} L${f(-1.2, 0.5)} L${f(-0.7, 0.62)} L${f(-0.35, 0.28)} L${f(0.05, 0.42)} L${f(0.4, 0.82)} L${f(0.7, 0.4)} L${f(1.2, 0.55)} L${f(1.2, -0.2)}Z`, KOHLE.d);
    c.restore(); k.male(c); c.restore();
  }
  Z.endholz = (c, k) => {
    const m = METALL[k || 0]; c.save();
    if (k === 3) {      // ganzes Holz mit heilem Zündkopf
      c.rotate(0.42); c.translate(-2, 4); form(c, P('M-12 -26 H12 V38 Q12 46 4 46 H-4 Q-12 46 -12 38Z'), m.g, m.d, null, { rand: 9, raster: 0, v: 5 }); strich(c, 'M-7 -8 V38', m.h, 3.4);
      const p = new Path2D(); p.ellipse(0, -31, 17, 20, 0, 0, TAU); form(c, p, m.k, m.kd, m.kh, { rand: 9, raster: 0, v: 5 }); glanz(c, -6, -39, 4, 7, 0.35, 0.9);
      for (const s of [-1, 1]) strich(c, `M${s * 6 - 3} 13 q3 -4.5 6 0`, TUSCHE, 2.6); strich(c, 'M-4 20 Q0 25 4 20', TUSCHE, 2.6); c.globalAlpha = 0.5; for (const s of [-1, 1]) fuell(c, kreis(s * 9.5, 19, 2.4), '#ff7a6a'); c.globalAlpha = 1;
    } else { c.translate(-28, 44); c.rotate(0.55); brandholz(c, 104, 16, m, { ab: 0.6, krumm: 9, rand: 7, schein: 0.4 }); }
    c.restore();
    if (!k) strich(c, 'M40 -49 q7 -5 2 -10 q-5 -4 1 -8', 'rgba(170,160,196,.8)', 3);
    if (k > 1) for (const [x, y, r] of k > 2 ? [[-26, -22, 9], [36, 8, 7], [-34, 26, 6]] : [[-28, 2, 8], [16, 24, 6]]) fuell(c, sternPfad(r, r * 0.3, 4, 0, 0.05), '#ffffff');
  };
  Z.rakete = Z.fw2; Z.frosch = Z.fw3; Z.boeller = Z.fw4; Z.rad = Z.fw5; Z.komet = Z.fw6; Z.nova = Z.fw7; M.FWNAME.forEach((n, i) => { if (i > 7) Z[n] = Z['fw' + i]; });
  Z.hand = (c) => form(c, P('M-8 -42 C0 -46 6 -42 7 -34 L9 -10 C20 -12 34 -8 34 4 C36 24 30 42 12 44 C-6 46 -16 34 -30 14 C-34 6 -26 0 -18 6 L-10 12 L-14 -34 C-14 -38 -12 -41 -8 -42Z'), '#fff4dc', '#dcb98a', null);

  // Bild eines Hindernisses für Handbuch, Etiketten und Ziele
  Z.bild = (c, h) => {
    const q = (n, a, b) => { c.save(); Z[n](c, a, b); c.restore(); };
    const s1 = (n, a, st) => { c.save(); c.globalAlpha = 1; q('stein' + st); q(n, a); c.restore(); };
    switch (h) {
      case 'asche': c.save(); q('asche', 1); c.restore(); break;
      case 'kiste': q('kiste', 2); break; case 'kette': s1('kette', 1, 0); break; case 'kohle': q('kohle', 1); break; case 'eis': s1('eis', 1, 3); break;
      case 'siegel': q('siegel', 10); break;
      case 'mauer': c.save(); c.scale(0.92, 0.92); for (const y of [-32, -10.5, 11, 32.5]) { c.save(); c.translate(0, y); if (y === -10.5 || y === 32.5) c.scale(-1, 1); Z.mauerU(c); c.restore(); } c.restore(); break;
      case 'zuender': s1('zuender', 9, 1); break; case 'granit': q('granit', 1); break;
      case 'rauch': c.save(); for (const [x, y, r, f] of [[-20, 10, 26, '#8f87a6'], [20, 14, 24, '#8f87a6'], [0, -12, 30, '#b3abc7'], [-14, 20, 20, '#cfc8de'], [18, -2, 18, '#cfc8de']]) form(c, kreis(x, y, r), f, null, null, { rand: 5 }); for (const [x, y, r, f] of [[-20, 10, 25, '#a59dbb'], [20, 14, 23, '#a59dbb'], [0, -12, 29, '#c4bdd6'], [-10, 18, 18, '#ddd7ea']]) fuell(c, kreis(x, y, r), f); strich(c, 'M-12 -8 a10 10 0 1 1 12 10 M12 18 a7 7 0 1 0 8 -8', '#8f87a6', 4); c.restore(); break;
      case 'laterne': c.save(); c.scale(0.5, 0.5); Z.laterne(c, 1); c.restore(); break;
      case 'band': c.save(); form(c, eck(-46, -20, 92, 40, 20), '#6c779c', '#444d70', null, { raster: 0 }); for (const x of [-26, 0, 26]) form(c, kreis(x, 0, 9), '#c8d2ea', null, null, { rand: 5 }); strich(c, 'M-20 -36 h36 M6 -46 l12 10 l-12 10', '#ffd23f', 7); c.restore(); break;
      case 'spinne': q('spinne', null); break; case 'tor': c.save(); form(c, P('M-22 -10 H22 V42 H-22Z'), '#b85a34', '#7a3318', null); form(c, eck(-32, -28, 64, 20, 4), '#3b7fe0', '#1c4aa3', '#a5d2ff', { raster: 0 }); for (const [x, y, r] of [[-4, -40, 7], [10, -46, 5]]) fuell(c, kreis(x, y, r), '#cfc8de'); strich(c, 'M-22 8 H22 M-22 24 H22 M-4 -8 V8 M8 8 V24 M-8 24 V42', '#7a3318', 3); c.restore(); break;
      case 'honig': s1('honig', 1, 1); break; case 'katze': q('katze', null); break; case 'chamaeleon': s1('chamaeleon', 4, 2); break; case 'tresor': q('tresor', 3); break;
      case 'regen': c.save(); c.translate(0, -10); Z.wolke(c); strich(c, 'M-24 28 l-5 14 M-4 28 l-5 18 M16 28 l-5 14 M34 28 l-4 12', '#6cc6ff', 6); c.restore(); break;
      case 'birne': q('birne', 1); break; case 'loescher': q('loescher', null); break; case 'zwilling': q('zwilling', 1); break;
      case 'speier': c.save(); c.scale(0.5, 0.5); Z.speier(c); c.restore(); break;
      default: q(h);
    }
  };

  // ---------- Zwischenspeicher ----------
  const lager = new Map();
  let stand = 0;
  /** Fertiges Bild: Feldgrösse s in Gerätepixeln, zurück kommt eine Leinwand mit 1,5-facher Kante (Mitte = Mitte). */
  function bild(name, s, a, b, feld) {
    const k = name + '|' + s + '|' + (a == null ? '' : a) + '|' + (b == null ? '' : b);
    let v = lager.get(k); if (v) return v;
    const n = Math.max(2, Math.ceil(s * (feld || 1.5)));
    v = document.createElement('canvas'); v.width = v.height = n;
    const c = v.getContext('2d'); c.translate(n / 2, n / 2); c.scale(s / 100, s / 100);
    (Z[name] || Z.bild)(c, a, b);
    if (lager.size > 900) lager.clear();
    lager.set(k, v); return v;
  }
  function leeren() { lager.clear(); stand++; }

  // <canvas data-bild="name:wert"> in der Oberfläche füllen
  function fuelle(wurzel) {
    (wurzel || document).querySelectorAll('canvas[data-bild]').forEach((v) => {
      const [n, a] = v.dataset.bild.split(':'), g = v.clientWidth || +v.dataset.g || 48, d = Math.min(3, window.devicePixelRatio || 1), px = Math.round(g * d);
      if (v.dataset.fertig === n + a + px + stand) return; v.dataset.fertig = n + a + px + stand;
      v.width = v.height = px; const c = v.getContext('2d'); c.translate(px / 2, px / 2); c.scale(px / 118, px / 118);
      const w = a == null || a === '' ? undefined : isNaN(+a) ? a : +a; (Z[n] || Z.bild)(c, w);
    });
  }

  // ---------- Etikett einer Zündholzschachtel ----------
  const KLANG = [
    { g: '#d8352a', m: '#fbeed3', a: '#f0a81e', t: '#1f1235' }, { g: '#f0a81e', m: '#fbeed3', a: '#d8352a', t: '#1f1235' },
    { g: '#1f8a7d', m: '#fbeed3', a: '#f0a81e', t: '#1f1235' }, { g: '#2a2352', m: '#f0a81e', a: '#d8352a', t: '#fbeed3' },
    { g: '#2f6fb5', m: '#fbeed3', a: '#d8352a', t: '#1f1235' }, { g: '#6b3f8f', m: '#fbeed3', a: '#f0a81e', t: '#1f1235' },
  ];
  function etikett(v, nr, breite) {
    const s = M.SCHACHTELN[nr], k = KLANG[s.f], d = Math.min(2, window.devicePixelRatio || 1);
    const W = 300, H = 200, px = Math.round(breite * d); v.width = px; v.height = Math.round(px * H / W);
    const c = v.getContext('2d'); c.scale(px / W, px / W);
    c.fillStyle = k.m; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.roundRect(9, 9, W - 18, H - 18, 7); c.clip(); c.fillStyle = k.g; c.fillRect(0, 0, W, H);
    // Strahlen, je nach Schachtel anders
    const art = nr % 3, mx = art === 1 ? 92 : W / 2, my = art === 2 ? H - 20 : 92;
    c.save(); c.globalAlpha = 0.5; c.fillStyle = k.a; const n = art === 2 ? 22 : 16;
    for (let i = 0; i < n; i += 2) { const a = i * TAU / n + nr, b = a + TAU / n; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(a) * 400, my + Math.sin(a) * 400); c.lineTo(mx + Math.cos(b) * 400, my + Math.sin(b) * 400); c.fill(); } c.restore();
    c.save(); c.globalAlpha = 0.22; c.fillStyle = k.t; c.beginPath(); for (let y = 0, z = 0; y < H; y += 6, z++) for (let x = (z % 2) * 3; x < W; x += 6) { const r = Math.max(0, (y - 70) / H) * 3.1; if (r > 0.3) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } } c.fill(); c.restore();
    c.fillStyle = k.m; c.beginPath(); c.arc(mx, art === 2 ? 88 : my, 62, 0, TAU); c.fill(); c.strokeStyle = TUSCHE; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(mx, art === 2 ? 88 : my, 55, 0, TAU); c.strokeStyle = k.a; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(mx, art === 2 ? 88 : my); c.scale(0.92, 0.92); (Z[s.h] && !['asche', 'kiste', 'kette', 'kohle', 'eis', 'siegel', 'zuender', 'granit', 'laterne', 'spinne', 'honig', 'katze', 'chamaeleon', 'tresor', 'birne', 'loescher', 'zwilling', 'speier'].includes(s.h) ? Z[s.h] : (q) => Z.bild(q, s.h))(c); c.restore();
    // Schriftband
    const bx = 9, by = 146, bh = 34; c.fillStyle = k.m; c.fillRect(bx, by, W - 18, bh); c.fillStyle = TUSCHE; c.fillRect(bx, by - 3, W - 18, 3); c.fillRect(bx, by + bh, W - 18, 3);
    c.restore();
    c.fillStyle = TUSCHE; c.textAlign = 'center'; c.textBaseline = 'middle'; let g = 25; const nam = s.n.toUpperCase();
    do { c.font = `400 ${g--}px "Bowlby One", "Arial Black", sans-serif`; } while (c.measureText(nam).width > W - 40 && g > 10);
    c.fillText(nam, W / 2, by + bh / 2 + 2);
    c.font = '700 11px "Barlow Semi Condensed", "Arial Narrow", sans-serif'; c.fillStyle = k.m;
    const recht = art === 1; c.textAlign = recht ? 'center' : 'left';
    if (recht) { c.font = '400 40px "Bowlby One", "Arial Black", sans-serif'; c.strokeStyle = TUSCHE; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeText('№ ' + (nr + 1), 222, 74); c.fillText('№ ' + (nr + 1), 222, 74); c.font = '700 13px "Barlow Semi Condensed", "Arial Narrow", sans-serif'; c.strokeStyle = TUSCHE; c.lineWidth = 4; c.strokeText('10 SICHERHEITSHÖLZER', 222, 108); c.fillText('10 SICHERHEITSHÖLZER', 222, 108); }
    else { for (const [x, al, t] of [[20, 'left', '№ ' + (nr + 1)], [W - 20, 'right', '10 HÖLZER']]) { c.textAlign = al; c.font = '400 15px "Bowlby One", "Arial Black", sans-serif'; c.strokeStyle = TUSCHE; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeText(t, x, 26); c.fillText(t, x, 26); } }
    c.strokeStyle = TUSCHE; c.lineWidth = 3; c.beginPath(); c.roundRect(9, 9, W - 18, H - 18, 7); c.stroke();
  }

  M.Zeichnen = { Z, bild, formBild, leeren, fuelle, etikett, form, strich, fuell, glanz, kreis, eck, sternPfad, flamme, streichholz, brandholz, kohle, schrift, KLANG, TUSCHE, PAPIER, UMRISS };
})(self);
