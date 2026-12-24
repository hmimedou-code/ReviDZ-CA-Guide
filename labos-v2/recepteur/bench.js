import * as THREE from '../vendor/three.module.min.js';
import {topology,stages} from './model.js';
const PALETTE={rf:0x55baff,fi:0x45e0b3,bb:0xb9a4ff,lo:0xffc66d};
const glyph={antenna:'⌁',amp:'▷',filter:'∿',mix:'⊗',osc:'∿',demod:'◈',speaker:'◖))',dsp:'I/Q'};
const typeOf=(id,s)=>id.startsWith('lo')?'lo':id==='bf'||id==='demod'||id==='dsp'||id.startsWith('lpf')?'bb':id==='fi'||id==='fi2'||id==='ifamp'||id==='mix2'?'fi':id.startsWith('mix')?(s.mode==='homo'?'bb':'fi'):'rf';
function texture(text,color='#f3f7fa',big=false){
 const c=document.createElement('canvas');c.width=512;c.height=big?256:112;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=(big?'bold 120px':'bold 51px')+' system-ui';ctx.fillText(text,256,c.height/2,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function disposeObject(obj){obj.traverse(o=>{o.geometry?.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){m.map?.dispose();m.dispose()}}})}
export class Bench{
 constructor(el,onSelect,onFail){
  this.el=el;this.onSelect=onSelect;this.onFail=onFail;this.angle=.12;this.zoom=1;this.running=!matchMedia('(prefers-reduced-motion: reduce)').matches;this.visible=true;this.active=true;this.dirty=true;this.nodes=new Map();this.edges=[];
  try{
   this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));this.renderer.setClearColor(0x081624);this.renderer.outputColorSpace=THREE.SRGBColorSpace;el.appendChild(this.renderer.domElement);
   this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-10,10,5,-5,.1,100);this.group=new THREE.Group();this.scene.add(this.group);
   this.scene.add(new THREE.HemisphereLight(0xd4edff,0x152335,2.1));const light=new THREE.DirectionalLight(0xe0f4ff,2.5);light.position.set(-6,10,6);this.scene.add(light);const rim=new THREE.DirectionalLight(0x4ccdb4,1.1);rim.position.set(6,5,-8);this.scene.add(rim);
   this.ray=new THREE.Raycaster();this.pointer=new THREE.Vector2();
   this.renderer.domElement.addEventListener('click',e=>this.pick(e));
   this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.fail()});
   new ResizeObserver(()=>this.resize()).observe(el);
   new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;this.dirty=true}).observe(el);
   this.loop=now=>{if(!this.renderer||this.failed)return;if(this.active&&this.visible&&!document.hidden&&(this.running||this.dirty)){if(this.running)for(const e of this.edges){e.dot.position.lerpVectors(e.start,e.end,((now*.00046+e.offset)%1));}this.renderer.render(this.scene,this.camera);this.dirty=false;el.dataset.ready='true'}requestAnimationFrame(this.loop)};requestAnimationFrame(this.loop);
  }catch(err){this.fail()}
 }
 fail(){if(this.failed)return;this.failed=true;this.el.dataset.ready='false';this.onFail?.()}
 block(id,x,z,s){
  const type=typeOf(id,s),col=PALETTE[type],g=new THREE.Group();g.position.set(x,.75,z);this.group.add(g);
  const mat=new THREE.MeshStandardMaterial({color:0x21425b,metalness:.32,roughness:.48,emissive:0x081523,emissiveIntensity:.2});
  const body=new THREE.Mesh(new THREE.BoxGeometry(1.48,.92,1.08),mat);body.userData.stage=id;g.add(body);
  const edge=new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry),new THREE.LineBasicMaterial({color:col,transparent:true,opacity:.75}));g.add(edge);
  const top=new THREE.Mesh(new THREE.BoxGeometry(1.34,.06,.94),new THREE.MeshStandardMaterial({color:col,metalness:.25,roughness:.45,emissive:col,emissiveIntensity:.04}));top.position.y=.49;top.userData.stage=id;g.add(top);
  const sym=new THREE.Mesh(new THREE.PlaneGeometry(1.14,.57),new THREE.MeshBasicMaterial({map:texture(glyph[stages[id].symbol]||'•','#eaf7fc',true),transparent:true,depthWrite:false}));sym.position.set(0,.05,.551);sym.userData.stage=id;g.add(sym);
  if(id==='antenna'){
   const metallic=new THREE.MeshStandardMaterial({color:0xb4d0de,metalness:.55,roughness:.3});const rod=(a,b)=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=new THREE.Vector3().subVectors(bv,av);let m=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,d.length(),12),metallic);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m)};rod([0,.48,0],[0,1.65,0]);rod([0,1.35,0],[-.6,2,0]);rod([0,1.35,0],[.6,2,0]);
  }
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture(stages[id].short,'#effaff'),transparent:true,depthTest:false}));label.scale.set(2.15,.47,1);label.position.set(0,id==='antenna'||id.startsWith('lo')?-.52:.88,id==='antenna'||id.startsWith('lo')?.75:-.45);label.renderOrder=5;g.add(label);
  this.nodes.set(id,{g,body,edge,top,x,z,col});
 }
 connector(a,b,kind){
  const A=this.nodes.get(a),B=this.nodes.get(b);if(!A||!B)return;
  const av=new THREE.Vector3(A.x,.72,A.z),bv=new THREE.Vector3(B.x,.72,B.z);
  let delta=new THREE.Vector3().subVectors(bv,av),dir=delta.clone().normalize();
  const start=av.clone().addScaledVector(dir,.72),end=bv.clone().addScaledVector(dir,-.72);
  delta.subVectors(end,start);if(delta.length()<.06)return;
  const color=PALETTE[kind],line=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,delta.length(),8),new THREE.MeshBasicMaterial({color}));line.position.copy(start).add(end).multiplyScalar(.5);line.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());this.group.add(line);
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(.13,.28,10),new THREE.MeshBasicMaterial({color}));arrow.position.copy(end);arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);this.group.add(arrow);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.085,12,10),new THREE.MeshBasicMaterial({color:0xf6ffff}));dot.position.copy(start);this.group.add(dot);this.edges.push({start,end,dot,offset:this.edges.length*.137});
 }
 set(s,selected){
  if(this.failed)return;
  this.s=s;this.selected=selected;const topo=topology(s),key=topo.main.join('|')+JSON.stringify(topo.branches);
  if(this.key!==key){
   this.key=key;disposeObject(this.group);this.group.clear();this.nodes.clear();this.edges=[];
   const dx=2.12,len=topo.main.length;
   topo.main.forEach((id,i)=>this.block(id,(i-(len-1)/2)*dx,-.5,s));
   for(const b of topo.branches){
    if(b.id==='lo'||b.id==='lo2'){const t=this.nodes.get(b.to);this.block(b.id,t.x-(s.mode==='homo'&&s.iq?1.45:0),s.mode==='homo'&&s.iq?4.5:3.2,s)}
    else{const from=this.nodes.get(b.from),end=this.nodes.get(b.to);this.block(b.id,from.x+dx,2.7,s);this.block(b.after,end.x-dx,2.7,s)}
   }
   this.width=len*dx+1.4;this.depth=s.mode==='homo'&&s.iq?8.4:6.6;
   const base=new THREE.Mesh(new THREE.BoxGeometry(this.width,.18,this.depth),new THREE.MeshStandardMaterial({color:0x12283b,metalness:.25,roughness:.72}));base.position.set(0,.03,.8);this.group.add(base);
   const grid=new THREE.GridHelper(this.width,Math.ceil(this.width),0x294f62,0x20394b);grid.position.set(0,.135,.8);grid.scale.z=this.depth/this.width;this.group.add(grid);
   for(let i=1;i<topo.main.length;i++){const a=topo.main[i-1],b=topo.main[i];let kind=typeOf(a,s);if(a==='demod'||a==='lpfI'||a==='dsp')kind='bb';this.connector(a,b,kind)}
   for(const b of topo.branches){if(b.id==='lo'||b.id==='lo2')this.connector(b.id,b.to,'lo');else{this.connector(b.from,b.id,'rf');this.connector(b.id,b.after,'bb');this.connector(b.after,b.to,'bb');this.connector(b.lo,b.id,'lo')}}
  }
  for(const [id,n] of this.nodes){const yes=id===selected;n.body.material.color.set(yes?0x22665d:0x21425b);n.body.material.emissive.set(yes?0x45e0b3:0x081523);n.body.material.emissiveIntensity=yes?.18:.2;n.edge.material.color.set(yes?0xb5ffe8:n.col);n.edge.material.opacity=yes?1:.68}
  this.resize();
 }
 resize(){
  if(this.failed||!this.renderer||!this.width)return;
  const w=this.el.clientWidth,h=this.el.clientHeight;if(!w||!h)return;
  this.renderer.setSize(w,h,false);const aspect=w/h,mobile=w<550;
  const targetX=mobile?(this.nodes.get(this.selected)?.x||0):0;
  const targetZ=mobile?Math.max(.25,Math.min(1.6,(this.nodes.get(this.selected)?.z||0)*.45)): .65;
  const viewWidth=(mobile?Math.max(6,aspect*4.4):Math.max(this.width*1.10,aspect*5.5))/this.zoom,viewHeight=viewWidth/aspect;
  this.camera.left=-viewWidth/2;this.camera.right=viewWidth/2;this.camera.top=viewHeight/2;this.camera.bottom=-viewHeight/2;
  this.camera.position.set(targetX+Math.sin(this.angle)*12,10,targetZ+Math.cos(this.angle)*14);
  this.camera.lookAt(targetX,.65,targetZ);this.camera.updateProjectionMatrix();this.dirty=true;
 }
 pick(e){if(this.failed)return;const r=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const hits=this.ray.intersectObjects([...this.nodes.values()].map(n=>n.body),false);if(hits.length)this.onSelect(hits[0].object.userData.stage)}
 rotate(){this.angle=this.angle>.35?-.32:this.angle+.22;this.resize()}
 scale(f){this.zoom=Math.max(.65,Math.min(2,this.zoom*f));this.resize()}
 reset(){this.angle=.12;this.zoom=1;this.resize()}
 setRunning(v){this.running=v;this.dirty=true}
 setActive(v){this.active=v;this.dirty=true}
}
