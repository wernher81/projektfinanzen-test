'use strict';

const pfBootErrors = [];
window.addEventListener('error', event => {
 if (document.readyState === 'loading' && (event instanceof ErrorEvent || event.target?.tagName==='SCRIPT'||event.target?.rel==='stylesheet')) {
  pfBootErrors.push(event.message || event.target?.src || event.target?.href || 'Programmdatei');
 }
}, true);
