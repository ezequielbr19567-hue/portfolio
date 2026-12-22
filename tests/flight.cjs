const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.join(__dirname,'..');
function load(file){
 const full=path.resolve(root,file),module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>name.startsWith('@/')?load(name.slice(2)+'.ts'):name.startsWith('.')?load(path.relative(root,path.resolve(path.dirname(full),name))+'.ts'):require(name),module,module.exports);
 return module.exports;
}
const F=load('lib/flight.ts');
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
 const base={home:far,edge:false,idle:0,typing:false,nest:false,arrived:true,visiting:false};
 const go=(s,i={})=>F.nextState(s,{...base,...i});
 assert.equal(go('home',{home:back}),'home');
 assert.equal(go('home'),'loose');
 assert.equal(go('loose',{arrived:false}),'loose','a saída termina antes de seguir');
 assert.equal(go('loose'),'follow');
 assert.equal(go('follow',{idle:799}),'follow');
 assert.equal(go('follow',{idle:800}),'perch');
 assert.equal(go('perch',{idle:3499}),'perch');
 assert.equal(go('perch',{idle:3500}),'sleep');
 assert.equal(go('sleep',{idle:3600}),'sleep');
 assert.equal(go('follow',{idle:60000}),'perch','pousa antes de dormir');assert.equal(go('perch',{idle:60000,arrived:false}),'perch');
 assert.equal(go('sleep',{idle:0}),'follow');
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
 // toque (ou só teclado): mora na borda, visita o toque e dorme em 2,5 s
 assert.equal(go('loose',{edge:true}),'loose');
 assert.equal(go('loose',{edge:true,visiting:true}),'follow');
 assert.equal(go('follow',{edge:true}),'loose');
 assert.equal(go('loose',{edge:true,idle:2500}),'sleep');
 assert.equal(go('sleep',{edge:true,idle:0}),'loose');
 console.log('PASS estados do voo');
}

// mola: chega, não passa da velocidade máxima e não explode com quadro longo
{
 const b={x:0,y:0,vx:0,vy:0};let top=0;
 for(let i=0;i<240;i++){F.spring(b,{x:900,y:300},1/60,F.CHASE);top=Math.max(top,Math.hypot(b.vx,b.vy))}
 near(b.x,900,1);near(b.y,300,1);assert.ok(top<=F.CHASE.max+1);
 const c={x:0,y:0,vx:0,vy:0};for(let i=0;i<80;i++)F.spring(c,{x:5000,y:0},0.1,F.CHASE);near(c.x,5000,2,'quadro longo');
 console.log('PASS mola');
}

// alvo: do lado oposto ao movimento, dentro da tela, e desviando do que o esconderia
{
 const at=(o={})=>F.followTarget({pointer:{x:700,y:450},heading:{x:1,y:0},boxes:[],view,size:190,angle:null,...o});
 const t=at();assert.ok(t.x<700-100,'atrás do ponteiro');near(Math.hypot(t.x-700,t.y-450),F.REACH,1);
 const card={left:380,top:300,right:690,bottom:620,kind:'solid'};
 const free=at({boxes:[card]});assert.ok(F.covered(F.bodyBox(free,190),[card])<0.35,'atrás do cartão ninguém o vê');
 // ponteiro no meio de um cartão grande: a linha estica até ele aparecer do lado de fora
 const wide={left:420,top:200,right:900,bottom:900,kind:'solid'},out=at({boxes:[wide]});assert.ok(F.covered(F.bodyBox(out,190),[wide])<0.35);assert.ok(out.reach>F.REACH);
 for(const pointer of[{x:4,y:4},{x:1436,y:896},{x:4,y:896}]){const p=at({pointer});assert.ok(p.x>=0&&p.x<=1440&&p.y>=0&&p.y<=900)}
 console.log('PASS alvo do voo');
}

