import {FS,db,gaussian,normalize} from './model.js';
import {spectrumPair,sampleTrace,commonPeak} from './scene-data.js';

const palette={blue:'#59b9ff',amber:'#f4bc64',mint:'#45e0b3',purple:'#c6aaff',white:'#d9edfb',grid:'#29445a',box:'#21435d',screen:'#0a1c2a',base:'#182c42'};
const fix=(x,d=1)=>Number.isFinite(x)?x.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}):'−∞';
const p=(x,y,z=0)=>[x,y,z];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let threePromise=null,webglUnavailable=false;
function getThree(){return threePromise??=import('../vendor/three.module.min.js').catch(()=>null)}
function model(){return {objects:[],labels:[],extent:15,target:[0,1.3,0],angle:-.12,elev:.25}}
function cube(m,xyz,size,color,alpha=1){m.objects.push({kind:'box',xyz,size,color,alpha})}
function path(m,pts,color,width=1,alpha=1){m.objects.push({kind:'path',pts,color,width,alpha})}
function ball(m,xyz,r,color,alpha=1){m.objects.push({kind:'ball',xyz,r,color,alpha})}
function cylinder(m,xyz,length,r,color,alpha=1){m.objects.push({kind:'cylinder',xyz,length,r,color,alpha})}
function label(m,xyz,text,color=palette.white,small=false){m.labels.push({xyz,text,color,small})}
function arrow(m,a,b,color){path(m,[a,b],color,2);const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;path(m,[p(b[0]-.20*ux-.12*uy,b[1]-.20*uy+.12*ux,b[2]),b,p(b[0]-.20*ux+.12*uy,b[1]-.20*uy-.12*ux,b[2])],color,2)}
function base(m,w=14.5){cube(m,p(0,-.18,-.15),p(w,.35,2.2),palette.base);for(let x=-Math.floor(w/2);x<=w/2;x+=1)path(m,[p(x,.008,-1.2),p(x,.008,.95)],palette.grid,.6,.7);for(let z=-1;z<=1;z+=.5)path(m,[p(-w/2,.008,z),p(w/2,.008,z)],palette.grid,.6,.7)}
function scope(m,x,y,w,h,name,color,samples,scale,start,count,secondary=null){
 cube(m,p(x,y,0),p(w,h,.43),palette.box);cube(m,p(x,y,.235),p(w-.16,h-.17,.025),palette.screen);
 const z=.27,sw=w-.24,sh=h-.25;for(let j=0;j<=6;j++){const px=x-sw/2+sw*j/6;path(m,[p(px,y-sh/2,z),p(px,y+sh/2,z)],palette.grid,.6,.8)}
 for(let j=0;j<=4;j++){const py=y-sh/2+sh*j/4;path(m,[p(x-sw/2,py,z),p(x+sw/2,py,z)],palette.grid,.6,.8)}
 if(secondary)path(m,sampleTrace(secondary,start,count).map((v,i)=>p(x-sw/2+sw*i/179,y+v/scale*sh/2,z+.01)),palette.blue,1.2,.6);
 path(m,sampleTrace(samples,start,count).map((v,i)=>p(x-sw/2+sw*i/179,y+v/scale*sh/2,z+.025)),color,1.9);
 label(m,p(x,y+h/2+.26,.35),name,color);
}
function block(m,x,y,w,h,name,sub,color=palette.mint){
 cube(m,p(x,y,0),p(w,h,.65),palette.box);cube(m,p(x,y,.34),p(w-.17,h-.17,.035),palette.screen);
 if(name==='Passe-bas'){path(m,[p(x-.65,y-.1,.38),p(x-.18,y-.1,.38),p(x+.02,y-.15,.38),p(x+.23,y-.42,.38),p(x+.64,y-.42,.38)],color,2)}
 label(m,p(x,y+.22,.39),name,color);if(sub)label(m,p(x,y-(name==='Passe-bas'?.50:.27),.39),sub,palette.white,true)
}
function plus(m,x,y){ball(m,p(x,y,0),.43,palette.box);label(m,p(x,y,.45),'+',palette.white)}
function awgnModel(a,t){
 const m=model(),start=Math.floor(t*FS*.07)%a.clean.length,count=Math.round(FS*.02),scale=commonPeak(a.clean,a.noise,a.input,a.out);
 m.extent=15.3;m.target=p(0,1.85,0);m.elev=.21;
 base(m);scope(m,-5.85,1,2.35,1.48,'s(t) · propre',palette.blue,a.clean,scale,start,count);
 plus(m,-3.6,1);scope(m,-3.6,3.1,2.4,1.05,'n(t) · AWGN',palette.amber,a.noise,scale,start,count);arrow(m,p(-3.6,2.55,.3),p(-3.6,1.45,.3),palette.amber);
 arrow(m,p(-4.66,1,.3),p(-4.06,1,.3),palette.blue);
 arrow(m,p(-3.13,1,.3),p(-2.68,1,.3),palette.blue);
 scope(m,-1.46,1,2.35,1.48,'r(t) · reçu',palette.blue,a.input,scale,start,count);
 arrow(m,p(-.28,1,.3),p(.53,1,.3),palette.blue);
 block(m,1.6,1,2.0,1.7,'Passe-bas','B = '+a.B+' Hz',palette.mint);
 arrow(m,p(2.66,1,.31),p(3.52,1,.31),palette.mint);
 scope(m,4.85,1,2.6,1.48,'y(t) · filtré',palette.mint,a.out,scale,start,count);
 label(m,p(0,-.48,.75),'20 ms · échelle commune ± '+fix(scale,2)+' V',palette.white,true);
 return m
}
function thermalModel(a,t){
 const m=model();m.target=p(0,1.25,0);m.extent=13.2;m.angle=-.27;m.elev=.17;base(m,12.8);
 // Physical metaphor, not a microscopic simulation. Speed ∝ sqrt(T), bounded random-phase trajectories with zero drift.
 cylinder(m,p(-2.35,1.35,0),5.5,.83,'#aa7136',.23);
 for(const x of [-5.15,.45])cylinder(m,p(x,1.35,0),.42,.87,'#849cad');
 for(const x of [-5.9,1.2])cylinder(m,p(x,1.35,0),1.1,.19,'#adc1cc');
 const speed=Math.sqrt(a.T/290),n=42;
 for(let i=0;i<n;i++){
  const k=i*2.39996323,x=-2.35+2.4*Math.sin(k*1.7+t*speed*(.86+i%5*.11)),r=.64*Math.sqrt(((i*37)%97)/97),theta=k+t*speed*(.7+(i%4)*.23);
  ball(m,p(x,1.35+r*Math.cos(theta),r*Math.sin(theta)),.055+(i%3)*.014,palette.amber,.95);
 }
 label(m,p(-2.35,2.58,.1),'Résistance · '+fix(a.T,0)+' K',palette.amber);
 label(m,p(-2.35,.15,1.0),'Agitation symbolique · sans courant imposé',palette.white,true);
 const s=normalize(gaussian(260,a.seed),a.V*a.V*1e12),scale=commonPeak(s);
 scope(m,3.65,1.4,3.65,2.12,'Tension à vide',palette.amber,s,scale,Math.floor(t*33)%s.length,170);
 label(m,p(3.65,-.43,.85),'± '+fix(scale,2)+' µV · Vn eff. '+fix(a.V*1e6,2)+' µV',palette.white,true);
 return m
}
function cascadeModel(a,s){
 const m=model();m.extent=14.6;m.target=p(0,1.8,0);m.angle=-.22;m.elev=.25;base(m,14);
 const order=s.reverse?[s.stages[1],s.stages[0],s.stages[2]]:s.stages;
 const maxDb=Math.max(...a.trace.map(q=>10*Math.log10(Math.max(q.S,q.N))+30)),minDb=Math.min(...a.trace.map(q=>10*Math.log10(Math.min(q.S,q.N))+30))-10;
 const h=v=>1.6*(10*Math.log10(v)+30-minDb)/(maxDb-minDb);
 for(let i=0;i<4;i++){
  const x=-5.25+3.5*i,q=a.trace[i];block(m,x,.72,2.55,1.05,i?order[i-1].name:'Entrée',i?'NF '+fix(order[i-1].nf)+' dB':'Source T₀',palette.white);
  const hS=h(q.S),hN=h(q.N);cube(m,p(x-.42,1.38+hS/2,.10),p(.52,hS,.52),palette.blue);cube(m,p(x+.42,1.38+hN/2,.10),p(.52,hN,.52),palette.amber);
  label(m,p(x,3.3,.35),'SNR '+fix(q.ratio)+' dB',palette.mint);if(i<3)arrow(m,p(x+1.32,.72,.4),p(x+2.12,.72,.4),palette.mint)
 }
 label(m,p(0,-.45,1),'Bleu : signal · Ambre : bruit · hauteurs dBm, référence commune '+fix(minDb,0)+' dBm',palette.white,true);
 return m
}
function modulationModel(a,s,t){
 const m=model();m.extent=14.8;m.target=p(0,1.35,0);m.angle=-.15;m.elev=.24;base(m);
 const start=Math.floor(t*FS*.055)%a.clean.length, count=Math.round(FS*.012),scale=commonPeak(a.clean,a.received,a.signalOut,a.out);
 const name={bb:'Bande de base',am:'AM',dsb:'DSB-SC',ssb:'SSB-SC'}[s.mode];
 scope(m,-5.12,1.25,3.2,2,'Signal '+name,palette.blue,a.clean,scale,start,count);
 arrow(m,p(-3.48,1.25,.35),p(-2.92,1.25,.35),palette.blue);
 scope(m,-1.25,1.25,3.2,2,'Reçu bruité',palette.amber,a.received,scale,start,count,a.clean);
 arrow(m,p(.42,1.25,.33),p(1.02,1.25,.33),palette.blue);
 block(m,2.05,1.25,1.95,1.75,s.mode==='bb'?'Filtre BF':'Détection',s.mode==='bb'?'B':'× cos + PB');
 arrow(m,p(3.08,1.25,.33),p(3.7,1.25,.33),palette.mint);
 scope(m,5.32,1.25,3.1,2,'Message BF',palette.mint,a.out,scale,start,count,a.signalOut);
 label(m,p(0,-.45,.9),'Même échelle ± '+fix(scale,2)+' V · même fenêtre 12 ms',palette.white,true);return m
}
function angleModel(a,s,t){
 const m=model();m.extent=14.5;m.target=p(0,1.75,0);m.elev=.19;base(m);
 const z=a.sample,start=Math.floor(t*37)%z.message.length,count=192,scale=commonPeak(z.message,z.pm,z.fm);
 scope(m,-5.1,1.55,3,2,'Message m(t)',palette.blue,z.message,scale,start,count);
 block(m,-1.75,1.55,2.2,1.6,'Phase bruitée','Petit-angle',palette.purple);
 arrow(m,p(-3.55,1.55,.3),p(-2.87,1.55,.3),palette.blue);
 arrow(m,p(-.58,1.55,.3),p(.15,1.55,.3),palette.purple);
 path(m,[p(.15,.66,.3),p(.15,2.7,.3)],palette.purple,2);
 arrow(m,p(.15,2.7,.3),p(1.03,2.7,.3),palette.purple);
 arrow(m,p(.15,.66,.3),p(1.03,.66,.3),palette.mint);
 scope(m,3.3,2.7,4.3,1.53,'PM · estimation de phase',palette.purple,z.pm,scale,start,count,z.message);
 scope(m,3.3,.66,4.3,1.53,'FM · dérivée de phase',palette.mint,z.fm,scale,start,count,z.message);
 label(m,p(0,-.48,.95),'Modèle équivalent · grand SNR · échelle commune ± '+fix(scale,2),palette.white,true);return m
}
function waterfallModel(pair,after){
 const m=model(),w=10.5,h=3.45,depth=5.3; m.extent=14.5;m.target=p(0,1.55,0);m.angle=-.4;m.elev=.42;
 const set=after?pair.after:pair.before,rows=set.rows;
 const y=v=>clamp((db(v)-pair.bottom)/(pair.top-pair.bottom),0,1)*h;
 const x=i=>-w/2+w*i/(set.size-1),z=i=>depth/2-depth*i/(rows.length-1);
 m.objects.push({kind:'floor',pts:[p(-w/2,-.02,depth/2),p(w/2,-.02,depth/2),p(w/2,-.02,-depth/2),p(-w/2,-.02,-depth/2)],color:palette.base,alpha:1});
 for(let i=0;i<=6;i++){const yy=h*i/6;path(m,[p(-w/2,yy,-depth/2),p(w/2,yy,-depth/2)],palette.grid,1);
  path(m,[p(-w/2,yy,-depth/2),p(-w/2,yy,depth/2)],palette.grid,1)}
 for(let i=0;i<=8;i++){const xx=-w/2+w*i/8;path(m,[p(xx,0,-depth/2),p(xx,0,depth/2)],palette.grid,.7);
  path(m,[p(xx,0,-depth/2),p(xx,h,-depth/2)],palette.grid,.7)}
 // Plot each successive Hann window, retaining all frequency bins.
 for(let j=rows.length-1;j>=0;j--){
  const pts=Array.from(rows[j].values,(v,i)=>p(x(i),y(v),z(j)));
  m.objects.push({kind:'ribbon',pts,color:after?palette.mint:palette.blue,alpha:.18});
  path(m,pts,after?palette.mint:palette.blue,1.25,.94);
  // Highlight the useful band on the base, not a separate false signal.
  if(j===0){const b=pair.B/(FS/2)*w/2;path(m,[p(-b,.015,depth/2+.02),p(b,.015,depth/2+.02)],palette.mint,3)}
 }
 path(m,[p(-w/2,0,depth/2),p(w/2,0,depth/2)],palette.white,1.5);
 path(m,[p(-w/2,0,depth/2),p(-w/2,h,depth/2)],palette.white,1.5);
 path(m,[p(w/2,0,depth/2),p(w/2,0,-depth/2)],palette.white,1.5);
 for(const [ix,txt] of [[0,'−8.192'],[set.size/2,'0'],[set.size-1,'+8.160']])label(m,p(x(ix),-.27,depth/2+.16),txt,palette.white,true);
 label(m,p(0,-.66,depth/2+.2),'Fréquence (kHz)',palette.white,true);
 label(m,p(-w/2-.48,h+.24,depth/2),'DSP (dBW/Hz)',palette.white,true);
 label(m,p(-w/2-.55,.08,depth/2),fix(pair.bottom,0),palette.white,true);
 label(m,p(-w/2-.55,h,depth/2),fix(pair.top,0),palette.white,true);
 label(m,p(w/2+.62,0,depth/2),'0.016 s',palette.white,true);label(m,p(w/2+.65,.05,-depth/2),'0.484 s',palette.white,true);
 label(m,p(w/2+.8,0,0),'Temps',palette.white,true);
 return m
}

