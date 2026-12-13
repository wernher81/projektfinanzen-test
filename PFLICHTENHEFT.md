# Pflichtenheft für ProjektFinanzen

## Gemeinsame Basis und Auslieferung

TEST und LIVE werden parallel betrieben. Identische Funktions- und Sicherheitsstände tragen dieselbe Versionsnummer. TEST kann vorauseilen. LIVE erhält einen geprüften TEST-Stand erst nach ausdrücklicher Freigabe. Kritische Korrekturen werden nach Prüfung in beide Umgebungen übernommen. Die Anleitungen für reproduzierbare Varianten und die Freigabecheckliste stehen in [Entwicklung und Veröffentlichung](ENTWICKLUNG-UND-VEROEFFENTLICHUNG.md).

Bestehende Repositories und Adressen einschließlich QR-Code-Zielen bleiben gültig. TEST behält Kennzeichnungen, Icon, PWA-ID, Scope, Einstellungen, Datenbanken, Offline-Cache und Versionsnachrichten. LIVE und Demo besitzen ihre jeweiligen getrennten Speicheridentitäten. Das Corporate Design ist bis auf Kennzeichnungen und App-Icons gemeinsam.

## Online-Start, Offline-Betrieb und Aktualisierung

- Bei aktivierter Updatesuche nach Start, Rückkehr zur App und Wiederverbindung nach verfügbaren Versionen suchen. Auch manuelle Suche und Abruf der Nachrichten anbieten.
- Die Zielversion erst nach ausdrücklicher Einzelfreigabe, geschützt abgeschlossenen Schreibvorgängen und einem vollständig geschriebenen und geprüften internen Wiederherstellungspunkt aktivieren. Entwürfe, konkurrierende Fenster, unzureichender Speicher, Fehler und wechselnde Zielstände sperren den Übergang.
- Die freigegebene Fassung einschließlich vollständig zugehöriger Programmdateien nach Schließen aller Clients und offline erhalten. Service-Worker-Lebenszyklus und Freigabe entkoppeln. Freigabestatus, Migrationsschutz und Wiederherstellung prüfen. Die historischen Grenzen und den Übergang beschreibt [ARCHITECTURE.md](ARCHITECTURE.md).

## Erstnutzung und Darstellung

Bei einer nachweislich neuen persönlichen Datenbank ohne Hinweise auf vorherige Nutzung erscheinen Begrüßung und Leitsatz „Deine Projekte. Deine Finanzen. Deine Daten.“ mit Demoeinstieg und Installationsanleitung. Die zentrale Vorgabe ist Neon, Standardschrift und Systemmodus. Die bestehende weiß-neongrüne Logo-Darstellung, die transparenten Schaltflächen, die Symbole und das eingeklappte Mehr-Menü bleiben erhalten. Ein bereits am Home-Bildschirm installiertes Icon kann durch iOS zwischengespeichert bleiben. Die Neuinstallation verwendet die aktuellen Manifest-Icons.

Persönlich gewählte Einstellungen und Favoriten bleiben bei einem Update erhalten. Ein leerer Bestand allein belegt weder Erstinstallation noch Verlust. Bei nachgewiesenem fehlendem oder beschädigtem Bestand bleibt der Schreibzugriff gesperrt. Bei Anzeichen früherer Nutzung mit leerem Bestand bietet die App die Backup-Wiederherstellung an. Für eine Neuinstallation ist keine Leerbestandswarnung erforderlich.

## Versionsnachrichten und Integrität

In einer frischen Installation ist ausschließlich die aktuelle Nachricht ungelesen. Die früheren Nachrichten erscheinen in der standardmäßig eingeklappten Historie. Gelesene IDs werden nicht erneut als ungelesen angezeigt. Beide Kanäle behalten getrennte Kataloge und Lesestände.

Buchungen, Projekte, Unterprojekte, Kategorien, Budgets, Belege, Anhänge, Serien und Splits bleiben einschließlich Sicherungen, Austausch- und Exportformaten erhalten. Migrationen müssen transaktional und wiederholbar sein. Bei Datenbankfehlern keine leeren Bestände speichern. Datenschutz, Copyright und Drittanbieter-Lizenzen bleiben Teil der Freigabe.

