/* Matchle – Orchester.
   Alles entsteht beim Laden im Browser, es gibt keine Klangdateien:
   1. Werkstatt  baut in einem Worker aus Obertönen, Formanten und Eigenschwingungen die Klänge aller Instrumente
   2. Saal       Entfernung, Raumhall (Faltung) und Mischpult, alles in der Mitte
   3. Noten      fünf eigene Stücke, Melodie und Harmonie
   4. Kapelle    setzt daraus Takt für Takt den Orchestersatz, immer gleich laut */
(function () {
  'use strict';
  const M = self.Matchle = self.Matchle || {};

  // ---------- 1. Werkstatt (läuft im Worker, darum ohne Zugriff nach aussen) ----------
  function werkstatt(gib) {
    const TAU = Math.PI * 2, N = 2048, SIN = new Float32Array(N + 1); for (let i = 0; i <= N; i++) SIN[i] = Math.sin(i * TAU / N);
    let z = 20240607; const rnd = () => { z = (Math.imul(z, 1664525) + 1013904223) | 0; return (z >>> 0) / 4294967296; }, zuf = (a, b) => a + rnd() * (b - a);
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12), sin = (p) => SIN[((p - Math.floor(p)) * N) | 0];
    const res = (f, c, b) => 1 / (1 + ((f - c) / b) ** 2), dach = (f, g) => 1 / (1 + (f / g) ** 4);
    // Eine Schwingung als Tabelle: Stärke jedes Obertons aus der Funktion sp(Nummer, Frequenz)
    function welle(f0, sr, sp) {
      const o = new Float32Array(N + 1), H = Math.min(160, Math.floor(sr * 0.45 / f0));
      for (let h = 1; h <= H; h++) { const a = sp(h, h * f0); if (a < 2e-4) continue; const p = (rnd() * N) | 0; for (let i = 0; i < N; i++) o[i] += a * SIN[(i * h + p) & 2047]; }
      o[N] = o[0]; return o;
    }
    /* Gehaltener Ton. Jeder Spieler hat eigene Stimmung und eigenes Vibrato. Alle Schwingungen gehen in der
       Schleife genau auf, darum klickt und schwebt am Übergang nichts. */
    function halte(m, o) {
      const sr = o.sr || 44100, len = o.len || 1.5, vor = 0.5, f0 = hz(m), n = Math.round((vor + len) * sr), d = new Float32Array(n), la = Math.round(vor * sr), S = o.n || 1, tab = [];
      for (let q = 0; q < Math.min(3, S); q++) tab.push(welle(f0, sr, o.sp(f0)));
      const mitte = Math.round(f0 * len) / len;
      for (let p = 0; p < S; p++) {
        const w = tab[p % tab.length], cent = S > 1 ? ((p + 0.5) / S * 2 - 1) * o.breit + zuf(-2, 2) : 0, f = Math.round(f0 * Math.pow(2, cent / 1200) * len) / len;
        const vr = Math.max(1, Math.round((o.vib[0] + zuf(-0.5, 0.5)) * len)) / len, I = f * (Math.pow(2, o.vib[1] * zuf(0.75, 1.25) / 1200) - 1) / (TAU * vr), vp = rnd(), p0 = rnd(), am = (o.am || 0.05), ar = Math.max(1, Math.round(zuf(0.8, 2.4) * len)) / len, ap = rnd(), g = 1 / Math.sqrt(S), tr = o.trem ? Math.round(zuf(10.5, 13.5) * len) / len : 0, tp = rnd(), spaet = o.spaet ? 1 : 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr, tief = spaet ? Math.min(1, Math.max(0, (t - 0.12) / 0.34)) : 1, v = sin(vr * t + vp); let ph = f * t + p0 + I * tief * v; ph -= Math.floor(ph);
          const x = ph * N, k = x | 0, y = w[k] + (w[k + 1] - w[k]) * (x - k); let a = 1 + am * (o.spaet ? v * tief : sin(ar * t + ap));
          if (tr) { const q = Math.abs(sin((tr * t + tp) / 2)); a *= 0.3 + 0.9 * q; } d[i] += y * a * g;
        }
      }
      // Bogen und Atem: gefiltertes Rauschen, am Einsatz stärker
      let spitze = 0; for (let i = 0; i < n; i++) spitze += d[i] * d[i]; spitze = Math.sqrt(spitze / n) || 1; for (let i = 0; i < n; i++) d[i] /= spitze;
      if (o.rausch) {
        const r = new Float32Array(n), fc = Math.min(sr * 0.4, o.rf ? o.rf(f0) : 3200), q = 0.9, w0 = TAU * fc / sr, al = Math.sin(w0) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < n; i++) { const x = rnd() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; r[i] = y; }
        const X = Math.round(0.3 * sr); for (let i = 0; i < X; i++) { const t = i / X; r[n - X + i] = r[n - X + i] * Math.cos(t * TAU / 4) + r[la - X + i] * Math.sin(t * TAU / 4); }
        for (let i = 0; i < n; i++) d[i] += r[i] * o.rausch * (1 + 3.2 * Math.exp(-i / sr / 0.045));
      }
      return { f: mitte, sr, la, lb: n, d };
    }
    // Abklingende Eigenschwingungen: [Verhältnis, Stärke, Nachklang in Sekunden]
    function moden(f0, sr, dauer, li, d) {
      const n = Math.round(dauer * sr); d = d || new Float32Array(n);
      for (const [v, a, t60] of li) { const f = f0 * v; if (f > sr * 0.45 || a < 1e-4) continue; const r = Math.exp(-6.9 / (t60 * sr)), w = TAU * f / sr, c = 2 * Math.cos(w) * r, rr = r * r, ph = rnd() * 0.6; let y1 = a * Math.sin(ph - w), y2 = a * Math.sin(ph - 2 * w); for (let i = 0; i < n; i++) { const y = c * y1 - rr * y2; d[i] += y; y2 = y1; y1 = y; } }
      return d;
    }
    function rausche(d, sr, ab, dauer, tief, hoch, a, form) { let l = 0, h = 0; const kt = 1 - Math.exp(-TAU * tief / sr), kh = 1 - Math.exp(-TAU * hoch / sr), n = Math.min(d.length, Math.round((ab + dauer * 5) * sr)); for (let i = Math.round(ab * sr); i < n; i++) { const x = rnd() * 2 - 1; h += kh * (x - h); l += kt * (h - l); const t = i / sr - ab; d[i] += (h - l) * a * (form ? form(t) : Math.exp(-t / dauer)); } }
    function gezupft(m, o) {
      const sr = 44100, f0 = hz(m), li = [], S = o.n || 1, d = new Float32Array(Math.round(o.dauer * sr)), H = Math.min(o.H || 36, Math.floor(17000 / f0));
      for (let p = 0; p < S; p++) { const f = Math.pow(2, zuf(-1, 1) * (S > 1 ? 6 : 0) / 1200); for (let h = 1; h <= H; h++) li.push([f * h * Math.sqrt(1 + 0.00009 * h * h), Math.abs(Math.sin(Math.PI * h * o.ort)) / Math.pow(h, o.weich) * o.koerper(h * f0) / S, o.klang * Math.pow(220 / f0, 0.35) / (1 + o.daempf * h)]); }
      moden(f0, sr, o.dauer, li, d); rausche(d, sr, 0, 0.012, 300, 3500, o.finger); return fertig({ f: f0, sr, d }, 1);
    }
    function fertig(s, hoch) { const d = s.d, n = d.length; let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i])); const g = (hoch || 1) / (p || 1), e = Math.min(n, Math.round(0.03 * s.sr)); for (let i = 0; i < n; i++) d[i] *= g; if (!s.lb) for (let i = 0; i < e; i++) d[n - 1 - i] *= i / e; const a = s.lb ? 0 : Math.min(n, 40); for (let i = 0; i < a; i++) d[i] *= i / a; return s; }
    const laut = (s) => { for (let i = 0; i < s.d.length; i++) s.d[i] *= 0.28; return s; };

    // Gehörte Stärke (Gewichtung nach BS.1770): bei gehaltenen Tönen die mittlere Leistung, bei abklingenden die ganze Energie
    function kraft(s) { const d = s.d, sr = s.sr, k = 1 - Math.exp(-TAU * 1500 / sr), q = 1 - Math.exp(-TAU * 60 / sr), von = s.la || 0, n = d.length; let l = 0, h = 0, e = 0; for (let i = von; i < n; i++) { const x = d[i]; l += k * (x - l); h += q * (x - h); const y = x - h + (x - l) * 0.58; e += y * y; } return s.lb ? e / (n - von) : e / sr; }
    const geige = () => (h, f) => Math.pow(h, -1.02) * (0.34 + 1.1 * res(f, 290, 60) + 0.9 * res(f, 480, 110) + 0.6 * res(f, 1000, 320) + 0.8 * res(f, 2700, 900)) * dach(f, 6800);
    const bratsche = () => (h, f) => Math.pow(h, -1) * (0.36 + res(f, 225, 50) + 0.9 * res(f, 400, 110) + 0.7 * res(f, 750, 250) + 0.45 * res(f, 1900, 700)) * dach(f, 5000);
    const cello = () => (h, f) => Math.pow(h, -0.95) * (0.36 + 0.9 * res(f, 110, 34) + 0.9 * res(f, 210, 60) + 0.8 * res(f, 420, 150) + 0.5 * res(f, 950, 350) + 0.35 * res(f, 2100, 700)) * dach(f, 4200);
    const bass = () => (h, f) => Math.pow(h, -0.9) * (0.36 + 0.9 * res(f, 68, 22) + 0.9 * res(f, 120, 40) + 0.7 * res(f, 260, 100) + 0.4 * res(f, 720, 280)) * dach(f, 2500);
    const PLAN = [
      ['violine', [55, 60, 65, 70, 75, 80, 86, 92], (m) => laut(halte(m, { n: 8, breit: 13, len: 2.4, vib: [5.6, 13], sp: geige, rausch: 0.05, rf: () => 4200 }))],
      ['viola', [48, 53, 58, 63, 68, 74], (m) => laut(halte(m, { n: 6, breit: 12, len: 2.4, vib: [5.3, 12], sp: bratsche, rausch: 0.05, rf: () => 3000 }))],
      ['cello', [36, 41, 46, 51, 56, 62, 67], (m) => laut(halte(m, { n: 5, breit: 10, len: 2.4, sr: 32000, vib: [5, 11], sp: cello, rausch: 0.045, rf: () => 2200 }))],
      ['bass', [28, 33, 38, 43, 48, 55], (m) => laut(halte(m, { n: 4, breit: 8, len: 3, sr: 16000, vib: [4.4, 6], sp: bass, rausch: 0.04, rf: () => 1400 }))],
      ['tremolo', [43, 48, 53, 58, 63, 68, 74, 80, 86], (m) => laut(halte(m, { n: 9, breit: 13, len: 1.8, trem: 1, vib: [5, 6], sp: m < 56 ? cello : m < 66 ? bratsche : geige, rausch: 0.1, rf: () => 3600 }))],
      ['floete', [60, 65, 70, 75, 80, 86, 92, 97], (m) => laut(halte(m, { vib: [5.1, 11], am: 0.13, spaet: 1, sp: (f0) => { const w = Math.max(0, 1 - (f0 - 260) / 500); return (h, f) => (h === 1 ? 1 : (0.34 + 0.5 * w) * Math.exp(-(h - 2) * 0.95)) * dach(f, 7000); }, rausch: 0.09, rf: (f) => f * 2.2 }))],
      ['oboe', [58, 63, 68, 73, 78, 84, 90], (m) => laut(halte(m, { vib: [5.3, 9], am: 0.07, spaet: 1, sp: () => (h, f) => Math.pow(h, -0.62) * (0.2 + 1.6 * res(f, 1080, 360) + 0.85 * res(f, 2900, 700)) * dach(f, 6500), rausch: 0.018 }))],
      ['klarinette', [50, 55, 60, 65, 70, 76, 82, 88], (m) => laut(halte(m, { vib: [4.4, 2.5], am: 0.03, spaet: 1, sp: (f0) => { const g = Math.min(0.6, Math.max(0.05, (f0 - 330) / 900)); return (h, f) => (h % 2 ? 1 : g) * Math.pow(h, -0.86) * (0.42 + 0.7 * res(f, 1500, 800)) * dach(f, 5200); }, rausch: 0.02 }))],
      ['fagott', [34, 39, 44, 49, 54, 60, 66], (m) => laut(halte(m, { sr: 32000, vib: [4.9, 6], am: 0.05, spaet: 1, sp: () => (h, f) => Math.pow(h, -0.7) * (0.15 + 1.9 * res(f, 480, 170) + 0.6 * res(f, 1180, 330)) * dach(f, 3800), rausch: 0.015 }))],
      ['horn', [41, 46, 51, 56, 61, 66, 72, 77], (m) => laut(halte(m, { n: 3, breit: 7, sr: 32000, vib: [4.6, 2.5], am: 0.03, sp: () => (h, f) => Math.exp(-h * 0.24) * (0.35 + 1.4 * res(f, 430, 280)) * dach(f, 3000), rausch: 0.012, rf: () => 1500 }))],
      ['trompete', [55, 60, 65, 70, 75, 81, 86], (m) => laut(halte(m, { n: 2, breit: 5, vib: [5.2, 4], am: 0.04, sp: () => (h, f) => Math.pow(h, -0.4) * (0.3 + 1.25 * res(f, 1250, 700) + 0.55 * res(f, 2700, 950)) * dach(f, 6800), rausch: 0.012 }))],
      ['posaune', [36, 41, 46, 51, 56, 62, 67], (m) => laut(halte(m, { n: 3, breit: 6, sr: 32000, vib: [4.6, 3], am: 0.03, sp: () => (h, f) => Math.pow(h, -0.5) * (0.28 + 1.25 * res(f, 520, 300) + 0.5 * res(f, 1500, 650)) * dach(f, 4200), rausch: 0.012, rf: () => 1500 }))],
      ['pizz', [36, 41, 46, 51, 56, 61, 66, 71, 76, 81, 87], (m) => gezupft(m, { n: 3, dauer: 1.15, ort: 0.17, weich: 0.85, klang: 0.95, daempf: 0.3, finger: 0.25, H: 24, koerper: (f) => (0.4 + res(f, 230, 90) + 0.8 * res(f, 480, 160) + 0.4 * res(f, 1100, 400)) * dach(f, 4200) })],
      ['harfe', [36, 43, 50, 57, 62, 67, 72, 77, 82, 88, 94], (m) => gezupft(m, { dauer: 2.4, ort: 0.36, weich: 1.25, klang: 3, daempf: 0.13, finger: 0.12, H: 28, koerper: (f) => (0.5 + 0.8 * res(f, 260, 120) + 0.4 * res(f, 800, 400)) * dach(f, 6000) })],
      ['glocken', [72, 79, 86, 93, 100], (m) => fertig({ f: hz(m), sr: 44100, d: (() => { const d = moden(hz(m), 44100, 1.7, [[1, 1, 1.9], [2.756, 0.5, 0.9], [5.404, 0.28, 0.4], [8.93, 0.12, 0.2]]); rausche(d, 44100, 0, 0.004, 2500, 12000, 0.5); return d; })() })],
      ['celesta', [60, 67, 74, 81, 88, 95], (m) => fertig({ f: hz(m), sr: 44100, d: (() => { const d = moden(hz(m), 44100, 1.6, [[1, 1, 1.7], [2, 0.16, 1.1], [4, 0.2, 0.5], [7.6, 0.07, 0.16]]); rausche(d, 44100, 0, 0.006, 400, 2500, 0.3); return d; })() })],
      ['pauke', [38, 43, 48], (m) => { const sr = 32000, d = moden(hz(m), sr, 1.9, [[1, 1, 2.1], [1.504, 0.62, 1.5], [1.742, 0.25, 0.8], [2, 0.4, 1.1], [2.245, 0.16, 0.6], [2.494, 0.2, 0.7], [0.62, 0.35, 0.22]]); rausche(d, sr, 0, 0.022, 60, 900, 2.2); return fertig({ f: hz(m), sr, d }); }],
      ['trommel', [36], () => { const sr = 22050, d = new Float32Array(sr * 1.7 | 0); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (44 + 34 * Math.exp(-t / 0.05)) / sr; d[i] = Math.sin(TAU * p) * Math.exp(-t / 0.36) + 0.4 * Math.sin(TAU * p * 1.59) * Math.exp(-t / 0.16); } rausche(d, sr, 0, 0.03, 50, 500, 2.6); return fertig({ f: hz(36), sr, d }); }],
      ['becken', [60], () => { const sr = 44100, li = []; for (let q = 0; q < 110; q++) { const f = 320 * Math.pow(2, zuf(0, 5.3)); li.push([f, zuf(0.3, 1) * 0.03 * (f > 7000 ? 0.7 : 1), zuf(1.3, 3.6) * Math.pow(1500 / Math.max(1500, f), 0.35)]); } const d = moden(1, sr, 2.9, li); rausche(d, sr, 0, 0.6, 3000, 13000, 0.55); rausche(d, sr, 0, 0.05, 900, 9000, 0.9); return fertig({ f: hz(60), sr, d }); }],
      ['schnarre', [60], () => { const sr = 44100, d = moden(1, sr, 0.42, [[186, 0.8, 0.16], [331, 0.4, 0.1], [512, 0.2, 0.07]]); rausche(d, sr, 0, 0.062, 1400, 8500, 1.5); return fertig({ f: hz(60), sr, d }); }],
      ['triangel', [60], () => fertig({ f: hz(60), sr: 44100, d: moden(1, 44100, 2.2, [[1680, 0.4, 2.6], [2790, 0.6, 2.2], [4420, 1, 2], [5310, 0.7, 1.6], [7260, 0.6, 1.2], [9400, 0.4, 0.8], [11800, 0.25, 0.5]]) })],
      ['tamburin', [60], () => { const sr = 44100, li = []; for (let q = 0; q < 22; q++) li.push([zuf(5200, 13500), zuf(0.02, 0.07), zuf(0.12, 0.4)]); const d = moden(1, sr, 0.45, li); rausche(d, sr, 0, 0.03, 4500, 14000, 0.8); rausche(d, sr, 0.028, 0.035, 5000, 14000, 0.4); rausche(d, sr, 0, 0.012, 200, 900, 0.5); return fertig({ f: hz(60), sr, d }); }],
      // die Zündholzschachtel: zwanzig Hölzchen klappern im Karton
      ['schachtel', [60], () => { const sr = 44100, d = moden(1, sr, 0.24, [[430, 0.3, 0.06], [910, 0.24, 0.04]]); for (let q = 0; q < 20; q++) { const t = Math.pow(rnd(), 1.4) * 0.09; rausche(d, sr, t, 0.0035, 1500, 6500, zuf(0.4, 1.2)); } return fertig({ f: hz(60), sr, d }); }],
      ['klotz', [60], () => { const sr = 44100, d = moden(1, sr, 0.24, [[880, 1, 0.09], [1420, 0.5, 0.06], [2350, 0.2, 0.03]]); rausche(d, sr, 0, 0.003, 800, 5000, 0.6); return fertig({ f: hz(60), sr, d }); }],
    ];
    const anzahl = PLAN.reduce((s, p) => s + p[1].length, 0); let k = 0;
    const schritte = []; for (const [name, wurzeln, bau] of PLAN) for (const m of wurzeln) schritte.push(() => { const s = bau(m); s.e = kraft(s); gib(name, m, s, ++k, anzahl); });
    return schritte;
  }

  const KLANG = {};           // name → [{ m, f, sr, la, lb, d }…]
  let laufnr = 0, stand = 0, wartet = [], laden = null;
  function nimm(name, m, s) { (KLANG[name] = KLANG[name] || []).push(Object.assign(s, { m })); }
  /** Baut alle Klänge, im Hintergrund wenn möglich. Gibt ein Versprechen zurück. */
  function lade() {
    if (laden) return laden;
    laden = new Promise((ok) => {
      const haupt = () => { let e = null; const s = werkstatt((n, m, k, i, a) => { nimm(n, m, k); stand = i / a; if (i === a) e = 1; }); const los = () => { const t = performance.now(); while (s.length && performance.now() - t < 9) s.shift()(); if (e) ok(); else setTimeout(los, 12); }; los(); };
      try {
        const q = `const s=(${werkstatt.toString()})((n,m,k,i,a)=>postMessage([n,m,k,i,a],[k.d.buffer]));for(const f of s)f();`, u = URL.createObjectURL(new Blob([q], { type: 'text/javascript' })), w = new Worker(u);
        w.onmessage = ({ data: [n, m, k, i, a] }) => { nimm(n, m, k); stand = i / a; if (i === a) { w.terminate(); URL.revokeObjectURL(u); ok(); } };
        w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); w.terminate(); for (const k in KLANG) delete KLANG[k]; haupt(); };
      } catch (e) { haupt(); }
    }).then(() => { wartet.forEach((f) => f()); wartet = []; });
    return laden;
  }

  // ---------- 2. Saal ----------
  // Alle sitzen in der Mitte. Je Instrument: Anteil Hall, Pegel, Einsatz und Ausklang in Sekunden, Helligkeit (Grenzfrequenz bei voller Stärke)
  const PLATZ = {
    violine: [0.3, 0.62, 0.07, 0.11, 9000], violine2: [0.34, 0.5, 0.075, 0.11, 7500, 'violine'], viola: [0.34, 0.6, 0.08, 0.12, 6500], cello: [0.3, 0.72, 0.07, 0.12, 5500], bass: [0.28, 0.85, 0.06, 0.12, 3000], tremolo: [0.4, 0.5, 0.1, 0.12, 7000],
    floete: [0.4, 0.5, 0.045, 0.07, 9000], oboe: [0.4, 0.4, 0.035, 0.06, 8000], klarinette: [0.4, 0.5, 0.045, 0.07, 6500], fagott: [0.4, 0.55, 0.04, 0.07, 4500], horn: [0.52, 0.62, 0.06, 0.12, 3400], trompete: [0.46, 0.42, 0.03, 0.08, 7500], posaune: [0.48, 0.52, 0.04, 0.1, 4800],
    pizz: [0.3, 0.6, 0, 0, 0], harfe: [0.38, 0.55, 0, 0, 0], glocken: [0.5, 0.2, 0, 0, 0], celesta: [0.44, 0.36, 0, 0, 0], pauke: [0.46, 0.75, 0, 0, 0], trommel: [0.4, 0.8, 0, 0, 0], becken: [0.44, 0.4, 0, 0, 0], schnarre: [0.4, 0.3, 0, 0, 0], triangel: [0.5, 0.14, 0, 0, 0], tamburin: [0.42, 0.26, 0, 0, 0], schachtel: [0.2, 0.34, 0, 0, 0], klotz: [0.4, 0.24, 0, 0, 0],
  };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12), zuf = (a, b) => a + Math.random() * (b - a);
  // Konzertsaal als Impulsantwort: frühe Wandreflexionen, dann ein Nachhall, dessen Höhen schneller verklingen
  function saal(ac) {
    const sr = ac.sampleRate, n = Math.round(sr * 2.3), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); let l1 = 0, l2 = 0, hp = 0;
    for (let i = Math.round(0.018 * sr); i < n; i++) { const t = i / sr, g = 900 + 7600 * Math.exp(-t / 0.42), q = 1 - Math.exp(-6.283 * g / sr); l1 += q * (Math.random() * 2 - 1 - l1); l2 += q * (l1 - l2); hp += 0.012 * (l2 - hp); d[i] = (l2 - hp) * Math.exp(-t / 0.36) * Math.min(1, (t - 0.018) / 0.05) * 0.5; }
    for (let q = 0; q < 15; q++) { const t = 0.011 + 0.078 * Math.pow((q + Math.random()) / 15, 1.25), i = Math.round(t * sr); d[i] += (Math.random() < 0.5 ? -1 : 1) * 0.42 * Math.exp(-t / 0.045); d[i + 1] += d[i] * 0.4; }
    return b;
  }
  // Auf Handys etwas kleiner besetzt, und bei grossem Gedränge fallen die leisesten Stimmen weg
  const GRENZE_MUSIK = -14, GRENZE_STICH = -20;
  const klein = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) < 4, GRENZE = klein ? 110 : 240;
  /* Mischpult mit drei getrennten Wegen, damit nichts die Musik lauter oder leiser machen kann:
     musik  die Kapelle, mit fester Obergrenze
     stich  Orchestertöne zu Ereignissen, mit einer Obergrenze deutlich unter der Musik
     klang  Feuer, Holz und Glas, mit eigenem Kompressor und Begrenzer
     Am Schluss kappt eine Kennlinie nur einzelne Spitzen. Sie hat kein Gedächtnis und kann darum nichts pumpen lassen. */
  function pultbau(ac, ziel) {
    const k = (th, kn, ra, an, ab) => { const c = ac.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = kn; c.ratio.value = ra; c.attack.value = an; c.release.value = ab; return c; };
    // Obergrenze in Dezibel. Der Browser hebt hinter dem Kompressor von selbst an, das nimmt der Regler danach wieder weg
    const deckel = (th, ab) => { const c = k(th, 0, 20, 0.002, ab), g = ac.createGain(); g.gain.value = Math.pow(10, 0.6 * th * (1 - 1 / 20) / 20); c.connect(g); return [c, g]; };
    const [mEin, mAus] = deckel(GRENZE_MUSIK, 0.3), [sEin, sAus] = deckel(GRENZE_STICH, 0.2), musik = ac.createGain(), stich = ac.createGain(), klang = ac.createGain(), kom = k(-17, 14, 2.6, 0.012, 0.24), lim = k(-4, 0, 20, 0.001, 0.09), dazu = ac.createGain(), aus = ac.createWaveShaper(), n = 4096, kurve = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * 2, a = Math.abs(x); kurve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19)); }
    const halb = ac.createGain(); halb.gain.value = 0.5; aus.curve = kurve; dazu.gain.value = 0.86;
    mAus.connect(musik); sAus.connect(stich); klang.connect(kom); kom.connect(lim); lim.connect(dazu); for (const q of [musik, stich, dazu]) q.connect(halb); halb.connect(aus); aus.connect(ziel);
    return { musik, stich, klang, musikEin: mEin, stichEin: sEin, aus };
  }
  function klangVon(art, m) { const P = PLATZ[art], li = P && KLANG[P[5] || art]; if (!li || !li.length) return null; let s = li[0]; for (const q of li) if (Math.abs(q.m - m) < Math.abs(s.m - m)) s = q; return s; }
  // Wie viel gehörte Energie eine Note bringt, Hall eingerechnet
  function staerke(art, m, d, v) { const s = klangVon(art, m), P = PLATZ[art]; if (!s) return 0; const r = hz(m) / s.f, a = v * P[1] * (1 + P[0] * 0.35); return a * a * s.e * (s.lb ? 0.8 * (d + P[3]) : 1 / r); }
  /** Stellt das Orchester in einen AudioContext. ziel: wohin die Musik spielt, ziel2: wohin die Töne zu Ereignissen gehen */
  function baue(ac, ziel, ziel2) {
    ziel2 = ziel2 || ziel; const ohr = saal(ac);
    // Je ein Hall für Musik und Ereignisse, damit sich beide getrennt regeln lassen
    const reihe = (z) => { const g = ac.createGain(), d = ac.createGain(), h = ac.createConvolver(), l = ac.createGain(); h.normalize = true; h.buffer = ohr; l.gain.value = 1.5; g.gain.value = 0.71; d.connect(g); h.connect(l); l.connect(g); g.connect(z); return { g, dry: d, wet: h, p: {} }; };
    const musik = reihe(ziel), klang = reihe(ziel2), lager = {}, aktiv = new Set(); let zahl = 0;
    function pult(R, name) { let p = R.p[name]; if (p) return p; const [nass, pegel] = PLATZ[name], g = ac.createGain(), w = ac.createGain(); g.gain.value = pegel; w.gain.value = nass; g.connect(R.dry); g.connect(w); w.connect(R.wet); return (R.p[name] = g); }
    /* Eine Note. art: Instrument, m: Tonhöhe (Midi), t: Zeitpunkt, d: Dauer, v: Stärke 0 bis 1 (auch Klangfarbe), pegel: nur Lautstärke.
       Bei Gedränge fallen leise Geräusche weg, Musiknoten nie. */
    function note(art, m, t, d, v, R, pegel) {
      const P = PLATZ[art], s = klangVon(art, m), u = pegel || 1; R = R || klang; if (!s || v <= 0.003 || (R === klang && (zahl > GRENZE * 1.6 || (zahl > GRENZE && v < 0.55)))) return;
      const q = ac.createBufferSource(), g = ac.createGain(), an = P[2]; t = Math.max(t, ac.currentTime); lagerB(s); q.buffer = lager[s.id]; q.playbackRate.value = hz(m) / s.f; let ende;
      if (s.lb) {
        q.loop = true; q.loopStart = s.la / s.sr; q.loopEnd = s.lb / s.sr; const f = ac.createBiquadFilter(), voll = Math.min(ac.sampleRate * 0.45, P[4] * (0.22 + 0.78 * v) + hz(m)); f.type = 'lowpass'; f.Q.value = 0.4;
        const blech = art === 'trompete' || art === 'posaune' || art === 'horn'; if (blech) { f.frequency.setValueAtTime(voll * 0.35, t); f.frequency.linearRampToValueAtTime(voll * 1.15, t + 0.07); f.frequency.linearRampToValueAtTime(voll, t + 0.2); } else f.frequency.value = voll;
        const a = Math.min(an * (1.5 - v * 0.7), d * 0.4), x = g.gain, w = v * u; x.setValueAtTime(0, t); x.linearRampToValueAtTime(w * (blech ? 1.06 : 0.92), t + a); if (d > 0.75) { x.linearRampToValueAtTime(w, t + d * 0.5); x.linearRampToValueAtTime(w * 0.8, t + d); } else x.setValueAtTime(w * (blech ? 1.06 : 0.92), t + Math.max(a, d * 0.9)); x.setTargetAtTime(0, t + d, P[3]); ende = t + d + P[3] * 6;
        q.connect(f); f.connect(g); q.start(t, Math.random() * 0.2);
      } else { g.gain.value = v * u; if (d && (art === 'harfe' || art === 'pizz')) g.gain.setTargetAtTime(0, t + Math.max(d, 0.9), 0.35); q.connect(g); q.start(t); ende = t + s.d.length / s.sr / q.playbackRate.value; }
      g.connect(pult(R, art)); q.stop(ende); const e = { q, g, R }; aktiv.add(e); if (R === klang) zahl++; q.onended = () => { if (aktiv.delete(e) && R === klang) zahl--; g.disconnect(); };
    }
    function lagerB(s) { if (s.id == null) s.id = ++laufnr; if (!lager[s.id]) { const b = ac.createBuffer(1, s.d.length, s.sr); b.copyToChannel(s.d, 0); lager[s.id] = b; } }
    return { ac, note, musik, klang, aktiv, still(ms) { const t = ac.currentTime; for (const e of aktiv) if (e.R === musik) { try { e.g.gain.cancelScheduledValues(t); e.g.gain.setTargetAtTime(0, t, ms / 3000); e.q.stop(t + ms / 1000 * 1.6); } catch (x) { /* schon verklungen */ } } } };
  }

  // ---------- 3. Noten ----------
  // Ton/Länge in Achteln, ein Strich je Takt. Harmonie steht vor dem Doppelpunkt.
  const STUECKE = {
    walzer: { titel: 'Zündholzwalzer', ton: 2, art: 'walzer', achtel: 6, tempo: 154, teile: {
      A: `D: A4/2 D5/2 F#5/2 | D: A5/4 F#5/2 | G: G5/2 B5/3 A5/1 | Em7: G5/4 E5/2 | A7: C#5/2 E5/2 G5/2 | A7: B5/4 A5/2 | D: F#5/2 A5/2 D6/2 | Bm: C#6/2 B5/4
        | G: B5/2 A5/2 G5/2 | Gm: Bb5/4 G5/2 | D/A: F#5/2 A5/2 D6/2 | B7: B5/4 A5/2 | Em7: G5/2 F#5/2 E5/2 | A7: C#5/2 E5/2 G5/2 | D: F#5/3 E5/1 D5/2 | D: D5/4 -/2`,
      B: `Bm: F#5/4 B5/2 | Bm: D6/4 C#6/2 | Em: B5/2 G5/2 E5/2 | Em: G5/6 | F#7: A#4/2 C#5/2 E5/2 | F#7: G5/2 F#5/4 | Bm: D5/2 F#5/2 B5/2 | Bm: F#5/6
        | G: B4/2 D5/2 G5/2 | A7: C#6/4 B5/2 | D: A5/2 F#5/2 D5/2 | G: B5/4 G5/2 | Em7: E5/2 G5/2 B5/2 | F#7: A#5/4 F#5/2 | Bm: B5/4 F#5/2 | A7: A5/2 G5/2 E5/2`,
      C: `G: D5/2 G5/3 A5/1 | G: B5/4 D5/2 | D7: C6/2 A5/2 F#5/2 | D7: A5/6 | D7: F#5/2 A5/3 B5/1 | D7: E6/2 D6/4 | G: B5/2 G5/2 D5/2 | G: G5/6
        | C: E5/2 G5/2 C6/2 | Cm: Eb6/4 C6/2 | G/D: B5/2 D6/2 B5/2 | E7: G#5/4 B5/2 | Am: A5/2 C6/2 E6/2 | D7: D6/2 C6/2 A5/2 | G: G5/3 F#5/1 G5/2 | A7: G5/2 E5/2 C#5/2`,
    }, form: [['A', 0], ['A', 1], ['B', 2], ['A', 3], ['C', 4], ['C', 5], ['B', 1], ['A', 6]] },
    polka: { titel: 'Zunderpolka', ton: 7, art: 'polka', achtel: 4, tempo: 112, teile: {
      A: `G: D5/.5 E5/.5 D5/.5 B4/.5 G4/1 B4/1 | G: D5/1 G5/1 B5/1 G5/1 | D7: F#5/.5 G5/.5 F#5/.5 D5/.5 C5/1 D5/1 | G: B4/1 D5/1 G5/2 | C: E5/.5 F#5/.5 E5/.5 C5/.5 G5/1 E5/1 | G/D: D5/1 B5/1 G5/1 D5/1 | D7: C5/.5 D5/.5 E5/.5 F#5/.5 A5/1 F#5/1 | G: G5/1 B5/1 G5/2`,
      B: `Em: B5/1 G5/1 E5/1 G5/1 | Em: B5/.5 C6/.5 B5/.5 A5/.5 G5/2 | Am: C6/1 A5/1 E5/1 A5/1 | Am: C6/.5 D6/.5 C6/.5 B5/.5 A5/2 | D7: D5/1 F#5/1 A5/1 C6/1 | D7: B5/.5 A5/.5 F#5/.5 D5/.5 A5/2 | G: B5/1 D6/1 B5/1 G5/1 | D7: A5/1 F#5/1 D5/2`,
      C: `C: G5/1.5 E5/.5 C5/1 E5/1 | C: G5/1 C6/1 E6/2 | G7: D6/1.5 B5/.5 G5/1 B5/1 | G7: F5/1 G5/1 B5/2 | G7: D5/.5 F5/.5 B5/.5 D6/.5 F5/1 D5/1 | G7: B5/1 A5/1 G5/2 | C: E5/1 G5/1 C6/1 E6/1 | D7: D6/1 C6/1 A5/1 F#5/1`,
    }, form: [['A', 0], ['A', 1], ['B', 2], ['A', 3], ['C', 4], ['C', 5], ['A', 1], ['B', 6], ['A', 6]] },
    nacht: { titel: 'Glutnacht', fein: -0.8, ton: 5, art: 'nacht', achtel: 8, tempo: 78, teile: {
      A: `F: C5/3 F5/1 A5/4 | Dm7: A5/1 G5/1 F5/2 D5/4 | Bb: D5/3 F5/1 Bb5/3 A5/1 | C7: G5/6 E5/2 | Am7: E5/3 G5/1 C6/4 | D7: A5/2 F#5/2 C6/2 A5/2 | Gm7: Bb5/3 A5/1 G5/2 F5/2 | C7: E5/4 G5/2 Bb5/2
        | F: A5/3 G5/1 F5/4 | Bbm: Db6/4 Bb5/2 F5/2 | F/A: A5/3 C6/1 F6/4 | D7: F#5/2 A5/2 C6/2 D6/2 | Gm7: Bb5/4 G5/2 D5/2 | C7: E5/2 G5/2 Bb5/2 C6/2 | F: A5/2 G5/1 F5/5 | F: F5/6 -/2`,
      B: `Dm: A4/2 D5/2 F5/2 A5/2 | Gm: Bb5/4 A5/2 G5/2 | C7: E5/2 G5/2 Bb5/2 G5/2 | F: A5/6 F5/2 | Bb: D5/2 F5/2 Bb5/2 D6/2 | Gm7: Bb5/3 A5/1 G5/4 | A7: C#5/2 E5/2 G5/2 A5/2 | C7: Bb5/2 G5/2 E5/4`,
    }, form: [['A', 0], ['B', 4], ['A', 1], ['B', 2], ['A', 3]] },
    tanz: { titel: 'Funkentanz', ton: 9, art: 'tanz', achtel: 6, tempo: 174, teile: {
      A: `Am: A5/1 G#5/1 A5/1 C6/1 B5/1 A5/1 | Am: E5/1 A5/1 C6/1 E6/3 | Dm: F6/1 E6/1 D6/1 A5/1 D6/1 F6/1 | E7: E6/3 B5/3 | E7: G#5/1 B5/1 D6/1 E6/1 D6/1 B5/1 | Am: C6/1 B5/1 A5/1 E5/3 | E7: B5/1 C6/1 D6/1 G#5/1 A5/1 B5/1 | Am: A5/3 A5/3`,
      B: `C: G5/1 C6/1 E6/1 G6/3 | G7: F6/1 D6/1 B5/1 G5/3 | Dm: A5/1 D6/1 F6/1 A5/1 D6/1 E6/1 | Am: C6/3 E5/3 | F: A5/1 C6/1 F6/1 A5/1 C6/1 F6/1 | C: E6/1 C6/1 G5/1 E5/3 | E7: D6/1 B5/1 G#5/1 E5/1 G#5/1 B5/1 | E7: E6/3 D6/1 C6/1 B5/1`,
    }, form: [['A', 0], ['A', 1], ['B', 2], ['A', 3], ['B', 5], ['B', 6], ['A', 6]] },
    ouvertuere: { titel: 'Ouvertüre in Rot und Gold', ton: 2, art: 'marsch', achtel: 8, tempo: 96, teile: {
      A: `D: A4/2 D5/2 F#5/2 A5/2 | G: B5/3 A5/1 G5/2 D5/2 | D/F#: F#5/2 A5/2 D6/4 | A: C#6/3 B5/1 A5/4 | Bm: D6/3 C#6/1 B5/2 F#5/2 | Em: G5/3 F#5/1 E5/2 B5/2 | A7: A5/2 G5/2 E5/2 C#5/2 | D: D5/6 A4/2
        | G: B4/2 D5/2 G5/2 B5/2 | D: A5/3 G5/1 F#5/4 | Em: E5/2 G5/2 B5/2 E6/2 | F#7: C#6/4 A#5/4 | Bm: B5/2 D6/2 F#6/3 D6/1 | G: B5/2 G5/2 B5/2 D6/2 | A7: E6/3 C#6/1 A5/2 C#6/2 | D: D6/8`,
      B: `Bb: D5/2 F5/2 Bb5/4 | F: A5/3 G5/1 F5/4 | Gm: Bb5/2 A5/2 G5/2 D5/2 | D: F#5/2 A5/2 D6/4 | Bb: F5/2 Bb5/2 D6/4 | C: E6/3 D6/1 C6/4 | A: C#6/2 E6/2 C#6/2 A5/2 | A7: G5/2 A5/2 B5/2 C#6/2`,
    }, form: [['A', 1], ['B', 4], ['A', 3], ['B', 2], ['A', 6]] },
  };
  const NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, vz = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
  const ARTEN = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], o: [0, 3, 6, 9] };
  function akkord(s) { const m = /^([A-G])([#b]?)(m7|m|7|o)?(?:\/([A-G])([#b]?))?$/.exec(s.trim()); if (!m) throw new Error('Akkord? ' + s); const r = (NAME[m[1]] + vz(m[2]) + 12) % 12; return { n: s.trim(), r, q: m[3] || '', t: ARTEN[m[3] || ''].map((x) => (r + x) % 12), b: m[4] ? (NAME[m[4]] + vz(m[5]) + 12) % 12 : r }; }
  function lies(txt) { return txt.split('|').map((t) => { const [a, n] = t.split(':'); let p = 0; return { a: akkord(a), n: n.trim().split(/\s+/).map((x) => { const [k, l] = x.split('/'), m = /^([A-G])([#b]?)(\d)$/.exec(k), e = { p, l: +l, m: m ? NAME[m[1]] + vz(m[2]) + 12 * (+m[3] + 1) : null }; p += +l; return e; }), l: p }; }); }
  for (const k in STUECKE) { const s = STUECKE[k]; s.takte = {}; for (const t in s.teile) s.takte[t] = lies(s.teile[t]); }

  /* Orchestersatz: wer spielt was.
     mel: Melodie [Instrument, Oktave, Stärke] · zwei: zweite Stimme darunter · gegen: Gegenmelodie aus Leittönen
     nach: Nachschlag · flaeche: liegende Akkorde · bass · harfe: Arpeggien · schlag: Schlagwerk 0 bis 3 */
  const ZIEL = 0.14;          // so laut spielt die Kapelle, unabhängig von der Besetzung
  const FEIN = [0, 0.3, 0.8, 0.1, -0.4, -0.2, -0.1]; // gemessener Rest je Besetzung in Dezibel (tools/orchester.html)
  const SATZ = [
    { mel: [['oboe', 0, 0.62]], nach: ['pizz'], bass: ['pizz'], schlag: 0, g: 0.62 },
    { mel: [['violine', 0, 0.66]], zwei: [['violine2', 0.42]], gegen: ['klarinette', 0.36], nach: ['pizz'], bass: ['pizz', 'bass'], flaeche: ['viola', 0.22], schlag: 1, g: 0.72 },
    { mel: [['cello', -12, 0.8], ['fagott', -12, 0.4]], gegen: ['floete', 0.4, 12], nach: ['violine2'], bass: ['bass'], harfe: 0.34, schlag: 0, g: 0.7 },
    { mel: [['violine', 0, 0.72], ['floete', 12, 0.4]], zwei: [['violine2', 0.5], ['oboe', 0.3]], gegen: ['cello', 0.52], nach: ['horn', 'pizz'], bass: ['bass', 'pizz'], flaeche: ['horn', 0.24], schlag: 2, g: 0.82 },
    { mel: [['klarinette', 0, 0.62], ['celesta', 12, 0.4]], zwei: [['floete', 0.3]], nach: ['pizz'], bass: ['pizz'], harfe: 0.42, flaeche: ['violine2', 0.18], schlag: 0, g: 0.64 },
    { mel: [['floete', 12, 0.6], ['glocken', 12, 0.36], ['violine', 0, 0.42]], zwei: [['klarinette', 0.4]], gegen: ['horn', 0.4], nach: ['pizz', 'viola'], bass: ['bass', 'pizz'], harfe: 0.3, schlag: 1, g: 0.76 },
    { mel: [['violine', 0, 0.84], ['violine2', 12, 0.4], ['trompete', 0, 0.5], ['floete', 12, 0.4]], zwei: [['oboe', 0.4], ['horn', 0.46]], gegen: ['posaune', 0.42], nach: ['horn', 'viola', 'pizz'], bass: ['bass', 'cello', 'pizz'], flaeche: ['tremolo', 0.24], schlag: 3, g: 1 },
  ];

  // ---------- 4. Kapelle ----------
  /* Immer gleich laut: Jeden Takt spielt die Kapelle zuerst stumm durch, rechnet aus, wie laut er würde, und stellt
     den Pegel darauf ein. Die Besetzung ändert die Farbe, nie die Lautstärke, und das Spiel hat darauf keinen Einfluss. */
  function kapelle(O) {
    let sammler = null, pegel = 1, X = null, nr = 0;
    const ac = O.ac, N = (art, m, t, d, v) => { if (sammler) { sammler.e += staerke(art, m, d, v); return; } if (!O.stumm) O.note(art, m, t + zuf(-0.006, 0.009), d, v * zuf(0.94, 1.05), O.musik, pegel); };
    let st = null, tr = 0, schnell = 1, teil = 0, takt = 0, t0 = 0, uhr = null, lage = null, leit = 56, ruhig = 0, knapp = false;
    const jetzt = [];                              // gespielte Harmonien mit Zeit, damit die Geräusche dazu passen
    const nah = (pc, um) => { let m = um - (((um - pc) % 12) + 12) % 12; return um - m > 6 ? m + 12 : m; };
    // Mittelstimmen: der Akkordgriff, der sich am wenigsten bewegt
    function griff(a) { const alle = []; for (let m = 52; m <= 73; m++) if (a.t.includes(m % 12)) alle.push(m); let best = null, bw = 1e9; for (let i = 0; i + 2 < alle.length; i++) { const g = [alle[i], alle[i + 1], alle[i + 2]], w = lage ? g.reduce((s, m, k) => s + Math.abs(m - lage[k]), 0) : Math.abs(g[1] - 62); const terz = g.some((m) => m % 12 === a.t[1]) ? 0 : 9; if (w + terz < bw) { bw = w + terz; best = g; } } return (lage = best || lage); }
    function setze(name, o) { o = o || {}; st = STUECKE[name]; tr = o.tr || 0; schnell = o.schnell || 1; ruhig = o.ruhig || 0; teil = takt = 0; lage = X = null; pegel = 0.6; knapp = false; t0 = ac.currentTime + (o.warte == null ? 0.15 : o.warte); jetzt.length = 0; if (!o.still) { const p = nah((st.ton + tr + 151) % 12, 43); for (let k = 0; k < 7; k++) N('pauke', p, t0 + k * 0.055, 0, 0.05 + k * 0.022); t0 += 0.42; } }
    function transp(a) { const v = (x) => (x + tr + 144) % 12; return { r: v(a.r), q: a.q, t: a.t.map(v), b: v(a.b) }; }
    // Die Besetzung folgt nur der Form des Stücks
    function besetzung() {
      const k = Math.round(st.form[teil % st.form.length][1]), Y = SATZ[nr = ruhig && k > 2 ? [0, 1, 2, 1, 4, 5, 1][k] : k];
      return klein ? Object.assign({}, Y, { mel: Y.mel.slice(0, 2), zwei: Y.zwei && Y.zwei.slice(0, 1), nach: Y.nach.slice(0, 1), bass: Y.bass.slice(0, 1) }) : Y;
    }
    function spieleTakt() {
      const li = st.takte[st.form[teil % st.form.length][0]]; if (takt % 8 === 0 || !X) X = besetzung();
      const merk = [lage, leit]; sammler = { e: 0 }; const d = setzeTakt(li, takt, 0), e = sammler.e / d; sammler = null; [lage, leit] = merk;
      pegel = Math.min(4, Math.max(0.2, ZIEL * Math.pow(10, (FEIN[nr] + (st.fein || 0)) / 20) / Math.sqrt(e || 1)));
      t0 += setzeTakt(li, takt, t0); if (++takt >= li.length) { takt = 0; teil++; }
    }
    /* Setzt einen Takt ab Zeitpunkt z und gibt seine Länge zurück */
    function setzeTakt(li, i, z) {
      const takt = i, T = li[i], letzter = i === li.length - 1, fo = T.a, a = transp(fo);
      const tempo = st.tempo * schnell * (knapp ? 1.07 : 1) * (letzter && teil % st.form.length === st.form.length - 1 ? 0.8 : 1), e = 30 / tempo, L = st.achtel * e, G = X.g;
      if (!sammler) { jetzt.push({ t: z, bis: z + L, a, ton: (st.ton + tr + 144) % 12, satz: nr }); while (jetzt.length > 8) jetzt.shift(); }
      const g = griff(a), at = (p) => z + p * e, bt = nah(a.b, 40), sw = (p) => (p === 0 ? 1.08 : 0.96);
      // Melodie und zweite Stimme
      T.n.forEach((n) => {
        if (n.m == null) return; const m = n.m + tr, d = n.l * e, lang = n.l >= st.achtel / 2, v = G * sw(n.p) * (1 + (n.m - 78) * 0.006);
        for (const [art, okt, s] of X.mel) { const h = m + okt; if (art === 'glocken' || art === 'celesta') N(art, h, at(n.p), 0, v * s); else N(art, h > 98 ? h - 12 : h, at(n.p), d * (n.l < 1 ? 0.75 : st.art === 'polka' && n.l === 1 ? 0.62 : 1.02), v * s); }
        for (const [art, s] of X.zwei || []) { if (n.l < 1) continue; let u = null; for (let q = m - 3; q >= m - 9; q--) if (a.t.includes((q + 144) % 12)) { u = q; break; } if (u != null) N(art, art === 'horn' && u > 72 ? u - 12 : u, at(n.p), d * 0.98, v * s); }
        // Auf langen Tönen antwortet ein Holzbläser oder die Harfe
        if (lang && n.p === 0 && X.schlag && takt % 2 && st.art !== 'polka') { const k = Math.min(4, n.l); for (let q = 0; q < k; q++) { const h = nah(a.t[q % a.t.length], 76 + q * 3); N(takt % 4 === 1 ? 'floete' : 'harfe', h, at(n.p + 1 + q * 0.5), e * 0.45, G * 0.24); } }
      });
      // Gegenstimme aus Terz und Septime, in möglichst kleinen Schritten
      if (X.gegen) { const zi = [a.t[1], a.t[a.t.length - 1]].map((pc) => nah(pc, leit)).sort((x, y) => Math.abs(x - leit) - Math.abs(y - leit)), [art, s, okt] = X.gegen; leit = Math.max(50, Math.min(64, zi[0])); const ziel = leit + (okt ? okt + 12 : 0); if (st.achtel === 8 || st.art === 'walzer') { N(art, ziel, at(0), L * 0.62, G * s); let naechst = a.t.map((pc) => nah(pc, ziel + 3)).filter((m) => m !== ziel).sort((x, y) => Math.abs(x - ziel) - Math.abs(y - ziel))[0]; N(art, naechst, at(st.achtel * 0.66), L * 0.33, G * s * 0.85); } else N(art, ziel, at(0), L * 0.95, G * s); }
      if (X.flaeche && st.art !== 'polka') for (const m of g) N(X.flaeche[0], m, z, L * 1.02, G * X.flaeche[1]);
      // Bass und Nachschlag je nach Tanz
      const tief = (m, p, d, s) => { for (const art of X.bass) N(art, art === 'pizz' ? m : art === 'cello' ? m + 12 : m, at(p), d * e, G * s * (art === 'pizz' ? 0.8 : 0.62)); }, quint = nah(a.t[2], bt - 3), oben = (p, d, s) => { for (const art of X.nach) for (const m of g) N(art, m, at(p), d * e, G * s * (art === 'pizz' ? 0.36 : art === 'horn' ? 0.24 : 0.3)); };
      if (st.art === 'walzer') { tief(takt % 2 && fo.b === fo.r ? quint : bt, 0, 1.8, 1); oben(2, 0.8, 0.9); oben(4, 0.7, 0.72); }
      else if (st.art === 'polka') { tief(bt, 0, 0.8, 1); tief(quint, 2, 0.8, 0.85); oben(1, 0.5, 0.95); oben(3, 0.5, 0.85); }
      else if (st.art === 'tanz') { tief(bt, 0, 1, 1); tief(quint, 3, 1, 0.85); for (const p of [1, 2, 4, 5]) oben(p, 0.5, p % 3 === 1 ? 0.85 : 0.65); }
      else if (st.art === 'nacht') { tief(bt, 0, 3.8, 0.8); tief(quint, 4, 3.8, 0.6); if (!X.harfe) for (let p = 0; p < 8; p++) N('harfe', nah(a.t[[0, 2, 1, 2][p % 4] % a.t.length], [50, 57, 62, 67][p % 4]), at(p), e, G * (p % 4 ? 0.2 : 0.3)); for (const m of g) N('viola', m, z, L, G * 0.2); }
      else { tief(bt, 0, 1.8, 1); tief(bt, 3, 0.8, 0.5); tief(quint, 4, 1.8, 0.8); tief(bt, 6, 1.6, 0.6); for (const p of [2, 3, 6, 7]) oben(p, 0.6, p % 2 ? 0.6 : 0.85); }
      if (X.harfe) { const n = st.achtel; for (let p = 0; p < n; p++) { const k = p < n / 2 ? p : n - p, h = nah(a.t[k % a.t.length], 52 + k * 5); N('harfe', h, at(p), e, G * X.harfe * (p ? 0.75 : 1)); } }
      // Schlagwerk: die Zündholzschachtel hält den Puls, Pauke und Becken gliedern
      const S = X.schlag, kad = letzter || takt % 8 === 7, gr = (st.ton + tr + 144) % 12, pk = (pc) => nah(pc, 43);
      if (st.art !== 'nacht') for (let p = 0; p < st.achtel; p += st.art === 'walzer' ? 2 : 1) N('schachtel', 60, at(p), 0, (p === 0 ? 0.32 : 0.16) * (0.5 + S * 0.25) * G);
      if (S > 0 && takt % 2 === 0) N('triangel', 60, z, 0, 0.3 * G);
      if (S > 1 && st.art !== 'nacht') { if (st.art === 'tanz') for (let p = 0; p < 6; p++) N('tamburin', 60, at(p), 0, (p % 3 ? 0.2 : 0.42) * G); else if (st.art === 'polka' || st.art === 'marsch') for (let p = 1; p < st.achtel; p += 2) N('schnarre', 60, at(p), 0, 0.22 * G); else N('tamburin', 60, at(2), 0, 0.16 * G); if ([a.r, a.b].includes(gr) || (a.r + 5) % 12 === gr) N('pauke', pk(a.r), z, 0, 0.42 * G); }
      if (S > 2) { N('trommel', 36, z, 0, 0.26 * G); if (kad) for (let k = 0; k < 8; k++) N('pauke', pk((gr + 7) % 12), at(st.achtel - 2 + k * 0.25), 0, G * (0.1 + k * 0.02)); }
      if (takt === 0 && S > 1) { N('becken', 60, z, 0, (S > 2 ? 0.3 : 0.2) * G); N('pauke', pk(gr), z, 0, 0.36 * G); }
      // Fast abgebrannt: Das Stück läuft etwas schneller, und ein Holzklotz tickt wie eine Uhr
      if (knapp) for (let p = 0; p < st.achtel; p += 2) N('klotz', p ? 58 : 62, at(p), 0, 0.2);
      return L + (letzter ? 0.03 : 0);
    }
    // Weit genug voraus, damit auch bei viel Betrieb auf dem Brett keine Note zu spät kommt
    function plane() { if (!st) return; if (t0 < ac.currentTime + 0.01) t0 = ac.currentTime + 0.05; while (t0 < ac.currentTime + 0.8) spieleTakt(); }
    return {
      setze, plane, spieleTakt, los() { if (!uhr) uhr = setInterval(plane, 70); }, stopp(ms) { st = null; O.still(ms || 350); },
      laeuft: () => !!st, zeit: () => t0, titel: () => (st ? st.titel : ''),
      spannung(o) { if (o.knapp != null) knapp = o.knapp; },
      /** Der Akkord, der gerade klingt: Töne aufwärts ab Tonhöhe ab */
      harmonie() { const t = ac.currentTime; let h = null; for (const j of jetzt) if (j.t <= t + 0.03) h = j; return h || { a: { r: 2, q: '', t: [2, 6, 9], b: 2 }, ton: 2 }; },
      leiter(ab, n) { const t = this.harmonie().a.t, o = []; for (let m = ab; o.length < n && m < 110; m++) if (t.includes(m % 12)) o.push(m); return o; },
    };
  }

  M.Orchester = { lade, baue, pultbau, kapelle, staerke, ZIEL, STUECKE, PLATZ, KLANG, SATZ, stand: () => stand, bereit: () => stand >= 1, wennBereit: (f) => { if (stand >= 1) f(); else wartet.push(f); } };
})();
