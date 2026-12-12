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
