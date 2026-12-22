const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'..'),port=Number(process.env.BROWSER_PORT||3101),base=`http://127.0.0.1:${port}`;
const fixture=path.join(root,'tests/fixtures/content.json');
function serve(port,extra){return require('node:child_process').spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:root,stdio:'ignore',env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',SUPABASE_SECRET_KEY:'',...extra}});}
const content=JSON.parse(fs.readFileSync(fixture,'utf8'));
const hydrated=p=>p.locator('html[data-hydrated]').waitFor();
const framesOf=p=>p.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));
const island=p=>p.locator('.island3d[data-state="ready"]').waitFor({timeout:20000});
// Relógio do aparelho ao meio-dia (a realidade depende da hora); `hour` muda, `setHour` avança até a hora com a página aberta. `still` para as cenas.
const arrange=({hour,still})=>{
 const Real=Date;let shift=0;const setHour=h=>{const now=Real.now()+shift,d=new Real(now);d.setHours(h,0,0,0);if(shift&&d<now)d.setDate(d.getDate()+1);shift=d-Real.now()};
 window.Date=class extends Real{constructor(...a){if(a.length)super(...a);else super(Real.now()+shift)}static now(){return Real.now()+shift}};
 window.setHour=setHour;setHour(hour);
 if(!still)return;const mark=()=>{if(document.documentElement)document.documentElement.dataset.still='1';return document.documentElement};
 if(!mark())new MutationObserver((_,o)=>{if(mark())o.disconnect()}).observe(document,{childList:true});
};
const pick=reality=>({name:'reality-pick',value:reality+'.99999999999999',url:base});
async function ready(url){for(let i=0;i<80;i++){try{await fetch(url);return}catch{await new Promise(r=>setTimeout(r,250))}}}
const server=serve(port,{PORTFOLIO_FIXTURE_FILE:fixture});process.on('exit',()=>server.kill());
(async()=>{
 await ready(base);
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined});
 const plainContext=browser.newContext.bind(browser);
 browser.newContext=async({hour=12,still=false,...options}={})=>{const c=await plainContext(options);await c.addInitScript(arrange,{hour,still});return c};

 // cabeçalhos de segurança e APIs protegidas
 const response=await fetch(base);
 assert.equal(response.headers.get('x-frame-options'),'DENY');
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');
 assert.ok(response.headers.get('content-security-policy').includes("object-src 'none'"));
 assert.ok(!response.headers.get('content-security-policy').includes('unsafe-eval'));
 assert.equal((await fetch(base+'/api/admin/content')).status,401);
 assert.equal((await fetch(base+'/api/admin/content',{method:'POST',headers:{Origin:'https://attacker.example','Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await fetch(base+'/api/visit',{method:'POST',headers:{Origin:'https://attacker.example'}})).status,403);
 console.log('PASS security headers, unauthorized admin read, cross-site write rejection');

 const ctx=await browser.newContext({locale:'pt-BR'});await ctx.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));

 // idioma
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
 assert.equal(await page.locator('#titulo').innerText(),'Ezequiel Brasil Pothin Filho');
 await page.getByRole('button',{name:'EN',exact:true}).click();await page.locator('html[lang="en"]').waitFor();
 await page.getByRole('button',{name:'PT',exact:true}).click();await page.locator('html[lang="pt-BR"]').waitFor();
 console.log('PASS language switch');

 // realidades: seletor e personagens 3D
 const settled=(p,v)=>p.waitForFunction(v=>document.documentElement.dataset.reality===v&&!('switching' in document.documentElement.dataset),v);
 await page.getByRole('radio',{name:'Vazio'}).click();await settled(page,'vazio');
 await page.reload();await hydrated(page);await settled(page,'vazio');
 await page.getByRole('radio',{name:'Céu'}).click();await settled(page,'ceu');
 await island(page);
 assert.equal(await page.locator('.island-stage canvas').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
 const poke=page.getByRole('button',{name:'Cutucar o Risco'});
 await poke.click();await settled(page,'vazio');await poke.press('Enter');await settled(page,'planta');await poke.click();await settled(page,'ceu');
 await page.getByRole('button',{name:'Chamar o Zefim'}).click();
 await page.getByLabel('Abrir a fenda').fill('90');assert.equal(await page.getByLabel('Abrir a fenda').inputValue(),'90');
 const frames=()=>page.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));
 const f0=await frames();await page.waitForTimeout(600);assert.ok(await frames()>f0+3,'3D parado com movimento ligado');
 await page.setViewportSize({width:320,height:700});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem lateral em 320px');
 await page.setViewportSize({width:1280,height:720});
 {const c=await browser.newContext({locale:'pt-BR',still:true});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await hydrated(p);await island(p);
 const count=()=>p.locator('.island-stage canvas').evaluate(e=>Number(e.dataset.frames||0));await p.waitForTimeout(500);const a=await count();await p.waitForTimeout(600);assert.equal(await count(),a,'cena parada se mexe');
 await p.getByLabel('Abrir a fenda').fill('80');await p.waitForTimeout(200);assert.ok(await count()>a,'parado não redesenha ao abrir a fenda');await c.close();}
 {const c=await browser.newContext({locale:'pt-BR'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:get.call(this,type,...rest)}});const p=await c.newPage();await p.goto(base);await hydrated(p);
 await p.locator('.island3d[data-state="fallback"]').waitFor();assert.ok(await p.locator('.island-art .poster-ceu').evaluate(e=>e.complete&&e.naturalWidth>0),'sem WebGL a imagem some');await c.close();}
 const blocked=await browser.newContext({locale:'pt-BR'});await blocked.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new Error('blocked')}});Object.defineProperty(document,'cookie',{get:()=>'',set(){throw new Error('blocked')}})});
 const bp=await blocked.newPage();const be=[];bp.on('pageerror',e=>be.push(e.message));await bp.goto(base);await hydrated(bp);await bp.getByRole('radio',{name:'Planta'}).click();await settled(bp,'planta');await bp.goto(base+'/servicos');await hydrated(bp);await bp.getByLabel('Adicionar ao pedido').first().check();assert.deepEqual(be,[]);await blocked.close();
 console.log('PASS realities, 3D island, still scenes for tests, no WebGL, 320px, blocked storage');

 // provas, projetos, contato
 await page.goto(base);await hydrated(page);
 for(const [v,l] of [['3,6 mi','Build a Bunker'],['16','vendedores'],['2º','Power Automate'],['Bronze','OBMEP']])await page.locator('.proof',{hasText:v}).filter({hasText:l}).waitFor();
 assert.equal(await page.locator('.featured').count(),3);
 assert.equal(await page.locator('#contato a[href^="mailto:"]').first().getAttribute('href'),'mailto:ezequielbrfilho@hotmail.com');
 const html=await page.content();for(const bad of ['YOUR NAME','antigo@example.com','discord.com','Dono de Teste'])assert.ok(!html.includes(bad),bad);
 for(const [width,height] of [[1366,768],[390,844]]){await page.setViewportSize({width,height});await page.goto(base);
  for(const el of [page.locator('#titulo'),page.locator('.tagline'),page.getByRole('link',{name:'Ver projetos'}),page.getByRole('link',{name:'Falar comigo'})]){const b=await el.boundingBox();assert.ok(b.y+b.height<=height,`dobra ${width}`);}
  const last=await page.locator('.proof').last().boundingBox();assert.ok(last.y+last.height<=height*2,`provas ${width}`);}
 await page.setViewportSize({width:1280,height:720});
 const nojs=await (await browser.newContext({javaScriptEnabled:false,locale:'pt-BR'})).newPage();await nojs.goto(base);assert.equal(await nojs.locator('.proof').count(),4);await nojs.context().close();
 await page.goto(base);await hydrated(page);await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Ir para os projetos');
 console.log('PASS proofs, projects, contact, fold, no-JS, skip link');

 // galeria e falha do banco
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('#mundos,#precos').count(),0);assert.equal(await page.getByRole('link',{name:'Entrar na área de jogos'}).getAttribute('href'),'/servicos');
 await page.goto(base+'/servicos');await hydrated(page);
 assert.deepEqual(await page.locator('#mundos h3').allInnerTexts(),['Ilha para um cliente (2024)','Salão com escadaria','Disaster Map','Build a Bunker  — 27/07/2025','99 noites na Lua — 31/07/2025','2022','Menu Inicial'].map(s=>s.replace(/\s+/g,' ')));
 assert.ok(!(await page.content()).includes('Descreva este projeto.'));
 {const own=page.locator('#mundos .world');assert.match(await own.nth(0).innerText(),/Feita em dois dias\./);assert.match(await own.nth(1).innerText(),/Parte do meu jogo\./);assert.ok(!/R\$/.test(await page.locator('#mundos').innerText()),'preço na galeria');
 for(let i=0;i<2;i++){await own.nth(i).scrollIntoViewIfNeeded();await page.waitForFunction(i=>document.querySelectorAll('#mundos .world img')[i].naturalWidth>1000,i);}}
 assert.equal(await page.locator('#jogos').count(),0);assert.equal(await page.locator('#mais').count(),1);
 const empty=serve(port+1,{PORTFOLIO_FIXTURE_FILE:''});process.on('exit',()=>empty.kill());await ready(`http://127.0.0.1:${port+1}`);
 await page.goto(`http://127.0.0.1:${port+1}`);await page.getByText('Os projetos não carregaram agora.').waitFor();
 await page.getByRole('button',{name:'Tentar novamente'}).waitFor();assert.equal(await page.locator('.proof').count(),4);
 assert.equal(await page.locator('.featured').count(),3);
 for(const bad of ['Lobby Futurista','YOUR NAME'])assert.ok(!(await page.content()).includes(bad),bad);empty.kill();
 console.log('PASS gallery, extra media, games hidden, database failure');

 // tela de carregamento
 const open=async(url=base,opts={})=>{const c=await browser.newContext({locale:'pt-BR',...opts});await c.addInitScript(()=>{window.audioCount=0;const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();window.audioCount++}}});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);return p;};
 let p=await open();await p.locator('#intro[data-ready]').waitFor();await p.getByRole('button',{name:'Pular'}).click();await p.locator('#intro').waitFor({state:'hidden',timeout:1200});
 assert.equal(await p.evaluate(()=>document.activeElement.id),'titulo');assert.equal(await p.evaluate(()=>window.audioCount),0);
 await p.reload();assert.equal(await p.locator('#intro').isVisible(),false);await p.context().close();
 p=await open();await p.locator('#intro[data-ready]').waitFor();await p.keyboard.press('Escape');await p.locator('#intro').waitFor({state:'hidden',timeout:1200});await p.context().close();
 p=await open();await p.locator('#intro').waitFor();await p.locator('#intro').waitFor({state:'hidden',timeout:4500});await p.context().close();
 p=await open();await p.locator('#intro[data-ready]').waitFor();await p.getByRole('button',{name:'Entrar com som'}).click();await p.locator('#intro').waitFor({state:'hidden',timeout:1200});
 assert.equal(await p.evaluate(()=>window.audioCount),1);assert.equal(await p.getByRole('button',{name:'Som',exact:true}).getAttribute('aria-pressed'),'true');await p.context().close();
 p=await open(base+'/#contato');assert.equal(await p.locator('#intro').isVisible(),false);await p.context().close();
 // quem pede menos movimento no aparelho recebe a mesma abertura, sem botão de movimento
 p=await open(base,{reducedMotion:'reduce'});await p.locator('#intro[data-ready]').waitFor();assert.equal(await p.locator('html').getAttribute('data-intro'),'play');
 assert.equal(await p.locator('.intro-flyer').evaluate(e=>getComputedStyle(e).animationName),'intro-hover');assert.equal(await p.getByRole('button',{name:/movimento/i}).count(),0);
 await p.locator('#intro').waitFor({state:'hidden',timeout:4500});await p.context().close();
 console.log('PASS loading screen: skip, esc, auto, sound, same for reduced motion, not on hash');

 // som
 p=await open(base+'/#titulo');await hydrated(p);const sound=p.getByRole('button',{name:'Som',exact:true});
 assert.equal(await sound.getAttribute('aria-pressed'),'false');assert.equal(await p.evaluate(()=>window.audioCount),0);
 await sound.click();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.evaluate(()=>window.audioCount),1);
 await p.getByRole('radio',{name:'Vazio'}).check();await p.getByRole('button',{name:'Cutucar o Risco'}).click();await p.getByRole('button',{name:'Chamar o Zefim'}).click();assert.equal(await p.evaluate(()=>window.audioCount),1);
 // a escolha vale depois de recarregar; o áudio só volta no primeiro gesto
 await p.reload();await hydrated(p);assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.evaluate(()=>window.audioCount),0);
 await p.mouse.click(5,400);assert.equal(await p.evaluate(()=>window.audioCount),1);assert.equal(await sound.getAttribute('aria-pressed'),'true');
 await sound.click();await p.reload();await hydrated(p);assert.equal(await sound.getAttribute('aria-pressed'),'false');
 await p.context().close();
 console.log('PASS sound off by default, one audio context, choice kept');

 // interação na ilha
 await page.goto(base);await hydrated(page);await island(page);
 for(const [name,href] of [[/Build a Bunker/,'#projetos'],[/Onde trabalhei/,'#experiencia'],[/Fale comigo/,'#contato']])assert.equal(await page.locator('.island-stage').getByRole('link',{name}).getAttribute('href'),href);
 await page.locator('.island-stage').getByRole('link',{name:/Onde trabalhei/}).click();await page.waitForURL(/#experiencia$/);
 console.log('PASS island pins');

 // serviços: página separada, só Roblox, sem dado pessoal
 {const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const scripts=[];
 p.on('response',r=>{if(r.request().resourceType()==='script')scripts.push(r.text().catch(()=>''))});
 await p.route('**/api/reviews',r=>r.request().method()==='POST'?r.fulfill({json:{ok:true}}):r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));
 await p.goto(base+'/servicos');await hydrated(p);await p.waitForLoadState('networkidle');
 assert.equal(await p.title(),'Mapas para Roblox | Ezequiel');assert.equal(await p.locator('h1').innerText(),'Mapas para Roblox');
 const personal=/Pothin|ezequielbrfilho|linkedin|Vero Internet|Power Automate|OBMEP|Brasil/i;
 const html=await p.content();assert.ok(!personal.test(html),'html '+(html.match(personal)||[])[0]);
 for(const body of await Promise.all(scripts))assert.ok(!/Pothin|ezequielbrfilho|ezequiel-filho/.test(body),'dado pessoal no JavaScript');
 assert.equal(await p.locator('a[href="/"], a[href^="/#"]').count(),0);assert.equal(await p.locator('#intro').count(),0);
 for(const name of ['Mapas pequenos.','Mapas médios.','Mapas grandes','Sistemas'])await p.getByRole('heading',{name,exact:true}).waitFor();
 assert.equal(await p.locator('a[href^="https://discord.com/"]').count(),1);assert.equal(await p.locator('.reviewScore').count(),0);
 await p.locator('.reviewDisclosure > summary').click();
 await p.getByLabel('Nick / nome').fill('Teste');await p.getByRole('button',{name:'4/5'}).click();
 await p.locator('.reviewForm input[maxlength="90"]').fill('Mapa');await p.locator('.reviewForm textarea').fill('Bom trabalho');
 await p.locator('.reviewSubmit').click();await p.locator('.reviewNotice.success').waitFor();
 await p.setViewportSize({width:320,height:700});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=320),'sem rolagem lateral');
 await p.setViewportSize({width:1280,height:800});
 await p.getByLabel('Adicionar ao pedido').nth(0).check();await p.getByLabel('Adicionar ao pedido').nth(2).check();
 assert.match(await p.locator('.builder-total').innerText(),/a partir de R\$ 330$/);
 await p.reload();await hydrated(p);await p.locator('.builder-total strong').waitFor();assert.equal(await p.locator('.price.chosen').count(),2);
 await p.locator('.maquette').scrollIntoViewIfNeeded();await p.locator('.maquette[data-state="ready"]').waitFor({timeout:20000});
 await c.grantPermissions(['clipboard-read','clipboard-write']);await p.getByRole('button',{name:'Copiar pedido'}).click();await p.getByText('Pedido copiado.').waitFor();
 assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/Mapas pequenos.*Estimativa/);
 await c.close();console.log('PASS services page: separate, no personal data, package builder, discord, review form');}

 // maquetes: cada pacote e cada estilo monta, de dia e de noite, sem erro
 for(const hour of [12,22]){const c=await browser.newContext({locale:'pt-BR',hour,still:true});const p=await c.newPage();const bad=[];p.on('pageerror',e=>bad.push(e.message));p.on('console',m=>{if(m.type()==='error')bad.push(m.text())});
 await p.goto(base+'/servicos');await hydrated(p);await p.locator('.maquette').scrollIntoViewIfNeeded();await p.locator('.maquette[data-state="ready"]').waitFor({timeout:20000});
 const seen=new Set();let total=0;for(let i=0;i<await p.getByRole('button',{name:'Ver maquete'}).count();i++){await p.getByRole('button',{name:'Ver maquete'}).nth(i).click();
  const styles=p.locator('.builder-styles button');for(let j=0;j<Math.max(1,await styles.count());j++){if(await styles.count())await styles.nth(j).click();await p.waitForTimeout(500);
  seen.add((await p.locator('.maquette canvas').screenshot()).toString('base64'));total++;}}
 assert.deepEqual(bad,[]);assert.equal(seen.size,total,'duas maquetes iguais');await c.close();}
 console.log('PASS every package and map style builds its own model, day and night');

 // marca, título e prévia
 await page.goto(base);await hydrated(page);assert.equal(await page.title(),'Ezequiel Brasil Pothin Filho: mapas, sistemas e automações');
 assert.ok((await page.locator('link[rel="icon"]').first().getAttribute('href')).includes('favicon.svg'));
 const og=new URL(await page.locator('meta[property="og:image"]').getAttribute('content'));
 const img=await fetch(base+og.pathname+og.search);assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/png');
 console.log('PASS title, favicon, share image');

 // acessibilidade e peso
 const {default:AxeBuilder}=require('@axe-core/playwright');
 await page.evaluate(()=>sessionStorage.setItem('intro-seen','1'));
 for(const r of ['ceu','vazio','planta'])for(const url of ['/','/servicos']){
  await ctx.addCookies([pick(r)]);await page.goto(base+url);await hydrated(page);await page.waitForLoadState('networkidle');
  assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(v=>v.id+' '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')),[],`${r} ${url}`);}
 await ctx.addCookies([pick('ceu')]);await page.goto(base);await hydrated(page);
 assert.ok(await page.locator('.island-stage').evaluate(e=>e.outerHTML.length)<=150000);
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Ir para os projetos');
 // zoom de 200% (metade da largura em pixels CSS) sem rolagem lateral
 await page.setViewportSize({width:640,height:360});
 for(const url of ['/','/servicos']){await page.goto(base+url);await hydrated(page);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=640),'rolagem lateral '+url);}
 await page.setViewportSize({width:1280,height:720});
 console.log('PASS axe in 3 realities, scene weight, keyboard start, 200% zoom');

 // revisão final: conteúdo incompleto, prévia de /servicos, atalhos no toque, movimento e foco
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('h2,h3').evaluateAll(list=>list.filter(e=>!e.textContent.trim()).length),0,'título vazio');
 assert.equal(await page.locator('.imageTrigger').evaluateAll(list=>list.filter(e=>/:\s*$/.test(e.getAttribute('aria-label'))||!e.querySelector('img').alt.trim()).length),0,'imagem sem nome');
 await page.goto(base+'/servicos');
 const card=new URL(await page.locator('meta[property="og:image"]').getAttribute('content'));
 const cardImage=await fetch(base+card.pathname+card.search);assert.equal(cardImage.headers.get('content-type'),'image/png');
 {const c=await browser.newContext({locale:'pt-BR',viewport:{width:390,height:844},hasTouch:true,isMobile:true});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});
 const p=await c.newPage();await p.goto(base);await hydrated(p);await island(p);await p.waitForTimeout(600);
 const boxes=await p.locator('.pin-label').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return {shown:getComputedStyle(e).opacity==='1'&&r.width>0,l:r.left,r:r.right,t:r.top,b:r.bottom}}));
 assert.equal(boxes.length,3);assert.ok(boxes.every(b=>b.shown),'atalho sem rótulo no toque');assert.ok(boxes.every(b=>b.l>=0&&b.r<=390),'rótulo fora da tela');
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(boxes[i].r<=boxes[j].l||boxes[j].r<=boxes[i].l||boxes[i].b<=boxes[j].t||boxes[j].b<=boxes[i].t,`rótulos ${i} e ${j} sobrepostos`);
 await c.close();}
 {const c=await browser.newContext({locale:'pt-BR',reducedMotion:'reduce'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});await c.addCookies([{name:'motion',value:'off',url:base},{name:'reality',value:'planta',url:base}]);
 const p=await c.newPage();await p.goto(base);await hydrated(p);await island(p);assert.equal(await p.locator('html').getAttribute('data-reality'),'ceu','cookie antigo ainda vale');
 assert.deepEqual((await c.cookies()).map(k=>k.name).filter(n=>n==='motion'||n==='reality'),[]);assert.equal(await p.getByRole('button',{name:/movimento/i}).count(),0);
 const n=await framesOf(p);await p.waitForTimeout(700);assert.ok(await framesOf(p)>n+3,'pedir menos movimento parou a ilha');
 assert.deepEqual(await p.evaluate(()=>[getComputedStyle(document.documentElement).scrollBehavior,getComputedStyle(document.querySelector('.pin-mark')).transitionDuration]),['smooth','0.2s']);await c.close();}
 {const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
 await p.evaluate(()=>{document.getElementById('intro').style.visibility='hidden';document.querySelector('.hero-actions a').focus()});await p.keyboard.press('Escape');await p.waitForTimeout(700);
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Ver projetos','intro terminada ainda rouba o foco');await c.close();}
 console.log('PASS review fixes: blank titles, services card, touch pins, motion for everyone, late intro');

 // verificação: vídeo dentro do cartão, atalho acima do puxador
 {const fails=[];
 const fresh=async(opts,path='')=>{const c=await browser.newContext({locale:'pt-BR',...opts});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();await p.goto(base+path);await hydrated(p);return p;};
 for(const width of [320,1040]){const p=await fresh({viewport:{width,height:844}},'/servicos');
 const spill=await p.locator('.videoFacade').evaluateAll(list=>list.filter(e=>e.getBoundingClientRect().right>e.closest('.videoPlayer').getBoundingClientRect().right+0.5).length);
 if(spill)fails.push(`vídeo sai do cartão em ${width}px`);await p.context().close();}
 {const p=await fresh({viewport:{width:320,height:700},hasTouch:true,isMobile:true});await island(p);await p.locator('.island-stage').scrollIntoViewIfNeeded();
 const covered=await p.locator('.pin-label').evaluateAll(list=>list.filter(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.right-8,r.top+3);return !hit||!hit.closest('.pin')}).length);
 if(covered)fails.push('puxador cobre o nome de um atalho');await p.context().close();}
 assert.deepEqual(fails,[]);console.log('PASS verification fixes: video frame, touch pin over handle');}

 // achados da revisão: abertura, ilha, abertura da fenda, maquete no celular
 {const fails=[];const open=async(opts={},seen=true)=>{const c=await browser.newContext({locale:'pt-BR',...opts});if(seen)await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});return c.newPage()};
 let p=await open({},false);await p.goto(base);await p.locator('#intro[data-ready]').waitFor();await p.getByRole('button',{name:'Pular'}).focus();await p.waitForTimeout(4500);
 if(!await p.locator('#intro').isVisible())fails.push('abertura fecha com o foco do teclado dentro dela');
 else{await island(p);const [drawn,width]=await p.locator('.island-stage canvas').evaluate(e=>[e.dataset.drawn,String(e.width)]);if(drawn!==width)fails.push(`ilha em branco atrás da abertura (${drawn} de ${width})`);}
 await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);await p.getByLabel('Abrir a fenda').fill('80');await p.mouse.wheel(0,120);await p.waitForTimeout(400);await p.mouse.wheel(0,-120);await p.waitForTimeout(400);
 const opened=await p.locator('.island-stage canvas').evaluate(e=>e.dataset.open);if(opened!=='80'||await p.getByLabel('Abrir a fenda').inputValue()!=='80')fails.push('rolar muda a escolha da fenda: '+opened);await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);await p.evaluate(()=>window.scrollTo(0,500));await p.waitForTimeout(400);
 if(Number(await p.getByLabel('Abrir a fenda').inputValue())<=20)fails.push('o controle não acompanha a abertura pela rolagem');await p.context().close();
 p=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await p.goto(base+'/servicos');await hydrated(p);
 await p.getByRole('button',{name:'Ver maquete'}).nth(3).click();await p.waitForTimeout(900);
 const view=await p.locator('.maquette canvas').boundingBox();if(!view||view.y+view.height<120||view.y>724)fails.push('ver maquete não mostra a maquete no celular');
 await p.getByLabel('Adicionar ao pedido').nth(3).check();await p.getByLabel('Adicionar ao pedido').nth(3).scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 const sum=await p.locator('.builder-total').boundingBox();if(!sum||sum.y>844||sum.y+sum.height<0)fails.push('total fora da tela ao marcar no celular');await p.context().close();
 p=await open();await p.goto(base);await hydrated(p);await island(p);
 const lose=type=>p.locator('.island-stage canvas').evaluate((e,type)=>{window.lost??=(e.getContext('webgl2')||e.getContext('webgl')).getExtension('WEBGL_lose_context');window.lost[type]()},type);
 await lose('loseContext');await p.locator('.island3d[data-state="fallback"]').waitFor({timeout:5000}).catch(()=>fails.push('perder o WebGL deixa a ilha em branco'));
 await lose('restoreContext');await p.locator('.island3d[data-state="ready"]').waitFor({timeout:5000}).catch(()=>fails.push('o WebGL volta e a ilha não'));await p.context().close();
 assert.deepEqual(fails,[]);console.log('PASS review 3D: intro focus and repaint, rift slider, mobile builder, context loss');}

 // no celular, o resumo preso embaixo não esconde o que recebe o foco pelo teclado
 {for(const [width,height] of [[320,640],[390,740]]){const c=await browser.newContext({locale:'pt-BR',viewport:{width,height}});const p=await c.newPage();await p.goto(base+'/servicos');await hydrated(p);
 const picks=p.getByLabel('Adicionar ao pedido');await picks.nth(0).check();await picks.nth(3).check();await picks.nth(0).focus();const hidden=[];
 for(let i=0;i<10;i++){await p.keyboard.press('Tab');await p.waitForTimeout(350);const bad=await p.evaluate(()=>{const e=document.activeElement;if(!e.closest('.builder > .prices'))return null;const r=e.getBoundingClientRect(),s=document.querySelector('.builder-summary').getBoundingClientRect();return r.bottom>s.top+2&&r.top<s.bottom?e.textContent.trim()||'caixa':null});if(bad)hidden.push(bad)}
 assert.deepEqual(hidden,[],width+'px');await c.close();}console.log('PASS mobile order summary: keyboard focus stays visible');}

 // noite sozinha: já abre no Vazio, vira com a página aberta e respeita a escolha até a próxima virada
 {const enter=async(options,path='')=>{const c=await browser.newContext({locale:'pt-BR',...options});
 await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};window.seen=[];const look=()=>{const r=document.querySelector('.site h1')&&document.documentElement.dataset.reality;if(r&&window.seen.at(-1)!==r)window.seen.push(r);requestAnimationFrame(look)};look()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+path);await hydrated(p);return p;};
 const chosen=p=>p.locator('.realities input:checked').inputValue();const now=p=>p.locator('html').getAttribute('data-reality');
 const at=(p,h)=>p.evaluate(h=>{window.setHour(h);document.dispatchEvent(new Event('visibilitychange'))},h);
 for(const path of ['','/servicos'])for(const [hour,want] of [[19,'vazio'],[3,'vazio'],[6,'ceu'],[18,'ceu']]){const p=await enter({hour},path);
  await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.seen),[want],`${hour}h ${path}: piscou`);assert.equal(await chosen(p),want);
  assert.ok(!(await p.context().cookies()).some(k=>k.name==='reality-pick'),'a hora virou escolha');await p.context().close();}
 // às 19h anoitece na frente da pessoa; às 6h amanhece
 let p=await enter({hour:18});await at(p,19);await settled(p,'vazio');assert.equal(await chosen(p),'vazio');await at(p,6);await settled(p,'ceu');
 // atualizar a página pelo React (troca de idioma) não desfaz a noite
 await at(p,19);await settled(p,'vazio');await p.getByRole('button',{name:'EN',exact:true}).click();await p.locator('html[lang="en"]').waitFor();assert.equal(await now(p),'vazio');await p.context().close();
 // a escolha sobrevive a recarregar e vence na virada, inclusive a Planta
 p=await enter({hour:20});await p.getByRole('radio',{name:'Planta'}).click();await settled(p,'planta');await p.reload();await hydrated(p);assert.deepEqual(await p.evaluate(()=>window.seen),['planta']);assert.equal(await chosen(p),'planta');
 await at(p,23);await p.waitForTimeout(200);assert.equal(await now(p),'planta');
 const expires=(await p.context().cookies()).find(k=>k.name==='reality-pick').expires-Date.now()/1000;assert.ok(expires>35000&&expires<=36000,'cookie vence em '+expires);await p.context().close();
 p=await enter({hour:12});await p.getByRole('radio',{name:'Planta'}).click();await settled(p,'planta');await at(p,19);await settled(p,'vazio');await p.context().close();
 // quem está escrevendo não é interrompido
 p=await enter({hour:18},'/servicos');await p.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));await p.reload();await hydrated(p);await p.locator('.reviewDisclosure > summary').click();const nick=p.getByLabel('Nick / nome');await nick.fill('Teste');assert.ok(await nick.evaluate(e=>e===document.activeElement));await at(p,19);await p.waitForTimeout(200);assert.equal(await now(p),'ceu');
 await nick.blur();await at(p,19);await settled(p,'vazio');await p.context().close();
 console.log('PASS automatic night: no flash, turn with page open, manual pick until next turn');}

 // descanso: a ilha acalma sem gestos por 12 s e acorda com qualquer gesto; parada, ainda mostra a realidade nova
 for(const [path,where] of [['','.island-stage canvas'],['/servicos','.character3d canvas'],['/servicos','.maquette canvas']]){const c=await browser.newContext({locale:'pt-BR'});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});const p=await c.newPage();await p.goto(base+path);await hydrated(p);await p.locator(where).scrollIntoViewIfNeeded();
 const count=()=>p.locator(where).evaluate(e=>Number(e.dataset.frames||0));await p.waitForFunction(w=>Number(document.querySelector(w).dataset.frames||0)>0,where,{timeout:20000});
 await p.mouse.move(400,300);await p.waitForTimeout(10500);let n=await count();await p.waitForTimeout(400);assert.ok(await count()>n,'descansou cedo demais '+path);
 await p.waitForTimeout(3200);n=await count();await p.waitForTimeout(700);assert.equal(await count(),n,'não descansou '+path);
 await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fenda:reality',{detail:'vazio'})));await p.waitForTimeout(300);const redrawn=await count()-n;assert.ok(redrawn>=1&&redrawn<=3,'quadros na troca: '+redrawn);
 n=await count();await p.mouse.move(420,320);await p.waitForTimeout(600);assert.ok(await count()>n+3,'gesto não acorda '+path);await c.close();}
 console.log('PASS scenes rest after 12 s and wake on any gesture');

 // voo do Zefim: sai da casa, segue, dorme, volta; nunca recebe clique
 {const seen=c=>c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{};window.log=[];for(const n of ['voo','corta','risada','tinido','pirueta'])addEventListener('fenda:'+n,e=>window.log.push(n==='voo'?e.detail.state:'*'+n))});
 const fly=async(path='',opts={})=>{const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800},...opts});await seen(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base+path);await hydrated(p);
  await p.waitForFunction(()=>Number(document.querySelector('.island-stage canvas, .character3d canvas')?.dataset.frames||0)>0,null,{timeout:20000});await p.waitForTimeout(1500);return p;};
 const voo=(p,list,timeout=9000)=>p.waitForFunction(l=>l.includes(document.documentElement.dataset.voo||'home'),list,{timeout});
 const flying=p=>p.locator('.voo canvas').evaluate(e=>getComputedStyle(e).visibility==='visible');
 const frames=p=>p.locator('.voo canvas').evaluate(e=>Number(e.dataset.frames||0));
 for(const path of ['','/servicos']){const p=await fly(path);
  assert.equal(await flying(p),false,'dois Zefins no topo '+path);
  await p.mouse.move(700,400);await p.mouse.wheel(0,1100);await voo(p,['loose','follow']);assert.ok(await flying(p),'saiu e não aparece '+path);
  for(let i=0;i<12;i++){await p.mouse.move(400+i*40,300+i*15);await p.waitForTimeout(60)}
  await voo(p,['follow']);
  // ponteiro parado: pousa, dorme e para de desenhar; qualquer gesto acorda
  await voo(p,['sleep']);await p.waitForTimeout(500);const n=await frames(p);await p.waitForTimeout(700);assert.equal(await frames(p),n,'dormindo e desenhando '+path);assert.ok(await flying(p),'sumiu ao dormir');
  await p.mouse.move(500,420);await p.mouse.move(520,430);await voo(p,['follow']);assert.ok(await frames(p)>n,'gesto não acorda');
  // sobe: volta para a casa
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.mouse.move(600,420);await voo(p,['home']);assert.equal(await flying(p),false,'não voltou '+path);
  const log=await p.evaluate(()=>window.log.filter(x=>x[0]!=='*'));assert.equal(log[0],'loose');assert.ok(log.indexOf('sleep')>log.indexOf('perch'),'dormiu sem pousar: '+log);assert.deepEqual(log.slice(-2),['return','home']);await p.context().close();}
 // dorme à vista: nem atrás do painel que gruda na tela (1280) nem das peças soltas dele (768)
 for(const [width,panel] of [[1280,'.builder-panel'],[768,'.builder-view']]){const p=await fly('/servicos',{viewport:{width,height:1000}});
  await p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();window.scrollTo({top:scrollY+r.bottom-560,behavior:'instant'})},panel);
  for(let i=0;i<14;i++){await p.mouse.move(width*0.7-i*6,470);await p.waitForTimeout(60)}await voo(p,['sleep']);
  assert.ok(await p.evaluate(s=>{const c=document.querySelector('.voo canvas').getBoundingClientRect(),x=c.left+c.width/2,y=c.top+c.height/2;return ![s,'.price'].some(q=>[...document.querySelectorAll(q)].some(e=>{const r=e.getBoundingClientRect();return x>r.left&&x<r.right&&y>r.top&&y<r.bottom}))},panel),`dorme escondido em ${width}px`);await p.context().close();}
 console.log('PASS Zefim flight: leaves home, follows, perches, sleeps without drawing, wakes, returns');

 // camadas de enfeite: nada intercepta clique, com o Zefim solto e à noite
 for(const [path,opts] of [['',{}],['/servicos',{}],['',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]){const p=await fly(path,{...opts,hour:22});const height=await p.evaluate(()=>document.documentElement.scrollHeight);
  for(const at of [0.3,0.6,1]){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),height*at);if(!opts.hasTouch)await p.mouse.move(640,400+at*50);await p.waitForTimeout(900);assert.notEqual(await p.evaluate(()=>document.documentElement.dataset.voo||'home'),'home');
   const hit=await p.evaluate(()=>{const bad=new Set();for(let x=3;x<innerWidth;x+=24)for(let y=3;y<innerHeight;y+=24){const e=document.elementFromPoint(x,y)?.closest('.voo,.risco-edge,.risco-stars');if(e)bad.add(e.className)}return [...bad]});assert.deepEqual(hit,[],'camada na frente do clique');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem lateral com o voo');}
  await p.context().close();}
 {const p=await fly();await p.context().grantPermissions(['clipboard-read','clipboard-write']);await p.locator('#contato').scrollIntoViewIfNeeded();await p.mouse.move(640,400);await voo(p,['follow','perch','sleep']);await p.waitForTimeout(1500);
  await p.locator('.contact .zefim-pousado').click();await p.getByRole('button',{name:'Copiar e-mail'}).click();await p.locator('.risco-grin').waitFor();assert.ok(await p.evaluate(()=>window.log.includes('*risada')),'copiar não faz o Risco rir');await p.context().close();}
 console.log('PASS decorative layers never take clicks, contact Zefim and copy button work under the flight');

 // Risco corta a linha num puxão muito rápido, no máximo uma vez a cada 30 s, e ela se refaz
 {const p=await fly();await p.mouse.move(640,400);await p.mouse.wheel(0,1300);await voo(p,['loose','follow']);
  for(let i=0;i<30;i++){await p.mouse.move(400+(i%12)*30,400);await p.waitForTimeout(50)}await voo(p,['follow']);
  const cuts=()=>p.evaluate(()=>window.log.filter(x=>x==='*corta').length);
  const pull=async()=>{for(let i=0;i<8;i++){await p.mouse.move(i%2?1240:40,i%2?720:90,{steps:3});await p.waitForTimeout(190)}};
  await pull();await p.waitForFunction(()=>window.log.includes('*corta'),null,{timeout:4000});
  await p.waitForFunction(()=>window.log.indexOf('*risada')>window.log.indexOf('*corta'),null,{timeout:3000});
  await p.mouse.move(700,420);await p.waitForTimeout(1500);assert.equal(await p.locator('.voo-resto').getAttribute('d'),'','a linha não se refez');await pull();await p.waitForTimeout(500);assert.equal(await cuts(),1,'corta demais');await p.context().close();}
 // a rolagem rápida parte o Risco da ilha, que se remonta com um tinido
 {const p=await fly();for(let i=0;i<8;i++){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),i%2?0:300);await p.waitForTimeout(30)}
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>window.log.includes('*tinido'),null,{timeout:6000});await p.context().close();}
 console.log('PASS Risco: cuts the light line once per 30 s, shatters and rebuilds on fast scroll');

 // noite automática com o voo: estrelas só de noite e nunca sobre texto
 for(const width of [390,768,1440]){const p=await fly('',{hour:22,viewport:{width,height:850}});assert.equal(await p.locator('html').getAttribute('data-reality'),'vazio');
  for(const y of [0,900,2000]){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(700);
   const over=await p.evaluate(()=>{const r=document.createRange(),texts=[...document.querySelectorAll('.site :is(h1,h2,h3,p,li,a,button)')].map(e=>{r.selectNodeContents(e);return r.getBoundingClientRect()});
    return [...document.querySelectorAll('.risco-stars i:not([data-covered])')].filter(i=>{const s=i.getBoundingClientRect();return texts.some(t=>t.width&&s.right>t.left&&s.left<t.right&&s.bottom>t.top&&s.top<t.bottom)}).length});assert.equal(over,0,`estrela sobre texto em ${width}px, ${y}`);}
  await p.locator('.realities label',{hasText:'Céu'}).click().catch(()=>p.getByRole('radio',{name:'Céu'}).check({force:true}));await settled(p,'ceu');assert.equal(await p.locator('.risco-stars').isVisible(),false,'estrela de dia');await p.context().close();}
 console.log('PASS night opens by itself with stars off the text, day has none');

 // som ligado por toda parte: nenhum erro, um só contexto, volta depois de recarregar
 {const p=await fly('',{hour:18});const noise=[];p.on('console',m=>m.type()==='error'&&noise.push(m.text()));
  await p.evaluate(()=>{window.audioCount=0;const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();window.audioCount++}}});
  await p.getByRole('button',{name:'Som',exact:true}).click();
  for(const r of ['Vazio','Planta','Céu']){await p.getByRole('radio',{name:r}).click();await settled(p,{Vazio:'vazio',Planta:'planta','Céu':'ceu'}[r]);
   await p.evaluate(()=>{const e=(n,detail)=>window.dispatchEvent(new CustomEvent('fenda:'+n,{detail}));for(const state of ['loose','follow','perch','sleep','follow','return','home'])e('voo',{state});for(const n of ['pirueta','corta','tinido','risada','zefim','risco'])e(n);e('rapido',{speed:1});for(let index=0;index<24;index++)e('estrela',{index})});await p.waitForTimeout(500);}
  await p.evaluate(()=>{window.setHour(19);document.dispatchEvent(new Event('visibilitychange'))});await settled(p,'vazio');await p.waitForTimeout(1900);
  assert.equal(await p.getByRole('button',{name:'Som',exact:true}).getAttribute('aria-pressed'),'true','anoiteceu e o som parou');assert.equal(await p.evaluate(()=>window.audioCount),1);
  await p.goto(base+'/servicos');await hydrated(p);assert.equal(await p.getByRole('button',{name:'Som',exact:true}).getAttribute('aria-pressed'),'true');
  await p.getByRole('button',{name:'Som',exact:true}).click();assert.equal(await p.getByRole('button',{name:'Som',exact:true}).getAttribute('aria-pressed'),'false','um clique desliga');
  assert.deepEqual(noise,[]);await p.context().close();console.log('PASS sound: every event in 3 realities without errors, survives nightfall and page change');}

 // sem botão de movimento, em nenhuma página nem largura, e sem o CSS de movimento reduzido
 for(const path of ['','/servicos'])for(const width of [390,1280])for(const reducedMotion of ['no-preference','reduce']){const p=await fly(path,{viewport:{width,height:800},reducedMotion});
  assert.equal(await p.getByRole('button',{name:/movimento|motion/i}).count(),0);assert.equal(await p.locator('[data-motion]').count(),0);
  assert.equal(await p.evaluate(()=>[...document.styleSheets].flatMap(s=>[...s.cssRules]).filter(r=>/prefers-reduced-motion/.test(r.conditionText||'')).length),0);
  if(reducedMotion==='reduce'){await p.mouse.move(200,300);await p.mouse.wheel(0,1300);await voo(p,['loose','follow','perch']);}await p.context().close();}
 console.log('PASS no motion button, flight for everyone');}

 // --- correções da revisão do refinamento
 {const start=async(path='',opts={},init)=>{const c=await browser.newContext({locale:'pt-BR',viewport:{width:1280,height:800},...opts});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});if(init)await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/reviews',r=>r.fulfill({json:{configured:true,reviews:[],average:null,count:0}}));await p.goto(base+path);await hydrated(p);
  await p.waitForFunction(()=>Number(document.querySelector('.island-stage canvas, .character3d canvas')?.dataset.frames||0)>0,null,{timeout:20000});await p.waitForTimeout(1500);return p;};
 const voo=(p,list,timeout=12000)=>p.waitForFunction(l=>l.includes(document.documentElement.dataset.voo||'home'),list,{timeout});
 const drawn=(p,where='.voo canvas')=>p.locator(where).evaluate(e=>Number(e.dataset.frames||0));

 // quem escreve num campo não acorda o desenho: o Zefim dorme de verdade
 for(const opts of [{},{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]){const p=await start('/servicos',opts);await p.locator('.reviewDisclosure > summary').click();
  const area=p.locator('.reviewForm textarea');await area.scrollIntoViewIfNeeded();await area.click();await voo(p,['sleep']);await p.waitForTimeout(800);
  await p.keyboard.type('ola tudo bem');await p.waitForTimeout(800);let n=await drawn(p);await p.waitForTimeout(1500);assert.equal(await drawn(p),n,'digitou e o Zefim ficou desenhando');
  await p.locator('.reviewForm input[maxlength="90"]').focus();await p.keyboard.type('Mapa');await p.mouse.move(300,300);await p.waitForTimeout(900);n=await drawn(p);await p.waitForTimeout(1000);assert.equal(await drawn(p),n,'trocou de campo e ficou desenhando');
  assert.equal(await p.locator('html').getAttribute('data-voo'),'sleep');await p.evaluate(()=>document.activeElement.blur());await p.waitForTimeout(400);assert.ok(await drawn(p)>n+3,'largar o campo não acorda');await p.context().close();}
 console.log('PASS typing keeps the sleeping Zefim from drawing');

 // entrou e saiu da tela na mesma entrega: vale a mudança mais nova
 {const spy=()=>{const Real=window.IntersectionObserver,all=[];window.IntersectionObserver=class extends Real{constructor(run,o){super(run,o);this.run=run;this.targets=new Set();all.push(this)}observe(e){this.targets.add(e);super.observe(e)}};
   window.deliver=(selector,...list)=>{const target=document.querySelector(selector);for(const o of all)if(o.targets.has(target))o.run(list.map(isIntersecting=>({isIntersecting,target})),o)}};
  let p=await start('',{},spy);const where='.island-stage canvas';await p.evaluate(w=>window.deliver(w,true,false),where);await p.waitForTimeout(200);let n=await drawn(p,where);await p.waitForTimeout(500);assert.equal(await drawn(p,where),n,'fora da tela e desenhando');
  await p.evaluate(w=>window.deliver(w,false,true),where);await p.waitForTimeout(500);assert.ok(await drawn(p,where)>n+3,'voltou e não desenha');await p.context().close();
  p=await start('/servicos',{},spy);await p.evaluate(()=>window.deliver('.maquette canvas',false,true));await p.locator('.maquette[data-state="ready"]').waitFor({timeout:10000});await p.context().close();}
 console.log('PASS scenes follow the newest visibility change');

 // saída e volta: nunca na frente de um cartão, e a troca de camada não aparece
 for(const [path,to] of [['/servicos',720],['',900]]){const p=await start(path,{viewport:{width:1366,height:768}});
  await p.evaluate(()=>{window.over=[];window.jumps=[];const voo=document.querySelector('.voo'),canvas=voo.querySelector('canvas');
   const hidden=(list)=>{const c=canvas.getBoundingClientRect(),w=c.width/1.59,x=c.left+c.width/2,y=c.top+c.height/2,r={l:x-w*.36,r:x+w*.4,t:y-w*.3,b:y+w*.23};
    return Math.max(0,...[...document.querySelectorAll(list)].map(e=>{const s=e.getBoundingClientRect(),a=Math.min(r.r,s.right)-Math.max(r.l,s.left),b=Math.min(r.b,s.bottom)-Math.max(r.t,s.top);return a>0&&b>0?a*b/((r.r-r.l)*(r.b-r.t)):0}))};
   const shown=()=>document.documentElement.dataset.voo?Number(canvas.style.opacity):0;
   new MutationObserver(()=>{const cover=hidden('#mundos img, .featured-visual, .island-stage'),state=document.documentElement.dataset.voo;/* sair da ilha já na frente dela é o esperado */if(state&&!(state==='loose'&&voo.hasAttribute('data-alto'))&&cover>.12&&shown()>.1)window.jumps.push([voo.hasAttribute('data-alto'),cover.toFixed(2),shown(),state])}).observe(voo,{attributes:true,attributeFilter:['data-alto']});
   const look=()=>{if(voo.hasAttribute('data-alto')){const cover=hidden('#mundos img, .featured-visual');if(cover>.25&&shown()>.6)window.over.push([cover.toFixed(2),shown(),document.documentElement.dataset.voo])}requestAnimationFrame(look)};look()});
  await p.mouse.move(500,430);for(let i=0;i<24;i++){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),to*(i+1)/24);await p.waitForTimeout(45)}
  await voo(p,['follow','perch']);await p.waitForTimeout(900);
  for(let i=0;i<12;i++){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),to*(1-(i+1)/12));await p.waitForTimeout(45)}await p.mouse.move(520,440);await voo(p,['home']);
  assert.deepEqual(await p.evaluate(()=>window.over.slice(0,3)),[],'Zefim na frente de um cartão em '+(path||'/'));assert.deepEqual(await p.evaluate(()=>window.jumps),[],'a troca de camada aparece em '+(path||'/'));await p.context().close();}
 console.log('PASS Zefim never covers a card on the way out, layer swap is invisible');

 // no celular, quem dorme na borda mostra a cabeça ou espera fora da tela
 await Promise.all([320,390,430].map(async width=>{const p=await start('/servicos',{viewport:{width,height:844},hasTouch:true,isMobile:true}),bad=[];let seen=0;
  const top=await p.evaluate(()=>document.querySelector('.builder').getBoundingClientRect().top+scrollY);
  for(let i=0;i<7;i++){await p.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),top-250+i*290);await p.waitForTimeout(300);await voo(p,['sleep']);await p.waitForTimeout(700);
   const look=await p.evaluate(()=>{const c=document.querySelector('.voo canvas').getBoundingClientRect(),x=c.left+c.width/2,y=c.top+c.height/2,s=150;if(x-s*.46>=innerWidth)return null;let all=0,hidden=0;
    for(let px=x-s*.44;px<x-s*.12;px+=5)for(let py=y-s*.28;py<y+s*.05;py+=5){if(px>=innerWidth||py<0||py>=innerHeight)continue;all++;
     if(document.elementsFromPoint(px,py).some(e=>!e.matches('html,body,.site')&&(e.matches('img,canvas,input')||!/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(e).backgroundColor))))hidden++}return hidden/all});
   if(look!==null){seen++;if(look>0.4)bad.push([i,look.toFixed(2)])}}
  assert.deepEqual(bad,[],'cabeça escondida ao dormir em '+width+'px');assert.ok(seen,'nunca aparece em '+width+'px');await p.context().close();}));
 console.log('PASS on phones the sleeping Zefim shows his head or waits off screen');

 // abertura com o celular deitado: tudo cabe sem rolar
 for(const [width,height] of [[568,320],[667,375],[844,390],[932,430]]){const c=await browser.newContext({locale:'pt-BR',viewport:{width,height}});const p=await c.newPage();await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
  const boxes=await p.locator('.intro-name, .intro-flyer, .intro-actions button').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]}));
  assert.equal(boxes.length,4);assert.ok(boxes.every(([t,b])=>t>=0&&b<=height),`abertura cortada em ${width}x${height}: ${JSON.stringify(boxes)}`);await c.close();}
 console.log('PASS loading screen fits a phone on its side');

 // a foto que abre a galeria não mostra o cubo de orientação do Studio
 {const p=await start('/servicos');const rough=await p.evaluate(async()=>{const b=await createImageBitmap(await (await fetch('/art/projetos/ilha-2024.webp')).blob()),c=new OffscreenCanvas(b.width,b.height),g=c.getContext('2d');g.drawImage(b,0,0);
   const w=100,h=80,d=g.getImageData(b.width-w,60,w,h).data;let most=0;for(let y=0;y<h;y++)for(let x=4;x<w;x++)for(let k=0;k<3;k++)most=Math.max(most,Math.abs(d[(y*w+x)*4+k]-d[(y*w+x-4)*4+k]));return most});
  assert.ok(rough<14,'céu com o cubo do Studio: '+rough);await p.context().close();}
 console.log('PASS gallery photo has a clean sky');}

 // === novas seções do site entram acima desta linha ===

 // painel /dev continua funcionando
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
 console.log('PASS admin blocks fallback edits, recovers, preserves visit counter');

 assert.deepEqual(errors,[]);await browser.close();server.kill();process.exit(0);
})().catch(e=>{console.error(e);server.kill();process.exit(1)});
