const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file){
 const full=path.resolve(root,file),module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);
 return module.exports;
}
const F=load('lib/flight.ts'),G=load('lib/flightGestures.ts');
const near=(a,b,e,m)=>assert.ok(Math.abs(a-b)<=e,`${m||''} ${a} != ${b}`);
const view={width:1440,height:900};

// casa: só se solta quando a ilha sai por cima; abaixo da dobra ele continua lá
{
 const home=(ratio,y,top=-10)=>({ratio,y,top,size:300});
 assert.equal(F.leavesHome(home(1,160,60)),false);
 assert.equal(F.leavesHome(home(0.49,400)),true,'mais da metade saiu');
 assert.equal(F.leavesHome(home(0.9,40)),true,'ele próprio já ia sumir pelo alto');
 assert.equal(F.leavesHome(home(0.3,880,700)),false,'ilha ainda por vir, abaixo da dobra');
 assert.equal(F.leavesHome(home(0,1500,1200)),false);
 assert.equal(F.leavesHome(null),false);
 assert.equal(F.entersHome(home(0.6,200)),true);
 assert.equal(F.entersHome(home(0.59,200)),false);
 assert.equal(F.entersHome(home(0.7,60)),false,'a órbita ainda está fora da tela');
 // nenhum ponto pode mandar sair e voltar ao mesmo tempo
 for(let r=0;r<=1;r+=0.05)for(let y=-300;y<900;y+=20)for(const top of[-400,-10,200])assert.ok(!(F.leavesHome(home(r,y,top))&&F.entersHome(home(r,y,top))),`vaivém em ${r},${y}`);
 console.log('PASS casa: sair, voltar e folga entre os dois');
}

// estados
{
 const far={ratio:0,y:-500,top:-700,size:300},back={ratio:0.8,y:220,top:-40,size:300};
 const base={home:far,edge:false,idle:0,typing:false,nest:false,arrived:true,running:false,near:true,pushed:false};
 const go=(s,i={})=>F.nextState(s,{...base,...i});
 assert.equal(go('home',{home:back}),'home');
 assert.equal(go('home'),'loose');
 assert.equal(go('loose',{arrived:false}),'loose','a saída termina antes de seguir');
 assert.equal(go('loose'),'follow');
 assert.equal(go('follow',{idle:799}),'follow');
 assert.equal(go('follow',{idle:800}),'perch');
 assert.equal(go('perch',{idle:6999}),'perch');
 assert.equal(go('perch',{idle:7000}),'sleep');
 assert.equal(go('sleep',{idle:7100}),'sleep');
 assert.equal(go('follow',{idle:60000}),'perch','pousa antes de dormir');assert.equal(go('perch',{idle:60000,arrived:false}),'perch');
 // o ponteiro que passeia por perto não o tira do pouso; longe, ou com a vaga perdida, ele levanta voo
 assert.equal(go('perch',{idle:0}),'perch');assert.equal(go('sleep',{idle:0}),'perch','acorda sem fugir da mão');
 assert.equal(go('perch',{idle:0,near:false}),'follow');assert.equal(go('sleep',{idle:0,near:false}),'follow');
 for(const s of['perch','sleep']){assert.equal(go(s,{pushed:true}),'follow');assert.equal(go(s,{pushed:true,edge:true}),'loose');assert.equal(go(s,{pushed:true,nest:true}),'perch','o ninho rola junto')}
 for(const s of['loose','follow','perch','sleep'])assert.equal(go(s,{home:back}),'return',s);
 assert.equal(go('return',{home:back,arrived:false}),'return');
 assert.equal(go('return',{home:back,arrived:true}),'home');
 assert.equal(go('return',{home:far,arrived:false}),'loose','rolou de novo no meio da volta');
 assert.equal(go('follow',{nest:true}),'perch','no contato ele pousa no lugar do Zefim pousado');
 assert.equal(go('perch',{nest:true}),'perch');
 // digitando: fica quieto e a tecla não o acorda
 assert.equal(go('follow',{typing:true}),'perch');
 assert.equal(go('perch',{typing:true,arrived:false}),'perch');
 assert.equal(go('perch',{typing:true}),'sleep');
 assert.equal(go('sleep',{typing:true,idle:0}),'sleep');
 // toque: corre pela borda com a página, pousa quando ela para e dorme em 5 s
 assert.equal(go('loose',{edge:true,running:true}),'loose');
 assert.equal(go('loose',{edge:true}),'perch');
 assert.equal(go('perch',{edge:true,running:true}),'loose');
 assert.equal(go('perch',{edge:true,idle:4999}),'perch');assert.equal(go('perch',{edge:true,idle:5000}),'sleep');
 assert.equal(go('sleep',{edge:true,idle:0}),'perch');
 console.log('PASS estados do voo');
}

