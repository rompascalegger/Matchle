/* Matchle – Ablauf: Regal, Schachtel, Spiel, Karten, Laden, Handbuch und Spielstand. */
(function () {
  'use strict';
  const M = self.Matchle, K = M.Kern, V = M.Brett, B = M.Zeichnen, E = M.Effekte, T = M.Ton, Bot = M.Bot;
  const $ = (s, w) => (w || document).querySelector(s), $$ = (s, w) => [...(w || document).querySelectorAll(s)];
  const LV = M.LEVEL, MAX = LV.length, WERKZEUG = M.POWERUPS.filter((p) => p.art === 'wz'), START = M.POWERUPS.filter((p) => p.art === 'st');
  const bildEl = (n, a, g) => `<canvas data-bild="${n}${a == null ? '' : ':' + a}" data-g="${g || 48}" aria-hidden="true"></canvas>`;
  const FUNKE = bildEl('funke', null, 26);

  // ---------- Spielstand ----------
  const SCHL = 'matchle.v1';
  const NEU = () => ({ lvl: 1, st: {}, f: 120, inv: {}, ver: {}, ton: true, mus: true, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches, tut: {}, frei: {} });
  let sp = NEU();
  try { const r = JSON.parse(localStorage.getItem(SCHL)); if (r && r.lvl >= 1) sp = Object.assign(sp, r); } catch (e) { /* leerer oder kaputter Spielstand: neu anfangen */ }
  const merke = () => { try { localStorage.setItem(SCHL, JSON.stringify(sp)); } catch (e) { /* privater Modus: Spielstand gilt nur für diese Sitzung */ } };
  const hab = (id) => sp.inv[id] || 0, gib = (id, n) => { sp.inv[id] = hab(id) + n; };
  const offen = (p) => sp.lvl >= p.ab;
  function geld() { $$('[data-geld]').forEach((e) => { e.textContent = sp.f; }); }

  // ---------- Schirmwechsel: Papier, das wegbrennt ----------
  let schirmName = 'regal';
  function zeige(n) { schirmName = n; for (const s of ['regal', 'schachtel', 'spiel']) $('#' + s).hidden = s !== n; }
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
    const von = zurueck != null && zurueck !== '' ? +zurueck : -1; zeige('regal'); V.leer(); document.documentElement.style.setProperty('--grund', '#1c1238'); geld();
    const nr = Math.min(sp.lvl, MAX), b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b], alles = sp.lvl > MAX;
    $('#weiter').innerHTML = `<div class="weiterkarte"><canvas class="etikett" aria-hidden="true"></canvas><div><h2>${alles ? 'Alle Hölzer abgebrannt' : 'Level ' + nr}</h2><p>${alles ? 'Du hast alle 300 Level geschafft. Hol dir die fehlenden Sterne.' : `Schachtel ${b + 1} von 30, ${s.n}. ${Object.keys(sp.st).length} von 300 Leveln geschafft.`}</p></div><button type="button" class="knopf haupt gross" data-tu="${alles ? 'schachtel' : 'level'}" data-a="${alles ? 29 : nr}">${alles ? 'Zur letzten Schachtel' : sp.lvl === 1 ? 'Losspielen' : 'Weiterspielen'}</button></div>`;
    B.etikett($('#weiter .etikett'), b, 150);
    const br = $('#bretter').clientWidth || innerWidth - 32, n = br < 560 ? 2 : br < 800 ? 3 : br < 1040 ? 4 : 5; let html = '';
    for (let r = 0; r < 30; r += n) {
      html += `<div class="regalbrett" style="grid-template-columns:repeat(${n},minmax(0,1fr))">`;
      for (let i = r; i < Math.min(30, r + n); i++) { const zu = i * 10 + 1 > sp.lvl, akt = i === b && !alles; let p = ''; for (let k = 1; k <= 10; k++) p += `<i class="${sp.st[i * 10 + k] ? 'an' : i * 10 + k === sp.lvl ? 'jetzt' : ''}"></i>`; const st = sterneIn(i); html += `<button type="button" class="dose ${zu ? 'zu' : ''} ${akt ? 'jetzt' : ''}" ${zu ? 'aria-disabled="true"' : ''} data-tu="${zu ? 'zu' : 'schachtel'}" data-a="${i}" aria-label="Schachtel ${i + 1}, ${M.SCHACHTELN[i].n}${zu ? ', noch verschlossen' : `, ${st} von 30 Sternen`}"><span class="lade"></span><canvas class="etikett" data-e="${i}"></canvas><span class="reibe">${p}</span>${st ? `<span class="marke">${st}/30</span>` : ''}</button>`; }
      html += '</div>';
    }
    $('#bretter').innerHTML = html; $$('#bretter .etikett').forEach((v) => B.etikett(v, +v.dataset.e, v.clientWidth || 200)); B.fuelle($('#regal'));
    const j = von >= 0 && $$('.dose')[von]; if (j && von >= n) j.scrollIntoView({ block: 'center' }); else $('#regal').scrollTop = 0;
  }

  // ---------- Eine Schachtel ----------
  const GRUND = ['#3a1230', '#33203a', '#102f3c', '#1f1640', '#14264f', '#2c1546'];
  B.Z.holzchen = (c, an) => {      // an: 0 frisch, 1 abgebrannt, 2 dran
    c.save(); c.scale(0.72, 0.72); c.translate(0, 8);
    if (an === 1) { B.strich(c, 'M0 108 V20', B.TUSCHE, 21); B.strich(c, 'M0 108 V26', '#efcf95', 13); B.strich(c, 'M0 24 C0 -8 -9 -30 3 -62 C7 -74 2 -84 -6 -88', B.TUSCHE, 18); B.strich(c, 'M0 20 C0 -8 -9 -30 3 -62 C7 -74 2 -84 -6 -88', '#4a3d5e', 8); }
    else { B.strich(c, 'M0 108 V-50', B.TUSCHE, 24); B.strich(c, 'M0 108 V-50', '#efcf95', 15); B.strich(c, 'M-4 106 V-44', '#fff0cc', 3.4); const p = new Path2D(); p.ellipse(0, -66, 18, 24, 0, 0, Math.PI * 2); B.form(c, p, '#e23b3f', '#a3182c', '#ff8d7e', { rand: 9 }); if (an === 2) B.flamme(c, 0, -86, 1.45); }
    c.restore();
  };
  function schachtel(b) {
    b = +b; zeige('schachtel'); V.leer(); const s = M.SCHACHTELN[b], h = M.HINDERNIS[s.h]; document.documentElement.style.setProperty('--grund', GRUND[s.f]);
    let li = ''; for (let i = 1; i <= 10; i++) { const nr = b * 10 + i, st = sp.st[nr] || 0, zu = nr > sp.lvl; li += `<button type="button" class="hoelzchen ${nr === sp.lvl ? 'jetzt' : ''}" ${zu ? 'disabled' : ''} data-tu="level" data-a="${nr}" aria-label="Level ${nr}${st ? `, ${st} Sterne` : ''}"><canvas data-holz="${st ? 1 : nr === sp.lvl ? 2 : 0}"></canvas><b>${nr}</b><span class="ster">${st ? [1, 2, 3].map((k) => bildEl('stern', k <= st ? 1 : 0, 19)).join('') : ''}</span></button>`; }
    $('#schachtel').innerHTML = `<div class="kopfzeile"><button type="button" class="knopf klein" data-tu="regal" data-a="${b}">Zum Regal</button><span class="geld">${FUNKE}<b data-geld>${sp.f}</b></span></div><div class="offen"><div class="huelle"><canvas class="etikett"></canvas><div class="neuling"><small>Neu in dieser Schachtel</small><h2>${h.n}</h2><p>${h.t}</p></div></div><div class="einschub">${li}</div></div>`;
    B.etikett($('#schachtel .etikett'), b, 330); B.fuelle($('#schachtel')); T.spiel('schub');
    $$('[data-holz]').forEach((v) => { const g = v.clientWidth || 60, d = Math.min(2, devicePixelRatio || 1); v.width = g * d; v.height = g * d * 2.7; const c = v.getContext('2d'); c.translate(v.width / 2, v.height * 0.56); c.scale(g * d / 74, g * d / 74); B.Z.holzchen(c, +v.dataset.holz); });
  }

  // ---------- Karten ----------
  const kEl = $('#karte'); let zuTun = null, davor = null;
  function karte(html, o) { o = o || {}; davor = document.activeElement; kEl.innerHTML = `<div class="karte ${o.breit ? 'breit' : ''}" style="--rahmen:${o.rahmen || 'var(--rot)'}">${html}</div>`; kEl.classList.add('auf'); zuTun = o.zu || null; B.fuelle(kEl); geld(); const k = $('.knopf.haupt', kEl) || $('.knopf', kEl); if (k) k.focus({ preventScroll: true }); kEl.scrollTop = 0; }
  function karteZu(still) { kEl.classList.remove('auf'); kEl.innerHTML = ''; const f = zuTun; zuTun = null; if (davor && davor.isConnected) davor.focus({ preventScroll: true }); if (f && !still) f(); }

  // Welche Hindernisse stecken in einem Level?
  function drin(L) { const s = new Set(L.d.map((e) => (e[0] === 'mauerR' || e[0] === 'mauerU' ? 'mauer' : e[0]))); s.delete('schluessel'); if (L.band) s.add('band'); if (L.tor) s.add('tor'); if (L.regen) s.add('regen'); if (L.maul) s.add('maulwurf'); return M.SCHACHTELN.map((x) => x.h).filter((h) => s.has(h)); }
  const zielBild = ([t, , c]) => (t === 'farbe' ? bildEl('stein' + c) : bildEl('_', t));
  B.Z._ = (c, h) => B.Z.bild(c, h); M.SCHACHTELN.forEach((s) => { B.Z['_' + s.h] = (c) => B.Z.bild(c, s.h); });
  const zielName = ([t, , c]) => (t === 'farbe' ? M.FARBEN[c].z : M.HINDERNIS[t].z);

  let gewaehlt = new Set();
  function levelkarte(nr) {
    nr = +nr; const L = LV[nr - 1], b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b], h = M.HINDERNIS[s.h], erst = (nr - 1) % 10 === 0; gewaehlt = new Set([...gewaehlt].filter((id) => hab(id) > 0));
    const st = START.filter(offen);
    karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Level ${nr}</h2><p>${s.n}, ${L.zg} Züge</p>
      ${erst ? `<div class="neukarte">${bildEl('_', s.h, 96)}<div><small>Neues Hindernis</small><h3>${h.n}</h3><p>${h.t}</p></div></div>` : ''}
      <div class="reihe">${L.ziele.map((z) => `<div class="ziel" title="${zielName(z)}">${zielBild(z)}<b>${z[1]}</b></div>`).join('')}</div>
      ${st.length ? `<h4>Starthilfen</h4><div class="start">${st.map((p) => `<button type="button" class="wz ${hab(p.id) ? '' : 'null'} ${gewaehlt.has(p.id) ? 'an' : ''}" data-tu="starthilfe" data-a="${p.id}" aria-pressed="${gewaehlt.has(p.id)}" title="${p.n}: ${p.t}" aria-label="${p.n}: ${p.t}">${bildEl(p.id, null, 52)}<em>${hab(p.id) || p.p}</em></button>`).join('')}</div><p id="starttext" style="min-height:1.4em"></p>` : ''}
      <div class="reihe"><button type="button" class="knopf haupt gross" data-tu="anzuenden" data-a="${nr}">Anzünden</button></div>`, { rahmen: B.KLANG[s.f].g });
  }

  // ---------- Spiel ----------
  let sp1 = null;               // laufende Partie
  let ruheUhr = 0;
  function starte(nr, o) {
    o = o || {}; const L = LV[nr - 1], v = o.v != null ? o.v : (sp.ver[nr] || 0) % L.lo.length, seed = L.lo[v][0];
    karteZu(true); const S = K.neu(L, seed, {});
    sp1 = { nr, L, v, S, demo: !!o.demo, alt: null, wz: null, zaehl: 0, fertig: false, farbig: {} };
    const hilfen = o.demo ? [] : [...gewaehlt]; gewaehlt = new Set();
    return brennwechsel(() => {
      zeige('spiel'); const b = Math.floor((nr - 1) / 10), s = M.SCHACHTELN[b]; document.documentElement.style.setProperty('--grund', GRUND[s.f]);
      $('#titel').textContent = o.demo ? `Vorführung: Level ${nr}` : `Level ${nr}`; hinweis(''); zieleBauen(); kofferBauen(); $('#koffer').style.visibility = o.demo ? 'hidden' : '';
      V.setzeHolz({ a: 1, ziel: 1, lebt: true, zg: S.mv, fr: 0, st: [1, 1], marken: [L.st[1] / L.zg, L.st[0] / L.zg] }); V.lade(S); zuegeSetzen(S.mv); V.sperren(true); haken(o.demo);
    }, B.KLANG[M.SCHACHTELN[Math.floor((nr - 1) / 10)].f].g).then(() => V.regne()).then(async () => {
      const lauf = sp1; if (!lauf || lauf.S !== S) return;
      for (const id of hilfen) { if (!hab(id)) continue; gib(id, -1); merke(); const ph = K.werkzeug(S, id, {}, true); await V.spiele(ph); if (sp1 !== lauf) return; zuegeSetzen(S.mv); }
      if (hilfen.includes('extraholz')) sp1.L0 = S.mv; if (o.demo) return vorfuehren(); lehre(); zieleStand(); ruhe();
    });
  }
  function haken(demo) { V.hooks.zug = demo ? null : ziehe; V.hooks.werkzeug = demo ? null : setzeEin; V.hooks.abbruch = () => wzWahl(null); V.hooks.zielFlug = zielFlug; V.hooks.zielStand = zieleStand; V.hooks.zuege = zuegeSetzen; V.hooks.schirm = (n) => { if (n > 0) hinweis(`Der Schirm hält noch <b>${n} ${n === 1 ? 'Zug' : 'Züge'}</b>.`); }; V.hooks.neuesFeuerwerk = (s) => { const id = M.FWNAME[s]; if (sp1 && !sp1.demo && !sp1.fertig && !sp.tut['fw' + id]) { sp.tut['fw' + id] = 1; merke(); hinweis(`<b>${M.PU[id].n}!</b> ${M.PU[id].t} Antippen oder tauschen zündet.`, 9000); } }; }
  function zuegeSetzen(n) { const e = $('#zuege'); e.textContent = n; e.classList.toggle('knapp', n <= 5); if (sp1) { const g = Math.max(sp1.L0 || sp1.L.zg, n); V.setzeHolz({ ziel: Math.min(1, n / g), zg: n, marken: [sp1.L.st[1] / g, sp1.L.st[0] / g] }); } }
  let hUhr = 0; function hinweis(t, ms) { clearTimeout(hUhr); $('#hinweis').innerHTML = !t || t.startsWith('<span') ? t : `<span>${t}</span>`; if (ms) hUhr = setTimeout(() => { if ($('#hinweis').innerHTML && !(sp1 && sp1.wz)) $('#hinweis').innerHTML = ''; }, ms); }

  // Ziele oben: Anzeige läuft den fliegenden Bildchen hinterher
  function zieleBauen() { sp1.z = sp1.S.ziele.map((g) => ({ t: g.t, c: g.c, soll: g.r, zeig: g.r })); $('#ziele').innerHTML = sp1.S.ziele.map((g, i) => `<div class="ziel" data-z="${i}" title="${zielName([g.t, 0, g.c])}">${zielBild([g.t, 0, g.c])}<div><b>${g.r}</b><span>${zielName([g.t, 0, g.c])}</span></div></div>`).join(''); B.fuelle($('#ziele')); }
  function zieleStand() { if (!sp1 || !sp1.S.ziele.length) return; sp1.S.ziele.forEach((g, i) => { const z = sp1.z[i]; if (z) { z.zeig = g.r; zielMalen(i); } }); }
  function zielMalen(i) { const e = $(`[data-z="${i}"]`); if (!e) return; const n = Math.max(0, sp1.z[i].zeig); $('b', e).textContent = n || '✓'; e.classList.toggle('voll', !n); }
  function zielFlug(e, x, y, [bn]) {
    if (!sp1) return; const lauf = sp1, i = lauf.z.findIndex((z) => z.t === e.t && (e.t !== 'farbe' || z.c === e.c)); if (i < 0) return; const el = $(`[data-z="${i}"] canvas`); if (!el) return; const r = el.getBoundingClientRect(), { f } = V.mitte(), s = Math.round(60 * Math.min(2, devicePixelRatio || 1));
    E.flug({ x1: x, y1: y, x2: r.left + r.width / 2, y2: r.top + r.height / 2, bx: E.zuf(-90, 90), by: E.zuf(20, 90), d: 520 + E.zuf(0, 160), warte: 90, g1: f * 1.15, g2: r.width * 1.1, g: f, bg: s * 1.5, bild: B.bild(bn, s), ease: (t) => t * t * (3 - 2 * t) * 0.6 + t * t * 0.4, spur: e.t === 'farbe' ? M.FARBEN[e.c].f : '#ffd76a', spurr: 9, dicht: 1, fertig: () => { if (sp1 !== lauf) return; const z = lauf.z[i]; if (z.zeig > 0) z.zeig--; zielMalen(i); const q = $(`[data-z="${i}"]`); if (q) { q.classList.remove('hupf'); void q.offsetWidth; q.classList.add('hupf'); } T.spiel(z.zeig ? 'ziel' : 'zielvoll'); E.funken(r.left + r.width / 2, r.top + r.height / 2, '#ffd76a', z.zeig ? 4 : 26, z.zeig ? 150 : 330); if (!z.zeig) V.freue(1.6); } });
  }

  async function ziehe(m) {
    const lauf = sp1; if (!lauf || lauf.fertig) return; clearTimeout(ruheUhr); lauf.alt = K.klon(lauf.S); lauf.zaehl++; const ph = K.zug(lauf.S, m, true); zuegeSetzen(lauf.alt.mv - 1); if (!lauf.wz) hinweis(''); await V.spiele(ph); if (sp1 !== lauf) return; if (lauf.S.kasc >= 3) V.freue(1.3); await danach(lauf);
  }
  async function danach(lauf) {
    zuegeSetzen(lauf.S.mv); setTimeout(() => { if (sp1 === lauf && !V.gesperrt()) zieleStand(); }, 900); kofferBauen();
    if (lauf.S.status === 'sieg') return sieg(lauf); if (lauf.S.status === 'aus') return verloren(lauf);
    const p = V.holPuffer(); if (p && K.erlaubt(lauf.S, p) && !lauf.wz) return ziehe(p); lehre(); ruhe();
  }
  // Nach etwas Bedenkzeit zeigt das Spiel einen guten Zug
  function ruhe() { clearTimeout(ruheUhr); const lauf = sp1; ruheUhr = setTimeout(() => { if (sp1 !== lauf || !lauf || lauf.fertig || lauf.wz || V.gesperrt() || V.hatTipp() || kEl.classList.contains('auf')) return; const m = Bot.bester(lauf.S, 4711, 2); if (m) V.setzeTipp(m); }, 8000); }

  // Kurze Anleitung in den ersten Leveln
  function lehre() {
    const l = sp1; if (!l || l.demo || l.fertig) return; const z = l.zaehl, t = sp.tut, S = l.S;
    if (l.nr === 1 && z === 0) { hinweis('Zieh einen Stein auf seinen Nachbarn. <b>Drei gleiche</b> brennen ab und blasen die Asche darunter weg.'); const m = Bot.bester(S, 99, 1); if (m) V.setzeTipp(m, true); }
    else if (l.nr === 1 && z === 1) { t.glut = 1; merke(); hinweis('Dein Treffer hinterlässt <b>Glut</b>. Triff dort innert drei Zügen nochmals, dann brennt die ganze Glut ab.'); }
    else if (l.nr === 1 && z === 3) hinweis('Vier in einer Reihe geben eine <b>Rakete</b>, ein Viererquadrat einen <b>Knallfrosch</b>.', 9000);
    else if (l.nr === 2 && z === 0) hinweis('Oben brennt dein Holz: <b>Jeder Zug</b> kostet ein Stück. Bleibt viel übrig, gibt es mehr Sterne.', 9000);
    else if (l.nr === 3 && z === 0) hinweis('Unten liegt dein Koffer. Das <b>Zündholz</b> trifft ein beliebiges Feld und kostet keinen Zug.', 9000);
    else if (l.nr === 4 && z === 0) hinweis('Tausch zwei Feuerwerke miteinander. Zusammen zünden sie <b>viel stärker</b>.', 9000);
  }

  // ---------- Koffer ----------
  function kofferBauen() { const k = $('#koffer'), li = WERKZEUG.filter(offen), l = k.scrollLeft; k.innerHTML = li.map((p) => `<button type="button" class="wz ${hab(p.id) ? '' : 'null'} ${sp1 && sp1.wz === p ? 'an' : ''}" data-tu="wz" data-a="${p.id}" title="${p.n}: ${p.t}" aria-label="${p.n}, ${hab(p.id)} Stück. ${p.t}">${bildEl(p.id, null, 52)}<em>${hab(p.id) || '+'}</em></button>`).join(''); B.fuelle(k); k.scrollLeft = l; }
  function wzWahl(p) { if (!sp1) return; sp1.wz = p; V.setzeWerkzeug(p && p.wahl ? p : null); $$('#koffer .wz').forEach((e) => e.classList.toggle('an', !!p && e.dataset.a === p.id)); if (!p) { hinweis(''); ruhe(); return; } const wie = { feld: 'Tipp ein Feld an.', stein: 'Tipp einen Stein an.', paar: 'Zieh einen Stein auf seinen Nachbarn.', pfad: 'Zieh über bis zu sechs Felder.' }[p.wahl]; hinweis(`<span><b>${p.n}:</b> ${wie || p.t}</span>${wie ? '' : `<button type="button" class="knopf klein haupt" data-tu="wzlos">Einsetzen</button>`}`); }
  function wzTipp(id) {
    const l = sp1, p = M.PU[id]; if (!l || l.fertig || l.demo) return; T.spiel('klick'); if (l.wz === p) return wzWahl(null);
    if (!hab(id)) { return kaufkarte(p); } if (id === 'feder' && !l.alt) return hinweis('Die Phönixfeder macht einen <b>Zug</b> ungeschehen, solange danach kein Werkzeug kam. Gerade gibt es keinen.', 4000); wzWahl(p);
  }
  async function setzeEin(o) {
    const l = sp1, p = l && l.wz; if (!p || V.gesperrt() || l.fertig) return; if (!hab(p.id)) return wzWahl(null); clearTimeout(ruheUhr); gib(p.id, -1); merke(); wzWahl(null); hinweis('');
    if (p.id === 'feder') { l.S = l.alt; l.alt = null; V.sperren(true); V.zurueck(l.S); T.spiel('glut'); zuegeSetzen(l.S.mv); l.z.forEach((z, i) => { z.zeig = l.S.ziele[i].r; zielMalen(i); }); kofferBauen(); setTimeout(() => { if (sp1 === l) { V.sperren(false); ruhe(); } }, 420); return; }
    l.alt = null; const ph = K.werkzeug(l.S, p.id, o || {}, true); await V.spiele(ph); if (sp1 === l) await danach(l);
  }
  function kaufkarte(p) { karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>${p.n}</h2><div class="reihe">${bildEl(p.id, null, 110).replace('<canvas', '<canvas style="width:110px;height:110px"')}</div><p>${p.t}</p><div class="beute">${FUNKE}<b data-geld></b></div><div class="reihe"><button type="button" class="knopf haupt" data-tu="kauf1" data-a="${p.id}" ${sp.f < p.p ? 'disabled' : ''}>Kaufen für ${p.p}</button></div>${sp.f < p.p ? '<p>Dafür reichen deine Funken noch nicht. Jedes geschaffte Level bringt neue.</p>' : ''}`, { rahmen: 'var(--senf)' }); }
  function kaufe(id) { const p = M.PU[id]; if (!p || !offen(p) || sp.f < p.p) return false; sp.f -= p.p; gib(id, 1); merke(); geld(); T.spiel('kauf'); return true; }

  // ---------- Ende eines Levels ----------
  async function sieg(l) {
    l.fertig = true; clearTimeout(ruheUhr); V.sperren(true); V.freue(9); const rest = l.S.mv, st = rest >= l.L.st[1] ? 3 : rest >= l.L.st[0] ? 2 : 1; const { x, y, f } = V.mitte();
    await V.pause(420); if (sp1 !== l) return; hinweis(''); T.spiel('sieg'); E.text(x, y, 'Abgebrannt!', '#ffc93c', Math.min(64, f * 1.05), { d: 1.7, vy: -16, ro: -0.06 }); E.konfetti(x - f * 4, y + f * 3, 40, -1.1, 900); E.konfetti(x + f * 4, y + f * 3, 40, -2.04, 900); await V.pause(1150); if (sp1 !== l) return;
    if (rest || l.S.z.some((z) => z && z.it && z.it.sp)) { l.S.mv = Math.min(rest, 18); const ph = K.finale(l.S, true); await V.spiele(ph); if (sp1 !== l) return; V.sperren(true); } V.setzeHolz({ lebt: false }); await V.pause(320); if (sp1 !== l) return;
    if (l.demo) return karte(`<h2>So ging es auf</h2><p>Das war ein echter Durchgang mit genau deinem Startbrett, ohne Werkzeug.</p><div class="reihe"><button type="button" class="knopf haupt gross" data-tu="nochmal" data-a="${l.nr}">Selber spielen</button><button type="button" class="knopf" data-tu="schachtel" data-a="${Math.floor((l.nr - 1) / 10)}">Zur Schachtel</button></div>`, { rahmen: 'var(--petrol)' });
    const erst = !sp.st[l.nr], alt = sp.st[l.nr] || 0, lohn = (erst ? 20 : 4) + Math.max(0, st - alt) * 6 + Math.min(20, rest); sp.f += lohn; sp.st[l.nr] = Math.max(alt, st); sp.ver[l.nr] = 0;
    const neu = []; if (l.nr === sp.lvl) { sp.lvl = l.nr + 1; for (const p of M.POWERUPS) if (p.ab === sp.lvl && !sp.frei[p.id]) { sp.frei[p.id] = 1; gib(p.id, 3); neu.push(p); } }
    const fertig = l.nr % 10 === 0 && erst; let extra = ''; if (fertig) { const w = [...WERKZEUG, ...START].filter(offen).sort(() => Math.random() - 0.5).slice(0, 3); w.forEach((p) => gib(p.id, 1)); extra = `<h4>Schachtel leer gebrannt! Zur Belohnung:</h4><div class="mini">${w.map((p) => bildEl(p.id, null, 38).replace('<canvas', `<canvas title="${p.n}"`)).join('')}</div>`; } merke();
    const letzt = l.nr >= MAX, b = Math.floor((l.nr - 1) / 10);
    karte(`<h2>Level ${l.nr} geschafft</h2><div class="sterne">${[1, 2, 3].map((k) => bildEl('stern', k <= st ? 1 : 0, 100)).join('')}</div><div class="beute">+${lohn} ${FUNKE}</div>${neu.map((p) => `<div class="neukarte">${bildEl(p.id, null, 96)}<div><small>Neu im Koffer, 3 Stück geschenkt</small><h3>${p.n}</h3><p>${p.t}</p></div></div>`).join('')}${extra}${letzt ? '<p>Das war das letzte Holz. Alle 300 Level sind geschafft!</p>' : ''}<div class="reihe">${letzt ? '<button type="button" class="knopf haupt gross" data-tu="regal">Zum Regal</button>' : fertig ? `<button type="button" class="knopf haupt gross" data-tu="schachtel" data-a="${b + 1}">Nächste Schachtel</button>` : `<button type="button" class="knopf haupt gross" data-tu="level" data-a="${l.nr + 1}">Weiter</button>`}<button type="button" class="knopf" data-tu="level" data-a="${l.nr}">Nochmal</button></div>`, { rahmen: 'var(--senf)' });
    $$('.sterne canvas').forEach((e, k) => { if (k < st) { e.classList.add('rein'); e.style.animationDelay = 0.25 + k * 0.3 + 's'; setTimeout(() => { if (e.isConnected) T.spiel('stern', k); }, 380 + k * 300); } });
  }
  async function verloren(l) {
    l.fertig = true; clearTimeout(ruheUhr); V.sperren(true); V.setzeHolz({ lebt: false }); T.spiel('aus'); const p = V.holzSpitze(); E.rauch(p.x, p.y, 40, 10); await V.pause(800); if (sp1 !== l) return;
    const fehlt = l.S.ziele.filter((g) => g.r > 0).map((g) => `<div class="ziel">${zielBild([g.t, 0, g.c])}<b>${g.r}</b></div>`).join(''), preis = 60 + 40 * (l.mehr || 0);
    karte(`<h2>Holz abgebrannt</h2><p>Das hat noch gefehlt:</p><div class="reihe">${fehlt}</div><div class="reihe"><button type="button" class="knopf haupt" data-tu="mehr" data-a="${preis}" ${sp.f < preis ? 'disabled' : ''}>5 Züge für ${preis} Funken</button><button type="button" class="knopf" data-tu="nochmal" data-a="${l.nr}">Nochmal versuchen</button></div><div class="reihe"><button type="button" class="knopf klein" data-tu="demo" data-a="${l.nr}">Lösung ansehen</button><button type="button" class="knopf klein" data-tu="schachtel" data-a="${Math.floor((l.nr - 1) / 10)}">Zur Schachtel</button></div><div class="beute">${FUNKE}<b data-geld></b></div>`, { rahmen: '#50466b' });
  }
  async function mehrZuege(preis) { const l = sp1; if (!l || sp.f < preis) return; sp.f -= preis; l.mehr = (l.mehr || 0) + 1; merke(); karteZu(true); l.fertig = false; V.setzeHolz({ lebt: true }); await V.spiele(K.werkzeug(l.S, 'sanduhr', {}, true)); if (sp1 === l) await danach(l); }
  // Spielt die gespeicherte Lösung zu genau diesem Startbrett vor
  async function vorfuehren() { const l = sp1, ms = K.entpacke(l.L.w, l.L.lo[l.v][1]); hinweis('Matchle zeigt dir einen Weg, der <b>sicher aufgeht</b>.'); for (const m of ms) { if (sp1 !== l) return; V.setzeTipp(m, true); await V.pause(620); if (sp1 !== l) return; V.setzeTipp(null); const vor = l.S.mv; const ph = K.zug(l.S, m, true); zuegeSetzen(vor - 1); await V.spiele(ph); if (sp1 !== l) return; V.sperren(true); zuegeSetzen(l.S.mv); if (l.S.status === 'sieg') return sieg(l); } }

  function verlassen() { const l = sp1; const raus = () => { const b = Math.floor((l.nr - 1) / 10); if (!l.demo && l.zaehl && !l.fertig) { sp.ver[l.nr] = (sp.ver[l.nr] || 0) + 1; merke(); } sp1 = null; clearTimeout(ruheUhr); schachtel(b); }; if (!l) return regal(); if (l.zaehl && !l.fertig && !l.demo) karte(`<h2>Level verlassen?</h2><p>Dein Fortschritt in diesem Level geht verloren.</p><div class="reihe"><button type="button" class="knopf haupt" data-tu="karteZu">Weiterspielen</button><button type="button" class="knopf" data-tu="raus">Verlassen</button></div>`); else raus(); verlassen.raus = raus; }

  // ---------- Laden, Handbuch, Optionen ----------
  function laden() { const li = [...WERKZEUG, ...START]; karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Laden</h2><div class="beute" style="justify-content:flex-start">${FUNKE}<b data-geld></b></div><p>Funken bekommst du für jedes geschaffte Level. Echtes Geld kostet hier nichts.</p><div class="liste">${li.map((p) => { const o = offen(p); return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl(p.id, null, 64)}<div><h3>${p.n}${o ? ` × ${hab(p.id)}` : ''}</h3><p>${o ? p.t : `Kommt mit Level ${p.ab} in den Koffer.`}</p>${o ? `<button type="button" class="knopf klein" data-tu="kauf" data-a="${p.id}" ${sp.f < p.p ? 'disabled' : ''}>${FUNKE}${p.p}</button>` : ''}</div></div>`; }).join('')}</div>`, { breit: 1, rahmen: 'var(--senf)' }); }
  function handbuch(teil) {
    teil = teil || 'fw'; const da = Math.ceil(Math.min(sp.lvl, MAX) / 10);
    const f = teil === 'h' ? M.SCHACHTELN.map((s, i) => { const h = M.HINDERNIS[s.h], o = i < da; return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl('_', s.h, 64)}<div><small>Ab Level ${i * 10 + 1}</small><h3>${o ? h.n : 'Noch verpackt'}</h3><p>${o ? h.t : `Steckt in Schachtel ${i + 1}.`}</p></div></div>`; }) : M.POWERUPS.filter((p) => p.art === teil).map((p) => { const o = teil === 'fw' || offen(p); return `<div class="eintrag ${o ? '' : 'dunkel'}">${bildEl(p.id, null, 64)}<div><small>${p.form || 'Ab Level ' + p.ab}</small><h3>${p.n}</h3><p>${p.t}</p></div></div>`; });
    const r = (id, n) => `<button type="button" class="knopf klein" data-tu="handbuch" data-a="${id}" aria-pressed="${teil === id}">${n}</button>`;
    karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Handbuch</h2><div class="reiter">${r('fw', 'Feuerwerk')}${r('wz', 'Werkzeuge')}${r('st', 'Starthilfen')}${r('h', 'Hindernisse')}</div>${teil === 'fw' ? '<p>Feuerwerk entsteht aus grossen Treffern. Antippen zündet es, zwei davon getauscht zünden gemeinsam. <b>Glut</b> bleibt drei Züge auf den Feldern deines letzten Treffers liegen: Wird dort wieder etwas geräumt, brennt die ganze zusammenhängende Glut ab.</p>' : ''}<div class="liste">${f.join('')}</div>`, { breit: 1, rahmen: 'var(--petrol)' });
  }
  function optionen() { const z = (k, n, t) => `<div class="schalter"><span>${n}</span><button type="button" class="knopf klein ${sp[k] ? 'haupt' : ''}" data-tu="schalte" data-a="${k}" aria-pressed="${!!sp[k]}">${sp[k] ? 'An' : 'Aus'}</button></div>`; karte(`<button type="button" class="knopf klein zu" data-tu="karteZu" aria-label="Schliessen">✕</button><h2>Optionen</h2>${z('ton', 'Geräusche')}${z('mus', 'Musik')}${z('ruhig', 'Weniger Bewegung')}<div class="schalter"><span>Spielstand löschen</span><button type="button" class="knopf klein" data-tu="loeschen">Löschen</button></div>`); }
  function anwenden() { T.setze(sp.ton, sp.mus); E.ruhig = sp.ruhig; document.body.classList.toggle('ruhig', sp.ruhig); }

  // ---------- Klicks ----------
  const TU = {
    regal: (a) => { karteZu(true); sp1 = null; regal(a); }, schachtel: (a) => { karteZu(true); sp1 = null; schachtel(a); }, level: (a) => { karteZu(true); if (schirmName === 'regal' || schirmName === 'spiel') { sp1 = null; schachtel(Math.floor((a - 1) / 10)); } levelkarte(a); }, zu: () => T.spiel('nein'),
    anzuenden: (a) => starte(+a), karteZu: () => karteZu(), laden, handbuch, optionen, verlassen, raus: () => { karteZu(true); verlassen.raus(); },
    starthilfe: (id, e) => { const p = M.PU[id]; if (!hab(id) && !kaufe(id)) { $('#starttext').textContent = `${p.n} kostet ${p.p} Funken, du hast ${sp.f}.`; return T.spiel('nein'); } if (gewaehlt.has(id)) gewaehlt.delete(id); else gewaehlt.add(id); const an = gewaehlt.has(id); e.classList.toggle('an', an); e.classList.remove('null'); e.setAttribute('aria-pressed', an); $('em', e).textContent = hab(id); $('#starttext').textContent = `${p.n}: ${p.t}`; },
    wz: wzTipp, wzlos: () => setzeEin({}), kauf1: (id) => { if (kaufe(id)) { karteZu(true); kofferBauen(); wzWahl(M.PU[id]); } }, kauf: (id) => { if (kaufe(id)) { const s = kEl.scrollTop; laden(); kEl.scrollTop = s; } },
    nochmal: (a) => { if (sp1 && !sp1.demo) sp.ver[a] = (sp.ver[a] || 0) + 1; merke(); starte(+a); }, demo: (a) => { const v = sp1 ? sp1.v : 0; sp.ver[a] = v; merke(); starte(+a, { demo: 1, v }); }, mehr: (a) => mehrZuege(+a),
    schalte: (k) => { sp[k] = !sp[k]; merke(); T.start(); anwenden(); optionen(); }, loeschen: () => karte('<h2>Wirklich alles löschen?</h2><p>Level, Sterne, Funken und Werkzeuge sind danach weg.</p><div class="reihe"><button type="button" class="knopf haupt" data-tu="karteZu">Behalten</button><button type="button" class="knopf" data-tu="wegdamit">Löschen</button></div>'), wegdamit: () => { sp = NEU(); merke(); anwenden(); karteZu(true); sp1 = null; regal(); },
  };
  document.addEventListener('click', (e) => { const k = e.target.closest('[data-tu]'); if (k) { T.start(); if (k.dataset.tu !== 'wz') T.spiel('klick'); TU[k.dataset.tu](k.dataset.a, k); } else if (e.target === kEl && zuSchliessbar()) karteZu(); });
  const zuSchliessbar = () => !!$('[data-tu="karteZu"]', kEl);
  document.addEventListener('keydown', (e) => { if (!kEl.classList.contains('auf')) return; if (e.key === 'Escape' && zuSchliessbar()) karteZu(); if (e.key === 'Tab') { const li = $$('button:not([disabled])', kEl); if (!li.length) return; const i = li.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === li.length - 1) { e.preventDefault(); li[e.shiftKey ? li.length - 1 : 0].focus(); } } });
  let gr = 0; addEventListener('resize', () => { clearTimeout(gr); gr = setTimeout(() => { const o = $('#regal').scrollTop; if (schirmName === 'regal') { regal(); $('#regal').scrollTop = o; } else B.fuelle(); }, 160); });

  // ---------- Los ----------
  anwenden(); V.init($('#buehne'), $('#platz')); regal();
  if (document.fonts) Promise.all([document.fonts.load('20px "Bowlby One"'), document.fonts.load('600 16px "Barlow Semi Condensed"')]).then(() => { B.leeren(); if (schirmName === 'regal') regal(); else { B.fuelle(); V.masse(); } }).catch(() => {});
  M.App = { starte, sp: () => sp, partie: () => sp1, setze: (o) => { Object.assign(sp, o); merke(); regal(); } };
})();
