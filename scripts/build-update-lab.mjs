import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {rewriteIconLinks} from './package-icons.mjs';

const [channel, original, candidate, destination, ...options] = process.argv.slice(2);
const deployment=options[0]==='--deployment';
const followups=deployment?options.slice(1):options;
assert(['test','live'].includes(channel) && original && candidate && destination,
 'Aufruf: node scripts/build-update-lab.mjs test|live /bisheriger-build /quellbuild /neues-ziel [--deployment | 0.8.14 0.8.15]');
assert(!deployment||(channel==='test'&&followups.length===0),
 'Das TEST-Bereitstellungsartefakt darf keine simulierten Folgeversionen enthalten.');
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = resolve(destination);
assert(!existsSync(dir), 'Das Laborziel muss neu sein.');
const read = (folder, name) => readFileSync(resolve(folder,name));
const str = (folder, name) => read(folder,name).toString('utf8');
const put = (path, data) => {
 const file = resolve(dir,path);
 mkdirSync(dirname(file), {recursive:true});
 writeFileSync(file,data);
};
const digest = value => createHash('sha256').update(value).digest('hex');
const type = name => name === 'manifest.json' ? 'application/manifest+json' : ({
 '.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
 '.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'
})[extname(name)] || 'application/octet-stream';
const sourceCatalog = (folder, name) => {
 try { return JSON.parse(str(folder,name)); }
 catch { return JSON.parse(str(folder,'_data/'+(name==='messages-live.json'||channel==='live'?'versions_live':'versions_test')+'.json')); }
};
const versionLine = folder => str(folder,'release.js').match(/version:'(\d+\.\d+\.\d+)',channel:'(\w+)'/);
const old = versionLine(original), requested = versionLine(candidate);
assert(old && requested && old[2]===channel && requested[2]===channel,'Kanal stimmt nicht überein.');
assert.equal(old[1], channel==='test'?'0.8.11':'0.8.5','Der lokale Übergang verwendet den bekannten Altstand.');
const profile = JSON.parse(str(candidate,'release.js').match(/const RELEASE_PROFILE = Object\.freeze\((\{.*\})\);/)[1]);
// Zielversion ist die Version des Kandidaten-Builds; simulierte Folgeversionen müssen lückenlos darauf folgen.
const targetVersion = requested[1];
const [targetMajor,targetMinor,targetPatch] = targetVersion.split('.').map(Number);
const ordered = [targetVersion,...followups];
assert(ordered.every((value,i)=>value === targetMajor+'.'+targetMinor+'.'+(targetPatch+i)), 'Nur aufeinanderfolgende simulierte Laborversionen verwenden.');

