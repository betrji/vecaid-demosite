// Transport the original photographed glass clockwise around its own outline.
// Geometry stays in place; the material advances by distance, never rocks back.
(()=>{
  'use strict';
  const ribbon=document.querySelector('.vecaid-ribbon');
  if(!ribbon)return;
  const img=ribbon.querySelector('img'),button=document.querySelector('#ribbon-motion');
  let wanted=true,ready=false,elapsed=0,frameId=0,previous=0,gl=null,ctx=null,canvas=null;
  let mesh,program,buffer,texture,bounds=[],distance=[],total=0,iw=0,ih=0,dpr=1,drawWidth=0,drawHeight=0;
  let pixels,flowMap,framePixels,lookup;
  const samples=720,tau=Math.PI*2;
  function label(){button.textContent=wanted?'Pause motion':'Play motion';button.hidden=false;button.setAttribute('aria-pressed',String(wanted));}
  function update(){label();previous=0;ribbon.dataset.motion=wanted?'flowing':'paused';request();}
  button.onclick=()=>{wanted=!wanted;update();};
  function makeCanvas(){
    const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');ribbon.append(c);return c;
  }
  function use2d(){
    if(canvas)canvas.remove();canvas=makeCanvas();gl=null;ctx=canvas.getContext('2d',{alpha:false});ribbon.dataset.renderer='canvas';resize();
  }
  function setup(){
    canvas=makeCanvas();
    try{
      gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:false,stencil:false,powerPreference:'low-power'});
      if(!gl)throw Error('No WebGL');
      const shader=(kind,source)=>{const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Shader');return s;};
      program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec4 point; varying vec2 uv; void main(){gl_Position=vec4(point.xy,0.,1.);uv=point.zw;}'));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform sampler2D glass; varying vec2 uv; void main(){gl_FragColor=vec4(texture2D(glass,uv).rgb,1.);}'));
      gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Link');
      gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      const loc=gl.getAttribLocation(program,'point');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,0,0);
      texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
      for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
      mesh=new Float32Array((samples+1)*8);ribbon.dataset.renderer='webgl';
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();use2d();previous=0;request();},{once:true});
    }catch{use2d();}
    resize();
  }
  function measure(){
    iw=img.naturalWidth;ih=img.naturalHeight;
    const scan=document.createElement('canvas');scan.width=iw;scan.height=ih;
    const ink=scan.getContext('2d',{willReadFrequently:true});ink.drawImage(img,0,0);
    pixels=ink.getImageData(0,0,iw,ih).data;const cx=iw*.493,cy=ih*.4975,raw=[];
    for(let i=0;i<samples;i++){
      const a=i/samples*tau,dx=Math.cos(a),dy=Math.sin(a);let inner=null,outer=0;
      for(let r=50;r<Math.max(iw,ih);r++){
        const x=Math.round(cx+r*dx),y=Math.round(cy+r*dy);if(x<0||y<0||x>=iw||y>=ih)break;
        const k=(y*iw+x)*4;
        if(Math.max(pixels[k],pixels[k+1],pixels[k+2])>22){if(inner===null)inner=r;outer=r;}
      }
      if(inner===null)throw Error('Incomplete glass contour');
      raw.push([inner-1.5,outer+1.5]);
    }
    // Subpixel edge smoothing removes sampling stair steps without changing folds.
    bounds=raw.map((r,i)=>{
      const before=raw[(i+samples-1)%samples],after=raw[(i+1)%samples];
      const a=i/samples*tau,c=Math.cos(a),s=Math.sin(a);
      const lo=.2*before[0]+.6*r[0]+.2*after[0],hi=.2*before[1]+.6*r[1]+.2*after[1];
      return [cx+c*lo,cy+s*lo,cx+c*hi,cy+s*hi];
    });
    total=0;distance=[0];
    for(let i=1;i<=samples;i++){
      const a=bounds[i-1],b=bounds[i%samples];
      total+=Math.hypot((b[0]+b[2]-a[0]-a[2])*.5,(b[1]+b[3]-a[1]-a[3])*.5);distance.push(total);
    }
    distance=distance.map(s=>s/total);
    lookup=new Float32Array(4096*4);for(let i=0;i<4096;i++)lookup.set(source(i/4096),i*4);
    scan.width=scan.height=1;
  }
  function source(u){
    u=((u%1)+1)%1;let lo=0,hi=samples;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(distance[mid]<=u)lo=mid;else hi=mid;}
    const a=bounds[lo],b=bounds[(lo+1)%samples],k=(u-distance[lo])/(distance[lo+1]-distance[lo]);
    return a.map((x,j)=>x+(b[j]-x)*k);
  }
  function resize(){
    if(!canvas)return;
    previous=0;
    const r=ribbon.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,gl?2:1.25,(gl?2560:1440)/Math.max(1,r.width));
    canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));
    const scale=Math.min(canvas.width/iw,canvas.height/ih);drawWidth=iw*scale;drawHeight=ih*scale;
    if(gl)gl.viewport(0,0,canvas.width,canvas.height);else if(bounds.length)mapPixels();request();
  }
  function mapPixels(){
    // A cached inverse map gives the CPU fallback the same continuous surface,
    // without antialiased triangle seams or an unrelated prerecorded animation.
    framePixels=ctx.createImageData(canvas.width,canvas.height);
    for(let k=3;k<framePixels.data.length;k+=4)framePixels.data[k]=255;
    const map=[],scale=drawWidth/iw,ox=(canvas.width-drawWidth)*.5,oy=(canvas.height-drawHeight)*.5,cx=iw*.493,cy=ih*.4975;
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
      const dx=(x+.5-ox)/scale-cx,dy=(y+.5-oy)/scale-cy;
      const a=((Math.atan2(dy,dx)/tau+1)%1)*samples,i=Math.floor(a),k=a-i;
      const p=bounds[i],q=bounds[(i+1)%samples];
      const ix=p[0]+(q[0]-p[0])*k,iy=p[1]+(q[1]-p[1])*k,ex=p[2]+(q[2]-p[2])*k,ey=p[3]+(q[3]-p[3])*k;
      const inner=Math.hypot(ix-cx,iy-cy),outer=Math.hypot(ex-cx,ey-cy),r=Math.hypot(dx,dy);
      if(r<inner||r>outer)continue;
      const u=distance[i]+(distance[i+1]-distance[i])*k,v=(r-inner)/(outer-inner),edge=Math.min(1,(r-inner)*scale,(outer-r)*scale);
      map.push((y*canvas.width+x)*4,u,v,Math.max(0,edge));
    }
    flowMap=new Float32Array(map);
  }
  function draw2d(phase){
    const data=framePixels.data;
    for(let i=0;i<flowMap.length;i+=4){
      const out=flowMap[i],v=flowMap[i+2],edge=flowMap[i+3],u=((flowMap[i+1]-phase)%1+1)%1*4096;
      const j=Math.floor(u),f=u-j,a=j*4,b=((j+1)%4096)*4;
      const ix=lookup[a]+(lookup[b]-lookup[a])*f,iy=lookup[a+1]+(lookup[b+1]-lookup[a+1])*f;
      const ex=lookup[a+2]+(lookup[b+2]-lookup[a+2])*f,ey=lookup[a+3]+(lookup[b+3]-lookup[a+3])*f;
      const sx=Math.min(iw-2,Math.max(0,ix+(ex-ix)*v)),sy=Math.min(ih-2,Math.max(0,iy+(ey-iy)*v));
      const x=Math.floor(sx),y=Math.floor(sy),fx=sx-x,fy=sy-y,k=(y*iw+x)*4;
      for(let c=0;c<3;c++)data[out+c]=edge*((pixels[k+c]*(1-fx)+pixels[k+4+c]*fx)*(1-fy)+(pixels[k+iw*4+c]*(1-fx)+pixels[k+iw*4+4+c]*fx)*fy);
    }
    ctx.putImageData(framePixels,0,0);
  }
  function draw(){
    const phase=elapsed/(reduced.matches?144:48);
    if(gl){
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);let k=0;
      for(let i=0;i<=samples;i++){
        const d=bounds[i%samples],s=source(distance[i]-phase);
        for(let j=0;j<4;j+=2){mesh[k++]=(d[j]/iw*2-1)*drawWidth/canvas.width;mesh[k++]=(1-d[j+1]/ih*2)*drawHeight/canvas.height;mesh[k++]=s[j]/iw;mesh[k++]=s[j+1]/ih;}
      }
      gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLE_STRIP,0,(samples+1)*2);
    }else if(ctx){draw2d(phase);}
    ribbon.dataset.flowReady='';
  }
  function frame(stamp){
    frameId=0;if(!ready||document.hidden)return;
    const interval=gl?1000/60:1000/24;
    if(!previous||stamp-previous>=interval-.5){if(previous&&wanted)elapsed+=Math.min(.1,(stamp-previous)/1000);previous=stamp;draw();}
    if(wanted)request();
  }
  function request(){if(ready&&!frameId&&!document.hidden)frameId=requestAnimationFrame(frame);}
  function start(){if(ready)return;try{measure();setup();ready=true;update();}catch{button.hidden=true;}}
  document.addEventListener('visibilitychange',()=>{previous=0;if(document.hidden){cancelAnimationFrame(frameId);frameId=0;}else request();});
  new ResizeObserver(resize).observe(ribbon);
  // The points trace the measured center of the glass in the resting artwork.
  const path=[[0.8643, 0.4975], [0.8605, 0.5228], [0.8539, 0.5473], [0.8461, 0.5709], [0.8377, 0.5935], [0.8288, 0.6153], [0.8199, 0.6364], [0.8107, 0.6567], [0.8098, 0.6813], [0.7973, 0.6991], [0.7821, 0.714], [0.7663, 0.727], [0.7513, 0.7392], [0.7389, 0.7529], [0.7257, 0.7651], [0.7121, 0.7757], [0.6996, 0.7869], [0.6877, 0.7985], [0.676, 0.8099], [0.6639, 0.8204], [0.6516, 0.8302], [0.6386, 0.8379], [0.6248, 0.8432], [0.6108, 0.8467], [0.5881, 0.8194], [0.5693, 0.7965], [0.5539, 0.7793], [0.5413, 0.7683], [0.5298, 0.7578], [0.5195, 0.7492], [0.51, 0.741], [0.5011, 0.7322], [0.4929, 0.7253], [0.4851, 0.7174], [0.4779, 0.7095], [0.471, 0.704], [0.464, 0.7008], [0.4569, 0.6987], [0.4495, 0.6977], [0.442, 0.6966], [0.4346, 0.6942], [0.4268, 0.6932], [0.4189, 0.6911], [0.4105, 0.69], [0.4016, 0.6886], [0.393, 0.6861], [0.3832, 0.6845], [0.3729, 0.6828], [0.3617, 0.6811], [0.3465, 0.6832], [0.3413, 0.6716], [0.3291, 0.6676], [0.3149, 0.6639], [0.2989, 0.6603], [0.2839, 0.6539], [0.2633, 0.6495], [0.2317, 0.6489], [0.1969, 0.6458], [0.1669, 0.6359], [0.1416, 0.6207], [0.1295, 0.5987], [0.1244, 0.574], [0.1182, 0.5492], [0.1177, 0.5233], [0.1214, 0.4975], [0.1257, 0.4722], [0.1331, 0.4479], [0.1406, 0.4243], [0.15, 0.402], [0.1606, 0.381], [0.1713, 0.3609], [0.182, 0.3418], [0.1932, 0.3237], [0.2044, 0.3065], [0.2163, 0.2906], [0.2283, 0.2755], [0.241, 0.2619], [0.2542, 0.2497], [0.2678, 0.2389], [0.2827, 0.2308], [0.2982, 0.225], [0.313, 0.2196], [0.3294, 0.2187], [0.3442, 0.217], [0.3555, 0.2098], [0.3661, 0.2014], [0.3761, 0.1916], [0.3869, 0.1839], [0.3978, 0.1762], [0.4093, 0.1706], [0.4211, 0.1663], [0.4329, 0.1626], [0.445, 0.1609], [0.4572, 0.1605], [0.4692, 0.1606], [0.481, 0.1601], [0.4929, 0.16], [0.5047, 0.1604], [0.5166, 0.1598], [0.5285, 0.161], [0.5407, 0.1606], [0.5529, 0.1618], [0.5652, 0.1635], [0.5776, 0.1659], [0.5901, 0.1689], [0.6025, 0.173], [0.6151, 0.1773], [0.628, 0.1818], [0.6408, 0.1876], [0.654, 0.1933], [0.6672, 0.2001], [0.6805, 0.2076], [0.6941, 0.2158], [0.7073, 0.2254], [0.721, 0.2354], [0.7347, 0.2464], [0.7482, 0.2586], [0.762, 0.2717], [0.776, 0.2856], [0.7903, 0.3005], [0.8047, 0.3166], [0.8188, 0.3342], [0.8324, 0.3533], [0.8443, 0.3742], [0.8558, 0.3964], [0.8642, 0.4204], [0.869, 0.4456], [0.8688, 0.4716]];
  const fine=matchMedia('(any-hover: hover) and (any-pointer: fine)'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let x=0,y=0,roll=0,tx=0,ty=0,tr=0,raf=0,last=0,rect=null,pointer=null;
  function aim(){
    tx=ty=tr=0;
    if(!pointer||!wanted||!fine.matches||reduced.matches)return;
    rect ||= ribbon.getBoundingClientRect();const {width:w,height:h,left,top}=rect;
    const px=pointer[0]-left, py=pointer[1]-top;let best=Infinity,nearX=0,nearY=0;
    for(let i=0;i<path.length;i++){
      const x0=path[i][0]*w,y0=path[i][1]*h,x1=path[(i+1)%path.length][0]*w,y1=path[(i+1)%path.length][1]*h;
      const dx=x1-x0,dy=y1-y0,k=Math.min(1,Math.max(0,((px-x0)*dx+(py-y0)*dy)/(dx*dx+dy*dy||1)));
      const sx=x0+dx*k,sy=y0+dy*k,d=(px-sx)**2+(py-sy)**2;
      if(d<best){best=d;nearX=sx;nearY=sy;}
    }
    const reach=Math.min(165,Math.max(80,w*.14)),u=Math.max(0,1-Math.sqrt(best)/reach),strength=u*u*(3-2*u);
    tx=strength*(22*(2*nearX/w-1)+.11*(px-nearX));ty=strength*(19*(2*nearY/h-1)+.11*(py-nearY));
    tr=strength*(nearX/w-.5)*1.65;
  }
  function tick(t){
    raf=0;const dt=Math.min(64,t-(last||t-16));last=t;const k=1-Math.exp(-dt/105);
    x+=(tx-x)*k;y+=(ty-y)*k;roll+=(tr-roll)*k;
    const moving=Math.abs(x-tx)+Math.abs(y-ty)+Math.abs(roll-tr)>.045;
    if(!moving){x=tx;y=ty;roll=tr;last=0;}
    ribbon.style.setProperty('--rx',x.toFixed(2)+'px');ribbon.style.setProperty('--ry',y.toFixed(2)+'px');ribbon.style.setProperty('--rr',roll.toFixed(3)+'deg');
    if(moving)raf=requestAnimationFrame(tick);
  }
  function sync(){aim();if(!raf)raf=requestAnimationFrame(tick);}
  function release(){pointer=null;sync();}
  addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||!fine.matches||reduced.matches)return;
    pointer=[e.clientX,e.clientY];sync();
  },{passive:true});
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget)release()});addEventListener('blur',release);
  addEventListener('resize',()=>{rect=null;release()},{passive:true});addEventListener('scroll',()=>{rect=null;release()},{passive:true});
  button.addEventListener('click',release);fine.addEventListener('change',release);reduced.addEventListener('change',release);
  if(img.complete&&img.naturalWidth)start();else img.addEventListener('load',start,{once:true});
})();
