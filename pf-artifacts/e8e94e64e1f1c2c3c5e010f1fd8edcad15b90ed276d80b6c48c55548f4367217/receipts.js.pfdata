'use strict';
// Belege verkleinern (ab 0.8.14). Bilder werden auf lange Kante 2000 px und JPEG 0,8 gebracht,
// aber nur, wenn das Ergebnis spürbar kleiner ist. PDFs und alles Unlesbare bleiben unverändert.
const RECEIPT_MAX_EDGE = 2000, RECEIPT_QUALITY = 0.8, RECEIPT_MIN_GAIN = 0.9;

function receiptBlob(data) {
  const m = /^data:([^;,]*);base64,(.*)$/s.exec(data);
  if (!m) return null;
  const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
  return new Blob([bytes], {type: m[1] || 'application/octet-stream'});
}

function receiptDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

// Liefert {name,data} mit verkleinertem Bild oder null, wenn das Original bleiben soll.
async function shrinkReceiptBlob(blob, name) {
  try {
    const ext = String(name).split('.').pop().toLowerCase();
    const isImage = /^image\/(jpeg|png|webp|heic|heif)$/i.test(blob.type) || ['jpg','jpeg','png','webp','heic','heif'].includes(ext);
    if (!isImage || typeof createImageBitmap !== 'function') return null;
    const bitmap = await createImageBitmap(blob, {imageOrientation: 'from-image'});
    const scale = Math.min(1, RECEIPT_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const out = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', RECEIPT_QUALITY));
    canvas.width = canvas.height = 0;
    if (!out || out.size >= blob.size * RECEIPT_MIN_GAIN) return null;
    return {name: String(name).replace(/\.[^.]*$/, '') + '.jpg', data: await receiptDataUrl(out), bytes: out.size};
  } catch { return null; }
}

// Neuer Beleg aus einer Datei: verkleinert, wenn möglich, sonst unverändert.
// Originaldaten verkleinerter Neu-Belege (nur im Speicher) für den Duplikatvergleich mit älteren, unverkleinerten Belegen.
const receiptOrigins = new WeakMap();
async function readReceiptFile(file) {
  const small = await shrinkReceiptBlob(file, file.name);
  if (small) {
    const result = {name: small.name, data: small.data};
    receiptOrigins.set(result, {name: file.name, data: await receiptDataUrl(file)});
    return result;
  }
  return {name: file.name, data: await receiptDataUrl(file)};
}

// Exakt gleiche Belege (Name und Inhalt) werden je Buchung bzw. Beleg nicht doppelt angehängt.
function mergeNewReceipts(existing, added) {
  const key = r => r.name + '\0' + r.data, seen = new Set(existing.map(key)), list = [...existing], skipped = [];
  for (const r of added) {
    const origin = receiptOrigins.get(r);
    if (seen.has(key(r)) || (origin && seen.has(key(origin)))) { skipped.push(r.name); continue; }
    seen.add(key(r)); list.push(r);
  }
  return {list, skipped};
}
function duplicateReceiptNotice(skipped) {
  return skipped.length ? (skipped.length === 1 ? skipped[0] + ' ist bereits vorhanden und wurde nicht noch einmal hinzugefügt.'
    : skipped.length + ' Belege (' + skipped.join(', ') + ') sind bereits vorhanden und wurden nicht noch einmal hinzugefügt.') : '';
}

const receiptBytes = r => Math.round(String(r.data).length * 0.75);
const megabytes = n => new Intl.NumberFormat('de-AT', {maximumFractionDigits: 1}).format(n / 1e6) + ' MB';

// Alle Belege des Bestands mit möglichem Ergebnis; ändert den Bestand nicht.
async function planReceiptShrink(state) {
  const items = [];
  const scan = async (owner, label, kind) => {
    const list = Array.isArray(owner.receipts) ? owner.receipts : owner.receipt ? [owner.receipt] : [];
    for (let i = 0; i < list.length; i++) {
      const r = list[i], blob = receiptBlob(r.data);
      if (!blob) continue;
      const small = await shrinkReceiptBlob(blob, r.name);
      if (small) items.push({owner: owner.id, kind, index: i, legacy: !Array.isArray(owner.receipts), label, before: receiptBytes(r), after: small.bytes, name: r.name, next: {...r, name: small.name, data: small.data}});
    }
  };
  for (const x of state.entries) await scan(x, `${x.date||''} ${x.desc||''}`.trim(), 'entries');
  for (const d of state.documents || []) await scan(d, d.title || 'Dokument', 'documents');
  return items;
}

function applyReceiptShrink(state, items) {
  const next = structuredClone(state);
  for (const it of items) {
    const owner = next[it.kind].find(x => x.id === it.owner);
    if (!owner) throw Error('Buchung nicht mehr vorhanden. Bitte erneut starten.');
    if (it.legacy) owner.receipt = it.next; else owner.receipts[it.index] = it.next;
  }
  return next;
}

async function openReceiptShrink() {
  const old = structuredClone(s), stamp = JSON.stringify(old);
  const status = el('p', 'Belege werden geprüft …');
  const d = el('dialog'); d.className = 'receipt-dialog receipt-shrink-dialog';
  d.append(el('h2', 'Belege verkleinern'), status); dialogCloseX(d);
  d.addEventListener('close', () => d.remove(), {once: true});
  document.body.append(d); openDialog(d);
  let items;
  try { items = await planReceiptShrink(old); }
  catch (e) { status.textContent = 'Prüfung fehlgeschlagen: ' + e.message; return; }
  if (!items.length) { status.textContent = 'Keine Belege gefunden, die sich nennenswert verkleinern lassen.'; return; }
  const chosen = new Set(items.map((_, i) => i));
  const draw = () => {
    d.replaceChildren(el('h2', 'Belege verkleinern'));
    const sel = items.filter((_, i) => chosen.has(i));
    d.append(el('p', `${sel.length} von ${items.length} Belegen: ${megabytes(sel.reduce((n, x) => n + x.before, 0))} → ${megabytes(sel.reduce((n, x) => n + x.after, 0))}. Vor der Änderung wird eine geschützte interne Sicherung mit allen Originalen angelegt; sie wird nie automatisch gelöscht.`));
    items.forEach((it, i) => {
      const line = el('div', undefined, 'receipt-item receipt-shrink-item');
      const box = document.createElement('input'); box.type = 'checkbox'; box.checked = chosen.has(i);
      box.setAttribute('aria-label', 'Beleg verkleinern: ' + it.name);
      box.onchange = () => { box.checked ? chosen.add(i) : chosen.delete(i); draw(); };
      const text = el('span', `${it.label} · ${it.name}: ${megabytes(it.before)} → ${megabytes(it.after)}`);
      const view = el('button', 'Vorschau'); view.type = 'button';
      view.onclick = () => { d.close(); showReceipt(it.next, () => { document.body.append(d); openDialog(d); }); };
      line.append(box, text, view); d.append(line);
    });
    const go = el('button', 'Ausgewählte verkleinern'); go.type = 'button'; go.className = 'receipt-shrink-go'; go.disabled = !sel.length;
    go.onclick = async () => {
      const covered = await backupCurrent();
      if (!await pfConfirm(`${pfCount(sel.length,'Beleg','Belege')} verkleinern?${covered ? '' : ' Es gibt keine aktuelle externe Sicherung; die interne Sicherung mit den Originalen wird trotzdem angelegt.'}`)) return;
      go.disabled = true;
      try {
        if (JSON.stringify(s) !== stamp) throw Error('Daten inzwischen geändert. Bitte erneut starten.');
        const next = applyReceiptShrink(old, sel);
        backupValidate(next);
        await replaceState(next, old, 'beforeReceiptShrink');
        d.close(); await refreshInternalBackups(); render?.('all');
        pfAlert(`${pfCount(sel.length,'Beleg','Belege')} verkleinert. Die Originale liegen in der geschützten Sicherung „Vor Beleg-Verkleinerung“.`);
      } catch (e) { go.disabled = false; pfAlert('Verkleinern fehlgeschlagen. Bestand unverändert. ' + e.message); }
    };
    d.append(go); dialogCloseX(d);
  };
  draw();
}

async function refreshStorageInfo() {
  const out = document.getElementById('storageInfo');
  if (!out) return;
  try {
    const persisted = await navigator.storage?.persisted?.();
    const est = await navigator.storage?.estimate?.();
    out.textContent = (est ? `Belegt: ${megabytes(est.usage || 0)}${est.quota ? ' von ca. ' + megabytes(est.quota) : ''}. ` : '') +
      (persisted === undefined ? '' : persisted ? 'Dauerhafter Speicher: ja.' : 'Dauerhafter Speicher: nicht zugesagt.');
  } catch { out.textContent = ''; }
}
document.addEventListener('pf-state-ready', async () => {
  try { if (navigator.storage?.persist && !await navigator.storage.persisted()) await navigator.storage.persist(); } catch {}
  refreshStorageInfo();
}, {once: true});
document.getElementById('receiptShrink')?.addEventListener('click', () => openReceiptShrink());

/* 0.8.23/0.8.24: PDF-Belege seitenbreit anzeigen, mit Zoom (Knöpfe, Doppeltippen); Ausweichlösung: eingebetteter Rahmen */
async function renderPdfPages(bytes,box){
  const pdfjs=await import('./vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='./vendor/pdfjs/pdf.worker.min.mjs';
  const doc=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false}).promise;
  let stopped=false,zoom=1,job=0,bar=null;
  const steps=[1,1.5,2,3,4];
  const stop=()=>{stopped=true;doc.destroy().catch(()=>{})};
  const pages=Math.min(doc.numPages,30);
  const fitWidth=()=>box.clientWidth||Math.max(240,Math.min(window.innerWidth*.94,720)-40);
  const draw=async(first)=>{
    const mine=++job,ratio=Math.min(window.devicePixelRatio||1,2),cssWidth=fitWidth();
    const scrollRatio=box.scrollWidth?box.scrollLeft/box.scrollWidth:0;
    for(let i=1;i<=pages&&!stopped&&mine===job;i++){
      const page=await doc.getPage(i),base=page.getViewport({scale:1});
      let scale=cssWidth*zoom/base.width*ratio;
      const maxSide=4096;if(base.width*scale>maxSide)scale=maxSide/base.width;
      const viewport=page.getViewport({scale});
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      canvas.className='pf-pdf-page';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Seite '+i+' von '+doc.numPages);
      canvas.style.width=Math.round(cssWidth*zoom)+'px';
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      if(stopped||mine!==job)return;
      const old=box.querySelectorAll('canvas')[i-1];
      if(old)old.replaceWith(canvas);else box.append(canvas);
    }
    if(first&&mine===job){
      if(doc.numPages>pages)box.append(el('p','Es werden die ersten '+pages+' von '+doc.numPages+' Seiten angezeigt. Die ganze Datei öffnest du mit „Teilen / Öffnen“.'));
      if(!box.querySelector('canvas'))throw Error('keine Seite');
    }
    box.scrollLeft=scrollRatio*box.scrollWidth;
  };
  const setZoom=z=>{
    zoom=Math.max(steps[0],Math.min(steps[steps.length-1],z));
    if(bar){bar.label.textContent=Math.round(zoom*100)+' %';bar.minus.disabled=zoom<=steps[0];bar.plus.disabled=zoom>=steps[steps.length-1]}
    box.classList.toggle('pf-zoomed',zoom>1);
    return draw(false).catch(()=>{});
  };
  const next=dir=>{const i=steps.findIndex(s=>Math.abs(s-zoom)<.01);return steps[Math.max(0,Math.min(steps.length-1,(i<0?0:i)+dir))]};
  try{
    await draw(true);
    const mk=(text,label,fn)=>{const b=el('button',text,'pf-pdf-zoom-btn');b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b};
    const minus=mk('−','Verkleinern',()=>setZoom(next(-1))),plus=mk('+','Vergrößern',()=>setZoom(next(1)));
    const label=mk('100 %','Auf Seitenbreite zurücksetzen',()=>setZoom(1));
    bar=el('div',undefined,'pf-pdf-zoom');bar.setAttribute('role','group');bar.setAttribute('aria-label','Zoom');bar.append(minus,label,plus);
    bar.minus=minus;bar.plus=plus;bar.label=label;minus.disabled=true;
    box.before(bar);
    let last=0;box.addEventListener('click',()=>{const now=Date.now();if(now-last<350){setZoom(zoom>1?1:2);last=0}else last=now});
  }catch(e){stop();bar?.remove();throw e}
  return stop;
}
