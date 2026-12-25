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
 // a página pessoal é para quem contrata estagiário: o objetivo vem primeiro e o mapa fica para o portal
 assert.equal(text(PROFILE.tagline,'pt'),'Busco estágio em TI ou administrativo no Rio Grande do Sul, no turno da tarde.');
 assert.deepEqual(PROFILE.proofs.map(p=>text(p.value,'pt')),['16','2º','Bronze','3,6 mi']);
 assert.equal(text(PROFILE.visits,'pt'),'3,6 mi');
 assert.deepEqual(PROFILE.featured.map(f=>f.id),['planilha','automacao','dados']);
 assert.deepEqual(PROFILE.featured.filter(f=>f.link).map(f=>[f.id,f.link.url]),[['dados','https://github.com/ezequielbr19567-hue/roblox-luau']]);
 for(const f of PROFILE.featured)for(const lang of ['pt','en'])assert.ok([f.title,f.about,f.result,...(f.link?[f.link.label]:[])].every(x=>text(x,lang).trim()),`${f.id} sem texto em ${lang}`);
 // do trabalho na empresa só saem os números escolhidos: quem usou a planilha e a colocação na campanha
 assert.deepEqual([...new Set(JSON.stringify([PROFILE.jobs.map(j=>j.bullets),PROFILE.featured.filter(f=>f.id!=='dados')]).match(/\d+/g))].sort(),['16','2','80']);
 // o que se conta do trabalho é só isto: frase nova sobre a empresa passa antes pela aprovação do dono
 assert.deepEqual(PROFILE.jobs.flatMap(j=>j.bullets).map(b=>text(b,'pt')),[
  'Criei planilhas no Excel para uso da equipe.',
  'Atendi clientes na loja e pelo WhatsApp.',
  'Fiz a compra de insumos e conferi a quantidade recebida com o recibo.',
  'Acompanhei pedidos de instalação.',
 ]);
 assert.deepEqual(PROFILE.featured.filter(f=>f.id!=='dados').flatMap(f=>[f.about,f.result]).map(x=>text(x,'pt')),[
  'Criei no Excel uma planilha para o dia a dia da equipe de vendas.','16 vendedores passaram a usá-la.',
  'Automatizei no Power Automate uma rotina do trabalho, ligada a planilhas do Excel.','Fiquei em 2º lugar entre cerca de 80 aprendizes em uma campanha interna.',
 ]);
 assert.deepEqual(PROFILE.skills.map(s=>text(s.name,'pt')),['Excel','Power Automate','Lua (Luau)','Roblox Studio','GitHub, Vercel e Supabase','Atendimento ao cliente']);
 assert.ok(PROFILE.skills.every(s=>text(s.detail,'pt')&&text(s.detail,'en')),'competência sem dizer onde foi usada');
 // cada trabalho é contado uma vez: a competência não repete o projeto que já está na página
 assert.ok(PROFILE.skills.every(s=>!/Build a Bunker|dados do jogador|player data/.test(text(s.detail,'pt')+text(s.detail,'en'))));
 // cada número e cada ferramenta dizem o que foi dele: o jogo é do cliente, a colocação é dele, o código do site é da IA
 assert.match(text(PROFILE.proofs[3].label,'pt'),/jogo de um cliente em que fiz o mapa/);assert.match(text(PROFILE.proofs[3].label,'en'),/client's.*map I built/);
 assert.match(text(PROFILE.featured[1].result,'pt'),/^Fiquei em 2º lugar/);assert.match(text(PROFILE.featured[1].result,'en'),/^I placed 2nd/);
 {const site=PROFILE.skills[4].detail;assert.match(text(site,'pt'),/com design e conteúdo meus e programação feita por um assistente de IA/);assert.match(text(site,'en'),/my design and content.*AI assistant/);}
 assert.doesNotMatch(JSON.stringify(PROFILE.skills),/python|sql\b|linux|\bword\b|javascript|typescript|next\.?js|avançad|domínio/i);
 assert.ok(!/\(\d{2}\)\s?\d{4,5}-?\d{4}|\b1\d anos\b|E\.E\.E\.M|Escola Estadual/i.test(JSON.stringify(PROFILE)));


 // idioma e realidade
 const {pickLanguage}=load('lib/i18n.ts');
 assert.equal(pickLanguage(undefined,null),'pt');
 assert.equal(pickLanguage('en','pt-BR,pt;q=0.9'),'en');
 assert.equal(pickLanguage(undefined,'fr-FR,en-US;q=0.8,pt;q=0.7'),'en');
 for(const other of ['ja','es-ES,es;q=0.9','fr','*'])assert.equal(pickLanguage('xx',other),'en',other);
 assert.equal(pickLanguage(undefined,'pt-PT,en;q=0.8'),'pt');
 const {parseReality,REALITIES}=load('lib/reality.ts');
 assert.deepEqual([...REALITIES],['ceu','vazio']);assert.equal(parseReality('planta'),'ceu');
 assert.equal(parseReality('vazio'),'vazio');assert.equal(parseReality('<x>'),'ceu');assert.equal(parseReality(undefined),'ceu');

 // realidades: contraste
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
 const {loadPageContent}=load('lib/pageContent.ts');
 const saved={builderProjects:[{title:{pt:'Build a Bunker  — 27/07/2025',en:''},image:'/a.png'}],programmerProjects:[]};
 assert.deepEqual(await loadPageContent(async()=>({content:saved,source:'saved'})),{status:'ok',content:saved});
 assert.deepEqual(await loadPageContent(async()=>({content:saved,source:'default'})),{status:'unavailable'});
 const quiet=console.error;console.error=()=>{};
 assert.deepEqual(await loadPageContent(async()=>{throw new Error('x')}),{status:'unavailable'});
 console.error=quiet;
 assert.deepEqual(await loadPageContent(()=>new Promise(()=>{}),20),{status:'unavailable'});

 // galeria
 const {galleryItems,cleanDescription,extraMedia,visibleGames,cardHighlight,isLeadWorld}=load('lib/pageContent.ts');
 // a função dele se repete em todos os mapas: não é destaque de nenhum
 for(const role of ['Builder',' builder ',{pt:'Programação',en:'Programming'},{pt:'Build',en:''},{pt:'Script',en:''}])assert.equal(cardHighlight(role,'pt'),'');
 assert.equal(cardHighlight({pt:'Builder',en:'Builder showcase'},'en'),'','a função dele não é destaque do mapa');
 assert.equal(cardHighlight({pt:'Mais jogado',en:'Most played'},'en'),'Most played');assert.equal(cardHighlight(undefined,'pt'),'');
 assert.equal(isLeadWorld({title:{pt:'Build a Bunker  — 27/07/2025',en:''}}),true);assert.equal(isLeadWorld({title:'Lobby Hospital'}),false);
 const gal={builderProjects:[{title:'2022'},{title:'Lobby Hospital'}],programmerProjects:[{title:{pt:'Menu Inicial',en:''}},{title:{pt:'',en:''}}],media:[{type:'image',url:'/m.png',title:''},{type:'image',url:'  ',title:'x'},{type:'video',url:'https://youtu.be/x',title:''}],games:[{label:'vazio',url:'#'},{label:'com id',universeId:'12'}]};
 assert.deepEqual(galleryItems(gal).map(p=>text(p.title,'pt')),['Lobby Hospital','2022','Menu Inicial']);
 // o mapa com mais visitas abre a galeria, esteja onde estiver no painel
 {const b={title:{pt:'Build a Bunker  — 27/07/2025',en:'Build a Bunker'}},names=g=>galleryItems({...gal,builderProjects:g}).map(p=>text(p.title,'pt').slice(0,14));
 assert.deepEqual(names([{title:'2022'},b,{title:'Lobby Hospital'}]),['Build a Bunker','Lobby Hospital','2022','Menu Inicial']);assert.deepEqual(names([b]),['Build a Bunker','Menu Inicial']);}
 assert.equal(cleanDescription('Descreva este projeto.','pt'),'');assert.equal(cleanDescription({pt:'Descreva este projeto.',en:'Describe this project.'},'en'),'');
 assert.equal(cleanDescription({pt:'Low Poly',en:''},'pt'),'Low Poly');
 assert.deepEqual(extraMedia(gal).map(m=>m.url),['/m.png','https://youtu.be/x']);
 // fotos do painel que repetem um mapa da galeria não voltam a aparecer; foto nova aparece
 {const old='https://loja.supabase.co/storage/v1/object/public/portfolio-media/admin/media-1/1790030592034-3d76043d-d8de-4f69-87f1-f137a03dc961.png';assert.deepEqual(extraMedia({...gal,media:[{type:'image',url:old,title:''},{type:'image',url:'/nova.png',title:''}]}).map(m=>m.url),['/nova.png']);}
 // o estilo tem um nome só, o mesmo da lista de preços; outro destaque fica como foi escrito
 for(const [label,pt,en] of [['Stud Style','Stud-Style','Stud-Style'],['Semi-Realism','Semi-Realismo','Semi-Realism'],['Low Poly Stylized','Low Poly','Low Poly'],['Low Poly\n','Low Poly','Low Poly'],['Realismo','Realismo','Realism']]){assert.equal(cleanDescription(label,'pt'),pt);assert.equal(cleanDescription(label,'en'),en);}
 for(const label of ['Stud-Style com loja','Visitas reais'])assert.equal(cleanDescription(label,'pt'),label);
 // frases que diminuem o trabalho saem ou ficam neutras, nos dois idiomas; se o painel mudar, vale o painel
 for(const [value,pt,en] of [[{pt:'Uma construção antiga minha que ficou aceitável...',en:'An old build of mine that turned out okay...'},'',''],[{pt:'Menu e tela de carregamento decentes.',en:'Decent menu and loading screen.'},'Menu e tela de carregamento.','Menu and loading screen.'],[{pt:'Organização básica de código',en:'• Basic code organization'},'',''],[{pt:'Uma construção antiga minha.',en:''},'Uma construção antiga minha.','Uma construção antiga minha.']]){assert.equal(cleanDescription(value,'pt'),pt);assert.equal(cleanDescription(value,'en'),en);}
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
 assert.equal(engine.setEnabled(true),true);engine.laugh();engine.play('chirp');engine.play('whoosh');engine.setReality('vazio');engine.setReality('ceu');assert.equal(engine.setEnabled(false),false);engine.setEnabled(true);assert.equal(created,1);
 assert.ok(MASTER_GAIN<=0.2);assert.equal(createSoundEngine(()=>{throw new Error('sem áudio')}).setEnabled(true),false);engine.dispose();
 // marca
 assert.ok(!fs.existsSync(path.join(root,'public/brand.png')),'brand.png ainda existe');
 const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
 for(const f of ['app','components','config','lib','public'].flatMap(walk))assert.ok(!/brand\.png|(?<!ezequielbrfilho)@hotmail\.com/.test(fs.readFileSync(path.join(root,f),'utf8')),f);
 // revisão final: rota pública sem dados do dono e textos de preenchimento
 {const {defaultPortfolio}=load('config/portfolio.ts');const stored=structuredClone(defaultPortfolio);
 stored.links.email='mailto:antigo@example.com';stored.owner.displayName='Dono de Teste';
 const route=load('app/api/content/route.ts',{'@/lib/contentStore':{getPublicPortfolioContent:async()=>({content:stored,source:'saved'})}});
 const body=await (await route.GET(new Request('http://localhost:3100/api/content'))).json();
 assert.ok(!/antigo@|Dono de Teste|ezequielbrfilho/.test(JSON.stringify(body)),'rota pública expõe e-mail ou dono');
 assert.equal(body.source,'saved');assert.ok(load('lib/contentValidation.ts').isPortfolioContent(body.content));assert.equal(stored.owner.displayName,'Dono de Teste');
 const {cleanDescription}=load('lib/pageContent.ts');
 for(const filler of ['Descreva este pacote.','Describe this package.','Descrição','Description'])assert.equal(cleanDescription(filler,'pt'),'',filler);}
 // verificação: idioma com texto de preenchimento usa o outro; marcador digitado não duplica
 {const {cleanDescription,featureLabel}=load('lib/pageContent.ts');
 assert.equal(cleanDescription({en:'Included item',pt:'Stud-Style'},'en'),'Stud-Style');
 assert.equal(cleanDescription({en:'Stud Style',pt:'Descreva este projeto.'},'pt'),'Stud-Style');
 assert.equal(cleanDescription({en:'Description',pt:'Descrição'},'pt'),'');
 assert.equal(cleanDescription({en:'Hello',pt:'Olá'},'en'),'Hello');
 assert.equal(featureLabel({en:'• Gameplay logic',pt:'• Lógica'},'en'),'Gameplay logic');
 assert.equal(featureLabel('Stud-Style','pt'),'Stud-Style');}
 // o nível do mapa não aparece: quem contrata escolhe pela foto. Etiqueta que não é nível continua
 {const {cleanDescription,cardTags,plainTitle}=load('lib/pageContent.ts');
 assert.deepEqual(cardTags([{pt:'Básico',en:'Basic'},{pt:'Intermediário',en:''},{pt:'Avançado',en:'High'},{pt:'Blocos',en:'Studs'},{pt:'',en:''}],'en'),['Studs']);assert.deepEqual(cardTags(undefined,'pt'),[]);
 // campos que o painel tem só em português: quem lê em inglês não encontra português no exemplo de preço
 for(const [pt,want,shown] of [['Ex: Lobby.','E.g. a lobby.','Ex.: lobby.'],['Ex: Lobby + Fases.','E.g. a lobby plus stages.','Ex.: lobby + fases.'],['Ex: Cidades, lobby + muitas fases, etc.','E.g. cities, or a lobby plus many stages.','Ex.: cidades, lobby + muitas fases.']]){assert.equal(cleanDescription({en:' ',pt},'en'),want);assert.equal(cleanDescription({en:' ',pt},'pt'),shown);}
 assert.equal(cleanDescription({pt:'Sistemas',en:'System'},'en'),'Systems');
 assert.equal(cleanDescription({en:'',pt:'Outro texto'},'en'),'Outro texto');assert.equal(cleanDescription({en:'Lobby only',pt:'Ex: Lobby.'},'en'),'Lobby only');
 assert.equal(plainTitle('Mapas pequenos.'),'Mapas pequenos');assert.equal(plainTitle(' R$ 80 ou 2500 Robux. '),'R$ 80 ou 2500 Robux');}
 // 3D: cena parada só nos testes, estilo e tema da maquete por pacote
 {const {isStill}=load('lib/motion.ts');const {document:before}=globalThis;
 const still=dataset=>{globalThis.document={documentElement:{dataset}};try{return isStill()}finally{globalThis.document=before}};
 assert.equal(still({}),false);assert.equal(still({still:'1'}),true);assert.equal(still({still:'0'}),false);assert.equal(still({motion:'off'}),false);
 const {styleFor,planFor}=load('components/fenda3d/maquetteData.ts');
 assert.deepEqual(['Stud-Style','Semi-Realism','Semi-Realismo','Low Poly','Realism','Lógica de gameplay'].map(styleFor),['studs','semi','semi','lowpoly','realista',null]);
 assert.deepEqual([0,1,2,3,4].map(i=>planFor(i).kind),['ilha','cidade','mundo','bunker','ilha']);assert.equal(planFor(2).size,'g');}
 // maquetes: cada estilo tem o seu construtor (Realismo não é o Semi-Realismo repintado), sem sorteio nem arquivo sobrando
 {const calls=[];const fake=name=>({steps:function*(o){calls.push([name,o.kind,o.size,o.seed]);yield;return {name}}});const {finish}=load('components/fenda3d/maquete/passos.ts');
 const {maquetteSteps}=load('components/fenda3d/maquete/index.ts',Object.fromEntries(['studs','semi','lowpoly','realista'].map(n=>['./'+n,fake(n)])));
 for(const style of ['studs','semi','lowpoly','realista'])assert.equal(finish(maquetteSteps('mundo',25,'g',style)).name,style,style);
 assert.deepEqual(calls[3],['realista','mundo','g',25]);
 const dir=path.join(root,'components/fenda3d/maquete'),used=new Set();
 const follow=file=>{if(used.has(file))return;used.add(file);const source=fs.readFileSync(file,'utf8');assert.ok(!/Math\.random/.test(source),file);
  for(const [,from] of source.matchAll(/(?:from\s+|import\()['"](\.[^'"]+)['"]/g))follow(path.resolve(path.dirname(file),from+'.ts'))};
 follow(path.join(dir,'index.ts'));
 assert.deepEqual(walk('components/fenda3d/maquete').map(f=>path.resolve(root,f)).filter(f=>!used.has(f)),[],'arquivo de maquete sem uso');}
 // oficina: monta aos pedaços, guarda as prontas, o pedido novo passa na frente e nada fica sem descarte
 {const {createWorkshop}=load('components/fenda3d/oficina.ts');const log=[];
 const make=(keep=4)=>createWorkshop({key:j=>j,keep,build:function*(j){log.push('monta '+j);for(let i=0;i<5;i++){const t=performance.now();while(performance.now()-t<5);yield}return {j,dispose(){log.push('solta '+j)}}},prepare:async m=>{log.push('prepara '+m.j)}});
 let shop=make();let ticks=0;const beat=setInterval(()=>ticks++,1);const a=await shop.get('a');clearInterval(beat);assert.equal(a.j,'a');assert.ok(ticks>=2,'a montagem prendeu a página');assert.deepEqual(log,['monta a','prepara a']);
 assert.equal(await shop.get('a'),a);assert.equal(log.length,2,'montou de novo o que já tinha');
 log.length=0;const [x,y]=await Promise.all([shop.get('b'),shop.get('c')]);assert.deepEqual([x,y.j],[null,'c'],'o pedido antigo apareceu');
 log.length=0;shop.warm('d');assert.equal((await shop.get('d')).j,'d');assert.deepEqual(log,['monta d','prepara d'],'adiantada montou duas vezes');
 log.length=0;await shop.dispose();assert.deepEqual(log.sort(),['solta a','solta c','solta d']);
 log.length=0;shop=make(2);for(const j of ['a','b','c'])await shop.get(j);assert.deepEqual(log.filter(l=>/solta/.test(l)),['solta a']);
 shop.warm('e');const end=shop.dispose();await end;assert.equal(log.filter(l=>/monta/.test(l)).length,log.filter(l=>/solta/.test(l)).length+(log.includes('monta e')&&!log.includes('prepara e')?1:0));}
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
 // a estimativa soma o preço que a pessoa está lendo: em inglês, só Robux
 {const {sumPrices,totalText}=load('lib/estimate.ts'),{priceLabel}=load('lib/pageContent.ts');const small={en:' 2500 Robux',pt:' R$ 80 ou 2500 Robux.'},total=language=>totalText(language,sumPrices([priceLabel(small,language)]));
 assert.equal(total('pt'),'R$ 80 ou 2.500 Robux');assert.equal(total('en'),'2,500 Robux');assert.equal(priceLabel({en:' ',pt:'R$ 80.'},'en'),'R$ 80');
 // número grande com separador, como na estimativa; o que o painel já escreveu separado não muda
 const big={en:'10000+ Robux',pt:'R$ 250+ ou 10000+ Robux.'};assert.equal(priceLabel(big,'pt'),'R$ 250+ ou 10.000+ Robux');assert.equal(priceLabel(big,'en'),'10,000+ Robux');assert.equal(totalText('pt',sumPrices([priceLabel(big,'pt')])),'a partir de R$ 250 ou 10.000 Robux');assert.equal(priceLabel('R$ 1.500 ou 40.000 Robux','pt'),'R$ 1.500 ou 40.000 Robux');}
 {const {parsePrice,sumPrices,totalText}=load('lib/estimate.ts');
 assert.equal(totalText('pt',sumPrices(['R$ 80','R$ 250+ ou 10000+ Robux.','500 Robux'])),'a partir de R$ 330 + 500 Robux');
 assert.deepEqual(parsePrice('1000 a 2000 Robux'),{brl:null,robux:1000,from:true});
 assert.deepEqual(parsePrice('R$ 80 a 150 ou 3000 a 6000 Robux'),{brl:80,robux:3000,from:true});
 assert.deepEqual(parsePrice('R$ 80 - 2500 Robux'),{brl:80,robux:2500,from:false});}
 // movimento ligado para todos: nem o ajuste do sistema nem o cookie antigo contam
 for(const f of ['app','components','lib'].flatMap(walk).filter(f=>/\.(tsx?|css)$/.test(f)))
  assert.ok(!/prefers-reduced-motion|data-motion|dataset\.motion|Ativar movimento|Reduzir movimento/.test(fs.readFileSync(path.join(root,f),'utf8')),f);
 assert.ok(!fs.existsSync(path.join(root,'components/fenda/MotionToggle.tsx')));
 // noite sozinha das 19h às 6h; escolhas guardadas por versões antigas não valem mais
 {const {realityForHour}=load('lib/reality.ts');
 for(let h=0;h<24;h++)assert.equal(realityForHour(h),h>=19||h<6?'vazio':'ceu',h+'h');
 const at=(d,h,m=0)=>new Date(2026,11,d,h,m);
 // o relógio confere a hora ao montar e a cada volta: nenhuma virada entre o script e a montagem se perde
 {const {mock}=require('node:test');mock.timers.enable({apis:['setInterval','Date'],now:at(22,19)});
 const page=Object.assign(new EventTarget(),{documentElement:{dataset:{reality:'ceu'}},hidden:false,activeElement:null});globalThis.document=page;globalThis.window=Object.assign(new EventTarget(),{setInterval,clearInterval});
 const now=()=>page.documentElement.dataset.reality;const stop=load('lib/realityClient.ts').watchClock();assert.equal(now(),'vazio','virada antes da montagem se perdeu');
 mock.timers.setTime(+at(23,6));page.hidden=true;mock.timers.tick(15000);assert.equal(now(),'vazio');page.hidden=false;page.activeElement={matches:()=>true};mock.timers.tick(15000);assert.equal(now(),'vazio','interrompeu quem escreve');
 page.activeElement=null;mock.timers.tick(15000);assert.equal(now(),'ceu');stop();mock.timers.reset();}
 // antes da pintura
 const {REALITY_SCRIPT}=load('lib/realityScript.ts');
 const paint=(date,cookie='')=>{const html={dataset:{reality:'ceu'}},written=[];const doc={documentElement:html,get cookie(){if(cookie===null)throw 1;return cookie},set cookie(v){written.push(v)}};
  new Function('document','Date',REALITY_SCRIPT)(doc,class extends Date{constructor(){super(date)}static now(){return +date}});return {reality:html.dataset.reality,written};};
 for(let h=0;h<24;h++)assert.equal(paint(at(22,h)).reality,realityForHour(h),h+'h');
 assert.equal(paint(at(22,20),null).reality,'vazio');
 const old=paint(at(22,20),'reality=planta; reality-pick=ceu.99999999999999; motion=off; sound=off');assert.equal(old.reality,'vazio','escolha antiga ainda vale');
 for(const name of ['reality','reality-pick','motion','sound'])assert.ok(old.written.some(v=>v.startsWith(name+'=;')&&/max-age=0/.test(v)),name+' não foi apagado');}
 // sem seletor de realidade, sem botão de som e sem a terceira realidade
 for(const gone of ['components/fenda/RealityPicker.tsx','components/fenda/SoundToggle.tsx','components/fenda/Controls.tsx','lib/realityNames.ts','public/art/ilha-planta.webp'])assert.ok(!fs.existsSync(path.join(root,gone)),gone+' ainda existe');
 for(const f of ['app','components','lib','config'].flatMap(walk).filter(f=>/\.(tsx?|css)$/.test(f)))
  assert.ok(!/planta(?!\p{L})|blueprint|cianotipia|data-sound-toggle/iu.test(fs.readFileSync(path.join(root,f),'utf8')),f);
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
 assert.deepEqual({...EVENTS},{reality:'fenda:reality',voo:'fenda:voo',pirueta:'fenda:pirueta',rapido:'fenda:rapido',caco:'fenda:caco',desiste:'fenda:desiste',corta:'fenda:corta',tinido:'fenda:tinido',risada:'fenda:risada',estrela:'fenda:estrela',viagem:'fenda:viagem'});
 const got=[];const off=listen(EVENTS.estrela,d=>got.push(d.index));const off2=listen(EVENTS.corta,()=>got.push('corta'));
 emit(EVENTS.estrela,{index:3});emit(EVENTS.corta);off();off2();emit(EVENTS.estrela,{index:4});assert.deepEqual(got,[3,'corta']);
 mock.timers.reset();delete globalThis.window;}
 // mapas em órbita e títulos da galeria
 {const {orbitAt}=load('lib/orbita.ts');
 for(const count of [3,5,7,8])for(const turn of [0,.4,1.7,3.3,6]){const all=Array.from({length:count},(_,i)=>orbitAt(i,count,turn));
  for(const p of all){assert.ok(Math.abs(p.x)<=1.0001&&Math.abs(p.y)<=1.0001&&p.depth>=0&&p.depth<=1);assert.ok(p.scale>=.5&&p.scale<=1.05,'escala '+p.scale)}
  const near=all.reduce((a,b)=>b.depth>a.depth?b:a),far=all.reduce((a,b)=>b.depth<a.depth?b:a);assert.ok(near.scale>far.scale,'quem está perto é maior');assert.ok(near.y>far.y,'quem está perto passa mais embaixo');
  assert.equal(new Set(all.map(p=>p.layer)).size,count,'duas camadas iguais');assert.ok(all.some(p=>p.layer<0)&&all.some(p=>p.layer>0),'uns passam atrás do centro e outros na frente')}
 // uma volta inteira devolve ao mesmo lugar
 const a=orbitAt(2,7,1),b=orbitAt(2,7,1+Math.PI*2);assert.ok(Math.abs(a.x-b.x)<1e-9&&Math.abs(a.y-b.y)<1e-9);
 const {worldName,worldDate}=load('lib/pageContent.ts');
 // a data digitada só no título em português vale também na página em inglês
 assert.equal(worldDate({pt:'Ilha — 09/09/2025',en:'Island'},'en'),'September 2025');assert.equal(worldDate({pt:'Ilha',en:'Island — 09/09/2025'},'pt'),'setembro de 2025');assert.equal(worldDate({pt:'2022',en:''},'en'),'');
 assert.deepEqual(worldName('99 noites na Lua — 31/07/2025','pt'),{name:'99 noites na Lua',date:'julho de 2025'});
 assert.deepEqual(worldName('Build a Bunker  — 27/07/2025','en'),{name:'Build a Bunker',date:'July 2025'});
 assert.deepEqual(worldName('Map practice','en'),{name:'Practice Map',date:''});assert.deepEqual(worldName('Lobby Hospital','en'),{name:'Hospital Lobby',date:''});assert.deepEqual(worldName('Lobby Hospital','pt'),{name:'Lobby Hospital',date:''});
 assert.deepEqual(worldName('2022','pt'),{name:'Construção de 2022',date:''});assert.deepEqual(worldName('2022','en'),{name:'2022 build',date:''});
 for(const same of ['Anomaly Department (Meu Jogo)','Mapa - parte 2','Mapa — 99/99/2025',''])assert.deepEqual(worldName(same,'pt'),{name:same,date:''});}

 // a ilha e o salão saíram a pedido do dono: nada fixo na galeria
 assert.ok(!fs.existsSync(path.join(root,'config/worlds.ts')),'config/worlds.ts ainda existe');
 assert.ok(!fs.existsSync(path.join(root,'public/art/projetos')),'fotos dos projetos ainda existem');
 // Cacos da órbita: apontam para o mapa na galeria e guardam a foto original quando mostram a versão menor.
{
 const {orbitItems}=load('lib/orbitItems.ts'),photo='https://loja.supabase.co/storage/v1/object/public/fotos/a.png',worlds=[{title:'Sem foto'},{title:'Build a Bunker',image:photo},{title:{pt:'',en:'2022'},image:'https://fora.example/b.png'}],before=process.env.NEXT_PUBLIC_SUPABASE_URL;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://loja.supabase.co';const [a,b,...rest]=orbitItems(worlds,'pt','/servicos');
 assert.equal(rest.length,0);assert.equal(a.href,'/servicos#mundo-2');assert.equal(a.label,'Ver o mapa Build a Bunker');assert.match(a.image,/^\/_next\/image\?/);assert.equal(a.whole,photo);assert.equal(b.href,'/servicos#mundo-3');assert.equal(b.image,'https://fora.example/b.png');assert.equal(b.whole,undefined);
 if(before===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=before;
}
// Imagens de compartilhamento: uma por área, para a de jogos nunca levar ao currículo.
{
 const jpeg=f=>{const b=fs.readFileSync(f);let i=2;while(i<b.length){const m=b[i+1],l=b.readUInt16BE(i+2);if(m>=0xc0&&m<=0xc2)return{w:b.readUInt16BE(i+7),h:b.readUInt16BE(i+5),kb:b.length/1024};i+=2+l}};
 const site=path.join(root,'app/(site)');
 // A do currículo mora só com a página pessoal: na pasta de fora, as páginas de jogos e as 404 a herdariam.
 assert.deepEqual(fs.readdirSync(site).filter(f=>f.startsWith('opengraph-image')),[]);
 const cards=[path.join(site,'(pessoal)'),path.join(site,'servicos')].map(d=>({...jpeg(path.join(d,'opengraph-image.jpg')),alt:fs.readFileSync(path.join(d,'opengraph-image.alt.txt'),'utf8')}));
 for(const c of cards){assert.equal(c.w,1200);assert.equal(c.h,630);assert.ok(c.kb<300,`${Math.round(c.kb)} KB`);assert.equal(c.alt,c.alt.trim())}
 assert.match(cards[0].alt,/Ezequiel Brasil Pothin Filho.*estágio em TI ou administrativo/);
 assert.match(cards[1].alt,/^Mapas para Roblox/);assert.doesNotMatch(cards[1].alt,/Brasil|Pothin|estágio|currículo/i);
}
console.log('PASS fenda');
})().catch(e=>{console.error(e);process.exitCode=1});
