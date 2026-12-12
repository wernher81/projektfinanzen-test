const playwright=require('playwright');
for(const engine of [playwright.chromium,playwright.webkit]){
 const launch=engine.launch.bind(engine);
 engine.launch=async (...args)=>{
  const browser=await launch(...args), make=browser.newContext.bind(browser);
  browser.newContext=async (...options)=>{
   const context=await make(...options);
   await context.addInitScript(()=>{
    if(!['http:','https:'].includes(location.protocol))return;
    if(localStorage.getItem('pfMoreFavorites')===null)localStorage.setItem('pfMoreFavorites','[]');
    if(localStorage.getItem('pfMoreFavoritesDemo')===null)localStorage.setItem('pfMoreFavoritesDemo','[]');
    document.addEventListener('click',event=>{
     if(event.target.closest('nav [data-page="settings"]'))document.querySelectorAll('#moreMenu .moreGroup').forEach(group=>group.open=true);
    });
   });
   return context;
  };
  return browser;
 };
}
for(const engine of [playwright.chromium,playwright.webkit]){
 const launch=engine.launch.bind(engine);
 engine.launch=async(...args)=>{
  const browser=await launch(...args), make=browser.newContext.bind(browser);
  browser.newContext=async(...options)=>{
   const context=await make(...options);
   await context.addInitScript(()=>{
    document.addEventListener('DOMContentLoaded',()=>{
     const observer=new MutationObserver(records=>{
      for(const {target} of records)if(!target.hidden){
       const filters=target.querySelector('.pf-filter-disclosure');
       if(filters)filters.open=true;
      }
     });
     for(const id of ['overview','bookings']){
      const page=document.getElementById(id);
      if(!page)continue;
      observer.observe(page,{attributes:true,attributeFilter:['hidden']});
      if(!page.hidden){const filters=page.querySelector('.pf-filter-disclosure');if(filters)filters.open=true;}
     }
    });
   });
   return context;
  };
  return browser;
 };
}
for(const engine of [playwright.chromium,playwright.webkit]){
 const launch=engine.launch.bind(engine);
 engine.launch=async(...args)=>{
  const browser=await launch(...args), make=browser.newContext.bind(browser);
  browser.newContext=async(...options)=>{
   const context=await make(...options);
   await context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
    for(const id of ['reportYear','themeChoice']){
     const wrapper=document.getElementById(id)?.closest('div[hidden]');
     if(wrapper)wrapper.hidden=false;
    }
    const report=document.getElementById('reportMoreFilters');if(report)report.open=true;
   }));
   return context;
  };
  return browser;
 };
}
const launch=playwright.chromium.launch.bind(playwright.chromium);
playwright.chromium.launch=async(...args)=>{
 const browser=await launch(...args), make=browser.newContext.bind(browser);
 browser.newContext=async(...options)=>{
  const context=await make(...options);
  await context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
   document.addEventListener('pf-more-open',()=>{
    queueMicrotask(()=>{const dialog=document.getElementById('unreadNotice');if(dialog?.open)dialog.close();});
   });
   const notice=document.getElementById('unreadNotice');
   if(notice)new MutationObserver(()=>{if(notice.open)notice.close();}).observe(notice,{attributes:true,attributeFilter:['open']});
  }));
  return context;
 };
 return browser;
};
