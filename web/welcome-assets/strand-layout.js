(()=>{
 const host=document.getElementById('strand-layer'), mode=document.getElementById('ribbon-motion');if(!host||!window.VecaidStrand)return;
 const page=host.dataset.layout, q=s=>document.querySelector(s);
 // Small bounded variations between visits, with protected lanes for text/controls.
 const drift=(Math.random()-.5)*.042;
 const points=({width:w,height:h,mobile})=>{
  if(page==='entry')return mobile?[[.58,-.16,.7],[.75,.015,.82],[.85,.18,1.18],[.48,.31,1.02],[.70,.43,.57],[1.10,.56,.89],[1.16,.79,.67],[1.03,.93,.6],[.70,1.18,1]]:[[.60,-.18,.85],[.71,.03,.5],[.94,.18,1.1],[.74+drift,.37,1.3],[.83,.52,.65],[1.05,.63,.9],[.88,.79,1.18],[.54,.95,.75],[.34,1.22,1.15]];
  const root=host.getBoundingClientRect(), target=q(page==='lab'?'#case-overview':'.heading'), r=target.getBoundingClientRect();
  const top=r.top-root.top, bot=r.bottom-root.top, ch=bot-top;
  const pts=[],p=(x,y,m)=>pts.push([x,y/h,m]);
  if(page==='lab' && top>140){
   p(.71,-Math.max(120,h*.08),.75);p(.85,32,.62);p(1.018+drift,top*.36,1.08);p(.955+drift,top*.69,.66);
  }else{p(1.07,-Math.max(95,h*.06),.65);p(.965,top-32,.8)}
  const right=(r.right-root.left)/w;
  if(page==='tools'){p(right-.04,top+ch*.03,.82);p(right-(mobile?.12:.18)+drift,top+ch*.22,1.1);p(right-(mobile?.06:.09),top+ch*.49,.46);p(right-(mobile?.12:.195),top+ch*.68,1.05);p(right+.035,bot+8,.75);}else{p(right-(mobile?.032:.055),top+ch*.06,.64);
  p(right-(mobile?.143:.205)+drift,top+ch*.32,1.13);
  p(right-(mobile?.14:.13)+drift,top+ch*.65,.66);
  p(right+(mobile?.033:.014),bot+8,1.02);}
  const remaining=Math.max(100,h-bot);
  p(.94,bot+remaining*.21,.82);p(page==='tools'?.65:.57,bot+remaining*.4,.67);
  p(page==='tools'?.27:.19,bot+remaining*.59,1.02);
  p(page==='tools'?.25:.027,bot+remaining*.75,.79);
  p(page==='tools'?.40:.12,bot+remaining*.92,1.02);p(.49,h+Math.max(125,h*.1),.82);return pts;
 };
 const widthScale=1.25;
 const companion=(kind)=>({width:w,height:h,mobile})=>{
  const r=q(page==='lab'?'#case-overview':'.heading').getBoundingClientRect(),root=host.getBoundingClientRect();
  const t=r.top-root.top,b=r.bottom-root.top,ch=b-t,remaining=Math.max(140,h-b),left=(r.left-root.left)/w;
  // Recede behind panels rather than traversing the heading, inputs, or tool navigation.
  const pts=kind==='amber'?
  [[-.08,-125,.72],[page==='tools'?left-.045:.035,t*.14,.82],[page==='tools'?left-.036:(mobile?-.01:.092),t*.46,1.25],[page==='tools'?left-.072:-.024,t*.82,.46],[left-.06,t+ch*.31,.72],[left-.054,b-.03*ch,.84],[left+.14,b+.16*remaining,.68],[.31,b+.41*remaining,1.15],[.58,b+.60*remaining,.4],[.95,b+.84*remaining,.97],[1.04,h+145,.7]]:
  [[1.1,-110,.75],[1.015,t*.24,.55],[(mobile?.95:.91)+drift*.4,t*.7,1.18],[(mobile?.975:.89),t+ch*.02,.75],[(mobile?.91:.79),t+ch*.45,.85],[.88,t+ch*.82,.48],[1.016,b+18,1.28],[.89,b+.18*remaining,.70],[.74,b+.42*remaining,.5],[.21,b+.72*remaining,1.2],[.06,b+.91*remaining,.7],[-.11,h+145,1]];
  return pts.map(([x,y,m])=>[x,y/h,m]);
 };
 const layers=[
  {points:companion('amber'),width:34*widthScale,mobileWidth:17*widthScale,thickness:widthScale,finish:'amber',opacity:.62,offset:.54,speed:23},
  {points,width:66*widthScale,mobileWidth:32*widthScale,thickness:widthScale,opacity:.78,speed:32},
  {points:companion('pearl'),width:17*widthScale,mobileWidth:9*widthScale,thickness:widthScale,finish:'pearl',opacity:.68,offset:.82,speed:38}
 ];
 const strand=window.VecaidStrand.mount(host,{layers,textureUrl:'/welcome-assets/prism-strip.webp'});
 let on=true;strand.setMotion(on);function show(){if(!mode)return;mode.hidden=false;mode.textContent=on?'Pause motion':'Play motion';mode.setAttribute('aria-label',on?'Pause ribbon motion':'Play ribbon motion')}
 show();if(mode)mode.addEventListener('click',()=>{on=!on;strand.setMotion(on);show()});
 let ticket=0;const refresh=()=>{if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;strand.refresh()})};
 if(window.ResizeObserver){const ro=new ResizeObserver(refresh);for(const s of ['.founder-opening','#case-overview','.studio-tools .heading','body']){const el=q(s);if(el)ro.observe(el)}}
 addEventListener('hashchange',refresh);document.fonts?.ready.then(refresh);
})();
