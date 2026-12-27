/* Matchle – Ton. Zwei Schichten: Feuer, Holz und Glas aus Rauschen und Schwingungen, dazu das Orchester
   (orchester.js), das jedes Ereignis in der Harmonie spielt, die gerade klingt. Es gibt keine Klangdateien. */
(function () {
  'use strict';
  const M = self.Matchle, O = M.Orchester;
  let ac = null, haupt, musik, ducker, rausch, laut = 0.8, mus = 0.6, H = null, KA = null, szene = null, dran = '', fanfare = null;
  const an = () => laut > 0, stufe = (x) => Math.pow(x, 1.6);
  function start() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC({ latencyHint: 'interactive' });
    // Summe: sanfter Kompressor, dann ein Begrenzer gegen Übersteuern
    const kom = ac.createDynamicsCompressor(), lim = ac.createDynamicsCompressor(); kom.threshold.value = -17; kom.knee.value = 14; kom.ratio.value = 2.6; kom.attack.value = 0.012; kom.release.value = 0.24; lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09; kom.connect(lim); lim.connect(ac.destination);
    haupt = ac.createGain(); haupt.gain.value = 0.62 * stufe(laut); haupt.connect(kom);
    musik = ac.createGain(); musik.gain.value = 1.25 * stufe(mus); musik.connect(kom);
    const n = ac.sampleRate * 1.5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; rausch = b;
    O.lade().then(() => { H = O.baue(ac, musik, haupt); ducker = H.musik.g.gain; KA = O.kapelle(H); H.stumm = mus <= 0; KA.los(); if (szene) spiele(szene); });
  }
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
  /** Welches Stück gehört hierher? was: 'regal', 'level', 'endlos' oder 'ruhe' · nr: Level */
  function spiele(s) {
    szene = s; if (s.was === 'level' || s.was === 'endlos') fanfare = null; if (!KA) return; const nr = s.nr || 1, b = Math.floor((nr - 1) / 10), name = s.was === 'level' ? ['walzer', 'polka', 'walzer', 'nacht', 'polka', 'tanz', 'walzer', 'nacht', 'polka', 'tanz'][(nr - 1) % 10] : s.was === 'endlos' ? 'tanz' : s.was === 'ruhe' ? 'nacht' : 'ouvertuere';
    const tr = s.was === 'level' ? [0, -2, 3, 1, -3, 2][b % 6] : 0, neu = name + tr + (s.was === 'level' ? nr : ''); if (neu === dran && KA.laeuft()) return; dran = neu; const lief = KA.laeuft(); KA.stopp(500);
    KA.setze(name, { tr, ruhig: s.was === 'regal' || s.was === 'ruhe' ? 1 : 0, schnell: s.was === 'endlos' ? 1.05 : 1, still: s.was !== 'level' && s.was !== 'endlos', warte: (s.warte || 0) + (lief ? 0.75 : 0.2) });
  }
  // Bei grossen Explosionen tritt das Orchester kurz zurück
  function ducke(a, ms) { if (!ducker) return; const t = ac.currentTime; ducker.cancelScheduledValues(t); ducker.setTargetAtTime(1 - a, t, 0.02); ducker.setTargetAtTime(1, t + ms / 1000, 0.28); }
  // Ein Instrument für ein Ereignis im Spiel
  const nn = (art, m, nach, d, v) => { if (H && an()) H.note(art, m, ac.currentTime + 0.004 + (nach || 0), d, v, H.klang); };
  const toene = (ab, n) => (KA ? KA.leiter(ab, n) : [ab, ab + 4, ab + 7, ab + 12, ab + 16, ab + 19, ab + 24, ab + 28].slice(0, n)), grund = () => { const t = KA ? KA.harmonie().ton : 2; return 60 + (t > 7 ? t - 12 : t); }, bass = () => { const r = KA ? KA.harmonie().a.r : 2; return 38 + ((r - 2 + 12) % 12); };
  function ton(f, dauer, o) {
    if (!ac || !an()) return; o = o || {}; const t = ac.currentTime + (o.nach || 0), q = ac.createOscillator(), g = ac.createGain();
    q.type = o.art || 'triangle'; q.frequency.setValueAtTime(f, t); if (o.bis) q.frequency.exponentialRampToValueAtTime(Math.max(20, o.bis), t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.an || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    q.connect(g); g.connect(o.ziel || haupt); q.start(t); q.stop(t + dauer + 0.03);
  }
  function zisch(dauer, o) {
    if (!ac || !an()) return; o = o || {}; const t = ac.currentTime + (o.nach || 0), q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    q.buffer = rausch; q.loop = true; f.type = o.art || 'bandpass'; f.Q.value = o.q || 0.9; f.frequency.setValueAtTime(o.f || 1800, t); if (o.bis) f.frequency.exponentialRampToValueAtTime(o.bis, t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.an || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    q.connect(f); f.connect(g); g.connect(haupt); q.start(t, Math.random()); q.stop(t + dauer + 0.03);
  }
  const mal = {};                                   // gleiche Klänge nicht im selben Augenblick stapeln
  const selten = (k, ms) => { const t = performance.now(); if (mal[k] && t - mal[k] < ms) return false; mal[k] = t; return true; };
  const K = {
    tausch: () => { zisch(0.08, { f: 3200, v: 0.07 }); const [a, b] = toene(67, 2); nn('pizz', a, 0, 0.3, 0.34); nn('pizz', b, 0.07, 0.3, 0.3); },
    nein: () => { nn('klotz', 58, 0, 0, 0.7); nn('klotz', 54, 0.1, 0, 0.6); nn('fagott', 46, 0, 0.12, 0.4); nn('fagott', 45, 0.12, 0.2, 0.36); },
    waehl: () => nn('klotz', 67, 0, 0, 0.32),
    // Jede Stufe der Kettenreaktion beginnt einen Akkordton höher und bringt neue Instrumente dazu
    treffer: (k) => {
      k = k || 1; zisch(0.2, { f: 2600, bis: 900, v: 0.13 }); const t = toene(64, 12), s = Math.min(8, k - 1);
      for (let q = 0; q < 3; q++) { nn('pizz', t[s + q], q * 0.05, 0.4, 0.56); if (k > 1) nn('celesta', t[s + q] + 12, q * 0.05, 0, 0.4); if (k > 3) nn('glocken', t[s + q] + 12, q * 0.05 + 0.02, 0, 0.3); }
      if (k > 2) for (const m of t.slice(s, s + 3)) nn('violine', m, 0, 0.26, 0.34); if (k > 4) for (const m of t.slice(Math.max(0, s - 3), s)) nn('horn', m, 0, 0.3, 0.5); if (k > 5) nn('trompete', t[s], 0, 0.24, 0.5);
      if (KA) KA.spannung({ schub: 0.05 + 0.06 * Math.min(6, k - 1) });
    },
    funkt: (n) => { zisch(0.3, { f: 2400, bis: 7000, v: 0.22 }); const t = toene(67, 5); t.forEach((m, q) => { nn('trompete', m, q * 0.045, q === 4 ? 0.34 : 0.07, 0.62); nn('glocken', m + 12, q * 0.045, 0, 0.4); }); nn('schnarre', 60, 0, 0, 0.5); if (KA) KA.spannung({ schub: 0.2 + 0.08 * (n || 1) }); },
    lunte: () => { zisch(0.35, { f: 5200, bis: 3000, v: 0.09, q: 2 }); const t = toene(79, 2); nn('pizz', t[0], 0, 0.2, 0.42); nn('celesta', t[1], 0.06, 0, 0.36); },
    funke: () => { if (selten('f', 35)) zisch(0.07, { f: 4000 + Math.random() * 2500, v: 0.07, q: 3 }); },
    fall: () => { if (selten('l', 28)) { ton(150 + Math.random() * 60, 0.05, { v: 0.06, art: 'sine', bis: 90 }); nn('schachtel', 58 + Math.random() * 5, 0, 0, 0.13); } },
    mach: () => { if (!selten('ma', 40)) return; toene(67, 5).forEach((m, q) => nn('harfe', m, q * 0.045, 1, 0.55)); nn('triangel', 60, 0.2, 0, 0.5); },
    rakete: () => { if (!selten('r', 60)) return; zisch(0.45, { f: 900, bis: 5200, v: 0.26 }); toene(74, 6).forEach((m, q) => { nn('floete', m, q * 0.04, 0.07, 0.6); nn('violine', m, q * 0.04, 0.06, 0.4); }); },
    boeller: () => { if (!selten('b', 60)) return; ton(150, 0.42, { bis: 34, v: 0.5, art: 'sine' }); zisch(0.42, { f: 900, bis: 120, v: 0.42, art: 'lowpass' }); zisch(0.12, { f: 3000, v: 0.16 }); nn('trommel', 36, 0, 0, 1); nn('pauke', bass(), 0, 0, 0.9); for (const m of toene(41, 3)) nn('posaune', m, 0, 0.22, 0.5); ducke(0.4, 200); },
    // Harfenglissando über drei Oktaven
    rad: () => { zisch(0.6, { f: 700, bis: 5000, v: 0.12 }); toene(55, 13).forEach((m, q) => nn('harfe', m, q * 0.04, 1.2, 0.5)); toene(79, 4).forEach((m, q) => nn('glocken', m, 0.4 + q * 0.05, 0, 0.36)); },
    komet: () => { ton(1500, 0.3, { bis: 170, v: 0.09, art: 'sawtooth' }); ton(120, 0.7, { bis: 26, v: 0.6, art: 'sine', nach: 0.26 }); zisch(0.7, { f: 1400, bis: 80, v: 0.5, art: 'lowpass', nach: 0.26 }); const t = toene(69, 7).reverse(); t.forEach((m, q) => nn('violine', m, q * 0.036, 0.06, 0.55)); for (const m of toene(38, 4)) { nn('posaune', m, 0.26, 0.7, 0.8); nn('horn', m + 12, 0.26, 0.7, 0.6); } nn('trommel', 36, 0.26, 0, 1); nn('pauke', bass(), 0.26, 0, 1); nn('becken', 60, 0.26, 0, 0.85); ducke(0.65, 700); if (KA) KA.spannung({ schub: 0.25 }); },
    nova: () => {
      zisch(0.42, { f: 300, bis: 6000, v: 0.16 }); ton(110, 1.1, { bis: 24, v: 0.6, art: 'sine', nach: 0.42 }); zisch(1.1, { f: 2600, bis: 70, v: 0.5, art: 'lowpass', nach: 0.42 }); if (!selten('no', 300)) return;
      const t = toene(55, 10); t.forEach((m, q) => { nn('violine', m, q * 0.04, 0.07, 0.6); nn('klarinette', m, q * 0.04, 0.07, 0.5); }); for (let q = 0; q < 8; q++) nn('pauke', bass(), q * 0.05, 0, 0.2 + q * 0.07);
      const a = toene(60, 5), z = 0.42; a.forEach((m) => { nn('trompete', m + (m < 65 ? 12 : 0), z, 0.95, 0.72); nn('violine', m + 12, z, 1.1, 0.8); nn('horn', m, z, 1.1, 0.7); }); toene(36, 4).forEach((m) => { nn('posaune', m, z, 1, 0.85); nn('bass', m, z, 1.1, 0.8); }); nn('trommel', 36, z, 0, 1); nn('pauke', bass(), z, 0, 1); nn('becken', 60, z, 0, 1); ducke(0.85, 1300); if (KA) KA.spannung({ schub: 0.5 });
    },
    sprung: () => { const t = toene(60, 4); t.forEach((m, q) => nn('fagott', m - 12, q * 0.05, 0.06, 0.6)); nn('klarinette', t[3] + 12, 0.2, 0.1, 0.5); },
    landung: () => { ton(190, 0.16, { bis: 60, v: 0.3, art: 'sine' }); zisch(0.12, { f: 1500, v: 0.16 }); nn('pauke', bass(), 0, 0, 0.5); nn('pizz', bass() + 12, 0, 0.4, 0.7); },
    glut: () => { if (!selten('g', 80)) return; zisch(0.55, { f: 500, bis: 2600, v: 0.3, q: 0.6 }); ton(95, 0.4, { bis: 190, v: 0.16, art: 'sine' }); for (const m of toene(55, 4)) nn('tremolo', m, 0, 0.5, 0.6); nn('becken', 60, 0.05, 0, 0.22); },
    glimm: () => zisch(0.3, { f: 5200, bis: 2600, v: 0.05 }),
    holz: () => { if (!selten('h', 30)) return; ton(230, 0.09, { bis: 120, v: 0.24, art: 'square' }); zisch(0.1, { f: 1100, v: 0.28, q: 1.6 }); nn('klotz', 55 + Math.random() * 7, 0, 0, 0.6); },
    glas: () => { if (!selten('gl', 30)) return; for (let i = 0; i < 4; i++) ton(1900 + Math.random() * 2600, 0.14, { v: 0.05, nach: i * 0.028, art: 'sine' }); zisch(0.12, { f: 6000, v: 0.1 }); toene(84, 3).reverse().forEach((m, q) => nn('glocken', m, q * 0.03, 0, 0.36)); },
    stein: () => { if (!selten('s', 30)) return; zisch(0.2, { f: 620, bis: 200, v: 0.42, art: 'lowpass' }); ton(120, 0.1, { bis: 60, v: 0.2, art: 'square' }); nn('trommel', 41, 0, 0, 0.45); },
    klirr: () => { if (!selten('k', 60)) return; ton(1250, 0.12, { v: 0.05, art: 'square', bis: 1100 }); nn('tamburin', 60, 0, 0, 0.7); nn('triangel', 56, 0, 0, 0.5); },
    asche: () => { if (selten('a', 40)) zisch(0.17, { f: 1100, bis: 420, v: 0.12 }); },
    zisch: () => { if (selten('z', 90)) zisch(0.5, { f: 6000, bis: 2000, v: 0.14 }); },
    wuchs: () => { nn('fagott', 41, 0, 0.16, 0.5); nn('fagott', 43, 0.16, 0.22, 0.5); },
    miau: () => { ton(620, 0.14, { bis: 880, v: 0.06, art: 'sawtooth' }); ton(880, 0.24, { bis: 480, v: 0.06, art: 'sawtooth', nach: 0.13 }); nn('oboe', 75, 0, 0.13, 0.55); nn('oboe', 81, 0.12, 0.12, 0.6); nn('oboe', 74, 0.24, 0.2, 0.5); },
    knall: () => { K.boeller(); [64, 63, 62, 61].forEach((m, q) => { nn('trompete', m, 0.12 + q * 0.11, 0.1, 0.55); nn('posaune', m - 12, 0.12 + q * 0.11, 0.1, 0.6); }); },
    ziel: () => { if (selten('zi', 45)) nn('celesta', toene(84, 4)[Math.floor(Math.random() * 4)], 0, 0, 0.3); },
    zielvoll: () => { const t = toene(67, 4); t.forEach((m, q) => { nn('trompete', m, q * 0.08, q === 3 ? 0.42 : 0.08, 0.6); nn('horn', m - 12, q * 0.08, q === 3 ? 0.46 : 0.08, 0.6); }); nn('triangel', 60, 0.24, 0, 0.6); },
    strich: () => { zisch(0.22, { f: 2200, bis: 5200, v: 0.42, q: 0.7, an: 0.03 }); zisch(0.75, { f: 800, bis: 2600, v: 0.3, nach: 0.2, an: 0.06, q: 0.5 }); },
    klick: () => { zisch(0.03, { f: 2600, v: 0.08 }); nn('klotz', 62, 0, 0, 0.42); },
    schub: () => { zisch(0.26, { f: 500, bis: 1100, v: 0.2, q: 0.7, an: 0.05 }); nn('schachtel', 60, 0.02, 0, 0.6); nn('klotz', 50, 0.24, 0, 0.4); },
    // Bronze, Silber, Gold: jeder Schlag eine Stufe höher und voller
    stern: (k) => { k = Math.max(0, Math.min(2, k || 0)); const g0 = fanfare && ac.currentTime - fanfare.t < 14 ? fanfare.g : grund(), g = g0 + [0, 4, 7][k]; for (const m of [g, g + 4 - (k === 1 ? 1 : 0), g + 7 + (k === 1 ? 1 : 0)].slice(0, k + 1).concat(g + 12)) { nn('trompete', m, 0, 0.34, 0.6); nn('horn', m - 12, 0, 0.4, 0.6); nn('glocken', m + 12, 0, 0, 0.44); } nn('pauke', 38 + (g0 + 10) % 12, 0, 0, 0.6 + k * 0.15); if (k > 1) nn('becken', 60, 0, 0, 0.6); },
    // Fanfare in der Tonart des Stücks, darunter das Leitmotiv
    sieg: () => {
      const g = grund(), s = 0.115; fanfare = { g, t: ac.currentTime }; if (KA) { KA.stopp(260); dran = ''; } szene = null;
      [[0, 0, 1], [0, 1, 1], [0, 2, 1], [4, 3, 3], [0, 6, 1], [4, 7, 1], [7, 8, 5], [9, 13, 1], [7, 14, 1], [12, 15, 9]].forEach(([n, p, l]) => { for (const [art, o, v] of [['trompete', 0, 0.78], ['violine', 12, 0.66], ['floete', 12, 0.4], ['horn', -12, 0.7]]) nn(art, g + n + o, p * s, l * s * 0.92, v); });
      for (const [akk, p, l] of [[[0, 4, 7], 0, 5.6], [[5, 9, 12], 6, 1.8], [[0, 4, 7], 8, 4.6], [[-1, 2, 7], 13, 1.9], [[0, 4, 7, 12], 15, 9]]) { for (const n of akk) { nn('viola', g + n, p * s, l * s, 0.6); nn('posaune', g + n - 12, p * s, l * s, 0.6); } nn('bass', g + akk[0] - 24, p * s, l * s, 0.85); nn('cello', g + akk[0] - 12, p * s, l * s, 0.7); nn('pauke', 38 + (g + akk[0] + 10) % 12, p * s, 0, 0.8); }
      for (let q = 0; q < 14; q++) nn('pauke', 38 + (g + 10) % 12, (15 + q * 0.5) * s, 0, 0.3 + q * 0.04); nn('becken', 60, 0, 0, 0.7); nn('becken', 60, 15 * s, 0, 1); nn('trommel', 36, 15 * s, 0, 1); [0, 4, 7, 12, 16, 19, 24].forEach((n, q) => nn('harfe', g + n, (15 + q * 0.45) * s, 1.4, 0.6));
    },
    aus: () => { const g = grund(); if (KA) { KA.stopp(300); dran = ''; } szene = null; [[7, 'klarinette'], [5, 'klarinette'], [3, 'fagott'], [2, 'fagott'], [0, 'fagott']].forEach(([n, a], q) => nn(a, g + n - (a === 'fagott' ? 12 : 0), q * 0.24, q === 4 ? 0.9 : 0.22, 0.66)); nn('pizz', g - 12, 1.7, 0.6, 0.7); nn('bass', g - 24, 0.96, 0.8, 0.5); zisch(0.9, { f: 4500, bis: 700, v: 0.16, nach: 0.5 }); },
    kauf: () => { const t = toene(79, 3); t.forEach((m, q) => nn('celesta', m, q * 0.06, 0, 0.6)); nn('triangel', 60, 0.12, 0, 0.7); },
    warn: () => { nn('klotz', 72, 0, 0, 0.8); nn('klotz', 72, 0.16, 0, 0.8); nn('tremolo', 56, 0, 0.4, 0.5); },
  };
  M.Ton = {
    start, spiel: (n, a) => { if (ac && an() && K[n]) try { K[n](a); } catch (e) { /* Ton ist nie wichtig genug für einen Abbruch */ } },
    /** Lautstärken von 0 bis 10 */
    setze: (t, m) => { laut = t / 10; mus = m / 10; if (H) H.stumm = mus <= 0; if (!ac) return; haupt.gain.setTargetAtTime(0.62 * stufe(laut), ac.currentTime, 0.03); musik.gain.setTargetAtTime(1.25 * stufe(mus), ac.currentTime, 0.03); },
    szene: spiele,
    /** fort: 0 bis 1, wie viel des Levels geschafft ist · knapp: fast kein Holz mehr */
    spannung: (o) => { if (KA) KA.spannung(o); },
    _pruef: () => ({ ac, H, KA, K, dran, bereit: O.bereit(), stimmen: H ? H.aktiv.size : 0 }),
  };
  O.lade();
})();
