# Prüfstufen (ab 0.8.13)

| Stufe | Wann | Aufruf | Inhalt |
| --- | --- | --- | --- |
| 1 | bei jedem Push (GitHub Action) | `npm test` | Syntax, `verify-release`, PFIMP-01, R01–R07, G01–G07, SF01–SF03, RND01–RND04 in Chromium |
| 2 | vor jedem Release | `npm run test:stufe2` | Stufe 1 plus PFBIG-01 (Großbestand ~24 MB: Sicherung, Rücklesen, Import) und VIS-01 kompakt (320×568, 390×844, Desktop, hochkant; alle 8 Paletten × 2 Modi × 3 Schriftgrößen) |
| 3 | bei Layout-/Kopfänderungen, Update-Änderungen, Hauptversionen | die Einzelskripte unten | volle VIS-01-Matrix (`node tests/layout.cjs`), GEO-01/02, LOGO-01, ACT-01, WebKit, Update-Labor (UP01–UP25), XLSX/MIG/START im Labor |
| iPhone | vor jeder Veröffentlichung | `docs/IPHONE-PRAXISTEST.md` | kurze Abnahme am Gerät, auch mit großem (≈25 MB), synthetisch erzeugtem Bestand |

Stufe 1 und 2 brauchen nur Node, Playwright und einen Chromium (`CHROMIUM_EXECUTABLE` oder `npx playwright install chromium`). Sie laufen auf einem eingebauten statischen Server ohne Labor. `PF_NO_SW=1` schaltet in `layout.cjs` die Service-Worker-Voraussetzung ab. Die Pixel- und Geometrieprüfungen (CI-01, GEO-01/02, LOGO-01, ACT-01, volle VIS-01-Matrix) sind nicht gelöscht, sondern Stufe 3 und werden nur ausgeführt, wenn Kopf, Logo, Abstände oder Aktionsleisten geändert werden. `test.cjs` (T11–T22) scheitert in einer schlichten Umgebung auch auf 0.8.12 und ist noch nicht Teil von Stufe 1.

# Regressionen und visuelle Prüfung

Mit Node und Playwright 1.57 ausführen. Chromium und WebKit über Playwright installieren. Mit `CHROMIUM_EXECUTABLE` oder `WEBKIT_WRAPPER` kann die Testumgebung eine bereits installierte Browserdatei verwenden. `TEST_URL` muss auf einen statischen lokalen Prüfserver zeigen. Für den statischen Server vorher `node scripts/verify-release.mjs <staging-pfad>` ausführen, um die beiden Nachrichtenkataloge zu erzeugen. Skripte und Dateien in ein separates Prüfverzeichnis kopieren, damit Rohdaten und Haltebilder die Quellkopie nicht verändern.

| Kennung | Fehlerbild und Soll | Verfahren |
| --- | --- | --- |
| CI-01 | Unterschiedlich positionierte Hauptüberschriften, Logo bleibt überall an derselben Stelle | Positionen und Schriftgrößen im Browser messen |
| CI-02 | Separate Budgetkarte und falsche Farbe bei 100 % | Integrierte Darstellung und exakte Schwelle prüfen |
| CI-03 | Unübersichtliche Befehlsmenüs | Reihenfolge, Löschaktion, Trennlinien und erreichbares X prüfen |
| CI-04 | Scheinbare Änderungen am Erstellungszeitpunkt oder an unveränderten Datensätzen | Metadaten von Neuanlage, No-op, Änderung und Altdaten vergleichen |
| CI-05 | Falsche oder abweichende Betrag- und Balkenfarbe | Vorzeichenfälle und berechnete CSS-Farben kontrollieren |
| CI-06 | Weißer Icon-Rahmen oder falsche Verweise | PNG-Pixel, Manifest, Favicon und Cache mit `python icons.py` prüfen (Pillow) |
| VIS-01 | Überläufe, Worttrennung und falsche Größen | `layout.cjs` über sechs Geräteprofile, zwei Orientierungen, drei Schriftgrößen, acht Paletten und zwei Modi ausführen |
| V-01 | Falsche App-Version oder falscher Worker | `version.cjs` gleicht Anzeige, Manifest, Laufzeit, Datenbank und Worker ab |
| X-01 | Mehr Daten als die gewählten Buchungen exportiert | `excel-auswahl.cjs` vergleicht Zeilen, Logo, Stile und Centbeträge offline |
| T01–T29, R01–R07 | Bestand, Export, Anhänge, Import, OCR/PDF, Konkurrenz und Migration | `test.cjs`, `ocr-test.cjs`, `regression.cjs`; Altsuiten mit `NODE_OPTIONS=--require=.../menu-harness.cjs` |
| U-01 | Verlust durch Upgrade oder fehlgeschlagene Sicherung | `upgrade.cjs` auf einem Server über Verzeichnisse `before` und `after` mit `PF_STAGE_ROOT` sowie `PF_STAGE_URL` ausführen |
| G-01 | Zusätzliche oder geänderte Datei in einem Kanal | `scripts/check-channel-pair.mjs`; eine absichtliche CSS-Abweichung muss fehlschlagen |

