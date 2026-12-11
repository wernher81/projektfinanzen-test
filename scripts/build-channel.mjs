import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [channel, directory] = process.argv.slice(2);
assert((channel === 'test' || channel === 'live') && directory,
 'Aufruf: node scripts/build-channel.mjs test|live /pfad/zum/neuen-ziel');
const root = fileURLToPath(new URL('../', import.meta.url));
const target = resolve(directory);
assert(!existsSync(target), 'Das Ziel muss neu sein.');
const read = path => readFileSync(resolve(root, path), 'utf8');
const profiles = JSON.parse(read('_profiles/channels.json'));
const {test, live} = profiles;
const version = read('release.js').match(/version:'(\d+\.\d+\.\d+)',channel:'test'/)?.[1];
assert(version, 'Als Quelle wird der kanonische TEST-Quellstand erwartet.');
execFileSync(process.execPath, [resolve(root, 'scripts/verify-release.mjs')], {stdio:'inherit'});

const files = execFileSync('git',['ls-files','-z'],{cwd:root}).toString().split('\0').filter(Boolean);
const handled = /^(?:ProjektFinanzen_TEST.*\.png|test-icon\.png|_data\/versions_test\.json)$/;
for(const name of files){
 if(name.startsWith('_profiles/') || (channel==='live' && handled.test(name)))continue;
 const destination=resolve(target,name);
 mkdirSync(dirname(destination),{recursive:true});
 cpSync(resolve(root,name),destination);
}
const edit=(file,transform)=>{
 const targetFile=resolve(target,file);
 writeFileSync(targetFile,transform(readFileSync(targetFile,'utf8')));
};
const replace=(text,from,to)=>{
 assert(text.includes(from),'Erwarteter Quelltext fehlt: '+from);
 return text.replaceAll(from,to);
};
const quoted=(s,old,value)=>replace(s,"'"+old+"'","'"+value+"'");

if(channel==='live'){
 const liveAssets = ['manifest.json','projektfinanzen-icon.svg','ProjektFinanzen_LIVE_180.png',
  'ProjektFinanzen_LIVE_192.png','ProjektFinanzen_LIVE_512.png','ProjektFinanzen_LIVE_maskable.png','ProjektFinanzen_0.3.zip'];
 for(const file of liveAssets)cpSync(resolve(root,'_profiles/live',file),resolve(target,file));
 edit('release.js',s=>replace(s,"channel:'test'","channel:'live'"));
 edit('index.html',s=>replace(replace(replace(s,'<span class="pf-test-badge">TEST</span>',''),test.iconPrefix,live.iconPrefix),test.suffix,live.suffix));
 edit('theme.js',s=>replace(replace(s,test.theme,live.theme),test.settingsPrefix,live.settingsPrefix));
 for(const name of ['welcome.js','install.js','backup.js']){
  edit(name,s=>{
   if(name==='backup.js')s=quoted(s,test.importRetry,live.importRetry);
   return replace(s,test.settingsPrefix,live.settingsPrefix);
  });
 }
 edit('sw.js',s=>{
  s=replace(s,"startsWith('"+test.cacheFamily+"')","startsWith('"+live.cacheFamily+"')");
  return replace(replace(s,test.cache,live.cache),test.iconPrefix,live.iconPrefix);
 });
 edit('app.js',s=>{
  s=replace(s,test.cache,live.cache);
  s=replace(s,"match[1]+"+"'"+test.suffix+"'",'match[1]');
  s=quoted(s,test.importRetry,live.importRetry);
  s=replace(s,test.settingsPrefix+'show-budgets',live.settingsPrefix+'show-budgets');
  s=quoted(s,test.settingsPrefix,live.settingsPrefix);
  for(const key of ['authorId','authorName','showMeta','favorites']){
   for(const method of ['getItem','setItem']){
    const from=method+"('"+test[key]+"'";
    if(s.includes(from))s=s.replaceAll(from,method+"('"+live[key]+"'");
   }
  }
  s=quoted(quoted(s,test.favorites,live.favorites),test.favorites+'Demo',live.favorites+'Demo');
  const start=' const autoUpdateKey=';
  const end="$('autoUpdateCheck').checked?'on':'off');";
  const a=s.indexOf(start),b=s.indexOf(end,a);
  assert(a>=0&&b>a,'Quelltext für die Update-Einstellung fehlt.');
  return s.slice(0,a)+" $('autoUpdateCheck').checked=localStorage.getItem('pfAutoUpdateCheck')!=='off';$('autoUpdateCheck').onchange=()=>{localStorage.setItem('pfAutoUpdateCheck',"+s.slice(b);
 });
}
const catalog=JSON.parse(read('_data/versions_'+channel+'.json'));
assert(catalog.messages.some(message=>message.version===version),'Aktive Versionsnachricht fehlt: '+version);
execFileSync(process.execPath,[resolve(target,'scripts/verify-release.mjs')],{
 stdio:'inherit',env:{...process.env,GITHUB_REPOSITORY:'wernher81/'+(channel==='test'?'projektfinanzen-test':'projektfinanzen')}
});
console.log(channel.toUpperCase()+' '+version+' → '+target);
