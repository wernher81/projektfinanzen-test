// Test PFICO-01 (0.8.28): Im Update-Paket zeigen die Icon-Verweise der App-Seite auf echte Dateien im Hauptordner,
// damit iOS beim „Zum Home-Bildschirm“ das App-Icon findet (nicht den Platzhalter-Buchstaben). Nur Dateiprüfung, keine Nutzerdaten.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
(async()=>{
 const {rewriteIconLinks} = await import(path.join(root,'scripts/package-icons.mjs').replace(/\\/g,'/').replace(/^([A-Za-z]):/,'file:///$1:'));
 const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
 const manifest = JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 const rootIcons = new Set(manifest.icons.map(icon=>icon.src.split('?')[0]));
 const links = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]* href="([^"]+)"/g)].map(m=>m[1]);
 assert(links.length>=2,'icon und apple-touch-icon vorhanden');
 const paket = rewriteIconLinks(html, rootIcons);
 const after = [...paket.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]* href="([^"]+)"/g)].map(m=>m[1]);
 for (const href of after) {
  assert(href.startsWith('../../'),'Verweis zeigt auf den Hauptordner: '+href);
  const file = href.slice(6).split('?')[0];
  assert(fs.existsSync(path.join(root,file)),'Datei existiert im Hauptordner: '+file);
  assert(rootIcons.has(file),'Datei gehört zu den Manifest-Icons (wird ins Paket kopiert): '+file);
 }
 assert(paket.includes('rel="apple-touch-icon"'),'apple-touch-icon bleibt erhalten');
 // Fremde Verweise bleiben unverändert
 assert.equal(rewriteIconLinks('<link rel="icon" href="x.png">',rootIcons),'<link rel="icon" href="x.png">');
 console.log('PASS PFICO-01: '+after.length+' Icon-Verweise zeigen im Paket auf echte Dateien ('+after.join(', ')+')');
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
