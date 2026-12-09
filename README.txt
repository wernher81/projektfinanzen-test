TESTUMGEBUNG 0.6.7 – ausschließlich in projektfinanzen-test hochladen. Separate Datenbank ProjektFinanzen_TEST, separate Einstellungen und Cache pftest-. Nur Testdaten verwenden. Nicht in LIVE übernehmen.
ProjektFinanzen 0.6.3
Alle App-Dateien im bisherigen GitHub-Pages-Verzeichnis ersetzen. Vorher JSON-Backup exportieren. IndexedDB bleibt unverändert. Beim erstmaligen Wechsel von 0.3.1/0.3.2 kann es nötig sein, alle App-Fenster zu schließen, online erneut zu öffnen und nochmals neu zu starten, weil alte Versionen keinen Update-Dialog besitzen. Danach prüft die App beim Öffnen, bei Rückkehr in den Vordergrund und regelmäßig im Vordergrund auf Updates. Neue Versionen warten auf Bestätigung oder bis alle alten Fenster geschlossen sind. Vor Bestätigung Eingaben speichern. Offline-Test und Backup-Wiederherstellung auf iOS noch erforderlich.

Neu: Buchungssortierung, Gruppierung, kompakte Aktionen und Projektdetails.

0.3.10: Kompakte Buchungsmaske und Belegaktionen.

0.3.10: Alphabetische Projektbaumstruktur, einklappbare Unterprojekte und sortierte Projektauswahl.

0.3.10: Einheitliche Ausrichtung der Projektzeilen je Hierarchieebene.

0.3.11: Fixierte Projekt-Schaltfläche und separates Anlegeformular. Neuer Offline-Cache.

Import: XLSX und CSV mit Kopfzeile, Spaltenzuordnung, Vorschau und Dublettenprüfung. Ohne Art: negative Beträge = Ausgabe, positive = Ertrag. XLSX benötigt DecompressionStream deflate-raw.

0.4.8: Mehrere Belege je Buchung; alte Einzelbelege bleiben lesbar.

0.4.9: Rechtsbündige Buchungsbeträge, feste Beleg- und Menüspalten.

0.5.3: Optionale Projektbudgets, eigene oder automatische Summe, Kalenderperioden, Budgetanzeige und Backup.

0.5.4: Verzweigungssymbol statt Split-Zusatz; antippbare Übersicht aller Teilbuchungen.

0.5.7: OCR-Vorschau, Originalbeleg, PDF-Text und Bild-OCR. Bibliotheken werden bei Bedarf vom CDN geladen; Offline-OCR nicht garantiert. Rechnungsnummer nur Vorschau.

0.5.9: Lokale Zuordnungsvorschläge aus vorhandenen Buchungen; bis zu drei Kombinationen, nur per Antippen übernommen. Keine Änderung der Datenbank.

0.6.2: Backup mit SHA-256, Prüfung, manueller Speicherbestätigung und Sicherheitskopie vor Wiederherstellung. Keine Verschlüsselung.

0.6.2: Datenbestand prüfen (nur lesend), CSV/XLSX-Sicherheitskopie vor Import, atomare Speicherung von Kopie und Import, zusätzliche Split-Konsistenzprüfung.

0.6.3: Darstellung unter Mehr: Hell, Dunkel, Automatisch. Lokale Einstellung, unabhängig von Buchungsdaten.

0.6.4: Entwicklermitteilungen und Feedback. messages.json im GitHub-Repository bearbeiten und committen. Neue Nachricht mit neuer eindeutiger id, date (JJJJ-MM-TT), type, title, text ergänzen. feedbackEmail mit gewünschter öffentlicher Empfängeradresse befüllen. Keine privaten Daten in dieser öffentlichen Datei ablegen. Nachrichtenabruf beim Start, bei Rückkehr und manuell; kein Push. Feedback öffnet E-Mail-Entwurf, kein automatischer Versand.

0.6.5: Installationsassistent, keine Beispielprojekte bei neuen Datenbanken, Service Worker Navigation auf App-Einstieg begrenzt. Bestehende Datenbank unverändert.

0.6.6: Kurzanleitung nach Installationshinweis und unter Mehr → Hilfe. Einmalige Anzeige auch für bestehende Nutzer. Offline verfügbar. Datenbank unverändert.

0.6.7: Smaragd-Design, diagonales Muster, neue Navigation und Finanzkarten; keine Datenbankänderung.

0.6.8 TEST: Emerald-Design, kompaktere Projektkarten, Buchungsformular, Buchungsliste und gruppierte Einstellungen. Datenbank unverändert.

0.6.9 TEST: Vier Farbkonzepte, schlanke Menüaktionen, Chevron-Symbole.

0.6.10 TEST: Chevron rechts innerhalb der Projektkarte; Update-Hinweis und Aktion direkt unter App-Aktualisierung.

0.6.12 TEST: Integriertes Einstellungssymbol; Projektmenü per Tipp außerhalb schließen, ohne Schließen-Schaltfläche.

0.6.12 TEST: Projektmenü schließt bei Hintergrund-Tap über click bzw. touchend; kein Durchklicken.

