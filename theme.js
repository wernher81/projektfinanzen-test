(()=>{
 const key=RELEASE_PROFILE.theme, root=document.documentElement, select=document.getElementById('themeChoice'), media=matchMedia('(prefers-color-scheme: dark)');
 const palette=document.getElementById('paletteChoice'), paletteKey=(RELEASE_PROFILE.settingsPrefix+'palette'); let mode=FIRST_RUN_DISPLAY.theme;try{const saved=localStorage.getItem(key);if(['system','light','dark'].includes(saved))mode=saved}catch(e){}
 palette.value=FIRST_RUN_DISPLAY.palette;try{const saved=localStorage.getItem(paletteKey);if([...palette.options].some(o=>o.value===saved))palette.value=saved}catch(e){}
 palette.addEventListener('change',()=>{try{localStorage.setItem(paletteKey,palette.value)}catch(e){}apply()});
 function apply(){root.dataset.palette=palette.value;if(mode==='system')root.removeAttribute('data-theme');else root.dataset.theme=mode;select.value=mode;document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--bg').trim();}
 select.addEventListener('change',()=>{mode=select.value;try{localStorage.setItem(key,mode)}catch(e){}apply()});
 if(media.addEventListener)media.addEventListener('change',apply);else media.addListener(apply);apply();
 const paths={openMessages:'M4 4h16v12H9l-5 4z',openFeedback:'M3 5h18v14H3z M3 5l9 8 9-8',openInstallGuide:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',shareApp:'M12 16V3m-5 5 5-5 5 5M7 11H4v10h16V11h-3',openQuickGuide:'M4 4h7v16H4z M13 4h7v16h-7z',openReports:'M4 20V10m8 10V4m8 16v-7',recManage:'M4 9a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 15a8 8 0 0 1-14 4l-2-3m0 5v-5h5',checkUpdate:'M12 3v12m-5-5 5 5 5-5M4 20h16',manageCategories:'M3 4h10l8 8-9 9-9-9z M7 8h.1'};
 for(const [id,path] of Object.entries(paths)){const b=document.getElementById(id);if(b)b.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`)}
})();

(()=>{const el=document.getElementById('fontChoice');if(!el)return;const key=(RELEASE_PROFILE.settingsPrefix+'font-size');el.value=FIRST_RUN_DISPLAY.font;try{const saved=localStorage.getItem(key);if(['normal','large','xl'].includes(saved))el.value=saved}catch(e){}function apply(){document.documentElement.dataset.font=el.value}el.addEventListener('change',()=>{try{localStorage.setItem(key,el.value)}catch(e){}apply()});apply()})();
