// A small, coupled flow field drives six SVG voices. Motion never changes the case data.
(() => {
  let serial = 0;
  const ns = 'http://www.w3.org/2000/svg';
  const palette = ['#79d8bb','#9ebcfc','#e6ad76','#d1a2e4','#e5d483','#83cdda'];
  function svg(tag, attrs={}, parent=null, label=null){
    const node=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
    if(label!==null)node.textContent=label;
    if(parent)parent.append(node);
    return node;
  }
  function mount(container, {voices=[],onSelect=()=>{},onEngage=()=>{}}={}){
    let compact=false, closed=false, state={}, nodes=new Map(), lines=new Map(), bodies=[], dims;
    let cross,signal,head,wake,echo,signalKey,signalSince=0,svgRoot,drag=null,skipClick=null,inView=true,frame=0,time=0,last=0,wave=null;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let motion=!media.matches, explicitMotion=false;
    const bound=(n,min,max)=>Math.max(min,Math.min(max,n));
    const num=n=>Math.round(n*10)/10;
    const moving=()=>motion&&inView&&!document.hidden&&!closed;
    const keyed=id=>bodies.find(n=>n.id===id);
    const uid='vn'+(++serial);
    const list=voices.slice(0,6).map((v,i)=>({...v,id:String(v.id),color:/^#[a-f\d]{3,8}$/i.test(v.color||'')?v.color:palette[i]}));
    const color = id => list.find(v=>v.id===id)?.color || '#cccbb7';
    const polar = (cx,cy,r,t) => [cx+Math.cos(t)*r,cy+Math.sin(t)*r];
    function draw(){
      if(closed)return;
      const narrow=compact, w=narrow?410:720,h=narrow?330:352, cx=w/2,cy=narrow?158:165;
      const places=narrow?[[111,54],[299,54],[338,158],[299,260],[111,260],[72,158]]:[[217,65],[503,65],[574,165],[500,265],[220,265],[146,165]];
      const rr=narrow?71:95, root=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'group','aria-describedby':'network-help-key','aria-label':'Interactive voice network. Select a voice to inspect, drag to pull its neighbors, or use Shift and arrow keys to nudge it.','class':'vn'});
      dims={w,h,cx,cy};drag=null;skipClick=null;wave=null;
      svgRoot=root;container.replaceChildren(root);nodes=new Map();lines=new Map();
      bodies=list.map((v,i)=>({id:v.id,i,x:places[i][0],y:places[i][1],hx:places[i][0],hy:places[i][1],tx:places[i][0],ty:places[i][1],vx:0,vy:0}));
      const defs=svg('defs',{},root);
      const optical=svg('linearGradient',{id:uid+'optic',x1:'0%',y1:'88%',x2:'88%',y2:'0%'},defs);
      for(const [off,tone] of [[0,'#fcf5d7'],[.11,'#ffb25c'],[.19,'#384025'],[.35,'#a994f8'],[.44,'#171b2d'],[.60,'#c4f1ee'],[.7,'#fdf3c1'],[.77,'#956129'],[.89,'#251c35'],[1,'#f7e9d4']])svg('stop',{offset:off,'stop-color':tone},optical);
      const glass=svg('radialGradient',{id:uid+'glass',cx:'.32',cy:'.15',r:'.90'},defs);
      for(const [off,tone] of [[0,'#66686a'],[.18,'#383638'],[.39,'#1c191e'],[.61,'#0c0c0f'],[.84,'#080809'],[1,'#393334']])svg('stop',{offset:off,'stop-color':tone},glass);
      const opticURL='url(#'+uid+'optic)', glassURL='url(#'+uid+'glass)';
      const grid=svg('pattern',{id:uid+'grid',width:20,height:20,patternUnits:'userSpaceOnUse'},defs);
      svg('circle',{cx:1,cy:1,r:.7,fill:'#dbd8c8',opacity:.22},grid);
      const haze=svg('radialGradient',{id:uid+'haze'},defs);
      svg('stop',{offset:0,'stop-color':'#d5c1aa','stop-opacity':.075},haze);svg('stop',{offset:1,'stop-color':'#d5c1aa','stop-opacity':0},haze);
      const tip=svg('marker',{id:uid+'tip',viewBox:'0 0 10 8',refX:8,refY:4,markerWidth:7,markerHeight:7,orient:'auto'},defs);
      svg('path',{d:'M1 1 L8 4 L1 7',fill:'none',stroke:'#ecebd8','stroke-width':1.5},tip);
      const base=svg('g',{'aria-hidden':true,'pointer-events':'none'},root);
      svg('rect',{width:w,height:h,fill:'url(#'+uid+'grid)'},base);
      svg('ellipse',{cx,cy,rx:narrow?150:235,ry:narrow?140:151,fill:'url(#'+uid+'haze)'},base);
      const l=narrow?14:18;
      for(const [x,y,dx,dy] of [[l,l,1,1],[w-l,l,-1,1],[l,h-l,1,-1],[w-l,h-l,-1,-1]])
        svg('path',{d:'M'+(x+dx*10)+' '+y+'H'+x+'v'+(dy*10),fill:'none',stroke:'#8b9c92','stroke-opacity':.55},base);
      for(const f of [.56,1,1.55]){
        svg('circle',{cx,cy,r:rr*f,fill:'none',stroke:'#c6baa9','stroke-opacity':f===1?.18:.095,'stroke-width':.75,'stroke-dasharray':f===1.55?'2 5':'none'},base);
      }
      for(let i=0;i<64;i++){
        const t=i*Math.PI/32, r=rr+2;
        const [x,y]=polar(cx,cy,r,t),[x2,y2]=polar(cx,cy,r+(i%8===0?8:i%4===0?5:2),t);
        svg('line',{x1:x,y1:y,x2,y2,stroke:'#c6bdad','stroke-opacity':i%8===0?.45:.21},base);
      }
      svg('path',{d:'M'+l+' '+cy+'H'+(w-l)+'M'+cx+' '+(l+4)+'V'+(h-l-4),stroke:'#9bb6a7','stroke-dasharray':'2 7','stroke-opacity':.16},base);
      const edges=svg('g',{'aria-hidden':true,'pointer-events':'none'},root);
      list.forEach((v,i)=>{
        const [x,y]=places[i],dx=x-cx,dy=y-cy;
        const bx=cx+dx*.64-dy*.12,by=cy+dy*.64+dx*.095;
        const d='M'+x+' '+y+' Q'+bx+' '+by+' '+cx+' '+cy;
        const g=svg('g',{'class':'vn-ray'},edges);g.style.setProperty('--v-tone',v.color);
        const film=svg('linearGradient',{id:uid+'film'+i,x1:'0%',y1:'100%',x2:'100%',y2:'0%'},defs);
        for(const [offset,tone] of [[0,v.color],[.32,'#ffdfac'],[.53,'#afc2de'],[.69,v.color],[1,'#f6eee6']])
          svg('stop',{offset,'stop-color':tone},film);
        svg('path',{class:'vn-film',fill:'url(#'+uid+'film'+i+')','fill-opacity':.21},g);
        svg('path',{d,'class':'vn-thread'},g);
        lines.set(v.id,g);bodies[i].paths=Array.from(g.children);
      });
      cross=svg('path',{fill:'none','class':'vn-cross','marker-end':'url(#'+uid+'tip)'},edges);
      // One courier, on the speaking voice's existing path. No inferred links.
      signal=svg('g',{class:'vn-signal','aria-hidden':true,'pointer-events':'none',display:'none'},edges);
      echo=svg('circle',{class:'vn-arrival',fill:'none',opacity:0},signal);
      wake=svg('path',{class:'vn-wake',fill:'none','stroke-linecap':'round'},signal);
      head=svg('g',{class:'vn-head'},signal);
      svg('circle',{r:7.2,class:'vn-signal-halo'},head);
      svg('circle',{r:3.8,class:'vn-signal-bead'},head);
      svg('circle',{r:1.8,fill:'#fffef5'},head);
      const center=svg('g',{'aria-hidden':true,transform:'translate('+cx+' '+cy+')'},root);
      // The decision core is a black optical lens edged by one closed glass ribbon.
      const rim='M-30 -6 C-30 -15 -21 -15 -16 -21 C-9 -33 -4 -27 3 -27 C11 -27 29 -18 30 -6 C34 4 24 17 17 20 C9 23 8 31 2 31 C-7 30 -7 19 -16 18 C-27 16 -33 10 -30 -6Z';
      svg('ellipse',{rx:38,ry:33,'class':'vn-hub-aura'},center);
      svg('circle',{r:20.8,fill:glassURL,stroke:'#817c72','stroke-width':.7},center);
      svg('path',{d:rim,fill:'none',stroke:'#030304','stroke-width':5.4,'stroke-linejoin':'round'},center);
      svg('path',{d:rim,fill:'none',stroke:opticURL,'stroke-width':3.8,'stroke-linejoin':'round'},center);
      svg('path',{d:rim,'class':'vn-rim-glint',fill:'none',pathLength:100},center);
      svg('path',{d:'M-12 -11C-7 -17 4 -18 10 -13',stroke:'#fffbeb','stroke-opacity':.35,'stroke-width':.75,fill:'none'},center);
      svg('path',{d:'M-9 -6H-5L0 3L5 -6H9L0 9Z',fill:'#eee9d8','fill-opacity':.95},center);
      svg('text',{y:46,'class':'vn-center-type','text-anchor':'middle'},center,'DECISION');
      const controls=svg('g',{},root);
      list.forEach((v,i)=>{
        const [x,y]=places[i], g=svg('g',{transform:'translate('+x+' '+y+')','class':'vn-unit',tabindex:0,role:'button','aria-label':'Inspect '+v.name,'aria-pressed':'false'},controls);
        g.style.setProperty('--v-tone',v.color);g.style.touchAction='none';g.style.userSelect='none';g.style.cursor='grab';
        g.setAttribute('data-voice',v.id);
        bodies[i].wave=svg('circle',{class:'vn-wave',r:21,fill:'none',stroke:v.color,'stroke-width':1.4,opacity:0,'pointer-events':'none'},g);
        svg('title',{},g,v.name);svg('rect',{x:narrow?-47:-65,y:-25,width:narrow?94:130,height:75,rx:12,fill:'transparent'},g);
        svg('circle',{r:26,'class':'vn-pulse'},g);svg('circle',{r:19,'class':'vn-ring'},g);svg('circle',{r:13.5,'class':'vn-core',fill:glassURL},g);
        svg('circle',{r:4.7,'class':'vn-orb'},g);
        svg('path',{d:'M-9 -6Q-5 -13 4 -10',stroke:opticURL,'stroke-width':1.7,'stroke-linecap':'round',fill:'none',opacity:.76},g);
        // Numeric call signs and direct labels keep the six colored voices distinguishable.
        svg('text',{x:18,y:-14,'class':'vn-index'},g,String(i+1).padStart(2,'0'));
        const name=String(v.short||v.name).trim(), limit=narrow?15:24, short=name.length>limit?name.slice(0,limit-1).trimEnd()+'…':name;
        svg('text',{y:36,'text-anchor':'middle','class':'vn-name'},g,short);
        g.addEventListener('pointerdown',e=>beginDrag(e,bodies[i],g));
        g.addEventListener('pointermove',moveDrag);
        g.addEventListener('pointerup',e=>endDrag(e,false));
        g.addEventListener('pointercancel',e=>endDrag(e,true));
        g.addEventListener('lostpointercapture',e=>endDrag(e,true));
        g.addEventListener('click',e=>{
          if(e.detail&&skipClick===v.id){skipClick=null;return}
          onSelect(v.id);
        });
        g.addEventListener('keydown',e=>{
          if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(v.id);return}
          if(e.shiftKey&&['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
            e.preventDefault();const b=bodies[i];onEngage();
            const dx=e.key==='ArrowLeft'?-27:e.key==='ArrowRight'?27:0,dy=e.key==='ArrowUp'?-27:e.key==='ArrowDown'?27:0;
            pull(b,b.x+dx,b.y+dy,!moving());render();return;
          }
          const arrows=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Home','End'];if(!arrows.includes(e.key))return;e.preventDefault();
          const ix=e.key==='Home'?0:e.key==='End'?list.length-1:(i+(arrows.indexOf(e.key)<2?-1:1)+list.length)%list.length;
          nodes.get(list[ix].id).focus();
        });nodes.set(v.id,g);
      });
      apply();sync();
    }
    function apply(){
      const {activeId,peerId,selectedId,kind}=state;
      for(const [id,g] of nodes){
        const active=id===activeId, peer=id===peerId, chosen=id===selectedId;
        g.classList.toggle('vn-live',active);g.classList.toggle('vn-peer',peer);g.classList.toggle('vn-selected',chosen);
        g.setAttribute('aria-pressed',chosen?'true':'false');
        lines.get(id).classList.toggle('vn-energized',active);
      }
      const show=!!(keyed(activeId)&&keyed(peerId)&&activeId!==peerId);
      cross.style.display=show?'':'none';
      const signature=JSON.stringify([state.eventKey??'',activeId,show?peerId:null,kind]);
      if(signature!==signalKey){signalKey=signature;signalSince=time}
      signal.setAttribute('display',keyed(activeId)?'inline':'none');
      signal.style.setProperty('--sender',color(activeId));
      signal.style.setProperty('--receiver',show?color(peerId):color(activeId));
      signal.dataset.to=show?'peer':'decision';
      if(show){cross.style.stroke=color(activeId);svgRoot.setAttribute('data-event',String(kind||''))}
      else svgRoot.removeAttribute('data-event');
      render();
    }
    // Stable home positions keep the cast readable; shared waves, with a phase delay along
    // the ring, supply the current. Only displacement from that current pulls neighbors.
    function integrate(dt){
      time+=dt;const {cx,cy}=dims, amp=(compact?.76:1)*(media.matches?.16:1), phase=time*(media.matches?.35:.67);
      for(const b of bodies){
        const phi=b.i*Math.PI/3,theta=Math.atan2(b.hy-cy,b.hx-cx);
        const travel=(16*Math.sin(phase-phi*.70)+5*Math.sin(phase*1.38-phi*1.05))*amp;
        const swell=(7*Math.sin(phase*.81-phi*1.15)+3*Math.cos(phase*1.25+phi))*amp;
        b.tx=b.hx-Math.sin(theta)*travel+Math.cos(theta)*swell;
        b.ty=b.hy+Math.cos(theta)*travel+Math.sin(theta)*swell;
      }
      for(const b of bodies){
        if(drag?.b===b)continue;
        let fx=17*(b.tx-b.x)-6.2*b.vx,fy=17*(b.ty-b.y)-6.2*b.vy;
        for(const other of bodies){
          if(other===b)continue;
          const separation=Math.min(Math.abs(b.i-other.i),bodies.length-Math.abs(b.i-other.i));
          const weight=separation===1?5.6:separation===2?1.25:.55;
          fx+=weight*((other.x-other.tx)-(b.x-b.tx));fy+=weight*((other.y-other.ty)-(b.y-b.ty));
          // Use a label-shaped neighborhood, not a circular force that lets labels collide.
          const rx=compact?80:101,ry=58,dx=(b.x-other.x)/rx,dy=(b.y-other.y)/ry,n=Math.hypot(dx,dy);
          if(n<1&&n>.001){fx+=dx/n*(1-n)*730;fy+=dy/n*(1-n)*730}
        }
        b.vx=bound(b.vx+fx*dt,-275,275);b.vy=bound(b.vy+fy*dt,-275,275);
      }
      for(const b of bodies)if(drag?.b!==b){b.x+=b.vx*dt;b.y+=b.vy*dt;confine(b)}
      if(wave&&time-wave.t>1.65)wave=null;
    }
    function confine(b){
      const {cx,cy,w,h}=dims,rx=compact?55:66,ry=57,dx=(b.x-cx)/rx,dy=(b.y-cy)/ry,k=Math.hypot(dx,dy);
      if(k<1){
        const a=k>.01?Math.atan2(dy,dx):Math.atan2(b.hy-cy,b.hx-cx);
        b.x=cx+rx*Math.cos(a);b.y=cy+ry*Math.sin(a);
      }
      const margin=compact?52:69;
      b.x=bound(b.x,margin,w-margin);b.y=bound(b.y,27,h-45);
    }
    // All coordinates follow the live Bézier instead of measuring DOM paths on every paint.
    function drawSignal(x0,y0,x1,y1,x2,y2,x3,y3,rx,ry,toPeer){
      const trailMoves=motion&&!media.matches,phase=trailMoves?(time-signalSince+.16)%2.18:.78;
      const progress=bound(phase/1.46,0,1), end=toPeer?1:Math.max(.51,1-28/Math.max(57,Math.hypot(x3-x0,y3-y0)));
      const start=toPeer?0:Math.min(.23,16/Math.max(57,Math.hypot(x3-x0,y3-y0)));
      const t=start+(end-start)*progress;
      function point(t){const u=1-t,s=u*u*t*3,h=u*t*t*3;return [num(u*u*u*x0+s*x1+h*x2+t*t*t*x3),num(u*u*u*y0+s*y1+h*y2+t*t*t*y3)]}
      const tip=point(t),mid=point(Math.max(start,t-.035)),tail=point(Math.max(start,t-.075));
      head.setAttribute('transform','translate('+tip.join(' ')+')');
      const alpha=trailMoves?bound((1.54-phase)*8,0,1):.95;
      head.setAttribute('opacity',num(alpha));wake.setAttribute('opacity',num(.83*alpha));
      wake.setAttribute('d','M'+tail.join(' ')+'L'+mid.join(' ')+' '+tip.join(' '));
      const arriving=bound((phase-1.39)/.65,0,1);
      const ring=toPeer?19:30;
      echo.setAttribute('cx',num(rx));echo.setAttribute('cy',num(ry));
      echo.setAttribute('r',num(ring+arriving*12));
      echo.setAttribute('opacity',arriving>0&&arriving<1?num((1-arriving)*.73):0);
    }
    function render(){
      const {cx,cy}=dims,a=keyed(state.activeId),peer=keyed(state.peerId),hasPeer=a&&peer&&a!==peer;
      for(const b of bodies){
        const {x,y,i}=b,dx=x-cx,dy=y-cy,len=Math.hypot(dx,dy)||1,ux=-dy/len,uy=dx/len;
        // Two bezier handles bend independently; a tapered, translucent fold follows the strand.
        const bend=(compact?.78:1)*(11+(media.matches?1.3:8)*Math.sin(time*.8-i*.8))+bound((b.vx*ux+b.vy*uy)*.08,-8,8);
        const x1=x-dx*.28+ux*bend,y1=y-dy*.28+uy*bend,x2=cx+dx*.38-ux*bend*.55,y2=cy+dy*.38-uy*bend*.55;
        const pt=(a,c)=>num(a)+' '+num(c), start='M'+pt(x,y),curve=' C'+pt(x1,y1)+' '+pt(x2,y2)+' '+pt(cx,cy), path=start+curve;
        const fold=(compact?4:5.6)*(1+.28*Math.sin(time*.8-i*.8));
        b.paths[0].setAttribute('d',path+' C'+pt(x2+ux*fold,y2+uy*fold)+' '+pt(x1-ux*fold*1.5,y1-uy*fold*1.5)+' '+pt(x,y)+' Z');
        for(let p=1;p<b.paths.length;p++)b.paths[p].setAttribute('d',path);
        if(a===b&&!hasPeer)drawSignal(x,y,x1,y1,x2,y2,cx,cy,cx,cy,false);
        nodes.get(b.id).setAttribute('transform','translate('+pt(x,y)+')');
        if(wave){
          const k=Math.abs(i-wave.i),dist=Math.min(k,bodies.length-k);
          const phase=motion&&!media.matches?(time-wave.t-dist*.13)/.91:dist===0?.34:-1;
          b.wave.setAttribute('opacity',phase>=0&&phase<=1?num((1-phase)*.92):0);
          if(phase>=0&&phase<=1)b.wave.setAttribute('r',num(17+phase*21));
        }else if(b.wave.getAttribute('opacity')!=='0'){b.wave.setAttribute('opacity',0)}
      }
      if(hasPeer){
        const b=peer;
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,curl=(compact?34:43)+5*Math.sin(time*.65);
        const ox=(a.x+b.x)/2-dy/len*curl,oy=(a.y+b.y)/2+dx/len*curl;
        function clip(p,d){const x=ox-p.x,y=oy-p.y,l=Math.hypot(x,y)||1;return [num(p.x+x*d/l),num(p.y+y*d/l)]}
        const [ax,ay]=clip(a,17),[bx,by]=clip(b,20);
        const d='M'+ax+' '+ay+' Q'+num(ox)+' '+num(oy)+' '+bx+' '+by;
        // Represent the same quadratic exchange as a cubic for the shared courier.
        drawSignal(ax,ay,(ax+2*ox)/3,(ay+2*oy)/3,(bx+2*ox)/3,(by+2*oy)/3,bx,by,b.x,b.y,true);
        cross.setAttribute('d',d);
      }
    }
    function tick(now){
      frame=0;if(!moving())return;
      const dt=last?Math.min((now-last)/1000,.045):1/60;
      // Limit paints to 30 fps. A single loop updates all nodes, tethers, and signal rings.
      if(!last||dt>=.030){last=now;integrate(dt*.5);integrate(dt*.5);render()}
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(closed)return;
      const running=moving();svgRoot.dataset.flow=running?'running':'paused';
      if(running&&!frame){last=0;frame=requestAnimationFrame(tick)}
      else if(!running&&frame){cancelAnimationFrame(frame);frame=0;last=0}
    }
    function coord(e){
      const m=svgRoot.getScreenCTM();if(!m)return null;
      const point=svgRoot.createSVGPoint();point.x=e.clientX;point.y=e.clientY;
      try{return point.matrixTransform(m.inverse())}catch{return null}
    }
    function beginDrag(e,b,g){
      if(drag||!e.isPrimary||e.button!==0)return;
      const p=coord(e);if(!p)return;skipClick=null;
      drag={b,g,id:e.pointerId,atX:e.clientX,atY:e.clientY,ox:b.x-p.x,oy:b.y-p.y,pulled:false};
      try{g.setPointerCapture(e.pointerId)}catch{}
      // Keep the target beneath the pointer, including slow taps made with a moving layout.
      b.vx=b.vy=0;
    }
    function pull(b,x,y,direct){
      const oldX=b.x,oldY=b.y;b.x=x;b.y=y;confine(b);b.vx=b.vy=0;
      if(direct)for(const n of bodies)if(n!==b){
        const k=Math.abs(b.i-n.i),near=Math.min(k,bodies.length-k),gain=near===1?.15:near===2?.055:.025;
        n.x+=(b.x-oldX)*gain;n.y+=(b.y-oldY)*gain;confine(n);
      }
      // A direct drag must never swallow a second hit target, even with motion paused.
      for(const n of bodies)if(n!==b){
        const rx=compact?74:89,ry=51,dx=(n.x-b.x)/rx,dy=(n.y-b.y)/ry,r=Math.hypot(dx,dy);
        if(r>=1)continue;
        const angle=r>.01?Math.atan2(dy,dx):Math.atan2((n.hy-b.hy)/ry,(n.hx-b.hx)/rx);
        n.x=b.x+Math.cos(angle)*rx;n.y=b.y+Math.sin(angle)*ry;confine(n);
        const gap=Math.hypot((n.x-b.x)/rx,(n.y-b.y)/ry);
        if(gap<.94){b.x=n.x-Math.cos(angle)*rx;b.y=n.y-Math.sin(angle)*ry;confine(b)}
      }
    }
    function moveDrag(e){
      if(!drag||drag.id!==e.pointerId)return;
      const g=drag.g;
      if(!drag.pulled){
        if(Math.hypot(e.clientX-drag.atX,e.clientY-drag.atY)<5)return;
        drag.pulled=true;g.classList.add('vn-grabbed');g.style.cursor='grabbing';onEngage();
      }
      const p=coord(e);if(!p)return;
      pull(drag.b,p.x+drag.ox,p.y+drag.oy,!moving());render();
    }
    function endDrag(e,cancelled){
      if(!drag||drag.id!==e.pointerId)return;
      const {b,g,pulled,id}=drag;drag=null;
      if(pulled||cancelled)skipClick=b.id;
      g.classList.remove('vn-grabbed');g.style.cursor='grab';try{if(g.hasPointerCapture(id))g.releasePointerCapture(id)}catch{}
    }
    function resetLayout(){
      if(closed)return;if(drag)endDrag({pointerId:drag.id},true);
      wave=null;time=0;signalSince=0;for(const b of bodies){b.x=b.tx=b.hx;b.y=b.ty=b.hy;b.vx=b.vy=0}
      render();
    }
    function pulse(id){
      if(closed)return;const b=keyed(id)||keyed(state.selectedId)||keyed(state.activeId)||bodies[0];if(!b)return;
      wave={i:b.i,t:time};
      if(motion&&!media.matches)for(const n of bodies){
        const k=Math.abs(n.i-b.i),dist=Math.min(k,bodies.length-k);
        const ang=n===b?Math.atan2(n.y-dims.cy,n.x-dims.cx):Math.atan2(n.y-b.y,n.x-b.x);
        const force=dist===0?115:dist===1?78:36;
        n.vx+=Math.cos(ang)*force;n.vy+=Math.sin(ang)*force;
      }
      render();sync();
    }
    function setMotion(on){
      if(closed)return; explicitMotion=true;motion=!!on;wave=null;render();sync();
    }
    function preference(){if(!explicitMotion){motion=!media.matches;wave=null;render();sync()}}
    function check(){const next=container.clientWidth>0&&container.clientWidth<535;if(!closed&&next!==compact){compact=next;draw()}}
    compact=container.clientWidth>0&&container.clientWidth<535;draw();
    const ro=window.ResizeObserver?new ResizeObserver(check):null;
    const io=window.IntersectionObserver?new IntersectionObserver(entries=>{inView=entries[0]?.isIntersecting!==false;sync()}):null;
    ro?.observe(container);io?.observe(container);
    document.addEventListener('visibilitychange',sync);media.addEventListener?.('change',preference);
    return {update(next={}){if(!closed){state={...state,...next};apply()}},setMotion,pulse,resetLayout,
      destroy(){closed=true;ro?.disconnect();io?.disconnect();document.removeEventListener('visibilitychange',sync);media.removeEventListener?.('change',preference);if(frame)cancelAnimationFrame(frame);drag=null;container.replaceChildren()}};
  }
  window.VecaidNetwork={mount};
})();
