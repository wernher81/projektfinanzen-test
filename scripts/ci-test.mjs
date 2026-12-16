// Stufe 1 der Prüfung: schnell, ohne Update-Labor, ausschließlich synthetische Daten.
// Aufruf: npm test            Stufe 1 (bei jedem Push)
//         npm run test:stufe2 Stufe 1 + kompakte Layoutprüfung (vor einem Release)
// Optional: CHROMIUM_EXECUTABLE, PF_CI_ONLY=<Teil des Namens>
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.svg':'image/svg+xml', '.xlsx':'application/octet-stream', '.pdf':'application/pdf', '.pfdata':'application/octet-stream' };
const server = createServer((request, response) => {
  try {
    let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(resolve(root)) || !statSync(file).isFile()) throw Error('404');
    response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(readFileSync(file));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = 'http://127.0.0.1:' + server.address().port + '/';

const own = (directory = '.') => readdirSync(join(root, directory)).filter(name => name.endsWith('.js')).map(name => join(directory, name));
const harness = '--require=' + join(root, 'tests/menu-harness.cjs');
const steps = [
  ['Release-Prüfung (Version, Kanal, Cache)', process.execPath, ['scripts/verify-release.mjs']],
  ['PFIMP-01 Import ohne Zweitkopie', process.execPath, ['tests/import-ohne-zweitkopie.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFRCP-01 Belege verkleinern', process.execPath, ['tests/belege-verkleinern.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFRCP-02 Büroklammer verknüpfte Belege', process.execPath, ['tests/buchung-beleg-klammer.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFRCP-03 Belege nicht doppelt', process.execPath, ['tests/beleg-duplikate.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFDEMO-01 Demo-Datensatz', process.execPath, ['tests/demo-datensatz.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFFLT-01 Leere Projekte ausblenden', process.execPath, ['tests/projekte-ausblenden.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFRPT-01 Netto grün/rot', process.execPath, ['tests/auswertung-netto.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFNAV-01 Zurück-Knopf mittig', process.execPath, ['tests/zurueck-knopf.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFPDF-01 PDF-Beleg seitenbreit', process.execPath, ['tests/pdf-beleg.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFCRD-01 Buchungskarten gleich hoch', process.execPath, ['tests/buchungskarten-hoehe.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFBLK-01 Sammelbearbeitung mit Rückgängig', process.execPath, ['tests/sammelbearbeitung.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFUPD-01 Update-Sperrmeldung', process.execPath, ['tests/update-sperre.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['PFICO-01 Icon-Verweise im Paket', process.execPath, ['tests/paket-icons.cjs'], {}],
  ['PFRST-01 Backup in leere App einspielen', process.execPath, ['tests/restore-leer.cjs'], {}],
  ['PFRST-02 Austauschdatei in leere App einlesen', process.execPath, ['tests/import-leer.cjs'], {}],
  ['PFAMT-01 Betragseingabe und doppelte IDs', process.execPath, ['tests/betrag-eingabe.cjs'], {}],
  ['PFNET-01 Netto prominent', process.execPath, ['tests/netto-gross.cjs'], {}],
  ['PFMEN-01 Mehr-Menü ohne Doppelungen', process.execPath, ['tests/mehr-menue.cjs'], {}],
  ['PFBLK-04 Vorschläge bei Auswahl bearbeiten', process.execPath, ['tests/sammel-vorschlaege.cjs'], {}],
  ['PFEXP-01 Gemeinsamer Export-Dialog', process.execPath, ['tests/export-dialog.cjs'], {}],
  ['PFSHF-01 Gemeinsame Filter', process.execPath, ['tests/gemeinsame-filter.cjs'], {}],
  ['PFSHF-02 Filter im Datenaustausch und Export', process.execPath, ['tests/filter-datenaustausch.cjs'], {}],
  ['PFSHR-01 Teilen-Menü auf iPhone', process.execPath, ['tests/teilen-menue.cjs'], {}],
  ['PFRDF-01 Datei einlesen', process.execPath, ['tests/datei-einlesen.cjs'], {}],
  ['PFBAK-01 Datensicherung als Ablauf', process.execPath, ['tests/backup-ablauf.cjs'], {}],
  ['PFRDF-03 Dialog Backup erkannt', process.execPath, ['tests/datei-einlesen-layout.cjs'], {}],
  ['PFEXC-01 Datei teilen und speichern', process.execPath, ['tests/datei-ausgabe.cjs'], {}],
  ['PFFIX-01 Kleine Korrekturen 0.8.44', process.execPath, ['tests/korrekturen-0844.cjs'], {}],
  ['PFSHF-03 Suche im Datenaustausch', process.execPath, ['tests/suchfilter-datenaustausch.cjs'], {}],
  ['PFSRC-01 Suche ignoriert Leerzeichen', process.execPath, ['tests/suche-leerzeichen.cjs'], {}],
  ['PFARW-01 Aufklapp-Pfeile rechts', process.execPath, ['tests/pfeile-rechts.cjs'], {}],
  ['PFBUD-01 Budget verbraucht von gesamt', process.execPath, ['tests/budget-verbraucht.cjs'], {}],
  ['PFRPT-01 Auswertung klappt auf', process.execPath, ['tests/auswertung-aufklappen.cjs'], {}],
  ['PFDLG-01 Dialog Beleg bearbeiten', process.execPath, ['tests/dialog-layout.cjs'], { PF_STATIC_URL: url + 'index.html' }],
  ['R01-R07 Regression', process.execPath, ['tests/regression.cjs'], { TEST_URL: url, NODE_OPTIONS: harness }],
  ['G01-G07 Grenzwerte', process.execPath, ['tests/grenzwerte.cjs'], { TEST_URL: url, NODE_OPTIONS: harness }],
  ['SF01-SF03 Schreibfehler', process.execPath, ['tests/schreibfehler.cjs'], { TEST_URL: url, NODE_OPTIONS: harness }],
  ['RND01-RND04 Darstellung bei Änderungen', process.execPath, ['tests/render-regression.cjs'], { TEST_URL: url, NODE_OPTIONS: harness }],
];
if (process.argv.includes('--stufe2')) {
  // Kompakte Layoutprüfung VIS-01: 3 Größen, nur hochkant, alle 8 Paletten x 2 Modi x 3 Schriftgrößen.
  // Die volle Matrix (6 Größen x 2 Ausrichtungen) bleibt für Layoutänderungen: node tests/layout.cjs
  steps.push(['PFBIG-01 Großbestand 24 MB (Stufe 2)', process.execPath, ['tests/grossbestand.cjs'], { PF_STATIC_URL: url + 'index.html' }]);
  steps.push(['VIS-01 Layout kompakt (Stufe 2)', process.execPath, ['tests/layout.cjs'],
    { TEST_URL: url, PF_NO_SW: '1', PF_PROFILES: '320×568,390×844,Desktop', PF_DIRECTIONS: 'portrait' }]);
}

let failed = 0;
const only = process.env.PF_CI_ONLY;
// Syntax aller eigenen Skripte einzeln prüfen
const syntaxFiles = [...own(), ...own('updates')];
console.log('== Syntax (' + syntaxFiles.length + ' Dateien)');
for (const file of syntaxFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { cwd: root, encoding: 'utf8' });
  if (result.status !== 0) { failed++; console.log('FEHLER ' + file + '\n' + result.stderr); }
}
for (const [name, command, args, env] of steps) {
  if (only && !name.includes(only)) continue;
  console.log('== ' + name);
  const status = await new Promise(done => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...(typeof env === 'object' ? env : {}) } });
    const timer = setTimeout(() => child.kill('SIGKILL'), 600_000);
    child.on('exit', code => { clearTimeout(timer); done(code); });
  });
  if (status !== 0) { failed++; console.log('FEHLER in: ' + name + ' (Exit ' + status + ')'); }
}
server.close();
console.log(failed ? '\nPrüfung FEHLGESCHLAGEN: ' + failed + ' Schritt(e)' : '\nPrüfung bestanden');
process.exit(failed ? 1 : 0);
