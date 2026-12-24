import {defaults,FAMILIES,stages,topology,numbers,bands,baseband,COLORS} from './model.js';
import {Bench} from './bench.js';
import {SoftwareBench} from './software-bench.js';
import {drawSchematic} from './schematic.js';
const $=id=>document.getElementById(id), fmt=(v,d=2)=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:d}), F=v=>fmt(v,2)+' MHz';
let software=false;
let s=defaults(),selected='mix',running=!matchMedia('(prefers-reduced-motion: reduce)').matches,want2d=false,failed=false,bench;
const lessons={
 direct:{title:'Le filtre doit suivre la station',description:'Détection directe à la fréquence RF : simple, mais difficile à accorder sur plusieurs canaux.',lessonTitle:'Pourquoi une seule fréquence en pratique ?',copy:'<p>Le filtre de canal doit rester étroit et centré sur la station voulue. Or, si son facteur de qualité reste constant, changer sa fréquence d’accord modifie aussi la largeur de bande.</p>',challenge:'Change la station vers 100 MHz, filtre fixe à 91 MHz. Le message disparaît presque. Puis active l’accord du filtre pour voir sa bande passante changer.'},
 hetero:{title:'Une FI fixe, même quand on change de station',description:'Le mélangeur translate chaque station choisie vers une fréquence intermédiaire fixe. La fréquence image est le piège.',lessonTitle:'Pourquoi changer la fréquence ?',copy:'<p>Le mélangeur produit une somme et une différence. Le filtre FI garde seulement la différence. L’oscillateur local varie, mais le filtre FI reste réglé à la même fréquence.</p>',challenge:'Active un émetteur sur la fréquence image puis retire le rejet RF : les deux canaux arrivent à la même FI et deviennent inséparables par le filtre FI.'},
 homo:{title:'Conversion directe à la bande de base',description:'La fréquence locale suit la porteuse : FI zéro. Moins de blocs, mais la synchronisation est essentielle.',lessonTitle:'Pourquoi la phase compte-t-elle ?',copy:'<p>En AM, la multiplication par la porteuse locale suivie d’un passe-bas extrait directement l’enveloppe. Un déphasage change le gain ; une erreur de fréquence fait apparaître un battement. En I/Q, les deux projections donnent aussi accès à la phase.</p>',challenge:'Mets le déphasage de la porteuse à 90° : dans la voie AM I seule, le message s’annule. Active I/Q pour observer le rôle des deux voies.'}
};
function math(tex,display=false){return window.katex?katex.renderToString(tex,{displayMode:display,throwOnError:true,trust:false}):tex}
function equation(tex){return '<div class="equation">'+math(tex,true)+'</div>'}
const formula={
 antenna:String.raw`s_{RF}(t)=A(t)\cos(2\pi f_p t+\varphi(t))`,
 chan:String.raw`B=\frac{f_c}{Q}`,
 mix:String.raw`f_{\pm}=|f_p\pm f_L|`,
 lo:String.raw`f_L=f_p\pm f_I`,
 fi:String.raw`f_I=|f_p-f_L|`,
 mix2:String.raw`f_{I2}=|f_{I1}-f_{L2}|`,
 lo2:String.raw`f_{L2}=f_{I1}+f_{I2}`,
 fi2:String.raw`f_{I2}=|f_{I1}-f_{L2}|`,
 mixI:String.raw`I=\frac{A}{2}\cos(\Delta\varphi)`,
 mixQ:String.raw`Q=\frac{A}{2}\sin(\Delta\varphi)`,
 lpfI:String.raw`I(t)\propto A(t)\cos(\Delta\varphi)`,
 lpfQ:String.raw`Q(t)\propto A(t)\sin(\Delta\varphi)`,
 dsp:String.raw`\varphi=\operatorname{atan2}(Q,I)`,
 rf:String.raw`f_{\rm im}=2f_L-f_p`,
 lna:String.raw`G=\frac{P_s}{P_e}`,
 ifamp:String.raw`G_{FI}=\frac{P_s}{P_e}`,
 demod:String.raw`s_{RF}(t)\longrightarrow m(t)`,
 bf:String.raw`s_{BF}(t)\propto m(t)`
};
function update2d(){drawSchematic($('fallback'),s,selected,running,id=>choose(id))}
function applyView(){const fallback=want2d;$('scene').hidden=fallback;$('fallback').hidden=!fallback;$('view2d').textContent=fallback?'Vue 3D':'Vue 2D';$('view2d').setAttribute('aria-pressed',String(fallback));$('view2d').disabled=false;for(const id of ['orbit','zoomin','zoomout','resetview'])$(id).disabled=fallback;
 $('sceneNote').textContent=fallback?'Mode 2D : sélectionne un bloc.':'Clique sur les blocs. Les points animés montrent uniquement le sens du signal.';if(fallback)update2d();if(bench){bench.setActive(!fallback);if(!fallback){bench.set(s,selected);bench.resize()}}}