## Prüfnachweis

Mit synthetischen Datensätzen prüfen. Funktionsabgleich, Regressionen, Datenmigration, Backup, Import, Export, OCR, PDF, Demo, Offline, Worker, Darstellung und Performance nachweisen. Altstände, bestehende Daten, persönliche Einstellungen, Lesestatus, leere Bestände und offene Entwürfe einbeziehen. Der Bericht weist Simulationen in Chromium und WebKit, native Edge- und Safari-Tests und Tests einer installierten Homescreen-PWA getrennt aus. Einen reproduzierbaren, datenbankkompatiblen Rollback vorbereiten.

## 0.8.0 TEST

Interne Wiederherstellungspunkte werden standardmäßig bei täglicher Nutzung erstellt. Als Alternativen stehen jede bestätigte Änderung und wöchentliche Nutzung zur Wahl. Die Aufbewahrung beträgt 5, 10 oder 30 Punkte. Der Standard ist 10. In 0.8.0 war der Schutz vor Import und Aktualisierung standardmäßig aktiv. In der neuen Aktualisierungsarchitektur muss die interne Sicherung vor der Aktivierung erfolgreich sein. Externe Exporte und bestätigte externe Dateispeicherung werden getrennt geführt. Ein lokaler Schutzpunkt und die ersetzenden Finanzdaten werden in derselben IndexedDB-Transaktion geschrieben. Die bestehende Migration von Schema 1 auf 2 sichert den Originalbestand vor dem Schemawechsel transaktional. 0.8.0 führt kein neues IndexedDB-Schema ein.

Firmen werden optional in Buchungen geführt. Anhänge können auch in der Belegverwaltung ohne finanzielle Buchung abgelegt werden. Fristen sind individuell. Die App berechnet aus Teilrückzahlungen offene Pfand- und Kautionsbeträge und kann transaktional einen verknüpften Ertrag buchen. Kalendereinträge lassen sich als ICS exportieren. Hinweise erscheinen lokal bei App-Nutzung.

## 0.8.1 TEST

Projekte lassen sich direkt im Buchungsentwurf mit Projektfarbe und frei wählbarem Elternprojekt anlegen. Entwurf, Anhänge und bisherige Auswahl bleiben beim Abbruch erhalten. Dialogtitel erhalten den Anfangsfokus. Budgetlogik und bestehende Budgetwerte bleiben erhalten. Garantie, Gewährleistung, Pfand und Kaution werden vor dem Speichern nur im Buchungsentwurf geführt und gemeinsam mit der Buchung in der vorhandenen Belegstruktur gespeichert. Die Beträge der Buchung und Rückerstattungslogik bleiben unberührt. Für das Plattform-Maskable-Icon erhält die vorhandene Grafik einen gleichfarbigen Sicherheitsabstand.

## 0.9.0 – freigegebene OCR-Weiterentwicklung

Vorgesehen sind Beleg-Randerkennung, Perspektivkorrektur, Kontrast- und Schärfeoptimierung, Erkennung von Firma, Datum, Gesamtbetrag, Rechnungsnummer, Mehrwertsteuer, Pfand und Kaution. Kategorien und Projekte werden vorgeschlagen. Die Lernfunktion übernimmt lokale Korrekturen. Doppelte Belege werden erkannt. Unsichere Erkennungen werden farblich gekennzeichnet. Die Verarbeitung unterstützt mehrseitige PDF-Rechnungen und mehrere Sprachen. Einzelne Rechnungspositionen und cloudbasierte KI-Erkennung bleiben ausgeschlossen. Die vorhandene OCR bleibt in 0.8.1 aktiv.

## 0.8.2 TEST

