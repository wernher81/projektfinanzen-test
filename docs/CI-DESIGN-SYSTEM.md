# Verbindliches Designsystem · ProjektFinanzen

Der gemeinsame Quellcode in TEST definiert das Erscheinungsbild für beide Kanäle. Die Kanalkonfiguration steuert Namen, TEST-Kennzeichnung, Icon, Version, Adressen, getrennte Datenspeicher und Worker sowie die Versionsnachrichten.

## Logo und App-Icons

Die Wortmarke ist weiß, Symbol und „Finanzen“ sind neongrün (#92f51a). Das Vektorsymbol wird in ganzzahliger Größe gerendert. Im Hellmodus steht die gesamte Wortmarke auf einer zusammenhängenden Kontrastfläche (#202039). Keine palettenabhängigen Logo-Farben oder Zoom-Transformationen. Die referenzierten icon5-Dateien verwenden den Neonrahmen; der TEST-Kanal trägt das gelbe Band (#ffda00). Ältere PNGs sind unreferenzierte historische Dateien. Die Installation verwendet „PF TEST“ in TEST und „ProjektFinanzen“ in LIVE als Kurznamen. Manifest-ID, Startpfad und Scope bleiben erhalten. Die Icon-URLs sind versioniert. Der Apple-Touch-Verweis, das Manifest und der Cache zeigen auf die aktuellen Dateien.

## Farben

Die Palette liefert Hintergrund (`--bg`), Oberfläche (`--surface`), Text (`--ink`), Sekundärtext (`--muted`), Trennlinie (`--line`) und Akzent (`--accent`). Die verbindlichen Farbwerte für Hell und Dunkel stehen in den Palettendefinitionen im Stylesheet der Anwendung. Die acht Farbkonzepte sind Emerald, Midnight Blue, Graphite & Copper, Nordic Violet, Aurora, Nordic, Neon und Prism. Die Auswahl der App ist verbindlich für die tatsächlich angebotenen Namen.

Für Auswertungen sind Ausgaben und positive Nettokosten korallenrot, Erträge und negative Nettokosten neongrün, Nullwerte neutralgrau. Zahl und Balken verwenden dasselbe Farbtokens. Neonwerte erhalten bei Bedarf eine dunkle Kontrastfläche. Projektfarbe und Budgetampel sind unabhängig. Die Budgetampel zeigt unter 80 % Grün, ab 80 % Gelb und ab 100 % Korallenrot.

## Komponenten und Layout

| Element | Verbindliches Muster | Unzulässig |
| --- | --- | --- |
| Typografie | Systemschrift. Standard, Groß und Sehr groß verwenden das vorhandene Skalensystem. Titelfont über `--pf-heading-size`. | Schrift bei Platzmangel eigenmächtig verkleinern. |
| Abstände | Komponentenabstände über `--pf-space-xs`, `--pf-space-sm`, `--pf-space-md`; Titelabstand über `--pf-heading-gap`. | Zufällige Leerflächen oder direkt aneinanderstoßende Aktionen. |
| Schaltflächen | Primär transparent mit Akzentfarbenrahmen und Akzenttext. Abbrechen und Später neutral und ohne Rahmen. Löschen korallenrot. Mindestens 44 CSS-Pixel Höhe. Ganze Wörter und responsiver Umbruch der Gruppe. | Deckende schwarze Füllungen und getrennte Wörter. |
| Symbole | Linien-Symbole mit `--pf-symbol-size` und `--pf-symbol-stroke`; sichtbarer Tastaturfokus. | Schwarze Füllung oder unsichtbarer Fokus. |
| Eingaben und Filter | Gemeinsame Radien, gleichmäßige Höhe, erreichbare Auswahlpfeile, beschriftete Checkboxen. | Abgeschnittene Kombifelder oder automatisches Öffnen von Auswahllisten. |
| Karten und Listen | Projektfarben bleiben erhalten, Listen verwenden dezente Trennlinien. Budget steht innerhalb der Projektkarte hinter einer Trennlinie mit schmalem Balken. | Zusätzliche dunkle Budgetkarte oder individuelle Rahmen um Auswertungszeilen. |
| Dialoge | Gemeinsame Breite, Innenabstände und Scrollgrenze. Aktionslisten mit Linien-Symbol, X rechts und Löschen am Ende. Eingabedialoge ordnen die Nebenaktion links und die Hauptaktion rechts an. Beide sind vertikal zentriert und mindestens 8 CSS-Pixel voneinander entfernt. Bei Platzmangel in derselben Reihenfolge umbrechen. | X, das Eingaben unbemerkt verwirft, mehrfach verschachtelte Vorschaudialoge. |
| Kopf und Navigation | Festes Logo-Raster, gemeinsamer Überschriftenabstand; Safe Area plus Grundabstand. Natürlicher Scrollbereich oberhalb der Navigation. | Fixierte Überschriften über Filtern oder abgeschnittene letzte Aktionen. |

Hell, Dunkel und System verwenden dieselben Layoutregeln. Profile schmaler und breiter Bildschirme werden in Hoch- und Querformat geprüft. Freigegebene Ausgangsbilder stehen in [references](references/README.md). Neue Vergleichsbilder gelten bis zur ausdrücklichen Freigabe als Prüfnachweise.

## Verbindliche Layoutmaße ab 0.8.10

| Messung (CSS-Pixel) | Soll |
| --- | ---: |
| Logo-Unterkante zum Hauptkopf | 6 |
| Hauptkopf zum folgenden Inhalt | ≥16 |
| Unterkante der Aktion zur Trennlinie | ≥16 |
| Karten innerhalb eines Projekt- oder Buchungsstapels | 8 |
| Horizontale Nachbaraktionen | ≥8 |

Die Hauptregister nutzen `.pf-screen-heading`. Eine gemeinsame Mindesthöhe der Titelzeile hält Titel und Aktionen mittig, auch wenn „Projekt anlegen“ zweizeilig steht. Der diagonale Hintergrund liegt auf der Seitenfläche unterhalb der Lesezone und blendet zum einheitlichen Hintergrund aus. Das Logo bleibt ein SVG. Aktive Überschriften scrollen mit; die Safe Area bleibt undurchsichtig. Der Demohinweis steht vor dem Logo im normalen Seitenfluss. Die Klarheit auf der installierten iOS-PWA wird am Gerät abgenommen.

Der Logo-Block nutzt den gemeinsamen zusätzlichen oberen Versatz von 18 CSS-Pixeln. Sein Platzbedarf im Fluss bleibt gleich. Gegen 0.8.11 werden Kopf, Titel, Aktionen und Folgeinhalt auf unveränderte Rechtecke geprüft.

### Verbindliche Icon-Quelle

`icons/ProjektFinanzen-CI.svg` enthält die zwei freigegebenen nativen 512-Pixel-Master. Eine Szene ist für TEST mit gelbem Band bestimmt, die andere für LIVE. `scripts/render-icons.py` leitet die 180-, 192-, 512- und Maskable-Pixelvarianten ab. Der feste Neonwert bleibt `#92f51a`. Die vorhandenen Rahmen, Balken und Größen der Maskable-Fläche stammen aus den freigegebenen Mastern. Die 180- und 192-Pixel-Dateien werden einheitlich interpoliert. Die geänderten Ressourcen werden mit `ci=3` adressiert. Der Vektor der Wortmarke und ihre Geometrie werden dadurch nicht berührt.
