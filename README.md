# Matchle – Das Zündholz-Puzzle

Match-3 mit Streichhölzern: 30 Zündholzschachteln zu je 10 Hölzern ergeben 300 Level.
Reines HTML/CSS/JS ohne Build und ohne Abhängigkeiten, Spielstand im `localStorage`, läuft auf GitHub Pages.

Starten: `index.html` doppelklicken. Mit Server: `python tools/serve.py 8160` → http://localhost:8160

## Spielidee
- **Holz statt Zugzähler:** Oben brennt ein Zündholz ab, jeder Zug kostet ein Stück. Was übrig bleibt, wird zum Schlussfeuerwerk und bringt 2000 Punkte je Zug (`RESTPUNKTE` in `js/kern.js`). Das Schlussfeuerwerk wird immer schneller und lässt sich mit einem Tipp vorspulen.
- **Punkte entscheiden über das Metall:** Ein geschafftes Level lässt das erloschene Hölzchen normal, in Bronze, Silber oder Gold zurück (0 bis 3 Sterne). Bei Gold bleibt das ganze Streichholz stehen, in den anderen Fällen das abgebrannte. Die Schwellen stehen je Level in `L.st` und sind so gelegt, dass rund drei von vier gewonnenen Probepartien Gold erreichen.
- **Punkte sind sichtbar:** Jeder Treffer zeigt über dem Brett, was er bringt, samt Kettenfaktor. Die Siegkarte rechnet alles vor, die Regeln stehen im Handbuch unter „Punkte“.
- **Sterne sind das Geld:** Damit kauft man Werkzeuge und Starthilfen, im Laden oder mitten im Level, und nach einer Niederlage fünf weitere Züge.
- **Jede Form hat ihr eigenes Feuerwerk:** Aus vier Steinen lassen sich 5 Formen legen, aus fünf 12, gedreht und gespiegelt als eine gezählt. Diese 17 haben je ein eigenes Feuerwerk (`FORMEN` in `js/kern.js`). Sechs Steine (35 Formen) geben den Kometen, sieben (108) den Meteor: Beide schlagen in genau der Form ein, die gelegt wurde. Ab acht Steinen gibt es immer die Supernova, sie räumt ohnehin das ganze Brett. Drei Steine geben nichts. Z-Formen ohne Dreierreihe zünden nur durch den eigenen Zug.
- **Kombinieren vereint die Wirkung:** alle 210 Paare von Feuerwerken durch Tauschen, dazu zwei Werkzeuge nacheinander im Koffer.
- **Reinfunken:** Weiterspielen geht immer, auch während Kettenreaktionen, während die Hindernisse dran sind und mit Werkzeugen. Nichts wird vorgemerkt: Der Rest der laufenden Runde geschieht im selben Augenblick, die Steine gleiten an ihren Platz, und der Zug zündet sofort (`vorholen` in `js/brett.js`). Er führt die Kette weiter und gibt Zusatzpunkte.
- **Schlussfeuerwerk zum Mitspielen:** Auch nach dem Sieg zündet jeder Wisch sofort. Er verbraucht einen übrigen Zug, bringt dessen 2000 Punkte und die Zusatzpunkte. Ohne übrige Züge geht es im Schlussfeuerwerk noch bis zu insgesamt zwölf Mal weiter.
- **Glut:** Die Felder des letzten Treffers glühen drei Züge lang. Wird dort wieder etwas geräumt, brennt die ganze zusammenhängende Glut ab.
- **Jede Schachtel bringt genau ein neues Hindernis**, also alle 10 Level eines (30 insgesamt). Die Reihenfolge steht in `M.SCHACHTELN` in `js/texte.js`.
- **44 Powerups:** 20 Feuerwerke entstehen auf dem Brett, 18 Werkzeuge liegen im Koffer, 6 Starthilfen wählt man vor dem Level.
- **Endlos:** nur drei Muster, je rund 2000 Punkte gibt es einen Zug dazu (der Abstand wächst langsam). Bezahlt wird dort mit Zügen. Werte in `M.ENDLOS`.

