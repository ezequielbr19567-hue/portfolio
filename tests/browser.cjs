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

 const ctx=await browser.newContext({locale:'pt-BR'});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));

 // idioma
 await page.goto(base);await hydrated(page);
 assert.equal(await page.locator('html').getAttribute('lang'),'pt-BR');
 assert.equal(await page.locator('#titulo').innerText(),'Ezequiel Brasil Pothin Filho');
 await page.getByRole('button',{name:'EN',exact:true}).click();await page.locator('html[lang="en"]').waitFor();
 await page.getByRole('button',{name:'PT',exact:true}).click();await page.locator('html[lang="pt-BR"]').waitFor();
 console.log('PASS language switch');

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
 adminFails=false;await dev.getByRole('button',{name:'Tentar novamente'}).click();
 await dev.getByRole('button',{name:'Salvar tudo'}).waitFor();await dev.getByRole('button',{name:'Salvar tudo'}).click();
 await dev.getByText('Configurações salvas. As próximas aberturas',{exact:false}).waitFor();assert.equal(statsWrites,0);
 console.log('PASS admin blocks fallback edits, recovers, preserves visit counter');

 assert.deepEqual(errors,[]);await browser.close();server.kill();process.exit(0);
})().catch(e=>{console.error(e);server.kill();process.exit(1)});
