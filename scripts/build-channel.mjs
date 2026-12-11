import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [channel, directory]=process.argv.slice(2);
assert(['test','live'].includes(channel)&&directory,'Aufruf: node scripts/build-channel.mjs test|live /neues-ziel');
const root=fileURLToPath(new URL('../',import.meta.url));
const target=resolve(directory);
assert(!existsSync(target),'Das Build-Ziel muss neu sein.');
const read=name=>readFileSync(resolve(root,name),'utf8');
const profiles=JSON.parse(read('_profiles/channels.json'));
const profile=profiles[channel],test=profiles.test;
assert(read('release.js').includes("version:'"+test.version+"',channel:'test'"),'Als Quelle dient der kanonische TEST-Commit.');
const verifier=resolve(root,'scripts/verify-release.mjs');
execFileSync(process.execPath,[verifier],{stdio:'inherit',env:{...process.env,GITHUB_REPOSITORY:'wernher81/projektfinanzen-test'}});

const files=execFileSync('git',['ls-files','-z'],{cwd:root}).toString().split('\0').filter(Boolean);
const testOnly=/^(?:ProjektFinanzen_TEST.*\.png|test-icon\.png|_data\/versions_test\.json)$/;
for(const name of files){
 if(channel==='live'&&(name.startsWith('_profiles/live/')||testOnly.test(name)))continue;
 const destination=resolve(target,name);
 mkdirSync(dirname(destination),{recursive:true});
 cpSync(resolve(root,name),destination);
}
const write=(name,data)=>writeFileSync(resolve(target,name),data);
const replace=(text,old,value)=>{
 assert(text.includes(old),'Erwartete Kanal-Vorlage fehlt: '+old);
 return text.replaceAll(old,value);
};
if(channel==='live'){
 const liveAssets=['manifest.json','projektfinanzen-icon.svg','ProjektFinanzen_LIVE_180.png',
  'ProjektFinanzen_LIVE_192.png','ProjektFinanzen_LIVE_512.png','ProjektFinanzen_LIVE_maskable.png','ProjektFinanzen_0.3.zip'];
 for(const name of liveAssets)cpSync(resolve(root,'_profiles/live',name),resolve(target,name));
 const html=replace(replace(replace(replace(read('index.html'),
  'Version '+test.version+test.suffix+'</footer>','Version '+profile.version+profile.suffix+'</footer>'),
  '<span class="pf-test-badge">TEST</span>',''),
  'ProjektFinanzen'+test.suffix,'ProjektFinanzen'+profile.suffix),
  test.iconPrefix,profile.iconPrefix);
 write('index.html',html);
 const worker=replace(replace(replace(read('sw.js'),
  test.cache+test.version,profile.cache+profile.version),
  "startsWith('"+test.cacheFamily+"')","startsWith('"+profile.cacheFamily+"')"),
  test.iconPrefix,profile.iconPrefix);
 write('sw.js',worker);
}
write('release.js',"const APP_RELEASE = Object.freeze({version:'"+profile.version+"',channel:'"+channel+"'});\n"+
 'const RELEASE_PROFILE = Object.freeze('+JSON.stringify(profile)+');\n'+
 read('release.js').split('\n').find(line=>line.startsWith('const FIRST_RUN_DISPLAY'))+'\n');
execFileSync(process.execPath,[resolve(target,'scripts/verify-release.mjs')],{
 stdio:'inherit',env:{...process.env,GITHUB_REPOSITORY:'wernher81/projektfinanzen'+(channel==='test'?'-test':'')}
});
console.log(channel.toUpperCase()+' '+profile.version+' → '+target);