## Jedes Level ist lösbar
Das Spiel würfelt mit festem Startwert, gleiche Züge ergeben also immer das gleiche Brett.
Zu jedem Level sind fünf Startbretter samt vollständiger Lösung gespeichert. Jede Lösung kommt ohne Werkzeuge
aus und lässt mindestens einen Zug übrig. Gespielt wird nur auf diesen Brettern. Nach jeder Niederlage folgt das
nächste, und die Bretter werden dabei tendenziell leichter.

## Dateien
- `js/texte.js` – Schachteln, Hindernisse, Farben, Powerups mit Preis und Freischaltung
- `js/kern.js` – Regeln ohne Anzeige; liefert jeden Zug als Folge von Phasen für die Animation
- `js/bot.js` – bewertet Züge: für Tipps im Spiel und für Probepartien beim Levelbau
- `js/level-daten.js` – die 300 Level mit Lösungen (erzeugt, nicht von Hand ändern)
- `js/zeichnen.js` – alle Steine, Hindernisse, Powerups und Etiketten als Vektorzeichnung
- `js/brett.js` – Brett, Animation, Eingabe per Maus, Finger und Tastatur, brennendes Holz
- `js/effekte.js` – Funken, Rauch, Scherben, Blitze, Konfetti
- `js/feier.js` – Siegfeier auf eigener Leinwand vor der Siegkarte: Raketen, Funken, Konfetti
- `js/orchester.js` – baut beim Laden 24 Instrumente (Streicher, Holz, Blech, Harfe, Schlagwerk) und den Saalhall aus Formeln, enthält fünf heitere Stücke in Dur und setzt sie Takt für Takt. Alles sitzt genau in der Mitte. Jeder Takt wird vorab still durchgerechnet und auf denselben Pegel gestellt, dahinter sitzt eine feste Obergrenze. Das Spielgeschehen hat keinen Einfluss auf die Lautstärke
- `js/ton.js` – Geräusche, Lautstärken und Mischung; Combos singen eine zusammenhängende Melodie im Takt und in der Harmonie der Musik (`singe`), statt jeden Treffer einzeln zu vertonen. Orchestertöne zu Ereignissen bleiben unter der Musik, Fanfaren ersetzen sie und sind genau so laut
- `js/app.js` – Regal, Levelkarte, Ablauf, Laden, Handbuch, Optionen, Spielstand

## Werkzeuge für die Entwicklung
Alle brauchen `python tools/serve.py 8160` und laufen im Browser.

| Seite | Zweck |
| --- | --- |
| `/tools/pruefer.html` | Spielt alle 1500 Lösungen nach, prüft die Reihenfolge der Hindernisse, dass keine zwei Formen dasselbe Feuerwerk geben, und alle Paare |
| `/tools/anzeige.html?bis=300&zuege=16` | Spielt jedes Level durch die echte Anzeige und vergleicht Bild und Regeln, danach jedes Feuerwerk einzeln und mit jedem anderen (`&paare=0` lässt das weg) |
| `/tools/bauen.html` | Baut alle Level neu und schreibt `js/level-daten.js`; einzelne mit `?nur=11-20`. `?sterne=1` behält die Level, ersetzt nur kaputte Lösungen und bestimmt die Punkteschwellen neu |
| `/tools/orchester.html` | Spielt Stücke und Instrumente einzeln und misst Stimmung, Pegel, Taktlängen, Seitengleichheit und die Lautstärke und die Ruhe (Töne je Sekunde) in nachgestellten Partien |
| `/tools/galerie.html` | Zeigt alle Zeichnungen auf einer Seite |

**Wichtig:** Jede Regeländerung in `js/kern.js` kann gespeicherte Lösungen ungültig machen.
Danach immer `pruefer.html` öffnen und bei Fehlern `bauen.html?sterne=1` laufen lassen.