Die Bedienung verwendet gemeinsame Regeln für Dialoge, Programmfokus, Funktionsraster und kombinierte Auswahlfelder. Die verbindlichen Entscheidungen stehen in den [Designrichtlinien](DESIGNRICHTLINIEN.md). Pfand und Kaution sowie Garantie und Gewährleistung öffnen jeweils direkt das gemeinsame Formular. Bestehende Datensätze bleiben über die Auswahl im Formular bearbeitbar. Die Datenbank, das Backupformat und die Update-Aktivierung bleiben erhalten.

## 0.8.3 TEST

Die kompakte Designlinie gilt für die Hauptregister, Menülisten und die gemeinsamen Komponenten auf Unterseiten. In Projekten und Buchungen stehen Zeitraum und Projektfilter unmittelbar zur Verfügung. Suchfeld, Mehrfachauswahl und sichtbarer Aktivzähler unterstützen die Buchungsliste. Eingaben und gruppierte Menülisten verwenden die vorhandenen CI-Farben. Berechnungen, Backupformate, Datenbank und automatische Aktualisierung bleiben auf dem Funktionsstand 0.8.2.

## 0.8.4 TEST

Die kompakte CI gilt auch für Auswertungen, Datensicherung, Belegverwaltung und Einstellungen. Zusatzfilter zählen ausschließlich einschränkende Optionen. Auswertungszeitraum und Kennzahl steuern die bestehenden Berechnungen. Sicherungsübersicht und Wiederherstellungsauswahl verwenden die bestehenden lokalen Sicherungspunkte. Die Palette zeigt Muster aus den aktiven Theme-Variablen.

## Späteres Arbeitspaket – ELBA-Bankumsatzanalyse und Abo-Erkennung

Die vereinbarte spätere ELBA-Bankumsatzanalyse soll bereitgestellte Umsatzdaten lokal auswerten. Ziel der Abo-Erkennung sind Vorschläge für wiederkehrende Zahlungen. Nutzerinnen und Nutzer bestätigen die Erkennung und eine etwaige Übernahme vor einer Datenänderung. Anforderungen an Format, Dublettenprüfung, Rundungsregeln, Zuordnung und Vorschlagsqualität werden für dieses Arbeitspaket separat geprüft. 0.8.4 enthält dafür weder Import noch Erkennung. Die OCR-Erweiterung bleibt auf dem eigenen Pfad für 0.9.0.

### 0.8.5 TEST – Kompaktere Ansichten und Buchungsauswahl

Auswertungsgruppen beginnen eingeklappt. Sicherungsstatus, Fälligkeit und Bestand sind getrennt lesbar. Kopfbereich, Dialogaktionen, Kontrollkästchen und Buchungserfassung berücksichtigen kleine Displays und die verfügbaren Schriftgrößen. Der Demomodus behält seine eigenen Daten und Nachrichten.

Die Mehrfachauswahl zeigt Ausgaben, Erträge und Nettokosten centgenau. Aktionen für Auswertung, Projektzuordnung und CSV-Export arbeiten ausschließlich mit der ausgewählten Menge. Die Auswertung kann mehrere Jahre umfassen. Beim Öffnen von „Mehr“ kann die nächste ungelesene Nachricht als gelesen markiert oder auf später verschoben werden. Die bestehende Datensicherungs- und Aktualisierungslogik gilt weiterhin.

## Verbindliche Gestaltung und Freigabe ab 0.8.9

TEST ist die führende Quellcodebasis. LIVE ist ein Veröffentlichungsziel. Zulässige Kanalunterschiede sind zentral dokumentiert. [CI-Handbuch](docs/CI-DESIGN-SYSTEM.md), [Entwicklungsregeln](AGENTS.md) und [Freigabecheckliste](docs/RELEASE-CHECKLIST.md) sind Teil jeder Änderung. Lokale Daten, Sicherungen und die Trennung von Demo, TEST und LIVE bleiben erhalten. Ein automatisierter Prüflauf ersetzt die ausdrückliche Freigabe des Auftraggebers für LIVE nicht.

### Kopfbereich und Darstellung ab 0.8.10