const releaseNotes = {
 '0.8.12':'Einheitliche Schaltflächen, aktualisiertes Homescreen-Icon und neue Sicherungsprüfung vor der Installation.',
 '0.8.16':'In der Belegliste ist der Öffnen-Knopf auch bei langen Dateinamen vollständig sichtbar.',
 '0.8.50':'Viele Verbesserungen seit 0.8.22: gemeinsame Filter und Suche, Speichern über das Teilen-Menü, Datensicherung als Ablauf, PDF-Zoom, gemeinsames Bearbeiten, Budgets „verbraucht von gesamt“, einheitliche Pfeile und aufklappbare Auswertungen.',
 '0.8.49':'Auswertungen: Buchungen klappen direkt unter der angetippten Zeile auf; Überschrift Budget: verbraucht von gesamt.',
 '0.8.48':'Budgets zeigen verbraucht von gesamt; Hinweis bei mehr Erträgen als Ausgaben.',
 '0.8.47':'Alle Auf- und Zuklapp-Pfeile stehen rechts; Budgetübersicht heißt Budget Ist / Soll.',
 '0.8.46':'Suche in Buchungen ignoriert Leerzeichen vor und nach dem Suchbegriff.',
 '0.8.45':'Datenaustausch übernimmt Suchbegriff und Nur-mit-Beleg aus den Buchungen.',
 '0.8.44':'Kleine Korrekturen: Einzahl/Mehrzahl bei Zahlen, Kennzahl-Knöpfe in einer Reihe.',
 '0.8.43':'Interne Bereinigung: Teilen und Speichern von Dateien über einen gemeinsamen Baustein.',
 '0.8.42':'Kleine Korrekturen: Knopfbreite im Dialog Backup erkannt, Text Speichern statt Download.',
 '0.8.41':'Datensicherung als Ablauf: Sichern, Prüfen, Wiederherstellen.',
 '0.8.40':'Ein Knopf Datei einlesen erkennt Backup, Austauschdatei und Excel / CSV.',
 '0.8.39':'iPhone: Sicherungen und CSV über das Teilen-Menü statt Dateivorschau.',
 '0.8.38':'Filter im Datenaustausch wirkt auch bei zugeklapptem Bereich.',
 '0.8.37':'Datenaustausch und Export übernehmen die gemeinsamen Filter sichtbar.',
 '0.8.36':'Gemeinsame Filter für Projekte, Buchungen und Auswertungen.',
 '0.8.35':'Ein gemeinsamer Export-Dialog für Excel, CSV, Auswertung und Austauschdatei.',
 '0.8.34':'Auswahl bearbeiten zeigt vorhandene Kategorien und Firmen als antippbare Vorschläge.',
 '0.8.33':'Das Mehr-Menü zeigt Schnellzugriff-Einträge nur einmal, Installation und Hilfe sind eine Seite Hilfe und Start, Netto etwas kleiner.',
 '0.8.32':'Auf der Projekte-Seite steht Netto zuerst und groß, Ausgaben und Erträge darunter.',
 '0.8.31':'Beträge werden im Formular wie beim Import gelesen, Austauschdatei lässt sich in eine leere App mit einer Bestätigung einlesen, der doppelte Versionsnachrichten-Knopf entfällt.',
 '0.8.30':'Das Update wird nicht mehr durch übrig gebliebene Dateiauswahl in Backup- oder Importfeldern blockiert.',
 '0.8.29':'Ein Backup lässt sich in eine noch leere App mit einer einzigen Bestätigung einspielen.',
 '0.8.28':'Neu angelegte Home-Bildschirm-Symbole zeigen das App-Icon statt eines Platzhalter-Buchstabens.',
 '0.8.27':'Wenn ein Update wegen eines offenen Entwurfs nicht startet, nennt die App den Grund und führt mit einem Knopf zum Entwurf.',
 '0.8.26':'Neu: Mehrere Buchungen gemeinsam bearbeiten (Projekt, Kategorie, Firma) mit Rückgängig. Das Feld „Beschreibung“ heißt jetzt „Bezeichnung“.',
 '0.8.25':'Buchungskarten mit Symbol (Aufteilung, Serie) sind nicht mehr höher als andere; die Tippfläche der Symbole bleibt groß.',
 '0.8.24':'PDF-Belege lassen sich in der Vorschau zoomen (Knöpfe + / − / 100 %, Doppeltippen).',
 '0.8.23':'PDF-Belege werden in der Vorschau seitenbreit angezeigt und nicht mehr rechts abgeschnitten.',
 '0.8.22':'Projektkarten mit Überschuss zeigen +Betrag in Grün; die Hinweiszeile zu ausgeblendeten Projekten ist ein Link; das Häkchen „Budgets anzeigen“ hat eine klare Umrandung.',
 '0.8.21':'Der Zurück-Knopf (← Mehr, ← Projekte) sitzt mittig zwischen Logo und Überschrift; Netto in Buchungsgruppen und Projektdetail folgt der neuen Regel.',
 '0.8.20':'Aus Nettokosten wird Netto (Erträge minus Ausgaben): grün bei Überschuss, rot bei Mehrausgaben, auch im Export.',
 '0.8.19':'Bei aktivem Filter werden Projekte ohne Treffer ausgeblendet; der Demo-Balken hat mehr Abstand zum oberen Rand.',
 '0.8.18':'Der Dialog Beleg bearbeiten passt auf einen iPhone-Bildschirm und hat gleichmäßige Abstände.',
 '0.8.17':'In der Buchungsliste zeigt die Büroklammer auch Anhänge des verknüpften Belegs an; exakt gleiche Belege werden nicht doppelt angehängt; der Demomodus enthält einen umfangreichen Beispieldatensatz.',
 '0.8.15':'Belegspeicher liegt in der Belegverwaltung; die Liste zum Verkleinern der Belege ist auf dem iPhone wieder lesbar.',
 '0.8.14':'Neue Foto-Belege werden verkleinert; vorhandene Belege lassen sich nach Vorschau verkleinern, Originale bleiben in einer geschützten Sicherung.',
 '0.8.13':'Der Excel-Import verlangt keine zusätzliche Sicherheitskopie, wenn deine bestätigte externe Sicherung dem aktuellen Bestand entspricht.'
};

