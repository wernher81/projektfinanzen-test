(()=>{
 const root=document.documentElement, select=document.getElementById('themeChoice'), media=matchMedia('(prefers-color-scheme: dark)');
 const palette=document.getElementById('paletteChoice'), paletteKey=RELEASE_PROFILE.settingsPrefix+'palette';
 const font=document.getElementById('fontChoice'),fontKey=RELEASE_PROFILE.settingsPrefix+'font-size';
 const preferences=readDisplayPreferences();
 select.value=preferences.theme;
 palette.value=preferences.palette;
 font.value=preferences.font;
 function apply(){
  paintDisplayPreferences(preferences);
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--bg').trim();
 }
 for(const [field,input,key] of [['theme',select,RELEASE_PROFILE.theme],['palette',palette,paletteKey],['font',font,fontKey]]){
  input.addEventListener('change',()=>{
   preferences[field]=input.value;
   try{localStorage.setItem(key,input.value)}catch{}
   apply();
  });
 }
 if(media.addEventListener)media.addEventListener('change',apply);else media.addListener(apply);apply();
 const paths={openMessages:'M4 4h16v12H9l-5 4z',openFeedback:'M3 5h18v14H3z M3 5l9 8 9-8',openInstallGuide:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',shareApp:'M12 16V3m-5 5 5-5 5 5M7 11H4v10h16V11h-3',openQuickGuide:'M4 4h7v16H4z M13 4h7v16h-7z',openDemo:'M7 4v16l13-8z',openWelcome:'M3 11 12 3l9 8M6 10v11h12V10',openReports:'M4 20V10m8 10V4m8 16v-7',recManage:'M4 9a8 8 0 0 1 14-4l2 3m0-5v5h-5M20 15a8 8 0 0 1-14 4l-2-3m0 5v-5h5',checkUpdate:'M12 3v12m-5-5 5 5 5-5M4 20h16',manageCategories:'M3 4h10l8 8-9 9-9-9z M7 8h.1'};
 for(const [id,path] of Object.entries(paths)){const b=document.getElementById(id);if(b)b.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`)}
})();
