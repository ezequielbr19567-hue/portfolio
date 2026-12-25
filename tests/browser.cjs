const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'..'),port=Number(process.env.BROWSER_PORT||3101),base=`http://127.0.0.1:${port}`;
const fixture=path.join(root,'tests/fixtures/content.json');
function serve(port,extra,hostname='127.0.0.1'){return require('node:child_process').spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname',hostname,'--port',String(port)],{cwd:root,stdio:'ignore',env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',SUPABASE_SECRET_KEY:'',...extra}});}
const content=JSON.parse(fs.readFileSync(fixture,'utf8'));
const hydrated=p=>p.locator('html[data-hydrated]').waitFor();
const framesOf=p=>p.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));
// A maquete pedida terminou de montar e já foi desenhada.
const built=async p=>{await p.waitForTimeout(60);await p.locator('.builder .maquette:not([data-busy])').waitFor({timeout:30000});await p.waitForTimeout(250)};
const island=p=>p.locator('.island3d[data-state="ready"]').waitFor({timeout:20000});
// Relógio do aparelho ao meio-dia (a realidade depende da hora); `hour` muda, `setHour` avança até a hora com a página aberta. `still` para as cenas.
const arrange=({hour,still})=>{
 const Real=Date;let shift=0;const setHour=h=>{const now=Real.now()+shift,d=new Real(now);d.setHours(h,0,0,0);if(shift&&d<now)d.setDate(d.getDate()+1);shift=d-Real.now()};
 window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(Real.now()+shift)}static now(){return Real.now()+shift}};
 window.setHour=setHour;setHour(hour);
 if(!still)return;const mark=()=>{if(document.documentElement)document.documentElement.dataset.still='1';return document.documentElement};
 if(!mark())new MutationObserver((_,o)=>{if(mark())o.disconnect()}).observe(document,{childList:true});
};
// Leva o relógio da página até a hora `h`, como quem volta para a aba.
const turnTo=(p,h)=>p.evaluate(h=>{window.setHour(h);document.dispatchEvent(new Event('visibilitychange'))},h);
// Guarda os contextos de áudio e o primeiro ganho (o volume geral) de cada um.
const spyAudio=()=>{window.audio=[];const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();window.audio.push(this)}createGain(){const g=super.createGain();this.master??=g;return g}}};
// Comando escondido: ocupa 1px até receber o foco, e aí fica à vista e clicável.
const tucked=l=>l.evaluate(e=>{const r=(e.closest('.focus-only')||e).getBoundingClientRect();return r.width<=1&&r.height<=1});
const onScreen=l=>l.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>20&&r.height>10&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});
async function ready(url){for(let i=0;i<80;i++){try{await fetch(url);return}catch{await new Promise(r=>setTimeout(r,250))}}}
// BROWSER_PART=2/4 roda uma de quatro partes (cada uma com a sua BROWSER_PORT); BROWSER_ONLY=voo|som roda só as seções com esse nome. Sem elas, roda tudo.
const [mine,parts]=(process.env.BROWSER_PART||'1/1').split('/').map(Number),only=process.env.BROWSER_ONLY&&new RegExp(process.env.BROWSER_ONLY,'i');
let count=0;const failed=[];
const section=async(name,run)=>{if(count++%parts!==mine-1||only&&!only.test(name))return;const t=Date.now();try{await run();console.log(`PASS ${name} (${Math.round((Date.now()-t)/1000)} s)`)}catch(e){failed.push(name);console.error(`FAIL ${name}\n${e.stack.split('\n').slice(0,14).join('\n')}`)}};
const server=serve(port,{PORTFOLIO_FIXTURE_FILE:fixture});process.on('exit',()=>server.kill());
(async()=>{
 await ready(base);
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined});
 const plainContext=browser.newContext.bind(browser);
 // tantas páginas em um minuto passariam do limite de visitas da API: aqui elas não contam
 browser.newContext=async({hour=12,still=false,...options}={})=>{const c=await plainContext(options);await c.addInitScript(arrange,{hour,still});await c.route('**/api/visit',r=>r.fulfill({json:{visits:null,configured:false}}));return c};

 const ctx=await browser.newContext({locale:'pt-BR'});await ctx.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));

 // cabeçalhos de segurança e APIs protegidas
await section('security headers, unauthorized admin read, cross-site write rejection',async()=>{
 const response=await fetch(base);
 assert.equal(response.headers.get('x-frame-options'),'DENY');
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 assert.ok(response.headers.get('content-security-policy').includes("object-src 'none'"));
 assert.ok(!response.headers.get('content-security-policy').includes('unsafe-eval'));
 assert.equal((await fetch(base+'/api/admin/content')).status,401);
 assert.equal((await fetch(base+'/api/admin/content',{method:'POST',headers:{Origin:'https://attacker.example','Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/visit',{method:'POST',headers:{Origin:'https://attacker.example'}})).status,403);
 });

 // idioma
await section('language: follows the device, keeps the choice',async()=>{
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
 assert.equal(await page.locator('#titulo').innerText(),'Ezequiel Brasil Pothin Filho');
 await page.getByRole('button',{name:'EN',exact:true}).click();await page.locator('html[lang="en"]').waitFor();
 await page.getByRole('button',{name:'PT',exact:true}).click();await page.locator('html[lang="pt-BR"]').waitFor();
 // sem escolha guardada vale o idioma do aparelho; quem escolhe outro continua com ele
 for(const [locale,lang,go,maps] of [['en-US','en','See projects','Roblox maps'],['en-GB','en','See projects','Roblox maps'],['pt-BR','pt-BR','Ver projetos','Mapas para Roblox'],['pt-PT','pt-BR','Ver projetos','Mapas para Roblox'],['es-ES','en','See projects','Roblox maps'],['ja-JP','en','See projects','Roblox maps']])for(const phone of [{},{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]){
  const c=await browser.newContext({locale,...phone});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();
  await p.goto(base);await hydrated(p);assert.equal(await p.locator('html').getAttribute('lang'),lang,locale);await p.getByRole('link',{name:go}).waitFor();const head=async()=>[await p.title(),(await p.locator('meta[name="description"]').getAttribute('content')).split(' ')[0]],pt=lang==='pt-BR';assert.deepEqual(await head(),pt?['Ezequiel Brasil Pothin Filho: estágio em TI ou administrativo','Planilhas']:['Ezequiel Brasil Pothin Filho: internship in IT or administration','Excel'],locale);
  await p.goto(base+'/servicos');await hydrated(p);assert.equal(await p.locator('html').getAttribute('lang'),lang,locale);assert.equal(await p.locator('h1').innerText(),maps);assert.deepEqual(await head(),pt?['Mapas para Roblox | Ezequiel','Mapas']:['Roblox maps | Ezequiel','Maps'],locale);
  assert.ok(!(await c.cookies()).some(k=>k.name==='lang'),'o idioma do aparelho virou escolha');
  if(locale==='en-US'){await p.getByRole('button',{name:'PT',exact:true}).click();await p.locator('html[lang="pt-BR"]').waitFor();await p.reload();await hydrated(p);assert.equal(await p.locator('html').getAttribute('lang'),'pt-BR');}
  await c.close();}
 });

 // PT/EN encostado à direita, na linha do nome, em qualquer largura
await section('top bar: language at the right edge, on the name row',async()=>{
 for(const locale of ['pt-BR','en-US'])for(const width of [320,390,560,720,768,900,1280]){const c=await browser.newContext({locale,viewport:{width,height:844}});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();
  for(const path of ['','/servicos']){await p.goto(base+path);await hydrated(p);const r=await p.evaluate(()=>{const box=s=>document.querySelector(s)?.getBoundingClientRect(),bar=document.querySelector('.topbar'),n=box('.topbar-name'),s=box('.topbar > .switch');return {gap:bar.getBoundingClientRect().right-parseFloat(getComputedStyle(bar).paddingRight)-s.right,same:s.top<n.bottom&&n.top<s.bottom,tall:bar.offsetHeight}});
  assert.ok(Math.abs(r.gap)<1,`${locale} ${width}px ${path}: idioma a ${r.gap}px da borda`);assert.ok(r.same,`${locale} ${width}px ${path}: idioma fora da linha do nome`);if(width>=390)assert.ok(r.tall<=112,`${locale} ${width}px ${path}: topo com ${r.tall}px`);}
  await c.close();}
 });

 // endereço que não existe: 404 no idioma da pessoa e com a cara do site
await section('not found page: device language and site look',async()=>{
 for(const [locale,lang,title] of [['pt-BR','pt-BR','Esta página não existe'],['en-US','en',"This page doesn't exist"]])for(const path of ['/nada','/servicos/nada','/dev/nada']){const c=await browser.newContext({locale});const p=await c.newPage();
  const r=await p.goto(base+path);assert.equal(r.status(),404,path);
  // na 404 o Next entrega o <html> sem idioma, que só entra quando a página monta
  await p.waitForFunction(lang=>document.documentElement.lang===lang,lang,{timeout:15000}).catch(()=>{});assert.equal(await p.locator('html').getAttribute('lang'),lang);assert.equal(await p.locator('h1').innerText(),title);
  assert.equal(await p.locator('.contentRecovery a.btn').getAttribute('href'),path.startsWith('/servicos')?'/servicos':'/','botão da 404 em '+path);
  assert.ok(await p.evaluate(()=>getComputedStyle(document.querySelector('.site')).getPropertyValue('--accent').trim()!==''),'404 sem o visual do site');await c.close();}
 });

 // realidades: só a hora troca; o Risco reage ao toque e a fenda só espia
 const settled=(p,v)=>p.waitForFunction(v=>document.documentElement.dataset.reality===v&&!('switching' in document.documentElement.dataset),v);
 const reality=()=>page.locator('html').getAttribute('data-reality');
await section('no theme or sound controls, Risco and rift keep the reality, 3D island, still scenes for tests, no WebGL, 320px, blocked storage',async()=>{
 for(const path of ['','/servicos']){await page.goto(base+path);await hydrated(page);
  assert.equal(await page.locator('.realities, input[type="radio"]').count(),0,'ainda há seletor de realidade');assert.equal(await page.getByRole('button',{name:/^(Som|Sound)$/}).count(),0,'ainda há botão de som');
  assert.equal(await page.getByText(/^(Céu|Vazio|Planta)$/).count(),0);assert.equal(await reality(),path?'vazio':'ceu');}
 await page.goto(base);await hydrated(page);await island(page);
 assert.equal(await page.locator('.island-stage canvas').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
 await page.evaluate(()=>{window.log=[];for(const n of ['risco','zefim','tinido','reality'])addEventListener('fenda:'+n,()=>window.log.push(n))});
 // sem linha de controles à vista; teclado e leitor de tela têm os mesmos comandos, que aparecem com o foco
 const poke=page.getByRole('button',{name:'Risco',exact:true}),call=page.getByRole('button',{name:'Zefim',exact:true}),slider=page.getByLabel('Fenda',{exact:true});
 for(const control of [slider,poke,call]){assert.ok(await tucked(control),'controle da ilha à vista');await control.focus();assert.ok(await onScreen(control),'controle com foco fora da vista');await control.blur();assert.ok(await tucked(control),'sem foco e à vista');}
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await poke.press('Enter');await page.waitForFunction(()=>window.log.includes('tinido'),null,{timeout:6000});await poke.press('Enter');await poke.press('Space');
 assert.equal(await page.evaluate(()=>window.log.filter(n=>n==='risco').length),3);
 await poke.blur();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 // o toque direto nele, dentro da ilha
 {const laughs=()=>page.evaluate(()=>window.log.filter(n=>n==='risco').length),b=await page.locator('.island-stage canvas').boundingBox(),before=await laughs();let hit=false;
  for(let y=.55;y<.95&&!hit;y+=.08)for(let x=.15;x<.6&&!hit;x+=.08){const at=[b.x+b.width*x,b.y+b.height*y];if(!await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches('.island-stage canvas'),at))continue;await page.mouse.click(...at);hit=await laughs()>before;}
  assert.ok(hit,'tocar o Risco na ilha não faz nada');}
 {const calls=()=>page.evaluate(()=>window.log.filter(n=>n==='zefim').length),b=await page.locator('.island-stage canvas').boundingBox();let hit=false;
  for(let y=.1;y<.8&&!hit;y+=.06)for(let x=.2;x<.9&&!hit;x+=.06){const at=[b.x+b.width*x,b.y+b.height*y];if(!await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches('.island-stage canvas'),at))continue;await page.mouse.click(...at);hit=await calls()>0;}
  assert.ok(hit,'tocar o Zefim na ilha não faz nada');const before=await calls();await call.press('Enter');assert.equal(await calls(),before+1,'o comando escondido não chama o Zefim');await call.blur();}
 for(const v of ['100','0','90']){await page.getByLabel('Fenda',{exact:true}).fill(v);assert.equal(await page.getByLabel('Fenda',{exact:true}).inputValue(),v);}
 {await page.getByLabel('Fenda',{exact:true}).fill('0');await page.locator('.island-stage').scrollIntoViewIfNeeded();const b=await page.locator('.island-stage canvas').boundingBox();await page.mouse.move(b.x+20,b.y+b.height-20);await page.mouse.down();await page.mouse.move(b.x+b.width-20,b.y+b.height-20,{steps:8});await page.mouse.up();
 assert.ok(Number(await page.getByLabel('Fenda',{exact:true}).inputValue())>60,'arrastar não abre a fenda');}
 await page.waitForTimeout(300);assert.equal(await reality(),'ceu');assert.ok(!(await page.evaluate(()=>window.log)).includes('reality'),'algo além da hora trocou a realidade');
 const frames=()=>page.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));
 const f0=await frames();await page.waitForTimeout(600);assert.ok(await frames()>f0+3,'3D parado com movimento ligado');
 await page.setViewportSize({width:320,height:700});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem lateral em 320px');
 await page.setViewportSize({width:1280,height:720});
 {const c=await browser.newContext({locale:'pt-BR',still:true});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await hydrated(p);await island(p);
 const count=()=>p.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));await p.waitForTimeout(500);const a=await count();await p.waitForTimeout(600);assert.equal(await count(),a,'cena parada se mexe');
 await p.getByLabel('Fenda',{exact:true}).fill('80');await p.waitForTimeout(200);assert.ok(await count()>a,'parado não redesenha ao abrir a fenda');await c.close();}
 {const c=await browser.newContext({locale:'pt-BR'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:get.call(this,type,...rest)}});const p=await c.newPage();await p.goto(base);await hydrated(p);
 await p.locator('.island3d[data-state="fallback"]').waitFor();assert.ok(await p.locator('.island-art .poster-ceu').evaluate(e=>e.complete&&e.naturalWidth>0),'sem WebGL a imagem some');await c.close();}
 const blocked=await browser.newContext({locale:'pt-BR'});await blocked.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new Error('blocked')}});Object.defineProperty(document,'cookie',{get:()=>'',set(){throw new Error('blocked')}})});
 const bp=await blocked.newPage();const be=[];bp.on('pageerror',e=>be.push(e.message));await bp.goto(base);await hydrated(bp);await settled(bp,'ceu');await bp.mouse.click(5,400);await bp.goto(base+'/servicos');await hydrated(bp);await bp.getByLabel('Adicionar').first().check();assert.deepEqual(be,[]);await blocked.close();
 });

 // provas, projetos, contato
