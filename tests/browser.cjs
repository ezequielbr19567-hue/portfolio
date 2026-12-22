const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'..'),base='http://127.0.0.1:3000';
const fixture=path.join(root,'tests/fixtures/content.json');
function serve(port,extra){return require('node:child_process').spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:root,stdio:'ignore',env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',SUPABASE_SECRET_KEY:'',...extra}});}
const content=JSON.parse(fs.readFileSync(fixture,'utf8'));
const hydrated=p=>p.locator('html[data-hydrated]').waitFor();
async function ready(url){for(let i=0;i<80;i++){try{await fetch(url);return}catch{await new Promise(r=>setTimeout(r,250))}}}
const server=serve(3000,{PORTFOLIO_FIXTURE_FILE:fixture});process.on('exit',()=>server.kill());
(async()=>{
 await ready(base);
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined});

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

 // realidades: seletor, arraste, personagens
 const settled=(p,v)=>p.waitForFunction(v=>document.documentElement.dataset.reality===v&&!('switching' in document.documentElement.dataset),v);
 await page.getByRole('radio',{name:'Vazio'}).click();await settled(page,'vazio');
 await page.reload();await hydrated(page);await settled(page,'vazio');
 await page.getByRole('radio',{name:'Céu'}).click();await settled(page,'ceu');
 const handle=page.getByRole('button',{name:'Arrastar a fenda'});
 const hb=await handle.boundingBox();assert.ok(hb.width>=24&&hb.height>=24);
 assert.equal(await page.locator('.scene-stage').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
 const stage=await page.locator('.scene-stage').boundingBox();
 const reveal=()=>page.locator('.scene-stage').evaluate(e=>getComputedStyle(e).getPropertyValue('--reveal').trim());
 const drag=async(f,cancel)=>{const b=await handle.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,before=await reveal();await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-stage.width*f,y,{steps:8});assert.notEqual(await reveal(),before,'a alça não foi pega');if(cancel)await page.keyboard.press('Escape');await page.mouse.up();};
 await drag(0.3);await settled(page,'ceu');
 await drag(0.75,true);await settled(page,'ceu');
 await drag(0.75);await settled(page,'vazio');
 await handle.press('Enter');await settled(page,'ceu');
 await handle.click();await settled(page,'ceu');
 for(const name of ['Zefim, o dragão','Risco, a fenda que ri'])await page.getByRole('button',{name}).first().click();
 await page.setViewportSize({width:320,height:700});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem lateral em 320px');
 await page.setViewportSize({width:1280,height:720});
 const blocked=await browser.newContext({locale:'pt-BR'});await blocked.addInitScript(()=>{for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new Error('blocked')}});Object.defineProperty(document,'cookie',{get:()=>'',set(){throw new Error('blocked')}})});
 const bp=await blocked.newPage();const be=[];bp.on('pageerror',e=>be.push(e.message));await bp.goto(base);await hydrated(bp);await bp.getByRole('radio',{name:'Planta'}).click();await settled(bp,'planta');assert.equal(await bp.getByRole('button',{name:'Arrastar a fenda'}).count(),0);assert.deepEqual(be,[]);await blocked.close();
 console.log('PASS realities: picker, saved choice, drag, keyboard, characters, 320px, blocked storage');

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
 assert.deepEqual(await page.locator('#mundos h3').allInnerTexts(),['Disaster Map','Build a Bunker  — 27/07/2025','99 noites na Lua — 31/07/2025','2022','Menu Inicial'].map(s=>s.replace(/\s+/g,' ')));
 assert.ok(!(await page.content()).includes('Descreva este projeto.'));
 assert.equal(await page.locator('#jogos').count(),0);assert.equal(await page.locator('#mais').count(),1);
 const empty=serve(3001,{PORTFOLIO_FIXTURE_FILE:''});process.on('exit',()=>empty.kill());await ready('http://127.0.0.1:3001');
 await page.goto('http://127.0.0.1:3001');await page.getByText('Os projetos não carregaram agora.').waitFor();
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
 for(const [url,opts] of [[base+'/#contato',{}],[base,{reducedMotion:'reduce'}]]){p=await open(url,opts);assert.equal(await p.locator('#intro').isVisible(),false);await p.context().close();}
 console.log('PASS loading screen: skip, esc, auto, with sound, not on hash or reduced motion');

 // som e movimento
 p=await open(base+'/#titulo');await hydrated(p);const sound=p.getByRole('button',{name:'Som',exact:true});
 assert.equal(await sound.getAttribute('aria-pressed'),'false');assert.equal(await p.evaluate(()=>window.audioCount),0);
 await sound.click();assert.equal(await sound.getAttribute('aria-pressed'),'true');assert.equal(await p.evaluate(()=>window.audioCount),1);
 await p.getByRole('radio',{name:'Vazio'}).check();await p.getByRole('button',{name:'Risco, a fenda que ri'}).click();await p.getByRole('button',{name:'Zefim, o dragão'}).first().click();assert.equal(await p.evaluate(()=>window.audioCount),1);
 await p.reload();await hydrated(p);assert.equal(await sound.getAttribute('aria-pressed'),'false');
 await p.getByRole('button',{name:'Movimento',exact:true}).click();await p.locator('html[data-motion="off"]').waitFor();
 await p.reload();await p.locator('html[data-motion="off"]').waitFor();await p.context().close();
 p=await open(base,{reducedMotion:'reduce'});await p.locator('html[data-motion="off"]').waitFor();await p.context().close();
 console.log('PASS sound off by default, one audio context, motion saved');

 // interação na ilha
 await page.goto(base);await hydrated(page);
 for(const [name,href] of [[/Build a Bunker/,'#projetos'],[/Onde trabalhei/,'#experiencia'],[/Fale comigo/,'#contato']])assert.equal(await page.locator('.scene-stage').getByRole('link',{name}).getAttribute('href'),href);
 const box=await page.locator('.scene-stage').boundingBox();await page.mouse.move(box.x+box.width*0.9,box.y+box.height*0.8);
 assert.ok(Number(await page.locator('.scene-stage').evaluate(e=>e.style.getPropertyValue('--px')))>0.5);
 await page.locator('.scene-stage').getByRole('link',{name:/Onde trabalhei/}).click();await page.waitForURL(/#experiencia$/);
 console.log('PASS island pins and parallax');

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
 await c.close();console.log('PASS services page: separate, no personal data, prices, discord, review form');}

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
  await ctx.addCookies([{name:'reality',value:r,url:base}]);await page.goto(base+url);await hydrated(page);await page.waitForLoadState('networkidle');
  assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(v=>v.id+' '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')),[],`${r} ${url}`);}
 await ctx.addCookies([{name:'reality',value:'ceu',url:base}]);await page.goto(base);await hydrated(page);
 assert.ok(await page.locator('.scene-stage').evaluate(e=>e.outerHTML.length)<=150000);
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
 const p=await c.newPage();await p.goto(base);await hydrated(p);
 const boxes=await p.locator('.pin-label').evaluateAll(list=>list.map(e=>{const r=e.getBoundingClientRect();return {shown:getComputedStyle(e).opacity==='1'&&r.width>0,l:r.left,r:r.right,t:r.top,b:r.bottom}}));
 assert.equal(boxes.length,3);assert.ok(boxes.every(b=>b.shown),'atalho sem rótulo no toque');assert.ok(boxes.every(b=>b.l>=0&&b.r<=390),'rótulo fora da tela');
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(boxes[i].r<=boxes[j].l||boxes[j].r<=boxes[i].l||boxes[i].b<=boxes[j].t||boxes[j].b<=boxes[i].t,`rótulos ${i} e ${j} sobrepostos`);
 await c.close();}
 {const c=await browser.newContext({locale:'pt-BR',reducedMotion:'reduce'});const p=await c.newPage();await p.goto(base);await hydrated(p);await p.locator('html[data-motion="off"]').waitFor();
 await p.getByRole('button',{name:'Movimento',exact:true}).click();
 assert.notEqual(await p.locator('.anim').first().evaluate(e=>getComputedStyle(e).animationName),'none','Movimento ligado não move nada');await c.close();}
 {const c=await browser.newContext({locale:'pt-BR'});const p=await c.newPage();await p.goto(base);await p.locator('#intro[data-ready]').waitFor();
 await p.evaluate(()=>{document.getElementById('intro').style.visibility='hidden';document.querySelector('.hero-actions a').focus()});await p.keyboard.press('Escape');await p.waitForTimeout(700);
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Ver projetos','intro terminada ainda rouba o foco');await c.close();}
 console.log('PASS review fixes: blank titles, services card, touch pins, motion override, late intro');

 // verificação: vídeo dentro do cartão, atalho acima do puxador, movimento desligado de verdade
 {const fails=[];
 const fresh=async(opts,cookie)=>{const c=await browser.newContext({locale:'pt-BR',...opts});await c.addInitScript(()=>{try{sessionStorage.setItem('intro-seen','1')}catch{}});
 if(cookie)await c.addCookies([{...cookie,url:base}]);const p=await c.newPage();await p.goto(base);await hydrated(p);return p;};
 for(const width of [320,1040]){const p=await fresh({viewport:{width,height:844}});
 const spill=await p.locator('.videoFacade').evaluateAll(list=>list.filter(e=>e.getBoundingClientRect().right>e.closest('.videoPlayer').getBoundingClientRect().right+0.5).length);
 if(spill)fails.push(`vídeo sai do cartão em ${width}px`);await p.context().close();}
 {const p=await fresh({viewport:{width:320,height:700},hasTouch:true,isMobile:true});await p.locator('.scene-stage').scrollIntoViewIfNeeded();
 const covered=await p.locator('.pin-label').evaluateAll(list=>list.filter(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.right-8,r.top+3);return !hit||!hit.closest('.pin')}).length);
 if(covered)fails.push('puxador cobre o nome de um atalho');await p.context().close();}
 {const p=await fresh({});await p.waitForTimeout(200);await p.emulateMedia({reducedMotion:'reduce'});
 if(await p.locator('.anim').first().evaluate(e=>getComputedStyle(e).animationName)!=='none')fails.push('ligar redução de movimento com a página aberta não para nada');await p.context().close();}
 {const p=await fresh({},{name:'motion',value:'off'});
 const still=await p.evaluate(()=>[getComputedStyle(document.documentElement).scrollBehavior,getComputedStyle(document.querySelector('.pin-mark')).transitionDuration]);
 if(still[0]!=='auto'||still[1]!=='0s')fails.push('movimento desligado ainda anima rolagem ou atalho');await p.context().close();}
 assert.deepEqual(fails,[]);console.log('PASS verification fixes: video frame, touch pin over handle, motion off');}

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
