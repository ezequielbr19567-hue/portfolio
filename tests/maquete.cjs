// Geometria das maquetes: nada sai da base, a luz da noite não deixa mancha escura e as peças grandes fecham.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript'),THREE=require('three');
const root=path.join(__dirname,'..'),cache=new Map();
function load(file){
 const full=path.resolve(root,file);if(cache.has(full))return cache.get(full).exports;
 const module={exports:{}};cache.set(full,module);
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('.')?load(path.resolve(path.dirname(full),name)+'.ts'):require(name),module,module.exports);
 return module.exports;
}
const dir='components/fenda3d/maquete/';let failed=0;
const check=(name,fn)=>{try{fn()}catch(e){failed++;console.error('FALHOU '+name+': '+e.message.split('\n')[0])}};
const SEEDS=[...new Set([18,...SITE()])];
function SITE(){const {planFor}=load('components/fenda3d/maquetteData.ts');return [...new Set([0,1,2].map(i=>planFor(i).seed))]}
const {finish}=load(dir+'passos.ts');

// Low Poly: a base é um prisma de 14 lados, com aro claro na borda (a partir de 0,965)
const SIDES=14,HALF=Math.PI/SIDES;
const reach=(x,z)=>{const a=(((Math.atan2(z,x)%(2*HALF))+2*HALF)%(2*HALF))-HALF;return Math.hypot(x,z)*Math.cos(a)/Math.cos(HALF)};
for(const [kind,size,Rw] of [['ilha','p',2.45],['cidade','m',3.4],['mundo','g',4.2]])for(const seed of SEEDS){
 const api=load(dir+'lowpoly.ts').build({kind,size,seed}),scene=api.group.children[0],v=new THREE.Vector3();api.setReality('vazio');
 const points=(mesh,fn)=>{const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++)fn(v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld),i)};
 let solid=0,light=0,beam=0,dark=0;
 for(const t of [0,1,2,3,4,5,6]){
  api.update(t,false);api.group.updateMatrixWorld(true);const back=scene.matrixWorld.clone().invert();
  scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;
   if(o.material.blending!==THREE.AdditiveBlending){points(o,q=>{q.applyMatrix4(back);if(q.y>-0.93&&q.y<0)solid=Math.max(solid,reach(q.x,q.z)/Rw)});return}
   const c=o.geometry.attributes.color,isBeam=o.position.lengthSq()>0;
   points(o,(q,i)=>{q.applyMatrix4(back);if(c.itemSize<4||(c.getX(i)<0.1&&c.getW(i)>0))dark++;if(isBeam)beam=Math.max(beam,Math.hypot(q.x,q.z)/api.radius);else light=Math.max(light,reach(q.x,q.z)/Rw)})});
 }
 const at=`low poly ${kind} ${seed}`;
 check(at+' luz',()=>{assert.equal(dark,0,'borda da luz pinta escuro');assert.ok(light<=1,'poça passa da base: '+light.toFixed(3));assert.ok(beam<=1.15,'facho sai do quadro: '+beam.toFixed(3))});
 check(at+' base',()=>assert.ok(solid<=0.965,'peça passa do aro: '+solid.toFixed(3)));
 api.dispose();
}

// Realismo: lavouras inteiras dentro do contorno e arena com o anel fechado
for(const seed of SEEDS){
 const s=finish(load(dir+'realista/mundo.ts').mundo(seed)),fields=[];let m=null;
 const g=new Proxy({},{get:(_,k)=>k==='translate'?(x,z)=>{m={x,z,a:0}}:k==='rotate'?a=>{if(m)m.a=a}:k==='fillRect'?(x,z,w,d)=>{if(m&&Math.abs(x+w/2)<1e-9&&Math.abs(z+d/2)<1e-9)fields.push({...m,w,d})}:()=>({addColorStop(){}}),set:()=>true});
 for(const f of s.paint){m=null;f(g)}
 check('realismo lavouras '+seed,()=>{assert.ok(fields.length>=5,'poucas lavouras: '+fields.length);
  for(const f of fields)for(const i of [-1,0,1])for(const j of [-1,0,1]){const u=i*f.w/2,v=j*f.d/2,x=f.x+u*Math.cos(f.a)-v*Math.sin(f.a),z=f.z+u*Math.sin(f.a)+v*Math.cos(f.a),gap=s.out(Math.atan2(z,x))-Math.hypot(x,z);assert.ok(gap>=0.1,`lavoura ${f.x},${f.z} a ${gap.toFixed(2)} da borda`)}});
}
check('realismo arena',()=>{const {arena,Batch}=load(dir+'realista/obra.ts'),b=new Batch();arena(b);const p=b.geometry().attributes.position,top=Array(30).fill(0);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i)/0.84;if(Math.hypot(x,z)<0.7)continue;const a=(Math.atan2(x,z)/(2*Math.PI)+1)%1*30;top[Math.round(a)%30]=Math.max(top[Math.round(a)%30],p.getY(i))}
 assert.ok(Math.max(...top)-Math.min(...top)<0.01,'anel com degrau de '+(Math.max(...top)-Math.min(...top)).toFixed(2))});

// Stud-Style: a cachoeira nasce na serra, em córrego estreito, e só a queda é a pique
check('studs cachoeira',()=>{const {land}=load(dir+'studs/mundo.ts');let wide=0,spring=0;
 const wet=(x,z)=>{const c=land(x,z);return c.water&&c.h>0},run=(x,z,dx,dz)=>{let n=1;for(const k of [1,-1])for(let i=k;wet(x+dx*i,z+dz*i);i+=k)n++;return n};
 for(let z=-40;z<-22;z++)for(let x=-24;x<0;x++){if(!wet(x,z))continue;const h=land(x,z).h;spring=Math.max(spring,h);wide=Math.max(wide,Math.min(run(x,z,1,0),run(x,z,0,1)));
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1]]){const nb=land(x+dx,z+dz);assert.ok(nb.water||nb.h>=h,`córrego sem margem em ${x},${z}`)}}
 assert.ok(wide>0&&wide<=3,'água larga no alto: '+wide);assert.ok(spring>=14,'nasce baixo: '+spring);
 for(let x=-15;x<-2;x++)for(let z=-34;z<-23;z++){const a=land(x,z).h,b=land(x+1,z).h;assert.ok(Math.abs(a-b)<=4,`paredão de ${Math.abs(a-b)} em ${x},${z}`)}});

if(failed){console.error(failed+' falhas');process.exit(1)}
console.log('maquete ok');
