'use strict';
const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s);
const cv=$('#model'),msg=$('#msg'),limit=(x,a,b)=>Math.max(a,Math.min(x,b));
function note(s='',error=false,retry=false){
 msg.hidden=!s;msg.classList.toggle('error',error);$('#msg span').textContent=s;$('#retry').hidden=!retry;
}
$('#retry').onclick=()=>location.reload();
function model(raw){
 const gl=cv.getContext('webgl',{antialias:true,alpha:true,depth:true,preserveDrawingBuffer:false});
 if(!gl)throw Error('Для вращения модели включите WebGL в браузере.');
 const vertices=new Float32Array(raw);
 const prog=gl.createProgram();
 function shader(k,s){
  const u=gl.createShader(k);gl.shaderSource(u,s);gl.compileShader(u);
  if(!gl.getShaderParameter(u,gl.COMPILE_STATUS))throw Error('Ошибка 3D. Обновите браузер.');
  gl.attachShader(prog,u);
 }
 shader(gl.VERTEX_SHADER,[
 'attribute vec3 p; attribute vec2 st; attribute float value;',
 'uniform vec4 angle,frame; uniform vec3 target; uniform float distanceToWall;',
 'varying vec2 uv; varying float lit;',
 'void main(){ vec3 d=p-target;',
 'float side=angle.x*d.x-angle.y*d.z, depth=angle.y*d.x+angle.x*d.z;',
 'float up=angle.z*d.y+angle.w*depth, z=distanceToWall-(angle.z*depth-angle.w*d.y);',
 'gl_Position=vec4(vec2(side,up)*frame.xy*distanceToWall+frame.zw*z,1.01*z-1.,z);',
 'uv=st; lit=value;}'].join('\n'));
 shader(gl.FRAGMENT_SHADER,'precision highp float; varying vec2 uv;varying float lit;uniform sampler2D plate,extent; void main(){if(lit>0.0 && uv.y>.68 && abs(uv.x-.5)>.08 && dot(texture2D(extent,uv).rgb,vec3(1.0))<.054)discard;vec3 color=texture2D(plate,uv).rgb;gl_FragColor=vec4(color*max(0.,lit),1.);}');
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('Ошибка 3D.');
 gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
 for(const [name,n,index] of [['p',3,0],['st',2,3],['value',1,5]]){
  const a=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,gl.FLOAT,false,24,index*4);
 }
 const loc=s=>gl.getUniformLocation(prog,s),frame=loc('frame'),target=loc('target'),angle=loc('angle'),dist=loc('distanceToWall');
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
 gl.uniform1i(loc('extent'),1);
 for(const unit of [gl.TEXTURE1,gl.TEXTURE0]){
 gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
 }
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 let yaw,pitch,focus,cam,shift=[0,0],zoom=1,selected,hasImage=false,drawPending=0;
 function fit(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  const r=Math.min(window.devicePixelRatio||1,2.4,Math.sqrt(6500000/(w*h)));
  const W=Math.round(w*r),H=Math.round(h*r);
  if(W!==cv.width||H!==cv.height){cv.width=W;cv.height=H;gl.viewport(0,0,W,H)}
  if(!hasImage)return;
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180,cy=Math.cos(a),sy=Math.sin(a),cp=Math.cos(b),sp=Math.sin(b);
  gl.uniform4f(angle,cy,sy,cp,sp);gl.uniform3fv(target,focus);gl.uniform1f(dist,cam);
  const mag=Math.min(W/(selected==='all'?47.5:23.8),H/13.8)*zoom;
  gl.uniform4f(frame,2*mag/W,2*mag/H,2*shift[0],-2*shift[1]);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
 }
 function dirty(){if(!drawPending)drawPending=requestAnimationFrame(()=>{drawPending=0;fit()})}
 function paint(image,mask=false){
  if(mask){gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.activeTexture(gl.TEXTURE0);dirty();return}
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  hasImage=true;dirty();
 }
 function active(a){for(const b of all('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===a))}
 function preset(view){
  const side=view==='all'?0:view==='left'?-1:1;
  selected=view;cam=side?36:62;
  yaw=side?-side*18:13;pitch=side?18:17;
  const portrait=side&&cv.clientWidth<cv.clientHeight;
  focus=[side*(portrait?15.45:11.7),portrait?6.85:5.77,1.8];
  shift=[0,0];zoom=portrait?1.7:1;$('#zoom').textContent=Math.round(100*zoom)+'%';active(view);dirty();
 }
 function magnify(k,x=.5,y=.5){
  const next=limit(zoom*k,.55,10),s=next/zoom;zoom=next;
  shift=[x-.5-(x-.5-shift[0])*s,y-.5-(y-.5-shift[1])*s];
  $('#zoom').textContent=Math.round(100*zoom)+'%';dirty();
 }
 function spin(dx,dy){yaw=(yaw-.33*dx+540)%360-180;pitch=limit(pitch+dy*.28,-85,85);active('');dirty()}
 function move(dx,dy){shift[0]+=dx/cv.clientWidth;shift[1]+=dy/cv.clientHeight;dirty()}
 cv.onwheel=e=>{e.preventDefault();const rect=cv.getBoundingClientRect();magnify(Math.exp(-limit(e.deltaY*(e.deltaMode?16:1),-180,180)*.00165),(e.clientX-rect.x)/rect.width,(e.clientY-rect.y)/rect.height)};
 cv.oncontextmenu=e=>e.preventDefault();
 const touches=new Map();
 function fingers(){
  const [a,b]=touches.values();
  return b?[(a.x+b.x)/2,(a.y+b.y)/2,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))]:[a.x,a.y,0];
 }
 cv.onpointerdown=e=>{if(touches.size>=2)return;cv.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY})};
 cv.onpointermove=e=>{
  if(!touches.has(e.pointerId))return;const [px,py,pr]=fingers();
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});const [x,y,r]=fingers();
  if(r||e.shiftKey||e.buttons&6){move(x-px,y-py);if(r){const box=cv.getBoundingClientRect();magnify(r/pr,(x-box.x)/box.width,(y-box.y)/box.height)}}
  else spin(x-px,y-py)
 };
 cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=e=>touches.delete(e.pointerId);
 cv.ondblclick=()=>preset('all');
 cv.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return;e.preventDefault();
  spin(18*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),18*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
 };
 $('#reset').onclick=()=>preset('all');$('#zoom').onclick=()=>preset(selected);
 $('#minus').onclick=()=>magnify(.8);$('#plus').onclick=()=>magnify(1.25);
 for(const b of all('[data-view]'))b.onclick=()=>preset(b.dataset.view);
 const root=document.documentElement;
 if(!root.requestFullscreen&&!root.webkitRequestFullscreen)$('#full').style.visibility='hidden';
 $('#full').onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)}catch{}};
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();note('Браузер остановил 3D. Перезагрузите страницу.',true,true)});
 new ResizeObserver(dirty).observe(cv);preset('all');return paint;
}

