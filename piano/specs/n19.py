import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_impiegato"; TITLE="Sei impiegato: gli straordinari non ti spettano?"
BEATS=[H,
 {"id":"b02","visual":"office","say":"Andrea fa l'impiegato. Entra alle nove, e ogni sera esce alle otto.","text":"ANDREA FA L'IMPIEGATO. ENTRA ALLE 9 E OGNI SERA [r]ESCE ALLE 20[/r]"},
 {"id":"b03","visual":"boss","say":"«Sei impiegato, mica operaio. Gli straordinari non ti spettano.»","text":"«SEI IMPIEGATO, MICA OPERAIO. GLI STRAORDINARI [r]NON TI SPETTANO[/r]»"},
 W("b04"),
 {"id":"b05","visual":"law","say":"Le regole sull'orario di lavoro valgono per gli operai e per gli impiegati.","text":"LE REGOLE SULL'ORARIO VALGONO [g]PER OPERAI E IMPIEGATI[/g]"},
 {"id":"b06","visual":"law","say":"Oltre l'orario normale c'è lo straordinario. E va pagato con la maggiorazione del contratto collettivo.","text":"OLTRE L'ORARIO NORMALE È STRAORDINARIO: [g]CON LA MAGGIORAZIONE DEL CCNL[/g]"},
 {"id":"b07","visual":"except","say":"Le eccezioni sono poche: i dirigenti, e chi decide davvero da solo il proprio orario.","text":"ECCEZIONI: [r]DIRIGENTI[/r] E CHI [r]DECIDE DA SOLO[/r] IL PROPRIO ORARIO"},
 {"id":"b08","visual":"calc","say":"Due ore in più al giorno sono dieci a settimana. In un anno, più di quattrocento ore.","text":"2 ORE IN PIÙ AL GIORNO: IN UN ANNO [g]OLTRE 400 ORE[/g]"},
 {"id":"b09","visual":"proofs","say":"Il consiglio: tieni traccia degli orari. Badge, mail inviate, accessi al computer.","text":"TIENI TRACCIA: [g]BADGE[/g], [g]MAIL[/g], [g]ACCESSI AL PC[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, te le pago.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TE LE PAGO[/g]»"},
]+CTA("b11","b12","Sei impiegato e resti ogni sera gratis?","SEI IMPIEGATO E RESTI [r]OGNI SERA GRATIS[/r]?")
ART=r'''
ART.hook=sceneHook(G(clock(0,0,70,8,0),"translate(170,-470)"));
ART.office=b=>
  windowNight(110,660,320,280)+
  A(G(clock(0,0,120,8,0)+txt(0,190,"20:00",64,RED),"translate(760,800)"),{from:b[0]+":20",inn:"pop"})+
  desk(120,1380,620)+monitor(430,1380,380,true)+
  guy({x:890,y:1800,s:0.5,look:-0.4,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"NON TI SPETTANO",at:b=>b[0]+":SPETTANO"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 66/2003",art:"ORARIO",line:"operai|e impiegati",p1:"OPERAI E IMPIEGATI",c1:b=>b[0]+":OPERAI",p2:"+ MAGGIORAZIONE DEL CCNL",c2:b=>b[1]+":MAGGIORAZIONE"});
ART.except=b=>
  A(pill(540,760,780,"DIRIGENTI",RED),{from:b[0]+":DIRIGENTI",inn:"stamp"})+
  A(pill(540,900,780,"CHI DECIDE DA SOLO L'ORARIO",RED),{from:b[0]+":DECIDE",inn:"stamp"})+
  A(pill(540,1080,780,"TUTTI GLI ALTRI: SPETTANO",GREEN),{from:b[0]+":ORARIO+0.3",inn:"stamp"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,860,"2 ORE × GIORNO",60,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1000,"400+ ORE",100,GREEN),{from:b[0]+":OLTRE",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":400",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.proofs=b=>
  A(badgeCard(110,820,240,-6),{from:b[0]+":BADGE",inn:"pop"})+
  A(mailIcon(420,760,280,"20:14",4),{from:b[0]+":MAIL",inn:"pop"})+
  A(monitor(860,1160,240,true),{from:b[0]+":ACCESSI",inn:"pop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("PAGO");
ART.cta=sceneCTA;
'''
COVER_TITLE=["«SEI [r]IMPIEGATO[/r],","NIENTE STRAORDINARI»?","[g]FALSO[/g]."]
COVER_ART='    coverPair(G(clock(0,0,70,8,0),"translate(170,-470)"))'
