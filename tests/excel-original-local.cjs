// Run only with an explicitly provided local file. Print no cell values, screenshots, traces, or exports.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { basename, join, relative, resolve } = require('node:path');
const { chromium, webkit } = require('playwright');
const PF_VERSION=process.env.PF_VERSION||require('node:fs').readFileSync(require('node:path').join(__dirname,'..','release.js'),'utf8').match(/version:'([\d.]+)'/)[1];

(async () => {
  const file = process.env.PF_ORIGINAL_XLSX;
  if (!file) {
    console.log('OFFEN XLSX-ORIGINAL Originaldatei lokal nicht verfügbar');
    process.exitCode = 2;
    return;
  }
  const input = await fs.realpath(file);
  const synthetic=process.env.PF_XLSX_SYNTHETIC==='1';
  const checkName=synthetic?'XLSX-ABNAHME-SYNTHETISCH':'XLSX-ORIGINAL';
  assert(synthetic||basename(input)==='EnBW_Ladehistorie.xlsx','Die angeforderte Originaldatei ist erforderlich.');
  const inside = (parent, name) => {
    const path = relative(parent,name);
    return path !== '..' && !path.startsWith('../');
  };
  assert(inside('/workspace',input) && !inside(resolve(__dirname,'..'),input), 'Lokale Datei außerhalb des Repositorys erforderlich.');
  const root = process.env.PF_LAB_ROOT;
  const origin = new URL(process.env.PF_LAB_URL);
  assert.equal(origin.hostname,'127.0.0.1','Ausschließlich lokales Prüflabor zulässig.');
  const engine = process.env.PF_ENGINE || 'Chromium';
  const scope = 'privateoriginal'+engine.toLowerCase();
  const url = `${origin.origin}/${scope}/`;
  await fs.writeFile(join(root,'run',scope+'.json'),JSON.stringify({root:join(root,process.env.PF_TEST_BUILD)}));
  const browser = await (engine==='WebKit'?webkit:chromium).launch(engine==='WebKit'?
    {executablePath:process.env.WEBKIT_WRAPPER}:{executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  let phase='Start der lokalen App';
  try {
    const context=await browser.newContext({acceptDownloads:false});
    const page=await context.newPage();
    await page.goto(url);
    await page.waitForFunction(v=>typeof s!=='undefined'&&s&&APP_RELEASE.version===v,PF_VERSION);
    if(await page.locator('#welcomeStart').isVisible())await page.locator('#welcomeStart').click();
    await page.evaluate(()=>{
      localStorage.setItem(RELEASE_PROFILE.autoUpdate,'off');
      $('autoUpdateCheck').checked=false;
      backupSet({...backupSettings(),days:0});
      showPage('settings');
      for(const group of document.querySelectorAll('#moreMenu .moreGroup'))group.open=true;
    });
    await page.locator('#moreMenu').getByRole('button',{name:'Excel / CSV',exact:true}).click();
    const network=[];
    await page.route('**/*',route=>{network.push(true);return route.abort();});
    // Remove the server files too. There is no network path for the importer on either engine.
    await fs.writeFile(join(root,'run',scope+'.json'),JSON.stringify({root:join(root,'unavailable-private-source')}));
    if(engine==='Chromium')await context.setOffline(true);
    const importDialog=page.locator('#importDialog');
    const pick=async()=>{
      await page.locator('#importcsv').setInputFiles(input);
      await importDialog.waitFor();
      await page.locator('#importSheetSelect').selectOption({label:'Ladevorgänge'});
      await page.locator('#importDialog details summary').evaluate(node=>node.parentElement.open=true);
      for(const [field,column] of [['date','0'],['desc','1'],['amount','5']]){
        await page.locator('#map_'+field).selectOption(column);
      }
      await page.locator('#importDefaultKind').selectOption('Ausgabe');
      await page.locator('#importCategory').fill('Mobilität');
      await page.locator('#importCompany').fill('Lokale Prüfzuordnung');
    };
    phase='Blattwahl und Kopfzeile';
    await pick();
    const sheets=await page.locator('#importSheetSelect option').allTextContents();
    assert(sheets.length===2&&sheets.includes('Ladevorgänge')&&sheets.includes('Monatsübersicht'));
    assert.equal(await page.locator('#importHeaderRow').inputValue(),'4');
    phase='Vorschau, Auslassungen und zugeordnete Spalten';
    const preview=await page.evaluate(()=>{
      const sheet=currentSheet();
      const rows=sheet.rowNumbers.map((line,i)=>({line,row:sheet.rows[i],numeric:sheet.numeric[i]}));
      const expected=rows.filter(({line})=>line>4&&line<37).flatMap(({row,numeric})=>{
        try{return [[importDate(row[0],true,sheet.date1904,numeric.has(0)),String(row[1]).trim(),Math.abs(importAmount(row[5],numeric.has(5)))]];}
        catch{return [];}
      });
      const actual=importPlan.added.map(x=>[x.date,x.desc,x.cents]);
      return { exact:JSON.stringify(expected)===JSON.stringify(actual), hasRow37:rows.some(row=>row.line===37),
        count:actual.length, cents:importPlan.added.reduce((sum,row)=>sum+row.cents,0), errors:importPlan.errors.length,
        noWrite:s.entries.length===0 };
    });
    assert(preview.exact&&preview.hasRow37&&preview.count===31&&preview.cents===47686&&preview.errors===0&&preview.noWrite);
    phase='Ausdrückliche Bestätigung und gespeicherter Bestand';
    await page.locator('#importConfirm').click();
    await page.locator('dialog[open]').last().getByRole('button',{name:'Abbrechen'}).click();
    assert.equal(await page.evaluate(()=>s.entries.length),0);
    await page.locator('#importConfirm').click();
    const forward=()=>page.locator('dialog[open]').last().locator('.pf-dialog-actions button:not(.pf-cancel)').first().click();
    await forward();
    await page.locator('dialog[open]').last().getByText(/Sicherheitskopie in Dateien/).waitFor();
    assert.equal(await page.evaluate(()=>s.entries.length),0);
    await forward();
    await page.waitForFunction(()=>s.entries.length===31);
    assert(await page.evaluate(async()=>{
      const entries=(await readState()).data.entries;
      return entries.length===31&&entries.reduce((sum,x)=>sum+x.cents,0)===47686&&entries.every(x=>
        x.kind==='Ausgabe'&&x.cat==='Mobilität'&&x.company==='Lokale Prüfzuordnung');
    }));
    await page.locator('dialog[open]').last().getByRole('button',{name:'OK'}).click();
    phase='Duplikate und lokale Verarbeitung';
    await pick();
    assert(await page.evaluate(()=>importPlan.dupes===31&&importPlan.added.length===0&&importPlan.errors.length===0));
    assert.equal(network.length,0);
    console.log('PASS '+checkName+' Blattwahl, Kopfzeile, A/B/F, 31 Ausgaben, 47.686 Cent, Auslassungen, Bestätigung, Dubletten und lokale Verarbeitung',engine);
  } catch {
    console.error('FAIL '+checkName+' '+phase+' '+engine+' (Dateiinhalte lokal zurückgehalten)');
    process.exitCode=1;
  } finally {await browser.close();}
})().catch(()=>{console.error('FAIL XLSX-ORIGINAL Lokale Prüfumgebung oder Eingabepfad ungültig.');process.exitCode=1;});