Die Hauptregister und Unterseiten nutzen die gemeinsame Kopfkomponente. Sie nutzt zentrale Maße in CSS-Pixeln: 6 vom Logo zum Hauptkopf, mindestens 16 vom Kopf zum Inhalt und von der Aktionsunterkante zur Trennlinie, 8 im Kartenstapel und mindestens 8 zwischen horizontal benachbarten Aktionen. Beim Scrollen bleibt der Inhalt außerhalb der Statusleiste und die Navigation darf keine letzte Aktion verdecken.

Die Darstellung wird vor dem Seitenaufbau aus vorhandenen gültigen Einstellungen gelesen. System, Neon und Standard sind die Ausgangswerte für fehlende Einstellungen. Eine manuelle Hell- oder Dunkelwahl hat Vorrang. Ein Update erhält vorhandene Schlüssel einschließlich gültiger Null- und Falschwerte.

Der Logo-Block nutzt den gemeinsamen zusätzlichen oberen Versatz von 18 CSS-Pixeln. Sein Platzbedarf im Fluss bleibt gleich. Gegen 0.8.11 werden Kopf, Titel, Aktionen und Folgeinhalt auf unveränderte Rechtecke geprüft.

Vergleichbare Formular- und Bestätigungsdialoge verwenden die Schaltflächenkomponenten des CI-Handbuchs. TEST nutzt den Kurznamen „PF TEST“ und das Icon mit gelbem Band. Beide Varianten verwenden den Rahmen in #92f51a und behalten ihre PWA-Identitäten.

### Update-Infrastruktur unabhängig vom App-Stand

Die ausdrücklich freigegebene App-Fassung bleibt bei Worker-Wechsel und App-Neustart gepinnt. Version, Kanal und Fingerabdruck werden mit der Freigabe gespeichert. Programmdateien aus unterschiedlichen Paketen dürfen nicht gemischt werden. Der Wechsel setzt eine geprüfte vollständige interne Sicherung und einen erfolgreichen geschützten Anwendungsstart voraus. Fenster, Entwürfe und laufende Änderungen sind vor der Freigabe zu koordinieren. Eine Migration, deren Umkehrbarkeit nicht nachgewiesen ist, setzt vorher eine vollständige überprüfte externe Sicherung voraus. Das Labor prüft den Übergang von bestehenden APP-Installationen und zwei aufeinanderfolgende Folgeversionen. Seine Nachfolgeversionen sind rein lokal.

Bei fehlendem Programmcache wird ausschließlich der freigegebene Fingerabdruck repariert. Bei fehlender eindeutiger Zustandsinformation bleiben Nutzerdaten unverändert und die App bietet einen sicheren Wiederherstellungszugang. Weder App- noch Browserdaten müssen für den Übergang gelöscht werden.

### Excel-Import und Schema-1-Übernahme

Der lokale Excel-Import interpretiert XML-Namensräume unabhängig vom gewählten Präfix. Workbook- und Arbeitsblattpositionen werden über interne Paketbeziehungen bestimmt. Der Import zeigt ein ausgewähltes Blatt an. Die Excel-Zeilennummer der Überschriften lässt sich korrigieren. Spalten können frei zugeordnet und Zeilen ausgeschlossen werden. Die Vorschau unterscheidet Buchungen, erkannte Summen- und Hinweiszeilen, Dubletten und fehlerhafte Zeilen. Eine gemeinsame Projekt-, Kategorie- oder Firmenzuordnung bleibt optional. Formeln werden nicht ausgeführt. Nur ihr gespeicherter Wert wird verwendet. Buchungen werden erst nach ausdrücklicher Bestätigung und der bestehenden Sicherungsprüfung geschrieben.

Die Schema-1-Übernahme verlangt ein vollständig gespeichertes und erneut gelesenes lokales Archiv, einen isolierten Rücksicherungstest und ausdrückliche Zustimmung. Ein transaktional geschriebener und geprüfter interner Wiederherstellungspunkt hält den alten Hauptbestand fest. Ein fehlender oder fehlerhafter notwendiger Programmteil sperrt die Aktualisierung unabhängig vom verwendeten Browserspeicher.
