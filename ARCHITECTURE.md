# ProjektFinanzen · Aktualisierungsarchitektur

Der stabile Startpfad, PWA-ID, Manifest-Scope und Name der Finanzdatenbank bleiben je Kanal erhalten. Die neue Architektur wird im Labor mit synthetischen Daten geprüft. Der bisherige Veröffentlichungsbefehl sperrt 0.8.12. Die überarbeitete Infrastruktur ist noch kein Veröffentlichungsartefakt.

## Warum der bisherige Worker automatisch wechseln konnte

0.8.11 TEST und 0.8.5 LIVE banden die verwendete App-Fassung an den aktiven Service Worker. Ein installierter wartender Worker kann nach Schließen aller alten Fenster automatisch aktiviert werden. In den früheren unabhängigen Proben genügte der Browser-Lebenszyklus zum Wechsel, auch wenn die automatische Updatesuche ausgeschaltet war. Der alte Worker-Mechanismus entfernte den früheren Cache bei Aktivierung. [Ursache am früheren Stand](docs/RELEASE-CHECKLIST.md)

## Dateivertrag und Kanäle

`scripts/build-update-lab.mjs` verpackt den bekannten Altstand und die Zielversion aus dem gemeinsamen Quellbuild. Er erzeugt getrennte, unveränderlich adressierte Pakete und eine eigene Updatesuche. 0.8.13 und 0.8.14 sind nur lokale Testartefakte. Die Basis fasst den bisherigen Funktionsstand mit einem neuen Update-Adapter zusammen. Der ursprüngliche automatische Update-Handler entfällt in dieser Basiskopie. Für einen noch offenen alten Tab liefert der Router lazy geladene Altressourcen aus der bekannten Basis.

Das Dateiinventar enthält Kanal, Laufzeitversion, unterstütztes Datenbankschema, Größen, Medientypen und SHA-256-Prüfsummen. Eine weitere SHA-256-Prüfsumme adressiert das Inventar. Der Worker lädt jedes Programmasset und prüft seine Bytes vor dem Ablegen sowie vor dem Wechsel erneut. Eine fehlende oder beschädigte Datei bleibt ein Fehler. Eine unbeantwortete Programmdatei bricht nach Ablauf einer Frist ab. Das unvollständige Paket kann bei einer erneuten Prüfung geladen werden. Programmdateien verschiedener Fingerabdrücke werden auch bei fehlendem Cache niemals gemischt. Der tatsächliche App-Einstieg liegt ausschließlich im virtuellen, vom Worker gelieferten Versionspfad. `.pfdata`-Pakete auf dem normalen Server sind Daten und werden nicht als App-Seite ausgeliefert. Die Manifeste behalten ihre Root-Adresse.

## Dauerhafte Zustände

| Zustand | Ablage und Bedeutung |
| --- | --- |
| Freigegeben und installiert | `active` im Journal des App-Scopes. Reguläre Navigationen verwenden diesen Fingerabdruck. |
| Verfügbar | Von der Updatesuche gemeldete Zielversion. Wechsel des Angebots beeinflusst eine erteilte Zustimmung nicht. |
| Vollständig vorbereitet | `prepared` referenziert das geprüfte Inventar und seinen eigenen Cache. |
| Zugestimmt | `pending` hält Ziel, Quellfenster, Zustimmung, Ablaufzeit und Vorgangskennung. Ein Programmstart erfordert zusätzlich den geprüften Sicherungsbeleg. |
| Startprobe | Ein einzelner Ziel-Client darf das geprüfte Paket für einen schreibgeschützten Start öffnen. |
| Erfolgreich installiert | Nach erfolgreicher Probe wird der aktive Fingerabdruck zusammen mit dem Zustimmungs- und Sicherungsnachweis im Journal bestätigt. |
| Letzte funktionsfähige Fassung | Der erfolgreiche Stand bleibt gepinnt. Die vorherige Programmfassung bleibt getrennt verfügbar. Ihre bloße Existenz löst keinen Daten-Rollback aus. |

Das Journal hat eine eigene IndexedDB pro App-Scope. Es enthält Versionen und IDs der Wiederherstellungspunkte. Nutzerdaten und Belege verbleiben in der bisherigen Finanzdatenbank. PWA und Browser können unterschiedlich partitioniert sein. Eine Zustimmung und lokale Daten gelten für den tatsächlich geöffneten App-Kontext.

## Ablauf

```mermaid
flowchart TD
    Start[App öffnen] --> Pin[Gepinnten Programmstand ausliefern]
    Pin --> Detect[Neue Fassung suchen]
    Detect --> Stage[Eigenes Paket laden und alle SHA-256-Werte prüfen]
    Stage --> Consent{Jetzt aktualisieren?}
    Consent -->|Später| Pin
    Consent -->|Ausdrückliche Zustimmung| Fence[Weitere Fenster, Entwürfe und Schreibwarteschlange prüfen]
    Fence --> Backup[Vollständige Sicherung schreiben und erneut lesen]
    Backup --> Verify[Belege, Einstellungen und Hauptbestand samt Revision prüfen]
    Verify --> Probe[Neue Anwendung geschützt und schreibgeschützt starten]
    Probe --> Commit[Geprüften Zielbuild dauerhaft freigeben]
    Fence -->|Abbruch| Pin
    Backup -->|Fehler| Pin
    Probe -->|Fehler| Pin
    Pin -->|Cache fehlt| Recovery[Dieselbe Fassung erneut laden oder Sicherung exportieren]
```