await section('proofs, projects, contact, fold, no-JS, skip link',async()=>{
 await page.goto(base);await hydrated(page);
 for(const [v,l] of [['3,6 mi','Build a Bunker'],['16','vendedores'],['2º','aprendizes'],['Bronze','OBMEP']])await page.locator('.proof',{hasText:v}).filter({hasText:l}).waitFor();
 assert.equal(await page.locator('.featured').count(),3);
 assert.equal(await page.locator('#contato a[href^="mailto:"]').first().getAttribute('href'),'mailto:ezequielbrfilho@hotmail.com');
 // o desenho do Zefim cabe no lugar dele: maior que isso, abre um vão antes do contato no celular
 for(const [width,height] of [[1366,768],[390,844]]){await page.setViewportSize({width,height});await page.goto(base);const sizes=await page.locator('.zefim').evaluateAll(all=>all.map(e=>{const a=e.getBoundingClientRect(),b=e.querySelector('.zefim-art').getBoundingClientRect();return {inside:b.width<=a.width+1&&b.height<=a.height+1,ratio:a.width/a.height}}));assert.ok(sizes.length&&sizes.every(z=>z.inside&&Math.abs(z.ratio-380/240)<.05),`Zefim fora do lugar em ${width}: ${JSON.stringify(sizes)}`);}
 // no contato, só o e-mail e os perfis: o dono tirou o pedido de currículo, e os mapas têm a porta deles
 assert.deepEqual(await page.locator('#contato .btn').allInnerTexts(),['Copiar e-mail']);assert.equal(await page.locator('#contato a[href*="subject="],#contato a[href="/servicos"]').count(),0);
 const html=await page.content();for(const bad of ['YOUR NAME','antigo@example.com','discord.com','Dono de Teste'])assert.ok(!html.includes(bad),bad);
 for(const [width,height] of [[1366,768],[390,844]]){await page.setViewportSize({width,height});await page.goto(base);
  for(const el of [page.locator('#titulo'),page.locator('.tagline'),page.getByRole('link',{name:'Ver projetos'}),page.getByRole('link',{name:'Falar comigo'})]){const b=await el.boundingBox();assert.ok(b.y+b.height<=height,`dobra ${width}`);}
  const last=await page.locator('.proof').last().boundingBox();assert.ok(last.y+last.height<=height*2,`provas ${width}`);}
 await page.setViewportSize({width:1280,height:720});
 const nojs=await (await browser.newContext({javaScriptEnabled:false,locale:'pt-BR'})).newPage();await nojs.goto(base);assert.equal(await nojs.locator('.proof').count(),4);await nojs.context().close();
 await page.goto(base);await hydrated(page);await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Ir para os projetos');
 });

 // galeria e falha do banco
await section('gallery, extra media, games hidden, database failure',async()=>{
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('#mundos,#precos').count(),0);assert.equal(await page.getByRole('link',{name:'Ver os mapas'}).getAttribute('href'),'/servicos');
 await page.goto(base+'/servicos');await hydrated(page);
 assert.deepEqual(await page.locator('#mundos h3').allInnerTexts(),['Build a Bunker','Disaster Map','99 noites na Lua','Construção de 2022','Menu Inicial']);
 assert.ok(!(await page.content()).includes('Descreva este projeto.'));
 assert.equal(await page.locator('#jogos').count(),0);assert.equal(await page.locator('#mais').count(),1);
 // sem explicações sobre o próprio site, sem nível e sem aviso de pedido vazio
 {const seen=await page.locator('main').innerText();for(const bad of ['Maquete feita','foto é o mapa','ilustrativa','Básico','Intermediário','Avançado','Nenhum pacote','Marque o que','Conte sua experiência'])assert.ok(!seen.includes(bad),bad);}
 const empty=serve(port+1,{PORTFOLIO_FIXTURE_FILE:''});process.on('exit',()=>empty.kill());await ready(`http://127.0.0.1:${port+1}`);
 await page.goto(`http://127.0.0.1:${port+1}`);await page.getByText('As fotos dos mapas não carregaram agora.').waitFor();
 await page.getByRole('button',{name:'Tentar novamente'}).waitFor();assert.equal(await page.locator('.proof').count(),4);
 assert.equal(await page.locator('.featured').count(),3);
 for(const bad of ['Lobby Futurista','YOUR NAME'])assert.ok(!(await page.content()).includes(bad),bad);empty.kill();
 });

 // tela de carregamento
 const open=async(url=base,opts={})=>{const c=await browser.newContext({locale:'pt-BR',...opts});await c.addInitScript(spyAudio);await c.addInitScript(()=>{window.laughs=0;addEventListener('fenda:risco',()=>window.laughs++)});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);return p;};
 const audio=p=>p.evaluate(()=>window.audio.map(a=>a.state)),volume=p=>p.evaluate(()=>window.audio[0].master.gain.value);
 const laughed=p=>p.evaluate(()=>window.laughs),shut=p=>p.locator('#intro').waitFor({state:'hidden',timeout:1200});
 // abertura: só o nome e a porcentagem; clique, toque ou tecla fecham, ligam o som e o Risco cumprimenta uma vez
await section('loading screen: no visible button, click, tap or key closes with sound, esc, auto, reduced motion, not on hash',async()=>{
 let p;
 for(const [name,gesture,opts] of [['clique',p=>p.mouse.click(40,40)],['toque',p=>p.touchscreen.tap(40,40),{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['letra',p=>p.keyboard.press('a')],['espaço',p=>p.keyboard.press('Space')],['enter',p=>p.keyboard.press('Enter')]]){
  p=await open(base,opts);await p.locator('#intro[data-ready]').waitFor();
  assert.ok(await tucked(p.locator('#intro button')),'botão à vista na abertura');assert.ok(!/brasas/.test(await p.locator('#intro').innerText()),'frase das brasas');
  assert.ok(await p.locator('.intro-name').isVisible());assert.match(await p.locator('.intro-count').innerText(),/^\d+%$/);
  await gesture(p);await shut(p);assert.equal(await p.evaluate(()=>document.activeElement.id),'titulo',name);assert.deepEqual(await audio(p),['running'],name);assert.equal(await laughed(p),1,name+': risada');
  assert.equal(await p.evaluate(()=>scrollY),0,name+': a página rolou');await p.keyboard.press('b');await p.mouse.click(5,400);assert.equal(await laughed(p),1,name+': a abertura fechada ainda escuta');
  await p.reload();assert.equal(await p.locator('#intro').isVisible(),false);await p.context().close();}
 p=await open();await p.locator('#intro[data-ready]').waitFor();await p.keyboard.press('Escape');await shut(p);assert.deepEqual(await audio(p),[]);assert.equal(await laughed(p),0);await p.context().close();
 p=await open();await p.locator('#intro').waitFor();await p.locator('#intro').waitFor({state:'hidden',timeout:4500});assert.deepEqual(await audio(p),[]);assert.equal(await laughed(p),0);await p.context().close();
 p=await open(base,{locale:'en-US'});await p.locator('#intro[data-ready]').waitFor();assert.deepEqual(await p.locator('#intro button').allInnerTexts(),['Enter']);assert.ok(!/embers/.test(await p.locator('#intro').innerText()));await p.context().close();
 p=await open(base+'/#contato');assert.equal(await p.locator('#intro').isVisible(),false);await p.context().close();
 // com a abertura à vista o resto fica fora do alcance: o primeiro Tab já é o botão, e fechar devolve tudo
 p=await open();await p.locator('#intro[data-ready]').waitFor();
 const loose=()=>p.evaluate(()=>[...document.getElementById('intro').parentElement.children].filter(e=>e.id!=='intro'&&!e.inert).map(e=>e.className||e.tagName));
 assert.deepEqual(await loose(),[],'dá para navegar atrás da abertura');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Entrar');
 assert.ok(await onScreen(p.locator('#intro button')),'botão com foco fora da vista');
 // Tab, modificadores e atalhos não fecham
 await p.keyboard.press('Shift');await p.keyboard.press('Control+a');assert.equal(await p.locator('#intro.leaving').count(),0,'atalho fechou a abertura');
 await p.keyboard.press('Enter');await shut(p);assert.equal(await laughed(p),1,'risada dobrada no botão');assert.equal(await p.locator('[inert]').count(),0,'a página ficou travada');assert.equal(await p.evaluate(()=>document.activeElement.id),'titulo');await p.context().close();
 // quem pede menos movimento no aparelho recebe a mesma abertura, sem botão de movimento
 p=await open(base,{reducedMotion:'reduce'});await p.locator('#intro[data-ready]').waitFor();assert.equal(await p.locator('html').getAttribute('data-intro'),'play');
 assert.equal(await p.locator('.intro-flyer').evaluate(e=>getComputedStyle(e).animationName),'intro-hover');assert.equal(await p.getByRole('button',{name:/movimento/i}).count(),0);
 await p.locator('#intro').waitFor({state:'hidden',timeout:4500});await p.context().close();
 });

 // som: liga sozinho no primeiro gesto, em qualquer lugar e em qualquer página; a escolha antiga não conta
await section('sound starts on the first gesture anywhere, one context, quiet, silent when hidden',async()=>{
 let p;
 for(const [path,gesture,opts] of [['/#titulo',p=>p.mouse.click(5,400)],['/#titulo',p=>p.keyboard.press('a')],['/servicos',p=>p.mouse.click(5,400)],['/servicos',p=>p.touchscreen.tap(5,400),{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]){
  p=await open('about:blank',opts);await p.context().addCookies([{name:'sound',value:'off',url:base}]);await p.goto(base+path);await hydrated(p);await p.waitForTimeout(300);assert.deepEqual(await audio(p),[],'áudio antes do gesto');
  await gesture(p);await p.waitForFunction(()=>window.audio[0]?.state==='running',null,{timeout:3000});await gesture(p);await p.waitForTimeout(900);assert.deepEqual(await audio(p),['running']);
  const loud=await volume(p);assert.ok(loud>0.05&&loud<=0.2,'volume '+loud);assert.ok(!(await p.context().cookies()).some(k=>k.name==='sound'),'cookie de som ficou');
  // aba escondida cala; ao voltar, soa de novo
  const hide=v=>p.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))},v);
  await hide(true);await p.waitForTimeout(900);assert.ok(await volume(p)<0.01,'aba escondida e tocando');await hide(false);await p.waitForTimeout(900);assert.ok(await volume(p)>0.05,'voltou muda');
  await p.reload();await hydrated(p);assert.deepEqual(await audio(p),[]);await gesture(p);assert.equal((await audio(p)).length,1);await p.context().close();}
 });

 // interação na ilha
