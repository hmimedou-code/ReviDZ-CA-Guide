import {FS,fft,db} from './model.js';
// Bilateral, windowed periodogram, W/Hz for 1-ohm normalized samples.
export function periodogramSlices(samples,size=512,fs=FS){
 const win=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(size-1)));
 const norm=fs*win.reduce((s,w)=>s+w*w,0), rows=[];
 for(let at=0;at+size<=samples.length;at+=size){
  const re=Float64Array.from(win,(w,i)=>samples[at+i]*w),im=new Float64Array(size);
  fft(re,im);
  rows.push({t:(at+size/2)/fs,values:Float64Array.from({length:size},(_,i)=>{const j=(i+size/2)%size;return (re[j]**2+im[j]**2)/norm})});
 }
 return {rows,fs,size,df:fs/size};
}
export function spectrumPair(a){
 const before=periodogramSlices(a.input),after=periodogramSlices(a.out);
 let peak=-Infinity;
 for(const r of [...before.rows,...after.rows])for(const v of r.values)peak=Math.max(peak,db(v));
 const top=Math.ceil(peak/10)*10,bottom=top-70;
 return {before,after,top,bottom,B:a.B};
}
export function sampleTrace(samples,start,count,points=180){
 return Array.from({length:points},(_,i)=>{const k=(start+Math.floor(i*(count-1)/(points-1)))%samples.length;return samples[k]});
}
export function commonPeak(...arrays){let max=0;for(const a of arrays)for(const v of a)max=Math.max(max,Math.abs(v));return Math.max(max,1e-9)*1.06}
