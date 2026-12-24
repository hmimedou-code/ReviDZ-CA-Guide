import {stages,topology} from './model.js';
const NS='http://www.w3.org/2000/svg', COL={rf:'#55baff',fi:'#45e0b3',bb:'#b9a4ff',lo:'#ffc66d'};
const kind=(id,s)=>id.startsWith('lo')?'lo':id==='bf'||id==='demod'||id==='dsp'||id.startsWith('lpf')?'bb':id==='fi'||id==='fi2'||id==='ifamp'||id==='mix2'?'fi':id.startsWith('mix')?(s.mode==='homo'?'bb':'fi'):'rf';
const glyph={antenna:'⌁',amp:'▷',filter:'∿',mix:'⊗',osc:'∿',demod:'◈',speaker:'◖))',dsp:'I/Q'};
function E(tag,attrs={},text=''){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e}
export class SoftwareBench{
 constructor(el,onSelect){this.el=el;this.onSelect=onSelect;this.angle=.15;this.zoom=1;this.running=!matchMedia('(prefers-reduced-motion: reduce)').matches;this.active=true;this.visible=true;el.replaceChildren();this.svg=E('svg',{role:'group','aria-label':'Projection 3D interactive des blocs, caméra orientable',width:'100%',height:'100%'});el.append(this.svg);
 new ResizeObserver(()=>this.resize()).observe(el);new IntersectionObserver(es=>{this.visible=es[0].isIntersecting;this.setRunning(this.running)}).observe(el);document.addEventListener('visibilitychange',()=>this.setRunning(this.running));}
 set(s,selected){this.s=s;this.selected=selected;this.draw()}
 draw(){if(!this.s||!this.active)return;const {s,selected}=this,topo=topology(s),w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;
 const nodes=new Map(),dx=2.12,len=topo.main.length,ang=this.angle,c=Math.cos(ang),sn=Math.sin(ang),mobile=w<550;
 topo.main.forEach((id,i)=>nodes.set(id,{id,x:(i-(len-1)/2)*dx,z:-.5}));
 for(const b of topo.branches)if(b.id.startsWith('lo')){const target=nodes.get(b.to);nodes.set(b.id,{id:b.id,x:target.x-(s.mode==='homo'&&s.iq?1.45:0),z:s.mode==='homo'&&s.iq?4.5:3.2})}else{nodes.set(b.id,{id:b.id,x:nodes.get(b.from).x+dx,z:2.7});nodes.set(b.after,{id:b.after,x:nodes.get(b.to).x-dx,z:2.7})}
 const focus=nodes.get(selected)||{x:0,z:0},cx=mobile?focus.x:0,cz=mobile?Math.max(.4,focus.z*.45):s.mode==='direct'?-.25:.85;
 const width=len*dx+1.6,dep=s.mode==='direct'?3.3:s.mode==='homo'&&s.iq?8.4:6.5,fit=mobile?Math.max(5.8,w/h*4.15):Math.max(width*1.05,w/h*(s.mode==='direct'?5.1:5.5)),scale=Math.min(w/fit,(h-35)/(mobile?4.5:(dep*.56+width*.56*Math.abs(sn)+1.9)))*this.zoom;
 const proj=(x,y,z)=>{x-=cx;z-=cz;return [w/2+scale*(x*c+z*sn),h*.52+scale*((z*c-x*sn)*.56-y*.84)]};
 const pts=v=>v.map(a=>proj(...a).join(',')).join(' ');
 this.svg.replaceChildren();this.svg.setAttribute('viewBox','0 0 '+w+' '+h);
 const defs=E('defs');for(const [id,from,to]of [['front','#28516c','#172d44'],['frontActive','#287b70','#173c43'],['top','#6899b4','#315e76'],['topActive','#78f7d2','#2ab997'],['side','#17364d','#0e2133'],['base','#19374b','#0e2536']]){const g=E('linearGradient',{id,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});g.append(E('stop',{offset:'0%','stop-color':from}),E('stop',{offset:'100%','stop-color':to}));defs.append(g)}this.svg.append(defs);
 const rect=(x1,z1,x2,z2,y,fill,stroke)=>E('polygon',{points:pts([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]]),fill,stroke,'stroke-width':'1'});
 this.svg.append(rect(-width/2,-dep/2+.85,width/2,dep/2+.85,0,'url(#base)','#345b70'));
 for(let x=-width/2+1;x<width/2;x++){const a=proj(x,.01,-dep/2+.85),b=proj(x,.01,dep/2+.85);this.svg.append(E('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#28485a','stroke-width':'.75'}))}
 for(let z=-dep/2+1+.85;z<dep/2+.85;z++){const a=proj(-width/2,.01,z),b=proj(width/2,.01,z);this.svg.append(E('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#28485a','stroke-width':'.75'}))}
 const edge=(aid,bid,k)=>{const a=nodes.get(aid),b=nodes.get(bid);if(!a||!b)return;const dx=b.x-a.x,dz=b.z-a.z,mag=Math.hypot(dx,dz);const A=proj(a.x+.75*dx/mag,.45,a.z+.75*dz/mag),B=proj(b.x-.74*dx/mag,.45,b.z-.74*dz/mag),d='M '+A.join(' ')+' L '+B.join(' '),col=COL[k];
 this.svg.append(E('path',{d,fill:'none',stroke:col,'stroke-width':3,'stroke-linecap':'round',opacity:'.93'}));const vx=B[0]-A[0],vy=B[1]-A[1],m=Math.hypot(vx,vy)||1,ux=vx/m,uy=vy/m;this.svg.append(E('polygon',{points:[B,[B[0]-9*ux-4*uy,B[1]-9*uy+4*ux],[B[0]-9*ux+4*uy,B[1]-9*uy-4*ux]].map(p=>p.join(',')).join(' '),fill:col}));const circle=E('circle',{r:3.8,fill:'#effffc',cx:0,cy:0});circle.append(E('animateMotion',{path:d,dur:'1.65s',repeatCount:'indefinite'}));this.svg.append(circle)};
 for(let i=1;i<topo.main.length;i++)edge(topo.main[i-1],topo.main[i],kind(topo.main[i-1],s));
 for(const b of topo.branches)if(b.id.startsWith('lo'))edge(b.id,b.to,'lo');else{edge(b.from,b.id,'rf');edge(b.id,b.after,'bb');edge(b.after,b.to,'bb');edge(b.lo,b.id,'lo')}
 const sorted=[...nodes.values()].sort((a,b)=>(a.z*c-a.x*sn)-(b.z*c-b.x*sn));
 for(const n of sorted){const {id,x,z}=n,active=id===selected,col=active?'#7effdc':COL[kind(id,s)],g=E('g',{role:'button',tabindex:0,'aria-label':stages[id].label,'aria-pressed':String(active),class:'projected-block'});const x1=x-.74,x2=x+.74,z1=z-.52,z2=z+.52,y0=.05,y1=.99;
  const poly=(p,fill)=>E('polygon',{points:pts(p),fill,stroke:col,'stroke-width':active?2.3:1.1,'stroke-linejoin':'round'});
  g.append(poly([[x1,y0,z2],[x2,y0,z2],[x2,y1,z2],[x1,y1,z2]],active?'url(#frontActive)':'url(#front)'));
  const side=ang>=0?x2:x1;g.append(poly([[side,y0,z1],[side,y0,z2],[side,y1,z2],[side,y1,z1]],'url(#side)'));
  g.append(poly([[x1,y1,z1],[x2,y1,z1],[x2,y1,z2],[x1,y1,z2]],active?'url(#topActive)':'url(#top)'));
  const p=proj(x,.54,z2+.02);g.append(E('text',{x:p[0],y:p[1],fill:'#eaf7fc','font-size':Math.max(16,scale*.64),'font-weight':'700','text-anchor':'middle','dominant-baseline':'middle','pointer-events':'none'},glyph[stages[id].symbol]||'•'));
  const q=id==='antenna'||id.startsWith('lo')?proj(x,.02,z2+.26):proj(x,1.33,z1);g.append(E('text',{x:q[0],y:q[1]+(id==='antenna'||id.startsWith('lo')?12:0),fill:active?'#8affd9':'#f3f7fa','font-size':Math.max(11,Math.min(15,scale*.29)),'font-weight':'700','text-anchor':'middle','paint-order':'stroke',stroke:'#081624','stroke-width':'3','pointer-events':'none'},stages[id].short));
  if(id==='antenna'){const A=proj(x,y1,z),B=proj(x,y1+1.2,z);let a=proj(x-.55,y1+1.6,z),b=proj(x+.55,y1+1.6,z);g.append(E('path',{d:'M '+A.join(' ')+' L '+B.join(' ')+' M '+a.join(' ')+' L '+B.join(' ')+' L '+b.join(' '),stroke:'#c4e2ef','stroke-width':3,fill:'none','stroke-linecap':'round'}))}
  g.addEventListener('click',()=>this.onSelect(id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.onSelect(id)}});this.svg.append(g);
 }
 this.el.dataset.ready='true';this.setRunning(this.running)
 }
 resize(){this.draw()}
 rotate(){this.angle=this.angle>.36?-.3:this.angle+.22;this.draw()}
 scale(f){this.zoom=Math.max(.65,Math.min(2,this.zoom*f));this.draw()}
 reset(){this.angle=.15;this.zoom=1;this.draw()}
 setRunning(v){this.running=v;try{if(v&&this.visible&&this.active&&!document.hidden)this.svg.unpauseAnimations();else this.svg.pauseAnimations()}catch{}}
 setActive(v){this.active=v;this.setRunning(this.running);if(v)this.draw()}
}
