/* Matchle – Ton. Zwei Schichten: Feuer, Holz und Glas aus Rauschen und Schwingungen, dazu das Orchester
   (orchester.js). Treffer, Ketten und Feuerwerke singen zusammen eine Melodie im Takt und in der Harmonie der Musik.
   Es gibt keine Klangdateien. */
(function () {
  'use strict';
  const M = self.Matchle, O = M.Orchester;
  let ac = null, pult = null, haupt, rausch, laut = 0.8, mus = 0.6, H = null, KA = null, szene = null, dran = '', fanfare = null;
  const an = () => laut > 0, stufe = (x) => Math.pow(x, 1.6);
  function start() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    mische(new AC({ latencyHint: 'interactive' })); O.lade().then(() => { besetze(); KA.los(); });
  }
  function mische(k) {
    ac = k; pult = O.pultbau(ac, ac.destination); haupt = pult.klang; pegel(0);
    const n = ac.sampleRate * 1.5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; rausch = b;
  }
  function besetze() { H = O.baue(ac, pult.musikEin, pult.stichEin); KA = O.kapelle(H); H.stumm = mus <= 0; if (szene) spiele(szene); }
  /* Die Musik hängt nur an ihrem Regler. Orchestertöne zu Ereignissen richten sich nach der Musik und bleiben unter ihr.
     Nur wenn gerade keine Musik läuft, etwa auf der Siegkarte, dürfen sie an ihre Stelle treten. */
  let solo = false;
  function pegel(ms, warte) {
    const t = ac.currentTime + (warte || 0), m = 1.45 * stufe(mus), s = laut <= 0 ? 0 : (mus > 0 ? m : 0.7 * stufe(laut)) * Math.min(1, laut / 0.6);
    for (const [g, v] of [[pult.klang, 0.62 * stufe(laut)], [pult.musik, m], [pult.stich, s * (solo ? 1.6 : 0.55)]]) if (ms) g.gain.setTargetAtTime(v, t, ms / 1000); else g.gain.value = v;
  }
  document.addEventListener('visibilitychange', () => { if (!ac || !ac.close) return; if (document.hidden) ac.suspend(); else ac.resume(); });
  /** Welches Stück gehört hierher? was: 'regal', 'level', 'endlos' oder 'ruhe' · nr: Level */
  function spiele(s) {
    szene = s; if (s.was === 'level' || s.was === 'endlos') fanfare = null; if (!KA) return; const nr = s.nr || 1, b = Math.floor((nr - 1) / 10), name = s.was === 'level' ? ['walzer', 'lied', 'walzer', 'nacht', 'lied', 'tanz', 'walzer', 'nacht', 'lied', 'tanz'][(nr - 1) % 10] : s.was === 'endlos' ? 'tanz' : s.was === 'ruhe' ? 'nacht' : 'ouvertuere';
    const tr = s.was === 'level' ? [0, -2, 3, 1, -3, 2][b % 6] : 0, neu = name + tr + (s.was === 'level' ? nr : ''); if (neu === dran && KA.laeuft()) return; dran = neu; const lief = KA.laeuft(); KA.stopp(500);
    KA.setze(name, { tr, ruhig: s.was === 'regal' || s.was === 'ruhe' ? 1 : 0, warte: (s.warte || 0) + (lief ? 0.75 : 0.2) });
    if (solo) { solo = false; pegel(200, s.warte); }
  }
  /* Fanfaren ersetzen die Musik und sind darum genau so laut wie sie: erst alle Noten sammeln, dann den Pegel rechnen.
     Noten: [Instrument, Tonhöhe, Beginn, Dauer, Stärke] */
  function fanfareSpiel(noten) {
    if (!H || (mus <= 0 && laut <= 0)) return; const R = mus > 0 ? H.musik : H.klang, F = 0.4, f = []; solo = true; pegel(60, Math.max(...noten.map((n) => n[2] + (n[3] || 0))) - 0.2);
    for (const [art, m, z, l, v] of noten) { const e = O.staerke(art, m, l, v), n = Math.max(1, Math.ceil((l || 0.4) / F)); for (let q = 0; q < n; q++) { const i = Math.floor(z / F) + q; f[i] = (f[i] || 0) + e / n; } }
    const spitze = Math.max(...f.filter(Boolean)) / F, g = O.ZIEL / Math.sqrt(spitze); for (const [art, m, z, l, v] of noten) H.note(art, m, ac.currentTime + 0.12 + z, l, v, R, g);
  }
  // Ein Instrument für ein Ereignis im Spiel
  const nn = (art, m, nach, d, v) => { if (H && an()) H.note(art, m, ac.currentTime + 0.004 + (nach || 0), d, v, H.klang); };
  const toene = (ab, n) => (KA ? KA.leiter(ab, n) : [ab, ab + 4, ab + 7, ab + 12, ab + 16, ab + 19, ab + 24, ab + 28].slice(0, n)), grund = () => { const t = KA ? KA.harmonie().ton : 2; return 60 + (t > 7 ? t - 12 : t); }, bass = () => { const r = KA ? KA.harmonie().a.r : 2; return 38 + ((r - 2 + 12) % 12); };
  /* Gesang: Alle Treffer führen eine einzige Linie weiter, statt jeder für sich zu klingeln. Jeder Ton liegt im Takt und im
     Akkord der Musik, hält, bis der nächste ihn ablöst, und kommt frühestens 0.3 Sekunden nach ihm. Ketten steigen, einzelne
     Treffer pendeln. Grosse Schritte bekommen einen Durchgangston aus der Tonleiter. k: Stufe der Kette */
  const DUR = [0, 2, 4, 5, 7, 9, 11], MOLL = [0, 2, 3, 5, 7, 8, 10], PENDEL = [1, 1, -1, 1, -1, -1]; let linie = null;
  function singe(k) {
    if (!H || !KA || !an()) return; k = Math.max(1, Math.min(8, k || 1)); const n = ac.currentTime + 0.015, alt = linie && n - linie.t < 4 ? linie : null;
    let t = KA.schlag(alt ? Math.max(n, alt.t + 0.3) : n), j = KA.takt(t); if (j && j.bis - t < 0.25) { t = j.bis; j = KA.takt(t); } if (t - n > 0.55) return;      // der nächste Ton steht schon
    const a = j ? j.a : KA.harmonie().a, tonart = j ? j.ton : KA.harmonie().ton, nr = alt ? alt.nr + 1 : 0, vor = alt ? alt.m : 0;
    const auf = !alt ? 1 : vor >= 81 ? -1 : vor <= 64 ? 1 : k > 1 ? (alt.auf < 0 && vor > 72 ? -1 : 1) : PENDEL[nr % 6], wunsch = alt ? vor + auf * 3.4 : 66 + Math.min(4, k) * 1.5;
    const reibt = (m, z) => { const q = j && j.mel.find((x) => z >= x.t - 0.01 && z < x.bis - 0.05); if (!q) return 0; const i = Math.abs(q.m - m) % 12; return i === 1 || i === 11 ? 6 : i === 2 || i === 10 ? 1.5 : 0; };
    let m = 0, best = 1e9; for (let q = 62; q <= 84; q++) if (a.t.includes(q % 12)) { const w = Math.abs(q - wunsch) + (q === vor ? 4 : 0) + reibt(q, t); if (w < best) { best = w; m = q; } }
    const q = j ? Math.max(0.24, KA.schlag(t + 0.24) - t) : 0.25, leiter = (a.q[0] === 'm' && a.r === tonart ? MOLL : DUR).map((x) => (x + tonart) % 12), dazwischen = [];
    if (alt && k > 1 && Math.abs(m - vor) > 2 && t - alt.t < 1.2 && t - n < 0.2 && (!j || j.bis - t - q > 0.3)) for (let x = Math.min(m, vor) + 1; x < Math.max(m, vor); x++) if (leiter.includes(x % 12) && ![1, 11].some((i) => a.t.includes((x + i) % 12)) && !reibt(x, t)) dazwischen.push(x);
    if (alt) for (const e of alt.griffe) e.ende(t);
    if (dazwischen.length) { const x = dazwischen.sort((c, d) => Math.abs(c - (m + vor) / 2) - Math.abs(d - (m + vor) / 2))[0]; stimme(x, t, q, k, a, false); t += q; }
    linie = { t, m, nr, auf, k, griffe: stimme(m, t, Math.max(0.45, Math.min(1.5, j ? j.bis - t : 1)), k, a, true) };
  }
  // Klarinette allein, bei längeren Ketten dazu Geige, dann Horn und Bratsche als zweite Stimme darunter
  function stimme(m, t, d, k, a, zwei) {
    const g = [], s = (art, h, v) => { const e = H.note(art, h, t, d, v, H.klang, 1, true); if (e) g.push(e); }; s('klarinette', m, 0.74); if (k > 1) s('violine', m, 0.5 + k * 0.03);
    if (zwei && k > 2) { let u = 0; for (let q = m - 3; q >= m - 9 && !u; q--) if (a.t.includes(q % 12)) u = q; if (u) { s('viola', u, 0.5); if (k > 4) s('horn', u, 0.46); } }
    return g;
  }
  // Ein weicher, liegender Akkord im Takt für die grossen Feuerwerke
  function decke(v, nach, arten) { if (!H || !KA || !an() || !selten('de', 700)) return; const t = KA.schlag(ac.currentTime + 0.015 + (nach || 0)), j = KA.takt(t), d = Math.max(0.6, Math.min(1.6, j ? j.bis - t : 1.2)); for (const m of KA.leiterVon(j ? j.a : KA.harmonie().a, 53, 3)) for (const art of arten || ['viola', 'horn']) H.note(art, m, t, d, v, H.klang); }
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
  const selten = (k, ms) => { const t = ac.currentTime * 1000; if (mal[k] && t - mal[k] < ms) return false; mal[k] = t; return true; };
  const K = {
    tausch: () => { zisch(0.08, { f: 3200, v: 0.07 }); nn('klotz', 60, 0, 0, 0.18); },
    nein: () => { nn('klotz', 58, 0, 0, 0.7); nn('klotz', 54, 0.1, 0, 0.6); nn('fagott', 46, 0, 0.12, 0.4); nn('fagott', 45, 0.12, 0.2, 0.36); },
    waehl: () => nn('klotz', 67, 0, 0, 0.32),
    // Jede Stufe der Kettenreaktion führt die Melodie weiter
    treffer: (k) => { zisch(0.2, { f: 2600, bis: 900, v: 0.13 }); singe(k); },
    funkt: () => { zisch(0.3, { f: 2400, bis: 7000, v: 0.22 }); decke(0.5); singe((linie ? linie.k : 1) + 2); },
    // Nachklang jeder Explosion: tiefes Grollen, dann knistert es leise aus. Reines Geräusch, ohne Töne
    knistern: (n) => { if (!selten('kn', 120)) return; n = n || 1; ton(82, 0.35 + n * 0.16, { bis: 27, v: 0.2 + n * 0.08, art: 'sine' }); zisch(0.5 + n * 0.22, { f: 700, bis: 90, v: 0.1 + n * 0.05, art: 'lowpass', nach: 0.05 }); for (let q = 0; q < 6 + n * 5; q++) zisch(0.03, { f: 3000 + Math.random() * 3500, v: 0.03 + Math.random() * 0.04, q: 2.5, nach: 0.2 + Math.random() * (0.35 + n * 0.25) }); },
    lunte: () => zisch(0.35, { f: 5200, bis: 3000, v: 0.09, q: 2 }),
    funke: () => { if (selten('f', 35)) zisch(0.07, { f: 4000 + Math.random() * 2500, v: 0.07, q: 3 }); },
    fall: () => { if (selten('l', 55)) { ton(150 + Math.random() * 30, 0.05, { v: 0.05, art: 'sine', bis: 90 }); nn('schachtel', 60, 0, 0, 0.1); } },
    mach: () => { if (!selten('ma', 40)) return; zisch(0.25, { f: 3000, bis: 5200, v: 0.06 }); decke(0.44); singe(3); },
    rakete: () => { if (!selten('r', 60)) return; zisch(0.45, { f: 900, bis: 5200, v: 0.26 }); singe(2); },
    boeller: () => { if (!selten('b', 60)) return; ton(150, 0.42, { bis: 34, v: 0.5, art: 'sine' }); zisch(0.42, { f: 900, bis: 120, v: 0.42, art: 'lowpass' }); zisch(0.12, { f: 3000, v: 0.16 }); nn('trommel', 36, 0, 0, 0.9); nn('pauke', bass(), 0, 0, 0.6); },
    rad: () => { zisch(0.6, { f: 700, bis: 5000, v: 0.12 }); decke(0.5); singe(3); },
    komet: () => { ton(1500, 0.3, { bis: 170, v: 0.09, art: 'sawtooth' }); ton(120, 0.7, { bis: 26, v: 0.6, art: 'sine', nach: 0.26 }); zisch(0.7, { f: 1400, bis: 80, v: 0.5, art: 'lowpass', nach: 0.26 }); nn('trommel', 36, 0.26, 0, 0.9); nn('pauke', bass(), 0.26, 0, 0.7); decke(0.62, 0.2, ['posaune', 'horn']); singe(4); },
    nova: () => {
      zisch(0.42, { f: 300, bis: 6000, v: 0.16 }); ton(110, 1.1, { bis: 24, v: 0.6, art: 'sine', nach: 0.42 }); zisch(1.1, { f: 2600, bis: 70, v: 0.5, art: 'lowpass', nach: 0.42 }); if (!selten('no', 300)) return;
      nn('trommel', 36, 0.42, 0, 0.9); nn('pauke', bass(), 0.42, 0, 0.8); decke(0.7, 0.36, ['viola', 'horn', 'posaune']); singe(6);
    },
    // Zwei gebundene Töne aufwärts, der zweite hält bis zur Landung die Luft an
    sprung: () => { const t = toene(48, 3); nn('fagott', t[0], 0, 0.22, 0.6); nn('fagott', t[2], 0.24, 0.34, 0.6); },
    landung: () => { ton(210, 0.24, { bis: 46, v: 0.42, art: 'sine' }); zisch(0.16, { f: 1500, bis: 500, v: 0.22 }); nn('trommel', 38, 0, 0, 0.6); nn('pauke', bass(), 0, 0, 0.6); },
    glut: () => { if (!selten('g', 80)) return; zisch(0.55, { f: 500, bis: 2600, v: 0.3, q: 0.6 }); ton(95, 0.4, { bis: 190, v: 0.16, art: 'sine' }); decke(0.42); },
    glimm: () => zisch(0.3, { f: 5200, bis: 2600, v: 0.05 }),
    holz: () => { if (!selten('h', 70)) return; ton(230, 0.09, { bis: 120, v: 0.24, art: 'square' }); zisch(0.1, { f: 1100, v: 0.28, q: 1.6 }); nn('klotz', 56, 0, 0, 0.36); },
    glas: () => { if (!selten('gl', 80)) return; for (let i = 0; i < 2; i++) ton(1700 + Math.random() * 900, 0.16, { v: 0.035, nach: i * 0.05, art: 'sine' }); zisch(0.16, { f: 6000, v: 0.1 }); },
    stein: () => { if (!selten('s', 30)) return; zisch(0.2, { f: 620, bis: 200, v: 0.42, art: 'lowpass' }); ton(120, 0.1, { bis: 60, v: 0.2, art: 'square' }); nn('trommel', 41, 0, 0, 0.45); },
    klirr: () => { if (!selten('k', 60)) return; ton(1250, 0.12, { v: 0.05, art: 'square', bis: 1100 }); nn('tamburin', 60, 0, 0, 0.36); },
    asche: () => { if (selten('a', 40)) zisch(0.17, { f: 1100, bis: 420, v: 0.12 }); },
    zisch: () => { if (selten('z', 90)) zisch(0.5, { f: 6000, bis: 2000, v: 0.14 }); },
    wuchs: () => { nn('fagott', 41, 0, 0.16, 0.5); nn('fagott', 43, 0.16, 0.22, 0.5); },
    miau: () => { ton(620, 0.14, { bis: 880, v: 0.06, art: 'sawtooth' }); ton(880, 0.24, { bis: 480, v: 0.06, art: 'sawtooth', nach: 0.13 }); nn('oboe', 75, 0, 0.13, 0.55); nn('oboe', 81, 0.12, 0.12, 0.6); nn('oboe', 74, 0.24, 0.2, 0.5); },
    knall: () => { K.boeller(); [50, 49, 48].forEach((m, q) => nn('posaune', m, 0.14 + q * 0.24, q === 2 ? 0.5 : 0.24, 0.55)); },
    ziel: () => { if (selten('zi', 180)) nn('schachtel', 60, 0, 0, 0.24); },
    zielvoll: () => { if (!selten('zv', 400)) return; decke(0.6); singe(5); },
    strich: () => { zisch(0.22, { f: 2200, bis: 5200, v: 0.42, q: 0.7, an: 0.03 }); zisch(0.75, { f: 800, bis: 2600, v: 0.3, nach: 0.2, an: 0.06, q: 0.5 }); },
    klick: () => { zisch(0.03, { f: 2600, v: 0.08 }); nn('klotz', 62, 0, 0, 0.42); },
    schub: () => { zisch(0.26, { f: 500, bis: 1100, v: 0.2, q: 0.7, an: 0.05 }); nn('schachtel', 60, 0.02, 0, 0.6); nn('klotz', 50, 0.24, 0, 0.4); },
    // Bronze, Silber, Gold: jeder Schlag eine Stufe höher und voller
    stern: (k) => { k = Math.max(0, Math.min(2, k || 0)); const g0 = fanfare && ac.currentTime - fanfare.t < 14 ? fanfare.g : grund(), g = g0 + [0, 4, 7][k]; for (const m of [g, g + 4 - (k === 1 ? 1 : 0), g + 7 + (k === 1 ? 1 : 0)].slice(0, k + 1).concat(g + 12)) { nn('trompete', m, 0, 0.5, 0.5); nn('horn', m - 12, 0, 0.6, 0.6); } nn('pauke', 38 + (g0 + 10) % 12, 0, 0, 0.6 + k * 0.15); if (k > 1) nn('becken', 60, 0, 0, 0.3); },
    // Jeder übrige Zug trägt die Melodie weiter, mit immer vollerer Besetzung
    rest: (n) => { zisch(0.2, { f: 1800, bis: 4200, v: 0.1 }); singe(1 + (n || 1)); },
    // letztes Ziel erreicht: ein grosser Schlag, dann langsam die Harfe aufwärts
    geschafft: () => { zisch(0.5, { f: 900, bis: 7000, v: 0.2 }); ton(130, 0.7, { bis: 32, v: 0.5, art: 'sine' }); const t = toene(55, 5); nn('becken', 60, 0, 0, 0.36); nn('trommel', 36, 0, 0, 0.9); t.forEach((m, q) => nn('harfe', m, 0.05 + q * 0.13, 1.4, 0.55)); },
    // Siegkarte: Aufschlag des Hölzchens, Rechenmaschine, Rakete am Himmel, Stempel
    stempel: () => { ton(170, 0.22, { bis: 50, v: 0.5, art: 'sine' }); zisch(0.1, { f: 1900, v: 0.24 }); nn('trommel', 38, 0, 0, 0.8); nn('klotz', 54, 0, 0, 0.7); },
    tick: (k) => { if (selten('ti', 200)) nn('harfe', (fanfare ? fanfare.g : grund()) + [0, 4, 7, 12, 16, 19, 24][Math.min(6, Math.floor((k || 0) * 7))], 0, 1, 0.4); },
    platz: () => { if (!selten('pl', 70)) return; ton(120, 0.3, { bis: 40, v: 0.2, art: 'sine' }); zisch(0.5, { f: 3200, bis: 900, v: 0.12 }); zisch(0.35, { f: 6500, v: 0.05, nach: 0.25, q: 3 }); },
    bestwert: () => { const g = fanfare ? fanfare.g : grund(); [0, 4, 7, 12].forEach((n, q) => { nn('horn', g + n, q * 0.17, q === 3 ? 0.8 : 0.17, 0.6); nn('violine', g + n + 12, q * 0.17, q === 3 ? 0.8 : 0.17, 0.5); }); },
    // Fanfare in der Tonart des Stücks, darunter das Leitmotiv
    sieg: () => {
      const g = grund(), s = 0.115, li = [], N = (art, m, z, l, v) => li.push([art, m, z, l, v]); fanfare = { g, t: ac.currentTime }; if (KA) { KA.stopp(260); dran = ''; } szene = null;
      [[0, 0, 1], [0, 1, 1], [0, 2, 1], [4, 3, 3], [0, 6, 1], [4, 7, 1], [7, 8, 5], [9, 13, 1], [7, 14, 1], [12, 15, 9]].forEach(([n, p, l]) => { for (const [art, o, v] of [['trompete', 0, 0.78], ['violine', 12, 0.66], ['floete', 12, 0.4], ['horn', -12, 0.7]]) N(art, g + n + o, p * s, l * s * 0.92, v); });
      for (const [akk, p, l] of [[[0, 4, 7], 0, 5.6], [[5, 9, 12], 6, 1.8], [[0, 4, 7], 8, 4.6], [[-1, 2, 7], 13, 1.9], [[0, 4, 7, 12], 15, 9]]) { for (const n of akk) { N('viola', g + n, p * s, l * s, 0.6); N('posaune', g + n - 12, p * s, l * s, 0.6); } N('bass', g + akk[0] - 24, p * s, l * s, 0.85); N('cello', g + akk[0] - 12, p * s, l * s, 0.7); N('pauke', 38 + (g + akk[0] + 10) % 12, p * s, 0, 0.6); }
      N('becken', 60, 15 * s, 0, 0.4); [0, 4, 7, 12, 16, 19, 24].forEach((n, q) => N('harfe', g + n, (15 + q * 0.45) * s, 1.4, 0.6)); fanfareSpiel(li);
    },
    aus: () => { const g = grund(), li = []; if (KA) { KA.stopp(300); dran = ''; } szene = null; [[7, 'klarinette'], [5, 'klarinette'], [3, 'fagott'], [2, 'fagott'], [0, 'fagott']].forEach(([n, a], q) => li.push([a, g + n - (a === 'fagott' ? 12 : 0), q * 0.24, q === 4 ? 0.9 : 0.22, 0.66])); li.push(['pizz', g - 12, 1.7, 0.6, 0.7], ['bass', g - 24, 0.96, 0.8, 0.5]); fanfareSpiel(li); zisch(0.9, { f: 4500, bis: 700, v: 0.16, nach: 0.5 }); },
    kauf: () => { const t = toene(79, 3); t.slice(0, 2).forEach((m, q) => nn('harfe', m - 12, q * 0.14, 1, 0.55)); },
    warn: () => { nn('klotz', 72, 0, 0, 0.8); nn('klotz', 72, 0.16, 0, 0.8); nn('tremolo', 56, 0, 0.4, 0.5); },
  };
  M.Ton = {
    start, spiel: (n, a) => { if (ac && an() && K[n]) try { K[n](a); } catch (e) { /* Ton ist nie wichtig genug für einen Abbruch */ } },
    /** Lautstärken von 0 bis 10 */
    setze: (t, m) => { laut = t / 10; mus = m / 10; if (H) H.stumm = mus <= 0; if (ac) pegel(30); },
    szene: spiele,
    /** knapp: fast kein Holz mehr */
    spannung: (o) => { if (KA) KA.spannung(o); },
    _pruef: () => ({ linie, ac, H, KA, K, dran, bereit: O.bereit(), stimmen: H ? H.aktiv.size : 0 }),
    /* Nur für Messungen (tools/orchester.html): spielt eine ganze Partie ohne Lautsprecher in einen Puffer.
       liste: [Sekunde, Geräusch, Angabe] · wege: welche Wege des Mischpults zu hören sind */
    async _probe(sek, sz, liste, wege, knappAb) {
      await O.lade(); mische(new OfflineAudioContext(2, 44100 * sek, 44100)); szene = sz; dran = ''; solo = false; linie = null; for (const k in mal) delete mal[k]; besetze(); for (const k of ['musik', 'stich', 'klang']) if (!wege.includes(k)) { const v = ac.createGain(); v.gain.value = 0; pult[k].disconnect(); }
      let i = 0; liste = liste.slice().sort((a, b) => a[0] - b[0]);
      for (let t = 0; t < sek; t += 0.1) ac.suspend(t).then(() => { if (knappAb && t > knappAb) KA.spannung({ knapp: true }); while (i < liste.length && liste[i][0] <= t) { const e = liste[i++]; if (e[1] === 'szene') spiele(e[2]); else K[e[1]](e[2]); } KA.plane(); ac.resume(); });
      return ac.startRendering();
    },
  };
  O.lade();
})();
