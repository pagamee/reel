import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_stagionale"; TITLE="Il TFR della stagione"
BEATS=[H,
 {"id":"b02","visual":"season","say":"Andrea fa la stagione estiva in un hotel: sei mesi, da maggio a ottobre.","text":"ANDREA FA LA STAGIONE IN HOTEL: [g]6 MESI[/g], DA MAGGIO A OTTOBRE"},
 {"id":"b03","visual":"boss","say":"Ultimo giorno. Il direttore: «Il TFR? Per sei mesi non ti spetta niente.»","text":"«IL TFR? PER 6 MESI [r]NON TI SPETTA NIENTE[/r]»"},
 W("b04"),
 {"id":"b05","visual":"law","say":"Il TFR spetta per ogni rapporto di lavoro dipendente, di qualsiasi durata.","text":"IL TFR SPETTA PER OGNI RAPPORTO DI LAVORO, [g]DI QUALSIASI DURATA[/g]"},
 {"id":"b06","visual":"law","say":"Anche a tempo determinato. Anche stagionale.","text":"[g]ANCHE A TERMINE, ANCHE STAGIONALE[/g]"},
 {"id":"b07","visual":"jar","say":"Ogni anno ne matura circa una mensilità. Per sei mesi, quasi mezzo stipendio.","text":"OGNI ANNO MATURA CIRCA [g]UNA MENSILITÀ[/g]: PER 6 MESI, [g]QUASI MEZZO STIPENDIO[/g]"},
 {"id":"b08","visual":"past","say":"E se non te l'hanno mai pagato, puoi recuperare anche le stagioni passate. In genere, entro cinque anni.","text":"MAI PAGATO? [g]RECUPERI ANCHE LE STAGIONI PASSATE[/g], IN GENERE ENTRO 5 ANNI"},
 {"id":"b09","visual":"cede","say":"Il direttore ci ripensa. «Va bene, te lo metto in busta.»","text":"IL DIRETTORE CI RIPENSA. «VA BENE, [g]TE LO METTO IN BUSTA[/g]»"},
]+CTA2("b10","b11","Lavori a stagione, e il TFR non l'hai mai visto?","LAVORI A STAGIONE E IL TFR [r]NON L'HAI MAI VISTO[/r]?")
ART=r'''
const sun=(x,y,r)=>{let s=cir(0,0,r,"#fde68a",8);for(let i=0;i<10;i++){const a=i*Math.PI/5;s+=ln(Math.cos(a)*r*1.25,Math.sin(a)*r*1.25,Math.cos(a)*r*1.6,Math.sin(a)*r*1.6,8,GOLD);}return G(s,`translate(${x},${y})`);};
ART.hook=sceneHook(G(sun(0,0,50),"translate(180,-470)"));
ART.season=b=>
  monthsGrid(140,660,800,12,4,[null,null,null,null,b[0]+":MAGGIO",b[0]+":MAGGIO+0.15",b[0]+":MAGGIO+0.3",b[0]+":MAGGIO+0.45",b[0]+":MAGGIO+0.6",b[0]+":OTTOBRE"],{title:"STAGIONE",col:GREEN})+
  guy({x:540,y:1800,s:0.42,look:0,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"NIENTE",at:b=>b[0]+":NIENTE",extra:b=>sun(220,1180,60)});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2120",line:"in ogni caso|di cessazione",p1:"OGNI RAPPORTO, OGNI DURATA",c1:b=>b[0]+":DURATA",p2:"ANCHE STAGIONALE",c2:b=>b[1]+":STAGIONALE"});
ART.jar=b=>
  jar(330,1150,620,[{m:"",from:b[0]+":MATURA"},{m:"",from:b[0]+":MATURA+0.3"},{m:"",from:b[0]+":MESI"}])+
  A(pill(770,900,420,"1 ANNO ≈ 1 MESE",GREEN),{from:b[0]+":MENSILITÀ",inn:"stamp"})+
  A(pill(770,1040,420,"6 MESI ≈ ½",GREEN),{from:b[0]+":QUASI",inn:"stamp"})+
  guy({x:800,y:1800,s:0.45,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.past=b=>
  A(G(jar(0,0,260,[{m:"",from:b[0]+"+0.1"}])+txt(0,190,"2024",44,INK),"translate(230,1050)"),{from:b[0]+"+0.1",inn:"pop"})+
  A(G(jar(0,0,260,[{m:"",from:b[0]+"+0.4"}])+txt(0,190,"2025",44,INK),"translate(540,1050)"),{from:b[0]+":RECUPERI",inn:"pop"})+
  A(G(jar(0,0,260,[{m:"",from:b[0]+"+0.7"}])+txt(0,190,"2026",44,INK),"translate(850,1050)"),{from:b[0]+":STAGIONI",inn:"pop"})+
  guy({x:540,y:1800,s:0.42,look:0,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("BUSTA");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["STAGIONALE", "[r]E NIENTE TFR[/r]?", "[g]TI SPETTA LO STESSO[/g]."]
COVER_ART='    coverPair(G(sun(0,0,50),"translate(200,-470)"))'
