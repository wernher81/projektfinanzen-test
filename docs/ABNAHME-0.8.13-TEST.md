# Abnahmeprotokoll 0.8.13 TEST (14.12.2026)

Kanal TEST. LIVE bleibt 0.8.5 und wurde nicht verändert. Quellstand Branch `0.8.13-test`,
Bereitstellung `main` = `b376e80` (vorher `47051fb`, Rücksprungstand).

Grundlage: Prüfungen in der Entwicklungsumgebung (Chromium, synthetische Daten) und manuelle
Abnahme am iPhone durch den Auftraggeber (Screenshots vom 14.12.2026). Echte Finanzdaten und
die Originaldatei `EnBW_Ladehistorie.xlsx` sind nicht im Repository.

## Anlass
Bei 0.8.12 wurde der Tabellenimport auf dem iPhone mit großem Bestand (~23 MB) nicht abgeschlossen:
Die Dateivorschau der Sicherheitskopie verdrängte die App, der zweite Bestätigungsdialog ging
verloren, der Import wurde nie geschrieben (zweimal reproduziert, 11:34 und 11:37). Daten blieben
unverändert.

## Änderung
Entspricht der Bestand einer bestätigten externen Sicherung (`backupCurrent()`), entfallen die
Sicherheitskopie und der zweite Dialog beim Tabellenimport. Sonst bleibt der bisherige Ablauf.
Kein Schema- und kein Backup-Formatwechsel. Dazu Prüfstufen (`npm test`, `npm run test:stufe2`).

## Ergebnisse

| Prüfung | Ergebnis | Nachweis |
| --- | --- | --- |
| Update 0.8.11 auf 0.8.12 am iPhone (Übergang, Zustimmung, interne Sicherung) | bestanden | Screenshots 11:20–11:27 |
| Update 0.8.12 auf 0.8.13 am iPhone mit interner Sicherung „Vor Update“ | bestanden | Screenshots 15:42, 16:02 |
| Installierte Version 0.8.13 TEST, „Aktualisierung abgeschlossen“ | bestanden | Screenshot 16:02 |
| Bestand nach Update und Import: 13 Projekte, 73 Buchungen, 11 Belege, 2 Serien, Struktur gültig | bestanden | Screenshot 15:42 |
| Excel-Import der Originaldatei ohne Zweitdialog (31 Buchungen, 476,86 €) | bestanden | Screenshots 15:42, 16:15 (Projektsumme EnBW 476,86 €) |
| Zweiter Importlauf: 31 mögliche Dubletten, 0 importierbar | bestanden | Screenshot 15:42 |
| Nachträgliche Zuordnung der 31 Buchungen zu EnBW über Filter | bestanden | Screenshot 16:15 |
| Bestehende Projekte unverändert (Haus, J, W) | bestanden | Vergleich 11:44 und 16:02 |
| Paketprüfung: id und SHA-256 aller Dateien, 0 Probleme; Unterschied 0.8.12 zu 0.8.13 nur `import.js`, `messages.json`, `release.js` | bestanden | Staging-Prüfung |
| PFBIG-01 Großbestand 24,1 MB: Speichern, Sicherung packen und zurücklesen, Import ohne Zweitdialog, Belege (9) und Summe erhalten | bestanden (Chromium) | lokaler Lauf |
| Offline (Flugmodus) am iPhone: App zeigt vollständigen Bestand, Gesamtausgaben 15.939,90 € (= 15.463,04 € vorher + 476,86 €) | bestanden (App vorher geschlossen und neu gestartet, Angabe des Auftraggebers) | Screenshot 16:18 |
| Stufe 1 und 2 (`npm run test:stufe2`: PFIMP-01, R, G, SF, RND, VIS-01 kompakt) | bestanden (Chromium) | lokaler Lauf |
| Update-Labor UP01–UP25 ohne UP07 (LIVE) und UP18 | bestanden (Chromium) | lokaler Lauf |
| XLSX01–03, MIG01–03, START01–04 | bestanden (Chromium) | lokaler Lauf |
| PFIMP-01 mit altem `import.js` (Gegenprobe) | erwartungsgemäß fehlgeschlagen | lokaler Lauf |

## Nicht geprüft / offen
- WebKit (Safari-Engine) in der Entwicklungsumgebung.
- PFBIG-01 (Großbestand ~24 MB, Chromium) prüft Speichern, Sicherung mit Rücklesen und Import. Er bildet das iOS-Verhalten (App-Neustart durch iOS) NICHT nach; dafür bleibt die iPhone-Abnahme.
- GitHub Action: Lauf auf dem Branch nicht gesehen.
- UP07 (LIVE-Szenario) und UP18; Freigabesperre `PF_RELEASE_EVIDENCE` nicht ausgeführt.
- `tests/test.cjs` (T11–T22) scheitert in schlichter Umgebung auch auf 0.8.12 (Dialog bleibt offen).
- Pixel- und Geometrieprüfungen (Stufe 3) und die volle Layoutmatrix wurden für 0.8.13 nicht ausgeführt.
- Importvorschau meldet die Zeilen 39–43 als Fehler („Datum ungültig“) statt als ausgeschlossene Zeilen.
- Standardmäßig landen importierte Buchungen ohne Projekt, wenn im Dialog kein Projekt gewählt ist.
- Update-Sicherungen werden nicht begrenzt (11+ interne Sicherungen, ~200 MB).

## Freigabe
LIVE nur mit ausdrücklicher Freigabe des Auftraggebers. Nicht erteilt.
