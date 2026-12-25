// Os vídeos dos mapas ficam no Google Drive do dono. O site entrega o arquivo por aqui: a página do Google mostra a conta dele.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..'),cache={};
function load(file){const full=path.resolve(root,file);if(cache[full])return cache[full].exports;const module=cache[full]={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);return module.exports;}
for(const key of ['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','APP_ORIGIN','GAMES_HOST'])delete process.env[key];
const MAPS='jogos.localhost:3199',SYSTEM='1VideoDeSistema_abc-DEF01234567',CARD='1CartaoDeTeste_abc-DEF012345678',MORE='1MaisMidia_abc-DEF0123456789012',IMAGE='1FotoSolta_abc-DEF0123456789012',PART=4*1024*1024;
const content=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/content.json'),'utf8'));
content.builderProjects[0].video=`https://drive.google.com/file/d/${CARD}/view?usp=sharing`;
content.programmerProjects[0].video=`https://drive.google.com/file/d/${SYSTEM}/view`;
content.media=[{title:'',type:'video',url:`https://drive.google.com/open?id=${MORE}`},{title:'',type:'image',url:`https://drive.google.com/file/d/${IMAGE}/view`}];

(async()=>{
 const main=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'application/json'});r.end(JSON.stringify({content,source:'saved'}))});
 await new Promise(done=>main.listen(0,'127.0.0.1',done));process.env.HOME_ORIGIN=`http://127.0.0.1:${main.address().port}`;
 const asked=[],real=globalThis.fetch;let google=null;
 globalThis.fetch=async(url,init)=>{if(!String(url).startsWith('https://'))return real(url,init);
  const range=new Headers(init.headers).get('range');asked.push({url:String(url),range});if(google)return google();
  const [,from,to]=/^bytes=(\d+)-(\d+)$/.exec(range??'')??[];
  return new Response('video',{status:range?206:200,headers:{'Content-Type':'video/mp4','Content-Length':'5','Accept-Ranges':'bytes',...(range?{'Content-Range':`bytes ${from}-${to}/26352177`}:{}),
   'Content-Disposition':'attachment; filename="gravacao.mp4"','Set-Cookie':'NID=1','X-GUploader-UploadID':'x'}});};
 const {GET}=load('app/api/video/[id]/route.ts');
 const get=(id,range)=>GET(new Request(`http://${MAPS}/api/video/${id}`,{headers:{host:MAPS,...(range?{range}:{})}}),{params:Promise.resolve({id})});

 // o navegador pede o vídeo aos pedaços, e cada resposta cabe no limite da hospedagem
 for(const [range,sent] of [['bytes=0-',`bytes=0-${PART-1}`],['bytes=0-1','bytes=0-1'],[`bytes=${PART}-99999999`,`bytes=${PART}-${2*PART-1}`]]){
  const response=await get(CARD,range);assert.equal(response.status,206);assert.equal(asked.at(-1).range,sent);
  assert.equal(asked.at(-1).url,`https://drive.usercontent.google.com/download?id=${CARD}&export=download`);
  assert.deepEqual([...response.headers.keys()].sort(),['accept-ranges','cache-control','content-length','content-range','content-type'],'passou cabeçalho do Google');
  assert.equal(response.headers.get('content-type'),'video/mp4');assert.match(response.headers.get('content-range'),/\/26352177$/);assert.equal(await response.text(),'video');}
 assert.equal((await get(SYSTEM,'bytes=0-')).status,206,'vídeo de sistema');assert.equal((await get(MORE)).status,200,'sem pedaço pedido, o arquivo inteiro');assert.equal(asked.at(-1).range,null);

 // só vale para os vídeos que estão no site: não é um atalho para qualquer arquivo do Google
 const before=asked.length;for(const id of ['1OutroArquivo_abc-DEF01234567890',IMAGE,'','../../etc','abc'])assert.equal((await get(id,'bytes=0-')).status,404,id);assert.equal(asked.length,before);

 // página de aviso no lugar do vídeo, recusa ou queda do Google: erro simples, e o cartão usa o player reserva
 const quiet=console.error;console.error=()=>{};
 for(google of [()=>new Response('<html>conta@example.com</html>',{headers:{'Content-Type':'text/html'}}),()=>new Response('no',{status:403,headers:{'Content-Type':'video/mp4'}}),()=>{throw new Error('fora do ar')}]){
  const response=await get(CARD,'bytes=0-');assert.equal(response.status,502);assert.equal(response.headers.get('cache-control'),'no-store');assert.ok(!/conta|google|html/i.test(await response.text()));}
 console.error=quiet;main.closeAllConnections();main.close();
 console.log('PASS video: the site streams its own videos without the Google page or its headers');
})().catch(error=>{console.error(error);process.exit(1)});
