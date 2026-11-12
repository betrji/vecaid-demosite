(()=>{
  const net=document.querySelector('#network'),low=matchMedia('(prefers-reduced-motion: reduce)'),mouse=matchMedia('(hover:hover) and (pointer:fine)');
  let ticket=0,x=0,y=0;
  net.addEventListener('pointermove',e=>{
    if(!mouse.matches||low.matches||e.pointerType==='touch')return;
    x=e.clientX;y=e.clientY;if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;const r=net.getBoundingClientRect();net.style.setProperty('--lx',(x-r.left)+'px');net.style.setProperty('--ly',(y-r.top)+'px');net.setAttribute('data-lit','')});
  },{passive:true});
  const release=()=>{cancelAnimationFrame(ticket);ticket=0;net.removeAttribute('data-lit')};net.addEventListener('pointerleave',release);addEventListener('blur',release);
  if(!('IntersectionObserver' in window)||low.matches)return;
  const seen=new Set(),tracked=new WeakSet(),io=new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;io.unobserve(e.target);const key=e.target.dataset.opticKey;if(!seen.has(key)){seen.add(key);e.target.classList.add('v-reveal')}}});
  function watch(){document.querySelectorAll('.transcript,.brief-card').forEach(el=>{if(tracked.has(el)||el.closest('[hidden]'))return;tracked.add(el);el.dataset.opticKey=el.querySelector('h2,h3')?.textContent||'panel';if(el.getBoundingClientRect().top>=innerHeight)io.observe(el);});}
  new MutationObserver(watch).observe(document.querySelector('#brief'),{childList:true,attributes:true,attributeFilter:['hidden']});watch();
})();
