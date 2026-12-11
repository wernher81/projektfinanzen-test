# Entwicklung und Veröffentlichung

ProjektFinanzen TEST ist die gemeinsame Entwicklungsbasis. Neue Funktionen und Optimierungen erscheinen zuerst dort. LIVE bleibt produktiv auf dem letzten ausdrücklich freigegebenen Stand. Identische Funktions- und Sicherheitsstände tragen dieselbe Versionsnummer. TEST kann mehrere Versionen voraus sein. Zwischenstände können bei der LIVE-Freigabe übersprungen werden. Geprüfte und freigegebene kritische LIVE-Korrekturen werden auch in die TEST-Entwicklung übernommen.

## Varianten erstellen

Im TEST-Repository einen freigegebenen Commit auschecken. In einem sauberen Arbeitsbaum ausführen:

```sh
node scripts/verify-release.mjs
node scripts/build-channel.mjs test /tmp/projektfinanzen-test-build
node scripts/build-channel.mjs live /tmp/projektfinanzen-live-build
```

Die Zielverzeichnisse müssen neu sein. Die Profile unter `_profiles/` enthalten die Werte für Kennzeichnung, PWA-Identität, Symbole, Einstellungen und Offline-Cache. Die Versionskataloge sind getrennt. Der LIVE-Katalog führt ausschließlich tatsächlich veröffentlichte LIVE-Versionen. Für einen künftigen LIVE-Kandidaten die für die Freigabe vorgesehene Versionsnachricht ergänzen und mit der Freigabe abgleichen, bevor sie veröffentlicht wird. Der Build prüft Version, Worker und Katalog. Änderungen an Datenbanknamen, Manifest-ID, Start-URL, Scope und Einstellungen sind gesondert gegen beide veröffentlichten Stände zu prüfen.

## Freigabecheckliste

- Neuinstallation mit frischem Profil in Chromium und WebKit prüfen. Neon, Standardschrift, Systemmodus, Begrüßung und ausschließlich die aktuelle ungelesene Nachricht prüfen.
- Upgrades von unterstützten Altständen mit persönlicher Darstellung, Favoriten, Lesestatus, Projekten, Buchungen, Serien, Splits und Belegen testen. Daten und Summen vor und nach dem Update vergleichen. Eine leere Ansicht beweist weder Erstinstallation noch Datenverlust.
- Backup, Wiederherstellung, Datenaustausch, CSV, Excel, OCR, PDF und Demo getrennt prüfen. App-Daten bleiben bei technischen Fehlern erhalten. Keine Browserdaten für ein Update löschen.
- Offline-Start, Wiederverbindung, veraltete Cache-Version, automatische und manuelle Updates sowie ungespeicherte Eingaben prüfen. Native iPhone-, Safari-, Edge- und Homescreen-Szenarien im Bericht ausdrücklich als durchgeführt oder offen kennzeichnen.
- Copyright, Datenschutz, Lizenzen und CI prüfen. Commit, Testergebnisse und vorherigen Pages-Stand festhalten.
- Zuerst TEST veröffentlichen. GitHub Pages, ausgelieferte Version, Versionsnachricht und Worker kontrollieren. Für LIVE ist eine ausdrückliche Freigabe erforderlich.
- Rollback aus einem festgehaltenen Commit in einem separaten Kandidaten erstellen und gegen die aktuelle IndexedDB sowie bestehende Nutzerdaten testen. Bei einer geänderten Worker-Fassung einen eigenen Cache-Namen verwenden. Erst nach geprüfter Datenbankkompatibilität ausliefern.

Das LIVE-Repository enthält diese Strategie auf dem Dokumentationszweig `entwicklung-strategie`. Sein Produktionszweig und die bestehenden Sicherheitszweige bleiben von der Dokumentation unberührt.

### Verbindlicher Kanalvergleich

Der freigegebene TEST-Commit liefert den gemeinsamen Programm- und Layoutcode. Die Datei `_profiles/channels.json` enthält die unabhängigen Versionsnummern und bestehenden Identitäten beider Kanäle. `scripts/build-channel.mjs` erzeugt die Kanalvarianten. Kanalunterschiede im Build beschränken sich auf Konfiguration, Web-App-Identität, Icons, Versionskataloge und die aus dieser Konfiguration abgeleiteten HTML- und Service-Worker-Angaben.

Vor dem Upload `node scripts/check-channel-pair.mjs /pfad/zum/test-checkout /pfad/zum/live-checkout` aus dem sauberen TEST-Commit ausführen. Jede zusätzliche, fehlende oder byteabweichende Datei stoppt die Freigabe. Der Vergleich erstellt beide Builds neu und kontrolliert den gemeinsamen Code unabhängig vom Kanalprofil. Upload-Skripte müssen den Vergleich erfolgreich abschließen, bevor sie GitHub verändern. Nach dem Deployment Worker, Laufzeitversion und Versionsanzeige im Browser prüfen.

Der vorgesehene Veröffentlichungseinstieg ist `node scripts/publish-channel.mjs test|live /pfad/zum/test-checkout /pfad/zum/live-checkout <erwarteter-remote-commit>`. Er prüft Repository, Ausgangscommit, beide Builds und den lokalen Git-Stand vor dem Push. Für LIVE kann der optionale letzte Parameter einen Rollback-Zweig auf den erwarteten Ausgangscommit setzen. Die LIVE-Freigabe bleibt eine ausdrückliche Entscheidung.
