const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file){const full=path.resolve(root,file),module={exports:{}};const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);return module.exports;}
const {isGamesHost,gamesHostFor,sourceOrigin,routeVisit,originFor}=load('lib/areas.ts');

// endereço só dos jogos: vem de GAMES_HOST, um ou mais, sem diferenciar maiúsculas nem porta padrão
for(const [host,value,want] of [['mapas.exemplo.app','mapas.exemplo.app',true],['MAPAS.exemplo.app','mapas.exemplo.app',true],['outro.app','mapas.exemplo.app',false],['b.app',' a.app , b.app ',true],
 ['mapas.exemplo.app','',false],['mapas.exemplo.app',undefined,false],[null,'mapas.exemplo.app',false],['','',false],['jogos.localhost:3100','jogos.localhost:3100',true],['mapas.exemplo.app.','mapas.exemplo.app',true],['mapas.exemplo.app:443','mapas.exemplo.app',true],['mapas.exemplo.app.:443','mapas.exemplo.app',true],['mapas.exemplo.app:8443','mapas.exemplo.app',false],['mapas.exemplo.app.ladrao.com','mapas.exemplo.app',false]])
 assert.equal(isGamesHost(host,value),want,`${host} em "${value}"`);

const GAMES='mapas.exemplo.app',HOME='ezequiel.exemplo.app';
const visit=(path,over={})=>routeVisit({path,host:HOME,gamesHost:GAMES,fetchSite:null,referer:null,...over});
const next={type:'next'},lost={type:'rewrite',path:'/servicos/nao-existe'};

// no endereço dos jogos só existem os jogos: nem o currículo, nem o painel, nem a prévia de compartilhamento do currículo
const games=(path,over)=>visit(path,{host:GAMES,...over});
assert.deepEqual(games('/'),{type:'rewrite',path:'/servicos'});
assert.deepEqual(games('/servicos'),{type:'redirect',url:'/'});
for(const path of ['/dev','/dev/x','/opengraph-image','/opengraph-image-abc123','/curriculo','/api/admin','/api/admin/login','/api/admin/content','/servicosx'])assert.deepEqual(games(path),lost,path);
for(const path of ['/servicos/opengraph-image-1ab','/servicos/nada','/api/reviews','/api/visit','/api/games','/api/content'])assert.deepEqual(games(path),next,path);

// a prévia de compartilhamento do currículo é um arquivo, e mesmo assim passa por aqui; os outros arquivos, não
{const {matcher}=new Function(`return ${fs.readFileSync(path.join(root,'middleware.ts'),'utf8').match(/export const config = (\{.*\});/)[1]}`)();
 const sees=path=>matcher.some(m=>new RegExp(`^${m.replace('/:path*','(?:/.*)?')}$`).test(path));
 for(const path of ['/','/servicos','/dev','/api/visit','/opengraph-image-12o0cb.jpg','/opengraph-image.jpg'])assert.ok(sees(path),path);
 for(const path of ['/art/zefim.webp','/favicon.svg','/_next/static/chunks/x.js','/servicos/opengraph-image-4x30lz.jpg'])assert.ok(!sees(path),path);
 assert.deepEqual(games('/opengraph-image-12o0cb.jpg'),lost);}

// no endereço pessoal: quem veio da página pessoal entra nos jogos sem trocar de endereço; quem chega direto vai para o endereço dos jogos
assert.deepEqual(visit('/'),next);assert.deepEqual(visit('/dev'),next);assert.deepEqual(visit('/api/admin/login'),next);
assert.deepEqual(visit('/servicos',{fetchSite:'same-origin'}),next);
const away={type:'redirect',url:`https://${GAMES}/`};
for(const fetchSite of ['none','cross-site','same-site'])assert.deepEqual(visit('/servicos',{fetchSite}),away,fetchSite);
// navegador antigo não diz de onde veio: vale o endereço de origem; sem ele, é visita direta
assert.deepEqual(visit('/servicos',{referer:`https://${HOME}/`}),next);
for(const referer of [null,'https://discord.com/x','lixo',`https://${HOME}.ladrao.com/`])assert.deepEqual(visit('/servicos',{referer}),away,String(referer));
// páginas de dentro dos jogos (a prévia e a 404) continuam onde estão
assert.deepEqual(visit('/servicos/opengraph-image-1ab'),next);assert.deepEqual(visit('/servicos/nada'),next);
// sem GAMES_HOST nada muda
for(const path of ['/','/servicos','/dev'])assert.deepEqual(visit(path,{gamesHost:undefined,fetchSite:'none'}),next,path);
assert.deepEqual(visit('/servicos',{gamesHost:HOME,fetchSite:'none'}),{type:'redirect',url:'/'},'o mesmo endereço nos dois papéis não pode girar em círculo');