let key,paint,playing=true,current=null,point=0,scrub=false;
const clips={},slider=$('#seek'),run=$('#run'),mime='video/mp4; codecs="avc1.64002a"';
const base='r45/';
async function unlocked(name){
 const res=await fetch(base+name,{credentials:'omit'});
 if(!res.ok)throw Error('Не удалось загрузить данные. Проверьте соединение.');
 const dat=new Uint8Array(await res.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:dat.subarray(0,12),additionalData:new TextEncoder().encode(name)},key,dat.subarray(12));
}
function error(e){
 note(e.name==='OperationError'?'Проверьте ссылку целиком, включая часть после #.':e.message&&/[а-я]/i.test(e.message)?e.message:'Данные не загрузились. Проверьте соединение.',true,true);
}
function when(node,event){
 return new Promise((ok,fail)=>{
  const finish=e=>{node.removeEventListener(event,finish);node.removeEventListener('error',finish);e.type==='error'?fail(Error('Не удалось прочитать видео.')):ok()};
  node.addEventListener(event,finish);node.addEventListener('error',finish)
 })
}
function clock(t){
 point=limit(t,0,59.96);slider.value=point;slider.style.setProperty('--pct',(point*100/59.96)+'%');
 $('#stamp').textContent='0:'+String(Math.floor(point)).padStart(2,'0')
}
function state(on){
 playing=on;
 const label=on?'Пауза':'Воспроизвести';
 run.title=label;run.setAttribute('aria-label',label);
 $('#run path').setAttribute('d',on?'M6 4h4v16H6zm8 0h4v16h-4z':'M7 4 20 12 7 20Z');
}
function play(){
 const c=current;
 if(!c||!c.open||scrub||!playing||document.hidden)return;
 c.video.play().catch(e=>{if(c===current&&e.name!=='AbortError')state(false)})
}
function toggle(){state(!playing);if(playing)play();else current?.video.pause()}
function setFrame(){
 if(!current||!current.open)return;
 current.video.currentTime=point+current.offset;
 play()
}
function repaint(c){
 const v=c.video;
 if(c!==current||!c.open||v.readyState<2||v.seeking)return;
 if(!scrub)clock(v.currentTime-c.offset);
 paint(v);c.first=true;if(!c.failed)note();
}
function animate(c){
 const v=c.video;
 if(v.requestVideoFrameCallback){
  const next=()=>{repaint(c);v.requestVideoFrameCallback(next)};
  v.requestVideoFrameCallback(next)
 }else{
  let previous=-1;
  function tick(){if(current===c&&previous!==v.currentTime){previous=v.currentTime;repaint(c)}requestAnimationFrame(tick)}
  tick()
 }
}
async function load(c){
 const v=c.video;
 const native=window.MediaSource&&MediaSource.isTypeSupported(mime);
 let ms,buf;
 const parts=[];
 if(native){
  ms=new MediaSource();v.src=URL.createObjectURL(ms);
  await when(ms,'sourceopen');buf=ms.addSourceBuffer(mime);buf.timestampOffset=0;
  ms.duration=60;
 }else c.offset=0;
 const order=Array.from({length:10},(_,i)=>i);
 let j=0;
 while(order.length){
  if(native&&j>0&&current===c){
   const slot=order.indexOf(Math.floor(point/6));if(slot>0)order.unshift(order.splice(slot,1)[0])
  }
  const i=order.shift();
  let payload;
  for(let n=0;n<3;n++){
   try{payload=await unlocked(c.name+'-'+i+'.bin');break}
   catch(e){if(n===2||e.name==='OperationError')throw e;await new Promise(r=>setTimeout(r,600*(n+1)))}
  }
  if(native){
   const done=when(buf,'updateend');buf.appendBuffer(payload);await done;
   if(!j){c.open=true;if(current===c)setFrame()}
  }else parts.push(payload);
  j++;
  if(!c.first&&current===c&&j<10)note(native?'Загружаем фрагмент…':'Загрузка видео · '+(j*10)+'%')
 }
 if(native){
  if(ms.readyState==='open')ms.endOfStream()
 }else{
  v.src=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));
  await when(v,'loadedmetadata');c.open=true;if(current===c)setFrame()
 }
}
function create(name){
 const v=document.createElement('video');v.muted=true;v.defaultMuted=true;v.playsInline=true;v.loop=true;v.preload='auto';
 const c={video:v,name,open:false,first:false,offset:0,failed:false};
 clips[name]=c;
 animate(c);
 v.onloadeddata=v.onseeked=v.onplaying=()=>repaint(c);
 v.onwaiting=()=>{if(current===c&&!c.failed)note('Загружаем фрагмент…')};
 const fail=e=>{c.failed=true;if(c===current)error(e)};
 v.onerror=()=>fail(Error('Браузер не смог открыть видео. Попробуйте Chrome или Safari.'));
 unlocked(name+'-still.bin').then(async data=>{
  const poster=new Image();poster.src=URL.createObjectURL(new Blob([data],{type:'image/webp'}));await poster.decode();c.poster=poster;
  if(current===c){paint(poster,true);if(!c.first)paint(poster)}
 }).catch(()=>{});
 load(c).catch(fail);return c
}
function select(name){
 if(current?.name===name)return;
 current?.video.pause();note('Загрузка видео…');
 current=clips[name]||create(name);
 for(const b of all('[data-look]'))b.setAttribute('aria-pressed',String(b.dataset.look===name));
 if(current.failed){note('Видео не загрузилось.',true,true);return}
 if(current.poster){paint(current.poster,true);if(!current.first)paint(current.poster)}
 if(current.open){setFrame();if(!current.video.seeking)repaint(current)}
}
async function start(){
 const token=location.hash.slice(1);
 if(!/^[a-zA-Z0-9_-]{43}$/.test(token))return;
 note('Загрузка модели…');
 if(!crypto.subtle)throw Error('Откройте ссылку в браузере через HTTPS.');
 const bytes=Uint8Array.from(atob(token.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
 key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
 const raw=await unlocked('hall.bin');
 document.title='Путь гостя · 3D';
 for(const el of all('header,footer,.row'))el.hidden=false;
 paint=model(raw);
 for(const b of all('[data-look]'))b.onclick=()=>select(b.dataset.look);
 run.onclick=toggle;
 slider.onpointerdown=e=>{scrub=true;current.video.pause();slider.setPointerCapture(e.pointerId)};
 slider.oninput=()=>{clock(+slider.value);setFrame()};
 slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=()=>{if(scrub){scrub=false;play()}};
 document.onkeydown=e=>{
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
  if(e.code==='Digit1')select('day');if(e.code==='Digit2')select('night');
 };
 document.onvisibilitychange=()=>{if(document.hidden)current.video.pause();else play()};
 const params=new URLSearchParams(location.search);
 select(params.get('view')==='day'?'day':'night')
}
start().catch(error);

