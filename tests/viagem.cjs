const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file){const full=path.resolve(root,file),module={exports:{}};const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);return module.exports;}
const {OPEN,CRUISE,ARRIVE,LIMIT,tripAt,tripFor,tear,hole}=load('lib/viagem.ts');

// o tempo da viagem: abre, dobra, chega; no caminho feliz dura entre 2 e 3 segundos
const total=OPEN+CRUISE+ARRIVE;assert.ok(total>=2000&&total<=3000,'dura '+total);
const phases=(ready,skip,until=total+200)=>{const out=[];for(let t=0;t<=until;t+=10){const s=tripAt(t,ready!==null&&t>=ready?ready:null,skip!==null&&t>=skip?skip:null);if(out.at(-1)?.[0]!==s.phase)out.push([s.phase,t]);assert.ok(s.at>=0&&s.at<=1,'at '+s.at);assert.ok(s.speed>=0&&s.speed<=1,'speed '+s.speed)}return out};
assert.deepEqual(phases(700,null).map(p=>p[0]),['abre','dobra','chega','fim']);
assert.ok(Math.abs(phases(700,null)[2][1]-(OPEN+CRUISE))<=10,'chega na hora marcada quando a página já está pronta');
// a página atrasada segura a viagem no meio, sem congelar; quando ela fica pronta, chega
const late=phases(4000,null,6000);assert.equal(late[2][0],'chega');assert.ok(Math.abs(late[2][1]-4000)<=10);
assert.equal(tripAt(3500,null,null).phase,'dobra');assert.equal(tripAt(3500,null,null).speed,1,'esperando a página, a velocidade fica no máximo');
// pular: chega logo, mas nunca antes de a tela estar coberta nem de a página existir
const arrives=(...a)=>phases(...a).find(p=>p[0]==='chega')[1];
assert.ok(Math.abs(arrives(500,900)-900)<=10);assert.ok(Math.abs(arrives(100,150)-OPEN)<=10,'pular não chega antes de cobrir a tela');assert.ok(Math.abs(arrives(2500,900,4000)-2500)<=10,'pular não mostra página vazia');
// a velocidade sobe sem tranco e cai na chegada
{let last=0;for(let t=0;t<=total;t+=10){const {speed}=tripAt(t,t>=700?700:null,null);assert.ok(Math.abs(speed-last)<0.06,'tranco de velocidade em '+t);last=speed}assert.ok(last<0.1,'chega correndo')}
assert.ok(LIMIT>total*2&&LIMIT<=12000);

// quem viaja: clique simples, da área pessoal para a de jogos ou de volta; o resto é navegação comum
const plain={button:0,metaKey:false,ctrlKey:false,shiftKey:false,altKey:false,defaultPrevented:false},home='https://a.app/',games='https://a.app/servicos';
const go=(href,here=home,click={},link={})=>tripFor({...plain,...click},{href,target:'',download:false,...link},here);
assert.deepEqual(go(games),{to:'/servicos',direction:1});assert.deepEqual(go(games+'#mundos'),{to:'/servicos#mundos',direction:1});assert.deepEqual(go(games,home+'#contato'),{to:'/servicos',direction:1});
assert.deepEqual(go(home,games),{to:'/',direction:-1});
for(const [why,trip] of Object.entries({mesma:go(games+'#precos',games),ancora:go(home+'#projetos'),fora:go('https://b.app/servicos'),parecida:go('https://a.app/servicosx'),dentro:go('https://a.app/servicos/nada'),lixo:go('javascript:void 0'),mail:go('mailto:a@b.c'),
 nova:go(games,home,{},{target:'_blank'}),baixar:go(games,home,{},{download:true}),meio:go(games,home,{button:1}),ctrl:go(games,home,{ctrlKey:true}),meta:go(games,home,{metaKey:true}),shift:go(games,home,{shiftKey:true}),alt:go(games,home,{altKey:true}),tratado:go(games,home,{defaultPrevented:true})}))assert.equal(trip,null,why);

// o rasgo: começa como uma fresta no lugar do clique e termina cobrindo a tela inteira; o buraco da chegada faz o contrário
const points=css=>css.match(/polygon\((?:evenodd,\s*)?([^)]*)\)/)[1].split(',').map(p=>p.trim().split(/\s+/).map(v=>{assert.match(v,/^-?\d+(\.\d+)?px$/,v);return parseFloat(v)}));
const inside=([x,y],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[c,d]=ring[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit}return hit};
const spots=(w,h)=>[[1,1],[w-1,1],[1,h-1],[w-1,h-1],[w/2,1],[w/2,h-1],[1,h/2],[w-1,h/2],[w/2,h/2]];
for(const [w,h] of [[1440,900],[390,844],[844,390],[320,568],[2560,1080]])for(const [x,y] of [[w/2,h/2],[10,10],[w-5,h-5],[w*.3,h*.8],[w/2,h+400]]){
 const full=points(tear({x,y},1,w,h));for(const p of spots(w,h))assert.ok(inside(p,full),`rasgo de ${x},${y} não cobre ${p} em ${w}x${h}`);
 const thin=points(tear({x,y},0,w,h)),tall=Math.max(...thin.map(p=>p[1]))-Math.min(...thin.map(p=>p[1]));assert.ok(tall<=4,'começa com '+tall+'px de altura');
 // primeiro corre para os lados, depois abre
 const some=points(tear({x,y},0.3,w,h)),wide=Math.max(...some.map(p=>p[0]))-Math.min(...some.map(p=>p[0])),high=Math.max(...some.map(p=>p[1]))-Math.min(...some.map(p=>p[1]));assert.ok(wide>high*1.6,`fresta de ${wide} por ${high}`);
 assert.equal(new Set([0,.2,.5,1].map(a=>points(tear({x,y},a,w,h)).length)).size,1);
}
for(const [w,h] of [[1440,900],[390,844]]){const at={x:w/2,y:h*.46};
 // o último trecho do polígono é o buraco: fechado no começo, maior que a tela no fim
 const shut=points(hole(at,0,w,h)),open=points(hole(at,1,w,h));assert.equal(shut.length,open.length);
 const ring=list=>list.slice(5);for(const p of spots(w,h)){assert.ok(inside(p,ring(open)),'sobra viagem em '+p);if(p[0]!==w/2||p[1]!==h/2)assert.ok(!inside(p,ring(shut)),'buraco aberto cedo em '+p)}
 // sem lasca sobrando: em toda a tela, o que está dentro do buraco aparece e o resto continua tapado
 for(const k of [.1,.35,.6,.85]){const all=points(hole(at,k,w,h)),mouth=all.slice(5,-1);for(let x=3.3;x<w;x+=w/23)for(let y=2.7;y<h;y+=h/19)assert.equal(inside([x,y],all),!inside([x,y],mouth),`lasca em ${x|0},${y|0} com ${k}`)}
 assert.deepEqual(open.slice(0,5),[[0,0],[w,0],[w,h],[0,h],[0,0]]);assert.match(hole(at,.5,w,h),/^polygon\(evenodd,/);}
console.log('PASS viagem: timing, waits for the page, skips safely, only plain clicks between areas, tear covers and hole clears the screen');
