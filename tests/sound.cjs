const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const {mock}=require('node:test');
const root=path.join(__dirname,'..');
function load(file,cache=new Map()){
 const full=path.resolve(root,file);if(cache.has(full))return cache.get(full).exports;
 const module={exports:{}};cache.set(full,module);
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>{
  if(name.startsWith('@/'))return load(name.slice(2)+'.ts',cache);
  if(name.startsWith('.'))return load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts',cache);
  return require(name);
 },module,module.exports);return module.exports;
}

/* AudioContext falso: guarda o grafo, a automação e os horários de cada fonte. */
function param(value=0){return{value,log:[],
 setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t)&&t>=0,'set inválido');this.value=v;this.log.push(['set',v,t]);},
 linearRampToValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t),'rampa inválida');this.value=v;this.log.push(['lin',v,t]);},
 exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t),'rampa exponencial para zero');this.value=v;this.log.push(['exp',v,t]);},
 cancelScheduledValues(){}};}
const contexts=[];
class FakeContext{
 constructor(){this.currentTime=0;this.sampleRate=8000;this.state='suspended';this.nodes=[];this.destination=this.node('destination');this.allow=true;contexts.push(this);}
 node(kind,extra={}){const n={kind,outputs:[],connect(to){this.outputs.push(to);},disconnect(){},...extra};this.nodes?.push(n);return n;}
 source(kind,extra){const context=this;return this.node(kind,{startAt:undefined,stopAt:Infinity,
  start(t=context.currentTime){assert.ok(this.startAt===undefined,'start repetido');this.startAt=t;},
  stop(t=context.currentTime){this.stopAt=Math.min(this.stopAt,t);},...extra});}
 createGain(){return this.node('gain',{gain:param(1)});}
 createOscillator(){return this.source('osc',{type:'sine',frequency:param(440)});}
 createBufferSource(){return this.source('noise',{buffer:null,loop:false});}
 createBiquadFilter(){return this.node('filter',{type:'lowpass',frequency:param(350),Q:param(1)});}
 createStereoPanner(){return this.node('panner',{pan:param(0)});}
 createBuffer(_,length){const data=new Float32Array(length);return{getChannelData:()=>data};}
 resume(){if(this.allow)this.state='running';return Promise.resolve();}
 close(){this.state='closed';return Promise.resolve();}
}
const sources=c=>c.nodes.filter(n=>n.kind==='osc'||n.kind==='noise');
const reaches=(n,c,seen=new Set())=>n===c.destination||(!seen.has(n)&&(seen.add(n),(n.outputs||[]).some(o=>reaches(o,c,seen))));
const audible=c=>sources(c).filter(s=>reaches(s,c));
const overlap=list=>Math.max(0,...list.map(s=>list.filter(o=>o.startAt<=s.startAt&&o.stopAt>s.startAt).length));
/** Avança o relógio falso e o do áudio juntos. */
function run(c,seconds){for(let i=0;i<seconds*20;i++){c.currentTime+=0.05;mock.timers.tick(50);}}

