export const C={blue:'#59b9ff',mint:'#45e0b3',amber:'#f4c479',purple:'#c6aaff',muted:'#a9bdcb'};
function setup(id){const canvas=document.getElementById(id);if(!canvas)return null;const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return null;if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h,l:53,r:w-14,t:16,b:h-29}}
const fmt=v=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:2});
export function chart(id,series,opts={}){
 const o=setup(id);if(!o)return;const {ctx,l,r,t,b,h}=o;
 const all=series.flatMap(s=>s.data),xs=all.map(v=>v.x),ys=all.map(v=>v.y).filter(Number.isFinite),xlo=opts.xmin??Math.min(...xs),xhi=opts.xmax??Math.max(...xs),ylo=opts.ymin??Math.min(...ys),yhi=opts.ymax??Math.max(...ys);
 const X=x=>l+(x-xlo)/(xhi-xlo||1)*(r-l),Y=y=>b-(y-ylo)/(yhi-ylo||1)*(b-t);
 if(opts.zone){ctx.fillStyle='#45e0b318';ctx.fillRect(X(opts.zone[0]),t,X(opts.zone[1])-X(opts.zone[0]),b-t)}
 ctx.font='11px system-ui';ctx.strokeStyle='#294457';ctx.fillStyle=C.muted;ctx.lineWidth=1;
 for(let i=0;i<=4;i++){const v=ylo+(yhi-ylo)*i/4,y=Y(v);ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.textAlign='right';ctx.fillText(opts.yfmt?opts.yfmt(v):fmt(v),l-6,y+4)}
 for(let i=0;i<=4;i++){const v=xlo+(xhi-xlo)*i/4,x=X(v);ctx.beginPath();ctx.moveTo(x,t);ctx.lineTo(x,b);ctx.stroke();ctx.textAlign='center';ctx.fillText(opts.xfmt?opts.xfmt(v):fmt(v),x,b+16)}
 ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
 for(const s of series){ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.width||1.8;ctx.globalAlpha=s.alpha??1;ctx.setLineDash(s.dash||[]);
  if(s.bars){for(const p of s.data){const bw=Math.max(2,Math.abs(X(p.x+s.bars/2)-X(p.x-s.bars/2))-1);ctx.fillRect(X(p.x)-bw/2,Y(p.y),bw,Y(ylo)-Y(p.y))}}
  else{let begun=false;ctx.beginPath();for(const p of s.data){if(!Number.isFinite(p.y)){begun=false;continue}if(!begun){ctx.moveTo(X(p.x),Y(p.y));begun=true}else ctx.lineTo(X(p.x),Y(p.y))}ctx.stroke()}
 }
 ctx.restore();ctx.globalAlpha=1;ctx.setLineDash([]);
 ctx.fillStyle=C.muted;ctx.font='11px system-ui';ctx.textAlign='right';ctx.fillText(opts.xunit||'',r,h-2);
 if(opts.yunit){ctx.textAlign='left';ctx.fillText(opts.yunit,3,11)}
}
export function points(a,fs,ms=20){const n=Math.min(a.length,Math.round(fs*ms/1000));return Array.from({length:n},(_,i)=>({x:i*1000/fs,y:a[i]}))}
export function line(data,color,extra={}){return {data,color,...extra}}