// virar de lado: com folga, sem tremer quando o ponteiro está em cima dele
{
 assert.equal(F.facing(1,-200),-1);assert.equal(F.facing(1,-20),1);assert.equal(F.facing(-1,20),-1);assert.equal(F.facing(-1,200),1);
 console.log('PASS lado');
}

// círculos com o ponteiro viram looping; zigue-zague e tremidinha não
{
 const spin=(fn)=>{const c=F.watchCircles();let hits=0;for(let i=0;i<90;i++)if(c(fn(i),i*16))hits++;return hits};
 assert.equal(spin(i=>({x:500+80*Math.cos(i/6),y:400+80*Math.sin(i/6)}))>0,true);
 assert.equal(spin(i=>({x:500+i*10,y:400+(i%2)*40})),0,'zigue-zague');
 assert.equal(spin(i=>({x:500+3*Math.cos(i/3),y:400+3*Math.sin(i/3)})),0,'tremidinha');
 assert.equal(spin(i=>({x:i*12,y:400})),0,'reta');
 console.log('PASS círculos');
}

// pouso: prefere a beirada de um cartão, senão vaga livre, senão nada
{
 const card={left:300,top:500,right:900,bottom:800,kind:'solid'},from={x:600,y:380};
 const on=F.findPerch({from,size:190,boxes:[card],view});
 assert.equal(on.kind,'ledge');near(on.y+190*F.FEET,500,1,'pés na beirada');assert.ok(on.x>=300&&on.x<=900);
 const text={left:0,top:0,right:1440,bottom:500,kind:'text'};
 const gap=F.findPerch({from,size:190,boxes:[text],view});assert.equal(gap.kind,'gap');
 assert.equal(F.covered(F.wingBox(gap,190),[text]),0,'nem a asa em cima de texto');
 const p=F.findPerch({from,size:190,boxes:[{left:0,top:0,right:1440,bottom:900,kind:'text'}],view});
 assert.equal(p.kind,'edge');assert.ok(p.x<0+60||p.x>1440-60,'espia pela borda');
 console.log('PASS pouso');
}

// borda no celular: procura uma altura sem texto e não fica trocando
{
 const phone={width:390,height:844},size=150;
 assert.equal(F.edgeHeight({x:380,y:370,size,view:phone,boxes:[]}),370);
 const text={left:16,top:300,right:370,bottom:440,kind:'text'},y=F.edgeHeight({x:380,y:370,size,view:phone,boxes:[text]});
 assert.equal(F.covered(F.visible(F.wingBox({x:380,y},size),phone),[text]),0,'focinho sobre o texto');assert.ok(Math.abs(y-370)<260);
 assert.ok(F.visible(F.bodyBox({x:380,y:370},size),phone).right<=390);
 // cartões quase da largura da tela: a cabeça não fica atrás deles; sem vaga nenhuma, ele espera fora da tela
 const cards=(...tops)=>tops.map(([top,bottom])=>({left:16,top,right:374,bottom,kind:'solid'}));
 const head=(y,boxes)=>F.hiddenPart(F.visible(F.headBox({x:380,y},size,-1),phone),boxes);
 const list=cards([-60,280],[300,560],[720,900]),free=F.edgeHeight({x:380,y:300,size,view:phone,boxes:list});
 assert.ok(head(free,list)<=0.25,'cabeça tapada: '+head(free,list));assert.ok(free>560&&free<720,'não achou a vaga longe dali: '+free);
 assert.equal(F.edgeHeight({x:380,y:300,size,view:phone,boxes:cards([-60,280],[300,560],[580,900])}),null,'nenhuma vaga');
 const split=[{left:16,top:0,right:374,bottom:100,kind:'solid'},{left:16,top:110,right:374,bottom:300,kind:'solid'}];assert.ok(F.hiddenPart({left:300,right:360,top:70,bottom:140,kind:'solid'},split)>0.8,'dois cartões somam');
 const peek=F.edgePerch({x:380,y:300},phone,size,list);assert.ok(peek.y>560&&peek.x<390+size*0.2);
 const away=F.edgePerch({x:380,y:300},phone,size,cards([-60,280],[300,560],[580,900]));assert.ok(F.wingBox(away,size).left>=390,'pedaço à mostra');
 assert.ok(F.wingBox(F.edgePerch({x:20,y:300},phone,size,cards([0,844])),size).right<=0);
 console.log('PASS altura na borda');
}