Entwürfe halten den Vorgang an. Schreibvorgänge des auslösenden Fensters laufen zuerst ab. Während des Versuchs können keine weiteren geführten App-Fenster starten. Der Worker kontrolliert die Zahl der geöffneten App-Fenster mehrfach. Sicherungsdaten sind nur gültig, wenn sie im Sicherungsindex stehen, erneut gelesen werden können und mit dem aktuellen Hauptbestand einschließlich Revision übereinstimmen. Vollständige aktuelle Einstellungen werden als Teil des bestehenden Backupformats gespeichert. Vorhandene Wiederherstellungspunkte werden beim Update nicht entfernt.

Die Startprobe prüft die vorhandene Datenbank und führt das Rendering durch, während die Oberfläche und die App-Schreibwarteschlange gesperrt sind. Erst danach wird der freigegebene Fingerabdruck umgestellt. Die Probe wertet keine ungeprüfte Schema-Migration als Erfolg. Bei Abbruch bleibt die bisherige Fassung aktiv. Ein verwaister Vorgang wird beim Öffnen abgeräumt. Die App startet ohne automatische Wiederherstellung von Finanzdaten.

## Bestehende Installationen und Notfallzugang

Der lokale Pfad `aktualisieren.html` ist ein eigener Einstieg innerhalb des bisherigen App-Scopes. Er muss aus der tatsächlich installierten PWA denselben lokalen Datenspeicher erreichen. Die Brücke installiert bei Bedarf die Router-Infrastruktur. Bevor die Zielversion bewilligt wurde, ist der gepinnte Stand weiterhin die alte Anwendung. Beim Wechsel der Infrastruktur bleiben alte Cache-Einträge erhalten. Ein bereits geöffneter Altclient soll sein Fenster schließen, bevor die Aktualisierung fortgesetzt wird.

Ein neuer Infrastruktur-Worker darf bei fehlendem Journal keinen Standardstand setzen, sobald vorhandene Dateien im Router-Namensraum einen früheren Betrieb belegen. Ist der gepinnte Programmcache unvollständig, kann die Brücke dieselbe bekannte Programmfassung anhand ihres Inventars neu laden und prüfen. Fehlt das Journal selbst, ist eine automatische Versionsauswahl bewusst gesperrt. Die Notfallfunktion exportiert den Hauptbestand einschließlich Belegen und bekannten App-Einstellungen in das bestehende JSON-Format. Sie lässt die Datenbank unverändert. Sie enthält kein Archiv aller vorhandenen historischen Wiederherstellungspunkte. Der Nutzer muss die Datei tatsächlich speichern. Die App behauptet eine erfolgreiche externe Sicherung erst nach überprüfbarem Nachweis.

## Migration, Rollback und Freigabe

Ein normaler App-Versionswechsel führt Schema 2 ohne Datenbankänderung fort. Ein Schema-1-Altbestand nutzt zuvor den eigenen, unten beschriebenen Übernahmeweg. Die Brücke prüft die extern gespeicherte Datei und das vollständige Rückspielen in einen separaten lokalen Store. Die eigentliche Versionchange-Transaktion bleibt bis zur Zustimmung gesperrt.

Der Rücksprung zur vorherigen Programmfassung ist nur bei erwiesener Schemakompatibilität und ausdrücklicher Entscheidung zulässig. Keine ältere Sicherung automatisch in den Finanzbestand zurückschreiben. Dadurch bleiben nach einem Update erfasste Buchungen und Belege erhalten. Eine automatische Neuzuordnung bei verlorenem Journal wäre unbegründet. Der sichere Wiederanlauf muss in diesem Fall getrennt vom Notfallexport entwickelt und getestet werden.

Der Browser kann gespeicherte Dateien, Journal oder IndexedDB bereinigen. Lokale Technik kann diesen Verlust nicht ausschließen. Browser-Neustart, Cache-Verlust, installierte iPhone-PWA und unterbrochene Migration benötigen getrennte Nachweise. Eine bestandene Emulation ersetzt weder die iPhone-Abnahme noch die Freigabe einer Veröffentlichung.

## Abschlusskorrektur · Programmspeicher und Schema 1

Die unabhängige Gegenprobe las nach erfolgreichen CacheStorage-Schreiboperationen einen vollständig leeren Versionscache im persistenten Linux-WebKit-Profil. Der zuerst gemeldete Name war das 180-Pixel-Icon. Die Gegenprobe mit umgekehrter Schreibreihenfolge zeigte denselben Befund. Der interne Auslöser im Browser konnte nicht isoliert werden.

