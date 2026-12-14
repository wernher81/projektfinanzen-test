const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');
const engine = process.env.PF_ENGINE || 'Chromium';
const base = process.env.PF_STAGE_URL || 'http://127.0.0.1:3824';
const negative = process.env.PF_NEGATIVE;

async function measure(page, scope) {
 return page.locator(scope).evaluate(node => {
  const box = el => {
   const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
   return { left:rect.left, top:rect.top, right:rect.right, bottom:rect.bottom, height:rect.height,
    center:rect.top + rect.height / 2, color:style.color, border:parseFloat(style.borderTopWidth),
    borderColor:style.borderTopColor, background:style.backgroundColor, font:style.fontSize,
    scroll:el.scrollWidth - el.clientWidth, hyphens:style.hyphens };
  };
  const cancel = node.querySelector('.pf-cancel');
  const primary = Array.from(node.querySelectorAll('button')).find(b => !b.hidden && b !== cancel);
  const probe = document.createElement('span');
  node.append(probe);
  probe.style.color = 'var(--accent)';
  const accent = getComputedStyle(probe).color;
  probe.style.color = 'var(--ink)';
  const ink = getComputedStyle(probe).color;
  probe.style.color = 'var(--pf-coral)';
  const coral = getComputedStyle(probe).color;
  probe.remove();
  return { cancel:box(cancel), primary:box(primary), accent, ink, coral };
 });
}

(async () => {
 const browser = engine === 'WebKit'
  ? await webkit.launch({ executablePath:process.env.WEBKIT_WRAPPER })
  : await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium', args:['--no-sandbox'] });
 try {
  for (const viewport of [{ width:320, height:568 }, { width:390, height:844 }, { width:1440, height:900 }]) {
   const context = await browser.newContext({ ...(viewport.width < 600 ? devices['iPhone SE'] : {}), viewport });
   try {
    const page = await context.newPage();
    await page.goto(base + '/after/');
    await page.waitForFunction(() => typeof s !== 'undefined' && s);
    if (await page.locator('#welcomeStart').isVisible()) await page.locator('#welcomeStart').click();
    await page.evaluate(async () => {
     backupSet({ ...backupSettings(), days:0, internalEnabled:false });
     await replaceState({ version:1, projects:[{ id:'p', name:'Synthetisches Projekt' }],
      entries:[{ id:'b', project:'p', kind:'Ausgabe', date:'2026-03-01', desc:'Synthetischer Beleg', cents:850 }] }, s);
     document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    });
    const palettes = await page.locator('#paletteChoice option').evaluateAll(options => options.map(o => o.value));
    const groups = [
     ['Buchung bearbeiten', () => page.evaluate(() => editEntry(s.entries[0])), '#booking .booking-actions'],
     ['Projekt anlegen', () => page.evaluate(() => { showPage('overview'); $('addProject').click(); }), '#newproject .booking-actions'],
     ['Projekt bearbeiten', () => page.evaluate(() => editProject('p')), 'dialog[open] .pf-dialog-actions'],
     ['Importvorschau', () => page.evaluate(() => openDialog($('importDialog'))), '#importDialog .pf-dialog-actions'],
     ['OCR-Vorschlag', () => page.evaluate(() => openDialog($('ocrDialog'))), '#ocrDialog .pf-dialog-actions'],
     ['Bestätigung', () => page.evaluate(() => { pfConfirm('Änderung bestätigen?'); }), 'dialog[open] .pf-dialog-actions'],
     ['Löschbestätigung', () => page.evaluate(() => { pfConfirm('Buchung löschen?'); }), 'dialog[open] .pf-dialog-actions']
    ];
    let checked = 0;
    for (const [name, open, selector] of groups) {
     await open();
     await page.locator(selector).waitFor();
     if (name === 'Projekt anlegen' && negative) {
      await page.addStyleTag({ content:negative === 'border'
       ? '#cancelProject{border:3px solid var(--accent)!important}'
       : '#cancelProject{order:2}' });
     }
     for (const palette of palettes) for (const theme of ['light', 'dark']) for (const font of ['normal', 'large', 'xl']) {
      await page.evaluate(mode => Object.assign(document.documentElement.dataset, mode), { palette, theme, font });
      const { cancel, primary, accent, ink, coral } = await measure(page, selector);
      const key = [engine, viewport.width, name, palette, theme, font].join('/');
      assert.equal(cancel.border, 0, key + ' Rahmen der Nebenaktion');
      assert.equal(cancel.color, ink, key + ' Textfarbe der Nebenaktion');
      assert.equal(primary.border, 1, key + ' Rahmen der Hauptaktion');
      assert.equal(primary.color, name === 'Löschbestätigung' ? coral : accent, key + ' Farbe der Hauptaktion');
      assert.equal(primary.borderColor, primary.color, key + ' Rahmenfarbe der Hauptaktion');
      assert.equal(cancel.background, 'rgba(0, 0, 0, 0)', key + ' Hintergrund der Nebenaktion');
      assert.equal(primary.background, 'rgba(0, 0, 0, 0)', key + ' Hintergrund der Hauptaktion');
      assert.equal(cancel.font, primary.font, key + ' Schriftgröße');
      assert(cancel.height >= 44 && primary.height >= 44, key + ' Touchfläche');
      assert(cancel.scroll <= 1 && primary.scroll <= 1, key + ' abgeschnittener Text');
      assert(cancel.hyphens === 'none' && primary.hyphens === 'none', key + ' Worttrennung');
      if (Math.abs(cancel.center - primary.center) <= 1) {
       assert(primary.left - cancel.right >= 8, key + ' horizontale Aktionsanordnung');
      } else {
       assert(primary.top - cancel.bottom >= 8, key + ' vertikale Aktionsanordnung');
      }
      checked++;
     }
     await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
     if (name === 'Buchung bearbeiten') await page.evaluate(() => $('cancel').click());
    }
    console.log('PASS ACT-01', engine, viewport.width, checked, 'Darstellungen von sieben Aktionspaaren');
   } finally { await context.close(); }
  }
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