// camada: em casa vazia (/servicos) ele nunca passa na frente da página; na ilha, troca sem salto
{
 const go=o=>F.layerMove({raised:true,painted:true,returning:false,launch:0.3,back:0,hidden:0,overHome:true,...o});
 assert.equal(go({}),'stay','ainda na frente da ilha');
 assert.equal(go({overHome:false}),'now','saiu da ilha: dali em diante, atrás do texto e dos cartões');
 assert.equal(go({overHome:false,hidden:0.3}),'fade','encostou num cartão');
 assert.equal(go({launch:1}),'fade','a saída acabou em cima da ilha');
 assert.equal(go({raised:false,launch:1}),'stay');
 assert.equal(go({raised:false,returning:true,overHome:false}),'now');
 assert.equal(go({raised:false,returning:true,back:0.2,hidden:0.6}),'stay');
 assert.equal(go({raised:false,returning:true,back:0.6,hidden:0.6}),'fade');
 for(const returning of[true,false])assert.equal(go({painted:false,raised:false,returning,back:0.9}),'stay');
 assert.equal(go({painted:false}),'now');
 console.log('PASS camada do voo');
}

// clique: nunca disputa com link, botão ou texto selecionado
{
 assert.equal(F.tapReaction({interactive:true,selecting:false,distance:10}),'nod');
 assert.equal(F.tapReaction({interactive:false,selecting:true,distance:10}),null);
 assert.equal(F.tapReaction({interactive:false,selecting:false,distance:60}),'pirouette');
 assert.equal(F.tapReaction({interactive:false,selecting:false,distance:600}),'dive');
 console.log('PASS toque');
}

// linha: presa nas duas pontas, frouxa cai, esticada fica reta
{
 const a={x:100,y:100},b={x:400,y:100};
 const loose=F.makeRope(a,b);for(let i=0;i<300;i++)F.stepRope(loose,a,b,360,1/60);
 assert.equal(loose.points.length,10);near(loose.points[0].x,100,0.01);near(loose.points[9].x,400,0.01);
 assert.ok(loose.points[5].y>130,'barriga da linha frouxa');
 const tight=F.makeRope(a,b);for(let i=0;i<300;i++)F.stepRope(tight,a,b,300,1/60);assert.ok(tight.points[5].y<125,'esticada');
 const free=F.makeRope(a,b);for(let i=0;i<30;i++)F.stepRope(free,a,null,360,1/60);assert.ok(free.points[9].y>120,'ponta solta cai');
 const path=F.ropePath(loose.points);assert.match(path,/^M[\d.-]+ [\d.-]+(Q[\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+)+/);assert.ok(!/NaN/.test(path));
 F.stepRope(loose,{x:3000,y:0},{x:0,y:900},400,0.5);assert.ok(!/NaN/.test(F.ropePath(loose.points)));
 console.log('PASS linha de luz');
}

// qualidade: primeiro perde nitidez, só depois some
{
 assert.equal(F.nextQuality(0,16.7),0);assert.equal(F.nextQuality(0,25),1);assert.equal(F.nextQuality(1,25),2);
 assert.equal(F.nextQuality(2,33.4),2,'aparelho em economia de energia, travado em 30 quadros, não perde o Zefim');
 assert.equal(F.nextQuality(2,45),3);assert.equal(F.nextQuality(1,16),1,'não volta a subir e fica piscando');
 console.log('PASS qualidade');
}