await section('island pins',async()=>{
 await page.goto(base);await hydrated(page);await island(page);
 for(const [name,href] of [[/Build a Bunker/,'#mapas'],[/Onde trabalhei/,'#experiencia'],[/Fale comigo/,'#contato']])assert.equal(await page.locator('.island-stage').getByRole('link',{name}).getAttribute('href'),href);
 await page.locator('.island-stage').getByRole('link',{name:/Onde trabalhei/}).click();await page.waitForURL(/#experiencia$/);
 });

 // serviços: página separada, só Roblox, sem dado pessoal
 await section('services page: separate, no personal data, package builder, discord, review form',async()=>{
 const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const scripts=[];
 p.on('response',r=>{if(r.request().resourceType()==='script')scripts.push(r.text().catch(()=>''))});
 await p.route('**/api/reviews',r=>r.request().method()==='POST'?r.fulfill({json:{ok:true}}):r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));
 await p.goto(base+'/servicos');await hydrated(p);await p.waitForLoadState('networkidle');
 assert.equal(await p.title(),'Mapas para Roblox | Ezequiel');assert.equal(await p.locator('h1').innerText(),'Mapas para Roblox');
 const personal=/Pothin|ezequielbrfilho|linkedin|Vero Internet|Power Automate|OBMEP|Brasil/i;
 const html=await p.content();assert.ok(!personal.test(html),'html '+(html.match(personal)||[])[0]);
 for(const body of await Promise.all(scripts))assert.ok(!/Pothin|ezequielbrfilho|ezequiel-filho/.test(body),'dado pessoal no JavaScript');
 assert.equal(await p.locator('a[href="/"], a[href^="/#"]').count(),0);assert.equal(await p.locator('#intro').count(),0);
 for(const name of ['Mapas pequenos','Mapas médios','Mapas grandes','Sistemas'])await p.getByRole('heading',{name,exact:true}).waitFor();
 assert.equal(await p.locator('a[href^="https://discord.com/"]').count(),2,'o Discord fica no topo e no fim');assert.equal(await p.locator('.reviewScore').count(),0);
 await p.locator('.reviewDisclosure > summary').click();
 await p.getByLabel('Nick / nome').fill('Teste');await p.getByRole('button',{name:'4/5'}).click();
 await p.locator('.reviewForm input[maxlength="90"]').fill('Mapa');await p.locator('.reviewForm textarea').fill('Bom trabalho');
 await p.locator('.reviewSubmit').click();await p.locator('.reviewNotice.success').waitFor();
 await p.setViewportSize({width:320,height:700});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=320),'sem rolagem lateral');
 await p.setViewportSize({width:1280,height:800});
 await p.getByLabel('Adicionar').nth(0).check();await p.getByLabel('Adicionar').nth(2).check();
 assert.match(await p.locator('.builder-total').innerText(),/a partir de R\$ 330$/);
 await p.reload();await hydrated(p);await p.locator('.builder-total strong').waitFor();assert.equal(await p.locator('.price.chosen').count(),2);
 await p.locator('.builder .maquette').scrollIntoViewIfNeeded();await p.locator('.builder .maquette[data-state="ready"]').waitFor({timeout:20000});
 assert.equal(await p.getByText(/Arraste para girar|Drag to turn/).count(),0,'dica de arrastar');for(const name of ['Girar para a esquerda','Girar para a direita'])assert.ok(await p.locator('.builder').getByRole('button',{name}).isVisible());
 await c.grantPermissions(['clipboard-read','clipboard-write']);await p.getByRole('button',{name:'Copiar pedido'}).click();await p.getByText('Pedido copiado.').waitFor();
 assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/Mapas pequenos.*Estimativa/);
 {await p.setViewportSize({width:390,height:844});const tops=await p.locator('.builder-actions .btn').evaluateAll(l=>l.map(e=>e.offsetTop));assert.ok(tops.length===2&&tops[0]===tops[1],'copiar e abrir o Discord em linhas diferentes no celular: '+tops);await p.setViewportSize({width:1280,height:800});
  const discord=await p.getByRole('link',{name:'Chamar no Discord'}).getAttribute('href');assert.equal(await p.getByRole('link',{name:'Abrir o Discord'}).getAttribute('href'),discord);assert.equal(await p.locator('main > section').last().getByRole('link',{name:'Pedir orçamento no Discord'}).getAttribute('href'),discord);}
 // sem avaliação publicada a página convida, em vez de anunciar uma lista vazia
 assert.equal(await p.locator('#avaliacoes h2').innerText(),'Já trabalhamos juntos?');
 {const q=await c.newPage();await q.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:[{id:'1',rating:5,title:'Mapa da vila',description:'Entregou no prazo.',display_name:'Ana',identity_type:'discord',created_at:'2026-01-10T00:00:00Z'}],average:5,count:1}}));await q.goto(base+'/servicos');await q.getByRole('heading',{name:'Mapa da vila'}).waitFor();assert.equal(await q.locator('#avaliacoes h2').innerText(),'Avaliações');assert.equal(await q.locator('.reviewScore').count(),0,'média de uma avaliação só');
  await q.unroute('**/api/reviews');const three=['1','2','3'].map(id=>({id,rating:5,title:'Mapa '+id,description:'Bom.',display_name:'Ana',identity_type:'discord',created_at:'2026-01-10T00:00:00Z'}));await q.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:three,average:4.7,count:3}}));await q.reload();await q.locator('.reviewScore').waitFor();assert.match((await q.locator('.reviewScore').innerText()).replace(/\s+/g,' '),/4\.7.*3 avaliações$/);await q.close();}
 // pacote sem estilo de mapa não tem maquete, e marcá-lo não troca a que está à vista
 {const systems=p.locator('.price',{has:p.getByRole('heading',{name:'Sistemas',exact:true})});assert.equal(await p.locator('.price').count(),4);assert.equal(await p.getByRole('button',{name:'Ver exemplo 3D'}).count(),3);assert.equal(await systems.getByRole('button',{name:'Ver exemplo 3D'}).count(),0,'Sistemas tem maquete');
 await p.getByRole('button',{name:'Ver exemplo 3D'}).nth(1).click();const label=await p.locator('.builder .maquette canvas').getAttribute('aria-label');await systems.getByLabel('Adicionar').check();
 assert.match(label,/Mapas médios/);assert.equal(await p.locator('.builder .maquette canvas').getAttribute('aria-label'),label);assert.equal(await p.locator('.price.chosen').count(),3);}
 // sombras reais só na maquete, com a câmera de sombra acompanhando o raio de cada cena
 {const extent=async i=>{await p.getByRole('button',{name:'Ver exemplo 3D'}).nth(i).click();await built(p);return Number(await p.locator('.builder .maquette canvas').evaluate(e=>e.dataset.shadows||0))};
 const small=await extent(0),big=await extent(2);assert.ok(small>0&&big>0,'maquete sem sombras');assert.ok(big>small,`câmera de sombra não acompanha o raio (${small} e ${big})`);
 assert.equal(await p.locator('.character3d canvas').evaluate(e=>e.dataset.shadows||''),'');}
 await c.close();
 });

 // maquete: a anterior continua girando até a nova ficar pronta, e cada uma abre pelo seu lado
 await section('maquette swap: old one keeps turning, each opens at its own front',async()=>{
 const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();await p.goto(base+'/servicos');await hydrated(p);await p.locator('.builder .maquette').scrollIntoViewIfNeeded();await p.locator('.builder .maquette[data-state="ready"]').waitFor({timeout:20000});
 const canvas=p.locator('.builder .maquette canvas'),turn=()=>canvas.evaluate(e=>Number(e.dataset.turn));await p.getByRole('button',{name:'Ver exemplo 3D'}).nth(2).click();await built(p);
 await p.evaluate(()=>{const e=document.querySelector('.builder .maquette canvas');window.waits=[];let frames=0,shown=e.dataset.shown,last=e.dataset.frames;const look=()=>{if(e.dataset.frames!==last){last=e.dataset.frames;if(document.querySelector('.builder .maquette').dataset.busy)frames++}if(e.dataset.shown!==shown){window.waits.push([shown=e.dataset.shown,frames,Number(e.dataset.turn),document.querySelector('.builder .maquette-wait').textContent]);frames=0}requestAnimationFrame(look)};look()});
 const opens={};for(const [name,style] of [['Realismo','realista'],['Semi-Realismo','semi'],['Low Poly','lowpoly'],['Stud-Style','studs']]){await p.locator('.builder').getByRole('button',{name:'Girar para a direita'}).click();await p.waitForTimeout(400);await p.getByRole('button',{name,exact:true}).click();await built(p);opens[style]=await turn();assert.equal(await canvas.getAttribute('data-shown'),style);}
 const waits=await p.evaluate(()=>window.waits);assert.ok(waits.find(w=>w[0]==='realista')[1]>=3,'a maquete anterior parou enquanto a nova montava: '+JSON.stringify(waits));
 for(const [style,front] of [['realista',0.5],['semi',-0.3],['lowpoly',0.7],['studs',0.4]])assert.ok(opens[style]>=front-0.01&&opens[style]<front+0.3,`${style} abriu em ${opens[style]}`);
 assert.equal(await p.locator('.builder .maquette-wait').innerText(),'');await c.close();
 });

 // maquetes: cada pacote e cada estilo monta, de dia e de noite, sem erro
 await section('every package and map style builds its own model, day and night',async()=>{
 for(const hour of [12,22]){const c=await browser.newContext({locale:'pt-BR',hour,still:true});const p=await c.newPage();const bad=[];p.on('pageerror',e=>bad.push(e.message));p.on('console',m=>{if(m.type()==='error'||/THREE\./.test(m.text()))bad.push(m.text())});
 await p.goto(base+'/servicos');await hydrated(p);await p.locator('.builder .maquette').scrollIntoViewIfNeeded();await p.locator('.builder .maquette[data-state="ready"]').waitFor({timeout:20000});
 const seen=new Set();let total=0;for(let i=0;i<await p.getByRole('button',{name:'Ver exemplo 3D'}).count();i++){await p.getByRole('button',{name:'Ver exemplo 3D'}).nth(i).click();
  const styles=p.locator('.builder-styles button');for(let j=0;j<Math.max(1,await styles.count());j++){if(await styles.count())await styles.nth(j).click();await built(p);
  seen.add((await p.locator('.builder .maquette canvas').screenshot()).toString('base64'));total++;}}
 assert.deepEqual(bad,[]);assert.equal(seen.size,total,'duas maquetes iguais');await c.close();}
 });

 // marca, título e prévia
 await section('title, favicon, share image',async()=>{
 await page.goto(base);await hydrated(page);assert.equal(await page.title(),'Ezequiel Brasil Pothin Filho: estágio em TI ou administrativo');
 assert.ok((await page.locator('link[rel="icon"]').first().getAttribute('href')).includes('favicon.svg'));
 for(const [path,alt] of [['',/^Ezequiel Brasil Pothin Filho/],['/servicos',/^Mapas para Roblox/]]){await page.goto(base+path);const meta=name=>page.locator(`meta[property="og:image${name}"]`).getAttribute('content');
  const og=new URL(await meta('')),img=await fetch(base+og.pathname+og.search);assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/jpeg');assert.equal(await meta(':width'),'1200');assert.match(await meta(':alt'),alt);}
 });

 // acessibilidade e peso
 await section('axe by day and night, scene weight, keyboard start, 200% zoom',async()=>{
 const {default:AxeBuilder}=require('@axe-core/playwright');
 for(const [r,hour] of [['ceu',12],['vazio',22]])for(const url of ['/','/servicos']){
  const c=await browser.newContext({locale:'pt-BR',hour});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base+url);await hydrated(page);await page.waitForLoadState('networkidle');assert.equal(await page.locator('html').getAttribute('data-reality'),url==='/'?r:'vazio');
  assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(v=>v.id+' '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')),[],`${r} ${url}`);await c.close();}
 await page.goto(base);await hydrated(page);
 assert.ok(await page.locator('.island-stage').evaluate(e=>e.outerHTML.length)<=150000);
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Ir para os projetos');
 // zoom de 200% (metade da largura em pixels CSS) sem rolagem lateral
 await page.setViewportSize({width:640,height:360});
 for(const url of ['/','/servicos']){await page.goto(base+url);await hydrated(page);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=640),'rolagem lateral '+url);}
 await page.setViewportSize({width:1280,height:720});
 });

 // revisão final: conteúdo incompleto, prévia de /servicos, atalhos no toque, movimento e foco
 await section('review fixes: blank titles, touch pins, motion for everyone, late intro',async()=>{
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('h2,h3').evaluateAll(list=>list.filter(e=>!e.textContent.trim()).length),0,'título vazio');
 assert.equal(await page.locator('.imageTrigger').evaluateAll(list=>list.filter(e=>/:\s*$/.test(e.getAttribute('aria-label'))||!e.querySelector('img').alt.trim()).length),0,'imagem sem nome');
 {const c=await browser.newContext({locale:'pt-BR',viewport:{width:390,height:844},hasTouch:true,isMobile:true});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});
 const p=await c.newPage();await p.goto(base);await hydrated(p);await island(p);await p.waitForTimeout(600);
 const boxes=await p.locator('.pin-label').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return {shown:getComputedStyle(e).opacity==='1'&&r.width>0,l:r.left,r:r.right,t:r.top,b:r.bottom}}));
 assert.equal(boxes.length,3);assert.ok(boxes.every(b=>b.shown),'atalho sem rótulo no toque');assert.ok(boxes.every(b=>b.l>=0&&b.r<=390),'rótulo fora da tela');
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(boxes[i].r<=boxes[j].l||boxes[j].r<=boxes[i].l||boxes[i].b<=boxes[j].t||boxes[j].b<=boxes[i].t,`rótulos ${i} e ${j} sobrepostos`);
 await c.close();}
 {const c=await browser.newContext({locale:'pt-BR',reducedMotion:'reduce'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});await c.addCookies([['motion','off'],['reality','planta'],['reality-pick','vazio.99999999999999'],['sound','off']].map(([name,value])=>({name,value,url:base})));
 const p=await c.newPage();await p.goto(base);await hydrated(p);await island(p);assert.equal(await p.locator('html').getAttribute('data-reality'),'ceu','cookie antigo ainda vale');
 assert.deepEqual((await c.cookies()).map(k=>k.name).filter(n=>n!=='lang'),[]);assert.equal(await p.getByRole('button',{name:/movimento/i}).count(),0);
 const n=await framesOf(p);await p.waitForTimeout(700);assert.ok(await framesOf(p)>n+3,'pedir menos movimento parou a ilha');
 assert.deepEqual(await p.evaluate(()=>[getComputedStyle(document.documentElement).scrollBehavior,getComputedStyle(document.querySelector('.pin-mark')).transitionDuration]),['smooth','0.2s']);await c.close();}
 {const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
 await p.evaluate(()=>{document.getElementById('intro').style.visibility='hidden';document.querySelectorAll('[inert]').forEach(e=>e.inert=false);document.querySelector('.hero-actions a').focus()});await p.keyboard.press('Escape');await p.waitForTimeout(700);
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Ver projetos','intro terminada ainda rouba o foco');await c.close();}
 });

 // verificação: vídeo dentro do cartão, atalho acima do puxador
 await section('verification fixes: video frame, touch pin over handle',async()=>{
 const fails=[];
 const fresh=async(opts,path='')=>{const c=await browser.newContext({locale:'pt-BR',...opts});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();await p.goto(base+path);await hydrated(p);return p;};
 for(const width of [320,1040]){const p=await fresh({viewport:{width,height:844}},'/servicos');await p.route(/youtube|vimeo/,r=>r.abort());
 const spill=()=>p.locator('.world-media .videoPlayer > *').evaluateAll(list=>list.filter(e=>e.getBoundingClientRect().right>e.closest('.world-media').getBoundingClientRect().right+0.5).length);
 assert.ok(await p.locator('.videoFacade').count()>0);if(await spill())fails.push(`vídeo fechado sai do cartão em ${width}px`);
 await p.locator('.videoFacade').first().click();await p.locator('.world-media iframe').waitFor();if(await spill())fails.push(`vídeo aberto sai do cartão em ${width}px`);await p.context().close();}
 // vídeo do Drive: um clique e ele toca pelo próprio site; se o arquivo falhar, entra o player do Google
 for(const works of [true,false]){const p=await fresh({viewport:{width:390,height:844}},'/servicos');const outside=[];p.on('request',r=>{if(/google/.test(new URL(r.url()).host))outside.push(r.url())});await p.route(/google\.com/,r=>r.abort());
 const clip=works&&Buffer.from(await p.evaluate(async()=>{const c=Object.assign(document.createElement('canvas'),{width:32,height:18}),x=c.getContext('2d'),m=new MediaRecorder(c.captureStream(20),{mimeType:'video/webm'}),parts=[];let size=0;m.ondataavailable=e=>{parts.push(e.data);size+=e.data.size};m.start(50);
  for(let i=0;size<900&&i<400;i++){x.fillStyle=`hsl(${i*36} 90% 50%)`;x.fillRect(0,0,32,18);await new Promise(r=>setTimeout(r,50));}await new Promise(r=>{m.onstop=r;m.stop();});return btoa(String.fromCharCode(...new Uint8Array(await new Blob(parts).arrayBuffer())));}),'base64');
 await p.route('**/api/video/**',r=>works?r.fulfill({status:200,contentType:'video/webm',body:clip}):r.fulfill({status:502,json:{error:'x'}}));
 const box=()=>p.locator('.world-media',{has:p.locator('.world-play,.videoPlayer video')}).first().evaluate(e=>Math.round(e.getBoundingClientRect().height)),photo=await box();
 await p.getByRole('button',{name:/^Ver o vídeo: Build a Bunker/}).click();
 if(works){await p.waitForFunction(()=>{const v=document.querySelector('.world-media video');return v&&v.videoWidth===32&&v.controls&&v.currentTime>0;},null,{timeout:20000}).catch(async()=>{throw new Error('vídeo não tocou: '+await p.evaluate(()=>{const v=document.querySelector('.world-media video');return v?[v.videoWidth,v.currentTime,v.paused,v.readyState,v.error&&v.error.message].join(' '):'sem <video> na página'})+`, clipe de ${clip.length} bytes`)});assert.match(await p.locator('.world-media video').getAttribute('src'),/^\/api\/video\/1VideoDeTeste/);assert.deepEqual(outside,[],'o vídeo ainda passa pelo Google');assert.ok(Math.abs(await box()-photo)<2,'o cartão muda de altura ao abrir o vídeo');}
 else await p.locator('.world-media iframe[src="https://drive.google.com/file/d/1VideoDeTeste_abc-DEF012345678/preview"]').waitFor();
 if(await spill())fails.push('vídeo do Drive sai do cartão');await p.context().close();function spill(){return p.locator('.world-media .videoPlayer > *').evaluateAll(list=>list.filter(e=>e.getBoundingClientRect().right>e.closest('.world-media').getBoundingClientRect().right+0.5).length)}}
 {const p=await fresh({viewport:{width:320,height:700},hasTouch:true,isMobile:true});await island(p);await p.locator('.island-stage').scrollIntoViewIfNeeded();
 const covered=await p.locator('.pin-label').evaluateAll(list=>list.filter(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.right-8,r.top+3);return !hit||!hit.closest('.pin')}).length);
 if(covered)fails.push('puxador cobre o nome de um atalho');await p.context().close();}
 assert.deepEqual(fails,[]);
 });

 // achados da revisão: abertura, ilha, abertura da fenda, maquete no celular
 await section('review 3D: intro focus and repaint, rift slider, mobile builder, context loss',async()=>{
 const fails=[];const open=async(opts={},seen=true)=>{const c=await browser.newContext({locale:'pt-BR',...opts});if(seen)await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});return c.newPage()};
 let p=await open({},false);await p.goto(base);await p.locator('#intro[data-ready]').waitFor();await p.getByRole('button',{name:'Entrar',exact:true}).focus();await p.waitForTimeout(4500);
 if(!await p.locator('#intro').isVisible())fails.push('abertura fecha com o foco do teclado dentro dela');
 else{await island(p);const [drawn,width]=await p.locator('.island-stage canvas').evaluate(e=>[e.dataset.drawn,String(e.width)]);if(drawn!==width)fails.push(`ilha em branco atrás da abertura (${drawn} de ${width})`);}
 await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);await p.getByLabel('Fenda',{exact:true}).fill('80');await p.mouse.wheel(0,120);await p.waitForTimeout(400);await p.mouse.wheel(0,-120);await p.waitForTimeout(400);
 const opened=await p.locator('.island-stage canvas').evaluate(e=>e.dataset.open);if(opened!=='80'||await p.getByLabel('Fenda',{exact:true}).inputValue()!=='80')fails.push('rolar muda a escolha da fenda: '+opened);await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);await p.evaluate(()=>window.scrollTo(0,500));await p.waitForTimeout(400);
 if(Number(await p.getByLabel('Fenda',{exact:true}).inputValue())<=20)fails.push('o controle não acompanha a abertura pela rolagem');await p.context().close();
 p=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await p.goto(base+'/servicos');await hydrated(p);
 await p.getByRole('button',{name:'Ver exemplo 3D'}).nth(2).click();await p.waitForTimeout(900);
 const view=await p.locator('.builder .maquette canvas').boundingBox();if(!view||view.y+view.height<120||view.y>724)fails.push('ver maquete não mostra a maquete no celular');
 await p.getByLabel('Adicionar').nth(3).check();await p.getByLabel('Adicionar').nth(3).scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 const sum=await p.locator('.builder-total').boundingBox();if(!sum||sum.y>844||sum.y+sum.height<0)fails.push('total fora da tela ao marcar no celular');await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);
 const lose=type=>p.locator('.island-stage canvas').evaluate((e,type)=>{window.lost??=(e.getContext('webgl2')||e.getContext('webgl')).getExtension('WEBGL_lose_context');window.lost[type]()},type);
 await lose('loseContext');await p.locator('.island3d[data-state="fallback"]').waitFor({timeout:5000}).catch(()=>fails.push('perder o WebGL deixa a ilha em branco'));
 await lose('restoreContext');await p.locator('.island3d[data-state="ready"]').waitFor({timeout:5000}).catch(()=>fails.push('o WebGL volta e a ilha não'));await p.context().close();
 assert.deepEqual(fails,[]);
 });

 // no celular, o resumo preso embaixo não esconde o que recebe o foco pelo teclado
 await section('mobile order summary: keyboard focus stays visible',async()=>{
 for(const [width,height] of [[320,640],[390,740]]){const c=await browser.newContext({locale:'pt-BR',viewport:{width,height}});const p=await c.newPage();await p.goto(base+'/servicos');await hydrated(p);
 const picks=p.getByLabel('Adicionar');await picks.nth(0).check();await picks.nth(3).check();await picks.nth(0).focus();const hidden=[];
 for(let i=0;i<10;i++){await p.keyboard.press('Tab');await p.waitForTimeout(350);const bad=await p.evaluate(()=>{const e=document.activeElement;if(!e.closest('.builder > .prices'))return null;const r=e.getBoundingClientRect(),s=document.querySelector('.builder-summary').getBoundingClientRect();return r.bottom>s.top+2&&r.top<s.bottom?e.textContent.trim()||'caixa':null});if(bad)hidden.push(bad)}
 assert.deepEqual(hidden,[],width+'px');await c.close();}
 });

 // noite sozinha: já abre no Vazio e vira com a página aberta
 await section('automatic night: no flash, turn with page open, old picks ignored',async()=>{
 const enter=async(options,path='')=>{const c=await browser.newContext({locale:'pt-BR',...options});
 await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};window.seen=[];const look=()=>{const r=document.querySelector('.site h1')&&document.documentElement.dataset.reality;if(r&&window.seen.at(-1)!==r)window.seen.push(r);requestAnimationFrame(look)};look()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+path);await hydrated(p);return p;};
 const now=p=>p.locator('html').getAttribute('data-reality');
 const at=turnTo;
 for(const [path,hour,want] of [['',19,'vazio'],['',3,'vazio'],['',6,'ceu'],['',18,'ceu'],['/servicos',12,'vazio'],['/servicos',22,'vazio']]){const p=await enter({hour},path);
  await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.seen),[want],`${hour}h ${path}: piscou`);
  assert.deepEqual(await p.context().cookies(),[],'a hora virou escolha');await p.context().close();}
 // às 19h anoitece na frente da pessoa; às 6h amanhece
 let p=await enter({hour:18});await at(p,19);await settled(p,'vazio');await at(p,6);await settled(p,'ceu');
 // atualizar a página pelo React (troca de idioma) não desfaz a noite
 await at(p,19);await settled(p,'vazio');await p.getByRole('button',{name:'EN',exact:true}).click();await p.locator('html[lang="en"]').waitFor();assert.equal(await now(p),'vazio');await p.context().close();
 // uma escolha guardada pela versão antiga do site não segura a noite
 p=await enter({hour:12});await p.context().addCookies([{name:'reality-pick',value:'ceu.99999999999999',url:base}]);await p.addInitScript(()=>window.setHour(20));await p.reload();await hydrated(p);await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.seen),['vazio']);await p.context().close();
 // quem está escrevendo não é interrompido
 p=await enter({hour:18});await p.evaluate(()=>{const e=document.createElement('input');e.id='campo';document.querySelector('main').prepend(e);e.focus()});await at(p,19);await p.waitForTimeout(200);assert.equal(await now(p),'ceu');
 await p.locator('#campo').blur();await at(p,19);await settled(p,'vazio');await p.context().close();
 // nos jogos é sempre o espaço: a hora vira e nada muda, nem o que a pessoa escrevia
 p=await enter({hour:18},'/servicos');await p.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));await p.reload();await hydrated(p);await p.locator('.reviewDisclosure > summary').click();const nick=p.getByLabel('Nick / nome');await nick.fill('Teste');
 for(const hour of [19,6,12]){await at(p,hour);await p.waitForTimeout(200);assert.equal(await now(p),'vazio',hour+'h nos jogos')}assert.equal(await nick.inputValue(),'Teste');await p.context().close();
 });

 // descanso: a ilha acalma sem gestos por 12 s e acorda com qualquer gesto; parada, ainda mostra a realidade nova
 await section('scenes rest after 12 s and wake on any gesture',async()=>{
 for(const [path,where] of [['','.island-stage canvas'],['/servicos','.character3d canvas'],['/servicos','.builder .maquette canvas']]){const c=await browser.newContext({locale:'pt-BR'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();await p.goto(base+path);await hydrated(p);await p.locator(where).scrollIntoViewIfNeeded();
 const count=()=>p.locator(where).evaluate(e=>Number(e.dataset.frames||0));await p.waitForFunction(w=>Number(document.querySelector(w).dataset.frames||0)>0,where,{timeout:20000});
 await p.mouse.move(400,300);await p.waitForTimeout(10500);let n=await count();await p.waitForTimeout(400);assert.ok(await count()>n,'descansou cedo demais '+path);
 await p.waitForTimeout(3200);n=await count();await p.waitForTimeout(700);assert.equal(await count(),n,'não descansou '+path);
 await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fenda:reality',{detail:'vazio'})));await p.waitForTimeout(300);const redrawn=await count()-n;assert.ok(redrawn>=1&&redrawn<=3,'quadros na troca: '+redrawn);
 n=await count();await p.mouse.move(420,320);await p.waitForTimeout(600);assert.ok(await count()>n+3,'gesto não acorda '+path);await c.close();}
 });

 // voo do Zefim: sai da casa, segue, dorme, volta; nunca recebe clique
 {const seen=c=>c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};window.log=[];for(const n of ['voo','caco','corta','risada','tinido','pirueta'])addEventListener('fenda:'+n,e=>window.log.push(n==='voo'?e.detail.state:'*'+n))});
 const fly=async(path='',opts={})=>{const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800},...opts});await seen(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+path);await hydrated(p);
  await p.waitForFunction(()=>Number(document.querySelector('.island-stage canvas, .character3d canvas')?.dataset.frames||0)>0,null,{timeout:20000});await p.waitForTimeout(1500);return p;};
 const voo=(p,list,timeout=16000)=>p.waitForFunction(l=>l.includes(document.documentElement.dataset.voo||'home'),list,{timeout});
 const flying=p=>p.locator('.voo canvas').evaluate(e=>getComputedStyle(e).visibility==='visible');
 const frames=p=>p.locator('.voo canvas').evaluate(e=>Number(e.dataset.frames||0));
 await section('Zefim flight: leaves home, follows, perches, sleeps without drawing, wakes, returns',async()=>{
 for(const path of ['','/servicos']){const p=await fly(path);
  assert.equal(await flying(p),false,'dois Zefins no topo '+path);
  await p.mouse.move(700,400);await p.mouse.wheel(0,1100);await voo(p,['loose','follow']);assert.ok(await flying(p),'saiu e não aparece '+path);
  for(let i=0;i<12;i++){await p.mouse.move(400+i*40,300+i*15);await p.waitForTimeout(60)}
  await voo(p,['follow','perch']);
  // ponteiro parado: pousa, dorme e para de desenhar; qualquer gesto acorda
  await voo(p,['sleep']);await p.waitForTimeout(500);const n=await frames(p);await p.waitForTimeout(700);assert.equal(await frames(p),n,'dormindo e desenhando '+path);assert.ok(await flying(p),'sumiu ao dormir');
  await p.mouse.move(500,420);await p.mouse.move(520,430);await voo(p,['follow','perch']);await p.waitForTimeout(200);assert.ok(await frames(p)>n,'gesto não acorda');
  // sobe: volta para a casa
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.mouse.move(600,420);await voo(p,['home']);assert.equal(await flying(p),false,'não voltou '+path);
  const log=await p.evaluate(()=>window.log.filter(x=>x[0]!=='*'));assert.equal(log[0],'loose');assert.ok(log.indexOf('sleep')>log.indexOf('perch'),'dormiu sem pousar: '+log);assert.deepEqual(log.slice(-2),['return','home']);await p.context().close();}
 });

 // camadas de enfeite: nada intercepta clique, com o Zefim solto e à noite
 await section('decorative layers never take clicks, contact Zefim and copy button work under the flight',async()=>{
 for(const [path,opts] of [['',{}],['/servicos',{}],['',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]){const p=await fly(path,{...opts,hour:22});const height=await p.evaluate(()=>document.documentElement.scrollHeight);
  for(const at of [0.3,0.6,1]){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),height*at);if(!opts.hasTouch)await p.mouse.move(640,400+at*50);await p.waitForTimeout(900);assert.notEqual(await p.evaluate(()=>document.documentElement.dataset.voo||'home'),'home');
   const hit=await p.evaluate(()=>{const bad=new Set();for(let x=3;x<innerWidth;x+=24)for(let y=3;y<innerHeight;y+=24){const e=document.elementFromPoint(x,y)?.closest('.voo,.risco-edge,.risco-stars');if(e)bad.add(e.className)}return [...bad]});assert.deepEqual(hit,[],'camada na frente do clique');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem lateral com o voo');}
  await p.context().close();}
 {const p=await fly();await p.context().grantPermissions(['clipboard-read','clipboard-write']);await p.locator('#contato').scrollIntoViewIfNeeded();await p.mouse.move(640,400);await voo(p,['follow','perch','sleep']);await p.waitForTimeout(1500);
  await p.locator('.contact .zefim-pousado').click();await p.getByRole('button',{name:'Copiar e-mail'}).click();await p.locator('.risco-grin').waitFor();assert.ok(await p.evaluate(()=>window.log.includes('*risada')),'copiar não faz o Risco rir');await p.context().close();}
 });

 // a rolagem rápida parte o Risco da ilha, que se remonta com um tinido
 await section('Risco shatters and rebuilds on fast scroll',async()=>{
 {const p=await fly();for(let i=0;i<8;i++){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),i%2?0:300);await p.waitForTimeout(30)}
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>window.log.includes('*tinido'),null,{timeout:6000});await p.context().close();}
 });

 // noite automática com o voo: estrelas só de noite e nunca sobre texto
 await section('night opens by itself with stars off the text, day has none',async()=>{
 for(const width of [390,768,1440]){const p=await fly('',{hour:22,viewport:{width,height:850}});assert.equal(await p.locator('html').getAttribute('data-reality'),'vazio');
  for(const y of [0,900,2000]){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(700);
   const over=await p.evaluate(()=>{const r=document.createRange(),texts=[...document.querySelectorAll('.site :is(h1,h2,h3,p,li,a,button)')].map(e=>{r.selectNodeContents(e);return r.getBoundingClientRect()});
    return [...document.querySelectorAll('.risco-stars i:not([data-covered])')].filter(i=>{const s=i.getBoundingClientRect();return texts.some(t=>t.width&&s.right>t.left&&s.left<t.right&&s.bottom>t.top&&s.top<t.bottom)}).length});assert.equal(over,0,`estrela sobre texto em ${width}px, ${y}`);}
  await turnTo(p,6);await settled(p,'ceu');assert.equal(await p.locator('.risco-stars').isVisible(),false,'estrela de dia');await p.context().close();}
 });

 // som por toda parte: nenhum erro, um só contexto, atravessa o anoitecer
 await section('sound: every event by day and night without errors, survives nightfall',async()=>{
 const p=await fly('',{hour:18});const noise=[];p.on('console',m=>m.type()==='error'&&noise.push(m.text()));
  await p.evaluate(spyAudio);await p.mouse.click(640,5);assert.deepEqual(await p.evaluate(()=>window.audio.map(a=>a.state)),['running']);
  for(const [hour,want] of [[19,'vazio'],[6,'ceu'],[19,'vazio']]){await turnTo(p,hour);await settled(p,want);
   await p.evaluate(()=>{const e=(n,detail)=>window.dispatchEvent(new CustomEvent('fenda:'+n,{detail}));for(const state of ['loose','follow','perch','sleep','follow','return','home'])e('voo',{state});for(const n of ['pirueta','corta','tinido','risada','zefim','risco'])e(n);e('rapido',{speed:1});for(let index=0;index<24;index++)e('estrela',{index})});await p.waitForTimeout(500);}
  await p.waitForTimeout(1900);assert.deepEqual(await p.evaluate(()=>window.audio.map(a=>[a.state,a.master.gain.value>0.05])),[['running',true]],'anoiteceu e o som parou');
  assert.deepEqual(noise,[]);await p.context().close();
 });

 // sem botão de movimento, em nenhuma página nem largura, e sem o CSS de movimento reduzido
 await section('no motion button, flight for everyone',async()=>{
 for(const path of ['','/servicos'])for(const width of [390,1280])for(const reducedMotion of ['no-preference','reduce']){const p=await fly(path,{viewport:{width,height:800},reducedMotion});
  assert.equal(await p.getByRole('button',{name:/movimento|motion/i}).count(),0);assert.equal(await p.locator('[data-motion]').count(),0);
  assert.equal(await p.evaluate(()=>[...document.styleSheets].flatMap(s=>[...s.cssRules]).filter(r=>/prefers-reduced-motion/.test(r.conditionText||'')).length),0);
  if(reducedMotion==='reduce'){await p.mouse.move(200,300);await p.mouse.wheel(0,1300);await voo(p,['loose','follow','perch']);}await p.context().close();}
 });}

 // --- correções da revisão do refinamento
 {const start=async(path='',opts={},init)=>{const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800},...opts});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});if(init)await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));await p.goto(base+path);await hydrated(p);
  await p.waitForFunction(()=>Number(document.querySelector('.island-stage canvas, .character3d canvas')?.dataset.frames||0)>0,null,{timeout:20000});await p.waitForTimeout(1500);return p;};
 const voo=(p,list,timeout=12000)=>p.waitForFunction(l=>l.includes(document.documentElement.dataset.voo||'home'),list,{timeout});
 const drawn=(p,where='.voo canvas')=>p.locator(where).evaluate(e=>Number(e.dataset.frames||0));

 // quem escreve num campo não acorda o desenho: o Zefim dorme de verdade
 await section('typing keeps the sleeping Zefim from drawing',async()=>{
 for(const opts of [{},{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]){const p=await start('/servicos',opts);await p.locator('.reviewDisclosure > summary').click();
  const area=p.locator('.reviewForm textarea');await area.scrollIntoViewIfNeeded();await area.click();await voo(p,['sleep']);await p.waitForTimeout(800);
  await p.keyboard.type('ola tudo bem');await p.waitForTimeout(800);let n=await drawn(p);await p.waitForTimeout(1500);assert.equal(await drawn(p),n,'digitou e o Zefim ficou desenhando');
  await p.locator('.reviewForm input[maxlength="90"]').focus();await p.keyboard.type('Mapa');await p.mouse.move(300,300);await p.waitForTimeout(900);n=await drawn(p);await p.waitForTimeout(1000);assert.equal(await drawn(p),n,'trocou de campo e ficou desenhando');
  assert.equal(await p.locator('html').getAttribute('data-voo'),'sleep');await p.evaluate(()=>document.activeElement.blur());await p.waitForTimeout(400);assert.ok(await drawn(p)>n+3,'largar o campo não acorda');await p.context().close();}
 });

 // entrou e saiu da tela na mesma entrega: vale a mudança mais nova
 await section('scenes follow the newest visibility change',async()=>{
 {const spy=()=>{const Real=window.IntersectionObserver,all=[];window.IntersectionObserver=class extends Real{constructor(run,o){super(run,o);this.run=run;this.targets=new Set();all.push(this)}observe(e){this.targets.add(e);super.observe(e)}};
   window.deliver=(selector,...list)=>{const target=document.querySelector(selector);for(const o of all)if(o.targets.has(target))o.run(list.map(isIntersecting=>({isIntersecting,target})),o)}};
  let p=await start('',{},spy);const where='.island-stage canvas';await p.evaluate(w=>window.deliver(w,true,false),where);await p.waitForTimeout(200);let n=await drawn(p,where);await p.waitForTimeout(500);assert.equal(await drawn(p,where),n,'fora da tela e desenhando');
  await p.evaluate(w=>window.deliver(w,false,true),where);await p.waitForTimeout(500);assert.ok(await drawn(p,where)>n+3,'voltou e não desenha');await p.context().close();
  p=await start('/servicos',{},spy);await p.evaluate(()=>window.deliver('.builder .maquette canvas',false,true));await p.locator('.builder .maquette[data-state="ready"]').waitFor({timeout:10000});await p.context().close();}
 });

 // Zefim em destaque: na frente, nítido, em vagas que não tapam nada
 // Tudo o que se lê, clica ou vê, medido sem usar o código do voo.
 const spy=()=>{const v=()=>document.querySelector('.voo'),shown=e=>e.checkVisibility({visibilityProperty:true})&&!e.closest('.sr-only,.voo,.zefim-pousado,.risco-edge,.risco-stars,#intro,dialog:not([open]),.focus-only:not(:focus-within)');
  window.at=()=>{const c=v().querySelector('canvas').getBoundingClientRect();return {x:c.left+c.width/2,y:c.top+c.height/2,size:Number(v().dataset.largura),state:document.documentElement.dataset.voo||'home',kind:v().dataset.vaga,act:v().dataset.gesto||''}};
  window.things=()=>{const out=[],range=document.createRange(),add=(e,rects)=>{for(const q of rects)if(q.width>6&&q.height>6&&q.bottom>0&&q.top<innerHeight)out.push([q.left,q.top,q.right,q.bottom,String(e.className.baseVal??e.className)||e.tagName])};
   for(const e of document.querySelectorAll('.site :is(button,a,input,textarea,select,label,summary,img,video,iframe,canvas,svg)'))if(shown(e))add(e,e.getClientRects());
   const walk=document.createTreeWalker(document.querySelector('.site'),4);for(let n;n=walk.nextNode();){const e=n.parentElement;if(n.textContent.trim()&&!/SCRIPT|STYLE/.test(e.tagName)&&shown(e)){range.selectNodeContents(n);add(e,range.getClientRects())}}return out};
  window.over=(list=window.things())=>{const {x,y,size:s,kind}=window.at();if(kind==='ninho')return [];const l=Math.max(0,x-s*.46),r=Math.min(innerWidth,x+s*.46),t=Math.max(0,y-s*.4),b=Math.min(innerHeight,y+s*.26);return list.filter(q=>Math.min(r,q[2])-Math.max(l,q[0])>.5&&Math.min(b,q[3])-Math.max(t,q[1])>.5).map(q=>q[4])};
  window.film=[];window.acts=[];let last='';const roll=()=>{const e=v();if(e?.dataset.largura&&document.documentElement.dataset.voo){const c=e.querySelector('canvas'),a=window.at();window.film.push({t:performance.now(),w:c.style.width,o:getComputedStyle(c).opacity,...a});if(a.act!==last)window.acts.push([last=a.act,performance.now()])}requestAnimationFrame(roll)};requestAnimationFrame(roll);
  addEventListener('fenda:voo',e=>window.told=e.detail.state);
  window.log=[];for(const n of ['caco','corta','pirueta','risada'])addEventListener('fenda:'+n,e=>window.log.push({n,t:performance.now(),d:e.detail,at:window.at()}))};
 const jump=(p,y)=>p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y),where=p=>p.evaluate(()=>window.at());
 const landed=p=>p.waitForFunction(()=>window.told==='perch'&&document.documentElement.dataset.voo==='perch',null,{timeout:16000}).then(()=>p.waitForTimeout(80));
 const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true};
 // dedo de verdade: `synthesizeScrollGesture` não rola a página aqui
 const finger=async p=>{const cdp=await p.context().newCDPSession(p),send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  return async(dist,ms,x=120,y=720)=>{const t=performance.now();await send('touchStart',x,y);for(let k=0;k<1;){k=Math.min(1,(performance.now()-t)/ms);await send('touchMove',x,y-dist*k);await p.waitForTimeout(8)}await send('touchEnd')}};
 for(const [w,h] of [[1440,900],[1024,768],[390,844]])for(const path of ['','/servicos'])await section(`Zefim up front: free spots only, opaque, no rope, in sight (${w} ${path||'/'})`,async()=>{
  const p=await start(path,w<700?phone:{viewport:{width:w,height:h}},spy),name=`${w} ${path||'/'}`;
  const end=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);await jump(p,h);await p.waitForFunction(()=>!['home','loose'].includes(document.documentElement.dataset.voo||'home'),null,{timeout:9000});
  let stops=0,seen=0;for(let y=h;y<end+300;y+=300){await jump(p,y);await p.waitForTimeout(900);const [bad,a]=await p.evaluate(()=>[window.over(),window.at()]);if(a.state==='home'||a.state==='return')continue;
   assert.deepEqual(bad.slice(0,3),[],`${name}: Zefim (${a.kind}, ${a.size}px) em cima do conteúdo em ${y}`);stops++;if(a.x-a.size*.3<w&&a.x+a.size*.3>0)seen++;}
  if(w!==1024)assert.ok(seen/stops>=(w===1440?0.9:0.7),`${name}: visível em ${seen} de ${stops}`);
  assert.equal(await p.locator('.voo svg').count(),0);assert.deepEqual(await p.evaluate(()=>[...new Set(window.film.map(f=>f.o))]),['1'],name+': transparente');
  // parada a página, atravessar texto é só de passagem: de um canto ao outro da tela, menos de um segundo
  if(w===1440){await jump(p,1200);await p.mouse.move(300,500);await p.waitForTimeout(1500);await p.evaluate(()=>{const list=window.things();let since=0;window.longest=0;const look=()=>{if(window.over(list).length){since||=performance.now();window.longest=Math.max(window.longest,performance.now()-since)}else since=0;requestAnimationFrame(look)};look()});
   for(const x of [1300,140,1300]){await p.mouse.move(x,480,{steps:6});await p.waitForTimeout(1100)}const ms=await p.evaluate(()=>window.longest);assert.ok(ms<=900,name+': '+ms+' ms em cima do texto');}
  await p.context().close();
 });

 // primeira saída vem na direção da pessoa; as outras, não
 await section('first departure comes closer once',async()=>{
 for(const [opts,least] of [[{viewport:{width:1440,height:900}},1.35],[phone,1.2]]){const p=await start('',opts,spy),y=opts===phone?760:520;
  const leave=async()=>{await p.evaluate(()=>{window.film=[]});await jump(p,y);await p.waitForTimeout(1900);return p.evaluate(()=>{const f=window.film,t0=f[0].t,run=f.filter(a=>a.t-t0<=1450),end=run.at(-1).size;return {peak:Math.max(...run.map(a=>a.size))/end,first:f[0].size/end,sizes:run.filter((a,i)=>i&&a.w!==run[i-1].w).length,end}})};
  const a=await leave();assert.ok(a.peak>=least,'aproximação de '+a.peak.toFixed(2));assert.ok(a.sizes<=2,a.sizes+' tamanhos de canvas');
  await jump(p,0);await p.waitForFunction(()=>!document.documentElement.dataset.voo,null,{timeout:9000});await p.waitForTimeout(300);const b=await leave();assert.ok(b.peak<=Math.max(1.05,b.first*1.05),'repetiu a aproximação: '+JSON.stringify(b));await p.context().close();}
 });

 // pouso: patas na beirada, cartão quieto, olho no olho, sono sem desenhar, e a rolagem o acorda
 await section('landing: paws on the edge, eye contact, sleeps without drawing, wakes on scroll',async()=>{
 for(const opts of [{viewport:{width:1440,height:900}},phone]){const p=await start('/servicos',opts,spy),touch=opts===phone,rest=touch?5000:7000;
  // desce a página como uma pessoa desce, a partir do alto, e para um pouco quando ele aparece
  let sat=false,met=false;for(let y=150;y<4200&&!sat;y+=150){await jump(p,y);await p.waitForTimeout(700);if(await p.evaluate(()=>(document.documentElement.dataset.voo||'home')==='home'))continue;await landed(p);if(!met){met=true;await p.waitForTimeout(2500);}sat=(await where(p)).kind==='ledge';}assert.ok(sat,'nunca pousa num cartão'+(touch?' no celular':''));
  await p.evaluate(()=>{window.still=[];const e=[...document.querySelectorAll('.world-media,.price,.builder-view,.review,.reviewDisclosure')],a=window.at(),feet=a.y+a.size*.23;window.card=e.map(c=>[c,c.getBoundingClientRect()]).filter(([,r])=>r.left<a.x&&r.right>a.x).sort((m,n)=>Math.abs(m[1].top-feet)-Math.abs(n[1].top-feet))[0][0];const look=()=>{const r=window.card.getBoundingClientRect();window.still.push([r.left,r.top,r.width,r.height].join());requestAnimationFrame(look)};look()});
  await p.waitForTimeout(400);const gap=await p.evaluate(()=>{const a=window.at();return a.y+a.size*.23-window.card.getBoundingClientRect().top});assert.ok(Math.abs(gap)<=2,'patas a '+gap.toFixed(1)+'px da beirada');
  const t=Date.now();await voo(p,['sleep'],rest+3000);assert.ok(Date.now()-t<=rest+1000,'demorou a dormir');assert.equal((await p.evaluate(()=>[...new Set(window.still)])).length,1,'o cartão se mexeu');
  await p.waitForTimeout(600);const n=await drawn(p);await p.waitForTimeout(3000);assert.equal(await drawn(p),n,'dormindo e desenhando');
  const before=await where(p);await jump(p,await p.evaluate(()=>scrollY+300));await p.waitForTimeout(300);const now=await where(p);assert.notEqual(now.state,'sleep');assert.ok(Math.hypot(now.x-before.x,now.y-before.y)>8,'não deixou a vaga');
  assert.ok((await p.evaluate(()=>window.acts.map(a=>a[0]))).includes('encarada'),'não olhou para a pessoa');await p.context().close();}
 // com texto selecionado ele não chama atenção
 {const p=await start('',{viewport:{width:1440,height:900}},spy);await jump(p,900);await p.waitForTimeout(700);await p.locator('.featured p').first().click({clickCount:3});const text=await p.evaluate(()=>getSelection().toString().trim());assert.ok(text.length>20,'não selecionou o parágrafo');await p.waitForTimeout(4000);
  const own=await p.evaluate(()=>window.acts.map(a=>a[0]).filter(a=>['encarada','juba','fita','caco'].includes(a)));assert.deepEqual(own,[],'gesto com texto selecionado');await p.context().close();}
 });

 // carinho: devagar na cabeça; link por baixo dele continua sendo link
 await section('petting: slow hand, taps, links under him still work',async()=>{
 {const p=await start('',{viewport:{width:1440,height:900}},spy);await p.mouse.move(700,450);await jump(p,900);await p.waitForTimeout(2300);await landed(p);await p.waitForTimeout(1900);const a=await where(p),s=a.x>700?-1:1,hx=a.x+s*a.size*.28,hy=a.y-a.size*.13;
  for(let i=10;i>=0;i--){await p.mouse.move(hx+s*i*12,hy);await p.waitForTimeout(45)}const t=Date.now();for(let i=0;i<40&&(await where(p)).act!=='carinho';i++){await p.mouse.move(hx+(i%2)*4,hy);await p.waitForTimeout(30)}
  assert.equal((await where(p)).act,'carinho');assert.ok(Date.now()-t<=650,'carinho demorou');const b=await where(p);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<20,'fugiu da mão');
  await p.mouse.move(hx+s*260,hy+60,{steps:4});await p.waitForTimeout(500);assert.notEqual((await where(p)).act,'carinho','carinho sem mão');
  await p.waitForTimeout(500);await p.evaluate(([x,y])=>{const l=document.createElement('a');l.href='#contato';l.textContent='teste';l.id='alvo';l.style.cssText=`position:fixed;left:${x-20}px;top:${y-12}px;width:40px;height:24px`;document.querySelector('main').append(l);window.log=[];window.acts=[]},[hx,hy]);
  await p.mouse.move(hx,hy);await p.waitForTimeout(700);await p.mouse.click(hx,hy);await p.waitForFunction(()=>location.hash==='#contato',null,{timeout:1500});assert.deepEqual(await p.evaluate(()=>[window.log.filter(l=>l.n==='pirueta').length,window.acts.filter(a=>a[0]==='carinho').length]),[0,0]);await p.context().close();}
 {const p=await start('/servicos',phone,spy);await jump(p,1500);await p.waitForTimeout(2600);await landed(p);await p.waitForTimeout(2600);const a=await where(p);await p.evaluate(()=>{window.log=[];window.acts=[]});
  await p.touchscreen.tap(a.x,a.y);await p.waitForTimeout(250);assert.equal((await where(p)).act,'carinho');await p.waitForTimeout(500);await p.touchscreen.tap(a.x,a.y);await p.waitForTimeout(200);assert.equal((await where(p)).act,'pirueta');await p.waitForTimeout(1800);await p.evaluate(()=>{window.log=[];window.acts=[]});
  const b=await where(p),drag=await finger(p),from=await p.evaluate(()=>scrollY);await drag(120,300,Math.round(b.x),Math.round(b.y));await p.waitForTimeout(200);assert.ok(await p.evaluate(y=>scrollY>y+60,from),'o deslize não rolou');assert.ok(!(await p.evaluate(()=>window.acts.map(a=>a[0]))).some(a=>a==='carinho'||a==='pirueta'),'deslizar virou toque');await p.context().close();}
 });

 // o caco do Risco: cabeçada no instante certo, de volta à vaga, no máximo uma a cada 30 s
 await section('Risco throws a shard and Zefim heads it back',async()=>{
 {const p=await start('',{viewport:{width:1440,height:900}},spy);const fling=()=>p.evaluate(()=>{window.asked=performance.now();window.dispatchEvent(new CustomEvent('fenda:rapido',{detail:{speed:1}}))});
  await fling();await p.waitForTimeout(900);assert.deepEqual(await p.evaluate(()=>window.log),[],'caco com ele em casa');
  await p.mouse.move(700,450);await jump(p,900);await p.waitForTimeout(2300);await landed(p);await p.waitForTimeout(1800);const seat=await where(p);await fling();await p.waitForFunction(()=>window.log.some(l=>l.n==='corta'),null,{timeout:3000});
  const hit=await p.evaluate(()=>{const c=window.log.find(l=>l.n==='caco'),k=window.log.find(l=>l.n==='corta');return {ms:k.t-window.asked,gap:Math.hypot(c.d.x-k.at.x,c.d.y-k.at.y)/k.at.size,act:k.at.act}});
  assert.ok(hit.ms>=600&&hit.ms<=750,'impacto em '+hit.ms);assert.ok(hit.gap<=0.7,'longe do caco: '+hit.gap);assert.equal(hit.act,'caco');
  await p.waitForTimeout(1150);const back=await where(p);assert.ok(Math.hypot(back.x-seat.x,back.y-seat.y)<6,'não voltou à vaga');assert.deepEqual(await p.evaluate(()=>window.over()),[]);assert.ok(await p.evaluate(()=>window.log.some(l=>l.n==='risada')),'o Risco não riu');
  await fling();await p.waitForTimeout(900);assert.equal(await p.evaluate(()=>window.log.filter(l=>l.n==='corta').length),1,'segundo caco antes de 30 s');await p.context().close();}
 {const p=await start('',{viewport:{width:1440,height:900}},spy);await jump(p,700);await voo(p,['sleep']);await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fenda:rapido',{detail:{speed:1}})));await p.waitForTimeout(900);assert.ok(!(await p.evaluate(()=>window.log)).some(l=>l.n==='caco'),'caco em quem dorme');await p.context().close();}
 });

 // --- achados da revisão do destaque
 // fechada a abertura, o teclado volta a ser da página
 await section('keyboard scrolls the page once the opening is gone',async()=>{
 for(const close of ['sozinha','Space']){const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
  if(close!=='sozinha')await p.keyboard.press(close);await p.locator('#intro').waitFor({state:'hidden',timeout:6000});await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>scrollY),0);
  for(const key of ['PageDown','Space','ArrowDown','End']){const y=await p.evaluate(()=>scrollY);await p.keyboard.press(key);await p.waitForTimeout(700);assert.ok(await p.evaluate(()=>scrollY)>y,`abertura fechada (${close}) e ${key} não rola`);}
  await p.keyboard.press('Home');await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>scrollY),0);await c.close();}
 });

 // os comandos da ilha pelo teclado: só ícones, sem frase e sem tapar nada que se lê
 await section('island keyboard controls: icons only, nothing covered',async()=>{
 for(const [w,h] of [[1440,900],[390,844]])for(const locale of ['pt-BR','en-US']){const p=await start('',{viewport:{width:w,height:h},locale},spy);
  assert.ok(!/cutucar|chamar o|abrir a fenda|poke risco|call zefim|open the rift/i.test(await p.evaluate(()=>document.body.innerText+[...document.querySelectorAll('[aria-label],[title]')].map(e=>e.ariaLabel+e.title).join())),'sobrou frase de comando');
  for(const control of [p.getByRole('slider',{name:locale==='pt-BR'?'Fenda':'Rift',exact:true}),p.getByRole('button',{name:'Risco',exact:true}),p.getByRole('button',{name:'Zefim',exact:true})]){await control.focus();assert.ok(await onScreen(control));
   const bad=await p.evaluate(()=>{const bar=document.querySelector('.island-controls'),r=bar.getBoundingClientRect(),out=bar.innerText.trim()?['texto: '+bar.innerText]:[],range=document.createRange(),walk=document.createTreeWalker(document.querySelector('.site'),4);
    for(let n;n=walk.nextNode();){const e=n.parentElement;if(!n.textContent.trim()||bar.contains(e)||!e.checkVisibility({visibilityProperty:true,opacityProperty:true})||e.closest('.sr-only'))continue;range.selectNodeContents(n);for(const q of range.getClientRects())if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)out.push(n.textContent)}
    if(r.left<0||r.right>innerWidth)out.push('fora da tela');return out});assert.deepEqual(bad,[],`${w} ${locale}: barra da ilha`);}
  await p.context().close();}
 });

 // pelo menu ele chega junto com a pessoa, e a primeira saída acontece à vista
 await section('menu jumps: Zefim arrives with the visitor',async()=>{
 for(const [opts,links] of [[{viewport:{width:1440,height:900}},['Contato','Experiência']],[phone,['Falar comigo','Experiência']]])for(const name of links){const p=await start('',opts,spy);
  await p.evaluate(()=>{addEventListener('scroll',()=>window.leapt??=performance.now())});await p.getByRole('link',{name,exact:true}).first().click();await p.waitForTimeout(3200);
  const {late,peak}=await p.evaluate(()=>{const seen=window.film.filter(a=>a.x-a.size*.3<innerWidth&&a.x+a.size*.3>0&&a.y-a.size*.2<innerHeight&&a.y+a.size*.1>0);return {late:(seen[0]?.t??1e9)-window.leapt,peak:Math.max(...seen.filter(a=>a.y>a.size*.4).map(a=>a.size))}});
  
  assert.ok(late<=500,`${name}: ${Math.round(late)} ms sem ele`);assert.ok(peak>=1.2*(opts===phone?170:300),`${name}: aproximação fora da vista (${peak}px)`);await p.context().close();}
 });

 // celular: ao espiar pela borda, a cabeça aparece inteira; e quase sempre há lugar para o corpo todo
 await section('phone case studies: whole head in sight',async()=>{
 {const p=await start('',phone,spy);await jump(p,900);await p.waitForTimeout(2600);const cut=[],kinds=[];
  for(let y=1560;y<=2960;y+=100){await jump(p,y);await p.waitForTimeout(1100);const a=await where(p),s=a.x>195?-1:1,near=a.x+s*a.size*.1,far=a.x+s*a.size*.46;kinds.push(a.kind+a.size);if(a.kind==='away'||Math.min(near,far)<-1||Math.max(near,far)>391)cut.push([y,a.kind,Math.round(a.x),a.size].join())}
  assert.deepEqual(cut,[],'rosto cortado ou fora da tela');assert.ok(kinds.filter(k=>/^(gap|ledge)/.test(k)).length>=kinds.length*.6,'corpo inteiro em poucas paradas: '+kinds);await p.context().close();}
 });

 // puxão para longe com ele sentado num cartão: ele fica, rebate o caco e só depois segue o ponteiro
 await section('a hard pull does not spoil the shard scene',async()=>{
 const seated=async()=>{const p=await start('',{viewport:{width:1440,height:900}},spy);await p.mouse.move(700,500);let a;
  for(let y=500;y<3000&&a?.kind!=='ledge';y+=100){await jump(p,y);await p.mouse.move(700,480+(y/100)%2*8);await p.waitForTimeout(400);await landed(p);a=await where(p)}
  assert.equal(a.kind,'ledge');await p.waitForTimeout(1800);for(let i=1;i<=20;i++){await p.mouse.move(700+(a.x-670)*i/20,488+(a.y-638)*i/20);await p.waitForTimeout(25)}await p.waitForTimeout(300);assert.deepEqual(await p.evaluate(()=>window.log.filter(l=>l.n==='caco').length),0);await p.evaluate(()=>{window.log=[]});return [p,a]};
 const yank=(p,a,x,y)=>p.evaluate(([x0,y0,x1,y1])=>new Promise(done=>{let i=0;const go=()=>{const t=++i/7;window.dispatchEvent(new PointerEvent('pointermove',{clientX:x0+(x1-x0)*t,clientY:y0+(y1-y0)*t,pointerType:'mouse'}));i<7?requestAnimationFrame(go):done()};go()}),[a.x+30,a.y-150,x,y]);
 for(const [x,y] of [[1400,120],[1380,860]]){const [p,a]=await seated();assert.ok(Math.hypot(x-a.x,y-a.y)>420);await yank(p,a,x,y);await p.waitForFunction(()=>window.log.some(l=>l.n==='corta'),null,{timeout:3000});
  const hit=await p.evaluate(()=>{const c=window.log.find(l=>l.n==='caco'),k=window.log.find(l=>l.n==='corta');return {gap:Math.hypot(c.d.x-k.at.x,c.d.y-k.at.y)/k.at.size,act:k.at.act}});
  assert.equal(hit.act,'caco','largou a cena');assert.ok(hit.gap<=0.7,'caco no vazio: '+hit.gap.toFixed(2));await p.waitForTimeout(2200);const b=await where(p);assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>60,'não foi atrás do ponteiro depois');await p.context().close();}
 // se a página corre no meio do arremesso, o caco volta calado: nem batida nem risada
 {const [p,a]=await seated();await yank(p,a,1400,120);await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>window.log.some(l=>l.n==='caco')));await jump(p,await p.evaluate(()=>scrollY+500));await p.waitForTimeout(120);
  assert.notEqual((await where(p)).act,'caco');await p.waitForTimeout(2000);assert.deepEqual(await p.evaluate(()=>window.log.map(l=>l.n).filter(n=>n==='corta'||n==='risada')),[],'riu de nada');
  assert.equal(await p.locator('.risco-cut').evaluate(e=>e.getAnimations().length),0,'caco esquecido na tela');await p.context().close();}
 });

 // celular: a primeira pirueta aparece inteira mesmo com a pessoa deslizando sem parar
 await section('phone: first pirouette fully in sight while swiping',async()=>{
 for(const [gap,ms] of [[500,220],[300,50],[120,220]]){const p=await start('',phone,spy),drag=await finger(p);for(let i=0;i<5;i++){await drag(380,ms);await p.waitForTimeout(gap)}await p.waitForTimeout(900);
  const seen=await p.evaluate(()=>window.film.filter(a=>a.act==='pirueta').map(a=>{const l=a.x-a.size*.46,r=a.x+a.size*.46,t=a.y-a.size*.4,b=a.y+a.size*.26;return (Math.min(r,innerWidth)-Math.max(l,0))*(Math.min(b,innerHeight)-Math.max(t,0))/((r-l)*(b-t))}));
  assert.ok(seen.length>20,'sem pirueta');assert.ok(Math.min(...seen)>=0.9,`pirueta cortada com ${gap} ms entre deslizes: ${Math.min(...seen).toFixed(2)}`);await p.context().close();}
 // o puxão forte que o solta da ilha não gasta a pirueta ainda no alto da tela
 {const p=await start('',phone,spy);await p.evaluate(()=>new Promise(done=>{let n=0;const go=()=>{scrollBy({top:150,behavior:'instant'});++n<11?requestAnimationFrame(go):done()};go()}));await p.waitForTimeout(2600);
  const f=await p.evaluate(()=>{const a=window.film.filter(a=>a.act==='pirueta');return a.length&&{late:a[0].t-window.film[0].t,y:a[0].y-a[0].size*.4}});assert.ok(f&&f.late>=500&&f.y>=0,'pirueta fora de hora: '+JSON.stringify(f));await p.context().close();}
 });

 // celular, leitura rolando devagar: na borda sobram olhos e chifres, sem tapar o fim das linhas
 await section('phone: slow reading keeps line ends clear',async()=>{
 {const p=await start('',phone,spy),drag=await finger(p);await jump(p,1200);await p.waitForTimeout(2600);const deep=[],shows=[];let done=false;const read=drag(600,6000).then(()=>done=true);await p.waitForTimeout(1200);
  while(!done){const [a,cover]=await p.evaluate(()=>{const a=window.at(),l=a.x-a.size*.4;return [a,Math.max(0,...window.things().filter(q=>q[1]<a.y+a.size*.26&&q[3]>a.y-a.size*.4&&q[2]<innerWidth).map(q=>q[2]-l))]});if(!done&&a.state==='loose'){deep.push(cover);shows.push(390-(a.x-a.size*.4))}await p.waitForTimeout(200)}await read;
  assert.ok(deep.length>8,'não ficou na borda');assert.ok(Math.max(...deep)<=12,'tapa o fim das linhas: '+Math.max(...deep).toFixed(0)+'px');assert.ok(Math.min(...shows)>=16,'sumiu da borda');await p.context().close();}
 });

 // dormindo: nenhum quadro 3D, mas ele respira; ao acordar não dá tranco
 await section('asleep: breathes without drawing',async()=>{
 const beds=new Set();for(const y of [830,1500,1610,2200,700]){if(beds.has('gap')&&beds.has('ledge'))break;const p=await start('',{viewport:{width:1440,height:900}},spy);await p.mouse.move(700,450);await jump(p,y);await voo(p,['sleep']);await p.waitForTimeout(900);
  const n=await drawn(p),kind=(await where(p)).kind,bad=await p.evaluate(()=>window.over()),tops=await p.evaluate(()=>new Promise(done=>{const out=[],t=performance.now(),look=()=>{const r=document.querySelector('.voo canvas').getBoundingClientRect();out.push(r.top);performance.now()-t<4500?requestAnimationFrame(look):done(out)};look()}));
  beds.add(kind);assert.deepEqual(bad,[],'dorme em cima do conteúdo');assert.equal(await drawn(p),n,'dormindo e desenhando');const sway=Math.max(...tops)-Math.min(...tops);assert.ok(sway>=1.5&&sway<=9,`${kind}: congelado ou agitado (${sway.toFixed(1)}px)`);
  assert.ok(Math.max(...tops.slice(1).map((t,i)=>Math.abs(t-tops[i])))<1,'respiração aos trancos');await p.context().close();}
 assert.ok(beds.has('gap')&&beds.has('ledge'),'só dormiu em '+[...beds]);
 });

 // a placa de vídeo cai e volta: ele também
 await section('WebGL lost and restored: Zefim flies again',async()=>{
 {const ext=(p,where,type)=>p.evaluate(([where,type])=>{const e=document.querySelector(where);if(!e)return;window.exts??={};window.exts[where]??=(e.getContext('webgl2')||e.getContext('webgl'))?.getExtension('WEBGL_lose_context');window.exts[where]?.[type]()},[where,type]);
  const flies=async(p,why)=>{await jump(p,0);await p.waitForTimeout(1500);await jump(p,1400);await p.waitForTimeout(1500);assert.notEqual((await where(p)).state,'home',why);assert.equal(await p.locator('.voo canvas').evaluate(e=>(e.getContext('webgl2')||e.getContext('webgl')).isContextLost()),false,why)};
  for(const away of [false,true])for(const path of ['','/servicos']){const p=await start(path,{viewport:{width:1440,height:900}},spy),home=path?'.character3d canvas':'.island-stage canvas';if(away){await jump(p,1400);await p.waitForTimeout(1500)}
   await ext(p,home,'loseContext');await p.waitForTimeout(100);await ext(p,'.voo canvas','loseContext');await p.waitForTimeout(400);await ext(p,home,'restoreContext');await p.waitForTimeout(1500);await flies(p,`casa e voo sem WebGL ${path} ${away}`);await p.context().close();}
  const p=await start('',{viewport:{width:1440,height:900}},spy);await jump(p,1400);await p.waitForTimeout(1500);await ext(p,'.voo canvas','loseContext');await p.waitForFunction(()=>!document.documentElement.dataset.voo,null,{timeout:3000});await p.waitForTimeout(300);await ext(p,'.voo canvas','restoreContext');await p.waitForTimeout(500);await flies(p,'só o voo sem WebGL');await p.context().close();}
 });

 // quem volta já com a página à vista não sente o 3D chegar: nenhum quadro trava
 await section('island arrives without a frozen frame',async()=>{
 {const p=await start('',{},()=>{window.slow=0;const real=window.requestAnimationFrame;window.requestAnimationFrame=run=>real.call(window,t=>{const a=performance.now();run(t);window.slow=Math.max(window.slow,performance.now()-a)})});const ms=await p.evaluate(()=>window.slow);assert.ok(ms<200,`um quadro travou ${Math.round(ms)} ms`);await p.context().close();}
 });

 // abertura com o celular deitado: tudo cabe sem rolar
 await section('loading screen fits a phone on its side',async()=>{
 for(const [width,height] of [[568,320],[667,375],[844,390],[932,430]]){const c=await browser.newContext({locale:'pt-BR',viewport:{width,height}});const p=await c.newPage();await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
  await p.keyboard.press('Tab');
  const boxes=await p.locator('.intro-name, .intro-flyer, .intro-count, #intro button').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]}));
  assert.equal(boxes.length,4);assert.ok(boxes.every(([t,b])=>t>=0&&b<=height),`abertura cortada em ${width}x${height}: ${JSON.stringify(boxes)}`);await c.close();}
 });}


 // a passagem para os jogos: a tela rasga, a página troca sem recarregar, e o caminho de volta só existe para quem veio da pessoal
 const seen=c=>c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}window.trips=0;new MutationObserver(list=>{for(const m of list)if(m.target.classList?.contains('viagem')&&m.oldValue===null&&m.target.dataset.on)window.trips++}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-on'],attributeOldValue:true})});
 const arrived=(p,path)=>p.waitForFunction(path=>location.pathname+location.hash===path&&!document.querySelector('.viagem').dataset.on,path,{timeout:12000});
 const place=p=>p.evaluate(()=>({area:document.documentElement.dataset.area||'pessoal',reality:document.documentElement.dataset.reality,focus:document.activeElement.id||document.activeElement.tagName,trips:window.trips,same:window.same===1}));
 await section('space trip: tears open, lands on the games, comes back, each shard goes to its map',async()=>{
  for(const opts of [{viewport:{width:1280,height:800}},{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]){const c=await browser.newContext({locale:'pt-BR',...opts});await seen(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base);await hydrated(p);await p.evaluate(()=>{window.same=1});assert.equal((await place(p)).area,'pessoal');
   await p.getByRole('link',{name:'Ver os mapas'}).scrollIntoViewIfNeeded();await p.waitForTimeout(400);await p.getByRole('link',{name:'Ver os mapas'}).click();await p.locator('.viagem[data-on="dobra"]').waitFor({timeout:4000});
   assert.ok(await p.evaluate(()=>Boolean(document.elementFromPoint(innerWidth/2,innerHeight/2).closest('.viagem'))),'o espaço não cobre a tela');
   await arrived(p,'/servicos');assert.deepEqual(await place(p),{area:'jogos',reality:'vazio',focus:'H1',trips:1,same:true});assert.equal(await p.evaluate(()=>scrollY),0);assert.equal(await p.title(),'Mapas para Roblox | Ezequiel');
   await p.getByRole('link',{name:'Voltar ao portfólio'}).click();await arrived(p,'/');assert.deepEqual(await place(p),{area:'pessoal',reality:'ceu',focus:'titulo',trips:2,same:true});assert.equal(await p.locator('#intro').isVisible(),false,'a abertura voltou');
   // voltar e avançar do navegador trocam de área sem viagem
   await p.goBack();await p.waitForURL(base+'/servicos');await p.waitForFunction(()=>document.documentElement.dataset.area==='jogos');assert.equal((await place(p)).reality,'vazio');
   await p.goForward();await p.waitForURL(base+'/');await p.waitForFunction(()=>!document.documentElement.dataset.area);assert.equal((await place(p)).reality,'ceu');assert.equal((await place(p)).trips,2);
   // o caco leva ao mapa dele
   await p.locator('.portal .shard').first().scrollIntoViewIfNeeded();await p.waitForTimeout(300);await p.locator('.portal .shard').first().click();await arrived(p,'/servicos#mundo-1');assert.equal((await place(p)).focus,'mundo-1');
   assert.ok(await p.locator('#mundo-1').evaluate(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight*.6&&r.bottom>0}),'o mapa ficou fora da vista');await c.close();}
 });
 await section('space trip: Esc hurries it, ctrl-click, still scenes and no WebGL go without it',async()=>{
  const enter=async(opts={},init)=>{const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800},...opts});await seen(c);if(init)await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await hydrated(p);const go=p.getByRole('link',{name:'Ver os mapas'});await go.scrollIntoViewIfNeeded();await p.waitForTimeout(300);return [p,go]};
  {const [p,go]=await enter();const [tab]=await Promise.all([p.context().waitForEvent('page'),go.click({modifiers:['Control']})]);await tab.waitForURL(base+'/servicos');await p.waitForTimeout(500);assert.equal(p.url(),base+'/');assert.equal((await place(p)).trips,0);
   await go.click();await p.waitForTimeout(350);const t=Date.now();await p.keyboard.press('Escape');await arrived(p,'/servicos');const ms=Date.now()-t;assert.ok(ms<2600,'Esc não apressa: '+ms+' ms');await p.context().close();}
  for(const [opts,init] of [[{still:true}],[{},()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:get.call(this,type,...rest)};if('OffscreenCanvas' in window){const off=OffscreenCanvas.prototype.getContext;OffscreenCanvas.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:off.call(this,type,...rest)}}delete HTMLCanvasElement.prototype.transferControlToOffscreen}]]){
   const [p,go]=await enter(opts,init);await go.click();await p.waitForURL(base+'/servicos',{timeout:12000});await p.waitForFunction(()=>document.documentElement.dataset.area==='jogos'&&!document.querySelector('.viagem').dataset.on,null,{timeout:12000});if(opts.still)assert.equal((await place(p)).trips,0,'cena parada viajou');await p.context().close();}
 });

 // quem troca de aba no meio da viagem e volta tarde encontra a página pronta, sem carregar tudo de novo
 await section('space trip: a tab left behind mid-trip lands without reloading',async()=>{
  const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800}});await seen(c);
  await c.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window),now=performance.now.bind(performance);let away=false,ahead=0,queue=[];performance.now=()=>now()+ahead;
   window.requestAnimationFrame=run=>away?queue.push(run):raf(()=>run(performance.now()));window.leaveTab=()=>{away=true};window.backAfter=ms=>{ahead+=ms;away=false;raf(()=>{const waiting=queue;queue=[];for(const run of waiting)run(performance.now())})}});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await hydrated(p);const go=p.getByRole('link',{name:'Ver os mapas'});await go.scrollIntoViewIfNeeded();await p.waitForTimeout(300);
  await p.evaluate(()=>{window.kept=true});await p.evaluate(()=>{const layer=document.querySelector('.viagem');new MutationObserver((_,o)=>{if(layer.dataset.on==='dobra'){o.disconnect();window.leaveTab()}}).observe(layer,{attributes:true})});await go.click();await p.waitForURL(base+'/servicos');await p.waitForTimeout(2600);await p.evaluate(()=>window.backAfter(10000));await arrived(p,'/servicos');await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>window.kept),true,'a página recarregou');assert.equal((await place(p)).focus,'H1');await c.close();
 });

 // no endereço só dos jogos não existe a página pessoal: nem página, nem prévia, nem dado, nem link
 await section('two areas: the games address has nothing personal',async()=>{const at=port+2,home=`http://localhost:${at}`,games=`http://jogos.localhost:${at}`,two=serve(at,{PORTFOLIO_FIXTURE_FILE:fixture,GAMES_HOST:`jogos.localhost:${at}`},'localhost');process.on('exit',()=>two.kill());await ready(home);
  const personal=/Pothin|ezequielbrfilho|ezequiel-filho|linkedin|github|Vero|Power Automate|OBMEP|estágio|currículo|portfólio|\/\/localhost|vercel\.app/i;
  const c=await browser.newContext({locale:'pt-BR'}),p=await c.newPage(),bodies=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(['script','document','fetch','stylesheet'].includes(r.request().resourceType()))bodies.push(r.text().catch(()=>'').then(body=>[r.url(),body]))});
  for(const [path,status] of [['/',200],['/servicos',200],['/dev',404],['/curriculo',404],['/servicos/nada',404]]){const r=await p.goto(games+path);assert.equal(r.status(),status,path);if(status===200)await hydrated(p);await p.waitForLoadState('networkidle');
   if(status===200){assert.equal(p.url(),games+'/');assert.equal(await p.title(),'Mapas para Roblox | Ezequiel');assert.equal(await p.locator('.topbar-back').count(),0)}
   assert.ok(!personal.test(await p.locator('body').innerText()),path);for(const href of await p.locator('a[href]').evaluateAll(l=>l.map(a=>a.getAttribute('href'))))assert.ok(/^(#|\/$|\/servicos|https:\/\/(discord\.com|www\.roblox\.com)\/)/.test(href),`${path}: link para ${href}`);}
  for(const [url,body] of await Promise.all(bodies)){const hit=body.match(/Pothin|ezequielbrfilho|ezequiel-filho|OBMEP|Vero Internet/);assert.equal(hit&&hit[0],null,url)}
  // a prévia do currículo tem endereço próprio, que aqui não abre
  await page.goto(home);const card=new URL(await page.locator('meta[property="og:image"]').getAttribute('content')).pathname;assert.equal((await c.request.get(home+card)).status(),200);assert.equal((await c.request.get(games+card)).status(),404,'prévia do currículo no endereço dos jogos');
  for(const host of [home,games])assert.equal((await c.request.get(`${host}/_next/image?url=${encodeURIComponent(card)}&w=640&q=75`)).status(),400,'prévia do currículo pelo redimensionador');
  for(const [path,status] of [['/api/admin/session',404],['/art/zefim.webp',200]])assert.equal((await c.request.get(games+path)).status(),status,path);
  // quem chega direto pelo endereço pessoal segue para o dos jogos; quem vem da página pessoal continua onde está
  const direct=await fetch(home+'/servicos',{redirect:'manual'});assert.equal(direct.status,307);assert.equal(direct.headers.get('location'),`https://jogos.localhost:${at}/`);
  assert.equal((await fetch(home+'/servicos',{redirect:'manual',headers:{'sec-fetch-site':'same-origin'}})).status,200);await c.close();two.kill();
 });

 // o endereço dos mapas publicado é outro projeto, sem banco: tudo o que é público vem do site principal, e a página não diz de onde
 await section('two areas: the maps address borrows the public data',async()=>{const at=port+3,from=port+4,maps=`http://jogos.localhost:${at}`,asked=[];let down=false;
  const review={id:'1',rating:5,title:'Mapa da vila',description:'Entregou no prazo.',display_name:'Ana',identity_type:'discord',created_at:'2026-01-10T00:00:00Z'};
  const main=require('node:http').createServer((q,r)=>{asked.push(q.method+' '+q.url);if(down)return q.socket.destroy();q.resume();q.on('end',()=>{const json={'/api/content':{content,source:'saved'},'/api/reviews':q.method==='POST'?{ok:true,pending:true}:{configured:true,reviews:[review],average:5,count:1},'/api/visit':{visits:1234,configured:true}}[q.url];r.writeHead(json?200:404,{'Content-Type':'application/json'});r.end(JSON.stringify(json??{}))})});
  await new Promise(done=>main.listen(from,'localhost',done));
  const alone=serve(at,{GAMES_HOST:`jogos.localhost:${at}`,HOME_ORIGIN:`http://localhost:${from}`,PORTFOLIO_FIXTURE_FILE:''},'localhost');process.on('exit',()=>alone.kill());await ready(`http://localhost:${at}`);
  const c=await plainContext({locale:'pt-BR'}),p=await c.newPage(),bodies=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(['script','document','fetch','stylesheet'].includes(r.request().resourceType()))bodies.push(r.text().catch(()=>'').then(body=>[r.url(),body]))});
  await p.goto(maps);await hydrated(p);assert.ok((await p.locator('#mundos h3').allInnerTexts()).includes('Build a Bunker'));assert.equal(await p.locator('.price').count(),4);
  await p.getByRole('heading',{name:'Mapa da vila'}).waitFor();await p.getByText('1.234 visitas',{exact:true}).waitFor();
  await p.getByText('Deixar uma avaliação').click();await p.getByLabel('Nick / nome').fill('Bia');await p.getByLabel('5/5').click();await p.getByLabel('Título do projeto').fill('Lobby');await p.locator('.reviewForm textarea').fill('Ficou bom.');await p.getByRole('button',{name:'Enviar para aprovação'}).click();await p.getByText('aguardando aprovação').waitFor();
  assert.deepEqual([...new Set(asked)].sort(),['GET /api/content','GET /api/reviews','POST /api/reviews','POST /api/visit']);
  for(const [url,body] of await Promise.all(bodies))assert.ok(!body.includes(`localhost:${from}`),url+' diz de onde vêm os dados');
  const before=asked.length;assert.equal((await c.request.post(maps+'/api/visit',{headers:{Origin:'https://attacker.example'}})).status(),403);assert.equal(asked.length,before);
  // com o site principal fora do ar, os mapas já vistos continuam na página
  down=true;await p.reload();await hydrated(p);assert.equal(await p.locator('.price').count(),4);await c.close();alone.kill();main.closeAllConnections();main.close();
 });

 // foto que não vem: tenta a inteira e, se nem ela abrir, só o caco dela sai da volta
 await section('orbit: Enter opens a map even after a drag',async()=>{
  const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800}}),p=await c.newPage();await p.goto(base+'/servicos');await hydrated(p);const link=p.locator('.orbit li a').first(),box=await p.locator('.orbit').boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.86;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+160,y,{steps:8});await p.mouse.up();assert.equal(new URL(p.url()).hash,'','o arrasto abriu um mapa');
  await link.focus();await p.keyboard.press('Enter');await p.waitForFunction(h=>location.hash===h,new URL(await link.getAttribute('href'),base).hash,{timeout:3000});await c.close();
 });
 await section('orbit: a photo that fails falls back, then leaves alone',async()=>{
  const c=await browser.newContext({locale:'pt-BR'}),p=await c.newPage();await p.goto(base+'/servicos');await hydrated(p);const shard=p.locator('.orbit li').first();assert.ok(await shard.isVisible());
  await p.evaluate(()=>{const photo=document.querySelector('.orbit img');photo.dataset.whole='/art/zefim.webp';photo.srcset='/nao-existe.webp 300w'});await p.waitForFunction(()=>{const photo=document.querySelector('.orbit img');return photo.currentSrc.endsWith('/art/zefim.webp')&&photo.naturalWidth>0},null,{timeout:4000});assert.ok(await shard.isVisible());
  await p.route('**/projects/**',r=>r.abort());await p.reload();await hydrated(p);await shard.waitFor({state:'hidden',timeout:4000});assert.ok(await p.locator('.character3d').isVisible());await c.close();
 });

 // === novas seções do site entram acima desta linha ===

 // painel /dev continua funcionando
 await section('admin blocks fallback edits, recovers, preserves visit counter',async()=>{
 const dev=await ctx.newPage();dev.on('pageerror',e=>errors.push(e.message));
 let adminFails=true,statsWrites=0;
 await dev.route('**/api/admin/session',r=>r.fulfill({json:{authenticated:true}}));
 await dev.route('**/api/admin/content',r=>r.request().method()==='POST'?r.fulfill({json:{ok:true}}):r.fulfill(adminFails?{status:503,json:{error:'offline'}}:{json:{content}}));
 await dev.route('**/api/admin/stats',r=>{if(r.request().method()==='POST')statsWrites++;return r.fulfill({json:{visits:123,configured:true}})});
 await dev.route('**/api/admin/reviews',r=>r.fulfill({json:{reviews:[],approvedCount:0}}));
 await dev.goto(base+'/dev');await dev.getByRole('heading',{name:'Configurações indisponíveis'}).waitFor();
 assert.equal(await dev.getByRole('button',{name:'Salvar tudo'}).count(),0);
 adminFails=false;await dev.getByRole('button',{name:'Tentar novamente'}).click();await dev.getByText('Não aparece mais no site').first().waitFor();
 await dev.getByRole('button',{name:'Salvar tudo'}).waitFor();await dev.getByRole('button',{name:'Salvar tudo'}).click();
 await dev.getByText('Configurações salvas. As próximas aberturas',{exact:false}).waitFor();assert.equal(statsWrites,0);
 });

 if(errors.length){failed.push('erros nas páginas');console.error(errors)}
 await browser.close();server.kill();if(failed.length)console.error('FALHOU: '+failed.join(' | '));process.exit(failed.length?1:0);
})().catch(e=>{console.error(e);server.kill();process.exit(1)});
