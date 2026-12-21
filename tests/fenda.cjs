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

 console.log('PASS fenda');
})().catch(e=>{console.error(e);process.exitCode=1});