// Both renderers use the identical orthographic camera basis and model geometry.
function cameraFor(m,w,h,theta,elev,zoom=1){
 const target=m.target,c=Math.cos(theta),s=Math.sin(theta),ce=Math.cos(elev),se=Math.sin(elev);
 const cameraSpace=q=>{const dx=q[0]-target[0],dy=q[1]-target[1],dz=q[2]-target[2];return [c*dx-s*dz,-s*se*dx+ce*dy-c*se*dz,s*ce*dx+se*dy+c*ce*dz]};
 // Fit every visible primitive and label, with screen-space padding. No clipping at oblique angles.
 let u=0,v=0;const bound=q=>{const a=cameraSpace(q);u=Math.max(u,Math.abs(a[0]));v=Math.max(v,Math.abs(a[1]))};
 for(const o of m.objects){if(o.pts){for(const q of o.pts)bound(q);if(o.kind==='ribbon'){bound([o.pts[0][0],0,o.pts[0][2]]);bound([o.pts.at(-1)[0],0,o.pts.at(-1)[2]])}}else if(o.xyz){const dims=o.size||[o.kind==='cylinder'?o.length:o.r*2,o.r*2,o.r*2];for(const a of [-1,1])for(const b of [-1,1])for(const c0 of [-1,1])bound(o.xyz.map((x,i)=>x+[a,b,c0][i]*dims[i]/2))}}
 for(const l of m.labels)bound(l.xyz);
 const sx=Math.min((w-24)/(2*Math.max(u,m.extent/2)),(h-40)/(2*Math.max(v,.6)))*zoom;
 const project=q=>{const [x,y,d]=cameraSpace(q);return [w/2+x*sx,h/2-y*sx,d]};
 return {project,sx,target,halfW:w/(2*sx),halfH:h/(2*sx),direction:[s*ce,se,c*ce]}
}

