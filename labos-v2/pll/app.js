import {defaults,initial,advance,metrics,equilibrium} from './model.js';
import {plotCharacteristic} from './characteristic.js';
const $=id=>document.getElementById(id), fmt=(n,d=2)=>n.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}), signed=(n,d=2)=>(n>=0?'+':'−')+fmt(Math.abs(n),d);
const colors={ref:'#59b9ff',out:'#45e0b3',det:'#f0c579'};
let sweepTrail=[];
let charMode='u',charBounds=null,sweepActive=false,sweepDirection=1,sweepTurned=false;
let p={...defaults}, s=initial(), hist=[], paused=matchMedia('(prefers-reduced-motion: reduce)').matches, last=performance.now(), accumulator=0, lastSample=-1;
const defs=[['fref','Fréquence d’entrée fᵢ',4,14,.1,'Hz',1],['f0','Fréquence libre f₀',6,10,.1,'Hz',1],['kv','Sensibilité Kᵥ',.5,6,.1,'Hz/V',1],['tau','Constante de temps τ',.02,.45,.01,'s',2]];
for(const [key,label,min,max,step,unit,d] of defs){
 const wrap=document.createElement('div');wrap.className='slider';wrap.innerHTML='<label for="'+key+'">'+label+'<output id="'+key+'val"></output></label><input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"><div class="limits"><span>'+fmt(min,d)+' '+unit+'</span><span>'+fmt(max,d)+' '+unit+'</span></div>';
 $('sliders').append(wrap);
 $(key).addEventListener('input',e=>{stopSweep();sweepTrail=[];p[key]=Number(e.target.value);s.lockedFor=0;sync();render()});
}
function sync(){for(const [key,,, , ,unit,d] of defs){$(key).value=p[key];$(key+'val').textContent=fmt(p[key],d)+' '+unit} $('pause').textContent=paused?'Reprendre':'Pause';document.body.classList.toggle('paused',paused)}
function sample(){const m=metrics(s,p);hist.push({t:s.t,a:Math.sin(s.theta),b:Math.sin(s.theta-s.phi),ref:p.fref,out:m.f,det:m.det,u:s.u});while(hist.length&&hist[0].t<s.t-6.1)hist.shift();}
function reset(params={...defaults}){stopSweep();sweepTrail=[];p=params;s=initial();hist=[];accumulator=0;lastSample=-1;sample();sync();render()}
$('reset').onclick=()=>reset();
$('pause').onclick=()=>{paused=!paused;sync();render()};
$('step').onclick=()=>{s.theta+=Math.PI/2;s.phi+=Math.PI/2;s.lockedFor=0;sample();render()};
for(const b of document.querySelectorAll('[data-preset]')) b.onclick=()=>{
 const mode=b.dataset.preset;paused=false;
 reset(mode==='outside'?{...defaults,fref:13}: {...defaults});
 if(mode==='disturb'){for(let i=0;i<3000;i++)advance(s,p,.001);hist=[];sample();s.theta+=Math.PI/2;s.phi+=Math.PI/2;s.lockedFor=0;sample();render();}
};
const explanations={input:"La référence impose la fréquence cible fᵢ. Elle est comparée à la sortie du VCO.",pd:"Le détecteur fournit une tension proportionnelle au sinus de l'erreur de phase : u_d = K_d sin(φᵢ − φₒ).",filter:"Le passe-bas lisse la tension du détecteur. Une grande constante τ rend la correction plus lente et peut produire davantage d'oscillations transitoires.",vco:"Le VCO transforme la tension filtrée en fréquence : fₒ = f₀ + Kᵥu. Sa phase est l'intégrale de cette fréquence."};
for(const b of document.querySelectorAll('[data-block]'))b.onclick=()=>{document.querySelectorAll('[data-block]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});$('blockInfo').textContent=explanations[b.dataset.block]};
function plot(id,seconds,range,series,unit){
 const c=$(id), rect=c.getBoundingClientRect(), w=rect.width,h=rect.height, dpi=Math.min(2,devicePixelRatio||1);
 if(w<1||h<1)return;
 if(c.width!==Math.round(w*dpi)||c.height!==Math.round(h*dpi)){c.width=Math.round(w*dpi);c.height=Math.round(h*dpi)}
 const ctx=c.getContext('2d');ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h);
 const l=43,r=w-12,top=15,bottom=h-27,lo=range[0],hi=range[1],end=Math.max(seconds,s.t),start=end-seconds;
 const X=t=>l+(t-start)/seconds*(r-l),Y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
 ctx.font='11px system-ui';ctx.fillStyle='#a9bdcb';ctx.strokeStyle='#253a4d';ctx.lineWidth=1;
 for(let i=0;i<=4;i++){const y=top+i*(bottom-top)/4,v=hi-i*(hi-lo)/4;ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.textAlign='right';ctx.fillText(fmt(v,unit==='Hz'?1:1),l-6,y+4)}
 for(let i=0;i<=4;i++){const x=l+i*(r-l)/4;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.textAlign='center';ctx.fillText(fmt(start+i*seconds/4,1)+' s',x,bottom+17)}
 ctx.save();ctx.beginPath();ctx.rect(l,top,r-l,bottom-top);ctx.clip();
 for(const [key,color] of series){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();let begun=false;for(const a of hist){if(a.t<start-.015)continue;const x=X(a.t),y=Y(a[key]);if(!begun){ctx.moveTo(x,y);begun=true}else ctx.lineTo(x,y)}ctx.stroke();}
 ctx.restore();
}
function stopSweep(){sweepActive=false;$('sweep').textContent='Balayage lent';$('sweepHint').textContent=''}
$('sweep').onclick=()=>{
 if(sweepActive){stopSweep();return}
 charMode='u';syncCharTabs();paused=false;reset({...p,fref:p.f0});sweepActive=true;sweepDirection=1;sweepTurned=false;
 $('sweep').textContent='Arrêter le balayage';$('sweepHint').textContent='Montée et descente de la fréquence en cours…';sync();
};
function syncCharTabs(){for(const b of document.querySelectorAll('[data-char]'))b.setAttribute('aria-pressed',String(b.dataset.char===charMode))}
for(const b of document.querySelectorAll('[data-char]'))b.onclick=()=>{charMode=b.dataset.char;syncCharTabs();render()};
$('charplot').addEventListener('click',e=>{
 if(!charBounds)return;const rect=$('charplot').getBoundingClientRect(),x=charBounds.xmin+(e.clientX-rect.left-charBounds.l)/(charBounds.r-charBounds.l)*(charBounds.xmax-charBounds.xmin);
 stopSweep();
 if(charMode==='pd'){
  const target=Math.max(-180,Math.min(180,x))*Math.PI/180,delta=target-metrics(s,p).phase;s.theta+=delta;s.phi+=delta;
 }else p.fref=Math.round(Math.max(4,Math.min(14,x))*10)/10;
 s.lockedFor=0;sync();sample();render();
});
function renderChar(){
 const eq=equilibrium(p);
 if(sweepActive){const m=metrics(s,p);sweepTrail.push({ref:p.fref,u:s.u,f:m.f});if(sweepTrail.length>2400)sweepTrail.shift()}
 charBounds=plotCharacteristic($('charplot'),charMode,s,p,sweepTrail);
 $('rangeText').textContent=fmt(eq.lower,1)+' – '+fmt(eq.upper,1)+' Hz';
 $('targetText').textContent=eq.stable? 'u = '+signed(eq.u,3)+' V · φ = '+signed(eq.phase*180/Math.PI,1)+'°':'Pas d’équilibre stable à cette entrée';
 $('charHint').textContent=charMode==='pd'?'La courbe sinusoïdale décrit le détecteur. La branche verte a une pente positive ; clique pour imposer un nouvel écart de phase instantané.':charMode==='f'?'Dans la plage, la fréquence de sortie à l’équilibre est égale à l’entrée : la droite est de pente 1. En dehors, aucun équilibre stable.':'La tension d’équilibre est une droite de pente 1/Kᵥ. Aux limites, le détecteur ne peut plus fournir davantage de tension continue utile.';
 if($('charLegend').dataset.mode!==charMode){$('charLegend').dataset.mode=charMode;document.querySelector('.char-intro').textContent=charMode==='pd'?'La tension du détecteur varie avec l’écart de phase. La branche verte a une pente positive. Clique sur la courbe pour imposer un nouvel écart de phase.':'La zone verte indique les fréquences où un équilibre stable est possible. Le point jaune représente l’état instantané. Clique ou touche le graphe pour modifier l’entrée ; les curseurs restent synchronisés.';$('charLegend').innerHTML=charMode==='pd'?'<span class="green">● Branche de pente positive</span><span class="muted">– – Pente négative</span><span class="amber">● État instantané</span>':'<span class="green">● Équilibre stable possible</span><span class="amber">● État instantané</span><span class="blue">— Trajet du balayage</span>'; }
}
for(const el of document.querySelectorAll('[data-tex]')){try{katex.render(el.dataset.tex,el,{displayMode:el.dataset.display==='true',throwOnError:true,trust:false})}catch(err){el.textContent=el.dataset.tex;console.error('KaTeX',err)}}
function render(){
 const m=metrics(s,p),status=m.outside?'outside':s.lockedFor>.30?'lock':'acq';
 $('badge').className='badge '+status;const label=status==='outside'?'Hors plage statique':status==='lock'?'Verrouillée':'Acquisition';
 if($('state').textContent!==label)$('state').textContent=label;
 $('explain').textContent=status==='outside'?'Aucun équilibre stable dans le modèle.':status==='lock'?'Même fréquence, phase relative constante.':'La boucle corrige la fréquence du VCO.';
 $('delta').textContent=signed(m.err,3)+' Hz';$('ref').textContent=fmt(p.fref)+' Hz';$('out').textContent=fmt(m.f)+' Hz';$('det').textContent=signed(m.det)+' V';$('u').textContent=signed(s.u)+' V';$('time').textContent='t = '+fmt(s.t)+' s';$('phaseValue').textContent=signed(m.phase*180/Math.PI,1)+'°';
 const x=105+73*Math.cos(m.phase),y=105+73*Math.sin(m.phase);
 $('vline').setAttribute('x2',x);$('vline').setAttribute('y2',y);$('vdot').setAttribute('cx',x);$('vdot').setAttribute('cy',y);
 $('arc').setAttribute('d','M 137 105 A 32 32 0 0 '+(m.phase>=0?1:0)+' '+(105+32*Math.cos(m.phase))+' '+(105+32*Math.sin(m.phase)));
 plot('waves',1.1,[-1.2,1.2],[['a',colors.ref],['b',colors.out]],'V');
 plot('freqs',6,[0,Math.max(16,Math.ceil(p.f0+p.kv+1))],[['ref',colors.ref],['out',colors.out]],'Hz');
 plot('volts',6,[-1.2,1.2],[['det',colors.det],['u',colors.out]],'V');
 renderChar();
}
let previousPaint=0;
function animate(now){const dt=Math.min(.08,(now-last)/1000);last=now;if(!paused){if(sweepActive){p.fref+=sweepDirection*dt*.65;if(p.fref>=14){p.fref=14;sweepDirection=-1;sweepTurned=true}else if(p.fref<=4){p.fref=4;sweepDirection=1}else if(sweepTurned&&sweepDirection===1&&p.fref>=p.f0){p.fref=p.f0;stopSweep()}sync()}accumulator+=dt;while(accumulator>=.001){advance(s,p,.001);accumulator-=.001;if(s.t-lastSample>=.004){sample();lastSample=s.t}}if(now-previousPaint>32){render();previousPaint=now}}requestAnimationFrame(animate)}
reset();window.addEventListener('resize',render);requestAnimationFrame(animate);
