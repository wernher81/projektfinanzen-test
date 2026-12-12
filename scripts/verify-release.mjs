import {existsSync, readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const parse = name => JSON.parse(read('_data/versions_' + name + '.json'));
const declaration = read('release.js').match(/version:'(\d+\.\d+\.\d+)',channel:'(test|live)'/);
assert(declaration, 'release.js muss Version und Veröffentlichungskanal angeben.');
const [, version, channel] = declaration;
const repository = process.env.GITHUB_REPOSITORY;
if (repository) {
 const expected = repository.toLowerCase().endsWith('-test') ? 'test' : 'live';
 assert.equal(channel, expected, 'KANAL: Repository und release.js passen nicht zusammen.');
}
const profiles=JSON.parse(read('_profiles/channels.json'));
const profile=profiles[channel];
assert.equal(version,profile.version,'Versionsangabe weicht von der Kanalkonfiguration ab.');
assert(read('release.js').includes('const RELEASE_PROFILE = Object.freeze('+JSON.stringify(profile)+');'),
 'Laufzeitprofil stimmt nicht mit der Kanalkonfiguration überein.');
const cache = channel === 'test' ? 'pftest' : 'projektfinanzen';
const worker = read('sw.js');
const cacheKey = worker.match(/const CACHE='([^']+)';/)?.[1];
assert.equal(cacheKey?.replace(/-r\d+$/, ''), cache + '-v' + version, 'CACHE: Version stimmt nicht mit release.js überein.');
assert(worker.includes("'./release.js'"), 'CACHE: release.js fehlt im Offline-Cache.');
const html = read('index.html');
assert(html.includes('Installierte Version: <strong data-app-version data-channel-suffix></strong>'),
 'Die installierte Versionsanzeige muss aus der Laufzeitkonfiguration stammen.');
assert(html.includes('Kurzanleitung – Version <span data-app-version></span>'),
 'Die Kurzanleitung muss die Laufzeitversion verwenden.');
const footer='<footer>Version <span data-app-version data-channel-suffix></span></footer>';
assert(html.includes(footer),'HTML: Versionsfuß muss die Laufzeitversion verwenden.');
assert(read('messages.json').includes('{%- capture label -%}'+footer+'{%- endcapture -%}'),
 'Pages und lokale Freigabeprüfung müssen denselben Versionsfuß erwarten.');
function validateCatalog(path, name) {
 const catalog = parse(name);
 assert.equal(catalog.channel, name, path + ': falscher Kanal');
 assert(Array.isArray(catalog.messages) && catalog.messages.length > 0, path + ': keine Versionsnachrichten');
 const ids = new Set(), versions = new Set();
 for (const message of [...catalog.messages, ...(catalog.legacyMessages || [])]) {
  const {id, title, text, type, date} = message;
  assert([id, title, text, type].every(field => typeof field === 'string' && field.trim()), path + ': unvollständige Nachricht');
  assert(!ids.has(id), path + ': doppelte Nachrichten-ID ' + id);
  ids.add(id);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
   new Date(date).toISOString().slice(0, 10) === date, path + ': ungültiges Veröffentlichungsdatum ' + id);
 }
 for (const message of catalog.messages) {
  assert(/^\d+\.\d+\.\d+$/.test(message.version) && !versions.has(message.version), path + ': fehlende oder doppelte Version');
  versions.add(message.version);
  assert(message.title.includes(message.version), path + ': Titel enthält die Version nicht');
  if (message.sourceCommit || (name === 'live' && message.version !== profiles.live.version)) {
   assert(/^[a-f0-9]{40}$/.test(message.sourceCommit), path + ': historischer Build-Commit fehlt bei ' + message.version);
  }
 }
 if (name === 'live') assert(!catalog.legacyMessages?.length, 'LIVE-Katalog enthält unbelegte Altnachrichten.');
 if (name === channel) {
  assert(versions.has(version), path + ': vollständige Versionsnachricht für ' + version + ' fehlt');
  assert(worker.includes("'./" + path + "'"), path + ': fehlt im Offline-Cache');
  const current = version.split('.').map(Number);
  for (const item of versions) {
   const segments = item.split('.').map(Number);
   const comparison = segments.map((n, i) => n - current[i]).find(Boolean) || 0;
   assert(comparison <= 0, path + ': Nachricht zu einer zukünftigen Version ' + item);
  }
 }
}
if(channel==='test'||existsSync(new URL('../_data/versions_test.json',import.meta.url)))validateCatalog('messages.json', 'test');
validateCatalog('messages-live.json', 'live');
if (process.argv[2]) {
 const {mkdirSync, writeFileSync} = await import('node:fs');
 const {resolve} = await import('node:path');
 const folder = resolve(process.argv[2]);
 mkdirSync(folder, {recursive:true});
 for (const [file, name] of [['messages.json',channel],['messages-live.json','live']]) {
  writeFileSync(resolve(folder,file), JSON.stringify(parse(name))+'\n');
 }
}
console.log('Versionsnachricht, Kanal und Offline-Cache geprüft: ' + version + ' ' + channel.toUpperCase());