(async()=>{
 mock.timers.enable({apis:['setTimeout','setInterval']});

 // noite-semente
 const beds=load('lib/soundBeds.ts');
 const {nightSeed,createComposer,TIMBRES}=beds;
 assert.equal(nightSeed(new Date(2026,11,22,23)),nightSeed(new Date(2026,11,23,2)),'a noite é uma só depois da meia-noite');
 assert.notEqual(nightSeed(new Date(2026,11,22,23)),nightSeed(new Date(2026,11,23,23)));
 const take=(reality,seed,n)=>{const next=createComposer(reality,seed);return Array.from({length:n},next);};
 assert.deepEqual(take('vazio',20261222,40),take('vazio',20261222,40),'mesma noite, mesmo sorteio');
 assert.notDeepEqual(take('vazio',20261222,40),take('vazio',20261223,40),'cada noite soa diferente');
 assert.deepEqual([...TIMBRES.vazio],['grilo','sino','vento','madeira','coruja']);
 assert.deepEqual([...TIMBRES.ceu],['passaro','rajada','sino','folhas','gota']);
 assert.deepEqual([...TIMBRES.planta],['lapis','regua','carimbo','papel','compasso']);
 for(const reality of ['ceu','vazio','planta'])for(let seed=20261201;seed<20261209;seed++){
  const list=take(reality,seed,400);
  for(const timbre of TIMBRES[reality])assert.ok(list.some(p=>p.timbre===timbre),`${reality} sem ${timbre}`);
  assert.ok(list.every((p,i)=>!i||p.timbre!==list[i-1].timbre),'timbre repetido em seguida');
  for(const p of list){
   assert.ok(p.pause>=1&&p.pause<=7,'frase sem pausa');assert.ok(p.length>0&&p.length<=6);assert.ok(p.voices.length>0);
   for(const v of p.voices){const end=v.env.at(-1)[0];assert.ok(end>0&&v.at>=0&&v.at+end<=p.length+1e-9,'voz passa da frase');
    assert.ok(v.env.every(([t,l],i)=>l>=0&&l<=0.5&&(!i||t>=v.env[i-1][0])),'volume fora do limite');
    assert.ok(v.env[0][1]===0&&v.env.at(-1)[1]===0,'voz começa ou termina com estalo');
    assert.ok(v.freq.every(([,f])=>f>=80&&f<=8000),`${p.timbre}: grave ou agudo demais para celular`);
    if(v.wave==='noise')assert.ok(v.filter,'ruído sem filtro');}
  }
  if(reality==='vazio'){const owls=list.flatMap((p,i)=>p.timbre==='coruja'?[i]:[]);
   assert.ok(owls.length<=list.length*0.08,'coruja não é rara: '+owls.length);
   assert.ok(owls.every((at,i)=>!i||at-owls[i-1]>=8),'corujas coladas');}
 }

 // motor
 const {createSoundEngine,MASTER_GAIN,MAX_VOICES,DUCK_GAIN}=load('lib/sound.ts');
 assert.ok(MASTER_GAIN<=0.2);assert.equal(MAX_VOICES,8);assert.ok(DUCK_GAIN>0&&DUCK_GAIN<=0.3);
 const make=(options)=>{let ctx;let made=0;const engine=createSoundEngine(()=>{made++;return ctx=new FakeContext()},options);return{engine,get ctx(){return ctx},get made(){return made}};};
 let t=make();t.engine.laugh();t.engine.play('chirp');t.engine.star(1);t.engine.duck(false);assert.equal(t.made,0,'desligado não cria áudio');assert.equal(t.engine.isRunning(),false);
 assert.equal(t.engine.setEnabled(true),true);assert.equal(t.engine.isRunning(),true);
 const master=t.ctx.nodes.find(n=>n.outputs.includes(t.ctx.destination));assert.equal(master.gain.value,MASTER_GAIN);
 assert.equal(createSoundEngine(()=>{throw new Error('sem áudio')}).setEnabled(true),false);t.engine.dispose();

 // no máximo 8 vozes, mesmo com tudo acontecendo ao mesmo tempo; e todas as noites têm frases
 for(const reality of ['ceu','vazio','planta']){
  t=make({today:()=>new Date(2026,11,22,21)});t.engine.setReality(reality);t.engine.setEnabled(true);
  const layers=audible(t.ctx).length;assert.ok(layers>=1&&layers<=3,`${reality}: camadas contínuas ${layers}`);
  run(t.ctx,90);assert.ok(audible(t.ctx).length-layers>=15,`${reality}: poucas frases`);
  for(let i=0;i<60;i++){t.engine.play('chirp');t.engine.play('tinido');t.engine.play('asas',1);t.engine.play('pirueta');t.engine.play('whoosh');t.engine.play('pop');t.engine.laugh();t.engine.star(i);run(t.ctx,0.1);}
  for(let i=0;i<20;i++){t.engine.play('pop');}
  assert.ok(overlap(audible(t.ctx))<=MAX_VOICES,`${reality}: ${overlap(audible(t.ctx))} vozes juntas`);
  t.engine.dispose();
 }

 // trocar de realidade cruza os ambientes, sem corte
 t=make();t.engine.setEnabled(true);run(t.ctx,5);
 const bedGain=s=>{let n=s;const bus=[];while(n&&n!==t.ctx.destination){bus.push(n);n=n.outputs[0];}return bus.at(-3);};
 const first=audible(t.ctx)[0],oldBed=bedGain(first),before=audible(t.ctx).length;const when=t.ctx.currentTime;
 t.engine.setReality('vazio');
 const newBed=bedGain(audible(t.ctx)[before]);assert.notEqual(oldBed,newBed);
 const down=oldBed.gain.log.at(-1),up=newBed.gain.log.at(-1);
 assert.equal(down[1],0);assert.equal(up[1],1);assert.ok(down[2]-when>=1&&up[2]-when>=1,'cruzamento curto demais');
 assert.equal(first.stopAt,Infinity,'o ambiente antigo parou de repente');run(t.ctx,3);assert.ok(first.stopAt<=t.ctx.currentTime,'o antigo ficou ligado');t.engine.dispose();

 // quatro chilros e quatro risadas, sem repetir a última
 for(const [name,call] of [['chilro',e=>e.play('chirp')],['risada',e=>e.laugh()]]){
  let seed=1;t=make({random:()=>(seed=(seed*16807)%2147483647)/2147483647});t.engine.setEnabled(true);
  const kinds=[];for(let i=0;i<60;i++){run(t.ctx,2.5);const before=audible(t.ctx).length;
   call(t.engine);const made=audible(t.ctx).slice(before).filter(s=>s.startAt===t.ctx.currentTime);assert.ok(made.length,name+' mudo');
   const f=made[0].frequency.log.map(e=>e[1]);kinds.push(made[0].type+':'+f.map((v,j)=>j?Math.sign(v-f[j-1]):f.length).join());}
  assert.equal(new Set(kinds).size,4,`${name}: ${new Set(kinds).size} versões`);
  assert.ok(kinds.every((k,i)=>!i||k!==kinds[i-1]),name+' repetiu a última');t.engine.dispose();
 }

 // eventos repetidos em sequência não viram metralhadora
 t=make();t.engine.setEnabled(true);run(t.ctx,1);
 for(const [effect,call] of [['asas',()=>t.engine.play('asas',1)],['tinido',()=>t.engine.play('tinido')],['risada',()=>t.engine.laugh()]]){
  run(t.ctx,3);const before=audible(t.ctx).length;call();const one=audible(t.ctx).length-before;call();call();assert.ok(one>0,effect);assert.equal(audible(t.ctx).length-before,one,effect+' acumulou');}

 // o ambiente abaixa (e volta), os efeitos não
 const ambient=t.ctx.nodes.find(n=>n.kind==='gain'&&n.outputs.includes(t.ctx.nodes.find(m=>m.outputs.includes(t.ctx.destination))));
 t.engine.duck(true);assert.equal(ambient.gain.value,DUCK_GAIN);run(t.ctx,2);t.engine.play('chirp');
 const chirp=audible(t.ctx).at(-1);assert.ok(!passes(chirp,ambient),'o chilro passou pelo ambiente');function passes(n,through){return n===through||(n.outputs||[]).some(o=>passes(o,through));}
 t.engine.duck(false);assert.equal(ambient.gain.value,1);t.engine.dispose();
 t=make();t.engine.duck(true);t.engine.setEnabled(true);
 assert.ok(t.ctx.nodes.some(n=>n.kind==='gain'&&n.gain.value===DUCK_GAIN),'ligar com vídeo tocando começa baixo');t.engine.dispose();

 // ligação com a página
 const element=(tag,{toggle=false,video=false}={})=>({tagName:tag,isConnected:true,paused:false,ended:false,muted:false,
  closest(selector){return (toggle&&selector.includes('data-sound-toggle'))||(video&&selector.includes('videoPlayer'))?this:null;}});
 const page=(cookie='')=>{
  const jar=new Map(cookie?[cookie.split('=')]:[]);
  const document=Object.assign(new EventTarget(),{documentElement:{dataset:{reality:'ceu'}},hidden:false,activeElement:null});
  Object.defineProperty(document,'cookie',{get:()=>[...jar].map(e=>e.join('=')).join('; '),set:v=>{const [n,x]=v.split(';')[0].split('=');jar.set(n,x);}});
  globalThis.window=new EventTarget();globalThis.document=document;globalThis.AudioContext=FakeContext;contexts.length=0;
  const client=load('lib/soundClient.ts');const stop=client.listenForSounds();
  const on=(target,type,el,extra={})=>{const e=Object.assign(new Event(type),extra);if(el)Object.defineProperty(e,'target',{value:el});target.dispatchEvent(e);};
  return{client,stop,document,jar,on,emit:(name,detail)=>window.dispatchEvent(new CustomEvent(name,{detail}))};
 };
 // primeira visita: desligado, e gesto nenhum liga
 let p=page();assert.equal(p.client.isSoundOn(),false);
 p.on(p.document,'click',element('DIV'));p.on(p.document,'keydown',element('DIV'),{key:'a'});assert.equal(contexts.length,0);
 assert.equal(p.client.setSound(true),true);assert.equal(p.jar.get('sound'),'on');
 assert.equal(p.client.setSound(false),false);assert.equal(p.jar.get('sound'),'off');assert.equal(p.client.isSoundOn(),false);p.stop();
 // quem já ligou: o botão mostra ligado e o som volta no primeiro gesto
 for(const [type,extra] of [['click',{}],['pointerup',{}],['touchend',{}],['keydown',{key:'a'}]]){
  p=page('sound=on');assert.equal(p.client.isSoundOn(),true);assert.equal(contexts.length,0,'criou áudio sem gesto');
  p.on(p.document,type,element('DIV'),extra);p.on(p.document,'click',element('DIV'));assert.equal(contexts.length,1,type);assert.equal(contexts[0].state,'running');p.stop();
 }
 p=page('sound=on');p.on(p.document,'keydown',element('DIV'),{key:'Escape'});assert.equal(contexts.length,0,'Esc não é gesto');
 p.on(p.document,'pointerup',element('BUTTON',{toggle:true}));p.on(p.document,'click',element('BUTTON',{toggle:true}));assert.equal(contexts.length,0,'o botão decide sozinho');
 p.client.setSound(!p.client.isSoundOn());assert.equal(p.jar.get('sound'),'off');p.on(p.document,'click',element('DIV'));assert.equal(contexts.length,0);p.stop();
 // um gesto que o navegador não aceita: o próximo tenta de novo, no mesmo contexto
 p=page('sound=on');const allow=FakeContext.prototype.resume;FakeContext.prototype.resume=function(){return Promise.resolve();};
 p.on(p.document,'touchend',element('DIV'));assert.equal(contexts[0].state,'suspended');FakeContext.prototype.resume=allow;
 p.on(p.document,'click',element('DIV'));assert.equal(contexts.length,1);assert.equal(contexts[0].state,'running');p.stop();

 // um minuto de leitura (gesto, asas, pouso, às vezes um cochilo): o Zefim não vira um tique
 {const clock=performance.now;let now=0;performance.now=()=>now;p=page();p.client.setSound(true);const c=contexts[0];
  const pass=s=>{now+=s*1000;c.currentTime+=s;};const heard=fire=>{const before=audible(c).length;fire();return audible(c).length>before?1:0;};
  const voo=state=>heard(()=>p.emit('fenda:voo',{state}));const got={asas:0,pouso:0,suspiro:0,bocejo:0};
  pass(5);voo('loose');voo('follow');pass(20);const start=now;
  for(let i=0;now-start<60000;i++){for(let k=0;k<2;k++){got.asas+=heard(()=>p.emit('fenda:rapido',{speed:0.9}));pass(0.3);}
   pass(0.8);got.pouso+=voo('perch');if(i%3===2){pass(2.7);got.suspiro+=voo('sleep');pass(0.5);}else pass(0.6);got.bocejo+=voo('follow');}
  assert.ok(got.pouso>=1&&got.pouso<=7,'pouso '+got.pouso);assert.ok(got.suspiro>=1&&got.suspiro<=2,'suspiro '+got.suspiro);assert.equal(got.bocejo,0,'cochilo curto não boceja');assert.ok(got.asas>=1&&got.asas<=30,'asas '+got.asas);
  // sono longo boceja; no toque, sair da borda e voltar a ela não é decolar
  pass(60);voo('perch');voo('sleep');pass(11);assert.equal(voo('follow'),1,'sono longo sem bocejo');
  voo('sleep');pass(3);assert.equal(voo('loose'),0,'acordar na borda soou como decolagem');voo('follow');pass(3);assert.equal(voo('loose'),0);
  voo('sleep');pass(3);assert.equal(voo('return'),1,'a volta depois de um cochilo ficou muda');
  performance.now=clock;p.stop();}

 // cada evento da tabela tem som
 p=page();p.client.setSound(true);const c=contexts[0];
 // o relógio dos timers fica parado: o ambiente não agenda nada e só os eventos contam
 const quiet=(label,fire)=>{const before=audible(c).length;c.currentTime+=50;fire();return audible(c).length-before;};
 const yes=(label,fire)=>assert.ok(quiet(label,fire)>0,label+' sem som');
 const no=(label,fire)=>assert.equal(quiet(label,fire),0,label+' não deveria soar');
 mock.restoreAll();
 yes('risada',()=>p.emit('fenda:risada'));yes('risco',()=>p.emit('fenda:risco'));yes('zefim',()=>p.emit('fenda:zefim'));
 yes('tinido',()=>p.emit('fenda:tinido'));yes('pirueta',()=>p.emit('fenda:pirueta'));yes('corta',()=>p.emit('fenda:corta'));
 yes('estrela',()=>p.emit('fenda:estrela',{index:7}));
 yes('voo rápido',()=>p.emit('fenda:rapido',{speed:0.9}));no('voo lento',()=>p.emit('fenda:rapido',{speed:0.2}));
 yes('solta',()=>p.emit('fenda:voo',{state:'loose'}));no('mesmo estado',()=>p.emit('fenda:voo',{state:'loose'}));
 no('segue',()=>p.emit('fenda:voo',{state:'follow'}));yes('pousa',()=>p.emit('fenda:voo',{state:'perch'}));
 yes('dorme',()=>p.emit('fenda:voo',{state:'sleep'}));{const clock=performance.now,later=clock.call(performance)+12000;performance.now=()=>later;yes('boceja',()=>p.emit('fenda:voo',{state:'follow'}));performance.now=clock;}
 yes('volta',()=>p.emit('fenda:voo',{state:'return'}));yes('casa',()=>p.emit('fenda:voo',{state:'home'}));
 yes('realidade',()=>{p.document.documentElement.dataset.reality='vazio';p.emit('fenda:reality','vazio');});
 yes('botão',()=>p.on(p.document,'click',{closest:s=>s.includes('.btn')?{}:null}));
 // estrelas em sequência: uma depois da outra, não um acorde
 c.currentTime+=8;const count=audible(c).length;[0,1,2].forEach(index=>p.emit('fenda:estrela',{index}));
 assert.ok(new Set(audible(c).slice(count).map(s=>s.startAt)).size>=3,'estrelas juntas');

 // vídeo do site tocando abaixa o ambiente
 const master2=c.nodes.find(n=>n.outputs.includes(c.destination));
 const bus=c.nodes.find(n=>n.kind==='gain'&&n.outputs.includes(master2));
 const level=()=>bus.gain.value;const video=element('VIDEO');
 p.on(p.document,'play',video);assert.equal(level(),DUCK_GAIN);
 video.paused=true;p.on(p.document,'pause',video);assert.equal(level(),1);
 video.paused=false;video.muted=true;p.on(p.document,'play',video);assert.equal(level(),1,'vídeo mudo não abaixa');
 video.muted=false;p.on(p.document,'volumechange',video);assert.equal(level(),DUCK_GAIN);
 video.isConnected=false;mock.timers.tick(1500);assert.equal(level(),1,'vídeo removido deixou o som baixo');
 const frame=element('IFRAME',{video:true});p.document.activeElement=frame;p.on(window,'blur');mock.timers.tick(10);assert.equal(level(),DUCK_GAIN,'player incorporado');
 p.document.activeElement=null;p.on(window,'focus');assert.equal(level(),1);
 // aba escondida cala; ao voltar, soa de novo
 p.document.hidden=true;p.on(p.document,'visibilitychange');assert.equal(master2.gain.value,0);
 p.document.hidden=false;p.on(p.document,'visibilitychange');assert.equal(master2.gain.value,MASTER_GAIN);assert.equal(p.jar.get('sound'),'on');
 // desligado, evento nenhum soa
 p.client.setSound(false);no('desligado',()=>{p.emit('fenda:risada');p.emit('fenda:estrela',{index:1});p.emit('fenda:pirueta');});
 p.stop();assert.equal(contexts.length,1,'um único contexto por aba');

 mock.timers.reset();delete globalThis.window;delete globalThis.document;delete globalThis.AudioContext;
 console.log('PASS sound');
})().catch(e=>{console.error(e.message.slice(0,600));console.error((e.stack.match(/sound\.cjs:\d+:\d+/)||[''])[0]);process.exit(1)});
