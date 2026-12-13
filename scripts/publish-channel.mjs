import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [channel,testCheckout,liveCheckout,previous,rollback]=process.argv.slice(2);
assert(['test','live'].includes(channel)&&testCheckout&&liveCheckout&&/^[a-f0-9]{40}$/.test(previous||''),
 'Aufruf: node scripts/publish-channel.mjs test|live /test-checkout /live-checkout <erwarteter-remote-commit> [rollback-zweig]');
const source=fileURLToPath(new URL('../',import.meta.url));
const directory=resolve(channel==='test'?testCheckout:liveCheckout);
const git=(...args)=>execFileSync('git',args,{cwd:directory,encoding:'utf8'}).trim();
const channelProfiles=JSON.parse(readFileSync(join(source,'_profiles/channels.json'),'utf8'));
assert(channelProfiles.test.version!=='0.8.12',
 'Veröffentlichung gesperrt: vollständiger und unabhängig geprüfter Übergang zur Nutzerfreigabe fehlt.');
execFileSync(process.execPath,[join(source,'scripts/check-logo-evidence.mjs'),
 testCheckout,process.env.PF_RELEASE_EVIDENCE||''],{stdio:'inherit'});

const repo='https://github.com/wernher81/projektfinanzen'+(channel==='test'?'-test':'');
assert([repo,repo+'.git'].includes(git('remote','get-url','--push','origin')),'Falsches Veröffentlichungsrepository.');
assert.equal(git('status','--porcelain'),'','Der Veröffentlichungscheckout muss commit-treu sein.');
assert.equal(git('ls-remote','origin','refs/heads/main').split(/\s/)[0],previous,'Remote-Stand hat sich verändert.');
execFileSync(process.execPath,[join(source,'scripts/check-channel-pair.mjs'),testCheckout,liveCheckout],{stdio:'inherit'});
execFileSync('git',['merge-base','--is-ancestor',previous,'HEAD'],{cwd:directory});
const refs=['HEAD:refs/heads/main'];
if(rollback){
 assert(channel==='live'&&/^rollback-[\w.-]+$/.test(rollback),'Ungültiger Rollback-Zweig.');
 const remote=git('ls-remote','origin','refs/heads/'+rollback).split(/\s/)[0];
 assert(!remote||remote===previous,'Vorhandener Rollback-Zweig zeigt auf einen anderen Stand.');
 refs.push(previous+':refs/heads/'+rollback);
}
execFileSync('git',['push','--atomic','origin',...refs],{cwd:directory,stdio:'inherit'});