Programmbytes liegen jetzt je App-Scope und Versionsfingerabdruck in einer eigenen IndexedDB. Der Router liest die benötigten Dateien nach dem Schreiben vollständig erneut und berechnet ihre SHA-256-Werte. Die Brücke wird ebenfalls als geprüftes Programmasset gespeichert. Der Router kann frühere Labor-Caches desselben Fingerabdrucks schreibgeschützt weiterverwenden. Fehlende, beschädigte und unvollständige Programmdateien bleiben sperrend. Die referenzierten Homescreen-PNGs sind separat behandelbare Ressourcen. Ein fehlendes PNG bewirkt keinen Wechsel der PWA-Identität. Ein beschädigtes PNG wird nicht ausgeliefert. Manuelle Reparatur lädt nur denselben freigegebenen Versionsstand. Browserbereinigung kann sowohl diesen Speicher als auch das Freigabejournal betreffen.

Die Brücke erkennt die vorhandene Schema-1-Datenbank ohne Versionsänderung. Sie erzeugt ein vollständiges, versionsgebundenes Altarchiv des Object-Stores und der bekannten lokalen Einstellungen. Das Archiv unterscheidet strukturierte Typen und enthält auch binäre Sicherungspunkte. Nach erneuter Auswahl der gespeicherten Datei prüft die App Prüfsumme, alle Schlüssel und die Übereinstimmung mit dem aktuellen Original. Erst ein ausdrücklicher Klick startet die Übernahme. Der Worker testet die Wiederherstellung in einem getrennten lokalen Object-Store. Danach vergleicht eine Versionchange-Transaktion den Originalbestand nochmals, schreibt den ursprünglichen Hauptbestand als kompatiblen internen Wiederherstellungspunkt und liest ihn zurück. Vorhandene Originalschlüssel bleiben außer der notwendigen Ergänzung des Sicherungsindex unverändert.

Ein blockierter Datenbank-Upgrade-Aufruf wird als abgebrochen markiert. Er darf die Migration auch später beim Schließen der konkurrierenden Instanz nicht nachholen. Eine fehlgeschlagene oder abgebrochene Transaktion behält den bisherigen Datenbankstand. Das externe Archiv enthält den kompletten Alt-Object-Store und ist vom üblichen JSON-Backup zum Wiederherstellen des Hauptbestands zu unterscheiden. Die automatische Wiederherstellung älterer Finanzdaten nach einer erfolgreichen Übernahme bleibt gesperrt. Unbekannte Archivdatentypen sowie unzulässige oder beschädigte Altdaten sperren die Übernahme.

## Bereitstellung des Übergangs

Der statische TEST-Build entsteht aus dem kanonischen TEST-Quellbuild und dem nachgewiesenen Altartefakt. `scripts/build-update-lab.mjs test <bisheriger-build> <quellbuild> <statischer-build> --deployment` erzeugt die Router-Dateien, die geprüft adressierten Fassungen 0.8.11 und 0.8.12 und `.nojekyll`. Dieser Modus schließt simulierte Folgeversionen und die Labor-Metadaten aus. Der Veröffentlichungsbefehl bleibt bis zum Abschluss der Freigabe gesperrt.

Der Router startet ein vorhandenes, gültiges Freigabejournal unverändert. Fehlt es, wird zuerst der Zustand ohne Datenbank-Upgrade geprüft. Den bekannten Altstand belegt entweder der Byteabgleich der Versionsdatei im Legacy-Cache oder die genaue Versionsantwort des vom Browser bereitgestellten, noch aktiven Altworkers. Der Router fragt diesen Worker vor der Infrastrukturaktivierung direkt ab. Beide Belege erlauben nur die Fortführung dieser bisherigen Fassung. Für einen frischen Start müssen bekannte Kanaleinstellungen, frühere Worker- und Cachesignale, verwaltete Programmdaten sowie persönliche und Demo-Datenbanken fehlen. Der Router öffnet bei der Erkennung keine Finanzdatenbank zum Schreiben und bricht die Erzeugung einer fehlenden Datenbank ab. Die Erstinstallation lädt die in den Build eingebundene veröffentlichte Fassung mit Systemmodus, Neon und Standardschrift.

Bei vorhandenen Daten, Einstellungen oder früheren Freigabespuren ohne eindeutige Programmzuordnung zeigt die Brücke den Wiederherstellungszugang. Das Auslesen und Exportieren der Daten bleibt möglich. Eine Datenbankmigration und eine Programmaktivierung erfordern eine gültige Grundlage. Beim Wechsel in der verwalteten Infrastruktur bleiben Zustimmung und geprüfter Wiederherstellungspunkt erforderlich. Metadaten in Browser und Programmspeicher dienen als zusätzliche Hinweise. Wenn Browser oder Betriebssystem sämtliche Spuren entfernt haben, kann die Anwendung einen vollständig zurückgesetzten Kontext nicht von einem neuen Profil unterscheiden.
