// O endereço só dos mapas não tem banco: conteúdo, avaliações e visitas vêm do site principal, de servidor para servidor.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..'),cache={};
function load(file){const full=path.resolve(root,file);if(cache[full])return cache[full].exports;const module=cache[full]={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);return module.exports;}
for(const key of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','APP_ORIGIN','GAMES_HOST'])delete process.env[key];
const content=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/content.json'),'utf8'));
const MAPS='jogos.localhost:3199',maps=`http://${MAPS}`;
const ask=(url,init={})=>new Request(maps+url,{...init,headers:{host:MAPS,...init.headers}});

(async()=>{
 const seen=[];let reply=null;
 const main=http.createServer(async(q,r)=>{const parts=[];for await(const part of q)parts.push(part);seen.push({method:q.method,url:q.url,headers:q.headers,body:Buffer.concat(parts).toString('latin1')});
  const [status,json]=reply??{'/api/content':[200,{content,source:'saved'}],'/api/reviews':q.method==='POST'?[200,{ok:true,pending:true}]:[200,{reviews:[],average:5,count:1,configured:true}],'/api/visit':[200,{visits:650,configured:true}]}[q.url];
  r.writeHead(status,{'Content-Type':'application/json','Set-Cookie':'segredo=1','X-Interno':'1'});r.end(JSON.stringify(json))});
 await new Promise(done=>main.listen(0,'127.0.0.1',done));const origin=`http://127.0.0.1:${main.address().port}`;
 const {bridgedContent,relay}=load('lib/ponte.ts');

 // sem HOME_ORIGIN, um endereço qualquer não busca nada fora: é o caso do site principal, dos testes e da prévia local
 assert.equal(bridgedContent(MAPS),null);assert.equal(await relay(ask('/api/visit',{method:'POST',headers:{origin:maps}}),'/api/visit'),null);assert.equal(seen.length,0);
 process.env.HOME_ORIGIN=origin;

 // conteúdo: vem do site principal e fica guardado por um minuto
 const read=bridgedContent(MAPS),first=await read();assert.equal(first.source,'saved');assert.deepEqual(first.content.prices,content.prices);
 await read();assert.equal(seen.filter(s=>s.url==='/api/content').length,1,'pediu de novo antes de um minuto');
 // depois de um minuto pede outra vez; com o site principal fora do ar, vale a última versão conhecida
 const {now}=Date;Date.now=()=>now()+61_000;reply=[503,{error:'x'}];assert.deepEqual((await read()).content.prices,content.prices);assert.equal(seen.filter(s=>s.url==='/api/content').length,2);
 // e um site principal que ainda só tem o exemplo, ou responde outra coisa, não vira conteúdo
 delete cache[path.resolve(root,'lib/ponte.ts')];const fresh=load('lib/ponte.ts').bridgedContent(MAPS);
 for(const bad of [[200,{content,source:'default'}],[200,{content:{prices:[]},source:'saved'}],[500,{}]]){reply=bad;await assert.rejects(fresh(),/unavailable/);}
 Date.now=now;reply=null;

 // avaliações e visitas: a resposta passa, sem cookies nem cabeçalhos do outro site
 const list=await relay(ask('/api/reviews'),'/api/reviews');assert.deepEqual(await list.json(),{reviews:[],average:5,count:1,configured:true});
 for(const name of ['set-cookie','x-interno'])assert.equal(list.headers.get(name),null,name);assert.equal(list.headers.get('cache-control'),'no-store');
 const form=new FormData();form.set('displayName','Ana');form.set('rating','5');
 const sent=await relay(ask('/api/reviews',{method:'POST',body:form,headers:{origin:maps,cookie:'x=1','x-forwarded-for':'203.0.113.9'}}),'/api/reviews');assert.deepEqual(await sent.json(),{ok:true,pending:true});
 {const {method,headers,body}=seen.at(-1);assert.equal(method,'POST');assert.equal(headers.origin,origin,'o site principal só aceita envio da própria origem');assert.match(headers['content-type'],/^multipart\/form-data; boundary=/);assert.match(body,/name="displayName"\r\n\r\nAna/);for(const name of ['cookie','x-forwarded-for','referer'])assert.equal(headers[name],undefined,name);}
 assert.deepEqual(await (await relay(ask('/api/visit',{method:'POST',headers:{origin:maps}}),'/api/visit')).json(),{visits:650,configured:true});assert.equal(seen.at(-1).method,'POST');

 // envio de outro site, ou grande demais, para aqui mesmo
 const before=seen.length;
 for(const headers of [{},{origin:'https://ladrao.example'},{origin:maps,'sec-fetch-site':'cross-site'}])assert.equal((await relay(ask('/api/reviews',{method:'POST',body:form,headers}),'/api/reviews')).status,403);
 assert.equal((await relay(ask('/api/reviews',{method:'POST',body:new Uint8Array(3.2*1024*1024),headers:{origin:maps}}),'/api/reviews')).status,413);assert.equal(seen.length,before);
 // o erro do site principal chega como erro; fora do ar vira 502, sem dizer onde
 reply=[400,{error:'Invalid identity type.'}];assert.equal((await relay(ask('/api/reviews',{method:'POST',body:form,headers:{origin:maps}}),'/api/reviews')).status,400);
 main.closeAllConnections();await new Promise(done=>main.close(done));const quiet=console.error;console.error=()=>{};const down=await relay(ask('/api/reviews'),'/api/reviews');console.error=quiet;
 assert.equal(down.status,502);assert.ok(!(await down.text()).includes('127.0.0.1'));

 // com banco próprio, este endereço responde sozinho
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://abc.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='x';assert.equal(bridgedContent(MAPS),null);assert.equal(await relay(ask('/api/reviews'),'/api/reviews'),null);
 console.log('PASS ponte: the maps address borrows public data from the main site and nothing else');
})().catch(error=>{console.error(error);process.exit(1)});