function build(folder, label, base = false) {
 const worker = str(folder,'sw.js');
 const assets = [...new Set([...worker.match(/const ASSETS=\[(.*?)\]/s)[1].matchAll(/'\.\/([^']+)'/g)]
  .map(match=>match[1].split('?')[0]).filter(path=>path))];
 const data = new Map(assets.map(name => [name,read(folder,name)]));
 function write(name,value) { data.set(name,Buffer.from(value)); }
 let html = str(folder,'index.html');
 // In a virtual version directory the manifest must retain the original app-relative identity.
 html = html.replace('href="manifest.json"','href="../../manifest.json"');
 if (!base) {
  const rootIcons = new Set(JSON.parse(str(folder,'manifest.json')).icons.map(icon=>icon.src.split('?')[0]));
  html = rewriteIconLinks(html, rootIcons); // the baseline stays untouched
 }
 html = html.replace('<script src="display-preflight.js">','<script src="update-start.js"></script><script src="display-preflight.js">');
 // Some older LIVE builds do not have a preflight script.
 if (!html.includes('src="update-start.js"')) html = html.replace('<script src="release.js">','<script src="update-start.js"></script><script src="release.js">');
 assert(html.includes('src="update-start.js"'),'Frühe Programmprüfung des Builds fehlt.');
 if (!html.includes('id="updateNotice"')) {
  html = html.replace('<p id="checkStatus" role="status"></p>','<p id="checkStatus" role="status"></p><div id="updateNotice"></div>');
 }
 html = html.replace(/<div id="updateNotice"[^>]*>.*?<\/div>/s,
  '<div id="updateNotice" hidden><strong>Neue Version verfügbar</strong><p id="updateNotes"></p><p>Vor der Installation wird eine vollständige Sicherung geprüft.</p><div class="pf-dialog-actions"><button type="button" id="updateLater" class="pf-cancel">Später</button><button type="button" id="applyUpdate">Jetzt aktualisieren</button></div></div>');
 html = html.replace('Automatische Update-Prüfung','Automatisch nach Updates suchen');
 html += '<script src="update-client.js"></script>';
 write('index.html',html);
 let app = str(folder,'app.js');
 const start = app.indexOf(base?'// Updates do not modify IndexedDB or its schema.':'// Update discovery is independent');
 const end = app.indexOf('let detailProject=null;',start);
 assert(start>=0&&end>start,'Der bisherige Worker-Update-Handler konnte nicht eindeutig abgegrenzt werden.');
 write('app.js',app.slice(0,start)+app.slice(end));
 let state = str(folder,'state.js');
 if (base) {
  const start = state.indexOf('  request.onupgradeneeded=event=>{');
  const end = state.indexOf('  request.onblocked=', start);
  assert(start>=0&&end>start);
  state = state.slice(0,start)+`  request.onupgradeneeded=event=>{
    if(event.oldVersion!==0){request.transaction.abort();return}
    firstDatabaseOpen=true;
    request.result.createObjectStore('state');
  };
`+state.slice(end);
 }
 assert(state.includes("document.addEventListener('DOMContentLoaded',openStateDatabase,{once:true});"));
 state = state.replace("document.addEventListener('DOMContentLoaded',openStateDatabase,{once:true});",
  "document.addEventListener('DOMContentLoaded',()=>pfOpenPinnedState(openStateDatabase),{once:true});");
 assert(state.includes('function enqueueState(snapshot, replacement) {'));
 state = state.replace('function enqueueState(snapshot, replacement) {',
  "function enqueueState(snapshot, replacement) {\n  if(pfWritesFrozen)return Promise.reject(Error('Eine Aktualisierung wird vorbereitet.'));");
 write('state.js',state);
 const messages = str(folder,'messages.js');
 assert(messages.includes(' async function refresh(){'));
 write('messages.js',messages
  .replace(' async function refresh(){',' async function refresh(){\n  if(!pfBootValidated)return;')
  .replace(/ render\(\);\n refresh\(\);\n\}\)\(\);/, " render();\n document.addEventListener('pf-state-ready',refresh,{once:true});\n})();"));
 const installer = str(folder,'install.js').replaceAll("new URL('./',location.href)", "new URL('../../',location.href)");
 write('install.js',installer);
 // The offline button is an application preference, not part of router metadata.
 const internal = str(folder,'internal-backup.js').replace("const internalLabels = {","const internalLabels = {migration:'Vor Schemawechsel',").replace("'quick-guide-seen','welcome-seen'","'quick-guide-seen','welcome-seen','icon-confirmed'");
 write('internal-backup.js',internal);
 for (const helper of ['update-start.js','update-client.js']) write(helper,read(root,'updates/'+helper));
 if (!base && label !== requested[1]) write('release.js',str(folder,'release.js')
  .replace("version:'"+requested[1]+"'", "version:'"+label+"'").replace('"version":"'+requested[1]+'"','"version":"'+label+'"'));
 for (const catalog of ['messages.json','messages-live.json']) {
  write(catalog,JSON.stringify(sourceCatalog(folder,catalog)));
 }
 for (const [file, bytes] of data) if (extname(file)==='.js') new Script(bytes.toString('utf8'),{filename:file});
 const files = [...data].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,bytes])=>[name,digest(bytes),bytes.length,type(name)]);
 const core = {version:label,channel,schema:2,files};
 const id = digest(JSON.stringify(core));
 const descriptor = {...core,id,notes:base?'Bisherige veröffentlichte App-Fassung.':label===targetVersion?
  (releaseNotes[targetVersion]||'Neue Fassung mit geprüfter Sicherung vor der Installation.'):'Simulierte Folgeversion für lokale Tests.'};
 for (const [name,bytes] of data) put('pf-artifacts/'+id+'/'+name+'.pfdata',bytes);
 put('pf-artifacts/'+id+'/release.json',JSON.stringify(descriptor));
 return {version:label,id};
}

