/* Matchle – Rechenspieler.
   Liefert im Spiel die Tipps und spielt beim Bauen der Level Probe. */
(function (G) {
  'use strict';
  const M = G.Matchle = G.Matchle || {};
  const K = M.Kern;

  // Wie viel „Arbeit“ steckt noch in einem Ziel?
  const LAST = {
    farbe: 1, asche: 3, kiste: 3, kette: 3, kohle: 3, eis: 3, wachs: 4, siegel: 6, mauer: 2.5, zuender: 6, paket: 6,
    granit: 9, rauch: 1.5, laterne: 4, gitter: 1, spinne: 6, honig: 3, katze: 8, chamaeleon: 4, tresor: 7, wirbel: 6,
    birne: 7, kugel: 5, maulwurf: 8, loescher: 6, zwilling: 6, geist: 9, speier: 4,
  };
  const WERT = [0, 4, 4, 4, 5, 9, 9, 13, 4.5, 4.5, 4, 6, 5.5, 6.5, 5, 5.5, 5.5, 9, 6, 6, 6, 11];

  function bewerte(S) {
    if (S.status === 'sieg' || K.gewonnen(S)) return 1e6 + S.mv * 50 + S.punkte / 100;
    let v = S.mv * 1.2;
    if (S.el) v += S.punkte / 90;
    const will = {}, farb = {};
    for (const g of S.ziele) if (g.r > 0) {
      if (g.t === 'farbe') { farb[g.c] = 1; v -= g.r * 1.6; } else { will[g.t] = 1; v -= g.r * LAST[g.t]; }
    }
    const w = S.w, st = S.L._st;
    for (let i = 0; i < S.z.length; i++) {
      const z = S.z[i];
      if (!z) continue;
      if (z.bed && will.asche) v -= (z.bed - 1) * 2.5;
      if (z.cov) { const t = z.cov.t; if (will[t]) v -= t === 'katze' ? z.cov.hp * 6 : (z.cov.hp - 1) * 2.5; else v -= 1.2; }
      if (z.gl) v += 0.35;
      const it = z.it;
      if (!it) continue;
      if (it.k === 0) {
        if (it.sp) v += WERT[it.sp];
        else if (it.t === 'zuender') v -= it.hp < 4 ? 9 : 0;
        else if (it.t === 'schluessel' && will.gitter) v -= 9;
      } else if (it.k === 1) {
        if (it.t === 'paket') { let d = 0; for (let q = i; q >= 0 && !st.aus[q] && d < 12; q = st.ab[q]) d++; v -= d * 3; } else if (will[it.t]) v -= (it.hp - 1) * 2.5; else v -= 0.6;
      } else if (it.t === 'teil') continue;
      else if (will[it.t]) {
        if (it.t === 'laterne') v -= it.hp * 3.2;
        else if (it.t === 'speier') v -= it.hp * 3.4;
        else if (it.t === 'zwilling') v += it.hp > 1 ? 2.2 : 0;
        else if (it.t === 'maulwurf' || it.t === 'gitter' || it.t === 'birne') { /* zählt schon über das Ziel */ } else v -= (it.hp - 1) * 3;
      } else v -= it.t === 'wachs' ? 1.5 : it.t === 'gitter' || it.t === 'maulwurf' ? 0 : it.hp * 0.7;
    }
    return v;
  }

  // Bester Zug nach Vorausrechnen. fremd = Startwert für ein anderes Nachfüllen: der Bot kennt die Zukunft nicht
  // patzer = Chance, nur irgendeinen der sechs besten Züge zu nehmen (so spielt er eher wie ein Mensch)
  function bester(S, fremd, proben, patzer) {
    const zs = K.zuege(S), rang = patzer ? [] : null;
    if (!zs.length) return null;
    let best = null, bv = -1e9;
    for (const m of zs) {
      let v = 0; const n = proben || 1;
      for (let q = 0; q < n; q++) {
        const T = K.klon(S);
        if (fremd != null) T.r = (fremd + q * 7919) | 0;
        K.zug(T, m, false);
        v += bewerte(T);
      }
      v /= n;
      if (rang) rang.push([v, m]);
      if (v > bv) { bv = v; best = m; }
    }
    if (rang && bv < 1e6) {
      const o = { r: (fremd || 1) ^ 0x5bd1e995 };
      if (K.rnd(o) < patzer) { rang.sort((a, b) => b[0] - a[0]); best = rang[Math.floor(K.rnd(o) * Math.min(6, rang.length))][1]; }
    }
    return best;
  }

  // Ganze Partie. Gibt Zugliste und Ergebnis zurück
  function partie(L, seed, kappe, o) {
    o = o || {};
    const S = K.neu(L, seed, {});
    S.mv = kappe;
    const ms = [];
    let f = (seed * 31 + 17) | 0;
    while (S.status === 'spiel') {
      f = (f * 1103515245 + 12345) | 0;
      const m = bester(S, o.hellsicht ? null : f, o.proben || 1, o.patzer || 0);
      if (!m) return { ok: false, n: ms.length, ms, grund: 'kein Zug' };
      ms.push(m);
      K.zug(S, m, false);
    }
    return { ok: S.status === 'sieg', n: ms.length, ms, S };
  }

  // Gespeicherte Lösung nachspielen: true nur, wenn jeder Zug erlaubt ist und am Ende gewonnen wird
  function pruefe(L, seed, loesung) {
    const S = K.neu(L, seed, {});
    const ms = K.entpacke(L.w, loesung);
    for (const m of ms) {
      if (S.status !== 'spiel' || !K.erlaubt(S, m)) return { ok: false, S };
      K.zug(S, m, false);
    }
    return { ok: S.status === 'sieg', rest: S.mv, S };
  }

  M.Bot = { bewerte, bester, partie, pruefe };
})(typeof self !== 'undefined' ? self : this);
