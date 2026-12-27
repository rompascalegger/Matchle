/* Matchle – Effekte: Teilchen, Ringe, Leuchtspuren, Beben. Koordinaten in Bildschirmpunkten. */
(function () {
  'use strict';
  const M = self.Matchle, TAU = Math.PI * 2;
  const T = [];                 // Teilchen
  const FL = [];                // fliegende Dinge mit eigener Bahn
  const MAX = 1500;
  const E = { beben: 0, hell: 0, hellf: '#fff', ruhig: false };
  const zuf = (a, b) => a + Math.random() * (b - a);

  // ---- weiche Leuchtflecken, je Farbe einmal vorgemalt ----
  const fleck = new Map();
  function schein(f) {
    let v = fleck.get(f); if (v) return v;
    v = document.createElement('canvas'); v.width = v.height = 64; const c = v.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    c.fillStyle = f; g.addColorStop(0, f); g.addColorStop(0.35, f + (f.length === 7 ? '99' : '')); g.addColorStop(1, f.length === 7 ? f + '00' : 'transparent'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); fleck.set(f, v); return v;
  }
  const RAUCH = (() => { const v = document.createElement('canvas'); v.width = v.height = 64; const c = v.getContext('2d'); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 11 : 0, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, g = c.createRadialGradient(x, y, 0, x, y, 18); g.addColorStop(0, 'rgba(214,206,232,.34)'); g.addColorStop(1, 'rgba(214,206,232,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } return v; })();

  function neu(o) { if (T.length >= MAX) T.splice(0, 60); o.l = o.d; T.push(o); return o; }
  // ---- Bausteine ----
  function funken(x, y, f, n, kraft, o) {
    o = o || {}; if (E.ruhig) n = Math.ceil(n * 0.4);
    for (let i = 0; i < n; i++) { const a = o.w == null ? Math.random() * TAU : o.w + zuf(-1, 1) * (o.s || 0.5), v = kraft * zuf(0.35, 1.15); neu({ k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.hoch || 0), f, d: zuf(0.28, 0.75) * (o.dauer || 1), b: zuf(1.4, 3.1) * (o.b || 1), g: o.g == null ? 620 : o.g, z: 2.6 }); }
  }
  function flammen(x, y, r, n, o) { o = o || {}; if (E.ruhig) n = Math.ceil(n * 0.5); for (let i = 0; i < n; i++) neu({ k: 1, x: x + zuf(-r, r) * 0.6, y: y + zuf(-r, r) * 0.5, vx: zuf(-34, 34), vy: zuf(-150, -40) * (o.v || 1), d: zuf(0.3, 0.68), r: r * zuf(0.45, 0.95), f: o.f }); }
  function rauch(x, y, r, n, o) { o = o || {}; for (let i = 0; i < n; i++) neu({ k: 2, x: x + zuf(-r, r) * 0.5, y: y + zuf(-r, r) * 0.5, vx: zuf(-26, 26) * (o.w || 1), vy: zuf(-48, -10), d: zuf(0.6, 1.25), r: r * zuf(0.6, 1.1), a: o.a || 0.55, dr: zuf(-1, 1) }); }
  function scherben(x, y, fs, n, kraft, gr, o) { o = o || {}; if (E.ruhig) n = Math.ceil(n * 0.5); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = kraft * zuf(0.4, 1.1), e = []; const m = o.rund ? 0 : 3 + (Math.random() * 3 | 0); for (let q = 0; q < m; q++) { const w = q * TAU / m + zuf(-0.3, 0.3); e.push(Math.cos(w) * zuf(0.6, 1), Math.sin(w) * zuf(0.6, 1)); } neu({ k: 3, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - kraft * 0.55, f: fs[i % fs.length], d: zuf(0.5, 0.95), r: gr * zuf(0.55, 1.15), dr: zuf(-11, 11), ro: Math.random() * TAU, e, g: 1250 }); } }
  function ring(x, y, r, f, o) { o = o || {}; neu({ k: 4, x, y, vx: 0, vy: 0, d: o.d || 0.42, r, f, b: o.b || 7, r0: o.r0 || 0 }); }
  function blitz(x, y, r, f, d) { neu({ k: 5, x, y, vx: 0, vy: 0, d: d || 0.3, r, f, ro: zuf(0, 1.5), dr: zuf(-3, 3) }); }
  /* Zielkreis: zieht sich um das Landefeld zusammen, darunter wächst der Schatten */
  function zielkreis(x, y, r, f, d) { neu({ k: 10, x, y, vx: 0, vy: 0, d: d || 0.5, r, f }); }
  function licht(x, y, r, f, d) { neu({ k: 6, x, y, vx: 0, vy: 0, d: d || 0.35, r, f }); }
  function text(x, y, t, f, g, o) { o = o || {}; return neu({ k: 7, x, y, vx: 0, vy: o.vy == null ? -46 : o.vy, d: o.d || 0.95, t, f, r: g, ro: o.ro || 0 }); }
  function zacken(x1, y1, x2, y2, f, d) { const p = [], n = 9; for (let i = 0; i <= n; i++) { const t = i / n, q = i && i < n ? zuf(-1, 1) * 15 : 0, l = Math.hypot(x2 - x1, y2 - y1) || 1; p.push(x1 + (x2 - x1) * t - (y2 - y1) / l * q, y1 + (y2 - y1) * t + (x2 - x1) / l * q); } neu({ k: 8, x: x1, y: y1, vx: 0, vy: 0, d: d || 0.3, p, f }); }
  function konfetti(x, y, n, w, kraft) { const fs = ['#e23b3f', '#f7b51c', '#2fa866', '#3b7fe0', '#a350c9', '#fbeed3']; for (let i = 0; i < n; i++) { const a = (w == null ? -Math.PI / 2 : w) + zuf(-0.8, 0.8), v = (kraft || 700) * zuf(0.35, 1.1); neu({ k: 9, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, f: fs[i % 6], d: zuf(1.5, 3), r: zuf(4, 8), ro: Math.random() * TAU, dr: zuf(-9, 9), g: 480 }); } }
  /** Etwas fliegt von A nach B. bild: Leinwand oder null, spur: Farbe der Leuchtspur */
  function flug(o) { o.t = -(o.warte || 0); o.x = o.x1; o.y = o.y1; FL.push(o); return o; }

  function schritt(dt) {
    E.beben *= Math.pow(0.0018, dt); if (E.beben < 0.25) E.beben = 0; E.hell = Math.max(0, E.hell - dt * 2.8);
    let j = 0;
    for (let i = 0; i < T.length; i++) {
      const p = T[i]; p.l -= dt; if (p.l <= 0) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt; if (p.k === 0) { const q = Math.pow(0.12, dt); p.vx *= q; p.vy *= q; } else if (p.k === 9) { p.vx *= Math.pow(0.28, dt); p.vy = Math.min(p.vy, 170); }
      if (p.dr) p.ro = (p.ro || 0) + p.dr * dt;
      T[j++] = p;
    }
    T.length = j; fliege(dt);
  }
  /** Bewegt nur, was fliegt. sprung: beim Vorholen einer Runde, eigenständige Flüge wie die Zielbildchen behalten ihr Tempo */
  function fliege(dt, sprung) {
    for (let i = FL.length - 1; i >= 0; i--) {
      const o = FL[i]; if (!o || (sprung && o.eigen)) continue; o.t += dt * 1000; if (o.t < 0) continue;
      const t = Math.min(1, o.t / o.d), s = o.ease ? o.ease(t) : t;
      const mx = (o.x1 + o.x2) / 2 + (o.bx || 0), my = (o.y1 + o.y2) / 2 + (o.by || 0);
      const vx = o.x, vy = o.y;
      o.x = (1 - s) * (1 - s) * o.x1 + 2 * s * (1 - s) * mx + s * s * o.x2; o.y = (1 - s) * (1 - s) * o.y1 + 2 * s * (1 - s) * my + s * s * o.y2;
      o.wi = Math.atan2(o.y - vy, o.x - vx); o.s = s;
      if (o.spur && !E.ruhig) { const n = o.dicht || 2; for (let q = 0; q < n; q++) neu({ k: 1, x: vx + (o.x - vx) * q / n, y: vy + (o.y - vy) * q / n, vx: zuf(-16, 16), vy: zuf(-16, 16), d: zuf(0.16, 0.36), r: (o.spurr || 12) * zuf(0.6, 1), f: o.spur }); if (o.funkt && Math.random() < 0.8) funken(o.x, o.y, o.spur, 1, 130, { g: 300 }); }
      if (t >= 1) { FL.splice(i, 1); if (o.fertig) o.fertig(); }
    }
  }
  const FEUER = ['#fff3b0', '#ffc93c', '#ff8a2a', '#ff4d1f', '#8f2030'];
  function male(c) {
    // erst Rauch und Scherben, dann alles Leuchtende
    for (const p of T) {
      const t = p.l / p.d;
      if (p.k === 2) { const r = p.r * (1.9 - t); c.globalAlpha = p.a * t; c.drawImage(RAUCH, p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.k === 10) {
        const q = 1 - t, r = p.r * (1.9 - 1.15 * q * q); c.globalAlpha = 0.5 * q; c.fillStyle = '#160c28'; c.beginPath(); c.ellipse(p.x, p.y + p.r * 0.34, p.r * (0.25 + 0.5 * q), p.r * (0.1 + 0.2 * q), 0, 0, TAU); c.fill();
        c.globalAlpha = Math.min(1, q * 3); c.lineCap = 'round'; for (const [b, f] of [[8, '#1f1235'], [4.5, p.f]]) { c.strokeStyle = f; c.lineWidth = b; for (let a = 0; a < 4; a++) { const w = a * Math.PI / 2 + q * 1.6; c.beginPath(); c.arc(p.x, p.y, r, w, w + 0.85); c.stroke(); } }
      }
      else if (p.k === 3 || p.k === 9) {
        c.globalAlpha = Math.min(1, t * 3); c.save(); c.translate(p.x, p.y); c.rotate(p.ro);
        if (p.k === 9) { c.scale(1, Math.cos(p.ro * 2.3)); c.fillStyle = p.f; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); }
        else { c.beginPath(); if (p.e.length) for (let q = 0; q < p.e.length; q += 2) c.lineTo(p.e[q] * p.r, p.e[q + 1] * p.r); else c.arc(0, 0, p.r * 0.7, 0, TAU); c.closePath(); c.strokeStyle = '#1f1235'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = p.f; c.fill(); }
        c.restore();
      }
    }
    c.globalCompositeOperation = 'lighter';
    for (const p of T) {
      const t = p.l / p.d;
      if (p.k === 0) { c.globalAlpha = Math.min(1, t * 1.8); c.strokeStyle = p.f; c.lineWidth = p.b * (0.4 + t * 0.6); c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); c.stroke(); }
      else if (p.k === 1) { const f = p.f || FEUER[Math.min(4, (1 - t) * 5 | 0)], r = p.r * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, t + 0.12))); c.globalAlpha = Math.min(1, t * 1.7) * 0.85; c.drawImage(schein(f), p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.k === 4) { const s = 1 - t * t, r = p.r0 + (p.r - p.r0) * s; c.globalAlpha = t; c.strokeStyle = p.f; c.lineWidth = p.b * t + 0.5; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); }
      else if (p.k === 5) { const r = p.r * Math.sin(Math.PI * Math.pow(1 - t, 0.6)); c.globalAlpha = Math.min(1, t * 2); c.fillStyle = p.f; c.save(); c.translate(p.x, p.y); c.rotate(p.ro); c.beginPath(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, l = q % 2 ? r * 0.13 : r; c.lineTo(Math.cos(a) * l, Math.sin(a) * l); } c.fill(); c.restore(); }
      else if (p.k === 6) { c.globalAlpha = t * 0.9; c.drawImage(schein(p.f), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      else if (p.k === 8) { c.globalAlpha = t; for (const [b, f] of [[9, p.f], [3, '#ffffff']]) { c.strokeStyle = f; c.lineWidth = b * t; c.lineJoin = 'round'; c.beginPath(); for (let q = 0; q < p.p.length; q += 2) c.lineTo(p.p[q], p.p[q + 1]); c.stroke(); } }
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    for (const o of FL) {
      if (o.t < 0) continue;
      const g = (o.g1 || o.g) + ((o.g2 || o.g) - (o.g1 || o.g)) * o.s, hop = o.hop ? 1 + Math.sin(o.s * Math.PI) * o.hop : 1;
      if (o.bild) { c.save(); c.translate(o.x, o.y); if (o.dreh) c.rotate(o.dreh === true ? o.wi + Math.PI / 2 : o.s * o.dreh); const w = o.bild.width * g / o.bg * hop; c.drawImage(o.bild, -w / 2, -w / 2, w, w); c.restore(); }
      else { c.globalCompositeOperation = 'lighter'; c.drawImage(schein(o.spur || '#ffc93c'), o.x - g, o.y - g, g * 2, g * 2); c.drawImage(schein('#ffffff'), o.x - g / 2, o.y - g / 2, g, g); c.globalCompositeOperation = 'source-over'; }
    }
    for (const p of T) if (p.k === 7) {
      const t = 1 - p.l / p.d, s = t < 0.16 ? 0.3 + t / 0.16 * 0.95 : 1.25 - Math.min(0.25, (t - 0.16) * 2); c.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      c.save(); c.translate(p.x, p.y); c.rotate(p.ro); c.scale(s, s); c.font = `400 ${p.r}px "Bowlby One","Arial Black",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#1f1235'; c.lineWidth = p.r * 0.3; c.strokeText(p.t, 0, p.r * 0.09); c.fillStyle = p.f; c.fillText(p.t, 0, 0); c.restore();
    }
    c.globalAlpha = 1;
  }
  function leeren() { T.length = 0; FL.length = 0; E.beben = 0; E.hell = 0; }
  M.Effekte = Object.assign(E, { funken, flammen, rauch, scherben, ring, zielkreis, blitz, licht, text, zacken, konfetti, flug, fliege, schritt, male, schein, leeren, ruettel: (n) => { E.beben = Math.max(E.beben, E.ruhig ? n * 0.2 : n); }, aufblitzen: (a, f) => { E.hell = E.ruhig ? a * 0.3 : a; E.hellf = f || '#fff'; }, zahl: () => T.length + FL.length, zuf });
})();
