/* A photographed glass surface unrolled into an open, document-space strip.
   Only the visible slice is rasterized. The public API is independent of layout. */
(() => {
'use strict';
const tau=Math.PI*2,clamp=(a,l,h)=>Math.min(h,Math.max(l,a));
function mount(host,options={}){
 if(!host)return null;
 const image=new Image(),scratch=document.createElement('canvas');
 // Reuse one viewport, clock and render pass. Textures are graded once on load.
 const layers=(options.layers||[options]).map(spec=>({spec,path:[],width:60,sheet:document.createElement('canvas'),tex:null}));
 let opacityLoc;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(any-pointer:fine)');
 let el=document.createElement('canvas'),gl=null,ctx=null,program,buffer,loc,tex,timeLoc,
 W=0,H=0,Y=0,VH=0,dpr=1,baseWidth=60,path=[],rect,layoutDirty=true,viewDirty=true,dead=false,visible=true,raf=0,prev=0,elapsed=0,
 motion=options.reducedMotion===true?false:!reduced.matches, mouseX=null,mouseY=null,haveImage=false,painted=false;
 const fallbackPoints=[[.83,-.08,1],[.97,.14,.9],[.81,.26,.55],[1.03,.49,1],[.9,.61,.9],[.72,.76,.64],[.93,.91,1],[1.13,1.09,.9]];
 function prepare(c){c.setAttribute('aria-hidden','true');c.style.cssText='pointer-events:none;position:absolute;top:0;left:0;display:block;background:transparent;';host.append(c);}
 prepare(el);host.setAttribute('aria-hidden','true');host.style.pointerEvents='none';host.style.overflow='hidden';
 function setup2d(){if(gl){const old=el;el=document.createElement('canvas');prepare(el);old.remove();gl=null}ctx=el.getContext('2d',{alpha:true});viewDirty=true;}
 function setup(){
  try{
   gl=el.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
   if(!gl){setup2d();return}
   const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('shader');return s};
   program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec4 vert; varying vec2 uv; void main(){uv=vert.zw;gl_Position=vec4(vert.xy,0.,1.);}'));
   gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform sampler2D img; uniform float age; uniform float alpha; varying vec2 uv; void main(){float v=uv.y;vec3 c=texture2D(img,vec2(fract(uv.x),clamp(v,0.002,0.998))).rgb;float light=sin(6.28318*uv.x*2.0+v*2.8-age*.19);float edge=smoothstep(0.,.009,v)*smoothstep(0.,.009,1.-v);c*=1.+.035*light;edge*=alpha;gl_FragColor=vec4(c*edge,edge);}'));
   gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');
   gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);loc=gl.getAttribLocation(program,'vert');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,0,0);timeLoc=gl.getUniformLocation(program,'age');
   opacityLoc=gl.getUniformLocation(program,'alpha');gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   el.addEventListener('webglcontextlost',e=>{e.preventDefault();setup2d();request()},{once:true});
  }catch{setup2d()}
 }
 setup();
 function layout(){
  rect=host.getBoundingClientRect();W=rect.width;H=rect.height;const mobile=W<=680;
  const info={width:W,height:H,mobile,host};const val=o=>typeof o==='function'?o(info):o;
  for(const layer of layers){
  const spec=layer.spec;
  layer.width=val(mobile?spec.mobileWidth??spec.width:spec.width)??(mobile?40:68);
  const p=val(mobile?spec.mobilePoints??spec.points:spec.points)||fallbackPoints;
  const a=p.map(([x,y,b=1])=>[x*W,y*H,b]);path=[];let s=0;
  const slope=(l,r,d,k)=>((r[k]-l[k])/d);
  // Nonuniform Catmull-Rom tangents keep short folds smooth near long strokes.
  for(let i=0;i<a.length-1;i++){
   const l=a[Math.max(i-1,0)],b=a[i],c=a[i+1],r=a[Math.min(i+2,a.length-1)],dist=(m,n)=>Math.max(1,Math.hypot(m[0]-n[0],m[1]-n[1]));
   const bc=dist(b,c),lb=dist(l,b),cr=dist(c,r),count=Math.min(1300,Math.max(6,Math.ceil(bc/5)));
   for(let j=i?1:0;j<=count;j++){
    const u=j/count,u2=u*u,u3=u2*u;
    const xy=[0,1].map(k=>(2*u3-3*u2+1)*b[k]+(u3-2*u2+u)*bc*slope(l,c,lb+bc,k)+(-2*u3+3*u2)*c[k]+(u3-u2)*bc*slope(b,r,bc+cr,k));
    if(path.length){const old=path[path.length-1];s+=Math.hypot(xy[0]-old.x,xy[1]-old.y);}
    path.push({x:xy[0],y:xy[1],b:b[2]+(c[2]-b[2])*(3*u2-2*u3),s});
   }
  }
  for(let i=0;i<path.length;i++){const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,mag=Math.hypot(dx,dy)||1;path[i].nx=-dy/mag;path[i].ny=dx/mag;}
  layer.path=path;
  }
  viewDirty=true;layoutDirty=false;
 }
 function view(){
  rect=host.getBoundingClientRect();Y=clamp(Math.floor(-rect.top)-72,0,H);const end=clamp(Math.ceil(innerHeight-rect.top)+72,0,H);VH=Math.max(1,end-Y);
  dpr=Math.min(1.7,devicePixelRatio||1,2400/Math.max(1,W),2400/VH);
  const bw=Math.max(1,Math.round(W*dpr)),bh=Math.max(1,Math.round(VH*dpr));
  if(el.width!==bw||el.height!==bh){el.width=bw;el.height=bh;if(gl)gl.viewport(0,0,bw,bh)}
  el.style.width=W+'px';el.style.height=VH+'px';el.style.transform='translateY('+Y+'px)';viewDirty=false;
 }
 function draw(){
  if(layoutDirty)layout();if(viewDirty)view();if(!W||!haveImage)return;
  let px=(mouseX??-5000)-rect.left,py=(mouseY??-5000)-rect.top;
  if(gl){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}else if(ctx){
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,el.width,el.height);
   if(scratch.width!==el.width||scratch.height!==el.height){scratch.width=el.width;scratch.height=el.height;}
  }
  for(const layer of layers){const {spec,path,width:baseWidth,sheet}=layer;
  let runs=[],run=[],t=elapsed,period=clamp((spec.periodWidth??(baseWidth/(spec.thickness||1)))*17,510,1550),speed=spec.speed??32;
  for(const p of path){
   if(p.y<Y-baseWidth*2||p.y>Y+VH+baseWidth*2){if(run.length>1)runs.push(run);run=[];continue}
   const phase=p.s/period*tau, r=clamp(1-Math.hypot(p.x-px,p.y-py)/135,0,1);
   const bow=baseWidth*(.042*Math.sin(phase*2.3-t*.78)+.019*Math.sin(phase*4.1+t*.4));
   const x=p.x+p.nx*bow+(px-p.x)*r*r*.3, y=p.y-Y+p.ny*bow+(py-p.y)*r*r*.3;
   const hw=baseWidth*.5*p.b*(.26+.74*Math.pow(.5+.5*Math.cos(phase*1.53+.36*Math.sin(phase*2.-t*.45)),.68));
   const u=(spec.offset||0)+(p.s-t*speed)/period+.009*Math.sin(phase*2.2-t*.7);
   run.push({x,y,nx:p.nx,ny:p.ny,w:Math.max(1,hw),u});
  }
  if(run.length>1)runs.push(run);
  if(gl){
   gl.bindTexture(gl.TEXTURE_2D,layer.tex);gl.uniform1f(opacityLoc,spec.opacity??1);gl.uniform1f(timeLoc,t%60);
   for(const r of runs){let k=0;const v=new Float32Array(r.length*8);for(const p of r){for(const s of [-1,1]){v[k++]=(p.x+p.nx*p.w*s)/W*2-1;v[k++]=1-(p.y+p.ny*p.w*s)/VH*2;v[k++]=p.u;v[k++]=s*.5+.5;}}gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLE_STRIP,0,r.length*2);}
  }else if(ctx){
   // Overlap the sample wedges while opaque, then composite the finished ribbon once:
   // directly drawing translucent wedges would leave seams where the slices meet.
   const dest=ctx,ink=scratch.getContext('2d');
   ink.setTransform(1,0,0,1,0,0);ink.clearRect(0,0,scratch.width,scratch.height);
   ink.setTransform(dpr,0,0,dpr,0,0);ink.imageSmoothingEnabled=true;ink.imageSmoothingQuality='medium';
   for(const r of runs){
    ink.save();ink.beginPath();for(let i=0;i<r.length;i++){const p=r[i];ink[i?'lineTo':'moveTo'](p.x-p.nx*p.w,p.y-p.ny*p.w)}
    for(let i=r.length-1;i>=0;i--){const p=r[i];ink.lineTo(p.x+p.nx*p.w,p.y+p.ny*p.w)}ink.closePath();ink.clip();
    for(let i=1;i<r.length;i++){const p=r[i-1],b=r[i],dx=b.x-p.x,dy=b.y-p.y,len=Math.hypot(dx,dy);if(len<.02)continue;
     const ex=dx/len,ey=dy/len;
     // The outer side of a fast bend is longer than its centerline. Project
     // the four *actual edge vertices* onto the slice axes and pad by 1px.
     // This covers the entire curved wedge through the common silhouette clip.
     const at=Math.abs((p.nx*ex+p.ny*ey)*p.w),bt=Math.abs((b.nx*ex+b.ny*ey)*b.w);
     const start=Math.min(-at,len-bt)-1,end=Math.max(at,len+bt)+1;
     const hw=Math.max(Math.abs((-p.nx*ey+p.ny*ex)*p.w),Math.abs((-b.nx*ey+b.ny*ex)*b.w))+2;
     const x0=p.x+start*ex,y0=p.y+start*ey;
     const grad=(b.u-p.u)/len,ux=p.u+grad*start,u=(ux-Math.floor(ux))*image.width,sw=Math.max(1,grad*(end-start)*image.width);
     ink.setTransform(dpr*ex,dpr*ey,-dpr*ey,dpr*ex,dpr*x0,dpr*y0);
     ink.drawImage(sheet,u,0,sw,image.height,0,-hw,end-start,hw*2);
    }ink.restore();
   }
   dest.globalAlpha=spec.opacity??1;dest.drawImage(scratch,0,0);dest.globalAlpha=1;
  }
  }
  if(!painted){painted=true;host.dataset.strandReady='';}
 }
 function frame(stamp){raf=0;if(dead||document.hidden||!visible)return;
  if(!prev||stamp-prev>=30||viewDirty||layoutDirty){if(prev&&motion)elapsed+=Math.min(.12,(stamp-prev)/1000);prev=stamp;draw();}
  if(motion&&haveImage)raf=requestAnimationFrame(frame);
 }
 function request(){if(!raf&&!dead&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
 function refresh(){layoutDirty=true;request()}
 function scroll(){viewDirty=true;request()}
 function move(e){if(e.pointerType==='touch'||!fine.matches||!motion||reduced.matches)return;mouseX=e.clientX;mouseY=e.clientY;request()}
 function leave(e){if(!e.relatedTarget){mouseX=mouseY=null;request()}}
 function sleep(){if(document.hidden){cancelAnimationFrame(raf);raf=0;prev=0}else request()}
 function setMotion(on){motion=!!on;prev=0;if(!motion)mouseX=mouseY=null;request()}
 const change=()=>setMotion(!reduced.matches);reduced.addEventListener('change',change);
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(refresh):null;ro?.observe(host);
 const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(([v])=>{visible=v.isIntersecting;if(visible){prev=0;scroll()}}):null;io?.observe(host);
 addEventListener('resize',refresh);addEventListener('scroll',scroll,{passive:true});addEventListener('pointermove',move,{passive:true});document.addEventListener('pointerout',leave);document.addEventListener('visibilitychange',sleep);
 image.onload=()=>{if(dead)return;haveImage=true;
  for(const layer of layers){const {sheet,spec}=layer;
   sheet.width=image.width*2;sheet.height=image.height;
   const a=sheet.getContext('2d');a.drawImage(image,0,0);
   if(spec.finish){const pixels=a.getImageData(0,0,image.width,image.height),d=pixels.data;
    for(let i=0;i<d.length;i+=4){const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255;
     const l=Math.min(1,.74*(.25*r+.53*g+.22*b)+.26*Math.max(r,g,b));
     const tone=spec.finish==='amber'?[Math.pow(l,.64),Math.pow(l,.95)*.94,Math.pow(l,1.58)*.79]:[Math.pow(l,1.12)*.88,Math.pow(l,.82)*.98,Math.pow(l,.66)];
     const keep=spec.finish==='amber'?.17:.12;
     for(let k=0;k<3;k++)d[i+k]=255*((1-keep)*tone[k]+keep*[r,g,b][k]);}
    a.putImageData(pixels,0,0);
   }
   a.drawImage(sheet,0,0,image.width,image.height,image.width,0,image.width,image.height);
   if(gl){layer.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,layer.tex);
    for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,q,gl.LINEAR);
    for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE);
    // The 2D fallback needs two tiles; the shader samples a single repeat.
    const single=document.createElement('canvas');single.width=image.width;single.height=image.height;single.getContext('2d').drawImage(sheet,0,0);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,single);}
  }request();};
 image.src=options.textureUrl||'/welcome-assets/prism-strip.webp';request();
 return {setMotion,refresh,destroy(){dead=true;cancelAnimationFrame(raf);ro?.disconnect();io?.disconnect();reduced.removeEventListener('change',change);removeEventListener('resize',refresh);removeEventListener('scroll',scroll);removeEventListener('pointermove',move);document.removeEventListener('pointerout',leave);document.removeEventListener('visibilitychange',sleep);el.remove();delete host.dataset.strandReady;}};
}
window.VecaidStrand={mount};
})();
