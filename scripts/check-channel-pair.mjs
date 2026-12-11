import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [testCheckout,liveCheckout]=process.argv.slice(2);
assert(testCheckout&&liveCheckout,'Aufruf: node scripts/check-channel-pair.mjs /test-checkout /live-checkout');
const root=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
assert.equal(git('status','--porcelain','--untracked-files=no'),'','Der kanonische Quellstand muss commit-treu sein.');
const temporary=mkdtempSync(join(tmpdir(),'projektfinanzen-freigabe-'));
const paths=(directory,prefix='')=>readdirSync(join(directory,prefix)).flatMap(name=>{
 if(!prefix&&name==='.git')return [];
 const path=join(prefix,name),stat=lstatSync(join(directory,path));
 if(stat.isDirectory())return paths(directory,path);
 assert(stat.isFile(),'Unerwarteter Dateityp: '+path);
 return [path];
}).sort();
const channelFiles=new Set(['index.html','manifest.json','projektfinanzen-icon.svg','release.js','sw.js']);
const variantAsset=path=>path.startsWith('_profiles/live/')||path==='_data/versions_test.json'||
  /^(?:test-icon\.png|ProjektFinanzen_(?:TEST.*\.png|LIVE_.*\.png|0\.3\.zip))$/.test(path);

try{
 const expected={};
 for(const [channel,checkout] of [['test',testCheckout],['live',liveCheckout]]){
  const built=join(temporary,channel);
  execFileSync(process.execPath,[join(root,'scripts/build-channel.mjs'),channel,built],{stdio:'inherit'});
  expected[channel]=built;
  assert.deepEqual(paths(checkout),paths(built),channel+': unerwartete oder fehlende Datei');
  for(const name of paths(built)){
   assert(readFileSync(resolve(checkout,name)).equals(readFileSync(join(built,name))),
    channel+': Abweichung vom reproduzierten Build in '+name);
  }
 }
 const shared=path=>!channelFiles.has(path)&&!variantAsset(path);
 const testFiles=paths(expected.test).filter(shared);
 assert.deepEqual(testFiles,paths(expected.live).filter(shared),'Dateiliste für gemeinsame Funktionen weicht ab.');
 for(const name of testFiles){
  assert(readFileSync(join(expected.test,name)).equals(readFileSync(join(expected.live,name))),
    'Gemeinsamer Quellcode weicht ab: '+name);
 }
 console.log('FREIGABE '+git('rev-parse','HEAD')+': '+testFiles.length+' gemeinsame Dateien bytegleich. Beide Checkouts stimmen mit ihren Builds überein.');
}finally{
 rmSync(temporary,{recursive:true,force:true});
}
