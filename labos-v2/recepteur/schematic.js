import {topology,stages,numbers} from './model.js';
const SVG_NS='http://www.w3.org/2000/svg';
const S_COL={rf:'#55baff',fi:'#45e0b3',bb:'#b9a4ff',lo:'#ffc66d'};
const svgEl=(tag,attrs={},text='')=>{const el=document.createElementNS(SVG_NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;return el};
const stageKind=(id,s)=>id.startsWith('lo')?'lo':id==='bf'||id==='demod'||id==='dsp'||id.startsWith('lpf')?'bb':id==='fi'||id==='fi2'||id==='ifamp'||id==='mix2'?'fi':id.startsWith('mix')?(s.mode==='homo'?'bb':'fi'):'rf';
const labels={antenna:['Antenne'],lna:['LNA'],rf:['Filtre RF'],chan:['Filtre','canal'],mix:['Mélangeur'],lo:['OL'],fi:['Filtre FI'],ifamp:['Ampli FI'],mix2:['Mélangeur','2'],lo2:['OL₂'],fi2:['Filtre FI₂'],demod:['Démod.'],bf:['Ampli BF'],mixI:['Mél. I'],mixQ:['Mél. Q'],lpfI:['Passe-bas I'],lpfQ:['Passe-bas Q'],dsp:['I/Q · DSP']};
const num=(v,d=1)=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:d});
function symbol(g,id,x,y){
 const kind=stages[id].symbol,icon=svgEl('g',{transform:'translate('+x+' '+y+')',fill:'none',stroke:'#eaf5ff','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'});
 const path=d=>icon.append(svgEl('path',{d}));
 if(kind==='antenna'){path('M 0 14 L 0 -12 M -13 -10 L 0 1 L 13 -10');path('M -8 15 H 8')}
 else if(kind==='amp'){path('M -12 -13 L 15 0 L -12 13 Z')}
 else if(kind==='filter'){path('M -17 -8 Q -10 -16 -2 -8 T 16 -8 M -17 1 Q -10 -7 -2 1 T 16 1 M -17 10 Q -10 2 -2 10 T 16 10')}
 else if(kind==='mix'){icon.append(svgEl('circle',{r:15}));path('M -9 -9 L 9 9 M -9 9 L 9 -9')}
 else if(kind==='osc'){icon.append(svgEl('circle',{r:15}));path('M -12 0 Q -6 -12 0 0 T 12 0')}
 else if(kind==='demod'){path('M -15 -12 L 9 0 L -15 12 Z M 10 -14 V 14');path('M -5 0 H 17')}
 else if(kind==='speaker'){path('M -16 -5 H -7 L 3 -13 V 13 L -7 5 H -16 Z M 8 -8 Q 16 0 8 8 M 13 -13 Q 24 0 13 13')}
 else if(kind==='dsp'){icon.append(svgEl('text',{x:0,y:6,fill:'#eaf5ff',stroke:'none','text-anchor':'middle','font-size':20,'font-weight':800},'I/Q'))}
 g.append(icon);
}
export function drawSchematic(container,s,selected,running,onSelect){
 const t=topology(s),n=numbers(s),iq=s.mode==='homo'&&s.iq,hasLO=s.mode!=='direct',length=t.main.length,step=112,blockW=86,blockH=76;
 const w=Math.max(590,length*step+32),height=iq?355:hasLO?300:190,baseY=iq?82:84,start=(w-(length-1)*step)/2;
 const nodes=new Map(t.main.map((id,i)=>[id,{x:start+i*step,y:baseY}]));
 for(const b of t.branches){if(b.id.startsWith('lo')){nodes.set(b.id,{x:nodes.get(b.to).x,y:iq?166:211})}else{nodes.set(b.id,{x:nodes.get(b.from).x+step,y:250});nodes.set(b.after,{x:nodes.get(b.to).x-step,y:250})}}
 const prev=container.querySelector('svg'),old=container.scrollLeft,changed=container.dataset.selected!==selected||container.dataset.mode!==s.mode+':'+s.variant+':'+s.iq;
 const svg=svgEl('svg',{class:'diagram2d',viewBox:'0 0 '+w+' '+height,role:'group','aria-label':'Schéma de réception : chaîne principale horizontale, branches oscillateurs et quadrature.'});
 svg.style.setProperty('--diagram-min',Math.min(w,Math.max(590,length*94))+'px');
 const defs=svgEl('defs');
 for(const [id,c1,c2] of [['sFace','#254c68','#132d42'],['sActive','#256e63','#123e43'],['sTop','#6194b7','#2a5677'],['sTopActive','#64f3c7','#258f7b']]){const grad=svgEl('linearGradient',{id,x1:'0',y1:'0',x2:'0',y2:'1'});grad.append(svgEl('stop',{offset:'0%','stop-color':c1}),svgEl('stop',{offset:'100%','stop-color':c2}));defs.append(grad)}
 for(const [k,c] of Object.entries(S_COL)){const marker=svgEl('marker',{id:'sArrow-'+k,markerWidth:8,markerHeight:8,refX:7,refY:3,orient:'auto',markerUnits:'userSpaceOnUse'});marker.append(svgEl('path',{d:'M 0 0 L 8 3 L 0 6 Z',fill:c}));defs.append(marker)}
 svg.append(defs);
 function wire(points,key,animate=true){
  const d=points.map((p,i)=>(i?'L ':'M ')+p[0]+' '+p[1]).join(' '),col=S_COL[key];
  svg.append(svgEl('path',{d,fill:'none',stroke:col,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round','marker-end':'url(#sArrow-'+key+')'}));
  if(animate){const dot=svgEl('circle',{r:3.1,fill:'#eafefa'});dot.append(svgEl('animateMotion',{path:d,dur:'1.5s',repeatCount:'indefinite'}));svg.append(dot)}
 }
 const dot=(x,y,key)=>svg.append(svgEl('circle',{cx:x,cy:y,r:4,fill:S_COL[key]}));
 // The RF/IF/BF signal chain never wraps. Only real branches leave the main row.
 t.main.forEach((id,i)=>{if(i===0)return;const a=t.main[i-1],A=nodes.get(a),B=nodes.get(id);wire([[A.x+blockW/2,A.y],[B.x-blockW/2-3,B.y]],stageKind(a,s))});
 for(const b of t.branches){
  if(b.id.startsWith('lo')){const A=nodes.get(b.id),B=nodes.get(b.to);const dy=iq?27:blockH/2;wire([[A.x,A.y-dy],[B.x,B.y+blockH/2+3]],'lo');if(iq){svg.append(svgEl('text',{x:A.x+12,y:139,fill:S_COL.lo,'font-size':11},'0°'))}}
  else{const A=nodes.get(b.from),Q=nodes.get(b.id),L=nodes.get(b.after),D=nodes.get(b.to),OL=nodes.get(b.lo),split=(A.x+Q.x)/2,join=(L.x+D.x)/2;
    // Fan-out from LNA and join at the DSP with explicit junctions.
    dot(split,A.y,'rf');wire([[split,A.y],[split,Q.y],[Q.x-blockW/2-3,Q.y]],'rf');
    wire([[Q.x+blockW/2,Q.y],[L.x-blockW/2-3,L.y]],'bb');
    wire([[L.x+blockW/2,L.y],[D.x,L.y],[D.x,D.y+blockH/2+3]],'bb');svg.append(svgEl('text',{x:D.x+8,y:D.y+blockH/2+19,fill:S_COL.bb,'font-size':12,'font-weight':700},'Q'));svg.append(svgEl('text',{x:join,y:D.y-8,fill:S_COL.bb,'font-size':12,'font-weight':700,'text-anchor':'middle'},'I'));
    wire([[OL.x,OL.y+27],[Q.x,Q.y-blockH/2-3]],'lo');svg.append(svgEl('text',{x:OL.x+12,y:202,fill:S_COL.lo,'font-size':11},'90°'));
  }
 }
 function bandGuide(from,to,label,key){const A=nodes.get(from),B=nodes.get(to);if(!A||!B)return;const x1=A.x-blockW/2+6,x2=B.x+blockW/2-6,mid=(x1+x2)/2;
 svg.append(svgEl('path',{d:'M '+x1+' 25 V 19 Q '+x1+' 16 '+(x1+4)+' 16 H '+(x2-4)+' Q '+x2+' 16 '+x2+' 19 V 25',fill:'none',stroke:S_COL[key],'stroke-width':1.3,opacity:.85}));svg.append(svgEl('text',{x:mid,y:10,fill:S_COL[key],'font-size':12,'text-anchor':'middle','font-weight':750},label))}
 if(s.mode==='direct'){bandGuide('antenna','chan','RF · '+num(s.rf)+' MHz','rf');bandGuide('demod','bf','BF · message','bb')}
 else if(s.mode==='hetero'){bandGuide('antenna','lna','RF · '+num(s.rf)+' MHz','rf');if(n.double){bandGuide('mix','fi','FI₁ · '+num(n.fi)+' MHz','fi');bandGuide('mix2','ifamp','FI₂ · '+num(n.fi2)+' MHz','fi')}else bandGuide('mix','ifamp','FI · '+num(n.fi)+' MHz','fi');bandGuide('demod','bf','BF · message','bb')}
 else{bandGuide('antenna','lna','RF · '+num(s.rf)+' MHz','rf');bandGuide('mixI','bf','FI = 0 · bande de base','bb')}
 for(const [id,p]of nodes){
  const active=id===selected,key=stageKind(id,s),stroke=active?'#71ffdb':S_COL[key],x=p.x,y=p.y,bw=blockW,bh=id.startsWith('lo')&&iq?54:blockH,left=x-bw/2,top=y-bh/2;
  const g=svgEl('g',{class:'schematic-node',role:'button',tabindex:0,'aria-label':stages[id].label,'aria-pressed':String(active),'data-stage':id});
  const r=svgEl('rect',{x:left,y:top,width:bw,height:bh,rx:8,fill:active?'url(#sActive)':'url(#sFace)',stroke,'stroke-width':active?2.9:1.25});g.append(r);
  g.append(svgEl('path',{d:'M '+(left+8)+' '+top+' H '+(left+bw-8)+' Q '+(left+bw)+' '+top+' '+(left+bw)+' '+(top+8)+' V '+(top+10)+' H '+left+' V '+(top+8)+' Q '+left+' '+top+' '+(left+8)+' '+top,fill:active?'url(#sTopActive)':'url(#sTop)',opacity:.8}));
  const lines=labels[id]||[stages[id].short],iy=top+(bh===54?20:27);symbol(g,id,x,iy);
  const tag=svgEl('text',{x,y:top+(bh===54?44:59)-(lines.length-1)*5,fill:active?'#a9ffe8':'#f4f8fc','font-size':12,'text-anchor':'middle','font-weight':750,'pointer-events':'none'});lines.forEach((line,i)=>tag.append(svgEl('tspan',{x,dy:i?'12':0},line)));g.append(tag);
  g.onclick=()=>onSelect(id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}};
  svg.append(g);
  if(id.startsWith('lo')&&!iq){const val=id==='lo2'?n.lo2:n.lo;svg.append(svgEl('text',{x,y:y+bh/2+16,fill:S_COL.lo,'font-size':12,'font-weight':650,'text-anchor':'middle'},num(val,2)+' MHz'))}
 }
 const info=iq?'Deux entrées distinctes I et Q vers le traitement.':hasLO?'Chaque OL alimente son mélangeur, sans être un étage de la chaîne RF.':'Le canal reste à la RF jusqu’à sa démodulation.';
 svg.append(svgEl('text',{x:w/2,y:height-7,fill:'#a8bccd','font-size':11,'text-anchor':'middle'},info));
 container.replaceChildren(svg);container.dataset.selected=selected;container.dataset.mode=s.mode+':'+s.variant+':'+s.iq;
 if(!running)svg.pauseAnimations?.();
 if(changed&&container.scrollWidth>container.clientWidth){const p=nodes.get(selected);if(p)container.scrollLeft=Math.max(0,p.x/w*svg.clientWidth-container.clientWidth/2)}
 else if(prev)container.scrollLeft=old;
}
