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
 console.log('PASS fenda');
})().catch(e=>{console.error(e);process.exitCode=1});
