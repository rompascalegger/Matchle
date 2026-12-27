/* Matchle – Siegfeier: Raketen, Funken und Konfetti auf einer eigenen Leinwand vor der Siegkarte.
   Die Schleife läuft nur, solange etwas fliegt. */
(function () {
  'use strict';
  const M = self.Matchle, TAU = Math.PI * 2, zuf = (a, b) => a + Math.random() * (b - a);
  const BUNT = ['#e23b3f', '#f7b51c', '#2fa866', '#3b7fe0', '#a350c9', '#ff5fa2', '#fbeed3'];
  let el = null, c = null, li = [], uhr = [], an = false, letzt = 0, B = 0, H = 0, ruhig = false;
  function bereit() {
    if (!el) { el = document.createElement('canvas'); el.id = 'feier'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); c = el.getContext('2d'); }
    const d = Math.min(2, devicePixelRatio || 1); if (B !== innerWidth || H !== innerHeight || el.width !== Math.round(innerWidth * d)) { B = innerWidth; H = innerHeight; el.width = Math.round(B * d); el.height = Math.round(H * d); } c.setTransform(d, 0, 0, d, 0, 0);
    el.style.display = 'block'; if (!an) { an = true; letzt = performance.now(); requestAnimationFrame(bild); }
  }
  const spaeter = (ms, f) => { uhr.push({ t: ms / 1000, f }); };
  // Funkenkugel: leuchtende Striche, die langsam fallen und am Schluss glitzern
  function stoss(x, y, farbe, n, kraft) { if (ruhig) n = Math.ceil(n / 4); bereit(); li.push({ k: 'l', x, y, d: 0.45, l: 0.45, r: (kraft || 300) * 0.55, f: farbe }); for (let i = 0; i < n; i++) { const a = i / n * TAU + zuf(-0.1, 0.1), v = (kraft || 300) * zuf(0.45, 1); li.push({ k: 'f', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d: zuf(0.7, 1.4), l: 0, f: i % 4 ? farbe : '#fffbe6', b: zuf(2, 4), g: 210 }); } }
  function rakete(farbe, warte) {
    if (ruhig) return; bereit(); const x = zuf(0.08, 0.92) * B, ziel = zuf(0.1, 0.42) * H;
    spaeter(warte || 0, () => { li.push({ k: 'r', x, y: H + 10, vx: zuf(-30, 30), vy: -Math.sqrt(2 * 520 * (H - ziel)), g: 520, d: 9, l: 0, f: farbe, ziel }); });
  }
  // Konfetti regnet von oben oder schiesst aus den unteren Ecken
  function konfetti(n, farben, kanone) {
    if (ruhig) n = Math.ceil(n / 5); bereit(); const f = farben || BUNT;
    for (let i = 0; i < n; i++) { const links = i % 2, a = links ? zuf(-1.35, -0.75) : zuf(-2.4, -1.8), v = Math.min(1250, H * 1.35) * zuf(0.55, 1.1); li.push(Object.assign({ k: 'k', d: zuf(2.6, 4.6), l: 0, f: f[i % f.length], r: zuf(4, 8.5), ro: zuf(0, TAU), dr: zuf(-8, 8), kipp: zuf(0, TAU), g: 420 }, kanone ? { x: links ? -8 : B + 8, y: H * 0.94, vx: Math.cos(a) * v, vy: Math.sin(a) * v } : { x: zuf(0, B), y: zuf(-H * 0.7, -12), vx: zuf(-30, 30), vy: zuf(60, 160) })); }
  }
  function takt(dt) {
    for (const u of uhr.slice()) { u.t -= dt; if (u.t <= 0) { uhr.splice(uhr.indexOf(u), 1); u.f(); } }
    const neu = [];
    for (const p of li) {
      if (p.k === 'l') { p.l -= dt; if (p.l > 0) neu.push(p); continue; }
      p.l += dt; if (p.l >= p.d || p.y > H + 40) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'f') { const q = Math.pow(0.16, dt); p.vx *= q; p.vy *= q; }
      if (p.k === 'k') { p.vx *= Math.pow(0.35, dt); p.vy = Math.min(p.vy, 210); p.ro += p.dr * dt; p.kipp += dt * 7; p.x += Math.sin(p.kipp * 0.6) * 26 * dt; }
      if (p.k === 'r') { for (let i = 0; i < 2; i++) neu.push({ k: 'f', x: p.x + zuf(-2, 2), y: p.y + zuf(0, 12), vx: zuf(-18, 18), vy: zuf(20, 90), d: zuf(0.2, 0.5), l: 0, f: i ? '#ffb347' : '#fff0b0', b: 2.4, g: 60 }); if (p.y <= p.ziel || p.vy > -40) { spaeter(0, () => { stoss(p.x, p.y, p.f, 44, Math.min(420, H * 0.42)); if (M.Ton) M.Ton.spiel('platz'); }); continue; } }
      neu.push(p);
    }
    li = neu;
  }
  function male() {
    c.clearRect(0, 0, B, H);
    for (const p of li) if (p.k === 'k') { c.save(); c.globalAlpha = Math.min(1, (p.d - p.l) * 2); c.translate(p.x, p.y); c.rotate(p.ro); c.scale(1, Math.cos(p.kipp)); c.fillStyle = p.f; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); c.restore(); }
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const p of li) {
      if (p.k === 'l') { const t = p.l / p.d, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, p.f + 'cc'); g.addColorStop(1, p.f + '00'); c.globalAlpha = t * 0.6; // Randfarbe gleich, nur durchsichtig: sonst grauer Schleier
        c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      else if (p.k === 'f') { const t = 1 - p.l / p.d; c.globalAlpha = Math.min(1, t * 1.6) * (t < 0.35 ? zuf(0.3, 1) : 1); c.strokeStyle = p.f; c.lineWidth = p.b * (0.4 + t * 0.6); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); c.stroke(); }
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  function bild(t) { if (!an) return; const dt = Math.min(0.05, Math.max(0, (t - letzt) / 1000)); letzt = t; takt(dt); male(); if (li.length || uhr.length) requestAnimationFrame(bild); else stopp(); }
  function stopp() { an = false; li = []; uhr = []; if (el) { el.style.display = 'none'; c.clearRect(0, 0, B, H); } }
  M.Feier = { stoss, rakete, konfetti, stopp, ruhe: (v) => { ruhig = v; }, _test: { takt, male, zahl: () => li.length } };
})();
