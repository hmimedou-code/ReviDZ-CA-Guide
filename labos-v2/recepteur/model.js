export const FAMILIES={direct:'Démodulation directe',hetero:'Hétérodyne',homo:'Homodyne (FI zéro)'};
export const COLORS={wanted:'#55baff',if:'#45e0b3',bb:'#b9a4ff',image:'#ffc66d',adj:'#7c8798',lo:'#ffc66d'};
export function defaults(mode='hetero'){return {mode,variant:'simple',rf:91,fi:10.7,fi2:10,injection:'low',image:true,reject:true,track:false,phase:0,offset:0,iq:false}}
export function numbers(s){
 const double=s.mode==='hetero'&&s.variant==='double';
 const fi=s.mode==='hetero'?s.fi:0, sign=s.injection==='high'?1:-1;
 const lo=s.mode==='homo'?s.rf+s.offset/1000:s.mode==='hetero'?s.rf+sign*fi:null;
 const image=s.mode==='hetero'?2*lo-s.rf:null;
 const lo2=double?fi+s.fi2:null;
 const center=s.track?s.rf:91,Q=91/.25,bw=center/Q;
 return {fi,lo,image,lo2,fi2:double?s.fi2:null,center,Q,bw,double,delta:lo===null?0:s.rf-lo};
}
export const stages={
 antenna:{label:'Antenne',short:'Antenne',symbol:'antenna',role:'Reçoit plusieurs canaux à la fois, chacun autour de sa fréquence porteuse. On veut en isoler un.'},
 lna:{label:'Amplificateur RF (LNA)',short:'LNA',symbol:'amp',role:'Amplifie le signal faible avec un minimum de bruit ajouté. Il contribue à la sensibilité du récepteur.'},
 rf:{label:'Filtre RF',short:'Filtre RF',symbol:'filter',role:'Rejette les fréquences indésirables, notamment la fréquence image, avant le premier mélangeur.'},
 chan:{label:'Filtre de canal',short:'Filtre canal',symbol:'filter',role:'Sélectionne le canal directement à sa fréquence RF. Maintenir une même bande passante en changeant l’accord est difficile.'},
 mix:{label:'Mélangeur',short:'Mélangeur',symbol:'mix',role:'Multiplie le signal RF par l’oscillateur local. Les composantes de somme et de différence apparaissent.'},
 lo:{label:'Oscillateur local (OL)',short:'OL',symbol:'osc',role:'Produit une porteuse locale stable. Le réglage de sa fréquence permet de choisir la station.'},
 fi:{label:'Filtre FI',short:'Filtre FI',symbol:'filter',role:'Sélectionne la fréquence intermédiaire fixe et rejette notamment le produit de somme. C’est le cœur de la sélectivité.'},
 ifamp:{label:'Amplificateur FI',short:'Ampli FI',symbol:'amp',role:'Ramène le signal filtré au niveau nécessaire à la démodulation. Son gain peut être régulé (AM).'},
 mix2:{label:'Deuxième mélangeur',short:'Mél. 2',symbol:'mix',role:'Effectue une seconde translation : une FI plus basse facilite le filtrage sélectif et le traitement.'},
 lo2:{label:'Oscillateur local 2',short:'OL 2',symbol:'osc',role:'Oscillateur fixe : la première FI est déjà fixe. Dans cet exemple il est choisi au-dessus de FI₁.'},
 fi2:{label:'Filtre FI₂',short:'Filtre FI₂',symbol:'filter',role:'À la seconde FI, le filtre de canal peut être étroit et plus facile à réaliser.'},
 demod:{label:'Démodulateur',short:'Démod.',symbol:'demod',role:'Extrait l’information du signal modulé. AM : enveloppe ou détection synchrone ; FM/PM : phase ou fréquence.'},
 bf:{label:'Amplificateur BF',short:'Ampli BF',symbol:'speaker',role:'Amplifie le message récupéré, sans changer sa fréquence de base.'},
 mixI:{label:'Mélangeur en phase I',short:'Mél. I',symbol:'mix',role:'Multiplie par la porteuse locale en phase. Après passe-bas, I est proportionnel au cosinus de l’écart de phase.'},
 mixQ:{label:'Mélangeur quadrature Q',short:'Mél. Q',symbol:'mix',role:'Multiplie par une porteuse en quadrature (convention −sin). Q est proportionnel au sinus de l’écart de phase.'},
 lpfI:{label:'Passe-bas I',short:'PB I',symbol:'filter',role:'Élimine le produit à haute fréquence et conserve la voie I en bande de base.'},
 lpfQ:{label:'Passe-bas Q',short:'PB Q',symbol:'filter',role:'Conserve la voie en quadrature Q, faisant apparaître la phase du signal.'},
 dsp:{label:'Traitement I/Q (CAN, DSP, CNA)',short:'I/Q · DSP',symbol:'dsp',role:'Reconstitue l’amplitude ou la phase à partir des deux voies. PM : phase ; FM : dérivée de phase.'}
};
export function topology(s){
 let main=[],branches=[];
 if(s.mode==='direct')main=['antenna','lna','chan','demod','bf'];
 else if(s.mode==='hetero'){
  main=s.variant==='double'?['antenna','rf','lna','mix','fi','mix2','fi2','ifamp','demod','bf']:['antenna','rf','lna','mix','fi','ifamp','demod','bf'];
  branches=[{id:'lo',to:'mix'}];if(s.variant==='double')branches.push({id:'lo2',to:'mix2'});
 }else{
  main=s.iq?['antenna','rf','lna','mixI','lpfI','dsp','bf']:['antenna','rf','lna','mixI','lpfI','bf'];
  branches=[{id:'lo',to:'mixI'}];
  if(s.iq)branches.push({id:'mixQ',to:'dsp',from:'lna',after:'lpfQ',lo:'lo'});
 }
 const order=[...main];for(const br of branches)if(br.id==='lo'||br.id==='lo2')order.splice(order.indexOf(br.to),0,br.id);else{order.splice(order.indexOf('dsp'),0,'mixQ','lpfQ')}
 return {main,branches,order};
}
const band=(f,a,kind,name,bw=.25)=>({f,a,kind,name,bw});
export function bands(s){
 const n=numbers(s);
 const width=s.mode==='homo'?.006:.25;const rf=[band(s.rf,1,'wanted','Canal choisi',width),band(s.rf-.6,.58,'adj','Voisin −',width),band(s.rf+.6,.48,'adj','Voisin +',width)];
 if(s.image&&s.mode==='hetero'&&n.image>0)rf.push(band(n.image,.85,'image','Image'));
 const filter=(list,center,width)=>list.map(b=>({...b,a:b.a*(Math.abs(b.f-center)<=width/2+1e-8?1:.025)}));
 const pf=rf.map(b=>({...b,a:b.a*(b.kind==='image'&&s.reject?.025:1)}));
 const mix=(list,lo)=>list.flatMap(b=>[
  {...b, f:Math.abs(b.f-lo),a:b.a*.5,name:b.name+' (−)'},
  {...b,f:b.f+lo,a:b.a*.5,name:b.name+' (+)'}
 ]);
 const map={antenna:rf,rf:pf,lna:s.mode==='direct'?rf:pf};
 let inter=[],final=[],m1=[],m2=[];
 if(s.mode==='direct'){
  inter=filter(rf,n.center,n.bw);map.chan=inter;map.demod=[band(0,.5,'bb','BB',.012)];map.bf=map.demod;final=inter;
 }else if(s.mode==='hetero'){
  m1=mix(pf,n.lo);inter=filter(m1,n.fi,.3);map.mix=m1;map.lo=[band(n.lo,1,'lo','OL',0)];map.fi=inter;final=inter;
  if(n.double){m2=mix(inter,n.lo2);final=filter(m2,n.fi2,.3);map.mix2=m2;map.lo2=[band(n.lo2,1,'lo','OL 2',0)];map.fi2=final}
  map.ifamp=final;map.demod=[band(0,.5,'bb','BB',.012)];map.bf=map.demod;
 }else{
  m1=mix(pf,n.lo);inter=filter(m1,0,.05);map.lo=[band(n.lo,1,'lo','OL',0)];map.mixI=m1;map.mixQ=m1;map.lpfI=inter;map.lpfQ=inter;map.dsp=[band(0,.5,'bb','BB',.012)];map.bf=map.dsp;final=inter;
 }
 const wanted=final.filter(b=>b.kind==='wanted').reduce((a,b)=>Math.max(a,b.a),0);
 const interference=final.filter(b=>b.kind==='image').reduce((a,b)=>Math.max(a,b.a),0);
 return {rf,pf,inter,m1,m2,final,map,wanted,interference};
}
// Baseband example: normalized AM envelope or PM phase-demodulation, schematic.
// Offset is expressed in kHz, time in ms, so offset*t is cycles.
export function baseband(s,tMs){
 const a=1+.55*Math.cos(2*Math.PI*.7*tMs);
 const angle=s.phase*Math.PI/180-2*Math.PI*s.offset*tMs;
 if(s.mode==='homo'){
  const phi=s.iq?.8*Math.sin(2*Math.PI*.7*tMs):0;
  const I=(s.iq?1:a)*Math.cos(phi+angle),Q=(s.iq?1:a)*Math.sin(phi+angle);
  const target=s.iq?phi:.55*Math.cos(2*Math.PI*.7*tMs);
  // PM: constant local phase can be calibrated out, frequency error remains as a ramp.
  const out=s.iq?phi-2*Math.PI*s.offset*tMs : I-Math.cos(s.phase*Math.PI/180);
  return {target,out,I,Q};
 }
 const b=bands(s),gain=b.wanted/(s.mode==='direct'?1:s.variant==='double'?.25:.5);
 const imageGain=b.interference/(s.variant==='double'?.25:.5);
 const target=.55*Math.cos(2*Math.PI*.7*tMs);
 return {target,out:gain*target+imageGain*.55*Math.sin(2*Math.PI*1.15*tMs),I:0,Q:0};
}
