const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file,mocks={}){
 const full=path.resolve(root,file),module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>{
  if(name in mocks)return mocks[name];
  if(name.startsWith('@/'))return load(name.slice(2)+'.ts',mocks);
  if(name.startsWith('.'))return load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts',mocks);
  return require(name);
 },module,module.exports);return module.exports;
}
(async()=>{
 // dados do currículo
 const {PROFILE}=load('config/profile.ts');
 const {text}=load('lib/i18n.ts');
 assert.equal(PROFILE.name,'Ezequiel Brasil Pothin Filho');
 assert.equal(PROFILE.email,'ezequielbrfilho@hotmail.com');
 assert.equal(load('config/portfolio.ts').CONTACT_EMAIL,PROFILE.email);
 assert.equal(text(PROFILE.tagline,'pt'),'Crio mapas, sistemas e automações.');
 assert.deepEqual(PROFILE.proofs.map(p=>text(p.value,'pt')),['3,6 mi','16','2º','Bronze']);
 assert.deepEqual(PROFILE.featured.map(f=>f.id),['bunker','automacao','planilha']);
 assert.deepEqual(PROFILE.skills.map(s=>text(s,'pt')),['Excel','Power Automate','Lua (Luau)','Roblox Studio','Atendimento ao cliente']);
 assert.ok(!/\(\d{2}\)\s?\d{4,5}-?\d{4}|\b1\d anos\b|E\.E\.E\.M|Escola Estadual/i.test(JSON.stringify(PROFILE)));


 // idioma e realidade
 const {pickLanguage}=load('lib/i18n.ts');
 assert.equal(pickLanguage(undefined,null),'pt');
 assert.equal(pickLanguage('en','pt-BR,pt;q=0.9'),'en');
 assert.equal(pickLanguage(undefined,'fr-FR,en-US;q=0.8,pt;q=0.7'),'en');
 assert.equal(pickLanguage('xx','ja'),'pt');
 const {parseReality,REALITIES}=load('lib/reality.ts');
 assert.deepEqual([...REALITIES],['ceu','vazio','planta']);
 assert.equal(parseReality('vazio'),'vazio');assert.equal(parseReality('<x>'),'ceu');assert.equal(parseReality(undefined),'ceu');

 // realidades: arraste e contraste
 const {dragResult}=load('lib/reality.ts');
 assert.equal(dragResult('ceu',0.61),'vazio');assert.equal(dragResult('ceu',0.6),'ceu');
 assert.equal(dragResult('vazio',0.9),'ceu');assert.equal(dragResult('planta',1),'planta');
 const css=fs.readFileSync(path.join(root,'app/(site)/fenda.css'),'utf8');
 const lum=h=>{const c=[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
 const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+0.05)/(y+0.05)};
 for(const r of REALITIES){
  const block=css.match(new RegExp(`\\[data-reality="${r}"\\]\\s*\\{([^}]*)\\}`))[1];
  const v=n=>block.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`))[1];
  for(const [fg,bg] of [['ink','bg'],['muted','bg'],['ink','surface'],['muted','surface'],['accent-ink','accent'],['accent','bg']])
   assert.ok(ratio(v(fg),v(bg))>=4.5,`${r}: ${fg}/${bg}`);
 }

 // conteúdo da página
 const {loadPageContent,featuredImage}=load('lib/pageContent.ts');
 const saved={builderProjects:[{title:{pt:'Build a Bunker  — 27/07/2025',en:''},image:'/a.png'}],programmerProjects:[]};
 assert.deepEqual(await loadPageContent(async()=>({content:saved,source:'saved'})),{status:'ok',content:saved});
 assert.deepEqual(await loadPageContent(async()=>({content:saved,source:'default'})),{status:'unavailable'});
 const quiet=console.error;console.error=()=>{};
 assert.deepEqual(await loadPageContent(async()=>{throw new Error('x')}),{status:'unavailable'});
 console.error=quiet;
 assert.deepEqual(await loadPageContent(()=>new Promise(()=>{}),20),{status:'unavailable'});
 assert.equal(featuredImage(saved,'Build a Bunker'),'/a.png');assert.equal(featuredImage(saved,'Outro'),undefined);

 // galeria
 const {galleryItems,cleanDescription,extraMedia,visibleGames}=load('lib/pageContent.ts');
 const gal={builderProjects:[{title:'2022'},{title:'Lobby Hospital'}],programmerProjects:[{title:{pt:'Menu Inicial',en:''}},{title:{pt:'',en:''}}],media:[{type:'image',url:'/m.png',title:''},{type:'image',url:'  ',title:'x'},{type:'video',url:'https://youtu.be/x',title:''}],games:[{label:'vazio',url:'#'},{label:'com id',universeId:'12'}]};
 assert.deepEqual(galleryItems(gal).map(p=>text(p.title,'pt')),['Lobby Hospital','2022','Menu Inicial']);
 assert.equal(cleanDescription('Descreva este projeto.','pt'),'');assert.equal(cleanDescription({pt:'Descreva este projeto.',en:'Describe this project.'},'en'),'');
 assert.equal(cleanDescription({pt:'Low Poly',en:''},'pt'),'Low Poly');
 assert.deepEqual(extraMedia(gal).map(m=>m.url),['/m.png','https://youtu.be/x']);
 assert.deepEqual(visibleGames(gal).map(g=>g.label),['com id']);
 // intro
 const {INTRO_SCRIPT}=load('lib/intro.ts');
 const runIntro=({seen=null,hash='',blocked=false}={})=>{const doc={documentElement:{dataset:{}},get cookie(){throw new Error('a abertura não lê cookie')}};const store={getItem(){if(blocked)throw 1;return seen},setItem(){}};
  new Function('document','location','sessionStorage','matchMedia',INTRO_SCRIPT)(doc,{hash},store,()=>{throw new Error('a abertura não lê o ajuste do sistema')});return doc.documentElement.dataset.intro;};
 assert.equal(runIntro(),'play');for(const o of [{seen:'1'},{hash:'#contato'},{blocked:true}])assert.equal(runIntro(o),undefined);
 // som
 const {createSoundEngine,MASTER_GAIN}=load('lib/sound.ts');
 let created=0;const node=()=>new Proxy(function(){},{get:(_,k)=>k==='then'?undefined:k===Symbol.toPrimitive?()=>0:node(),apply:()=>node(),set:()=>true});
 const engine=createSoundEngine(()=>{created++;return node()});
 engine.setReality('vazio');engine.laugh();engine.play('pop');assert.equal(created,0);
 assert.equal(engine.setEnabled(true),true);engine.laugh();engine.play('chirp');engine.play('whoosh');engine.setReality('planta');engine.setReality('ceu');assert.equal(engine.setEnabled(false),false);engine.setEnabled(true);assert.equal(created,1);
 assert.ok(MASTER_GAIN<=0.2);assert.equal(createSoundEngine(()=>{throw new Error('sem áudio')}).setEnabled(true),false);engine.dispose();
 // marca
 assert.ok(!fs.existsSync(path.join(root,'public/brand.png')),'brand.png ainda existe');
 const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
 for(const f of ['app','components','config','lib','public'].flatMap(walk))assert.ok(!/brand\.png|Simohayha931/.test(fs.readFileSync(path.join(root,f),'utf8')),f);
 // revisão final: rota pública sem dados do dono e textos de preenchimento
 {const {defaultPortfolio}=load('config/portfolio.ts');const stored=structuredClone(defaultPortfolio);
 stored.links.email='mailto:antigo@example.com';stored.owner.displayName='Dono de Teste';
 const route=load('app/api/content/route.ts',{'@/lib/contentStore':{getPublicPortfolioContent:async()=>({content:stored,source:'saved'})}});
 const body=await (await route.GET()).json();
 assert.ok(!/antigo@|Dono de Teste|ezequielbrfilho/.test(JSON.stringify(body)),'rota pública expõe e-mail ou dono');
 assert.equal(body.source,'saved');assert.ok(load('lib/contentValidation.ts').isPortfolioContent(body.content));assert.equal(stored.owner.displayName,'Dono de Teste');
 const {cleanDescription}=load('lib/pageContent.ts');
 for(const filler of ['Descreva este pacote.','Describe this package.','Descrição','Description'])assert.equal(cleanDescription(filler,'pt'),'',filler);}
 // verificação: idioma com texto de preenchimento usa o outro; marcador digitado não duplica
 {const {cleanDescription,featureLabel}=load('lib/pageContent.ts');
 assert.equal(cleanDescription({en:'Included item',pt:'Stud-Style'},'en'),'Stud-Style');
 assert.equal(cleanDescription({en:'Stud Style',pt:'Descreva este projeto.'},'pt'),'Stud Style');
 assert.equal(cleanDescription({en:'Description',pt:'Descrição'},'pt'),'');
 assert.equal(cleanDescription({en:'Hello',pt:'Olá'},'en'),'Hello');
 assert.equal(featureLabel({en:'• Gameplay logic',pt:'• Lógica'},'en'),'Gameplay logic');
 assert.equal(featureLabel('Stud-Style','pt'),'Stud-Style');}
 // 3D: cena parada só nos testes, maquetes determinísticas e estilo por item do pacote
 {const {isStill}=load('lib/motion.ts');const {document:before}=globalThis;
 const still=dataset=>{globalThis.document={documentElement:{dataset}};try{return isStill()}finally{globalThis.document=before}};
 assert.equal(still({}),false);assert.equal(still({still:'1'}),true);assert.equal(still({still:'0'}),false);assert.equal(still({motion:'off'}),false);
 const {maquetteVoxels,styleFor,planFor,MAX_VOXELS}=load('components/fenda3d/maquetteData.ts');
 const a=maquetteVoxels('ilha',7,'m'),b=maquetteVoxels('ilha',7,'m');assert.deepEqual(a,b);assert.notDeepEqual(a,maquetteVoxels('ilha',8,'m'));
 for(const kind of ['bunker','cidade','ilha','arena'])for(const size of ['p','m','g']){const v=maquetteVoxels(kind,3,size);
  assert.ok(v.length>60&&v.length<=MAX_VOXELS,`${kind}-${size}: ${v.length}`);
  assert.equal(new Set(v.map(c=>`${c.x},${c.y},${c.z}`)).size,v.length,`${kind}-${size}: cubos sobrepostos`);}
 assert.ok(maquetteVoxels('cidade',3,'p').length<maquetteVoxels('cidade',3,'g').length);
 assert.deepEqual(['Stud-Style','Semi-Realism','Semi-Realismo','Low Poly','Realism','Lógica de gameplay'].map(styleFor),['studs','semi','semi','lowpoly','realista',null]);
 assert.deepEqual([0,1,2,3,4].map(i=>planFor(i).kind),['ilha','cidade','arena','bunker','ilha']);}
 // estimativa de preço dos pacotes
 {const {parsePrice,sumPrices,orderText}=load('lib/estimate.ts');
 assert.deepEqual(parsePrice(' R$ 80 ou 2500 Robux.'),{brl:80,robux:2500,from:false});
 assert.deepEqual(parsePrice('R$ 250+ ou 10000+ Robux.'),{brl:250,robux:10000,from:true});
 assert.deepEqual(parsePrice('R$ 1.500 ou 30.000 Robux'),{brl:1500,robux:30000,from:false});
 assert.deepEqual(parsePrice('Negociamos no DM.'),{brl:null,robux:null,from:false});
 const s=sumPrices(['R$ 80 ou 2500 Robux.','R$ 250+ ou 10000+ Robux.','Negociamos no DM.']);
 assert.deepEqual([s.brl,s.robux,s.from,s.open],[330,12500,true,1]);
 assert.deepEqual([sumPrices([]).brl,sumPrices([]).robux,sumPrices([]).open],[0,0,0]);
 const msg=orderText('pt',['Mapas pequenos.','Sistemas'],sumPrices(['R$ 80 ou 2500 Robux.','Negociamos no DM.']));
 assert.ok(msg.includes('Mapas pequenos')&&msg.includes('R$ 80')&&msg.includes('2.500 Robux')&&/combinar/.test(msg),msg);}
 // achados da revisão: moedas que não cobrem todos os pacotes e formatos comuns do painel
 {const {parsePrice,sumPrices,totalText}=load('lib/estimate.ts');const total=list=>totalText('pt',sumPrices(list));
 assert.equal(total(['R$ 80']),'R$ 80');assert.equal(total(['R$ 80 ou 2500 Robux','R$ 50']),'R$ 130');
 assert.equal(total(['500 Robux','R$ 80 ou 2500 Robux']),'3.000 Robux');assert.equal(total(['R$ 80','500 Robux']),'R$ 80 + 500 Robux');
 assert.equal(total(['R$ 80 ou 2500 Robux','Negociamos no DM']),'R$ 80 ou 2.500 Robux + itens a combinar');
 assert.equal(parsePrice('2,500 Robux').robux,2500);assert.equal(parsePrice('R$ 1.500,00').brl,1500);assert.equal(parsePrice('R$ 80,00').brl,80);
 assert.deepEqual(parsePrice('a partir de R$ 100'),{brl:100,robux:null,from:true});assert.deepEqual(parsePrice('R$ 80 a 150'),{brl:80,robux:null,from:true});
 assert.equal(parsePrice('R$ 80 ou 2500 Robux.').from,false);}
 // mistura sem moeda em comum não cobra duas vezes; faixa conta o menor valor nas duas moedas
 {const {parsePrice,sumPrices,totalText}=load('lib/estimate.ts');
 assert.equal(totalText('pt',sumPrices(['R$ 80','R$ 250+ ou 10000+ Robux.','500 Robux'])),'a partir de R$ 330 + 500 Robux');
 assert.deepEqual(parsePrice('1000 a 2000 Robux'),{brl:null,robux:1000,from:true});
 assert.deepEqual(parsePrice('R$ 80 a 150 ou 3000 a 6000 Robux'),{brl:80,robux:3000,from:true});
 assert.deepEqual(parsePrice('R$ 80 - 2500 Robux'),{brl:80,robux:2500,from:false});}
 // movimento ligado para todos: nem o ajuste do sistema nem o cookie antigo contam
 for(const f of ['app','components','lib'].flatMap(walk).filter(f=>/\.(tsx?|css)$/.test(f)))
  assert.ok(!/prefers-reduced-motion|data-motion|dataset\.motion|Ativar movimento|Reduzir movimento/.test(fs.readFileSync(path.join(root,f),'utf8')),f);
 assert.ok(!fs.existsSync(path.join(root,'components/fenda/MotionToggle.tsx')));
 // noite sozinha das 19h às 6h; a escolha da pessoa vale até a próxima virada
 {const {realityForHour,nextTurn,pickValue,parsePick,PICK_COOKIE}=load('lib/reality.ts');
 for(let h=0;h<24;h++)assert.equal(realityForHour(h),h>=19||h<6?'vazio':'ceu',h+'h');
 const at=(d,h,m=0)=>new Date(2026,11,d,h,m);
 for(const [from,to] of [[at(22,12),at(22,19)],[at(22,18,59),at(22,19)],[at(22,19),at(23,6)],[at(22,23,30),at(23,6)],[at(23,0),at(23,6)],[at(23,5,59),at(23,6)],[at(23,6),at(23,19)],[at(31,20),new Date(2027,0,1,6)]])
  assert.equal(nextTurn(from).getTime(),to.getTime(),String(from));
 assert.equal(parsePick(pickValue('planta',1000),999),'planta');assert.equal(parsePick(pickValue('planta',1000),1000),null);
 for(const bad of [undefined,'','planta','xx.9999','planta.abc','planta.99 '])assert.equal(parsePick(bad,1),null,String(bad));
 // antes da pintura
 const {REALITY_SCRIPT}=load('lib/realityScript.ts');
 const paint=(date,cookie='')=>{const html={dataset:{reality:'ceu'}},written=[];const doc={documentElement:html,get cookie(){if(cookie===null)throw 1;return cookie},set cookie(v){written.push(v)}};
  new Function('document','Date',REALITY_SCRIPT)(doc,class extends Date{constructor(){super(date)}static now(){return +date}});return {reality:html.dataset.reality,written};};
 for(let h=0;h<24;h++)assert.equal(paint(at(22,h)).reality,realityForHour(h),h+'h');
 const until=nextTurn(at(22,20)).getTime();
 assert.equal(paint(at(22,20),`a=1; ${PICK_COOKIE}=${pickValue('ceu',until)}`).reality,'ceu');
 assert.equal(paint(at(23,7),`${PICK_COOKIE}=${pickValue('planta',until)}`).reality,'ceu');
 assert.equal(paint(at(22,20),null).reality,'vazio');
 const old=paint(at(22,12),'reality=planta; motion=off');assert.equal(old.reality,'ceu');
 for(const name of ['reality','motion'])assert.ok(old.written.some(v=>v.startsWith(name+'=;')&&/max-age=0/.test(v)),name+' não foi apagado');}
 // descanso: avisa uma vez ao parar e uma vez ao voltar
 {const {mock}=require('node:test');mock.timers.enable({apis:['setTimeout']});
 globalThis.window=new EventTarget();const {watchIdle}=load('lib/idle.ts');const log=[];
 const stop=watchIdle(1000,()=>log.push('para'),()=>log.push('volta'));const go=name=>window.dispatchEvent(new Event(name));
 mock.timers.tick(999);assert.deepEqual(log,[]);go('pointermove');mock.timers.tick(999);assert.deepEqual(log,[]);
 mock.timers.tick(1);assert.deepEqual(log,['para']);mock.timers.tick(5000);assert.deepEqual(log,['para']);
 for(const name of ['pointermove','pointerdown','touchstart','touchmove','wheel','scroll','keydown']){log.length=0;go(name);go(name);assert.deepEqual(log,['volta'],name);mock.timers.tick(1000);assert.deepEqual(log,['volta','para'],name);}
 log.length=0;stop();go('keydown');mock.timers.tick(5000);assert.deepEqual(log,[]);
 // eventos combinados entre Zefim, Risco e som
 const {EVENTS,emit,listen}=load('lib/events.ts');
 assert.deepEqual({...EVENTS},{reality:'fenda:reality',voo:'fenda:voo',pirueta:'fenda:pirueta',rapido:'fenda:rapido',corta:'fenda:corta',tinido:'fenda:tinido',risada:'fenda:risada',estrela:'fenda:estrela'});
 const got=[];const off=listen(EVENTS.estrela,d=>got.push(d.index));const off2=listen(EVENTS.corta,()=>got.push('corta'));
 emit(EVENTS.estrela,{index:3});emit(EVENTS.corta);off();off2();emit(EVENTS.estrela,{index:4});assert.deepEqual(got,[3,'corta']);
 mock.timers.reset();delete globalThis.window;}
 // projetos fixos da galeria
 {const {FIXED_WORLDS}=load('config/worlds.ts');const {safeMediaUrl}=load('lib/urls.ts');
 assert.deepEqual(FIXED_WORLDS.map(w=>[text(w.title,'pt'),text(w.description,'pt')]),[['Ilha para um cliente (2024)','Feita em dois dias.'],['Salão com escadaria','Parte do meu jogo.']]);
 for(const w of FIXED_WORLDS){assert.ok(fs.existsSync(path.join(root,'public',safeMediaUrl(w.image))),w.image);for(const k of ['title','description'])assert.ok(text(w[k],'en')&&text(w[k],'en')!==text(w[k],'pt'),'sem inglês');}
 assert.ok(!/R\$|\b50\b|preço|price/i.test(JSON.stringify(FIXED_WORLDS)));}
 console.log('PASS fenda');
})().catch(e=>{console.error(e);process.exitCode=1});
