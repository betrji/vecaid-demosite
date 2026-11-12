// Theme is a device preference, independent of any founder decision or waitlist data.
(()=>{
 const root=document.documentElement, key='vecaid:appearance', control=document.querySelector('[data-appearance-switch]');
 if(!control)return;
 function apply(choice){
   const theme=choice==='light'?'light':'dark',other=theme==='dark'?'light':'dark';
   root.dataset.theme=theme;root.style.colorScheme=theme;
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#0c0d10':'#f5f5fa');
   control.setAttribute('aria-label','Switch to '+other+' mode');
   control.title='Switch to '+other+' mode';control.querySelector('span').textContent=(other==='light'?'Light':'Dark')+' mode';
 }
 apply(root.dataset.theme);
 control.onclick=()=>{const next=root.dataset.theme==='light'?'dark':'light';apply(next);try{localStorage.setItem(key,next)}catch{/* available for this page only */}};
 addEventListener('storage',e=>{if(e.key===key||e.key===null)apply(e.newValue)});
 addEventListener('pageshow',e=>{if(e.persisted){try{apply(localStorage.getItem(key))}catch{}}});
})();
