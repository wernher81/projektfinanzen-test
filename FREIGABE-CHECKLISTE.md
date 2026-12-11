# Freigabecheckliste · Daten und PWA

- [ ] Ausgangsversion und Zielversion als Commits identifizieren. LIVE, TEST und Demo mit ihren tatsächlich verwendeten Datenbanknamen separat prüfen.
- [ ] Manifest-ID aus expliziter ID oder bisheriger Start-URL berechnen. Start-URL, Scope, Host, ikonbezogene Änderungen und Service-Worker-Scope auf Installationskontinuität prüfen.
- [ ] Enthält das Update eine Datenbankmigration, zuerst einen externen Export aus dem ursprünglichen Zugang sichern und verifizieren. Risikobehaftete Schemaänderungen benötigen zusätzlich eine transaktionale interne Sicherung vor der Änderung. Bei Platzmangel oder Fehler die Transaktion vollständig abbrechen.
- [ ] Neuinstallation, Update vom vorherigen LIVE-Stand und von der ältesten unterstützten Version auf derselben Origin prüfen. Unveränderte Schlüssel, Datenbankversionen, IDs, Feldinhalte und Anhänge vor und nach dem Update vergleichen. Buchungen, Projekte, Unterprojekte, Kategorien, Budgets, Serien und Summen einzeln erfassen.
- [ ] Blockiertes Upgrade, Abbruch, Wiederholung, parallele Instanzen und Offline-Neustart testen. Fehlerzustände müssen sichtbar sein und das Speichern sperren. Erwartete Daten dürfen durch keinen leeren Startzustand ersetzt werden.
- [ ] Bestätigte Sicherung im isolierten Profil wiederherstellen und finanzielle Summen sowie Belege prüfen. Einstellungen und Lesestatus separat prüfen.
- [ ] Vor LIVE einen Rollback-Build mit derselben oder einer kompatiblen Datenbankversion vorbereiten. Eine niedrigere IndexedDB-Version kann einen bereits aktualisierten Bestand nicht öffnen. Datenbank bei einem Rollback keinesfalls löschen.
- [ ] Den aktualisierten Service Worker und Cache beim Versionswechsel und im Flugmodus kontrollieren. Benachbarte TEST- und LIVE-Caches auf derselben Origin müssen unangetastet bleiben.
- [ ] Installierte PWA auf einem physischen iPhone über das bereits verwendete Home-Bildschirm-Icon aktualisieren. Safari und frische Browserprofile getrennt protokollieren. Emulation belegt keinen Zugriff auf den tatsächlichen Gerätespeicher.
- [ ] Versionsnachricht, sichtbare Version, Service-Worker-Cache, Copyright und Drittanbieterlizenzen prüfen. Auf LIVE ausschließlich belegte LIVE-Versionsnachrichten anzeigen.
- [ ] TEST-Deployment und öffentliche Regressionen bestätigen. LIVE erst nach expliziter Freigabe und dokumentiertem iPhone-Lauf veröffentlichen.

## 0.8.0 TEST

- Vollständigen externen Roundtrip mit Einstellungen, Belegfoto, PDF, Split, Serien und Fristen prüfen.
- Vor-Import-Sicherung und Transaktionsabbruch bei simulierter Quotenüberschreitung prüfen.
- Aufbewahrung, Intervall, Wiederherstellung einer älteren Sicherung und Demo-Trennung prüfen.
- Firmen, Belege, Fristen, ICS, Teilrückzahlungen und Konkurrenzschutz prüfen.
- Layout, erstes Laden und Offline-Update jeweils lokal und öffentlich prüfen.

## 0.8.1 TEST

- Dialogfokus im Budget- und Projektfenster testen.
- Projekterstellung aus einem Buchungsentwurf mit Anhang, Unterprojekt und Abbruch prüfen.
- Garantie, Gewährleistung, Pfand und Kaution gemeinsam mit der Buchung speichern und im Backup prüfen.
- Rücknavigation, fünf gleich große Rasterflächen und sämtliche aktiven Icons prüfen.
- Worker-Update von 0.8.0 mit vorhandenen Daten und Anhang durchführen.
- Icon-Aktualisierung einer bestehenden physischen iOS-PWA separat prüfen.

## 0.8.2 TEST

- Vergleiche der wichtigsten Ansichten vor und nach Konsolidierung dokumentieren.
- Fokus auf Titel, sichtbaren Tastaturfokus, Touch-Flächen und native Auswahlfelder prüfen.
- Kombinierte Firmeneingabe und getrennte Fristarten im direkten Formular prüfen.
- Automatisches Update, Wiederherstellungspunkt und Sperre bei simulierter Speichererschöpfung prüfen.

## 0.8.3 TEST

- Geschlossene und geöffnete Filterzustände, Kombinationen, Mehrfachauswahl und gespeicherte Gruppierung prüfen.
- Vorher-Nachher-Vergleich aus realen Browseransichten erstellen.
- Layout in Chromium und WebKit mit allen Paletten, Schriftgrößen und verschiedenen Orientierungen prüfen.
- Vom öffentlichen 0.8.2-Worker auf 0.8.3 wechseln und den internen Update-Schutzpunkt samt Wiederherstellung verifizieren.

## 0.8.4 TEST

- Alle 16 Punkte für Filter, Formulare, Auswertung, Sicherung und Menü unter kleinen und großen Profilen prüfen.
- Filterzähler bei Sortierung, Gruppierung und Zurücksetzen prüfen.
- Status einer fehlenden oder fehlgeschlagenen Sicherung prüfen.
- 0.8.3 mit synthetischen Projekten, Buchungen, Belegen und Einstellungen aktualisieren.
- Schutzpunkt wiederherstellen und Sperre bei simuliertem Speichermangel prüfen.
- Belegdatei offline öffnen und Browseraufnahmen vergleichen.
