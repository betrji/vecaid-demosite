// Enhancement only: content renders at full opacity without JavaScript or motion.
(()=>{
 const main=document.querySelector('main'), content=document.querySelector('#content');
 if(!main||!content)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover:hover) and (pointer:fine)');
 const keys=new WeakMap(),seen=new Set(),pending=new Set();
 let observer=null,scanFrame=0,hovered=null,moveFrame=0,clientX=0,clientY=0;
 function stopGlow(){cancelAnimationFrame(moveFrame);moveFrame=0;if(hovered)hovered.removeAttribute('data-cursor-lit');hovered=null;}
 function clear(){observer?.disconnect();observer=null;pending.clear();stopGlow();}
 function scan(){
   scanFrame=0;
   if(!observer)return;
   for(const el of pending)if(!el.isConnected){observer.unobserve(el);pending.delete(el)}
   const tab=document.querySelector('.nav.active')?.dataset.nav||document.querySelector('.tab.active')?.dataset.tab||'default';
   const company=document.querySelector('#companyname')?.textContent||'';
   const items=main.querySelectorAll('.swarm-teaser,.sample-picker,main>.company,#content .card,#content .hero,#content .swarm-banner,#content .swarm-report');
   items.forEach((el,i)=>{
     if(el.parentElement?.closest('.card,.swarm-report,.hero')) return;
     const key=content.contains(el)?[company,tab,i].join('|'):'intro|'+i;
     if(seen.has(key)||pending.has(el))return;
     const r=el.getBoundingClientRect();
     if(r.top<window.innerHeight&&r.bottom>0){seen.add(key);return;}
     keys.set(el,key);pending.add(el);observer.observe(el);
   });
 }
 function setup(){clear();if(reduce.matches||!('IntersectionObserver' in window))return;
   observer=new IntersectionObserver(entries=>{
     for(const {isIntersecting,target:el} of entries){
       if(!isIntersecting||!el.isConnected||!pending.has(el))continue;
       pending.delete(el);observer.unobserve(el);
       const key=keys.get(el);if(seen.has(key))continue;seen.add(key);
       if(!el.matches(':focus-within'))el.classList.add('v-in-view');
     }
   },{threshold:0});scan();
 }
 main.addEventListener('animationend',e=>{if(e.animationName==='v-enter')e.target.classList.remove('v-in-view')});
 main.addEventListener('focusin',e=>e.target.closest('.v-in-view')?.classList.remove('v-in-view'));
 const changes=new MutationObserver(()=>{if(observer&&!scanFrame)scanFrame=requestAnimationFrame(scan);});
 changes.observe(content,{childList:true});
 function drawGlow(){
   moveFrame=0;if(!hovered||!hovered.isConnected)return;
   const r=hovered.getBoundingClientRect();
   hovered.style.setProperty('--v-light-x',(clientX-r.left)+'px');hovered.style.setProperty('--v-light-y',(clientY-r.top)+'px');
   hovered.setAttribute('data-cursor-lit','');
 }
 main.addEventListener('pointermove',e=>{
   if(!fine.matches||reduce.matches||e.pointerType==='touch'){stopGlow();return;}
   const panel=e.target.closest('.swarm-world,.map');
   if(hovered!==panel){stopGlow();hovered=panel;}
   if(!hovered)return;clientX=e.clientX;clientY=e.clientY;if(!moveFrame)moveFrame=requestAnimationFrame(drawGlow);
 },{passive:true});
 main.addEventListener('pointerleave',stopGlow);window.addEventListener('blur',stopGlow);
 reduce.addEventListener('change',setup);fine.addEventListener('change',stopGlow);setup();
})();