// mola: chega depressa de qualquer canto, não passa da velocidade máxima e não explode com quadro longo
{
 const b={x:0,y:0,vx:0,vy:0};let top=0;
 for(let i=0;i<42;i++){F.spring(b,{x:900,y:300},1/60,F.GLIDE);top=Math.max(top,Math.hypot(b.vx,b.vy))}
 near(b.x,900,25,'0,7 s não bastam');assert.ok(top<=F.GLIDE.max+1);
 for(let i=0;i<60;i++)F.spring(b,{x:900,y:300},1/60,F.GLIDE);near(b.x,900,1);near(b.y,300,1);
 const c={x:0,y:0,vx:0,vy:0};for(let i=0;i<80;i++)F.spring(c,{x:5000,y:0},0.1,F.GLIDE);near(c.x,5000,2,'quadro longo');
 console.log('PASS mola');
}

// vaga: zero sobre o que se lê, a maior que couber, perto do ponteiro sem colar nele
{
 const sizes=F.SIZES.wide,clean=(s,boxes)=>boxes.every(b=>!F.touches(F.wingBox(s,s.size),b));
 const at=(o={})=>F.findSpot({from:{x:700,y:450},pointer:{x:700,y:450},boxes:[],ledges:[],view,sizes,...o});
 const free=at(),d=Math.hypot(free.x-700,free.y-450);assert.equal(free.size,300);assert.equal(free.kind,'gap');assert.ok(d>=180&&d<=F.FAR,'distância '+d);
 // coluna de texto no meio: sobra a margem, menor, e ele encolhe para caber
 const column=[{left:216,top:0,right:1224,bottom:900}],side=at({boxes:column});assert.equal(side.size,190);assert.ok(clean(side,column));assert.ok(side.x<216||side.x>1224);
 // meia margem livre entre dois parágrafos: cabe o grande
 const rows=[{left:216,top:0,right:1224,bottom:300},{left:216,top:560,right:1224,bottom:900}],mid=at({boxes:rows});assert.ok(clean(mid,rows));assert.ok(mid.size>=240);
 // tela tomada até 65 px da borda: espia; tomada inteira: espera fora
 const tight=[{left:0,top:0,right:1375,bottom:900}],peek=at({boxes:tight});assert.equal(peek.kind,'edge');assert.ok(clean(peek,tight));
 // quem espia mostra a cabeça inteira, dos dois lados e em qualquer tela
 const face=(s,w)=>{const h=F.headBox(s,s.size,s.x>w/2?-1:1);return h.left>=0&&h.right<=w};assert.ok(face(peek,1440),'rosto cortado');
 const left=at({from:{x:100,y:450},pointer:null,boxes:[{left:62,top:0,right:1440,bottom:900}]});assert.equal(left.kind,'edge');assert.ok(face(left,1440),'rosto cortado à esquerda');
 // celular: a vaga de corpo inteiro ao lado de um título curto vale mais que espiar ali pertinho
 {const boxes=[{left:16,top:0,right:340,bottom:560},{left:16,top:560,right:260,bottom:640},{left:16,top:640,right:340,bottom:844}],s=F.findSpot({from:{x:390,y:90},pointer:null,boxes,ledges:[],view:{width:390,height:844},sizes:F.SIZES.small});assert.equal(s.kind,'gap');assert.ok(clean(s,boxes));assert.ok(s.y>540&&s.y<660);
  const only=F.findSpot({from:{x:390,y:90},pointer:null,boxes:[{left:16,top:0,right:340,bottom:844}],ledges:[],view:{width:390,height:844},sizes:F.SIZES.small});assert.equal(only.kind,'edge');assert.ok(face(only,390),'rosto cortado no celular')}
 // celular: 100 px só quando não há outra; a vaga de 140 mais longe vence a apertada ali do lado
 {const v={width:390,height:844},go=boxes=>F.findSpot({from:{x:390,y:180},pointer:null,boxes,ledges:[],view:v,sizes:F.SIZES.small}),wall=(top,bottom)=>({left:0,top,right:390,bottom});
  const both=[wall(0,140),wall(222,600),wall(710,844)],s=go(both);assert.equal(s.size,140,'preferiu a apertada');assert.ok(clean(s,both));assert.equal(go([wall(0,140),wall(222,844)]).size,100);
  // folga justa de 93 px entre dois blocos, em qualquer altura: a busca não passa por cima dela
  for(let y=200;y<212;y++)assert.equal(go([wall(0,140),wall(222,y+60),wall(y+153,844)]).size,120,'pulou a vaga justa em '+(y+60))}
 const full=[{left:0,top:0,right:1440,bottom:900}],away=at({boxes:full});assert.equal(away.kind,'away');assert.ok(F.wingBox(away,away.size).left>=1440||F.wingBox(away,away.size).right<=0);
 // o ponteiro a 420 px não o arranca dali; oscilando 200 px, a vaga é a mesma
 let spot=at({boxes:column});const first=spot;let hops=0;
 for(let i=0;i<200;i++){const pointer={x:first.x+(first.x<700?1:-1)*200+100*Math.sin(i/7),y:450+100*Math.cos(i/5)};if(!F.keepsSpot(spot,{boxes:column,pointer})){spot=at({boxes:column,pointer,from:spot,current:spot});if(spot!==first)hops++}}
 assert.equal(hops,0,'a vaga pulou');
 // longe demais, mas sem lugar melhor: fica, em vez de pular a cada busca
 const same=at({boxes:column,pointer:{x:720,y:450},from:first,current:first});assert.equal(same,first);
 assert.equal(F.keepsSpot(first,{boxes:column,pointer:{x:first.x+421,y:first.y}}),false);
 assert.equal(F.keepsSpot(first,{boxes:[...column,{left:first.x,top:first.y,right:first.x+5,bottom:first.y+5}],pointer:null}),false,'vaga invadida');
 // celular: 200 sorteios de texto, nunca em cima
 const phone={width:390,height:844};let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let n=0;n<200;n++){const boxes=Array.from({length:9},()=>{const top=rnd()*844,left=16+rnd()*60;return {left,top,right:left+80+rnd()*300,bottom:top+20+rnd()*90}});
  const s=F.findSpot({from:{x:390,y:370},pointer:null,boxes,ledges:[],view:phone,sizes:F.SIZES.small});assert.ok(s.kind==='away'||clean(s,boxes),'em cima do texto');assert.ok(F.SIZES.small.includes(s.size))}
 // tempo: uma tela cheia de texto cabe folgada no quadro
 const many=Array.from({length:140},(_,i)=>({left:216+(i%4)*250,top:(i>>2)*26,right:440+(i%4)*250,bottom:(i>>2)*26+20}));at({boxes:many});const t0=performance.now();for(let i=0;i<20;i++)at({boxes:many});const ms=(performance.now()-t0)/20;assert.ok(ms<12,'busca de vaga em '+ms.toFixed(1)+' ms');
 console.log('PASS vagas');
}

