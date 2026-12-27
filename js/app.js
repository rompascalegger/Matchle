/* Matchle – Ablauf: Regal, Schachtel, Spiel, Karten, Laden, Handbuch und Spielstand. */
(function () {
  'use strict';
  const M = self.Matchle, K = M.Kern, V = M.Brett, B = M.Zeichnen, E = M.Effekte, T = M.Ton, Bot = M.Bot;
  const $ = (s, w) => (w || document).querySelector(s), $$ = (s, w) => [...(w || document).querySelectorAll(s)];
  const LV = M.LEVEL, MAX = LV.length, WERKZEUG = M.POWERUPS.filter((p) => p.art === 'wz'), START = M.POWERUPS.filter((p) => p.art === 'st');
  const bildEl = (n, a, g) => `<canvas data-bild="${n}${a == null ? '' : ':' + a}" data-g="${g || 48}" aria-hidden="true"></canvas>`;
  const STERN = bildEl('stern', 1, 26), zahl = M.zahl;
  const EN = M.ENDLOS, ENDPREIS = Object.fromEntries(EN.laden);

  // ---------- Spielstand ----------
  const SCHL = 'matchle.v1';
  /* st: Sterne je geschafftem Level (0 bis 3) · pk: bestes Ergebnis je Level · s: Sterne zum Ausgeben · el: Rekord im Endlos-Level
     lt, lm: Lautstärke von Geräuschen und Musik, 0 bis 10 */
  const NEU = () => ({ lvl: 1, st: {}, pk: {}, s: 5, se: 0, el: null, inv: {}, ver: {}, lt: 8, lm: 6, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches, tut: {}, frei: {} });
  // Spielstände der ersten Fassung: Funken werden zu Sternen, An/Aus wird zu Lautstärke
  function umzug(r) {
    if (r.s == null) { r.s = Object.values(r.st || {}).reduce((x, y) => x + y, 0) + Math.round((r.f || 0) / 25); if (r.ton === false) r.lt = 0; if (r.mus === false) r.lm = 0; }
    delete r.f; delete r.ton; delete r.mus; return r;
  }
  let sp = NEU();
  try { const r = JSON.parse(localStorage.getItem(SCHL)); if (r && r.lvl >= 1) sp = Object.assign(sp, umzug(r)); } catch (e) { /* leerer oder kaputter Spielstand: neu anfangen */ }
  // Reicht ein früherer Bestwert nach neuen Schwellen für mehr, gibt es die Sterne nachträglich
  for (const nr in sp.pk) { const L = M.LEVEL[nr - 1], n = L ? L.st.filter((g) => sp.pk[nr] >= g).length : 0; if (n > (sp.st[nr] || 0)) { sp.s += n - (sp.st[nr] || 0); sp.st[nr] = n; } }
  const merke = () => { try { localStorage.setItem(SCHL, JSON.stringify(sp)); } catch (e) { /* privater Modus: Spielstand gilt nur für diese Sitzung */ } };
  const hab = (id) => sp.inv[id] || 0, gib = (id, n) => { sp.inv[id] = hab(id) + n; };
  const offen = (p) => sp.lvl >= p.ab;
  function geld() { $$('[data-geld]').forEach((e) => { e.textContent = sp.s; }); }

  // ---------- Schirmwechsel: Papier, das wegbrennt ----------
  let schirmName = 'regal';
  function zeige(n) { schirmName = n; document.body.classList.remove('finale'); for (const s of ['regal', 'schachtel', 'spiel']) $('#' + s).hidden = s !== n; }
  let rauschen = null, brennt = false;
  function brandFeld(w, h) {
    const g = 9, p = []; for (let i = 0; i < 3; i++) { const n = g * (1 << i) + 2; p.push([n, Float32Array.from({ length: n * n }, () => Math.random())]); }
    const o = new Float32Array(w * h), m = Math.max(w, h); let mx = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0, a = 0.55; for (const [n, q] of p) { const u = x / m * (n - 2), t = y / m * (n - 2), i = u | 0, j = t | 0, fx = u - i, fy = t - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); v += a * ((q[j * n + i] * (1 - sx) + q[j * n + i + 1] * sx) * (1 - sy) + (q[(j + 1) * n + i] * (1 - sx) + q[(j + 1) * n + i + 1] * sx) * sy); a *= 0.5; } const d = Math.hypot(x / w - 0.5, (y / h - 0.5) * h / w) * 1.25; o[y * w + x] = v * 0.62 + d; mx = Math.max(mx, o[y * w + x]); }
    return { o, mx };
  }
  function brennwechsel(tun, farbe) {
    if (sp.ruhig || document.hidden) { tun(); return Promise.resolve(); }
    if (brennt) { tun(); return Promise.resolve(); } brennt = true;
    const v = $('#brand'), c = v.getContext('2d'), W = innerWidth, H = innerHeight, q = Math.max(W, H) / 190, w = Math.ceil(W / q), h = Math.ceil(H / q);
    v.width = W; v.height = H; v.style.display = 'block'; rauschen = brandFeld(w, h);
    const papier = document.createElement('canvas'); papier.width = W; papier.height = H; { const g = papier.getContext('2d'); g.fillStyle = farbe || '#d8352a'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(31,18,53,.16)'; g.beginPath(); for (let y = 0, z = 0; y < H; y += 12, z++) for (let x = (z % 2) * 6; x < W; x += 12) { g.moveTo(x + 2.6, y); g.arc(x, y, 2.6, 0, 7); } g.fill(); g.strokeStyle = '#fbeed3'; g.lineWidth = 10; g.strokeRect(16, 16, W - 32, H - 32); }
    const mk = document.createElement('canvas'), rd = document.createElement('canvas'); mk.width = rd.width = w; mk.height = rd.height = h; const mc = mk.getContext('2d'), rc = rd.getContext('2d'), mi = mc.createImageData(w, h), ri = rc.createImageData(w, h);
    return new Promise((fertig) => {
      let t0 = 0, phase = 0;
      const lauf = (t) => {
        if (!t0) t0 = t; const s = t - t0;
        if (phase === 0) {
          const a = Math.min(1, s / 210), e = 1 - (1 - a) ** 3; c.clearRect(0, 0, W, H); c.drawImage(papier, 0, H * (1 - e)); c.fillStyle = B.TUSCHE; c.fillRect(0, H * (1 - e) - 6, W, 6);
          if (a >= 1) { phase = 1; tun(); T.spiel('strich'); t0 = t + 30; } requestAnimationFrame(lauf); return;
        }
        const a = Math.max(0, Math.min(1, s / 760)), sw = a * (rauschen.mx + 0.16) + 0.14 * a, o = rauschen.o, M1 = mi.data, R1 = ri.data;
        for (let i = 0; i < o.length; i++) { const d = o[i] - sw, k = i * 4; M1[k + 3] = d <= 0 ? 0 : d > 0.02 ? 255 : d * 12750; let r = 0, g = 0, b = 0, al = 0; if (d > -0.03 && d < 0.035) { r = 255; g = d < 0.008 ? 224 : 138; b = d < 0.008 ? 130 : 30; al = 255; } else if (d >= 0.035 && d < 0.15) { r = 42; g = 16; b = 26; al = 235 * (1 - (d - 0.035) / 0.115); } R1[k] = r; R1[k + 1] = g; R1[k + 2] = b; R1[k + 3] = al; }
        mc.putImageData(mi, 0, 0); rc.putImageData(ri, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.drawImage(papier, 0, 0); c.imageSmoothingEnabled = true; c.globalCompositeOperation = 'destination-in'; c.drawImage(mk, 0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.drawImage(rd, 0, 0, W, H);
        if (a >= 1) { v.style.display = 'none'; brennt = false; fertig(); } else requestAnimationFrame(lauf);
      };
      requestAnimationFrame(lauf);
    });
  }

  // ---------- Regal ----------
  const sterneIn = (b) => { let n = 0; for (let i = 1; i <= 10; i++) n += sp.st[b * 10 + i] || 0; return n; };
  function regal(zurueck) {
    const von = zurueck != null && zurueck !== '' ? +zurueck : -1; zeige('regal'); V.leer(); T.szene({ was: 'regal' }); document.documentElement.style.setProperty('--grund', '#1c1238'); geld();
    const nr = Math.min(sp.lvl, MAX), b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b], alles = sp.lvl > MAX;
    const summe = Object.values(sp.pk).reduce((x, y) => x + y, 0);
    $('#weiter').innerHTML = `<div class="weiterkarte"><canvas class="etikett" aria-hidden="true"></canvas><div><h2>${alles ? 'Alle Hölzer abgebrannt' : 'Level ' + nr}</h2><p>${alles ? 'Du hast alle 300 Level geschafft. Hol dir die fehlenden Goldhölzer.' : `Schachtel ${b + 1} von 30, ${s.n}. ${Object.keys(sp.st).length} von 300 Leveln geschafft.`}</p>${summe ? `<p>Zusammen <b>${zahl(summe)} Punkte</b></p>` : ''}</div><button type="button" class="knopf haupt gross" data-tu="${alles ? 'schachtel' : 'level'}" data-a="${alles ? 29 : nr}">${alles ? 'Zur letzten Schachtel' : sp.lvl === 1 ? 'Losspielen' : 'Weiterspielen'}</button></div><div class="weiterkarte endlos"><div><h2>Endlos</h2><p>Drei Muster. Punkte bringen Züge, Züge kaufen Feuerwerk.</p><p>${sp.el ? `Rekord <b>${zahl(sp.el.p)}</b>` : 'Noch kein Rekord'}</p></div><button type="button" class="knopf" data-tu="endlos">Spielen</button></div>`;
    B.etikett($('#weiter .etikett'), b, 150);
    const br = $('#bretter').clientWidth || innerWidth - 32, n = br < 560 ? 2 : br < 800 ? 3 : br < 1040 ? 4 : 5; let html = '';
    for (let r = 0; r < 30; r += n) {
      html += `<div class="regalbrett" style="grid-template-columns:repeat(${n},minmax(0,1fr))">`;
      for (let i = r; i < Math.min(30, r + n); i++) { const zu = i * 10 + 1 > sp.lvl, akt = i === b && !alles; let p = ''; for (let k = 1; k <= 10; k++) p += `<i class="${sp.st[i * 10 + k] != null ? 'm' + sp.st[i * 10 + k] : i * 10 + k === sp.lvl ? 'jetzt' : ''}"></i>`; const st = sterneIn(i); html += `<button type="button" class="dose ${zu ? 'zu' : ''} ${akt ? 'jetzt' : ''}" ${zu ? 'aria-disabled="true"' : ''} data-tu="${zu ? 'zu' : 'schachtel'}" data-a="${i}" aria-label="Schachtel ${i + 1}, ${M.SCHACHTELN[i].n}${zu ? ', noch verschlossen' : `, ${st} von 30 Sternen`}"><span class="lade"></span><canvas class="etikett" data-e="${i}"></canvas><span class="reibe">${p}</span>${st ? `<span class="marke">${st}/30</span>` : ''}</button>`; }
      html += '</div>';
    }
    $('#bretter').innerHTML = html; $$('#bretter .etikett').forEach((v) => B.etikett(v, +v.dataset.e, v.clientWidth || 200)); B.fuelle($('#regal'));
    const j = von >= 0 && $$('.dose')[von]; if (j && von >= n) j.scrollIntoView({ block: 'center' }); else $('#regal').scrollTop = 0;
  }

  // ---------- Eine Schachtel ----------
  const GRUND = ['#3a1230', '#33203a', '#102f3c', '#1f1640', '#14264f', '#2c1546'];
  const blinken = (c) => { for (const [x, y, r] of [[-24, -40, 8], [22, 52, 7]]) { const p = new Path2D(); for (let q = 0; q < 8; q++) { const t = q * Math.PI / 4, l = q % 2 ? r * 0.28 : r; p.lineTo(x + Math.sin(t) * l, y - Math.cos(t) * l); } B.fuell(c, p, '#ffffff'); } };
  B.Z.holzchen = (c, an) => {      // an: 0 frisch, 2 dran, 10 bis 12 abgebrannt, 13 ganz aus Gold
    c.save(); c.scale(0.72, 0.72); c.translate(0, 8);
    if (an >= 10 && an < 13) {      // abgebrannt, je nach Punkten in Holz, Bronze oder Silber
      c.save(); c.translate(0, 114); B.brandholz(c, 206, 17, M.METALL[an - 10], { ab: 0.62, krumm: 13, rand: 9 }); c.restore();
      if (an > 11) blinken(c);
    }
    else { const g = an === 13 ? M.METALL[3] : null; B.strich(c, 'M0 108 V-50', B.TUSCHE, 25); B.strich(c, 'M0 108 V-50', g ? g.d : '#dd9f52', 15); B.strich(c, 'M-2.5 108 V-50', g ? g.g : '#f0bd74', 10); B.strich(c, 'M-4.5 106 V-44', g ? g.h : '#ffe6b4', 3.6); if (!g) B.strich(c, 'M3 84 V52 M2 30 V6 M4 -10 V-24', 'rgba(140,82,34,.55)', 1.8); const p = new Path2D(); p.ellipse(0, -66, 18, 24, 0, 0, Math.PI * 2); B.form(c, p, g ? g.k : '#e23b3f', g ? g.kd : '#a3182c', g ? g.kh : '#ff8d7e', { rand: 9 }); B.glanz(c, -6, -75, 4, 7, 0.35, 0.8); if (an === 2) B.flamme(c, 0, -86, 1.45); if (g) blinken(c); }
    c.restore();
  };
  function schachtel(b) {
    b = +b; zeige('schachtel'); V.leer(); T.szene({ was: 'regal' }); const s = M.SCHACHTELN[b], h = M.HINDERNIS[s.h]; document.documentElement.style.setProperty('--grund', GRUND[s.f]);
    let li = ''; for (let i = 1; i <= 10; i++) { const nr = b * 10 + i, st = sp.st[nr], da = st != null, zu = nr > sp.lvl; li += `<button type="button" class="hoelzchen ${nr === sp.lvl ? 'jetzt' : ''}" ${zu ? 'disabled' : ''} data-tu="level" data-a="${nr}" aria-label="Level ${nr}${da ? `, geschafft, ${M.METALL[st].n}, ${st} Sterne` : ''}"><canvas data-holz="${da ? 10 + st : nr === sp.lvl ? 2 : 0}"></canvas><b>${nr}</b><span class="ster">${da ? [1, 2, 3].map((k) => bildEl('stern', k <= st ? 1 : 0, 19)).join('') : ''}</span></button>`; }
    $('#schachtel').innerHTML = `<div class="kopfzeile"><button type="button" class="knopf klein" data-tu="regal" data-a="${b}">Zum Regal</button><span class="geld">${STERN}<b data-geld>${sp.s}</b></span></div><div class="offen"><div class="huelle"><canvas class="etikett"></canvas><div class="neuling"><small>Neu in dieser Schachtel</small><h2>${h.n}</h2><p>${h.t}</p></div></div><div class="einschub">${li}</div></div>`;
    B.etikett($('#schachtel .etikett'), b, 330); B.fuelle($('#schachtel')); T.spiel('schub');
    $$('[data-holz]').forEach((v) => { const g = v.clientWidth || 60, d = Math.min(2, devicePixelRatio || 1); v.width = g * d; v.height = g * d * 2.7; const c = v.getContext('2d'); c.translate(v.width / 2, v.height * 0.56); c.scale(g * d / 74, g * d / 74); B.Z.holzchen(c, +v.dataset.holz); });
  }

  // ---------- Karten ----------
  const kEl = $('#karte'); let zuTun = null, davor = null;
  function karte(html, o) { o = o || {}; davor = document.activeElement; kEl.innerHTML = `<div class="karte ${o.breit ? 'breit' : ''}" style="--rahmen:${o.rahmen || 'var(--rot)'}">${html}</div>`; kEl.classList.add('auf'); zuTun = o.zu || null; B.fuelle(kEl); geld(); const k = $('.knopf.haupt', kEl) || $('.knopf', kEl); if (k) k.focus({ preventScroll: true }); kEl.scrollTop = 0; }
  function karteZu(still) { M.Feier.stopp(); kEl.classList.remove('auf', 'feier'); kEl.innerHTML = ''; const f = zuTun; zuTun = null; if (davor && davor.isConnected) davor.focus({ preventScroll: true }); if (f && !still) f(); }

  // Welche Hindernisse stecken in einem Level?
  function drin(L) { const s = new Set(L.d.map((e) => (e[0] === 'mauerR' || e[0] === 'mauerU' ? 'mauer' : e[0]))); s.delete('schluessel'); if (L.band) s.add('band'); if (L.tor) s.add('tor'); if (L.regen) s.add('regen'); if (L.maul) s.add('maulwurf'); return M.SCHACHTELN.map((x) => x.h).filter((h) => s.has(h)); }
  const zielBild = ([t, , c]) => (t === 'farbe' ? bildEl('stein' + c) : bildEl('_', t));
  B.Z._ = (c, h) => B.Z.bild(c, h); M.SCHACHTELN.forEach((s) => { B.Z['_' + s.h] = (c) => B.Z.bild(c, s.h); });
  const zielName = ([t, , c]) => (t === 'farbe' ? M.FARBEN[c].z : M.HINDERNIS[t].z);

  const preisEl = (n) => `${bildEl('stern', 1, 15)}${n}`;
  let gewaehlt = new Set();
  function levelkarte(nr) {
    nr = +nr; const L = LV[nr - 1], b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b], h = M.HINDERNIS[s.h], erst = (nr - 1) % 10 === 0; gewaehlt = new Set([...gewaehlt].filter((id) => hab(id) > 0));
    const st = START.filter(offen);
    karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Level ${nr}</h2><p>${s.n}, ${L.zg} Züge${sp.pk[nr] ? `. Bestwert ${zahl(sp.pk[nr])}` : ''}</p>
      ${erst ? `<div class="neukarte">${bildEl('_', s.h, 96)}<div><small>Neues Hindernis</small><h3>${h.n}</h3><p>${h.t}</p></div></div>` : ''}
      <div class="reihe">${L.ziele.map((z) => `<div class="ziel" title="${zielName(z)}">${zielBild(z)}<b>${z[1]}</b></div>`).join('')}</div>
      <div class="stufen">${[1, 2, 3].map((k) => `<div class="${(sp.st[nr] || 0) >= k ? 'da' : ''}">${bildEl('endholz', k, 44)}<span>${zahl(L.st[k - 1])}</span></div>`).join('')}</div><p>Jeder übrige Zug bringt am Schluss ${zahl(K.RESTPUNKTE)} Punkte.</p>
      ${st.length ? `<h4>Starthilfen</h4><div class="start">${st.map((p) => `<button type="button" class="wz ${hab(p.id) ? '' : 'null'} ${gewaehlt.has(p.id) ? 'an' : ''}" data-tu="starthilfe" data-a="${p.id}" aria-pressed="${gewaehlt.has(p.id)}" title="${p.n}: ${p.t}" aria-label="${p.n}: ${p.t}">${bildEl(p.id, null, 52)}<em>${hab(p.id) || preisEl(p.p)}</em></button>`).join('')}</div><p id="starttext" style="min-height:1.4em"></p>` : ''}
      <div class="reihe"><button type="button" class="knopf haupt gross" data-tu="anzuenden" data-a="${nr}">Anzünden</button></div>`, { rahmen: B.KLANG[s.f].g });
  }

  // ---------- Spiel ----------
  let sp1 = null;               // laufende Partie
  let ruheUhr = 0;
  function starte(nr) {
    const L = LV[nr - 1], v = (sp.ver[nr] || 0) % L.lo.length, S = K.neu(L, L.lo[v][0], {}), b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b];
    const hilfen = [...gewaehlt]; gewaehlt = new Set();
    return beginne({ nr, L, v, S }, `Level ${nr}`, GRUND[s.f], B.KLANG[s.f].g, hilfen);
  }
  // Endlos: jedes Mal drei andere Muster
  function starteEndlos() {
    const f = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, 3).sort(), L = Object.assign({}, EN, { f }), S = K.neu(L, (Math.random() * 1e9) | 0, {});
    return beginne({ nr: 0, L, v: 0, S, endlos: true }, 'Endlos', '#0f3a3c', '#1f8a7d', []);
  }
  function beginne(partie, titel, grund, papier, hilfen) {
    karteZu(true); const { L, S } = partie;
    sp1 = Object.assign(partie, { alt: null, wz: [], zaehl: 0, fertig: false, stufe: 0, pz: 0 });
    return brennwechsel(() => {
      zeige('spiel'); document.documentElement.style.setProperty('--grund', grund); $('#titel').textContent = titel; hinweis(''); standBauen(); zieleBauen(); kofferBauen();
      V.setzeHolz({ a: 1, ziel: 1, lebt: true, zg: S.mv, voll: S.mv, fr: 0, metall: 0 }); V.lade(S); zuegeSetzen(S.mv); V.sperren(true); haken(); T.szene({ was: partie.endlos ? 'endlos' : 'level', nr: partie.nr }); T.spannung({ knapp: false });
    }, papier).then(() => V.regne()).then(async () => {
      const lauf = sp1; if (!lauf || lauf.S !== S) return;
      for (const id of hilfen) { if (!hab(id)) continue; gib(id, -1); merke(); const ph = K.werkzeug(S, id, {}, true); await V.spiele(ph); if (sp1 !== lauf) return; zuegeSetzen(S.mv); }
      if (hilfen.includes('extraholz')) sp1.L0 = S.mv; zieleStand(); const p = V.holPuffer(); if (p) return ziehe(p); lehre(); ruhe();
    });
  }
  function haken() {
    const H = V.hooks; H.zug = ziehe; H.werkzeug = setzeEin; H.abbruch = () => wzWahl([]); H.zielFlug = zielFlug; H.zielStand = zieleStand; H.zuege = zuegeSetzen; H.punkte = punkteBis; H.punktFlug = punktFlug;
    H.wort = (ms) => { const e = $('#hinweis'); e.classList.add('leise'); clearTimeout(haken.uhr); haken.uhr = setTimeout(() => e.classList.remove('leise'), ms); };
    H.schirm = (n) => { if (n > 0) hinweis(`Der Schirm hält noch <b>${n} ${n === 1 ? 'Zug' : 'Züge'}</b>.`); };
    H.neuesFeuerwerk = (s) => { const id = M.FWNAME[s]; if (sp1 && !sp1.fertig && !sp1.endlos && !sp.tut['fw' + id]) { sp.tut['fw' + id] = 1; merke(); hinweis(`<b>${M.PU[id].n}!</b> ${M.PU[id].t} Antippen oder tauschen zündet.`, 9000); } };
  }
  function zuegeSetzen(n) { const e = $('#zuege'); e.textContent = n; e.classList.toggle('knapp', n <= 5); if (sp1) { const g = Math.max(sp1.L0 || sp1.L.zg, n); V.setzeHolz({ ziel: Math.min(1, n / g), zg: n, voll: g }); if (sp1.endlos) kofferPreise(n); if (!sp1.fertig) { T.spannung({ knapp: n <= 5 && n > 0 }); } } }

  // ---------- Punktestand: zählt sichtbar hoch, die Leiter zeigt Bronze, Silber und Gold ----------
  const ORT = [0, 40, 70, 100];     // Bronze, Silber und Gold stehen fest auf der Leiter, dazwischen läuft der Balken verschieden schnell
  function leiter(n, st) { let k = 0; while (k < 3 && n >= st[k]) k++; if (k === 3) return 100; const von = k ? st[k - 1] : 0; return ORT[k] + (ORT[k + 1] - ORT[k]) * (n - von) / (st[k] - von); }
  function standBauen() {
    const l = sp1, st = l.L.st; $('#stand').classList.toggle('endlos', !!l.endlos);
    $('#stand').innerHTML = `<b id="punkte">0</b><div class="leiter"><i></i>${l.endlos ? '' : [1, 2, 3].map((k) => `<span data-stufe="${k}" style="left:${ORT[k]}%" title="${M.METALL[k].n} ab ${zahl(st[k - 1])} Punkten">${bildEl('endholz', k, 30)}<small>${zahl(st[k - 1])}</small></span>`).join('')}</div>${l.endlos ? '<small id="bisZug"></small>' : ''}`; B.fuelle($('#stand')); punkteMalen(0);
  }
  function punkteMalen(n) {
    const l = sp1; if (!l) return; l.pz = n; $('#punkte').textContent = zahl(n); const st = l.L.st;
    if (l.endlos) { let ab = 0, bis = EN.endlos.punkte, k = 0; while (n >= bis) { k++; ab = bis; bis += EN.endlos.punkte + k * EN.endlos.mehr; } $('#stand .leiter i').style.width = (n - ab) / (bis - ab) * 100 + '%'; $('#bisZug').textContent = `noch ${zahl(bis - n)} bis +1 Zug`; return; }
    $('#stand .leiter i').style.width = leiter(n, st) + '%';
    while (l.stufe < 3 && n >= st[l.stufe]) { l.stufe++; const e = $(`[data-stufe="${l.stufe}"]`), r = e.getBoundingClientRect(); e.classList.add('da'); T.spiel('stern', l.stufe - 1); E.funken(r.left + r.width / 2, r.top + r.height / 2, M.METALL[l.stufe].h, 24, 300); V.wort(M.METALL[l.stufe].n + '!', M.METALL[l.stufe].h, 1.2); }
  }
  let zaehlt = 0;
  function punkteBis(n) { if (!sp1) return; sp1.pziel = n; if (!zaehlt) zaehlt = requestAnimationFrame(zaehlen); }
  function zaehlen() { zaehlt = 0; const l = sp1; if (!l || l.pziel == null) return; const d = l.pziel - l.pz; if (!d) return; punkteMalen(Math.abs(d) < 6 ? l.pziel : Math.round(l.pz + d * 0.14 + Math.sign(d) * 4)); zaehlt = requestAnimationFrame(zaehlen); }
  function punktFlug(x, y) { const r = $('#punkte').getBoundingClientRect(); if (r.width) E.flug({ x1: x, y1: y, x2: r.left + r.width / 2, y2: r.top + r.height / 2, bx: E.zuf(-60, 60), eigen: 1, d: 460, g: 5, spur: '#ffd76a', spurr: 9, dicht: 2 }); }
  let hUhr = 0; function hinweis(t, ms) { clearTimeout(hUhr); $('#hinweis').innerHTML = !t || t.startsWith('<span') ? t : `<span>${t}</span>`; if (ms) hUhr = setTimeout(() => { if ($('#hinweis').innerHTML && !(sp1 && sp1.wz.length)) $('#hinweis').innerHTML = ''; }, ms); }

  // Ziele oben: Anzeige läuft den fliegenden Bildchen hinterher
  function zieleBauen() { if (sp1.endlos) { sp1.z = []; $('#ziele').innerHTML = `<div class="ziel" title="Rekord">${bildEl('endholz', 3)}<div><b>${sp.el ? zahl(sp.el.p) : '–'}</b><span>Rekord</span></div></div>`; return B.fuelle($('#ziele')); } sp1.z = sp1.S.ziele.map((g) => ({ t: g.t, c: g.c, soll: g.r, zeig: g.r })); $('#ziele').innerHTML = sp1.S.ziele.map((g, i) => `<div class="ziel" data-z="${i}" title="${zielName([g.t, 0, g.c])}">${zielBild([g.t, 0, g.c])}<div><b>${g.r}</b><span>${zielName([g.t, 0, g.c])}</span></div></div>`).join(''); B.fuelle($('#ziele')); }
  function zieleStand() { if (!sp1 || !sp1.S.ziele.length) return; sp1.S.ziele.forEach((g, i) => { const z = sp1.z[i]; if (z) { z.zeig = g.r; zielMalen(i); } }); }
  function zielMalen(i) { const e = $(`[data-z="${i}"]`); if (!e) return; const n = Math.max(0, sp1.z[i].zeig); $('b', e).textContent = n || '✓'; e.classList.toggle('voll', !n); }
  function zielFlug(e, x, y, [bn]) {
    if (!sp1) return; const lauf = sp1, i = lauf.z.findIndex((z) => z.t === e.t && (e.t !== 'farbe' || z.c === e.c)); if (i < 0) return; const el = $(`[data-z="${i}"] canvas`); if (!el) return; const r = el.getBoundingClientRect(), { f } = V.mitte(), s = Math.round(60 * Math.min(2, devicePixelRatio || 1));
    E.flug({ x1: x, y1: y, x2: r.left + r.width / 2, y2: r.top + r.height / 2, bx: E.zuf(-90, 90), by: E.zuf(20, 90), eigen: 1, d: 520 + E.zuf(0, 160), warte: 90, g1: f * 1.15, g2: r.width * 1.1, g: f, bg: s * 1.5, bild: B.bild(bn, s), ease: (t) => t * t * (3 - 2 * t) * 0.6 + t * t * 0.4, spur: e.t === 'farbe' ? M.FARBEN[e.c].f : '#ffd76a', spurr: 9, dicht: 1, fertig: () => { if (sp1 !== lauf) return; const z = lauf.z[i]; if (z.zeig > 0) z.zeig--; zielMalen(i); const q = $(`[data-z="${i}"]`); if (q) { q.classList.remove('hupf'); void q.offsetWidth; q.classList.add('hupf'); } T.spiel(z.zeig ? 'ziel' : 'zielvoll'); E.funken(r.left + r.width / 2, r.top + r.height / 2, '#ffd76a', z.zeig ? 4 : 26, z.zeig ? 150 : 330); if (!z.zeig) V.freue(1.6); } });
  }

  async function ziehe(m) {
    const lauf = sp1; if (!lauf || lauf.fertig) return; clearTimeout(ruheUhr); lauf.alt = K.klon(lauf.S); lauf.zaehl++; if (!lauf.wz.length) hinweis('');
    const a = K.ablauf(lauf.S, m); zuegeSetzen(lauf.alt.mv - 1); await V.spieleAblauf(a); if (sp1 !== lauf) return; if (lauf.S.kasc >= 3) V.freue(1.3); await danach(lauf);
  }
  async function danach(lauf) {
    zuegeSetzen(lauf.S.mv); punkteBis(lauf.S.punkte); setTimeout(() => { if (sp1 === lauf && !V.gesperrt()) zieleStand(); }, 900); kofferBauen();
    if (lauf.S.status === 'sieg') return sieg(lauf); if (lauf.S.status === 'aus') return lauf.endlos ? endlosAus(lauf) : verloren(lauf);
    const p = V.holPuffer(); if (p && !lauf.wz.length) return ziehe(p); lehre(); ruhe();
  }
  // Nach etwas Bedenkzeit zeigt das Spiel einen guten Zug
  function ruhe() { clearTimeout(ruheUhr); const lauf = sp1; ruheUhr = setTimeout(() => { if (sp1 !== lauf || !lauf || lauf.fertig || lauf.wz.length || V.gesperrt() || V.hatTipp() || kEl.classList.contains('auf')) return; const m = Bot.bester(lauf.S, 4711, 2); if (m) V.setzeTipp(m); }, 8000); }

  // Kurze Anleitung in den ersten Leveln
  function lehre() {
    const l = sp1; if (!l || l.fertig) return; if (l.endlos) { if (!l.zaehl && !sp.tut.endlos) { sp.tut.endlos = 1; merke(); hinweis(`Alle paar tausend Punkte kommt <b>ein Zug</b> dazu. Im Koffer bezahlst du mit Zügen.`, 9000); } return; } const z = l.zaehl, t = sp.tut, S = l.S;
    if (l.nr === 1 && z === 0) { hinweis('Zieh einen Stein auf seinen Nachbarn. <b>Drei gleiche</b> brennen ab und blasen die Asche darunter weg.'); const m = Bot.bester(S, 99, 1); if (m) V.setzeTipp(m, true); }
    else if (l.nr === 1 && z === 1) { t.glut = 1; merke(); hinweis('Dein Treffer hinterlässt <b>Glut</b>. Triff dort innert drei Zügen nochmals, dann brennt die ganze Glut ab.'); }
    else if (l.nr === 1 && z === 3) hinweis('Ab <b>vier Steinen</b> gibt jede Form ihr eigenes Feuerwerk. Alle Formen stehen im Handbuch.', 9000);
    else if (l.nr === 2 && z === 0) hinweis('Oben brennt dein Holz: <b>Jeder Zug</b> kostet ein Stück. Punkte machen das Hölzchen zu Bronze, Silber oder Gold.', 9000);
    else if (l.nr === 3 && z === 0) hinweis('Unten liegt dein Koffer. Das <b>Zündholz</b> trifft ein beliebiges Feld und kostet keinen Zug.', 9000);
    else if (l.nr === 4 && z === 0) hinweis('Tausch zwei Feuerwerke miteinander. Zusammen wirken <b>beide zugleich</b>.', 9000);
    else if (!t.funkt && l.nr >= 2 && z >= 2 && S.kasc >= 2) { t.funkt = 1; merke(); hinweis('Du kannst <b>reinfunken</b>: Wisch mitten in der Kettenreaktion, dein Zug zündet sofort und bringt Extrapunkte.', 9000); }
  }

  // ---------- Koffer ----------
  const preis = (id) => (sp1 && sp1.endlos ? ENDPREIS[id] : M.PU[id].p), wahlVon = (p) => (p.art === 'fw' ? 'stein' : p.wahl);
  const dabei = (p) => !!sp1 && sp1.wz.includes(p);
  function kofferBauen() {
    const k = $('#koffer'), l = k.scrollLeft, en = sp1 && sp1.endlos, li = en ? EN.laden.map(([id]) => M.PU[id]) : WERKZEUG.filter(offen);
    const kasse = en ? '' : `<button type="button" class="wz kasse" data-tu="laden" title="Laden" aria-label="Laden öffnen, ${sp.s} Sterne">${bildEl('stern', 1, 52)}<em>${sp.s}</em></button>`;
    k.innerHTML = kasse + li.map((p) => `<button type="button" class="wz ${en || hab(p.id) ? '' : 'null'} ${dabei(p) ? 'an' : ''}" data-tu="wz" data-a="${p.id}" title="${p.n}: ${p.t}" aria-pressed="${dabei(p)}" aria-label="${p.n}, ${en ? `kostet ${preis(p.id)} Züge` : hab(p.id) ? `${hab(p.id)} Stück` : `kostet ${p.p} Sterne`}. ${p.t}">${bildEl(p.id, null, 52)}<em>${en ? `−${preis(p.id)}` : hab(p.id) || preisEl(p.p)}</em></button>`).join('');
    B.fuelle(k); k.scrollLeft = l; if (en) kofferPreise(sp1.S.mv);
  }
  function kofferPreise(n) { $$('#koffer [data-tu="wz"]').forEach((e) => e.classList.toggle('null', n <= ENDPREIS[e.dataset.a])); }
  // Ein oder zwei Werkzeuge wählen. Zwei wirken zusammen am selben Ort.
  const passen = (p, q) => p !== q && p.id !== 'feder' && q.id !== 'feder' && !(p.wahl === 'paar' && q.wahl === 'pfad') && !(p.wahl === 'pfad' && q.wahl === 'paar');
  function wzWahl(li) {
    if (!sp1) return; sp1.wz = li; const arten = li.map(wahlVon), wahl = ['pfad', 'paar', 'stein', 'feld'].find((w) => arten.includes(w)); V.setzeWerkzeug(wahl ? { wahl } : null);
    $$('#koffer [data-tu="wz"]').forEach((e) => { const an = li.some((p) => p.id === e.dataset.a); e.classList.toggle('an', an); e.setAttribute('aria-pressed', an); }); if (!li.length) { hinweis(''); ruhe(); return; }
    const wie = { feld: 'Tipp ein Feld an.', stein: li[0].art === 'fw' ? 'Tipp den Stein an, der es werden soll.' : 'Tipp einen Stein an.', paar: 'Zieh einen Stein auf seinen Nachbarn.', pfad: 'Zieh über bis zu sechs Felder.' }[wahl];
    hinweis(`<span><b>${li.map((p) => p.n).join(' + ')}:</b> ${wie || (li.length > 1 ? 'Beide wirken zusammen.' : li[0].t)}</span>${wie ? '' : '<button type="button" class="knopf klein haupt" data-tu="wzlos">Einsetzen</button>'}`);
  }
  function wzTipp(id) {
    const l = sp1, p = M.PU[id]; if (!l || l.fertig) return; T.spiel('klick'); if (dabei(p)) return wzWahl(l.wz.filter((q) => q !== p));
    if (l.endlos) { if (l.S.mv <= preis(id)) { T.spiel('nein'); return hinweis(`${p.n} kostet <b>${preis(id)} Züge</b>, einer muss dir bleiben.`, 3500); } return wzWahl([p]); }
    if (!hab(id)) return kaufkarte(p);
    if (id === 'feder' && !l.alt) return hinweis('Die Phönixfeder macht einen <b>Zug</b> ungeschehen, solange danach kein Werkzeug kam. Gerade gibt es keinen.', 4000);
    waehleDazu(p);
  }
  function waehleDazu(p) { const da = sp1.wz[0]; wzWahl(da && passen(da, p) ? [da, p] : [p]); if (da && !passen(da, p) && da !== p && p.id !== 'feder' && da.id !== 'feder') hinweis(`${da.n} und ${p.n} lassen sich nicht verbinden. Jetzt gewählt: <b>${p.n}</b>.`, 3500); }
  async function setzeEin(o) {
    const l = sp1; if (!l || !l.wz.length || l.fertig) return; if (V.gesperrt()) return V.sofort(() => setzeEin(o)); const li = l.wz; o = o || {};
    if (l.endlos ? l.S.mv <= preis(li[0].id) : li.some((p) => !hab(p.id))) return wzWahl([]); clearTimeout(ruheUhr);
    if (l.endlos) { l.S.mv -= preis(li[0].id); zuegeSetzen(l.S.mv); } else { li.forEach((p) => gib(p.id, -1)); merke(); } wzWahl([]);
    if (li[0].id === 'feder') { l.S = l.alt; l.alt = null; V.sperren(true); V.zurueck(l.S); T.spiel('glut'); zuegeSetzen(l.S.mv); punkteBis(l.S.punkte); l.z.forEach((z, i) => { z.zeig = l.S.ziele[i].r; zielMalen(i); }); kofferBauen(); setTimeout(() => { if (sp1 === l) { V.sperren(false); ruhe(); } }, 420); return; }
    l.alt = null; l.zaehl++; if (li[1]) o.mit = li[1].id; await V.spieleAblauf(K.ablauf(l.S, { wz: li[0].id, o })); if (sp1 === l) await danach(l);
  }
  function kaufkarte(p) { karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>${p.n}</h2><div class="reihe">${bildEl(p.id, null, 110).replace('<canvas', '<canvas style="width:110px;height:110px"')}</div><p>${p.t}</p><div class="beute">${STERN}<b data-geld></b></div><div class="reihe"><button type="button" class="knopf haupt" data-tu="kauf1" data-a="${p.id}" ${sp.s < p.p ? 'disabled' : ''}>Kaufen für ${p.p} Sterne</button></div>${sp.s < p.p ? '<p>Dafür reichen deine Sterne noch nicht. Bronze, Silber und Gold bringen neue.</p>' : ''}`, { rahmen: 'var(--senf)' }); }
  function kaufe(id) { const p = M.PU[id]; if (!p || !offen(p) || sp.s < p.p) return false; sp.s -= p.p; gib(id, 1); merke(); geld(); T.spiel('kauf'); return true; }

  // ---------- Ende eines Levels ----------
  function schluss(l) { l.fertig = true; clearTimeout(ruheUhr); V.sperren(true); V.hooks.zug = null; V.setzeWerkzeug(null); l.wz = []; T.spannung({ knapp: false }); }
  const rechnung = (li, summe) => `<table class="rechnung">${li.filter((x) => x[1] > 0).map(([n, p]) => `<tr><td>${n}</td><td>${zahl(p)}</td></tr>`).join('')}<tr class="summe"><td>Punkte</td><td>${zahl(summe)}</td></tr></table>`;
  async function sieg(l) {
    schluss(l); if (l.S.mv > 0) V.hooks.zug = () => {}; V.freue(9); const { x, y, f } = V.mitte(), L = l.L; // reinfunken geht bis zum letzten übrigen Zug
    // Erst rechnen und speichern, dann feiern: Wer während des Schlussfeuerwerks geht, behält den Sieg
    const uebrig = l.S.mv, imSpiel = l.S.punkte, feuer = uebrig || l.S.z.some((z) => z && z.it && z.it.sp), probe = K.klon(l.S); if (feuer) K.finale(probe, false);
    const stufe = (p) => L.st.filter((g) => p >= g).length, sicher = probe.punkte; let pk = sicher, st = stufe(pk);
    // Lohn: neue Sterne, beim Wiederholen immerhin einer ab Bronze
    const erst = sp.st[l.nr] == null, alt = sp.st[l.nr] || 0, best = sp.pk[l.nr] || 0, lohnVon = () => Math.max(0, st - alt) || (!erst && st ? 1 : 0); let lohn = 0;
    const verbuche = () => { sp.s += lohnVon() - lohn; lohn = lohnVon(); sp.st[l.nr] = Math.max(alt, st); sp.pk[l.nr] = Math.max(best, pk); }; verbuche(); sp.ver[l.nr] = 0; sp.se = (sp.se || 0) + 1;
    const neu = []; if (l.nr === sp.lvl) { sp.lvl = l.nr + 1; for (const p of M.POWERUPS) if (p.ab === sp.lvl && !sp.frei[p.id]) { sp.frei[p.id] = 1; gib(p.id, 3); neu.push(p); } }
    const fertig = l.nr % 10 === 0 && erst; let extra = ''; if (fertig) { const w = [...WERKZEUG, ...START].filter(offen).sort(() => Math.random() - 0.5).slice(0, 3); w.forEach((p) => gib(p.id, 1)); extra = `<h4>Schachtel leer gebrannt! Zur Belohnung:</h4><div class="mini">${w.map((p) => bildEl(p.id, null, 38).replace('<canvas', `<canvas title="${p.n}"`)).join('')}</div>`; } merke();
    // Höhepunkt: Zeitlupe und Lichtblitz beim letzten Ziel, dann Fanfare und Konfetti aus beiden Ecken
    V.zeitlupe(0.35, 520); E.aufblitzen(0.55, '#fff0b0'); E.ruettel(14); E.ring(x, y, f * 5.5, '#ffd76a', { b: 14, d: 0.7 }); T.spiel('geschafft');
    await V.pause(420); if (sp1 !== l) return; hinweis(''); T.spiel('sieg'); V.wort('Geschafft!', '#ffc93c', 1.8); M.Feier.konfetti(90, null, true); for (const q of [-1, 1]) E.konfetti(x + q * f * 4, y + f * 3, 40, -1.57 - q * 0.47, 900); await V.pause(1150); if (sp1 !== l) return;
    if (feuer) { document.body.classList.add('finale'); await V.spieleFinale(K.schluss(l.S)); document.body.classList.remove('finale'); if (sp1 !== l) return; V.sperren(true); V.hooks.zug = null; if (l.S.punkte > pk) { pk = l.S.punkte; st = stufe(pk); verbuche(); merke(); } }
    punkteBis(pk); V.setzeHolz(st === 3 ? { lebt: false, metall: 3, ziel: 1 } : { lebt: false, metall: st }); const hs = V.holzSpitze(); if (st < 3) E.rauch(hs.x, hs.y, 26, 6); if (st) { E.blitz(hs.x, hs.y, 60, M.METALL[st].h, 0.5); E.funken(hs.x, hs.y, M.METALL[st].h, 26, 320); } await V.pause(620); if (sp1 !== l) return;
    T.szene({ was: 'regal', warte: 5 }); const letzt = l.nr >= MAX, b = Math.floor((l.nr - 1) / 10), m = M.METALL, lob = [['Geschafft!', 'Durchgebrannt!', 'Level gelöscht!'], ['Gut gemacht!', 'Heisse Sache!', 'Weiter so!'], ['Glänzend!', 'Starke Leistung!', 'Funkelnd!'], ['Grandios!', 'Goldrichtig!', 'Meisterhaft!']][st];
    karte(`<h2 class="lob">${lob[Math.floor(Math.random() * lob.length)]}</h2><p class="unter">Level ${l.nr} geschafft${sp.se > 1 ? ` <b class="serie">${sp.se} Siege in Folge</b>` : ''}</p><div class="lohnholz m${st}">${bildEl('endholz', st, 170)}</div><h3 class="metall">${st ? `Hölzchen in ${m[st].n}` : 'Sauber abgebrannt'}</h3><div class="sterne">${[1, 2, 3].map((k) => bildEl('stern', k <= st ? 1 : 0, 56)).join('')}</div>
      ${rechnung([['Im Spiel', imSpiel], [`${uebrig} ${uebrig === 1 ? 'Zug' : 'Züge'} übrig × ${zahl(K.RESTPUNKTE)}`, uebrig * K.RESTPUNKTE], ['Feuerwerke auf dem Brett', sicher - imSpiel - uebrig * K.RESTPUNKTE], ['Reingefunkt', pk - sicher]], pk)}
      <div class="ergebnis"><span class="bestwert">${best && pk > best ? '<b class="rekord">Neuer Bestwert</b>' : `Bestwert <b>${zahl(Math.max(best, pk))}</b>`}</span></div>${st < 3 ? `<p>Noch ${zahl(L.st[st] - pk)} Punkte bis ${m[st + 1].n}.</p>` : ''}${lohn ? `<div class="beute">+${lohn} ${STERN}</div>` : ''}${neu.map((p) => `<div class="neukarte">${bildEl(p.id, null, 96)}<div><small>Neu im Koffer, 3 Stück geschenkt</small><h3>${p.n}</h3><p>${p.t}</p></div></div>`).join('')}${extra}${letzt ? '<p>Das war das letzte Holz. Alle 300 Level sind geschafft!</p>' : ''}<div class="reihe">${letzt ? '<button type="button" class="knopf haupt gross" data-tu="regal">Zum Regal</button>' : fertig ? `<button type="button" class="knopf haupt gross" data-tu="schachtel" data-a="${b + 1}">Nächste Schachtel</button>` : `<button type="button" class="knopf haupt gross" data-tu="level" data-a="${l.nr + 1}">Weiter</button>`}<button type="button" class="knopf" data-tu="level" data-a="${l.nr}">Nochmal</button></div>`, { rahmen: st ? m[st].g : 'var(--rot)' });
    feiere(st, best && pk > best);
  }
  /* Die Siegkarte baut sich Schlag für Schlag auf: Hölzchen, Sterne, Rechnung, Lohn. Dahinter drehen sich Strahlen,
     davor platzen Raketen. Ein Tipp auf die Karte zeigt sofort alles, die Knöpfe gehen jederzeit. */
  function feiere(st, rekordNeu) {
    const k = $('.karte', kEl), F = M.Feier, farbe = st ? M.METALL[st].g : '#ff8a3c', da = () => k.isConnected && !k.classList.contains('sofort'), um = (ms, f) => setTimeout(() => { if (da()) f(); }, ms), ort = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    kEl.classList.add('feier'); kEl.style.setProperty('--strahl', farbe); if (sp.ruhig) { k.classList.add('sofort'); T.spiel('stern', Math.max(0, st - 1)); return; }
    const zeig = (e, ms) => { if (e) { e.classList.add('kommt'); e.style.animationDelay = ms + 'ms'; } }, holz = $('.lohnholz', k), sterne = $$('.sterne canvas', k), zeilen = $$('.rechnung tr', k), werte = zeilen.map((z) => +z.lastChild.textContent.replace(/\D/g, '')); let t = 420;
    $('.lohnholz canvas', k).style.animation = 'einschlag .34s cubic-bezier(.5, 0, .9, .6) both 80ms'; um(t, () => { const [x, y] = ort(holz); T.spiel('stempel'); k.classList.add('rumms'); F.stoss(x, y, farbe, 40, 420); }); zeig($('.metall', k), t + 60);
    t += 380; sterne.forEach((e, q) => { if (q < st) { e.classList.add('rein'); e.style.animationDelay = t + 'ms'; um(t + 130, () => { const [x, y] = ort(e); T.spiel('stern', q); F.stoss(x, y, '#ffd23f', 18 + q * 12, 240 + q * 90); }); t += 360; } });
    // Farbe des Himmels nach Metall, bei Gold am meisten
    if (st === 3) um(t - 180, () => { F.konfetti(130, ['#ffce3a', '#fff6c2', '#f0ab1c', '#ffe98f', '#ffffff']); }); else F.konfetti(50);
    for (let q = 0; q < [2, 4, 6, 11][st]; q++) F.rakete([farbe, '#ff5fa2', '#6cc6ff', '#8fe07a', '#ffd23f'][q % 5], 500 + q * (st === 3 ? 330 : 480) + Math.random() * 200);
    // Rechnung: Zeile um Zeile, jede Zahl zählt hoch, die Summe am längsten
    t += 60; zeilen.forEach((z, q) => { const summe = q === zeilen.length - 1, d = summe ? 700 : 260, feld = z.lastChild; zeig(z, t); feld.textContent = '0'; um(t, () => { const t0 = performance.now(), u = setInterval(() => { const a = da() ? Math.min(1, (performance.now() - t0) / d) : 1; feld.textContent = zahl(werte[q] * (1 - Math.pow(1 - a, 2))); if (a < 1) T.spiel('tick', a); else { clearInterval(u); if (summe && da()) { z.classList.add('satt'); T.spiel('stempel'); } } }, 33); }); t += d + 60; });
    zeig($('.ergebnis', k), t); zeig($('.ergebnis + p', k), t + 120); if (rekordNeu) um(t + 80, () => { T.spiel('bestwert'); const [x, y] = ort($('.bestwert', k)); F.stoss(x, y, '#ff5fa2', 34, 330); });
    t += rekordNeu ? 420 : 160; const beute = $('.beute', k); if (beute) { zeig(beute, t); um(t + 120, () => { T.spiel('kauf'); const [x, y] = ort(beute); F.stoss(x, y, '#ffd23f', 24, 260); }); t += 300; }
    um(t, () => { const h = $('.knopf.haupt', k); if (h) h.classList.add('lockt'); });
    k.addEventListener('click', (e) => { if (!e.target.closest('button') && da()) { k.classList.add('sofort'); zeilen.forEach((z, q) => { z.lastChild.textContent = zahl(werte[q]); }); } });
  }
  async function verloren(l) {
    schluss(l); V.holPuffer(); l.seAlt = sp.se; sp.se = 0; merke(); V.setzeHolz({ lebt: false }); T.spiel('aus'); const p = V.holzSpitze(); E.rauch(p.x, p.y, 40, 10); await V.pause(800); if (sp1 !== l) return; T.szene({ was: 'ruhe', warte: 1.8 });
    const fehlt = l.S.ziele.filter((g) => g.r > 0).map((g) => `<div class="ziel">${zielBild([g.t, 0, g.c])}<b>${g.r}</b></div>`).join(''), kostet = 3 + 2 * (l.mehr || 0);
    karte(`<h2>Holz abgebrannt</h2><p>${zahl(l.S.punkte)} Punkte gesammelt. Das hat noch gefehlt:</p><div class="reihe">${fehlt}</div><div class="reihe"><button type="button" class="knopf haupt" data-tu="mehr" data-a="${kostet}" ${sp.s < kostet ? 'disabled' : ''}>5 Züge für ${kostet} Sterne</button><button type="button" class="knopf" data-tu="nochmal" data-a="${l.nr}">Nochmal versuchen</button></div><div class="reihe"><button type="button" class="knopf klein" data-tu="schachtel" data-a="${Math.floor((l.nr - 1) / 10)}">Zur Schachtel</button></div><div class="beute">${STERN}<b data-geld></b></div>`, { rahmen: '#50466b' });
  }
  async function mehrZuege(kostet) { const l = sp1; if (!l || sp.s < kostet) return; sp.s -= kostet; l.mehr = (l.mehr || 0) + 1; sp.se = l.seAlt || 0; merke(); karteZu(true); l.fertig = false; haken(); T.szene({ was: 'level', nr: l.nr }); V.setzeHolz({ lebt: true }); await V.spiele(K.werkzeug(l.S, 'sanduhr', {}, true)); if (sp1 === l) await danach(l); }
  function rekord(l) { const p = l.S.punkte, neu = p > (sp.el ? sp.el.p : 0); if (neu) { sp.el = { p, z: l.zaehl }; merke(); } return neu; }
  async function endlosAus(l) {
    schluss(l); V.setzeHolz({ lebt: false }); T.spiel('aus'); const p = V.holzSpitze(), alt = sp.el ? sp.el.p : 0; E.rauch(p.x, p.y, 40, 10); await V.pause(900); if (sp1 !== l) return; const neu = rekord(l); if (!neu) T.szene({ was: 'ruhe', warte: 1.8 });
    karte(`<h2>${neu ? 'Neuer Rekord' : 'Ausgebrannt'}</h2><div class="lohnholz m${neu ? 3 : 0}">${bildEl('endholz', neu ? 3 : 0, 150)}</div><div class="ergebnis gross"><span><b>${zahl(l.S.punkte)}</b> Punkte</span></div><p>${neu ? (alt ? `Bisher waren es ${zahl(alt)}.` : 'Der erste Eintrag steht.') : `Dein Rekord liegt bei ${zahl(alt)}.`} ${l.zaehl} Züge gespielt, ${l.S.el.n} davon mit Punkten verdient, längste Kette ${l.S.stat.kasc}.</p><div class="reihe"><button type="button" class="knopf haupt gross" data-tu="endlos">Nochmal</button><button type="button" class="knopf" data-tu="regal">Zum Regal</button></div>`, { rahmen: 'var(--petrol)' }); if (neu) { T.spiel('sieg'); T.szene({ was: 'regal', warte: 3.4 }); }
  }

  function verlassen() {
    const l = sp1; if (!l) return regal();
    const raus = () => { if (l.endlos) rekord(l); else if (l.zaehl && !l.fertig) { sp.ver[l.nr] = (sp.ver[l.nr] || 0) + 1; sp.se = 0; merke(); } sp1 = null; clearTimeout(ruheUhr); if (l.endlos) regal(); else schachtel(Math.floor((l.nr - 1) / 10)); };
    // Ziel erreicht, aber es brennt noch: Rest vorholen, damit der Sieg gespeichert ist, dann gehen
    if (!l.endlos && !l.fertig && K.gewonnen(l.S)) { V.sofort(() => {}); const u = setInterval(() => { if (l.fertig || sp1 !== l) { clearInterval(u); if (sp1 === l) raus(); } }, 16); return; }
    if (l.zaehl && !l.fertig) karte(`<h2>${l.endlos ? 'Partie beenden?' : 'Level verlassen?'}</h2><p>${l.endlos ? 'Deine Punkte zählen für den Rekord.' : 'Dein Fortschritt in diesem Level geht verloren.'}</p><div class="reihe"><button type="button" class="knopf haupt" data-tu="karteZu">Weiterspielen</button><button type="button" class="knopf" data-tu="raus">${l.endlos ? 'Beenden' : 'Verlassen'}</button></div>`); else raus(); verlassen.raus = raus;
  }

  // ---------- Laden, Handbuch, Optionen ----------
  function laden() { const li = [...WERKZEUG, ...START]; karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Laden</h2><div class="beute" style="justify-content:flex-start">${STERN}<b data-geld></b></div><p>Sterne gibt es für Bronze, Silber und Gold. Wiederholst du ein Level und schaffst mindestens Bronze, kommt nochmals einer dazu.</p><div class="liste">${li.map((p) => { const o = offen(p); return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl(p.id, null, 64)}<div><h3>${p.n}${o ? ` × ${hab(p.id)}` : ''}</h3><p>${o ? p.t : `Kommt mit Level ${p.ab} in den Koffer.`}</p>${o ? `<button type="button" class="knopf klein" data-tu="kauf" data-a="${p.id}" ${sp.s < p.p ? 'disabled' : ''}>${STERN}${p.p}</button>` : ''}</div></div>`; }).join('')}</div>`, { breit: 1, rahmen: 'var(--senf)', zu: () => { if (schirmName === 'spiel' && sp1) kofferBauen(); } }); }
  function handbuch(teil) {
    teil = teil || 'fw'; const da = Math.ceil(Math.min(sp.lvl, MAX) / 10);
    const P = [['Stein', `${K.STEINPUNKTE}`], ['Stein in der Kette, Stufe 2 / 3 / 4 / ab 5', [2, 3, 4, 5].map((k) => K.STEINPUNKTE * K.kette(k)).join(' / ')], ['Neues Feuerwerk aus 4 / 5 / 6 / 7 / ab 8 Steinen', '80 / 140 / 200 / 260 / 320'], ['Hindernis beschädigt oder zerstört', '20 bis 300'], ['Reingefunkt, 1. / 2. / 3. Mal, auch im Schlussfeuerwerk', '100 / 200 / 300'], ['Feuerwerk, das beim Sieg noch auf dem Brett liegt', zahl(K.FWPUNKTE)], ['Jeder übrige Zug beim Sieg', zahl(K.RESTPUNKTE)]];
    const f = teil === 'p' ? [`<table class="rechnung breit">${P.map(([n, p]) => `<tr><td>${n}</td><td>${p}</td></tr>`).join('')}</table>`] : teil === 'k' ? M.KOMBI.map(([x, y, t]) => `<div class="eintrag paar">${bildEl(x, null, 56)}${bildEl(y, null, 56)}<div><h3>${M.PU[x].n} + ${M.PU[y].n}</h3><p>${t}</p></div></div>`).concat(M.KOMBIREGEL.map(([x, t]) => `<div class="eintrag paar">${x ? bildEl(x, null, 56) : bildEl('kreuzrakete', null, 56)}${bildEl(x ? 'achtstern' : 'feuerring', null, 56)}<div><h3>${x ? M.PU[x].n + ' + alle anderen' : 'Alle übrigen Paare'}</h3><p>${t}</p></div></div>`)) : teil === 'h' ? M.SCHACHTELN.map((s, i) => { const h = M.HINDERNIS[s.h], o = i < da; return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl('_', s.h, 64)}<div><small>Ab Level ${i * 10 + 1}</small><h3>${o ? h.n : 'Noch verpackt'}</h3><p>${o ? h.t : `Steckt in Schachtel ${i + 1}.`}</p></div></div>`; }) : M.POWERUPS.filter((p) => p.art === teil).map((p) => { const o = teil === 'fw' || offen(p); return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl(p.id, null, 64)}${p.mu ? bildEl('form', p.id, 44).replace('<canvas', '<canvas class="form"') : ''}<div><small>${p.form || 'Ab Level ' + p.ab}</small><h3>${p.n}</h3><p>${p.t}</p></div></div>`; });
    const r = (id, n) => `<button type="button" class="knopf klein" data-tu="handbuch" data-a="${id}" aria-pressed="${teil === id}">${n}</button>`;
    karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Handbuch</h2><div class="reiter">${r('fw', 'Feuerwerk')}${r('k', 'Kombinationen')}${r('wz', 'Werkzeuge')}${r('st', 'Starthilfen')}${r('h', 'Hindernisse')}${r('p', 'Punkte')}</div>${teil === 'fw' ? '<p>Drei gleiche brennen ab, ab vier gibt jede Form ihr eigenes Feuerwerk, egal wie sie gedreht oder gespiegelt liegt. Z-Formen ohne Dreierreihe zünden, wenn du sie selber legst. Antippen zündet das Feuerwerk. <b>Glut</b> bleibt drei Züge auf den Feldern deines letzten Treffers liegen: Wird dort wieder etwas geräumt, brennt die ganze zusammenhängende Glut ab.</p>' : teil === 'k' ? '<p>Tausch zwei Feuerwerke miteinander, dann wirken beide zugleich. Werkzeuge verbindest du im Koffer: Tipp zwei nacheinander an, sie treffen denselben Ort.</p>' : teil === 'p' ? '<p>Über dem Brett siehst du bei jedem Treffer, was er bringt. Die Punkte entscheiden über Bronze, Silber und Gold.</p>' : ''}<div class="liste${teil === 'fw' ? ' formen' : ''}">${f.join('')}</div>`, { breit: 1, rahmen: 'var(--petrol)' });
  }
  function optionen() { const laut = (k, n) => `<label class="schalter"><span>${n}</span><input type="range" min="0" max="10" step="1" value="${sp[k]}" data-laut="${k}"></label>`, z = (k, n, t) => `<div class="schalter"><span>${n}</span><button type="button" class="knopf klein ${sp[k] ? 'haupt' : ''}" data-tu="schalte" data-a="${k}" aria-pressed="${!!sp[k]}">${sp[k] ? 'An' : 'Aus'}</button></div>`; karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Optionen</h2>${laut('lm', 'Musik')}${laut('lt', 'Geräusche')}${z('ruhig', 'Weniger Bewegung')}<div class="schalter"><span>Spielstand löschen</span><button type="button" class="knopf klein" data-tu="loeschen">Löschen</button></div>`); }
  function anwenden() { T.setze(sp.lt, sp.lm); E.ruhig = sp.ruhig; M.Feier.ruhe(sp.ruhig); document.body.classList.toggle('ruhig', sp.ruhig); }

  // ---------- Klicks ----------
  const TU = {
    regal: (a) => { karteZu(true); sp1 = null; regal(a); }, schachtel: (a) => { karteZu(true); sp1 = null; schachtel(a); }, level: (a) => { karteZu(true); if (schirmName === 'regal' || schirmName === 'spiel') { sp1 = null; schachtel(Math.floor((a - 1) / 10)); } levelkarte(a); }, zu: () => T.spiel('nein'),
    anzuenden: (a) => starte(+a), endlos: () => starteEndlos(), karteZu: () => karteZu(), laden, handbuch, optionen, verlassen, raus: () => { karteZu(true); verlassen.raus(); },
    starthilfe: (id, e) => { const p = M.PU[id]; if (!hab(id) && !kaufe(id)) { $('#starttext').textContent = `${p.n} kostet ${p.p} Sterne, du hast ${sp.s}.`; return T.spiel('nein'); } if (gewaehlt.has(id)) gewaehlt.delete(id); else gewaehlt.add(id); const an = gewaehlt.has(id); e.classList.toggle('an', an); e.classList.remove('null'); e.setAttribute('aria-pressed', an); $('em', e).textContent = hab(id); $('#starttext').textContent = `${p.n}: ${p.t}`; },
    wz: wzTipp, wzlos: () => setzeEin({}), kauf1: (id) => { if (kaufe(id)) { karteZu(true); if (id === 'feder' && !sp1.alt) { kofferBauen(); return; } waehleDazu(M.PU[id]); const li = sp1.wz; kofferBauen(); wzWahl(li); } }, kauf: (id) => { if (kaufe(id)) { const s = kEl.scrollTop; laden(); kEl.scrollTop = s; } },
    nochmal: (a) => { if (sp1) sp.ver[a] = (sp.ver[a] || 0) + 1; merke(); starte(+a); }, mehr: (a) => mehrZuege(+a),
    schalte: (k) => { sp[k] = !sp[k]; merke(); T.start(); anwenden(); optionen(); }, loeschen: () => karte('<h2>Wirklich alles löschen?</h2><p>Level, Sterne, Rekorde und Werkzeuge sind danach weg.</p><div class="reihe"><button type="button" class="knopf haupt" data-tu="karteZu">Behalten</button><button type="button" class="knopf" data-tu="wegdamit">Löschen</button></div>'), wegdamit: () => { sp = NEU(); merke(); anwenden(); karteZu(true); sp1 = null; regal(); },
  };
  document.addEventListener('click', (e) => { const k = e.target.closest('[data-tu]'); if (k) { T.start(); if (k.dataset.tu !== 'wz') T.spiel('klick'); TU[k.dataset.tu](k.dataset.a, k); } else if (e.target === kEl && zuSchliessbar()) karteZu(); });
  document.addEventListener('input', (e) => { const k = e.target.dataset.laut; if (!k) return; sp[k] = +e.target.value; merke(); T.start(); anwenden(); if (k === 'lt') T.spiel('klick'); });
  const zuSchliessbar = () => !!$('[data-tu="karteZu"]', kEl);
  document.addEventListener('keydown', (e) => { if (!kEl.classList.contains('auf')) return; if (e.key === 'Escape' && zuSchliessbar()) karteZu(); if (e.key === 'Tab') { const li = $$('button:not([disabled])', kEl); if (!li.length) return; const i = li.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === li.length - 1) { e.preventDefault(); li[e.shiftKey ? li.length - 1 : 0].focus(); } } });
  let gr = 0; addEventListener('resize', () => { clearTimeout(gr); gr = setTimeout(() => { const o = $('#regal').scrollTop; if (schirmName === 'regal') { regal(); $('#regal').scrollTop = o; } else B.fuelle(); }, 160); });

  // ---------- Los ----------
  anwenden(); V.init($('#buehne'), $('#platz')); regal();
  if (document.fonts) Promise.all([document.fonts.load('20px "Bowlby One"'), document.fonts.load('600 16px "Barlow Semi Condensed"')]).then(() => { B.leeren(); if (schirmName === 'regal') regal(); else { B.fuelle(); V.masse(); } }).catch(() => {});
  M.App = { starte, starteEndlos, sp: () => sp, partie: () => sp1, setze: (o) => { Object.assign(sp, o); merke(); regal(); } };
})();
