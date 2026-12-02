import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_divisa"; TITLE="Il tempo per mettersi la divisa"
BEATS=[H,
 {"id":"b02","visual":"locker","say":"Ogni mattina, Andrea deve indossare la divisa, negli spogliatoi dell'azienda.","text":"OGNI MATTINA ANDREA DEVE METTERSI LA [r]DIVISA[/r] NEGLI SPOGLIATOI"},
 {"id":"b03","visual":"badge","say":"Ma il badge si timbra solo dopo: con la divisa già addosso.","text":"MA IL BADGE SI TIMBRA [r]SOLO DOPO[/r], CON LA DIVISA GIÀ ADDOSSO"},
 {"id":"b04","visual":"boss","say":"«Cambiarti è affar tuo. Il lavoro comincia quando timbri.»","text":"«CAMBIARTI È AFFAR TUO. [r]IL LAVORO COMINCIA QUANDO TIMBRI[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Secondo la Cassazione, se è l'azienda a decidere quando e dove cambiarti, quel tempo è, di regola, orario di lavoro.","text":"SE L'AZIENDA DECIDE [g]QUANDO E DOVE[/g] CAMBIARTI, [g]È ORARIO DI LAVORO[/g]"},
 {"id":"b07","visual":"law","say":"E quindi va pagato. Anche il tempo per toglierla, a fine turno.","text":"E VA PAGATO. [g]ANCHE PER TOGLIERLA[/g], A FINE TURNO"},
 {"id":"b08","visual":"calc","say":"Dieci minuti prima e dieci dopo, ogni giorno: in un anno sono più di settanta ore.","text":"10 MINUTI PRIMA E 10 DOPO, OGNI GIORNO: [g]OLTRE 70 ORE L'ANNO[/g]"},
 {"id":"b09","visual":"proofs","say":"Il consiglio: annota gli orari reali di ingresso, e conserva le regole aziendali sulle divise.","text":"ANNOTA GLI [g]ORARI DI INGRESSO[/g] E CONSERVA LE [g]REGOLE SULLE DIVISE[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, da domani si timbra prima.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]SI TIMBRA PRIMA[/g]»"},
]+CTA("b11","b12","Ti cambi al lavoro, ma prima di timbrare?","TI CAMBI AL LAVORO, MA [r]PRIMA DI TIMBRARE[/r]?")
ART=r'''
const overall=(x,y,s=1,col="#93c5fd")=>G(pth("M -60 -120 L -130 -80 L -105 -10 L -70 -30 L -70 130 L 70 130 L 70 -30 L 105 -10 L 130 -80 L 60 -120 Q 0 -80 -60 -120 Z",col,7)+
  rct(-40,0,80,56,6,"none",5)+ln(0,-96,0,130,4,"#1e3a8a"),`translate(${x},${y}) scale(${s})`);
const locker=(x,y,w,h)=>G(`<rect x="10" y="12" width="${w}" height="${h}" rx="10" fill="${SHADOW}"/>`+rct(0,0,w,h,10,"#cbd5e1",7)+
  ln(w*0.2,h*0.08,w*0.8,h*0.08,6)+ln(w*0.2,h*0.13,w*0.8,h*0.13,6)+cir(w*0.82,h*0.5,10,INK,0),`translate(${x},${y})`);
ART.hook=sceneHook(G(overall(0,0,0.75),"translate(170,-470)"));
ART.locker=b=>
  locker(90,680,200,600)+locker(300,680,200,600)+
  A(overall(760,900,1.25),{from:b[0]+":DIVISA",inn:"pop"})+
  guy({x:760,y:1800,s:0.5,look:-0.3,face:'flat',brows:'worried',l:[-30,200],r:[30,200]});
ART.badge=b=>
  block(90,760,430,120,RED_SOFT,"CAMBIO: GRATIS",RED)+
  A(block(540,760,450,120,GREEN_SOFT,"TIMBRATO",GREEN),{from:b[0]+":DOPO",inn:"slide"})+
  A(badgeCard(640,1000,220,5),{from:b[0]+":TIMBRA",inn:"pop"})+
  overall(300,1080,0.9)+
  guy({x:420,y:1800,s:0.45,look:0.3,face:'flat',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"AFFAR TUO",at:b=>b[0]+":AFFAR"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CASSAZIONE",art:"TEMPO TUTA",line:"orario|di lavoro",p1:"QUANDO E DOVE: LO DECIDE L'AZIENDA",c1:b=>b[0]+":QUANDO",p2:"= ORARIO PAGATO",c2:b=>b[1]+":PAGATO"});
ART.calc=b=>
  clock(300,900,170,8,10)+
  A(txt(760,850,"10' + 10'",80,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(760,990,"70+ ORE",100,GREEN),{from:b[0]+":OLTRE",inn:"stamp"})+
  A(coin(660,1110,48)+coin(770,1080,40)+coin(870,1120,44),{from:b[0]+":70",inn:"drop"})+
  guy({x:420,y:1800,s:0.5,look:0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.proofs=b=>
  A(clipboard(110,700,300,-5),{from:b[0]+":ORARI",inn:"pop"})+
  A(folder(540,760,400,"REGOLE DIVISE",4),{from:b[0]+":REGOLE",inn:"pop"})+
  guy({x:740,y:1800,s:0.5,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("PRIMA");
ART.cta=sceneCTA;
'''
COVER_TITLE=["TI CAMBI [r]PRIMA[/r]","[r]DI TIMBRARE[/r]?","[g]QUEL TEMPO SI PAGA[/g]."]
COVER_ART='    coverPair(G(overall(0,0,0.75),"translate(170,-470)"))'