// celular: o cartão ocupa a tela toda e o texto de cima fica à esquerda; a ponta direita que cabe na tela também vale
{
 const phone={width:390,height:844},card={left:16,right:374,leftY:500,rightY:500},title={left:16,top:380,right:215,bottom:460};
 for(const x of [40,195,350]){const s=F.findSpot({from:{x,y:430},pointer:null,boxes:[title,{left:16,top:510,right:374,bottom:740}],ledges:[card],view:phone,sizes:F.SIZES.small});assert.equal(s.kind,'ledge','de x='+x);near(s.y+s.size*F.FEET,500,0.01);const w=F.wingBox(s,s.size);assert.ok(w.right<=390&&w.left>215,'fora da tela ou no texto')}
}

// beirada: patas no alto do cartão, também no torto, e quem cresce não tira as patas do lugar
{
 const card={left:300,right:900,leftY:500,rightY:500},text={left:330,top:530,right:870,bottom:760};
 const on=F.findSpot({from:{x:600,y:330},pointer:null,boxes:[text],ledges:[card],view,sizes:F.SIZES.wide});
 assert.equal(on.kind,'ledge');near(on.y+on.size*F.FEET,500,0.01,'pés na beirada');assert.ok(on.x>=300&&on.x<=900);
 const bent={left:300,right:900,leftY:510,rightY:500};near(F.ledgeY(bent,600),505,0.01);
 const small=F.resized(on,190);near(small.y+190*F.FEET,500,0.01);assert.equal(small.size,190);
 assert.equal(F.roomiest(small,{boxes:[text],view,sizes:F.SIZES.wide}),300);assert.equal(F.roomiest(small,{boxes:[text,{left:300,top:300,right:900,bottom:368}],view,sizes:F.SIZES.wide}),190);
 // encolhe já; cresce só depois de 1,5 s
 assert.equal(F.nextSize(300,190,0),190);assert.equal(F.nextSize(190,300,1400),190);assert.equal(F.nextSize(190,300,1500),300);
 console.log('PASS beirada e tamanho');
}

