import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

const [checkout,evidence]=process.argv.slice(2);
assert(checkout&&evidence,'Veröffentlichung gesperrt: PF_RELEASE_EVIDENCE fehlt.');
const directory=resolve(evidence);
const read=name=>readFileSync(join(directory,name),'utf8');
for(const [name,count] of Object.entries({
 'logo-final-Chromium':6,'logo-final-WebKit':6,'header-scroll-Chromium':2,'header-scroll-WebKit':2,
 'display-settings-Chromium':13,'display-settings-WebKit':11,'upgrade-Chromium':2,'upgrade-WebKit':2,
 test:27,regression:7,'ocr-test':2
})){
 const lines=read('qa/'+name+'.log').split('\n');
 assert.equal(lines.filter(line=>line.startsWith('PASS ')).length,count,'Prüfungen fehlen: '+name);
 assert(!lines.some(line=>/^(FAIL|Error:|AssertionError|page\.)/.test(line)),'Prüffehler: '+name);
}
for(const [name,marker] of Object.entries({
 old:'Logo-Versatz',one:'Logo-Versatz',title:'Titel y',height:'Kopfbereich h',content:'Folgeinhalt y',
 preference:"'pftest-show-budgets': 'true'"
})){
 const log=read('qa/negativ-'+name+'.log');
 assert(log.includes('AssertionError')&&log.includes(marker),'Gegenprobe fehlt: '+name);
}
const review=JSON.parse(read('review/freigabe.json'));
assert.equal(review.passed,true,'Unabhängige Prüfung blockiert die Veröffentlichung.');
assert.deepEqual(review.openFindings,[],'Offene unabhängige Befunde.');
assert.equal(review.negativeTests,6,'Unabhängige Gegenproben fehlen.');
assert.equal(review.cssSha256,createHash('sha256').update(readFileSync(join(checkout,'release.css'))).digest('hex'),
 'Unabhängige Prüfung und veröffentlichter CSS-Stand stimmen nicht überein.');
assert(read('Unabhaengige-Pruefung.md').trim(),'Unabhängiger Bericht fehlt.');
console.log('PASS RELEASE-01 Lokale Prüfungen, Gegenproben und unabhängige Prüfung stimmen.');
