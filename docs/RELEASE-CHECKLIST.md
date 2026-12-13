# Verbindliche Freigabecheckliste

Ein Haken setzt einen nachvollziehbaren Prüfnachweis voraus. Offene und nicht durchführbare Prüfungen mit Grund im Freigabebericht nennen.

## Architektur und Quellcode

- [ ] Freigegebenen Quellcommit und TEST als einziges Entwicklungsrepository festhalten.
- [ ] Beide Varianten reproduzierbar bauen und unzulässige Abweichungen abweisen.
- [ ] Versionskonstanten, Anzeigen, Nachrichten und Cache-Versionen vergleichen.
- [ ] Rollback-Commit oder -Archiv sichern.

## Funktion und Gestaltung

- [ ] Hauptfunktionen, bekannte Regressionen, Import, Export und Mehrfachauswahl mit Prüfdaten abdecken.
- [ ] Centgenauigkeit, Offlinebetrieb und Offline-Belege prüfen.
- [ ] CI-Handbuch, Register, Unterseiten, Menüs und Dialoge abgleichen.
- [ ] Acht Paletten, drei Schriftgrößen, Hell und Dunkel sowie Hoch- und Querformat prüfen.
- [ ] Screenshot-Vergleich auswerten. Beabsichtigte Änderungen zur Freigabe vorlegen.

## Datensicherheit

- [ ] Automatische und externe Sicherung prüfen.
- [ ] Wiederherstellung einschließlich Belegen und Einstellungen prüfen.
- [ ] Update mit vorhandenem Bestand und Fehlerfall bei fehlgeschlagener Sicherung prüfen.
- [ ] Trennung von Demo, TEST und LIVE prüfen.

## Unabhängige Prüfung und Freigabe

- [ ] Zweiter Agent hat selbst geprüft.
- [ ] Gefundene Fehler sind behoben und nachgeprüft.
- [ ] Keine kritischen Befunde offen. Nicht durchführbare Prüfungen sind dokumentiert.
- [ ] TEST veröffentlicht und öffentlich ausgelieferten Build geprüft.
- [ ] Physischer iPhone-Praxistest und ausdrückliche TEST-Freigabe durch den Auftraggeber erfolgt.
- [ ] LIVE-Kandidat stammt aus exakt dem freigegebenen Commit.
- [ ] Letzter Kanalvergleich bestanden.
- [ ] Ausdrückliche LIVE-Veröffentlichungsfreigabe liegt vor.

## Geometrie und Präferenzen

- [ ] Logo 6 px vor dem Hauptkopf, Mindestabstände 16 px und 8 px sowie Kartenabstände 8 px mit realen Rechtecken gemessen.
- [ ] Titel-, Aktions- und Logo-Positionen in allen vier Registern, bei Scrollen und großer Schrift geprüft.
- [ ] Drei absichtliche Geometrieabweichungen werden erkannt. Regulärer Lauf bleibt erfolgreich.
- [ ] Systemmodus in Hell und Dunkel, Systemwechsel, manuelle Wahl und Neustart geprüft.
- [ ] Update-Snapshot für Hell, Dunkel und System verglichen. Eine absichtlich geänderte gespeicherte Präferenz wird erkannt.
- [ ] Offene iOS-Abnahme erst nach Prüfung der installierten App am Gerät abschließen.

Der Logo-Block nutzt den gemeinsamen zusätzlichen oberen Versatz von 18 CSS-Pixeln. Sein Platzbedarf im Fluss bleibt gleich. Gegen 0.8.11 werden Kopf, Titel, Aktionen und Folgeinhalt auf unveränderte Rechtecke geprüft.

## Aktualisierung und App-Icons

- [ ] Altversion wird ohne Zustimmung weiter verwendet, auch nach Schließen aller Clients, Neustart und Wechsel online/offline.
- [ ] Zielversion und Build-Fingerprint sind an die ausdrückliche Freigabe gebunden. Ein neuer Kandidat übernimmt keine vorige Zustimmung.
- [ ] Geprüfte vollständige interne Sicherung vor dem Wechsel, einschließlich Belegen und Einstellungen.
- [ ] Sicherungsfehler, Speicherquote, abgebrochener Download, Migrationsfehler und gleichzeitig geöffnete Fenster geprüft.
- [ ] Alte Programmdateien bleiben verfügbar. Mischstand und Datenbankmigration ohne Zustimmung werden verhindert.
- [ ] Acht referenzierte PNGs, SVGs, Verweise und Versionierung geprüft. Manifest-ID, Start-URL und Scope stimmen mit dem bisherigen Stand überein.
- [ ] Neuinstallation und bereits installiertes Homescreen-Icon am physischen iPhone getrennt abgenommen.

## Fortschreibung der Update-Prüfung

- [ ] Versionsgebundener Zustimmungsnachweis, eigener Cache und weiterhin erreichbarer Altstand bei angehaltenem Wechsel geprüft.
- [ ] Übergang 0.8.11 auf 0.8.12 und zwei simulierte Nachfolgeversionen mit echten Schnittstellen und identischem synthetischem Bestand geprüft.
- [ ] Lokaler LIVE-Übergang aus 0.8.5 mit erhaltener eigener Datenbank und PWA-Identität geprüft.
- [ ] Fehlerhafter Start, unterbrochene Aktivierung, parallele Fenster, Quotenfehler, beschädigte Sicherung und Journalverlust separat geprüft.
- [ ] Schema-1-Übernahme erst nach verifizierter vollständiger externer Sicherung. Unterbrechung und Rollback mit neu erfassten Belegen nachgewiesen.
- [ ] Fehlenden Programmcache durch dieselbe Fassung ersetzt. Bei fehlendem Journal den Notfallexport und den getrennten sicheren Wiederanlauf geprüft.
- [ ] Übergangspfad aus der bereits installierten iPhone-PWA erreicht und tatsächliche Speicherpartition geprüft.
- [ ] Keine unbehobenen sicherheitsrelevanten Befunde. Unabhängige Prüfung und erneuter Quellcodeabgleich liegen vor.

- [ ] Persistente Profile und Offline-Neustarts mit dem getrennten Programm-Object-Store nachgewiesen. Fehlendes optional-Icon verändert die Identität nicht. Fehlende notwendige Datei sperrt den Start.
- [ ] Originaldatei zum gemeldeten XLSX-Fall lokal geprüft. Öffentlich dauerhaft ausschließlich synthetische Fixtures; Präfix-, Pfad-, Header-, Summen- und Bestätigungsregression grün.
- [ ] Schema-1-Archiv einschließlich bisheriger binärer Sicherungspunkte und Einstellungen rückgelesen. Blockierter Upgrade-Aufruf verändert die Daten auch nach Schließen des konkurrierenden Fensters nicht.
- [ ] Kanonisches statisches Bereitstellungsartefakt am vorhandenen App-Pfad geprüft. Beim Start einer Altinstallation bleibt die alte Laufzeit bis zur Zustimmung bestehen. Bei nachgewiesener Neuinstallation startet die veröffentlichte Fassung direkt.
- [ ] Erststart bei hellem und dunklem System, persönlicher und Demo-Datenbank ohne Freigabe, Einstellungen ohne Datenbank, beschädigtem Journal und fehlenden Serverdateien geprüft.