// rolagem lenta no toque: quem lê fica com as linhas inteiras; na rápida ele aparece mais
{
 for(const v of[0,100,300])assert.equal(F.peekOut(v),F.peekOut(0),'lenta: '+v);assert.ok(F.peekOut(0)>=0.2&&F.peekOut(0)<=0.25,'só olhos e chifres');near(F.peekOut(900),0.08,0.001);
 for(let v=0;v<900;v+=10)assert.ok(F.peekOut(v+10)<=F.peekOut(v)&&F.peekOut(v)-F.peekOut(v+10)<0.01,'sem degrau');
 console.log('PASS borda na rolagem');
}

// primeira saída: cresce no meio do caminho e termina no tamanho de viagem
{
 near(F.closeUp(0.5,false,0),0.45,0.001);near(F.closeUp(0.5,true,0),0.3,0.001);near(F.closeUp(0,false,0),0,0.001);near(F.closeUp(1,false,0),0,0.001);assert.equal(F.closeUp(0.5,false,1),0,'aparelho fraco');
 console.log('PASS aproximação');
}

// virar de lado: com folga, sem tremer quando o ponteiro está em cima dele
{
 assert.equal(F.facing(1,-200),-1);assert.equal(F.facing(1,-20),1);assert.equal(F.facing(-1,20),-1);assert.equal(F.facing(-1,200),1);
 console.log('PASS lado');
}

// círculos com o ponteiro viram looping; zigue-zague e tremidinha não
{
 const spin=(fn)=>{const c=G.watchCircles();let hits=0;for(let i=0;i<90;i++)if(c(fn(i),i*16))hits++;return hits};
 assert.equal(spin(i=>({x:500+80*Math.cos(i/6),y:400+80*Math.sin(i/6)}))>0,true);
 assert.equal(spin(i=>({x:500+i*10,y:400+(i%2)*40})),0,'zigue-zague');
 assert.equal(spin(i=>({x:500+3*Math.cos(i/3),y:400+3*Math.sin(i/3)})),0,'tremidinha');
 assert.equal(spin(i=>({x:i*12,y:400})),0,'reta');
 console.log('PASS círculos');
}