const baseline = build(original,old[1],true);
const candidates = ordered.map(label => build(candidate,label));
const publicNotices=['COPYRIGHT.md',...readdirSync(resolve(candidate,'vendor'),{recursive:true})
 .filter(path=>/(?:^|\/)[^/]*LICENSE(?:\.txt)?$/.test(path)).map(path=>'vendor/'+path)].sort();
for(const name of publicNotices)put(name,read(candidate,name));
const bridge=[];
for (const name of ['bridge.html','bridge.js','bridge.css']) {
 const target = ({'bridge.html':'aktualisieren.html','bridge.js':'pf-transition.js','bridge.css':'pf-transition.css'})[name];
 let bytes=read(root,'updates/'+name);
 if (name==='bridge.js') {
  const {database,settingsPrefix,theme,favorites,autoUpdate,messageKey,authorId,authorName,showMeta,legacyAutoUpdate} = profile;
  const preferences = [theme,favorites,autoUpdate,messageKey,authorId,authorName,showMeta,legacyAutoUpdate,
   ...['palette','font-size','sortDate','grouping','detailGrouping','show-budgets','install-guide-seen',
    'quick-guide-seen','welcome-seen','icon-confirmed','backup-settings'].map(key=>settingsPrefix+key)].filter(Boolean);
  const managedKey=database+':managed-releases';
  bytes=Buffer.from('const PF_BRIDGE='+JSON.stringify({database,preferences,managedKey,settingsPrefix})+';\n'+str(root,'updates/legacy-archive.js')+'\n'+bytes.toString('utf8'));
 }
 put(target,bytes);
 bridge.push([target,digest(bytes),bytes.length,type(target)]);
}
put('manifest.json',read(original,'manifest.json'));
const oldManifest = JSON.parse(str(original,'manifest.json'));
const newManifest = JSON.parse(str(candidate,'manifest.json'));
for (const icon of oldManifest.icons) put(icon.src.split('?')[0],read(original,icon.src.split('?')[0]));
for (const icon of newManifest.icons) put(icon.src.split('?')[0],read(candidate,icon.src.split('?')[0]));
put('index.html',str(root,'updates/bridge.html'));
const validate=str(candidate,'backup.js').split('function backupValidate(v){')[1]?.split('async function backupPack')[0];
assert(validate,'Validator für den Altbestand fehlt.');
const archive=str(root,'updates/legacy-archive.js');
const migration=str(root,'updates/legacy-migration.js');
const validateSource="function assertStateContext(value){if(value?.dataContext!==undefined)throw Error('Unbekannter Datenkontext.');}\n"+
 "function validateLegacyFinances(v){"+validate;
put('sw.js','self.PF_ROUTER='+JSON.stringify({channel,database:profile.database,baseline:baseline.id,firstRelease:candidates[0].id,legacyVersion:baseline.version,
 bridge,publicNotices,legacyCacheFamily:profile.cacheFamily,legacyCache:profile.cache+old[1],legacyReleaseHash:digest(read(original,'release.js'))})+
 ';\n'+str(root,'updates/router.js')+'\n'+archive+'\n'+migration+'\n'+validateSource);

put('pf-available.json',JSON.stringify({target:candidates[0].id}));
if(!deployment)put('lab-versions.json',JSON.stringify({baseline,candidates},null,2));
put('.nojekyll','');
console.log(channel,baseline.version,'→',ordered.join(' → '));