function shade(color,factor){const n=parseInt(color.slice(1),16);const ch=v=>Math.min(255,Math.round(v*factor));return 'rgb('+ch((n>>16)&255)+','+ch((n>>8)&255)+','+ch(n&255)+')'}
function drawFallback(ctx,m,cam,w,h,dpr){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const q=cam.project,jobs=[];
 const polygon=(pts,col,alpha=1,stroke=null)=>{const v=pts.map(q);jobs.push({depth:v.reduce((s,a)=>s+a[2],0)/v.length,draw:()=>{ctx.globalAlpha=alpha;ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=col;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.8;ctx.stroke()}}})};
 for(const o of m.objects){
  if(o.kind==='floor'){const v=o.pts.map(q);ctx.globalAlpha=1;ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=o.color;ctx.fill();}
  else if(o.kind==='ribbon'){polygon([...o.pts,[o.pts.at(-1)[0],0,o.pts.at(-1)[2]],[o.pts[0][0],0,o.pts[0][2]]],o.color,o.alpha);}
  else if(o.kind==='box'){
   const [x,y,z]=o.xyz,[a,b,c]=o.size.map(v=>v/2),v=[p(x-a,y-b,z-c),p(x+a,y-b,z-c),p(x+a,y+b,z-c),p(x-a,y+b,z-c),p(x-a,y-b,z+c),p(x+a,y-b,z+c),p(x+a,y+b,z+c),p(x-a,y+b,z+c)];
   for(const [idx,f] of [[[0,1,5,4],.62],[[0,3,2,1],.66],[[0,4,7,3],.82],[[1,2,6,5],.72],[[3,7,6,2],1.35],[[4,5,6,7],1]])polygon(idx.map(i=>v[i]),shade(o.color,f),o.alpha);
  }else if(o.kind==='cylinder'){
   const [x,y,z]=o.xyz,ring=(xx,i)=>p(xx,y+o.r*Math.cos(i*Math.PI/12),z+o.r*Math.sin(i*Math.PI/12)),l=x-o.length/2,r=x+o.length/2;
   const left=[],right=[];for(let i=0;i<24;i++){left.push(ring(l,i));right.push(ring(r,i));polygon([ring(l,i),ring(l,i+1),ring(r,i+1),ring(r,i)],shade(o.color,.72+.33*Math.abs(Math.sin(i*Math.PI/12))),o.alpha)}
   polygon(left,shade(o.color,.8),o.alpha);polygon(right,shade(o.color,1.12),o.alpha);
  }else if(o.kind==='path'){
   const v=o.pts.map(q);jobs.push({depth:v.reduce((s,a)=>s+a[2],0)/v.length+.018,draw:()=>{ctx.globalAlpha=o.alpha;ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.lineWidth=o.width;ctx.strokeStyle=o.color;ctx.lineJoin='round';ctx.stroke()}});
  }else if(o.kind==='ball'){
   const [x,y,d]=q(o.xyz),r=Math.max(1.7,o.r*cam.sx);jobs.push({depth:d,draw:()=>{ctx.globalAlpha=o.alpha;const g=ctx.createRadialGradient(x-r*.3,y-r*.3,0,x,y,r);g.addColorStop(0,'#fff3cb');g.addColorStop(.32,o.color);g.addColorStop(1,shade(o.color,.62));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}});
  }
 }
 jobs.sort((a,b)=>a.depth-b.depth);for(const j of jobs)j.draw();ctx.globalAlpha=1;
}
function drawLabels(ctx,m,cam,w,h,dpr){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 for(const l of m.labels){
  const [px,py]=cam.project(l.xyz),size=clamp(cam.sx*(l.small?.22:.29),l.small?10:11,l.small?14:18);
  ctx.font=(l.small?'500 ':'650 ')+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=3;ctx.strokeStyle='#081421';ctx.strokeText(l.text,px,py);ctx.fillStyle=l.color;ctx.fillText(l.text,px,py);
 }
}