`PF_ENGINE=WebKit` wählt WebKit. `PF_PROFILES` und `PF_DIRECTIONS` erlauben getrennte Läufe der Layoutmatrix. `audit.cjs <blattname>` zeichnet synthetische Register und Dialogzustände auf. Die Aufnahmen niemals automatisch als freigegebene Referenz übernehmen.

Die bisherigen lokalen Prüfablagen von 0.6.68 bis 0.8.8 sind keine vollständige historische Fehlerdatenbank. Nutzerberichte ohne erhaltene Screenshots oder reproduzierbaren Datensatz können nicht verlässlich rekonstruiert werden. Die physischen iOS-PWA-Szenarien bedürfen der manuellen Abnahme.

Zusätzlich prüfen G01–G07 in `grenzwerte.cjs` Rechnungen, Monats-/Jahresbudget, Serien, Splits und Tabellenextremwerte. SF01–SF03 in `schreibfehler.cjs` simulieren Quoten- und Transaktionsfehler. `render-regression.cjs` prüft das Verhalten bestehender Karten und Listen bei Buchungsänderungen.

### Geometrie und Einstellungserhalt

- GEO-01 (`header-geometry.cjs`) misst Logo, Titel, Aktionsmitten, Trennlinie, nachfolgenden Inhalt, Aktions- und Kartenabstände. `PF_BASELINE=1` protokolliert alte Stände. Mit `PF_NEGATIVE=gap`, `title` und `cards` muss der Lauf fehlschlagen. Die Mutationen gelten ausschließlich im isolierten Browser.
- GEO-02 (`header-scroll.cjs`) misst zwei mobile Größen und dokumentiert Kopf und vollständig erreichbare Speichern-Aktion beim Scrollen. Chromium kann die Stand-alone-Medienabfrage emulieren. WebKit unter Linux prüft die emulierte Web-API `navigator.standalone`.
- E/U-PREF (`display-settings.cjs)) prüft Systemwechsel und manuelle Wahl, Neustart sowie vollständige gespeicherte Einstellungen bei einem echten Workerwechsel aus 0.8.9. Der bekannte Versionskatalog darf wechseln, Lese-IDs müssen erhalten bleiben. `PF_MUTATE_PREFERENCE=1` muss die Gegenprobe abbrechen. `PF_SKIP_UPDATE=1` prüft ausschließlich den aktuell ausgelieferten Build. Der Offline-Neustart ist in dieser Umgebung mit Chromium automatisiert.

### Logo-Versatz und Freigabesperre

LOGO-01 (`logo-position.cjs`) vergleicht den gerenderten Stand 0.8.10 in `before` und den Kandidaten in `after`. `PF_STAGE_URL` bezeichnet den Prüfserver. `PF_SHOTS` aktiviert Aufnahmen. `PF_NEGATIVE` akzeptiert `old`, `one`, `title`, `height` und `content`. Jede dieser Varianten muss am zugehörigen Sollwert scheitern. Die Einstellungsgegenprobe bleibt `PF_MUTATE_PREFERENCE=1` in `display-settings.cjs`.

Das Veröffentlichungsskript verlangt `PF_RELEASE_EVIDENCE` mit den lokalen QA-Protokollen und dem unabhängigen Prüfbericht samt `review/freigabe.json`. Fehlende Bestätigung, offene Befunde oder abweichende CSS-Prüfsumme sperren den Upload. Für nachfolgende Versionen Referenz, Prüfprotokolle und Freigabeprüfung gemeinsam pflegen.

## 0.8.12 (lokaler Entwurf)

- ACT-01 misst Akzent/Neutral/Korallenrot, Aktionsreihenfolge, Schrift, Touchgröße und Abstand in tatsächlichen Formularen. `PF_NEGATIVE=border` und `PF_NEGATIVE=order` injizieren Abweichungen ausschließlich im temporären Browserprofil.
- CI-06 prüft referenzierte Icon-Dateien beider Varianten, den Rahmenpixel am oberen geraden Rahmenstück, das TEST-Band und die PWA-Identität. Bei einem Buildpaar beide Buildverzeichnisse an `python tests/icons.py` übergeben.
- LOGO-01 vergleicht 0.8.11/0.8.12 pixelgenau in CSS-Koordinaten. `PF_NEGATIVE=old|one|title` prüft die zugehörigen Gegenproben. Das responsive Formular wird separat anhand seiner Höhe dokumentiert.
- B-SW-01 bis B-SW-04 stehen im unabhängigen Prüfpaket. Sie belegen den Legacy-Fehler, einen isolierten Prototyp und die Installationssperre des Entwurfs. Die vollständige Aktualisierung mit Zustimmung bleibt offen. Historische Prüfungsskripte zum automatisch erlaubten Wechsel sind historische Nachweise.

### Lokales Update-Labor (0.8.12)

`node scripts/build-update-lab.mjs test /ursprung-0.8.11 /test-quellbuild /isoliertes-labor 0.8.14 0.8.15` erzeugt synthetische Nachfolgeartefakte. Für LIVE wird analog der ursprüngliche 0.8.5-Stand und der lokale gemeinsame LIVE-Quellbuild verwendet. Das Skript ist kein Veröffentlichungsbefehl. `tests/update-server.py <verzeichnis-mit-scope-json> 3862` wechselt je synthetischem Scope kontrolliert zwischen den Fassungen. Die alten Nachrichtenkataloge müssen im Prüfordner als JSON vorliegen. `tests/consent-update.cjs` erwartet `PF_LAB_ROOT`, `PF_LAB_URL` und bei abweichenden Ordnernamen `PF_TEST_BUILD`, `PF_LIVE_BUILD`, `PF_BAD_BUILD`. In `PF_ENGINE` wird Chromium oder WebKit gewählt. `PF_TEST_FILTER` wählt bei Bedarf die Kennungen für einen isolierten Nachlauf.

UP01–UP23 prüfen Kette, Worker-Wechsel, Zustimmung, Altstand, Schließen von Clients, Beschädigung, Speicherquota, Entwürfe, Wiederherstellung und Belege. UP19 prüft den schreibgeschützten Altbestand vor der gesonderten Freigabe. MIG01–MIG03 und die unabhängigen Fehlerproben decken die ausdrücklich bestätigte Schema-1-Übernahme, die Blockierung und den Abbruch mit unverändertem Originalbestand ab. Ein normaler Neustart mit offener Testversion ersetzt keinen echten Gerätewechsel.

XLSX01–XLSX03 und MIG01–MIG03 sind in `excel-compat.cjs` und `schema-migration.cjs` dokumentiert. Sie erwarten ein lokales, mit `build-update-lab.mjs` erzeugtes TEST-Labor und `PF_LAB_ROOT`, `PF_LAB_URL` sowie `PF_TEST_BUILD`. Die XLSX-Fixtures sind rein synthetisch. Die kombinierte Fixture verwendet unabhängige XML-Präfixe, relative Part-Pfade, Zeile 4 und eine verbuchte Summenzeile mit gültigem Datum. Weitere Dateien prüfen Strict-OOXML, LibreOffice, einen verlegten Workbook-Part, manuelle Überschriften und das 1904-Datumssystem. Die Migrationsfixture enthält Belege, Splits, alte komprimierte Sicherungspunkte, Garantien, Pfand und gespeicherte Einstellungen.

`first-start.cjs` prüft START01–START04 mit denselben Laborvariablen. Als `PF_TEST_BUILD` dient der statische, mit `--deployment` erzeugte TEST-Build ohne simulierte Nachfolgeversionen. Der private Abnahmeprüfer `excel-original-local.cjs` erwartet zusätzlich die ausdrücklich bereitgestellte Originaldatei unter `PF_ORIGINAL_XLSX`. Die Eingabedatei muss außerhalb des Repositorys liegen. Das Skript meldet ausschließlich das Ergebnis und die Prüfphase.

UP24 prüft den Übergang bei absichtlich entfernter alter Versionsdatei. UP25 simuliert Mitternacht und unterscheidet den unveränderten Datumsvorschlag von einem manuell gewählten Entwurfsdatum. Der echte Klick zur Aktualisierung bleibt in beiden Fällen Teil der Prüfung.