function useSoftware(){software=true;bench=new SoftwareBench($('scene'),id=>choose(id));bench.set(s,selected);bench.setRunning(running);applyView()}
bench=new Bench($('scene'),id=>choose(id),()=>{failed=true;if(bench)useSoftware()});if(bench.failed)useSoftware();
$('view2d').onclick=()=>{want2d=!want2d;applyView()};$('orbit').onclick=()=>bench.rotate();$('zoomin').onclick=()=>bench.scale(1.2);$('zoomout').onclick=()=>bench.scale(1/1.2);$('resetview').onclick=()=>bench.reset();
$('play').onclick=()=>{running=!running;bench.setRunning(running);if(want2d){const svg=$('fallback').querySelector('svg');if(running)svg?.unpauseAnimations?.();else svg?.pauseAnimations?.()}$('play').textContent=running?'Pause animation':'Animer le signal'};
function choose(id){if(!topology(s).order.includes(id))return;selected=id;updateStage();render()}
$('stageSelect').onchange=e=>choose(e.target.value);
$('prev').onclick=()=>{const a=topology(s).order;choose(a[Math.max(0,a.indexOf(selected)-1)])};
$('next').onclick=()=>{const a=topology(s).order;choose(a[Math.min(a.length-1,a.indexOf(selected)+1)])};
function updateStage(){const a=topology(s).order;let i=a.indexOf(selected);if(i<0){selected=a[0];i=0} $('stageSelect').innerHTML=a.map(id=>'<option value="'+id+'">'+stages[id].label.replace(' (CAN, DSP, CNA)','')+'</option>').join('');$('stageSelect').value=selected;$('prev').disabled=i===0;$('next').disabled=i===a.length-1;$('stageCount').textContent=(i+1)+' / '+a.length}
function changeMode(m){s=defaults(m);selected=m==='direct'?'chan':m==='homo'?'mixI':'mix';configure()}
function setVariant(v){if(s.mode==='hetero'){
 if(v==='double'){s.variant=v;s.rf=150;s.fi=45;s.fi2=10;s.injection='high';selected='mix'}
 else {const old=s.variant;s=defaults('hetero');if(old!=='double')s.variant=v;selected='mix'}
 }else if(s.mode==='homo'){s.iq=v==='iq';selected='mixI';s.phase=0;s.offset=0}
 configure()}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>changeMode(b.dataset.mode);for(const b of document.querySelectorAll('[data-jump]'))b.onclick=()=>{changeMode(b.dataset.jump);window.scrollTo({top:0,behavior:'smooth'})};