// os dois endereços publicados já nascem separados, sem variável: o do currículo e o só dos mapas; o que não é da Vercel (local, testes) continua um site só
const MAIN='ezequielbr-portfolio.vercel.app',MAPS='port-ezequiel.vercel.app';
for(const host of [MAIN,MAPS,'Port-Ezequiel.vercel.app',`${MAPS}.`,`${MAPS}:443`])assert.equal(gamesHostFor(host,undefined),MAPS,host);
for(const host of ['localhost:3100','127.0.0.1:3101',`${MAPS}.ladrao.com`,'vercel.app','',null])assert.equal(gamesHostFor(host,''),undefined,String(host));
for(const host of [MAIN,MAPS,'localhost:3100'])assert.equal(gamesHostFor(host,GAMES),GAMES,'a variável vale mais que os endereços de sempre');
const live=(host,path,over={})=>visit(path,{host,gamesHost:gamesHostFor(host,undefined),fetchSite:'none',...over});
assert.deepEqual(live(MAPS,'/'),{type:'rewrite',path:'/servicos'});for(const path of ['/dev','/curriculo','/opengraph-image-12o0cb.jpg','/api/admin/login'])assert.deepEqual(live(MAPS,path),lost,path);
assert.deepEqual(live(MAIN,'/'),next);assert.deepEqual(live(MAIN,'/servicos'),{type:'redirect',url:`https://${MAPS}/`});assert.deepEqual(live(MAIN,'/servicos',{fetchSite:'same-origin'}),next);
assert.deepEqual(live('localhost:3100','/servicos'),next);
// na Vercel o currículo só existe no site principal: cópias antigas do projeto e endereços de cada versão dos mapas mostram só os mapas
const COPIES=['meuport-tau.vercel.app','Meuport-Tau.vercel.app.','luau-portfolio-base.vercel.app','luau-portfolio-base-gsxo.vercel.app','port-ezequiel-abc123-time.vercel.app',`x${MAIN}`];
for(const host of COPIES){assert.deepEqual(live(host,'/'),{type:'rewrite',path:'/servicos'},host);for(const path of ['/dev','/curriculo','/opengraph-image-12o0cb.jpg','/api/admin/login'])assert.deepEqual(live(host,path),lost,host+path);assert.equal(sourceOrigin(host,undefined),`https://${MAIN}`,host);}
// os endereços de teste do próprio site principal continuam mostrando tudo
for(const host of ['luau-portfolio-basev2.vercel.app','luau-portfolio-basev2-git-x-time.vercel.app']){assert.equal(gamesHostFor(host,undefined),undefined,host);assert.deepEqual(live(host,'/'),next);assert.equal(sourceOrigin(host,undefined),null,host);}

// duas cópias antigas na Vercel publicam só a pasta luau-portfolio-base: ela leva aos mapas, sem montar nada e sem dado do dono
{const folder=path.join(root,'luau-portfolio-base'),old=JSON.parse(fs.readFileSync(path.join(folder,'vercel.json'),'utf8'));
 assert.deepEqual(old.redirects,[{source:'/(.*)',destination:`https://${MAPS}/`,permanent:false}]);assert.deepEqual([old.framework,old.installCommand,old.buildCommand],[null,'','']);
 assert.deepEqual(fs.readdirSync(folder).sort(),['index.html','vercel.json']);const page=fs.readFileSync(path.join(folder,'index.html'),'utf8');assert.match(page,new RegExp(`url=https://${MAPS}/`));assert.doesNotMatch(page,/@|Pothin|curr[íi]culo/i);}

// o endereço dos mapas não tem banco: busca no do currículo, e nunca nele mesmo
assert.equal(sourceOrigin(MAPS,undefined),`https://${MAIN}`);
for(const host of [MAIN,'localhost:3100',`${MAPS}.ladrao.com`,'',null])assert.equal(sourceOrigin(host,undefined),null,String(host));
assert.equal(sourceOrigin('jogos.localhost:3103','http://localhost:3199/x'),'http://localhost:3199');
for(const [host,value] of [['localhost:3199','http://localhost:3199'],['site.app','https://SITE.app/'],[MAPS,`https://${MAPS}`],['jogos.app','lixo'],['jogos.app','ftp://outro.app']])assert.equal(sourceOrigin(host,value),null,value);

// origem das prévias de compartilhamento: o endereço por onde a pessoa entrou, nunca um texto estranho no cabeçalho
assert.equal(originFor(GAMES),`https://${GAMES}`);assert.equal(originFor('localhost:3100'),'http://localhost:3100');assert.equal(originFor('127.0.0.1:3101'),'http://127.0.0.1:3101');assert.equal(originFor('jogos.localhost:3101'),'http://jogos.localhost:3101');assert.equal(originFor('localhost.ladrao.com'),'https://localhost.ladrao.com');
for(const bad of [null,'','a b.app','x.app/caminho','x.app@y.app','<script>','..'])assert.equal(originFor(bad),'https://ezequielbr-portfolio.vercel.app',String(bad));
// a área de jogos fica no espaço, sempre de noite; na pessoal vale a hora
const {realityFor}=load('lib/reality.ts');
for(const hour of [3,6,12,18,19,23])assert.equal(realityFor(hour,'jogos'),'vazio',hour+'h nos jogos');
for(const [hour,want] of [[3,'vazio'],[6,'ceu'],[18,'ceu'],[19,'vazio']])assert.equal(realityFor(hour,'pessoal'),want,hour+'h na pessoal');
// o script dos jogos roda antes da pintura e deixa a página marcada, seja qual for a hora
{const {REALITY_SCRIPT,GAMES_SCRIPT}=load('lib/realityScript.ts');const run=hour=>{const data={};const doc={documentElement:{dataset:data},set cookie(v){}};class Clock{getHours(){return hour}}
 new Function('document','Date',REALITY_SCRIPT+GAMES_SCRIPT)(doc,Clock);return data;};
 for(const hour of [3,12])assert.deepEqual(run(hour),{reality:'vazio',area:'jogos'});}

console.log('PASS areas: games host serves only games, direct visits leave the personal address, share origin');
