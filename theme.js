(()=>{
 const key='pftest-theme', root=document.documentElement, select=document.getElementById('themeChoice'), media=matchMedia('(prefers-color-scheme: dark)');
 let mode='system';try{const saved=localStorage.getItem(key);if(['system','light','dark'].includes(saved))mode=saved}catch(e){}
 function apply(){if(mode==='system')root.removeAttribute('data-theme');else root.dataset.theme=mode;select.value=mode;document.querySelector('meta[name="theme-color"]').content=(mode==='dark'||(mode==='system'&&media.matches))?'#081210':'#08794e';}
 select.addEventListener('change',()=>{mode=select.value;try{localStorage.setItem(key,mode)}catch(e){}apply()});
 if(media.addEventListener)media.addEventListener('change',apply);else media.addListener(apply);apply();
})();