// clique e toque: nunca disputa com link, botão ou texto selecionado
{
 const body={x:200,y:300},wings=F.wingBox(body,170),go=o=>G.tapReaction({interactive:false,selecting:false,touch:false,at:{x:230,y:300},body,wings,since:Infinity,...o});
 for(const touch of[true,false]){assert.equal(go({interactive:true,touch}),'nod');assert.equal(go({selecting:true,touch}),null)}
 assert.equal(go(),'pirouette');assert.equal(go({at:{x:800,y:300}}),'come');
 assert.equal(go({touch:true}),'pet');assert.equal(go({touch:true,since:2900}),'pirouette');assert.equal(go({touch:true,since:3100}),'pet');
 assert.equal(go({touch:true,at:{x:330,y:300}}),'come','ao lado dele não é nele');
 console.log('PASS toque');
}

// um gesto por vez: o da pessoa interrompe, os dele esperam
{
 let g=G.createGestures(),stares=0;for(let i=0;i<10;i++)if(g.ask('encarada',i*6000))stares++;assert.ok(stares>=1&&stares<=3,'encaradas: '+stares);
 g=G.createGestures();assert.equal(g.ask('encarada',0),true);assert.equal(g.ask('juba',500),false);assert.equal(g.current(1399),'encarada');assert.equal(g.current(1400),null);
 assert.equal(g.ask('juba',7300),false,'menos de 6 s de descanso');assert.equal(g.ask('juba',7400),true);
 assert.equal(g.ask('caco',7500),true,'o caco passa na frente do gesto de pouso');assert.equal(g.ask('carinho',7600),true);assert.equal(g.ask('caco',7700),false);assert.equal(g.ask('encarada',7700),false);
 g.hold(9000,300);assert.equal(g.current(9250),'carinho');assert.equal(g.current(9301),null);
 g=G.createGestures();for(const n of['encarada','juba','fita','caco'])assert.equal(g.ask(n,0,true),false,n+' com a pessoa ocupada');assert.equal(g.ask('aceno',0,true),true);
 console.log('PASS um gesto por vez');
}

// carinho: mão devagar na cabeça; passar correndo ou esquecer o ponteiro ali não é
{
 const run=(list)=>{const pet=G.createPetting(),out=[];let now=0;for(const [ms,hand] of list)for(let t=0;t<ms;t+=16){now+=16;out.push([now,pet(now,hand)])}return out};
 const slow={inside:true,speed:120,idle:0},off={inside:false,speed:200,idle:0};
 const a=run([[700,slow],[600,off]]),on=a.find(x=>x[1])[0];assert.ok(on>=400&&on<=440,'começou em '+on);
 const end=a.filter(x=>x[1]).at(-1)[0];assert.ok(end>=700&&end<=1010,'acabou em '+end);
 assert.ok(!run([[1500,{inside:true,speed:900,idle:0}]]).some(x=>x[1]),'correndo');
 const lost=run([[600,slow],[5000,{inside:true,speed:0,idle:5000}]]);assert.ok(!lost.at(-1)[1],'ponteiro esquecido');assert.ok(lost.filter(x=>x[1]).at(-1)[0]<1000);
 console.log('PASS carinho');
}

// qualidade: primeiro perde nitidez, só depois some
{
 assert.equal(F.nextQuality(0,16.7),0);assert.equal(F.nextQuality(0,25),1);assert.equal(F.nextQuality(1,25),2);
 assert.equal(F.nextQuality(2,33.4),2,'aparelho em economia de energia, travado em 30 quadros, não perde o Zefim');
 assert.equal(F.nextQuality(2,45),3);assert.equal(F.nextQuality(1,16),1,'não volta a subir e fica piscando');
 console.log('PASS qualidade');
}
