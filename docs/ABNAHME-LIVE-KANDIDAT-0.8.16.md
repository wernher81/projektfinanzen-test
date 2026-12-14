# Abnahmeprotokoll LIVE-Kandidat 0.8.16 (14.12.2026)

Status: Kandidat, nicht veröffentlicht. LIVE bleibt bei 0.8.5, bis der Auftraggeber ausdrücklich freigibt (Regel 11).
Quelle: Branch `live-0.8.16-candidate` (aufbauend auf `0.8.16-test`, auf `main` des TEST-Repositorys veröffentlicht).
Alle automatischen Prüfungen: Chromium, ausschließlich synthetische Daten (Regeln 15/16).

## Bestanden (ausgeführt)
- Stufe 1 (`npm test`): Syntax, verify-release (TEST und LIVE), PFIMP-01, R01–R07, G01–G07, SF01–SF03, RND01–RND04, PFRCP-01a–e.
- Update-Labor TEST (0.8.11 → 0.8.16): UP01–UP06, UP08–UP17, UP19–UP26.
- **UP07 LIVE:** echter LIVE-Stand 0.8.5 (Commit 24b5245 des LIVE-Repositorys) → Kandidat 0.8.16, Bestand unverändert.
- Kanalvergleich TEST/LIVE: 121 Dateien bytegleich, beide Checkouts stimmen mit ihren Builds überein.
- Stufe 3: GEO-01 (4 Profile × 72), GEO-02, LOGO-01 (5 Profile, 1519 Vergleiche), ACT-01, CI-02 bis CI-05, VIS-01 vollständige Matrix (6 Profile × 2 Orientierungen × 48 Kombinationen).
- iPhone-Abnahme (Auftraggeber, TEST): Update 0.8.14 → 0.8.15 → 0.8.16, Belegverkleinerung, Belegliste.

## Nicht ausgeführt / offen (Regel 12)
- WebKit/Safari-Automatisierung (in der Umgebung nicht installierbar).
- UP18; GitHub-Action-Lauf auf den Branches.
- `display-settings.cjs` und `upgrade.cjs` (Altprüfungen für 0.8.10 → 0.8.11, nicht mehr passend; ersetzt durch UP-Tests).
- Freigabenachweis `PF_RELEASE_EVIDENCE` mit unabhängigem Prüfbericht: fehlt, `scripts/publish-channel.mjs` bleibt gesperrt.
- iPhone-Abnahme des LIVE-Kandidaten selbst (LIVE-Daten liegen in eigener Datenbank `ProjektFinanzen`).

## Vor einer Veröffentlichung
1. Ausdrückliche Freigabe des Auftraggebers.
2. Externe Sicherung der LIVE-App.
3. Rollback-Zweig `rollback-0.8.5` im LIVE-Repository auf 24b5245 anlegen.
4. Release-Nachweis erstellen, danach Veröffentlichung mit `scripts/publish-channel.mjs`.