0.6.13 TEST: Einheitliche Projekt-, Buchungs- und Kategorieaktionsmenüs; Hintergrund-Tap; Regler-Symbole; Abstand der Gruppenpfeile. Eingabe- und Sicherheitsdialoge unverändert.

0.6.14 TEST: Abgestufte Projektkarten nach Hierarchieebene, passend zu allen Farbpaletten und Hell-/Dunkelmodus; kompakte Einrückung. Datenmodell unverändert.

0.6.40 TEST: Kombinierbare Austauschfilter, Buchungsauswahl, optionale Belege und Teilen von Austauschdateien/Backups. Splittbuchungen bleiben vollständig.

0.6.40 TEST: Gemeinsame Format- und Prüfsummenprüfung für Backups und Austauschdateien; Absender- und Empfängerversion in Importbestätigung. Ältere Format-1-Dateien bleiben lesbar.

0.6.40 TEST: Austauschformat 2 mit Mindestversion 0.6.40, Format 1 weiterhin lesbar, Importkontrolle und Filterstatus.

0.6.40 TEST: differenzierte Importfehler, Update-Navigation und Filterreset. Austauschformat 2 weiterhin ab 0.6.38.

0.6.40 TEST: Benutzerprofil, Erstellungsdetails und auswählbare Austauschbuchungen mit Konfliktvergleich.

0.6.68 TEST
- Gemeinsame atomare Revision für Buchungen, Projekte, Serien und Importe.
  Bei einer Konfliktmeldung den aktuellen Stand prüfen und den Vorgang wiederholen.
- PDF.js 4.10.38 sowie Tesseract.js 5.1.1 (Browser-Bundle und Worker) werden lokal ausgeliefert.
  Die jeweiligen Apache-2.0-Lizenzen liegen in vendor/. Bild-OCR benötigt beim ersten
  Einsatz weiterhin Zugriff auf den Tesseract-Kern und die Sprachmodelle.
- file-crypto.js enthält einen isolierten Prototyp für AES-256-GCM-Dateien mit
  PBKDF2-SHA-256. Die Anwendung lädt ihn nicht. Backup- und Austauschformate bleiben
  unverändert. Eine Aktivierung setzt eine gesonderte Sicherheitsprüfung voraus.

0.6.70 TEST – Demomodus
- Der persönliche Bestand und der Demo-Bestand verwenden getrennte IndexedDB-Datenbanken.
- Der URL-Parameter demo=1 wählt den Bestand pro Fenster. Der Modus bleibt nach
  Neuladen und nach Updates erhalten. Das Zurücksetzen betrifft nur Beispieldaten.
- Demo-Backups und Austauschdateien nutzen eigene Formatkennungen. CSV und Excel
  enthalten Demo-Kennzeichnungen. Markierte Dateien werden im persönlichen
  Bereich abgelehnt. Das erneute Speichern in Fremdprogrammen kann Kennzeichen
  entfernen; Demo-Dateien daher als Beispiele behandeln.
- Tesseract.js-core 5.1.1 und tessdata_fast 4.1.0 (Deutsch und Englisch) werden
  lokal ausgeliefert und vom Service Worker für Offline-OCR zwischengespeichert.
  Die Lizenzen liegen in vendor/tesseract/core und vendor/tesseract/lang.

0.6.71 TEST – Lokaler Freigabekandidat
- Centgenaue Summen und Budgetberechnungen auch oberhalb der sicheren Ganzzahlgrenze.
  Excel erhält sehr große Werte als exakten Dezimaltext für den Wiederimport.
- Unveränderte Buchungszeilen und Projektkarten werden weiterverwendet.
  Verdeckte Ansichten und geschlossene Buchungsgruppen werden bei Bedarf aufgebaut.
- Lokale Schreibfehler und Speicherplatzmangel werden eindeutig angezeigt.
  Scheitert ein Schreibauftrag beim Einreihen, wird die gesamte Transaktion abgebrochen.
- IndexedDB-Datenbankversion, Backup- und Austauschformat bleiben unverändert.

0.7.1 TEST – Versionsnachrichten
- release.js legt App-Version und Kanal fest. Versionsanzeige und Cache-Key in
  index.html und sw.js müssen dazu passen.
- Für jede Veröffentlichung einen datierten Eintrag mit ID, Version, Titel,
  Typ und Inhalt im Katalog des jeweiligen Kanals ergänzen.
- Die Nachrichtenkataloge liegen in _data/versions_test.json und
  _data/versions_live.json. GitHub Pages erzeugt daraus die öffentlichen JSON-Dateien.
- Der Pages-Build prüft die Nachricht des aktiven Kanals, die sichtbare Version
  und den Offline-Cache. Bei Abweichungen bricht er ab. Lokal prüft
  node scripts/verify-release.mjs zusätzlich die vollständigen Nachrichtenkataloge.
  Ein optionales Zielverzeichnis erzeugt die JSON-Dateien für einen lokalen HTTP-Test.
- Der LIVE-Katalog enthält ausschließlich bestätigte LIVE-Veröffentlichungen.
  Für eine spätere LIVE-Übernahme release.js, Versionsanzeige und den LIVE-Cache
  auf den LIVE-Stand setzen und künftige LIVE-Notizen nur dort ergänzen.
