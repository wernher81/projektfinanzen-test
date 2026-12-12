// Runs before styles and before any content is painted. Reading never changes saved settings.
const DISPLAY_VALUES = Object.freeze({
 theme: ['system','light','dark'],
 palette: ['emerald','blue','copper','violet','aurora','nordic','neon','prism'],
 font: ['normal','large','xl']
});
function readDisplayPreferences(){
 const keys={theme:RELEASE_PROFILE.theme,palette:RELEASE_PROFILE.settingsPrefix+'palette',
  font:RELEASE_PROFILE.settingsPrefix+'font-size'};
 return Object.fromEntries(Object.entries(keys).map(([field,key])=>{
  let value;
  try{value=localStorage.getItem(key);}catch{}
  return [field,DISPLAY_VALUES[field].includes(value)?value:FIRST_RUN_DISPLAY[field]];
 }));
}
function paintDisplayPreferences({theme,palette,font}){
 const root=document.documentElement;
 root.dataset.palette=palette;
 root.dataset.font=font;
 if(theme==='system')root.removeAttribute('data-theme');
 else root.dataset.theme=theme;
}
paintDisplayPreferences(readDisplayPreferences());
