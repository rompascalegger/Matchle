/* Matchle – Ton. Alles wird live per WebAudio erzeugt, es gibt keine Klangdateien. */
(function () {
  'use strict';
  const M = self.Matchle;
  let ac = null, haupt, musik, rausch, an = true, mus = true, takt = null, schritt = 0, naechst = 0;
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const kom = ac.createDynamicsCompressor(); kom.threshold.value = -16; kom.ratio.value = 5; kom.connect(ac.destination);
    haupt = ac.createGain(); haupt.gain.value = an ? 0.55 : 0; haupt.connect(kom);
    musik = ac.createGain(); musik.gain.value = mus ? 0.16 : 0; musik.connect(kom);
    const n = ac.sampleRate * 1.5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; rausch = b;
    if (mus) spiele();
  }
  function ton(f, dauer, o) {
    if (!ac || !an) return; o = o || {}; const t = ac.currentTime + (o.nach || 0), q = ac.createOscillator(), g = ac.createGain();
    q.type = o.art || 'triangle'; q.frequency.setValueAtTime(f, t); if (o.bis) q.frequency.exponentialRampToValueAtTime(Math.max(20, o.bis), t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.an || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    q.connect(g); g.connect(o.ziel || haupt); q.start(t); q.stop(t + dauer + 0.03);
  }
  function zisch(dauer, o) {
    if (!ac || !an) return; o = o || {}; const t = ac.currentTime + (o.nach || 0), q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    q.buffer = rausch; q.loop = true; f.type = o.art || 'bandpass'; f.Q.value = o.q || 0.9; f.frequency.setValueAtTime(o.f || 1800, t); if (o.bis) f.frequency.exponentialRampToValueAtTime(o.bis, t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.an || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    q.connect(f); f.connect(g); g.connect(haupt); q.start(t, Math.random()); q.stop(t + dauer + 0.03);
  }
  const LEITER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const hz = (n) => 330 * Math.pow(2, n / 12);
  const mal = {};                                   // gleiche Klänge nicht im selben Augenblick stapeln
  const selten = (k, ms) => { const t = performance.now(); if (mal[k] && t - mal[k] < ms) return false; mal[k] = t; return true; };
  const K = {
    tausch: () => { ton(420, 0.09, { bis: 620, v: 0.16 }); zisch(0.07, { f: 3200, v: 0.05 }); },
    nein: () => { ton(210, 0.12, { bis: 150, art: 'square', v: 0.07 }); ton(180, 0.14, { bis: 120, art: 'square', v: 0.07, nach: 0.1 }); },
    waehl: () => ton(700, 0.05, { v: 0.09 }),
    treffer: (k) => { const n = LEITER[Math.min(12, (k || 1) - 1)]; ton(hz(n), 0.22, { v: 0.24 }); ton(hz(n + 7), 0.2, { v: 0.13, nach: 0.045 }); ton(hz(n + 12), 0.26, { v: 0.1, nach: 0.09, art: 'sine' }); zisch(0.2, { f: 2600, bis: 900, v: 0.14 }); },
    funke: () => { if (selten('f', 35)) zisch(0.07, { f: 4000 + Math.random() * 2500, v: 0.07, q: 3 }); },
    fall: () => { if (selten('l', 28)) ton(150 + Math.random() * 60, 0.05, { v: 0.09, art: 'sine', bis: 90 }); },
    mach: () => { ton(hz(12), 0.12, { v: 0.16 }); ton(hz(16), 0.12, { v: 0.16, nach: 0.06 }); ton(hz(19), 0.24, { v: 0.18, nach: 0.12 }); },
    rakete: () => { if (!selten('r', 60)) return; ton(480, 0.42, { bis: 1900, v: 0.09, art: 'sawtooth' }); zisch(0.45, { f: 900, bis: 5200, v: 0.24 }); },
    boeller: () => { if (!selten('b', 60)) return; ton(150, 0.42, { bis: 34, v: 0.62, art: 'sine' }); zisch(0.42, { f: 900, bis: 120, v: 0.5, art: 'lowpass' }); zisch(0.12, { f: 3000, v: 0.2 }); },
    rad: () => { for (let i = 0; i < 9; i++) ton(hz(LEITER[i]), 0.1, { v: 0.09, nach: i * 0.042, art: 'square' }); zisch(0.6, { f: 700, bis: 5000, v: 0.14 }); },
    komet: () => { ton(1500, 0.3, { bis: 170, v: 0.13, art: 'sawtooth' }); ton(120, 0.7, { bis: 26, v: 0.7, art: 'sine', nach: 0.26 }); zisch(0.7, { f: 1400, bis: 80, v: 0.6, art: 'lowpass', nach: 0.26 }); },
    nova: () => { ton(110, 0.45, { bis: 700, v: 0.2, art: 'sawtooth' }); zisch(0.42, { f: 300, bis: 6000, v: 0.2 }); ton(110, 1.1, { bis: 24, v: 0.75, art: 'sine', nach: 0.42 }); zisch(1.1, { f: 2600, bis: 70, v: 0.65, art: 'lowpass', nach: 0.42 }); },
    sprung: () => ton(260, 0.2, { bis: 780, v: 0.17, art: 'square' }),
    landung: () => { ton(190, 0.16, { bis: 60, v: 0.34, art: 'sine' }); zisch(0.12, { f: 1500, v: 0.18 }); },
    glut: () => { if (!selten('g', 80)) return; zisch(0.55, { f: 500, bis: 2600, v: 0.32, q: 0.6 }); ton(95, 0.4, { bis: 190, v: 0.22, art: 'sine' }); },
    glimm: () => zisch(0.3, { f: 5200, bis: 2600, v: 0.05 }),
    holz: () => { if (!selten('h', 30)) return; ton(230, 0.09, { bis: 120, v: 0.3, art: 'square' }); zisch(0.1, { f: 1100, v: 0.3, q: 1.6 }); },
    glas: () => { if (!selten('gl', 30)) return; for (let i = 0; i < 4; i++) ton(1900 + Math.random() * 2600, 0.14, { v: 0.07, nach: i * 0.028, art: 'sine' }); zisch(0.12, { f: 6000, v: 0.12 }); },
    stein: () => { if (!selten('s', 30)) return; zisch(0.2, { f: 620, bis: 200, v: 0.45, art: 'lowpass' }); ton(120, 0.1, { bis: 60, v: 0.25, art: 'square' }); },
    klirr: () => { if (!selten('k', 60)) return; ton(1250, 0.12, { v: 0.09, art: 'square', bis: 1100 }); ton(1840, 0.1, { v: 0.05, art: 'square' }); },
    asche: () => { if (selten('a', 40)) zisch(0.17, { f: 1100, bis: 420, v: 0.13 }); },
    zisch: () => { if (selten('z', 90)) zisch(0.5, { f: 6000, bis: 2000, v: 0.14 }); },
    wuchs: () => { ton(120, 0.24, { bis: 250, v: 0.15, art: 'sine' }); ton(170, 0.2, { bis: 330, v: 0.09, art: 'sine', nach: 0.08 }); },
    miau: () => { ton(620, 0.14, { bis: 880, v: 0.12, art: 'sawtooth' }); ton(880, 0.24, { bis: 480, v: 0.12, art: 'sawtooth', nach: 0.13 }); },
    knall: () => { K.boeller(); ton(600, 0.5, { bis: 110, v: 0.15, art: 'sawtooth', nach: 0.1 }); },
    ziel: () => { if (selten('zi', 45)) ton(hz(19 + Math.floor(Math.random() * 3) * 2), 0.12, { v: 0.1, art: 'sine' }); },
    zielvoll: () => { [12, 16, 19, 24].forEach((n, i) => ton(hz(n), 0.18, { v: 0.16, nach: i * 0.07 })); },
    strich: () => { zisch(0.22, { f: 2200, bis: 5200, v: 0.42, q: 0.7, an: 0.03 }); zisch(0.75, { f: 800, bis: 2600, v: 0.3, nach: 0.2, an: 0.06, q: 0.5 }); },
    klick: () => { ton(520, 0.05, { v: 0.12, bis: 420 }); zisch(0.03, { f: 2600, v: 0.08 }); },
    schub: () => { zisch(0.26, { f: 500, bis: 1100, v: 0.2, q: 0.7, an: 0.05 }); ton(130, 0.08, { v: 0.2, nach: 0.24, art: 'sine' }); },
    stern: (k) => { const b = [12, 16, 19][k || 0]; ton(hz(b), 0.4, { v: 0.22 }); ton(hz(b + 12), 0.45, { v: 0.12, nach: 0.04, art: 'sine' }); zisch(0.25, { f: 5000, v: 0.12 }); },
    sieg: () => [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => { ton(hz(n), 0.26, { v: 0.2, nach: i * 0.105 }); ton(hz(n - 12), 0.24, { v: 0.12, nach: i * 0.105, art: 'square' }); }),
    aus: () => { [7, 4, 2, -1].forEach((n, i) => ton(hz(n), 0.36, { v: 0.17, nach: i * 0.19 })); zisch(0.9, { f: 4500, bis: 700, v: 0.16, nach: 0.6 }); },
    kauf: () => { ton(hz(19), 0.09, { v: 0.16, art: 'square' }); ton(hz(24), 0.26, { v: 0.16, art: 'square', nach: 0.08 }); },
    warn: () => { ton(hz(3), 0.12, { v: 0.12, art: 'square' }); ton(hz(3), 0.12, { v: 0.12, art: 'square', nach: 0.17 }); },
  };
  // Leise Spieldose: Walzer im Dreiertakt, der sich aus wenigen Mustern immer neu zusammensetzt
  const BASS = [[0, 7], [-3, 4], [5, 9], [-5, 2]], MEL = [[12, 16, 19, 16, 14, 12], [9, 12, 16, 14, 12, 9], [17, 16, 14, 12, 14, 16], [14, 11, 14, 19, 17, 14]];
  function spiele() {
    if (takt || !ac) return; naechst = ac.currentTime + 0.1;
    takt = setInterval(() => {
      if (document.hidden) { naechst = Math.max(naechst, ac.currentTime + 0.1); return; }
      while (naechst < ac.currentTime + 0.35) {
        const t = schritt % 6, akk = Math.floor(schritt / 6) % 4, runde = Math.floor(schritt / 24), nach = naechst - ac.currentTime, zupf = (n, v, d) => { const f = 262 * Math.pow(2, n / 12), q = ac.createOscillator(), g = ac.createGain(), z = ac.currentTime + Math.max(0, nach); q.type = 'triangle'; q.frequency.value = f; g.gain.setValueAtTime(0.0001, z); g.gain.exponentialRampToValueAtTime(v, z + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, z + d); q.connect(g); g.connect(musik); q.start(z); q.stop(z + d + 0.05); };
        if (t === 0) zupf(BASS[akk][0] - 12, 0.7, 0.9); if (t === 2 || t === 4) { zupf(BASS[akk][1], 0.25, 0.4); zupf(BASS[akk][0] + 4, 0.2, 0.4); }
        const m = MEL[(akk + (runde % 3)) % 4]; if ((schritt * 7 + runde * 3) % 5 !== 0 && runde % 4 !== 3) zupf(m[(t + runde) % 6], 0.42, 0.75);
        schritt++; naechst += 0.235;
      }
    }, 90);
  }
  function stumm() { clearInterval(takt); takt = null; }
  M.Ton = {
    start, spiel: (n, a) => { if (ac && an && K[n]) try { K[n](a); } catch (e) { /* Ton ist nie wichtig genug für einen Abbruch */ } },
    setze: (t, m) => { an = t; mus = m; if (!ac) return; haupt.gain.value = an ? 0.55 : 0; musik.gain.value = mus ? 0.16 : 0; if (mus) spiele(); else stumm(); },
  };
})();
