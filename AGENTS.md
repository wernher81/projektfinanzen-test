# ProjektFinanzen · Entwicklungsregeln

1. Vor Änderungen `PFLICHTENHEFT.md`, `docs/CI-DESIGN-SYSTEM.md` und diese Regeln lesen.
2. Bestehende Funktionen, Nutzerdaten und lokale Einstellungen erhalten.
3. Gemeinsame Gestaltungskomponenten aus `release.css` verwenden.
4. Individuelle Designabweichungen vorab freigeben lassen.
5. Nur beauftragte Funktionen ändern oder ergänzen.
6. Das Datenbankschema nur bei belegter technischer Notwendigkeit und ausdrücklicher Freigabe ändern.
7. Sicherungslogik nur auf ausdrücklichen Auftrag ändern.
8. Jedem behobenen Fehler einen Regressionstest mit stabiler Kennung zuordnen.
9. Automatisierte visuelle Prüfungen durchführen. Sollbilder nur nach dokumentierter gestalterischer Freigabe ersetzen.
10. TEST und LIVE aus demselben freigegebenen TEST-Commit erzeugen und vor dem Push vergleichen.
11. LIVE ausschließlich mit ausdrücklicher Freigabe des Auftraggebers veröffentlichen.
12. Fehler, Einschränkungen und nicht durchgeführte Prüfungen vollständig offenlegen.
13. Eine Prüfung erst als bestanden ausweisen, wenn sie ausgeführt wurde und die Sollbedingungen erfüllt sind.
14. Dokumentation und Versionsnachrichten pflegen.
15. Personenbezogene Finanzdaten und Belege lokal halten.
16. Automatisierte Prüfungen ausschließlich mit synthetischen Daten ausführen.

17. Die gemeinsame Kopfkomponente `.pf-screen-heading` und die verbindlichen CSS-Abstände aus dem CI-Handbuch verwenden. Geometrie in Browsern messen und Negativproben mit absichtlich falschen Abständen ausführen.
18. Gespeicherte Präferenzen beim Start und Update vollständig erhalten. Gültige Werte wie `false` und `0` sind von fehlenden Werten zu unterscheiden. Systemmodus, manuelle Wahl, Offline-Neustart und ein absichtlich veränderter Wert gehören zur Freigabeprüfung.
19. Der Abstand vom Logo zum Hauptkopf beträgt 6 CSS-Pixel. Die Freigabe erfordert einen geometrischen Vergleich gegen die Referenz und unabhängige Gegenproben. Einen nicht bestandenen Abnahmepunkt vor dem Upload klären.

20. Updatesuche und App-Aktivierung trennen. Nur die ausdrücklich freigegebene Zielversion nach vollständiger, erneut geprüfter interner Sicherung aktivieren. Lebenszyklus ohne Clients, Parallelbetrieb, Versionstausch und Sicherungsfehler gehören zur Freigabeprüfung. Siehe ARCHITECTURE.md.
21. Gleichartige Eingabedialoge verwenden die gemeinsame Aktionsgruppe. Abbrechen und Später links neutral und ohne Rahmen, Hauptaktion rechts transparent mit Akzentrahmen, destruktive Aktion korallenrot.

22. Service-Worker-Lebenszyklus und Freigabe des App-Inhalts unabhängig behandeln. Versionspakete mit fehlerhaften oder fehlenden Dateien sperren. Im Fehlerfall ausschließlich den bereits freigegebenen Fingerabdruck reparieren.
23. Den einmaligen Übergang und zwei weitere Versionswechsel mit synthetischen Buchungen, Belegen und Einstellungen getrennt nachweisen. Eine nicht reversibel belegte Migration setzt vorab eine verifizierte externe Sicherung voraus.
24. Historische App-Identität, Datenspeicher und CI-Master je Kanal beibehalten. Das Update-Labor und seine Folgeversionen dürfen ausschließlich lokal betrieben werden.
25. Beim Excel-Import XML-Namensräume über ihre URI und Paketbeziehungen über interne Ziele auflösen. Beispieldateien und Belege in Tests bleiben synthetisch. Finanzdaten werden erst durch die bestätigte Importtransaktion geschrieben.
26. Schema-1-Übernahme nur nach Rücklesen eines vollständigen externen Archivs und Prüfung des isoliert wiederhergestellten Bestands. Ausfall und Blockierung einer Übernahme müssen die ursprünglichen Schlüssel und den ursprünglichen Inhalt erhalten.
