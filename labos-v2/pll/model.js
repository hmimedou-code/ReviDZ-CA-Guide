// Ideal sinusoidal phase detector, first-order RC filter and linear VCO.
// Time in seconds, phase in radians, frequencies in Hz, voltage in V.
export const defaults={fref:9,f0:8,kv:3,tau:.12,kd:1};
export function initial(){return {t:0,theta:0,phi:0,u:0,lockedFor:0}}
export function metrics(s,p){
  const f=p.f0+p.kv*s.u, err=p.fref-f;
  return {f,err,det:p.kd*Math.sin(s.phi),phase:Math.atan2(Math.sin(s.phi),Math.cos(s.phi)),outside:Math.abs(p.fref-p.f0)>=p.kv*p.kd};
}
export function advance(s,p,dt){
  // Midpoint integrator; phase and filter states share the same time step.
  const a=metrics(s,p);
  const midPhi=s.phi+Math.PI*a.err*dt;
  const midU=s.u+(a.det-s.u)*dt/(2*p.tau);
  const fmid=p.f0+p.kv*midU;
  s.phi+=2*Math.PI*(p.fref-fmid)*dt;
  s.u+=(p.kd*Math.sin(midPhi)-midU)*dt/p.tau;
  s.t+=dt; s.theta+=2*Math.PI*p.fref*dt;
  const m=metrics(s,p);
  s.lockedFor=(!m.outside&&Math.abs(m.err)<.04&&Math.abs(m.det-s.u)<.025&&Math.cos(s.phi)>0)?s.lockedFor+dt:0;
  return s;
}
export function equilibrium(p,frequency=p.fref){
 const lower=p.f0-p.kv*p.kd, upper=p.f0+p.kv*p.kd, u=(frequency-p.f0)/p.kv;
 const stable=frequency>lower&&frequency<upper;
 return {lower,upper,u,stable,phase:stable?Math.asin(u/p.kd):null};
}