class Viewer{
 constructor(element,kind){
  this.el=element;this.kind=kind;this.model=null;this.theta=0;this.elev=0;this.zoom=1;this.dpr=1;this.play=!reduced;this.t=0;this.last=0;this.front=false;this.destroyed=false;this.three=null;this.data=null;this.drawDirty=true;
  this.canvas=document.createElement('canvas');this.labels=document.createElement('canvas');this.labels.className='scene-labels';this.canvas.className='scene-canvas';element.append(this.canvas,this.labels);this.labels.setAttribute('aria-hidden','true');this.canvas.setAttribute('aria-hidden','true');
  this.observer=new ResizeObserver(()=>{this.drawDirty=true;this.draw()});this.observer.observe(element);
  this.visObs=new IntersectionObserver(e=>{this.visible=e[0].isIntersecting;this.drawDirty=true});this.visObs.observe(element);this.visible=true;
  element.addEventListener('pointerdown',this.down=e=>{if(e.pointerType!=='mouse')return;this.drag={x:e.clientX,y:e.clientY,theta:this.theta,elev:this.elev};element.setPointerCapture(e.pointerId)});
  element.addEventListener('pointermove',this.move=e=>{if(!this.drag)return;this.theta=clamp(this.drag.theta+(e.clientX-this.drag.x)*.004,-.62,.62);this.elev=clamp(this.drag.elev+(e.clientY-this.drag.y)*.003,.02,.62);this.front=false;this.drawDirty=true;this.draw()});
  element.addEventListener('pointerup',this.up=()=>{this.drag=null});element.addEventListener('pointercancel',this.up);
  this.frame=ts=>{if(this.destroyed)return;this.raf=requestAnimationFrame(this.frame);if(!this.visible||document.hidden)return;const delta=this.last?ts-this.last:0;if(delta>=120){this.last=ts;if(this.play&&this.kind!=='waterfall'&&this.kind!=='cascade'){this.t+=Math.min(delta,180)/1000;this.rebuild(false)}else if(this.drawDirty)this.draw()}else if(this.drawDirty)this.draw()};
  this.raf=requestAnimationFrame(this.frame);
  getThree().then(T=>{if(!T||this.destroyed||webglUnavailable)return;try{
   const cv=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'});
   cv.className='scene-canvas';cv.setAttribute('aria-hidden','true');const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,80),root=new T.Group();
   scene.add(root,new T.AmbientLight(0xffffff,1.5));const key=new T.DirectionalLight(0xdaefff,2);key.position.set(-3,7,6);scene.add(key);
   this.canvas.replaceWith(cv);this.canvas=cv;this.three={T,renderer,scene,camera,root};this.w=0;this.geometryDirty=true;cv.addEventListener('webglcontextlost',e=>{e.preventDefault();this.fallback()},{once:true});this.syncQuality();this.drawDirty=true;this.draw();
  }catch{webglUnavailable=true;this.syncQuality()}});
 }
 syncQuality(){const e=this.el.closest('.spatial-panel')?.querySelector('.render-badge');if(e)e.textContent=this.three?'Three.js · WebGL':'Projection 3D · Canvas'}
 fallback(){if(this.destroyed)return;const old=this.three;this.three=null;const cv=document.createElement('canvas');cv.className='scene-canvas';cv.setAttribute('aria-hidden','true');this.canvas.replaceWith(cv);this.canvas=cv;try{old?.renderer.dispose()}catch{}this.syncQuality();this.drawDirty=true;this.draw()}
 set(data,state){this.data=data;this.state=state;this.pair=this.kind==='waterfall'?spectrumPair(data):null;this.rebuild(true)}
 rebuild(reset){if(!this.data)return;const d=this.data,s=this.state,t=this.t;
  this.model=this.kind==='awgn'?awgnModel(d,t):this.kind==='thermal'?thermalModel(d,t):this.kind==='cascade'?cascadeModel(d,s):this.kind==='mod'?modulationModel(d,s,t):this.kind==='angle'?angleModel(d,s,t):waterfallModel(this.pair,this.after);
  if(!this.init||reset==='camera'){this.theta=this.model.angle;this.elev=this.model.elev;this.init=true}
  this.geometryDirty=true;this.drawDirty=true;this.draw()
 }
 resetCamera(){this.theta=this.model.angle;this.elev=this.model.elev;this.zoom=1;this.front=false;this.drawDirty=true;this.draw()}
 rotate(by){this.theta=clamp(this.theta+by,-.62,.62);this.front=false;this.drawDirty=true;this.draw()}
 toggleFront(){this.front=!this.front;if(this.front){this.theta=0;this.elev=this.kind==='waterfall'?1.37:0}else{this.theta=this.model.angle;this.elev=this.model.elev}this.drawDirty=true;this.draw();return this.front}
 updateGeometry(){
  const {T,root}=this.three;for(const o of [...root.children]){root.remove(o);o.geometry?.dispose();o.material?.dispose()}
  for(const o of this.model.objects){
   let obj;const params={color:o.color,transparent:o.alpha<1,opacity:o.alpha,depthWrite:o.alpha>=1};
   if(o.kind==='floor'||o.kind==='ribbon'){
    const pts=o.kind==='floor'?o.pts:o.pts.flatMap(v=>[v,[v[0],0,v[2]]]),vertices=pts.flat(),indices=[];
    if(o.kind==='floor')indices.push(0,1,2,0,2,3);else for(let i=0;i<pts.length-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setIndex(indices);obj=new T.Mesh(geom,new T.MeshBasicMaterial({...params,side:T.DoubleSide}));}
   else if(o.kind==='path'){const geom=new T.BufferGeometry().setFromPoints(o.pts.map(v=>new T.Vector3(...v)));obj=new T.Line(geom,new T.LineBasicMaterial(params))}
   else{
    const geom=o.kind==='box'?new T.BoxGeometry(...o.size):o.kind==='cylinder'?new T.CylinderGeometry(o.r,o.r,o.length,32):new T.SphereGeometry(o.r,12,8);
    obj=new T.Mesh(geom,new T.MeshStandardMaterial({...params,roughness:.43,metalness:o.kind==='cylinder'?.35:.05}));
    if(o.kind==='cylinder')obj.rotation.z=Math.PI/2;obj.position.set(...o.xyz)
   }
   root.add(obj);
  }this.geometryDirty=false
 }
 draw(){
  if(this.destroyed||!this.model)return;const w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,1.6);const cam=cameraFor(this.model,w,h,this.theta,this.elev,this.zoom);
  try{
   if(this.three){const {renderer,scene,camera}=this.three;if(this.geometryDirty)this.updateGeometry();if(this.w!==w||this.h!==h||this.dpr!==dpr){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
    const [x,y,z]=cam.target,dir=cam.direction;camera.left=-cam.halfW;camera.right=cam.halfW;camera.top=cam.halfH;camera.bottom=-cam.halfH;camera.position.set(x+dir[0]*30,y+dir[1]*30,z+dir[2]*30);camera.lookAt(x,y,z);camera.updateProjectionMatrix();renderer.render(scene,camera);
   }else{if(this.canvas.width!==Math.round(w*dpr)||this.canvas.height!==Math.round(h*dpr)){this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr)}drawFallback(this.canvas.getContext('2d'),this.model,cam,w,h,dpr)}
  }catch(e){if(this.three){this.fallback();return}else{console.error(e);return}}
  if(this.labels.width!==Math.round(w*dpr)||this.labels.height!==Math.round(h*dpr)){this.labels.width=Math.round(w*dpr);this.labels.height=Math.round(h*dpr)}drawLabels(this.labels.getContext('2d'),this.model,cam,w,h,dpr);
  this.dpr=dpr;this.w=w;this.h=h;this.drawDirty=false;this.el.dataset.ready='true';this.syncQuality()
 }
 dispose(){this.destroyed=true;cancelAnimationFrame(this.raf);this.observer.disconnect();this.visObs.disconnect();if(this.three){this.three.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.three.renderer.dispose();this.three.renderer.forceContextLoss()}this.el.replaceChildren()}
}