$('reset').onclick=()=>changeMode(s.mode);
function slider(key,label,min,max,step,unit,d=1){
 const wrap=document.createElement('div');wrap.className='slider';wrap.innerHTML='<label for="'+key+'">'+label+'<output id="'+key+'val"></output></label><input id="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'"><div class="limits"><span>'+fmt(min,d)+' '+unit+'</span><span>'+fmt(max,d)+' '+unit+'</span></div>';$('controls').append(wrap);const input=$(key);input.value=s[key];input.oninput=()=>{s[key]=+input.value;syncValues();render()};input.dataset.unit=unit;input.dataset.d=d;
}
function toggle(key,label){const wrap=document.createElement('label');wrap.className='toggle';wrap.innerHTML='<span>'+label+'</span><input id="'+key+'" type="checkbox">';$('controls').append(wrap);$(key).checked=s[key];$(key).onchange=e=>{s[key]=e.target.checked;render()}}
function syncValues(){for(const input of $('controls').querySelectorAll('input[type=range]')){input.value=s[input.id];$(input.id+'val').textContent=fmt(s[input.id],+input.dataset.d)+' '+input.dataset.unit;}for(const input of $('controls').querySelectorAll('input[type=checkbox]'))input.checked=s[input.id];for(const b of $('controls').querySelectorAll('[data-inj]'))b.setAttribute('aria-pressed',String(b.dataset.inj===s.injection))}
function preset(label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=()=>{fn();syncValues();render()};$('presets').append(b)}
function buildControls(){
 $('controls').innerHTML='';$('presets').innerHTML='';
 const double=s.mode==='hetero'&&s.variant==='double';
 slider('rf','Fréquence de la station',double?125:88,double?175:108,.1,'MHz');
 if(s.mode==='direct'){toggle('track','Accorder le filtre sur la station');preset('Station 91 MHz',()=>s.rf=91);preset('Station 100 MHz',()=>s.rf=100)}
 if(s.mode==='hetero'){
  slider('fi',double?'Première FI':'Fréquence intermédiaire',double?25:.5,double?60:15,.1,'MHz');
  if(double)slider('fi2','Deuxième FI',2,15,.1,'MHz');
  const seg=document.createElement('div');seg.className='seg';seg.innerHTML='<button data-inj="low">OL inférieur</button><button data-inj="high">OL supérieur</button>';$('controls').append(seg);
  for(const b of seg.querySelectorAll('button'))b.onclick=()=>{s.injection=b.dataset.inj;syncValues();render()};
  toggle('image','Émetteur sur la fréquence image');toggle('reject','Rejet de l’image par filtre RF');
  preset(double?'TD : 150 MHz · FI₁ 45':'TD : 91 MHz · FI 10,7',()=>{s.rf=double?150:91;s.fi=double?45:10.7;s.fi2=10;s.injection=double?'high':'low';s.image=true;s.reject=true;selected='mix'});
  preset('Image non rejetée',()=>{s.image=true;s.reject=false;selected='fi'});
 }
 if(s.mode==='homo'){
  slider('phase','Écart de phase RF − OL',-180,180,5,'°',0);slider('offset','Décalage de fréquence OL − RF',-2,2,.05,'kHz',2);preset('Synchronisme parfait',()=>{s.phase=0;s.offset=0});preset('Déphasage 90°',()=>{s.phase=90;s.offset=0});preset('Battement',()=>{s.offset=.5;s.phase=0})
 }
 syncValues();
}
function configure(){
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===s.mode));
 $('modeTitle').textContent=lessons[s.mode].title;$('modeDescription').textContent=lessons[s.mode].description;
 $('variant').innerHTML=s.mode==='hetero'?'<button data-var="simple">Simple</button><button data-var="double">Double conversion</button>':s.mode==='homo'?'<button data-var="am">AM · I</button><button data-var="iq">PM/FM · I/Q</button>':'';
 for(const b of $('variant').querySelectorAll('button')){b.setAttribute('aria-pressed',String(b.dataset.var===(s.mode==='hetero'?s.variant:s.iq?'iq':'am')));b.onclick=()=>setVariant(b.dataset.var)}
 $('lessonTitle').textContent=lessons[s.mode].lessonTitle;$('challenge').textContent=lessons[s.mode].challenge;
 buildControls();updateStage();render();
}
$('challengeBtn').onclick=()=>{if(s.mode==='direct'){s.rf=100;s.track=false;selected='chan'}else if(s.mode==='hetero'){s.reject=false;s.image=true;selected='fi'}else{s.phase=90;s.offset=0;selected='lpfI'}syncValues();updateStage();render();$('sceneShell').scrollIntoView({behavior:'smooth',block:'center'})};
function drawInfo(n,b){
 $('stageTitle').textContent=stages[selected].label;$('role').textContent=stages[selected].role;
 let eq=formula[selected];if(s.mode==='homo'&&selected==='lo')eq=String.raw`f_L\simeq f_p,\quad f_I=0`;if(s.mode!=='hetero'&&selected==='rf')eq=String.raw`f_{RF}=f_p`;
 $('stageEq').innerHTML=math(eq,true);
 const rows=[];const add=(a,b)=>rows.push('<div><dt>'+a+'</dt><dd>'+b+'</dd></div>');
 let label='',warn=false,hint='';
 if(s.mode==='hetero'){
  $('valuesTitle').textContent=n.double?'Double conversion':'Fréquence image';
  add('RF (station)',F(s.rf));add(n.double?'FI₁':'FI',F(n.fi));add(n.double?'OL₁':'OL',F(n.lo));
  add('Image RF','<span class="amber">'+F(n.image)+'</span>');if(n.double){add('OL₂',F(n.lo2));add('FI₂',F(n.fi2))}
  warn=s.image&&!s.reject;label=warn?'Image et canal se superposent à la première FI !':s.image?'Image fortement atténuée avant le mélangeur.':'Pas d’émetteur image dans cet exemple.';
  hint='Distance station–image : '+F(Math.abs(s.rf-n.image))+'. Le rejet doit se faire avant la conversion.';
 }else if(s.mode==='direct'){
  $('valuesTitle').textContent='Filtre de canal';add('Station',F(s.rf));add('Accord du filtre',F(n.center));add('Bande B',fmt(n.bw*1000,1)+' kHz');add('Facteur Q',fmt(n.Q,0));
  warn=b.wanted<.5;label=warn?'Station hors du filtre : le message est fortement atténué.':'La station est dans le filtre.';hint='Avec Q constant, la bande passante varie avec la fréquence d’accord.';
 }else{
  $('valuesTitle').textContent='Synchronisation';add('RF',F(s.rf));add('OL',fmt(n.lo,5)+' MHz');add('Écart de fréquence',fmt(s.offset,2)+' kHz');add('Phase initiale',fmt(s.phase,0)+'°');if(!s.iq)add('Gain I à Δf = 0',fmt(Math.cos(s.phase*Math.PI/180),2));else{add('Voies','I + Q');const z=baseband(s,0);add('I / Q (à t = 0)',fmt(z.I,2)+' / '+fmt(z.Q,2))}
  warn=Math.abs(s.offset)>.01||(!s.iq&&Math.abs(Math.cos(s.phase*Math.PI/180))<.2);label=s.iq?(Math.abs(s.offset)>.01?'I/Q récupère la phase, mais Δf crée une rampe.':'Les deux voies donnent la phase relative.'):(warn?'Synchronisation imparfaite : fading / battement.':'Conversion vers la bande de base.');hint=s.iq?'Pour la FM, dériver la phase déroulée. Pour la PM, lire la phase (après calibration constante).':'Le gain I dépend du cosinus du déphasage. Avec 90°, il s’annule.';
 }
 $('values').innerHTML=rows.join('');$('quickAction').textContent=s.mode==='hetero'?(s.reject?'Désactiver le rejet image':'Activer le rejet image'):s.mode==='direct'?(s.track?'Fixer le filtre à 91 MHz':'Accorder sur la station'):(s.phase===90?'Rétablir la phase 0°':'Tester un déphasage 90°');$('alert').textContent=label;$('alert').classList.toggle('warn',warn);$('miniHint').textContent=hint;
}
$('quickAction').onclick=()=>{if(s.mode==='hetero'){s.reject=!s.reject;s.image=true;selected='fi'}else if(s.mode==='direct'){s.track=!s.track;selected='chan'}else{s.phase=s.phase===90?0:90;s.offset=0;selected='lpfI'}syncValues();render()};
function drawLesson(n){
 let html=lessons[s.mode].copy;
 if(s.mode==='direct'){html+=equation(String.raw`B=\frac{f_c}{Q}=\frac{`+fmt(n.center,1).replace(',','{,}')+'}{'+fmt(n.Q,0)+String.raw`}\,\mathrm{MHz}`);html+='<p>Avec un accord fixe, seuls les signaux dans sa bande passent bien. La difficulté : changer de canal sans déformer cette bande.</p>'}
 if(s.mode==='hetero'){
  html+=equation(String.raw`f_I=|f_p-f_L|=|`+fmt(s.rf,1).replace(',','{,}')+'-'+fmt(n.lo,1).replace(',','{,}')+String.raw`|=`+fmt(n.fi,1).replace(',','{,}')+String.raw`\,\mathrm{MHz}`);
  html+=equation(String.raw`f_{\rm im}=2f_L-f_p=`+fmt(n.image,1).replace(',','{,}')+String.raw`\,\mathrm{MHz}`);
  html+='<p>La fréquence image se trouve à deux fois la FI de la station. Le filtre RF doit la rejeter <b>avant</b> le mélangeur.</p>';
  if(n.double)html+=equation(String.raw`f_{I2}=|f_{I1}-f_{L2}|=`+fmt(n.fi2,1).replace(',','{,}')+String.raw`\,\mathrm{MHz}`)+ '<p>FI₁ haute pour éloigner l’image ; FI₂ basse pour un filtre de canal sélectif. OL₂ est fixe.</p>';
 }
 if(s.mode==='homo'){
  html+=equation(String.raw`f_L=f_p\Longrightarrow f_I=0`);
  html+=equation(s.iq?String.raw`I\propto A\cos\varphi,\quad Q\propto A\sin\varphi`:String.raw`I(t)\propto A(t)\cos(\Delta\varphi)`);
  if(s.iq)html+=equation(String.raw`\varphi=\operatorname{atan2}(Q,I),\quad A=\sqrt{I^2+Q^2}`);else html+='<p>Si la phase est à 90°, I vaut zéro. Une erreur de fréquence fait varier l’écart de phase dans le temps.</p>';
 }
 $('lesson').innerHTML=html;
}
function ctxFor(id){
 const c=$(id),r=c.getBoundingClientRect(),w=r.width,h=r.height,d=Math.min(1.5,devicePixelRatio||1);if(w<=0||h<=0)return null;
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const ctx=c.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h,l:40,r:w-12,t:17,b:h-28}
}
function axes(o,xlo,xhi,ylo,yhi,unit){
 const {ctx,l,r,t,b}=o,X=x=>l+(x-xlo)/(xhi-xlo)*(r-l),Y=y=>b-(y-ylo)/(yhi-ylo)*(b-t);
 ctx.font='11px system-ui';ctx.strokeStyle='#294458';ctx.fillStyle='#a8bccd';ctx.lineWidth=1;
 for(let i=0;i<=3;i++){const v=ylo+(yhi-ylo)*i/3,y=Y(v);ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.textAlign='right';ctx.fillText(v.toLocaleString('fr-FR',{maximumFractionDigits:1}),l-6,y+4)}
 for(let i=0;i<=4;i++){const v=xlo+(xhi-xlo)*i/4,x=X(v);ctx.beginPath();ctx.moveTo(x,t);ctx.lineTo(x,b);ctx.stroke();ctx.textAlign='center';ctx.fillText(v.toLocaleString('fr-FR',{maximumFractionDigits:1}),x,b+16)}
 ctx.fillStyle='#a8bccd';ctx.textAlign='right';ctx.fillText(unit,r,o.h-1);return {X,Y};
}
function spectrum(id,list,range,unit='MHz',zone=null){
 const o=ctxFor(id);if(!o)return;const {ctx,l,r,t,b}=o,{X,Y}=axes(o,range[0],range[1],0,1.12,unit);ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();
 if(zone){ctx.fillStyle='#45e0b31b';ctx.fillRect(X(zone[0]),t,X(zone[1])-X(zone[0]),b-t)}
 const shown=list.filter(q=>q.f>=range[0]&&q.f<=range[1]&&q.a>.008);
 for(const q of shown){
  let x=X(q.f),a=q.a;const col=COLORS[q.kind]||COLORS.wanted;
  ctx.fillStyle=col;ctx.strokeStyle=col;ctx.globalAlpha=q.kind==='image'?.85:.94;const half=Math.max(2,Math.abs(X(q.f+q.bw/2)-x));
  ctx.beginPath();ctx.moveTo(x-half,b);ctx.lineTo(x-half*.65,Y(a));ctx.lineTo(x+half*.65,Y(a));ctx.lineTo(x+half,b);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  ctx.beginPath();ctx.arc(x,Y(a),2.3,0,2*Math.PI);ctx.fill();
 }
 ctx.restore();
 // Direct labels for one representative wanted and image frequency, even when band width is subpixel.
 let labels=[];for(const k of ['wanted','image','lo']){const q=shown.filter(a=>a.kind===k).sort((a,b)=>b.a-a.a)[0];if(q&&q.a>.04)labels.push(q)}
 for(let i=0;i<labels.length;i++){const q=labels[i];let x=Math.max(l+30,Math.min(r-30,X(q.f)));let y=Math.max(t+12,Y(q.a)-6);if(i&&Math.abs(X(q.f)-X(labels[i-1].f))<70)y=Math.max(t+25,y+17);ctx.fillStyle=COLORS[q.kind];ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.fillText((q.kind==='image'?'Image ':q.kind==='lo'?'OL ':'')+fmt(q.f,2),x,y)}
}
function drawBB(b){
 const o=ctxFor('bbPlot');if(!o)return;const samples=Array.from({length:250},(_,i)=>({t:4*i/249,...baseband(s,4*i/249)})),{ctx,l,r,t,b:bot}=o;
 const max=Math.max(1.05,...samples.map(x=>Math.abs(x.out)));const range=Math.ceil(max*2)/2,{X,Y}=axes(o,0,4,-range,range,'ms');ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,bot-t);ctx.clip();
 for(const [key,col,dash]of [['target',COLORS.wanted,[5,4]],['out',COLORS.bb,[]]]){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.setLineDash(dash);ctx.beginPath();samples.forEach((a,i)=>i?ctx.lineTo(X(a.t),Y(a[key])):ctx.moveTo(X(a.t),Y(a[key])));ctx.stroke();ctx.setLineDash([])}
 ctx.restore();
}
function drawGraphs(n,b){
 const rfRange=[Math.max(0,Math.min(...b.rf.map(q=>q.f))-1),Math.max(...b.rf.map(q=>q.f))+1];
 spectrum('rfPlot',b.rf,rfRange);$('rfCaption').textContent=s.mode==='hetero'&&s.image?'Bleu : station choisie · ambre : émetteur image · gris : voisins.':'Bleu : station choisie · gris : canaux adjacents.';
 const list=b.map[selected]||b.final;let range,unit='MHz',data=list,zone=null;
 if(['bf','dsp','demod'].includes(selected)||selected.startsWith('lpf')){unit='kHz';data=list.map(q=>({...q,f:q.f*1000,bw:q.bw*1000}));range=[0,selected.startsWith('lpf')?40:20]}
 else if(selected==='mix'||selected==='mix2'||selected.startsWith('mix'))range=[0,Math.max(1,...list.map(q=>q.f))*1.05];
 else if(selected==='fi'||selected==='fi2'||selected==='ifamp'){const c=selected==='fi'?n.fi:(n.double?n.fi2:n.fi);range=[Math.max(0,c-1.4),c+1.4];zone=[c-.15,c+.15]}
 else if(selected==='chan'){range=[Math.min(n.center,s.rf)-1.3,Math.max(n.center,s.rf)+1.3];zone=[n.center-n.bw/2,n.center+n.bw/2]}
 else if(selected.startsWith('lo')){const f=selected==='lo2'?n.lo2:n.lo;range=[Math.max(0,f-1),f+1]}
 else range=rfRange;
 spectrum('midPlot',data,range,unit,zone);$('midUnit').textContent=unit;$('midTitle').textContent='Sortie · '+stages[selected].short;
 $('midCaption').textContent=selected.startsWith('mix')?'Produits de somme et de différence. La différence utile sera filtrée.':selected==='fi'||selected==='fi2'?'Zone verte : bande du filtre FI. Les signaux à la même FI ne peuvent pas être séparés ici.':selected==='chan'?'Zone verte : bande du filtre à l’accord actuel.':'Spectre schématique positif, amplitudes relatives.';
 drawBB(b);$('bbCaption').textContent=s.mode==='homo'&&s.iq?'PM idéale : phase récupérée après calibration du déphasage constant.':s.mode==='homo'?'AM normalisée : la phase et l’écart de fréquence modifient la récupération.':'AM illustrative : effet normalisé du filtrage et de l’image, pas une simulation FM complète.';
}
function render(){const n=numbers(s),b=bands(s);drawInfo(n,b);drawLesson(n);drawGraphs(n,b);updateStage();if(want2d)update2d();else bench.set(s,selected)}
new ResizeObserver(()=>{const n=numbers(s);drawGraphs(n,bands(s))}).observe($('rfPlot'));
$('play').textContent=running?'Pause animation':'Animer le signal';configure();applyView();

const requestedView=new URLSearchParams(location.search).get('vue');
if(requestedView==='homo')document.querySelector('[data-mode=homo]')?.click();
if(requestedView==='double')document.querySelector('[data-var=double]')?.click();
