# Entwurf: Belege aus dem Hauptdatensatz lösen (ab 0.8.14)

Status: Entwurf zur Freigabe. Es wurde nichts umgesetzt. Betrifft Datenhaltung und Sicherungslogik
(AGENTS Regeln 6 und 7); jede Stufe braucht ausdrückliche Freigabe.

## Ausgangslage (belegt aus dem Quellcode und von Geräten des Auftraggebers)
- Belege liegen als Base64-Text (`data:…;base64,…`, bis 10 MB je Beleg, ohne Verkleinerung) in
  `entries[].receipts[]` und `documents[].receipts[]` im einzigen Datensatz `main`.
- Jede Speicherung klont und vergleicht den gesamten Bestand (`structuredClone`, `JSON.stringify`).
- Jede interne Sicherung enthält alle Belege erneut (komprimiert 17,4 MB, unkomprimiert 23,3 MB bei
  11 Belegen). Die Update-Sicherung ist unkomprimiert (Router verlangt das).
- Sicherungen liegen im selben Speicher wie die Daten und gehen mit dem Löschen der Websitedaten verloren.
- Kein `navigator.storage.persist()`, keine Speicherabschätzung.
- Folge heute: träge, speicherhungrig, auf iOS fehleranfällig (Ursache des Importproblems bei 0.8.12).

## Stufen (jede für sich lieferbar und prüfbar)

### 2a Bilder verkleinern, Speicher schützen (kein Schemawechsel, kein Eingriff in Altdaten)
- Neue Foto-Belege beim Erfassen auf lange Kante ~2000 px und JPEG-Qualität ~0,8 verkleinern
  (PDF unverändert). Erwartung: je Beleg von mehreren MB auf einige hundert KB.
- `navigator.storage.persist()` beim Start anfragen und Ergebnis in „Mehr“ anzeigen;
  `navigator.storage.estimate()` als Belegung anzeigen.
- Offene Entscheidung: Verkleinerung ja/nein, Zielgröße und Qualität; ob bereits vorhandene Belege
  auf Wunsch einzeln nachträglich verkleinert werden dürfen (Änderung an Nutzerdaten, mit Vorschau).
- Risiko: gering. Tests: Größe, Bildqualität (Sichtprobe), Beleg öffnen/teilen, Sicherung Rundlauf.

### 2b Belege als eigene Datensätze (Datenformat wird neu)
Zwei Wege:
- **Variante A (empfohlen):** Eigene Schlüssel `receipt:<sha256>` im bestehenden Object-Store `state`
  (Binärdaten als Blob/ArrayBuffer statt Base64, −25 %). In `entries`/`documents` stehen nur
  `{name, type, size, ref}`. IndexedDB-Schema bleibt 2 (kein `onupgradeneeded`, kein Eingriff in
  Router/Brücke). Interne Sicherungen verweisen auf dieselben Belegdatensätze (keine Kopie je Sicherung).
  Externe Sicherung/Export wandelt Belege wieder in das bisherige Dateiformat (Format 1/2) um, damit
  ältere App-Versionen die Datei weiterhin lesen können.
- **Variante B:** Eigener Object-Store `receipts` (Schema 3). Sauberer, aber Schemawechsel über den
  Update-Pfad, Migrationen in Router und Brücke, höheres Risiko. Nicht empfohlen.

Migration (Variante A), einmalig und nur nach Zustimmung:
1. Verifizierte externe Sicherung im bisherigen Format (Regel 23/26), Rücklesen und Prüfsumme.
2. Verifizierte interne Sicherung „Vor Datenmigration“.
3. In einer Transaktion Belege in Datensätze verschieben, Referenzen setzen, Hash und Anzahl vergleichen.
4. Bei jeder Abweichung Abbruch, Bestand unverändert.
5. Rückweg: Wiederherstellung aus der Sicherung (altes Format bleibt lesbar).
Nicht rückwärtskompatibel ist die laufende Datenbank: Eine ältere App-Version (0.8.12 und früher)
kann nach der Migration die Belege nicht mehr anzeigen. Rücksprung nur über Wiederherstellung.

Offene Entscheidungen für 2b: Variante A oder B; Zeitpunkt (eigene Version, getrennt von 2a); ob die
Kopie je interner Sicherung entfallen darf (Sicherungslogik); Aufbewahrung alter Belegdatensätze.
Tests: synthetischer Großbestand (PFBIG-01 erweitern), Migration mit Abbruch an jeder Stelle,
Sicherung/Wiederherstellung Rundlauf, Export/Import, Offline, WebKit, iPhone-Abnahme.

## Empfehlung
2a zuerst und allein in 0.8.14 (gering riskant, sofort spürbar). 2b erst danach als eigene Version
mit Variante A, nach deiner Freigabe der Migration und mit frischer externer Sicherung.
