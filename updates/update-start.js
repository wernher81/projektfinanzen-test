'use strict';

const pfBootErrors = [];
window.addEventListener('error', event => {
 if (document.readyState === 'loading' && (event instanceof ErrorEvent || /^(SCRIPT|LINK)$/.test(event.target?.tagName))) {
  pfBootErrors.push(event.message || event.target?.src || event.target?.href || 'Programmdatei');
 }
}, true);