const copy={
 awgn:['Illustration du canal','Signal propre, addition de bruit, puis filtrage du signal reçu. Les quatre traces affichent la même fenêtre de 20 ms et la même échelle verticale.'],
 thermal:['À l’intérieur d’une résistance','Les porteurs symboliques s’agitent plus vite quand T augmente. Leurs positions ne sont pas des mesures ni une simulation microscopique. La trace est un tirage normalisé de tension à vide.'],
 cascade:['Le bruit s’accumule dans la chaîne','Les colonnes sont les puissances en dBm (origine commune indiquée), à la sortie de chaque étage. Le SNR est leur différence en dB.'],
 mod:['Du signal modulé au message','Les traces proviennent du modèle numérique. Réception bruitée puis détection synchrone et filtrage idéal.'],
 angle:['De la phase bruitée aux messages FM et PM','Les formes FM/PM sont les résultats du modèle équivalent petit-angle. Elles ne représentent pas une simulation complète du récepteur RF.']
};
let hero=null,water=null;
function makePanel(host,kind,title,desc){
 host.innerHTML='<article class="panel spatial-panel '+(kind==='waterfall'?'waterfall-panel':'hero-panel')+'"><div class="head"><div><p class="eyebrow">'+(kind==='waterfall'?'SPECTROGRAMME EN RELIEF':'BANC INTERACTIF · V2')+'</p><h3>'+title+'</h3></div><span class="tag render-badge">Projection 3D · Canvas</span></div><p class="spatial-lead">'+desc+'</p><div class="spatial-viewport" role="img" aria-label="'+title+'" tabindex="0"></div><div class="spatial-tools"></div><p class="caption spatial-note"></p></article>';
 const view=new Viewer(host.querySelector('.spatial-viewport'),kind),bar=host.querySelector('.spatial-tools'),note=host.querySelector('.spatial-note');
 const button=(txt,fn,aria)=>{const b=document.createElement('button');b.className='secondary';b.textContent=txt;if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;bar.append(b);return b};
 if(kind!=='waterfall'&&kind!=='cascade'){
  const play=button(view.play?'Ⅱ Pause':'▶ Lire',()=>{view.play=!view.play;play.textContent=view.play?'Ⅱ Pause':'▶ Lire';play.setAttribute('aria-pressed',String(view.play))});play.setAttribute('aria-pressed',String(view.play));
 }else if(kind==='waterfall'){
  const b1=button('Avant filtre',()=>{view.after=false;view.rebuild(false);b1.setAttribute('aria-pressed','true');b2.setAttribute('aria-pressed','false')});const b2=button('Après filtre',()=>{view.after=true;view.rebuild(false);b1.setAttribute('aria-pressed','false');b2.setAttribute('aria-pressed','true')});b1.setAttribute('aria-pressed','true');b2.setAttribute('aria-pressed','false');
 }
 const faceName=kind==='waterfall'?'Vue du dessus':'Vue 2D (face)';const front=button(faceName,()=>{const r=view.toggleFront();front.textContent=r?'Vue 3D':faceName;front.setAttribute('aria-pressed',String(r))});front.setAttribute('aria-pressed','false');
 button('↶',()=>{view.rotate(-.15);front.textContent=faceName;front.setAttribute('aria-pressed','false')},'Tourner vers la gauche');button('↷',()=>{view.rotate(.15);front.textContent=faceName;front.setAttribute('aria-pressed','false')},'Tourner vers la droite');button('Réinitialiser la vue',()=>{view.resetCamera();front.textContent=faceName;front.setAttribute('aria-pressed','false')});
 view.el.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();view.rotate(e.key==='ArrowLeft'?-.12:.12)}else if(e.key==='Home'){e.preventDefault();view.resetCamera()}};
 note.textContent=kind==='waterfall'?'16 fenêtres de Hann successives de 512 échantillons · DSP bilatérale, R = 1 Ω · plancher d’affichage à 70 dB sous la borne supérieure. Le trait vert au bord repère la bande ±B.':'Glisser à la souris ou utiliser les boutons de rotation. Les signaux et mesures changent avec les paramètres du labo.';
 return view
}
export function mountSpatial(mode){
 hero?.dispose();water?.dispose();hero=water=null;
 const holder=document.getElementById('spatialHero');if(!holder)return;
 hero=makePanel(holder,mode,...copy[mode]);
 if(mode==='awgn'){const host=document.createElement('div');host.id='spatialWater';document.getElementById('visuals').prepend(host);water=makePanel(host,'waterfall','DSP simulée · fréquence × temps','Chaque rangée est une FFT fenêtrée du signal complet. Compare avant et après le passe-bas à la même échelle.')}
}
export function updateSpatial(mode,data,state){
 if(hero?.kind===mode)hero.set(data,state);if(mode==='awgn'&&water)water.set(data,state)
}
