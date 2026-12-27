/* Matchle – Namen, Regeltexte und die Reihenfolge der 30 Schachteln.
   Jede Schachtel hat zehn Level und bringt ein neues Hindernis mit. */
(function (G) {
  'use strict';
  const M = G.Matchle = G.Matchle || {};

  // h: neues Hindernis, n: Name der Schachtel, f: Farbklang des Etiketts (Grund, Motiv, Akzent)
  M.SCHACHTELN = [
    { h: 'asche', n: 'Aschenbrödel', f: 0 },
    { h: 'kiste', n: 'Kistenhafen', f: 1 },
    { h: 'kette', n: 'Kettenwerk', f: 2 },
    { h: 'kohle', n: 'Kohlenkeller', f: 3 },
    { h: 'eis', n: 'Frostlicht', f: 4 },
    { h: 'wachs', n: 'Wachszieher', f: 5 },
    { h: 'siegel', n: 'Siegelpost', f: 1 },
    { h: 'mauer', n: 'Ziegelgasse', f: 0 },
    { h: 'zuender', n: 'Tick-Tack', f: 3 },
    { h: 'paket', n: 'Eilbote', f: 2 },
    { h: 'granit', n: 'Granitpass', f: 4 },
    { h: 'rauch', n: 'Rauchfang', f: 5 },
    { h: 'laterne', n: 'Laternenfest', f: 0 },
    { h: 'band', n: 'Holzfabrik', f: 1 },
    { h: 'gitter', n: 'Schlüsseldienst', f: 2 },
    { h: 'spinne', n: 'Dachboden', f: 5 },
    { h: 'tor', n: 'Kaminfeger', f: 3 },
    { h: 'honig', n: 'Honigmond', f: 1 },
    { h: 'katze', n: 'Dachkatze', f: 4 },
    { h: 'chamaeleon', n: 'Farbenspiel', f: 2 },
    { h: 'tresor', n: 'Tresorraum', f: 0 },
    { h: 'wirbel', n: 'Wirbelwind', f: 4 },
    { h: 'regen', n: 'Regentanz', f: 5 },
    { h: 'birne', n: 'Lichterkette', f: 3 },
    { h: 'kugel', n: 'Glasbläser', f: 2 },
    { h: 'maulwurf', n: 'Maulwurfshügel', f: 1 },
    { h: 'loescher', n: 'Feuerwehrfest', f: 0 },
    { h: 'zwilling', n: 'Zwillinge', f: 4 },
    { h: 'geist', n: 'Geisterstunde', f: 5 },
    { h: 'speier', n: 'Wasserspeier', f: 3 },
  ];

  // n: Name, z: Name als Ziel (Mehrzahl), t: Regel in ein, zwei Sätzen
  M.HINDERNIS = {
    asche: { n: 'Asche', z: 'Asche', t: 'Liegt unter den Steinen. Triff auf dem Feld, um eine Schicht wegzublasen.' },
    kiste: { n: 'Holzkiste', z: 'Kisten', t: 'Versperrt ein Feld. Treffer direkt daneben schlagen Bretter weg.' },
    kette: { n: 'Kette', z: 'Ketten', t: 'Der Stein darunter lässt sich nicht bewegen, passt aber in jede Reihe. Triff ihn, um die Kette zu sprengen.' },
    kohle: { n: 'Kohle', z: 'Kohlen', t: 'Fällt mit, passt aber zu keiner Farbe. Treffer daneben zerbröseln sie.' },
    eis: { n: 'Eisblock', z: 'Eisblöcke', t: 'Friert einen Stein ein. Treffer daneben tauen eine Schicht ab.' },
    wachs: { n: 'Kerzenwachs', z: 'Wachs', t: 'Breitet sich nach jedem Zug aus, in dem du kein Wachs getroffen hast.' },
    siegel: { n: 'Siegellack', z: 'Siegel', t: 'Bricht nur, wenn du daneben Steine in der Farbe des Siegels triffst. Oder mit Feuer.' },
    mauer: { n: 'Ziegelmauer', z: 'Mauern', t: 'Steht zwischen zwei Feldern. Darüber kann nichts tauschen oder fallen, bis du direkt an der Mauer triffst.' },
    zuender: { n: 'Zeitzünder', z: 'Zeitzünder', t: 'Zählt mit jedem Zug herunter. Bei null gehen dir drei Züge verloren. Triff ihn vorher.' },
    paket: { n: 'Eilpaket', z: 'Pakete', t: 'Unzerstörbar. Räum die Steine darunter weg, bis das Paket unten aus dem Brett rutscht.' },
    granit: { n: 'Granit', z: 'Granit', t: 'Treffer daneben prallen ab. Nur Feuer hilft: Feuerwerk, Glut oder Werkzeug.' },
    rauch: { n: 'Rauch', z: 'Rauch', t: 'Verdeckt die Steine. Treffer im Rauch oder daneben lüften durch.' },
    laterne: { n: 'Grosse Laterne', z: 'Laternen', t: 'Belegt vier Felder. Jeder Treffer daneben facht sie an, bis sie hell genug ist und alles rundum wegbrennt.' },
    band: { n: 'Förderband', z: 'Bänder', t: 'Schiebt nach jedem Zug alles, was darauf liegt, ein Feld weiter.' },
    gitter: { n: 'Gittertor', z: 'Gitter', t: 'Hält allem stand. Sammle alle Schlüssel auf dem Brett, dann springen sämtliche Gitter auf.' },
    spinne: { n: 'Spinne', z: 'Spinnen', t: 'Webt jeden zweiten Zug ein Netz über einen Stein in der Nähe. Drei Treffer daneben vertreiben sie.' },
    tor: { n: 'Kaminrohr', z: 'Rohre', t: 'Was oben in ein Rohr fällt, kommt aus dem Rohr mit derselben Farbe wieder heraus.' },
    honig: { n: 'Honig', z: 'Honig', t: 'Hält den Stein auf dem Feld fest und tropft jeden zweiten Zug tiefer. Triff den Stein, um ihn abzuwischen.' },
    katze: { n: 'Dachkatze', z: 'Katzen', t: 'Schläft auf einem Stein. Jeder Treffer daneben scheucht sie auf ein anderes Feld, der letzte ganz weg.' },
    chamaeleon: { n: 'Chamäleon', z: 'Chamäleons', t: 'Wechselt nach jedem Zug die Farbe. Der kleine Punkt zeigt, welche als nächste kommt.' },
    tresor: { n: 'Tresor', z: 'Tresore', t: 'Drei Schlösser: erst ein Treffer daneben, dann Feuer, dann noch ein Treffer.' },
    wirbel: { n: 'Wirbelwind', z: 'Wirbelwinde', t: 'Dreht nach jedem Zug alle Steine um sich herum ein Feld weiter.' },
    regen: { n: 'Regenwolke', z: 'Wolken', t: 'Zieht jeden Zug eine Spalte weiter. Unter ihr erlischt die Glut und Feuerwerk zündet nicht.' },
    birne: { n: 'Lichterkette', z: 'Lämpchen', t: 'Nur das leuchtende Lämpchen lässt sich treffen. Danach springt das Licht zum nächsten.' },
    kugel: { n: 'Glaskugel', z: 'Glaskugeln', t: 'Zerspringt, wenn sie mindestens zwei Felder am Stück fällt. Oder durch Feuer.' },
    maulwurf: { n: 'Maulwurf', z: 'Maulwurf-Treffer', t: 'Wechselt nach jedem Zug das Loch. Triff neben dem Loch, aus dem er gerade schaut.' },
    loescher: { n: 'Feuerlöscher', z: 'Feuerlöscher', t: 'Sprüht jeden dritten Zug Schaum über zwei Steine und löscht die Glut in der Nähe.' },
    zwilling: { n: 'Zwillingskristall', z: 'Kristalle', t: 'Beide Hälften müssen kurz nacheinander getroffen werden, sonst heilt der Sprung wieder.' },
    geist: { n: 'Nachtgespenst', z: 'Gespenster', t: 'Schwebt nach jedem Zug ein Feld weiter und fürchtet nur Feuer.' },
    speier: { n: 'Wasserspeier', z: 'Wasserspeier', t: 'Der Endgegner. Friert alle vier Züge Steine ein und löscht die ganze Glut. Triff ihn von allen Seiten.' },
  };

  // Farben der Glücksbringer
  M.FARBEN = [
    { n: 'Herz', z: 'Herzen', g: '#e23b3f', d: '#a3182c', h: '#ff8d7e', f: '#ff5a4d' },
    { n: 'Stern', z: 'Sterne', g: '#f7b51c', d: '#c47a08', h: '#ffe489', f: '#ffc93c' },
    { n: 'Kleeblatt', z: 'Kleeblätter', g: '#2fa866', d: '#126b45', h: '#8fe0a0', f: '#4fdc8a' },
    { n: 'Mond', z: 'Monde', g: '#3b7fe0', d: '#1c4aa3', h: '#a5d2ff', f: '#5aa6ff' },
    { n: 'Blume', z: 'Blumen', g: '#a350c9', d: '#6a2590', h: '#e5a8f2', f: '#cf7bf0' },
    { n: 'Hufeisen', z: 'Hufeisen', g: '#e9e0cf', d: '#a8987f', h: '#ffffff', f: '#fff3d8' },
  ];

  /* Die 44 Powerups: 20 Feuerwerke, 18 Werkzeuge, 6 Starthilfen.
     mu: die Form, aus der ein Feuerwerk entsteht
     art: 'fw' entsteht auf dem Brett · 'wz' Werkzeug im Spiel · 'st' Starthilfe vor dem Spiel
     ab: Level, ab dem es im Koffer liegt · p: Preis in Sternen
     wahl: was man antippt – 'feld', 'stein', 'paar', 'pfad' oder nichts */
  M.POWERUPS = [
    { id: 'rakete', art: 'fw', n: 'Rakete', form: '4 in einer Reihe', mu: ['XXXX'], t: 'Fegt eine ganze Reihe oder Spalte leer.' },
    { id: 'frosch', art: 'fw', n: 'Knallfrosch', form: '4 als Quadrat', mu: ['XX', 'XX'], t: 'Trifft seine Nachbarn und springt dann auf ein Ziel.' },
    { id: 'winkel', art: 'fw', n: 'Winkelblitz', form: '4 als L', mu: ['X.', 'X.', 'XX'], t: 'Zwei Strahlen im rechten Winkel, immer in die längeren Richtungen.' },
    { id: 'dreizack', art: 'fw', n: 'Dreizack', form: '4 als T', mu: ['XXX', '.X.'], t: 'Drei Strahlen, jeder vier Felder weit.' },
    { id: 'schwaermer', art: 'fw', n: 'Schwärmer', form: '4 als Z', mu: ['XX.', '.XX'], t: 'Saust im Zickzack quer über das ganze Brett.' },
    { id: 'rad', art: 'fw', n: 'Feuerrad', form: '5 in einer Reihe', mu: ['XXXXX'], t: 'Holt alle Steine einer Farbe. Tausch es mit der Farbe, die du willst.' },
    { id: 'boeller', art: 'fw', n: 'Böller', form: '5 als Fahne: Quadrat und ein Stein', mu: ['XX', 'XX', 'X.'], t: 'Sprengt alles im Umkreis von zwei Feldern.' },
    { id: 'zwillingsrakete', art: 'fw', n: 'Zwillingsrakete', form: '5 als langes L', mu: ['X.', 'X.', 'X.', 'XX'], t: 'Zwei Raketen fegen die Reihe darüber und die Reihe darunter leer.' },
    { id: 'schlange', art: 'fw', n: 'Feuerschlange', form: '5 als langes Z', mu: ['XX..', '.XXX'], t: 'Schlängelt sich waagrecht und senkrecht durch das Brett.' },
    { id: 'kreuzrakete', art: 'fw', n: 'Kreuzrakete', form: '5 als grosses T', mu: ['XXX', '.X.', '.X.'], t: 'Fegt die ganze Reihe und die ganze Spalte leer.' },
    { id: 'feuerring', art: 'fw', n: 'Feuerring', form: '5 als U', mu: ['X.X', 'XXX'], t: 'Brennt einen Ring mit zwei Feldern Abstand rundherum.' },
    { id: 'ecken', art: 'fw', n: 'Eckenzünder', form: '5 als grosser Winkel', mu: ['X..', 'X..', 'XXX'], t: 'Zündet in allen vier Ecken des Bretts zugleich.' },
    { id: 'schere', art: 'fw', n: 'Scherenfeuer', form: '5 als Treppe', mu: ['X..', 'XX.', '.XX'], t: 'Schneidet beide Diagonalen durch das ganze Brett.' },
    { id: 'achtstern', art: 'fw', n: 'Achtstern', form: '5 als Kreuz', mu: ['.X.', 'XXX', '.X.'], t: 'Strahlt in alle acht Richtungen bis zum Rand.' },
    { id: 'konfetti', art: 'fw', n: 'Konfettibombe', form: '5 als Reihe mit Beule', mu: ['..X.', 'XXXX'], t: 'Trifft rundherum jedes zweite Feld, wie auf einem Schachbrett.' },
    { id: 'kettenblitz', art: 'fw', n: 'Kettenblitz', form: '5 als grosses Z', mu: ['XX.', '.X.', '.XX'], t: 'Springt nacheinander auf die sechs wichtigsten Felder.' },
    { id: 'muehle', art: 'fw', n: 'Feuermühle', form: '5 als Windrad', mu: ['.XX', 'XX.', '.X.'], t: 'Vier gebogene Flügel wirbeln um die Mitte.' },
    { id: 'komet', art: 'fw', n: 'Komet', form: '6 zusammen', mu: ['XXX', 'XXX'], t: 'Schlägt in genau der Form ein, die du gelegt hast, doppelt so gross. Dazu Reihe und Spalte.' },
    { id: 'meteor', art: 'fw', n: 'Meteor', form: '7 zusammen', mu: ['X.X', 'XXX', 'X.X'], t: 'Schlägt zweimal in deiner Form ein: hier und auf dem wichtigsten Ziel.' },
    { id: 'nova', art: 'fw', n: 'Supernova', form: '8 oder mehr zusammen', mu: ['XXX', 'XXX', 'XX.'], t: 'Trifft jedes Feld auf dem Brett.' },

    { id: 'zuendholz', art: 'wz', ab: 3, p: 2, wahl: 'feld', n: 'Zündholz', t: 'Trifft ein einzelnes Feld.' },
    { id: 'wunderkerze', art: 'wz', ab: 7, p: 3, wahl: 'feld', n: 'Wunderkerze', t: 'Brennt ein Quadrat von 3 × 3 Feldern frei.' },
    { id: 'blasebalg', art: 'wz', ab: 10, p: 2, n: 'Blasebalg', t: 'Wirbelt alle Steine neu durcheinander.' },
    { id: 'fontaene', art: 'wz', ab: 13, p: 4, wahl: 'feld', n: 'Feuerfontäne', t: 'Schiesst durch die Spalte hoch und verbrennt unten auch die Nachbarn.' },
    { id: 'zange', art: 'wz', ab: 19, p: 3, wahl: 'paar', n: 'Zange', t: 'Tauscht zwei Nachbarn, auch wenn nichts zusammenpasst.' },
    { id: 'feder', art: 'wz', ab: 22, p: 3, n: 'Phönixfeder', t: 'Macht deinen letzten Zug ungeschehen.' },
    { id: 'bengal', art: 'wz', ab: 26, p: 5, wahl: 'stein', n: 'Bengalfeuer', t: 'Verbrennt alle Steine in der Farbe, die du antippst.' },
    { id: 'zuendschnur', art: 'wz', ab: 30, p: 4, wahl: 'pfad', n: 'Zündschnur', t: 'Zieh eine Schnur über bis zu sechs Felder. Sie brennt der Reihe nach ab.' },
    { id: 'farbpulver', art: 'wz', ab: 34, p: 3, wahl: 'stein', n: 'Farbpulver', t: 'Färbt die acht Nachbarn wie den Stein, den du antippst.' },
    { id: 'sanduhr', art: 'wz', ab: 42, p: 5, n: 'Sanduhr', t: 'Schenkt dir fünf Züge.' },
    { id: 'tauwetter', art: 'wz', ab: 46, p: 4, n: 'Tauwetter', t: 'Trifft alles, was über den Steinen liegt: Eis, Ketten, Netze, Schaum, Rauch, Katzen.' },
    { id: 'brennglas', art: 'wz', ab: 50, p: 3, wahl: 'feld', n: 'Brennglas', t: 'Bringt 3 × 3 Felder fünf Züge lang zum Glühen.' },
    { id: 'kreuzfeuer', art: 'wz', ab: 58, p: 4, wahl: 'feld', n: 'Kreuzfeuer', t: 'Brennt beide Diagonalen durch das Feld.' },
    { id: 'presslufthammer', art: 'wz', ab: 66, p: 5, n: 'Presslufthammer', t: 'Trifft jedes Hindernis, das ein Feld versperrt.' },
    { id: 'lava', art: 'wz', ab: 74, p: 4, n: 'Lavastrom', t: 'Räumt die zwei untersten Felder jeder Spalte.' },
    { id: 'funkenregen', art: 'wz', ab: 82, p: 5, n: 'Funkenregen', t: 'Sechs Funken suchen sich selbst die wichtigsten Ziele.' },
    { id: 'schirm', art: 'wz', ab: 90, p: 4, n: 'Regenschirm', t: 'Vier Züge lang ruhen alle Hindernisse, die sich sonst bewegen oder wachsen.' },
    { id: 'spiegelkugel', art: 'wz', ab: 100, p: 6, n: 'Spiegelkugel', t: 'Verdoppelt alles Feuerwerk auf dem Brett. Ist keines da, zaubert sie zwei Stück.' },

    { id: 'extraholz', art: 'st', ab: 5, p: 3, n: 'Langes Holz', t: 'Du startest mit drei Zügen mehr.' },
    { id: 'raketenstart', art: 'st', ab: 16, p: 3, n: 'Raketenstart', t: 'Drei Raketen liegen schon auf dem Brett.' },
    { id: 'boellerstart', art: 'st', ab: 38, p: 3, n: 'Böllerstart', t: 'Zwei Böller liegen schon auf dem Brett.' },
    { id: 'dauerglut', art: 'st', ab: 54, p: 3, n: 'Dauerglut', t: 'Glut hält in diesem Level sechs statt drei Züge.' },
    { id: 'radstart', art: 'st', ab: 70, p: 4, n: 'Radstart', t: 'Ein Feuerrad liegt schon auf dem Brett.' },
    { id: 'farbfilter', art: 'st', ab: 86, p: 4, n: 'Farbfilter', t: 'Zwölf Züge lang fällt eine Farbe weniger nach.' },
  ];
  M.PU = {};
  M.POWERUPS.forEach((p) => { M.PU[p.id] = p; });
  // Je zwei Feuerwerke zusammen: beide Wirkungen in einem. Für alle Paare, die hier nicht stehen, gilt KOMBIREGEL
  M.KOMBIREGEL = [['frosch', 'Zwei Frösche tragen das andere Feuerwerk auf zwei Ziele.'], ['rad', 'Alle Steine einer Farbe werden zum anderen Feuerwerk.'], ['nova', 'Das andere Feuerwerk zündet, dann folgen zwei Supernova-Wellen.'], ['', 'Beide zünden zugleich und danach noch einmal auf dem wichtigsten Ziel.']];
  M.KOMBI = [
    ['rakete', 'rakete', 'Reihe und Spalte zugleich.'],
    ['rakete', 'frosch', 'Der Frosch trägt die Rakete zu einem Ziel und zündet sie dort.'],
    ['rakete', 'boeller', 'Drei Reihen und drei Spalten, in der Mitte die Sprengung.'],
    ['rakete', 'rad', 'Alle Steine einer Farbe werden zu Raketen.'],
    ['rakete', 'komet', 'Der Komet räumt fünf Reihen und fünf Spalten.'],
    ['rakete', 'nova', 'Raketen durch drei Reihen und Spalten, dann zwei Supernova-Wellen.'],
    ['frosch', 'frosch', 'Drei Frösche springen auf drei Ziele.'],
    ['frosch', 'boeller', 'Der Frosch legt den Böller auf ein Ziel.'],
    ['frosch', 'rad', 'Alle Steine einer Farbe werden zu Knallfröschen.'],
    ['frosch', 'komet', 'Zwei Frösche holen je einen Kometen auf ein Ziel.'],
    ['frosch', 'nova', 'Eine Supernova hier, eine zweite trägt der Frosch zum Ziel.'],
    ['boeller', 'boeller', 'Eine Sprengung mit doppeltem Umkreis.'],
    ['boeller', 'rad', 'Alle Steine einer Farbe werden zu Böllern.'],
    ['boeller', 'komet', 'Riesensprengung und dazu fünf Reihen und fünf Spalten.'],
    ['boeller', 'nova', 'Riesensprengung, dann zwei Supernova-Wellen.'],
    ['rad', 'rad', 'Zwei Farben gehen in Flammen auf, danach zweimal das ganze Brett.'],
    ['rad', 'komet', 'Bis zu fünf Steine einer Farbe werden zu Kometen, der Rest der Farbe verbrennt.'],
    ['rad', 'nova', 'Bis zu drei Steine einer Farbe werden zur Supernova, der Rest der Farbe verbrennt.'],
    ['komet', 'komet', 'Zwei Einschläge, jeder räumt sieben Reihen und sieben Spalten.'],
    ['komet', 'nova', 'Fünf Reihen und Spalten, dann zwei Supernova-Wellen.'],
    ['nova', 'nova', 'Drei Wellen über das ganze Brett.'],
  ];
  /* Endlos-Level: nur drei Muster. Alle „punkte“ gibt es einen Zug dazu, jeder weitere kostet „mehr“ Punkte zusätzlich.
     laden: Powerup und Preis in Zügen */
  M.zahl = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '’');
  M.ENDLOS = {
    nr: 0, w: 8, h: 8, loch: [], zg: 20, ziele: [], d: [], endlos: { punkte: 2000, mehr: 50, dicht: 0.3 },
    laden: [['wunderkerze', 5], ['rakete', 5], ['frosch', 6], ['farbpulver', 6], ['boeller', 8], ['bengal', 10], ['komet', 10], ['rad', 12], ['spiegelkugel', 12], ['nova', 15]],
  };
  M.FWNAME = ['', 'rakete', 'rakete', 'frosch', 'boeller', 'rad', 'komet', 'nova', 'winkel', 'dreizack', 'schwaermer', 'zwillingsrakete', 'schlange', 'kreuzrakete', 'feuerring', 'ecken', 'schere', 'achtstern', 'konfetti', 'kettenblitz', 'muehle', 'meteor'];
})(typeof self !== 'undefined' ? self : this);
