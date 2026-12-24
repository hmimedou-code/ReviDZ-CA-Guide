// Scientific models, normalized signal voltages on 1 Ω where applicable.
export const K=1.380649e-23,T0=290,FS=16384,N=8192;
export const lin=db=>10**(db/10);
export const db=x=>x>0?10*Math.log10(x):-Infinity;
export const dbm=x=>db(x)+30;
export const power=a=>a.reduce((s,x)=>s+x*x,0)/a.length;
export const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
export const add=(a,b)=>Float64Array.from(a,(x,i)=>x+b[i]);
export const scale=(a,g)=>Float64Array.from(a,x=>x*g);
export function rand(seed){let z=seed>>>0;return()=>{z=(Math.imul(1664525,z)+1013904223)>>>0;return(z+.5)/4294967296}}
export function gaussian(n=N,seed=1234){const r=rand(seed),a=new Float64Array(n);for(let i=0;i<n;i+=2){const v=Math.sqrt(-2*Math.log(r())),p=2*Math.PI*r();a[i]=v*Math.cos(p);if(i+1<n)a[i+1]=v*Math.sin(p)}return a}
export function normalize(a,P,center=true){const m=center?mean(a):0,b=Float64Array.from(a,x=>x-m),v=power(b);return scale(b,v>0?Math.sqrt(P/v):0)}
export function fft(re,im,inverse=false){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let size=2;size<=n;size*=2){const a=(inverse?2:-2)*Math.PI/size,wR=Math.cos(a),wI=Math.sin(a);for(let i=0;i<n;i+=size){let u=1,v=0;for(let j=0;j<size/2;j++){const p=i+j,q=p+size/2,r=re[q]*u-im[q]*v,s=re[q]*v+im[q]*u;re[q]=re[p]-r;im[q]=im[p]-s;re[p]+=r;im[p]+=s;[u,v]=[u*wR-v*wI,u*wI+v*wR]}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
export function filter(a,pass,fs=FS){const re=Float64Array.from(a),im=new Float64Array(a.length);fft(re,im);for(let i=0;i<a.length;i++){const f=(i<=a.length/2?i:i-a.length)*fs/a.length;if(!pass(f)){re[i]=0;im[i]=0}}fft(re,im,true);return re}
export const lowpass=(a,B)=>filter(a,f=>Math.abs(f)<=B);
export function tone(f,A=1){return Float64Array.from({length:N},(_,i)=>A*Math.cos(2*Math.PI*f*i/FS))}
export function welch(a,nseg=512){
 const avg=new Float64Array(nseg),win=Float64Array.from({length:nseg},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(nseg-1))),norm=win.reduce((s,x)=>s+x*x,0)*FS;let count=0;
 for(let at=0;at+nseg<=a.length;at+=nseg/2){const r=Float64Array.from(win,(w,i)=>a[at+i]*w),im=new Float64Array(nseg);fft(r,im);for(let i=0;i<nseg;i++)avg[i]+=(r[i]**2+im[i]**2)/norm;count++}
 return Array.from({length:nseg},(_,i)=>({x:(i-nseg/2)*FS/nseg,y:avg[(i+nseg/2)%nseg]/count}));
}
export function awgn({snr=0,B=512,f=256,seed=106}={}){
 const clean=tone(f),Ps=power(clean),Pn=Ps/lin(snr),noise=normalize(gaussian(N,seed),Pn),input=add(clean,noise),ns=lowpass(noise,B),cs=lowpass(clean,B),out=add(cs,ns),Pns=power(ns),Pss=power(cs),PSD=Pn/FS;
 return {clean,noise,input,ns,cs,out,Ps,Pn,Pns,Pss,PSD,inputSNR:db(Ps/Pn),outputSNR:Pss>1e-10?db(Pss/Pns):-Infinity,expectedN:2*B*PSD,psdIn:welch(noise),psdOut:welch(ns),mean:mean(noise),sigma:Math.sqrt(Pn),seed,B,f};
}
export function thermal(T,B,R){const P=K*T*B,V=Math.sqrt(4*K*T*B*R);return {P,V,Vload:V/2,PSD:K*T,dbm:dbm(P)}}
export function cascade(stages,B,Pin,req){
 const Fs=stages.map(a=>lin(a.nf)),Gs=stages.map(a=>lin(a.g));let prev=1;const contributions=Fs.map((F,i)=>{const c=(F-1)/prev;prev*=Gs[i];return c});const F=1+contributions.reduce((x,y)=>x+y,0),G=prev,Te=(F-1)*T0,noise=K*T0*B*F,floor=dbm(noise);
 let n=K*T0*B,signal=10**((Pin-30)/10);const trace=[{N:n,S:signal,ratio:db(signal/n)}];for(let i=0;i<stages.length;i++){n=Gs[i]*(n+(Fs[i]-1)*K*T0*B);signal*=Gs[i];trace.push({N:n,S:signal,ratio:db(signal/n)})}
 return {F,G,NF:db(F),gain:db(G),Te,noise,floor,MDS:floor+3,sensitivity:floor+req,SNRin:Pin-dbm(K*T0*B),SNRout:Pin-floor,contributions,trace};
}
// Fixed received signal power Se = 1 W, N0 B = 1 / linear reference SNR.
// For AM/DSSB/SSB, calculate actual sampled RF, coherent mixer, and ideal LPF.
export function modulationTheory(mode,snrbb,m=1){
 const Se=1,NB=Se/lin(snrbb);let Ap=0,Ab=0,Pb=0,Ne=NB,Ss=Se,Ns=NB,eff=1;
 if(mode==='am'){Ap=Math.sqrt(2*Se/(1+m*m/2));Ab=m*Ap;Pb=Ab*Ab/2;Ne=2*NB;Ss=Pb/4;Ns=NB/2;eff=Pb/(Ap*Ap+Pb)}
 if(mode==='dsb'){Pb=2*Se;Ab=Math.sqrt(2*Pb);Ne=2*NB;Ss=Pb/4;Ns=NB/2;eff=1}
 if(mode==='ssb'){Pb=4*Se;Ab=Math.sqrt(2*Pb);Ne=NB;Ss=Pb/16;Ns=NB/4;eff=1}
 if(mode==='bb'){Ab=Math.sqrt(2)}
 return {Se,NB,Ap,Ab,Pb,Ne,Ss,Ns,eff,snre:db(Se/Ne),snrs:db(Ss/Ns),snrbb,deltaE:db(Ss/Ns)-db(Se/Ne),deltaBB:db(eff)};
}
export function modulation(mode,snrbb=8,m=1,seed=242){
 const q=modulationTheory(mode,snrbb,m),fc=2048,B=512,fm=256,raw=gaussian(N,seed),lo=tone(fc),message=tone(fm,q.Ab),mSin=Float64Array.from(message,(_,i)=>q.Ab*Math.sin(2*Math.PI*fm*i/FS));let clean,noise,signalOut,noiseOut,mixed;
 if(mode==='bb'){clean=message;noise=normalize(lowpass(raw,B),q.Ne);signalOut=clean;noiseOut=noise;mixed=add(clean,noise)}
 else{
  clean=Float64Array.from(lo,(x,i)=>mode==='am'?(q.Ap+message[i])*x:mode==='dsb'?message[i]*x:.5*(message[i]*x-mSin[i]*Math.sin(2*Math.PI*fc*i/FS)));
  const pass=f=>mode==='ssb'?Math.abs(f)>=fc&&Math.abs(f)<=fc+B:Math.abs(Math.abs(f)-fc)<=B;
  noise=normalize(filter(raw,pass),q.Ne);mixed=Float64Array.from(clean,(x,i)=>(x+noise[i])*lo[i]);
  signalOut=lowpass(Float64Array.from(clean,(x,i)=>x*lo[i]),B);const dc=mean(signalOut);signalOut=Float64Array.from(signalOut,x=>x-dc); // remove carrier DC
  noiseOut=lowpass(Float64Array.from(noise,(x,i)=>x*lo[i]),B);const mu=mean(noiseOut);noiseOut=Float64Array.from(noiseOut,x=>x-mu);
 }
 const received=add(clean,noise),out=add(signalOut,noiseOut);
 return {...q,fc,B,fm,clean,noise,received,mixed,signalOut,noiseOut,out,measIn:db(power(clean)/power(noise)),measOut:db(power(signalOut)/power(noiseOut)),psdRF:welch(noise),psdBB:welch(noiseOut)};
}
// High-SNR analytical discriminator model, normalized sinusoidal message power 1/2.
export function angular(snrbb,index,B,deemphasis=false){
 const n=240,fc=.3*B;const curve=Array.from({length:n},(_,i)=>{const f=B*i/(n-1),x=f/B,fm=x*x,pm=1,H2=1/(1+(f/fc)**2);return {f,fm,pm,de:fm*H2,pre:1/H2}});
 const integral=key=>curve.reduce((s,a,i)=>s+a[key]*(i===0||i===n-1?.5:1),0)/(n-1);const ratio=integral('de')/integral('fm');
 const gainFM=db(1.5*index*index),gainPM=db(.5*index*index);return {curve,gainFM,gainPM,FM:snrbb+gainFM,PM:snrbb+gainPM,noiseReduction:-db(ratio),fc};
}
// Sampled small-angle equivalent noise model. Normalized time u = B*t,
// sample rate 64 samples per highest message period. No threshold/cycle slips.
export function angularSamples(snrbb,index,seed=598){
 const n=4096,rate=64;
 const theta=normalize(filter(gaussian(n,seed),f=>Math.abs(f)<=1,rate),1/lin(snrbb));
 const message=Float64Array.from({length:n},(_,i)=>Math.cos(2*Math.PI*i/rate));
 const pmNoise=scale(theta,1/index);
 // Numerical derivative in normalized time, periodic central difference.
 const fmNoise=Float64Array.from(theta,(_,i)=>(theta[(i+1)%n]-theta[(i+n-1)%n])*rate/(4*Math.PI*index));
 return {rate,message,pmNoise,fmNoise,pm:add(message,pmNoise),fm:add(message,fmNoise),pmSNR:db(power(message)/power(pmNoise)),fmSNR:db(power(message)/power(fmNoise))};
}
