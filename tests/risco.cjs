const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file){
 const full=path.resolve(root,file),module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>{
  if(name.startsWith('@/'))return load(name.slice(2)+'.ts');
  if(name.startsWith('.'))return load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts');
  return require(name);
 },module,module.exports);return module.exports;
}
const run=(s,seconds,set,dt=1/30)=>{let out,rings=0,peak=0,least=0;for(let t=0;t<seconds;t+=dt){if(set!==undefined)s.set(set);out=s.step(dt);rings+=out.remounted?1:0;peak=Math.max(peak,out.apart);least=Math.min(least,out.apart);}return {...out,rings,peak,least};};

// estilhaçar e remontar
{const {createShatter}=load('components/fenda3d/models/risco/shatter.ts');
const s=createShatter();
let r=run(s,1);assert.equal(r.apart,0);assert.equal(r.jitter,0);assert.equal(r.rings,0);
// rolar devagar só treme, sem soltar e sem tinido
r=run(s,1,0.2);assert.ok(r.apart<0.01,'devagar soltou');assert.ok(r.jitter>0.3,'devagar não treme');
r=run(s,2);assert.equal(r.rings,0);assert.ok(r.jitter<0.02);
// rápido parte; parou, volta sozinho com um único tinido
r=run(s,0.5,1);assert.ok(r.apart>0.9,'rápido não partiu '+r.apart);assert.equal(r.rings,0);
r=run(s,3);assert.equal(r.rings,1,'tinidos '+r.rings);assert.equal(r.apart,0);assert.ok(r.least>=-0.08,'apertou demais');
r=run(s,2);assert.equal(r.rings,0);
// quadros longos não estouram a mola
run(s,0.4,1,0.1);r=run(s,3,undefined,0.1);assert.equal(r.rings,1);assert.ok(r.peak<=1.05);
// valores fora da faixa
s.set(9);assert.ok(run(s,0.3,9).peak<=1.05);s.set(NaN);assert.ok(Number.isFinite(s.step(1/30).apart));}

const L=load('components/fenda/riscoLogic.ts');
// leitura das seções
{const keys=['a','b','c'];
assert.deepEqual([...L.restoreRead(null,keys)],[]);assert.deepEqual([...L.restoreRead('lixo{',keys)],[]);assert.deepEqual([...L.restoreRead('{"a":1}',keys)],[]);
assert.deepEqual([...L.restoreRead('["b","z","b"]',keys)],['b']);
let r=L.addRead(new Set(),'a',keys);assert.equal(r.added,true);assert.equal(r.completed,false);
assert.equal(L.addRead(r.read,'a',keys).added,false);assert.equal(L.addRead(r.read,'z',keys).added,false);
r=L.addRead(r.read,'b',keys);r=L.addRead(r.read,'c',keys);assert.equal(r.completed,true);
assert.equal(L.addRead(r.read,'c',keys).completed,false,'completa uma vez só');
assert.equal(L.addRead(new Set(),'a',[]).completed,false);
assert.equal(L.readingFast(2000,800),true);assert.equal(L.readingFast(-2000,800),true);assert.equal(L.readingFast(400,800),false);}

// caco: só no puxão muito rápido, com o Zefim solto, no máximo 1 a cada 30 s e 3 por visita
{const cut=L.createCutter();
for(const state of ['home','sleep','return'])assert.equal(cut(0,1,state),false);assert.equal(cut(0,0.5,'follow'),false);
assert.equal(cut(1000,0.95,'follow'),true);assert.equal(cut(2000,1,'follow'),false);assert.equal(cut(30999,1,'perch'),false);
assert.equal(cut(31000,1,'perch'),true);assert.equal(cut(70000,1,'follow'),true);assert.equal(cut(200000,1,'follow'),false,'quarto caco na visita');}

// estrelas: semeadas pela data, fora do texto
{assert.equal(L.daySeed(new Date(2026,11,22,1)),L.daySeed(new Date(2026,11,22,23)));
assert.notEqual(L.daySeed(new Date(2026,11,22)),L.daySeed(new Date(2026,11,23)));
for(const [w,h] of [[390,844],[768,1024],[1440,900]]){const a=L.starField(20261222,w,h);
 assert.equal(a.length,24);assert.deepEqual(a,L.starField(20261222,w,h));assert.notDeepEqual(a,L.starField(20261223,w,h));
 const margin=Math.min(56,Math.max(16,w*0.04));
 for(const s of a){assert.ok(s.x>=s.r&&s.x<=w-s.r&&s.y>=s.r&&s.y<=h-s.r,'fora da tela');
  assert.ok(s.x<=margin||s.x>=w-margin||s.y<=h*0.25,'nem margem nem topo');}
 assert.ok(a.filter(s=>s.x<=margin||s.x>=w-margin).length>=14);}
const box={left:100,top:1000,right:200,bottom:1040};
assert.equal(L.covered({x:150,y:20,r:3},1000,[box]),true);assert.equal(L.covered({x:150,y:20,r:3},0,[box]),false);
assert.equal(L.covered({x:204,y:20,r:3},1000,[box]),true,'folga');
// ao acender ela cresce 1,8 vez: nem assim encosta no texto, e as da margem continuam cabendo nela
assert.equal(L.covered({x:208,y:20,r:4},1000,[box]),true,'acesa em cima do texto');assert.match(fs.readFileSync(path.join(root,'components/fenda/risco.css'),'utf8'),/\[data-lit\][^}]*scale: 1\.8;/);
for(const w of [320,390,768,1440])for(let day=20261201;day<20261232;day++)for(const s of L.starField(day,w,850).slice(0,17))assert.ok(Math.min(s.x,w-s.x)+s.r*1.8+2<=Math.min(56,Math.max(16,w*0.04))+0.001,'fora da margem');
assert.equal(L.covered({x:220,y:20,r:3},1000,[box]),false);
assert.equal(L.glowAt({x:0,y:0},0,0),1);assert.equal(L.glowAt({x:0,y:0},500,0),0);assert.ok(L.glowAt({x:0,y:0},70,0)>0.3);
// sequência de sinos: três estrelas visíveis diferentes
for(let turn=0;turn<20;turn++){const run=L.chimeRun([2,5,9,11,17],turn);assert.equal(run.length,3);assert.equal(new Set(run).size,3);assert.ok(run.every(i=>[2,5,9,11,17].includes(i)));}
assert.notDeepEqual(L.chimeRun([2,5,9,11,17],0),L.chimeRun([2,5,9,11,17],1));
assert.deepEqual(L.chimeRun([4],3),[4]);assert.deepEqual(L.chimeRun([],3),[]);}

console.log('PASS risco');
