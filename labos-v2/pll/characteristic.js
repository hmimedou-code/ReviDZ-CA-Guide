import {equilibrium,metrics} from './model.js';
const blue='#59b9ff', green='#45e0b3', amber='#f0c579', muted='#a9bdcb';
export function characteristicBounds(p,mode){
 const eq=equilibrium(p),pd=mode==='pd';
 return {xmin:pd?-180:Math.min(4,Math.floor(eq.lower)-1),xmax:pd?180:Math.max(14,Math.ceil(eq.upper)+1),ymin:mode==='f'?Math.min(0,Math.floor(eq.lower)-1):-1.2,ymax:mode==='f'?Math.max(15,Math.ceil(eq.upper)+1):1.2};
}
export function plotCharacteristic(c,mode,s,p,trail=[]){
 const m=metrics(s,p),eq=equilibrium(p),rect=c.getBoundingClientRect(),w=rect.width,h=rect.height,dpi=Math.min(2,devicePixelRatio||1);
 if(w<1||h<1)return;
 const {xmin,xmax,ymin,ymax}=characteristicBounds(p,mode);
 const l=46,r=w-18,t=26,b=h-38,pd=mode==='pd',axis=mode==='f'?'fₒ (Hz)':pd?'u_d (V)':'u (V)';
 const X=x=>l+(x-xmin)/(xmax-xmin)*(r-l),Y=y=>b-(y-ymin)/(ymax-ymin)*(b-t);
 if(c.width!==Math.round(w*dpi)||c.height!==Math.round(h*dpi)){c.width=Math.round(w*dpi);c.height=Math.round(h*dpi)}
 const ctx=c.getContext('2d');ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h);
 ctx.font='12px system-ui';ctx.fillStyle=muted;ctx.textAlign='left';ctx.fillText(axis,8,15);
 ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
 if(!pd){
  ctx.fillStyle='rgba(240,197,121,.075)';ctx.fillRect(l,t,r-l,b-t);
  ctx.fillStyle='rgba(69,224,179,.13)';ctx.fillRect(X(eq.lower),t,X(eq.upper)-X(eq.lower),b-t);
 }else{ctx.fillStyle='rgba(69,224,179,.10)';ctx.fillRect(X(-90),t,X(90)-X(-90),b-t)}
 ctx.restore();
 ctx.lineWidth=1;ctx.strokeStyle='#30465a';ctx.fillStyle=muted;
 for(let i=0;i<=4;i++){let y=ymax-i*(ymax-ymin)/4;ctx.beginPath();ctx.moveTo(l,Y(y));ctx.lineTo(r,Y(y));ctx.stroke();ctx.textAlign='right';ctx.fillText(y.toLocaleString('fr-FR',{maximumFractionDigits:1}),l-7,Y(y)+4)}
 for(let i=0;i<=4;i++){let x=xmin+i*(xmax-xmin)/4;ctx.beginPath();ctx.moveTo(X(x),t);ctx.lineTo(X(x),b);ctx.stroke();ctx.textAlign='center';ctx.fillText(x.toLocaleString('fr-FR',{maximumFractionDigits:1}),X(x),b+16)}
 function line(x1,y1,x2,y2,color,width=2,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(X(x1),Y(y1));ctx.lineTo(X(x2),Y(y2));ctx.stroke();ctx.setLineDash([])}
 function dot(x,y,color,radius=5,open=false){ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(x),Y(y),radius,0,2*Math.PI);open?ctx.stroke():ctx.fill()}
 function curve(a,z,color,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.setLineDash(dash);ctx.beginPath();for(let i=0;i<=120;i++){const x=a+(z-a)*i/120,y=p.kd*Math.sin(x*Math.PI/180);i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y))}ctx.stroke();ctx.setLineDash([])}
 if(pd){curve(-180,-90,muted,[5,4]);curve(-90,90,green);curve(90,180,muted,[5,4]);dot(m.phase*180/Math.PI,m.det,amber,6)}
 else{
  const calc=x=>mode==='f'?x:(x-p.f0)/p.kv;
  line(eq.lower,ymin,eq.lower,ymax,amber,1.5,[5,5]);line(eq.upper,ymin,eq.upper,ymax,amber,1.5,[5,5]);
  line(p.f0,ymin,p.f0,ymax,blue,1,[3,4]);
  line(eq.lower,calc(eq.lower),eq.upper,calc(eq.upper),green,3);
  dot(eq.lower,calc(eq.lower),green,4,true);dot(eq.upper,calc(eq.upper),green,4,true);
  if(trail.length>1){ctx.strokeStyle=blue;ctx.globalAlpha=.65;ctx.lineWidth=1.3;ctx.beginPath();for(let i=0;i<trail.length;i++){const v=trail[i];const x=X(v.ref),y=Y(mode==='f'?v.f:v.u);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.globalAlpha=1}
  if(eq.stable)dot(p.fref,calc(p.fref),green,5,true);
  dot(p.fref,mode==='f'?m.f:s.u,amber,6);
  ctx.fillStyle=amber;ctx.font='11px system-ui';ctx.textAlign='center';
  for(const [f,label] of [[eq.lower,'f min'],[eq.upper,'f max']])ctx.fillText(label,Math.max(l+12,Math.min(r-12,X(f))),t-6);
 }
 ctx.fillStyle=muted;ctx.textAlign='right';ctx.font='12px system-ui';ctx.fillText(pd?'Δφ (°)':'fᵢ (Hz)',r,h-5);
 return {xmin,xmax,l,r};
}
