const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const { join } = require('node:path');
const { chromium, webkit } = require('playwright');

const root = process.env.PF_LAB_ROOT;
const origin = process.env.PF_LAB_URL;
const build = process.env.PF_TEST_BUILD;
const engine = process.env.PF_ENGINE || 'Chromium';
const browserType = engine === 'WebKit' ? webkit : chromium;
const launch = engine === 'WebKit' ? { executablePath: process.env.WEBKIT_WRAPPER } :
  { executablePath: process.env.CHROMIUM_EXECUTABLE || '/usr/bin/chromium', args: ['--no-sandbox'] };
const PF_VERSION = process.env.PF_VERSION || require('node:fs').readFileSync(join(__dirname,'..','release.js'),'utf8').match(/version:'([\d.]+)'/)[1];
const dbName = 'ProjektFinanzen_TEST';
const prefix = (process.env.PF_LAB_RUN || 'first').replace(/[^a-zA-Z0-9]/g, '') + engine.toLowerCase();
const dataset = { version: 1, projects: [{ id: 'p', name: 'Synthetisches Projekt' }], entries: [
  { id: 'e', date: '2026-03-05', project: 'p', desc: 'Synthetische Buchung', cat: 'Probe', kind: 'Ausgabe', cents: 100 }
] };

async function route(name, directory = build) {
  const scope = prefix + name;
  await fs.writeFile(join(root, 'run', scope + '.json'), JSON.stringify({ root: join(root, directory) }));
  return `${origin}/${scope}/`;
}

async function openVersion(page, expected) {
  await page.waitForFunction(version => typeof s !== 'undefined' && s && APP_RELEASE.version === version,
    expected, { timeout: 45_000 });
}

async function createDatabase(page, version, name = dbName) {
  await page.evaluate(({ dataset, version, name }) => new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onupgradeneeded = () => request.result.createObjectStore('state').add(dataset, 'main');
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  }), { dataset, version, name });
}

async function readDatabase(page, name = dbName) {
  return page.evaluate(name => new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('state', 'readonly');
      const keys = tx.objectStore('state').getAllKeys();
      const row = tx.objectStore('state').get('main');
      tx.oncomplete = () => { resolve({ version: db.version, keys: keys.result, data: row.result }); db.close(); };
      tx.onabort = () => { reject(tx.error); db.close(); };
    };
  }), name);
}

async function verifyRecovery(page, scope) {
  await page.goto(scope);
  await page.locator('#transitionStatus').getByText(/App-Freigabe ist nicht eindeutig/).waitFor({ timeout: 45_000 });
  assert.equal(await page.locator('#transitionStart').isVisible(), false);
  assert.equal(await page.evaluate(() => typeof APP_RELEASE), 'undefined');
  assert.equal(await page.evaluate(async () => {
    const value = await request('PF_ROUTER').catch(() => null);
    return value?.active?.version || null;
  }), null);
}

(async () => {
  const profile = await fs.mkdtemp(join(os.tmpdir(), 'pf-first-start-'));
  let context;
  const browser = await browserType.launch(launch);
  try {
    const persistent = () => browserType.launchPersistentContext(profile, { ...launch, colorScheme: 'dark' });
    context = await persistent();
    let page = context.pages()[0] || await context.newPage();
    const scope = await route('clean');
    await page.goto(scope);
    await openVersion(page, PF_VERSION);
    const display = await page.evaluate(() => ({
      ...readDisplayPreferences(), dark: matchMedia('(prefers-color-scheme: dark)').matches,
      marker: localStorage.getItem('ProjektFinanzen_TEST:managed-releases'), database: db.name
    }));
    assert.deepEqual(display, { theme:'system', palette:'neon', font:'normal', dark:true, marker:'1', database:dbName });
    assert.equal(await page.locator('#welcomeStart').isVisible(), true);
    assert.deepEqual((await readDatabase(page)).keys, []);
    console.log('PASS START01 Frisches Profil lädt direkt '+PF_VERSION+' mit System, Neon und Standardschrift', engine);
    await context.close(); context = null;
    await route('clean', 'absent-program-server');
    context = await persistent();
    page = context.pages()[0] || await context.newPage();
    await page.goto(scope);
    await openVersion(page, PF_VERSION);
    assert.deepEqual((await readDatabase(page)).keys, []);
    console.log('PASS START02 Neustart des persistenten Profils bei fehlenden Serverdateien', engine);
    await context.close(); context = null;

    const other = await browser.newContext({ colorScheme:'light' });
    try {
      const light = await other.newPage();
      await light.goto(await route('light'));
      await openVersion(light, PF_VERSION);
      assert.deepEqual(await light.evaluate(() => ({ ...readDisplayPreferences(), dark:matchMedia('(prefers-color-scheme: dark)').matches })),
        { theme:'system', palette:'neon', font:'normal', dark:false });
      console.log('PASS START03 Frisches helles Profil mit originalen Voreinstellungen', engine);
    } finally { await other.close(); }

    for (const [label, configure] of [
      ['schemaone', p => createDatabase(p, 1)],
      ['schematwo', p => createDatabase(p, 2)],
      ['demo', p => createDatabase(p, 2, dbName+'_DEMO')],
      ['prefs', p => p.evaluate(() => localStorage.setItem('pftest-palette','prism'))],
      ['managed', p => p.evaluate(() => localStorage.setItem('ProjektFinanzen_TEST:managed-releases','1'))],
      ['brokenpin', (p, url) => p.evaluate(({url,version}) => new Promise((resolve,reject) => {
        const request=indexedDB.open('pf-release:'+new URL(url).pathname+':journal',1);
        request.onupgradeneeded=()=>{
          const invalid={id:'a'.repeat(64),version,channel:'test',schema:2,files:[],notes:'Synthetisch'};
          request.result.createObjectStore('journal').add({epoch:'qa',active:invalid,baseline:invalid,lastGood:invalid},'pin');
        };
        request.onsuccess=()=>{request.result.close();resolve();};
        request.onerror=()=>reject(request.error);
      }),{url,version:PF_VERSION})]
    ]) {
      const isolated = await browser.newContext();
      try {
        const current = await isolated.newPage();
        const path = await route(label);
        await current.goto(origin+'/observer');
        await configure(current,path);
        if(label==='brokenpin'){
          await current.goto(path);
          await current.waitForFunction(()=>document.querySelector('#transitionStatus')?.textContent.includes('nicht eindeutig')||
            document.body.textContent.includes('nicht vollständig verfügbar'),null,{timeout:45_000});
          assert.equal(await current.evaluate(()=>typeof APP_RELEASE),'undefined');
        }else await verifyRecovery(current,path);
        if (label==='schemaone') assert.equal(await current.locator('#legacyMigration').isVisible(), true);
        if (label==='schemaone' || label==='schematwo' || label==='demo') {
          const name=label==='demo'?dbName+'_DEMO':dbName;
          assert.deepEqual(await readDatabase(current,name), { version:label==='schemaone'?1:2, keys:['main'], data:dataset });
        }
        if (label==='prefs') assert.equal(await current.evaluate(()=>localStorage.getItem('pftest-palette')),'prism');
        console.log('PASS START04 unklare Installation geschützt', label, engine);
      } finally { await isolated.close(); }
    }
  } finally { if(context)await context.close(); await browser.close(); await fs.rm(profile,{recursive:true,force:true}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
