import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_ccnl_minimi"; TITLE="Il contratto collettivo che ti paga troppo poco"
BEATS=[H,
 {"id":"b02","visual":"job","say":"Andrea fa il magazziniere, a tempo pieno, per novecento euro al mese.","text":"ANDREA FA IL MAGAZZINIERE A TEMPO PIENO PER [r]900 € AL MESE[/r]"},
 {"id":"b03","visual":"ccnl","say":"Il contratto collettivo che gli applicano ha minimi molto più bassi di quelli del suo settore.","text":"IL CCNL APPLICATO HA [r]MINIMI MOLTO PIÙ BASSI[/r] DI QUELLI DEL SUO SETTORE"},
 {"id":"b04","visual":"boss","say":"«È un contratto collettivo regolare. Ti pago quello che dice.»","text":"«È UN CCNL REGOLARE. [r]TI PAGO QUELLO CHE DICE[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"La Costituzione dice che la paga deve essere proporzionata al lavoro, e sufficiente per una vita dignitosa.","text":"PER LA COSTITUZIONE LA PAGA DEVE ESSERE [g]PROPORZIONATA[/g] E [g]SUFFICIENTE[/g]"},
 {"id":"b07","visual":"law","say":"E nel duemilaventitré la Cassazione lo ha ribadito: se il contratto applicato non lo garantisce, il giudice può riconoscerti una paga più alta.","text":"CASSAZIONE 2023: SE IL CCNL NON LO GARANTISCE, [g]IL GIUDICE PUÒ ALZARE LA PAGA[/g]"},
 {"id":"b08","visual":"compare","say":"Prendendo come riferimento, per esempio, i contratti collettivi del settore più rappresentativi.","text":"PRENDENDO COME RIFERIMENTO, PER ESEMPIO, [g]I CCNL PIÙ RAPPRESENTATIVI[/g]"},
 {"id":"b09","visual":"diff","say":"E le differenze arretrate si possono recuperare, in genere fino a cinque anni.","text":"E LE DIFFERENZE ARRETRATE [g]SI RECUPERANO[/g], IN GENERE FINO A 5 ANNI"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, adeguiamo la paga.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]ADEGUIAMO LA PAGA[/g]»"},
]+CTA("b11","b12","Il tuo stipendio è troppo basso per il lavoro che fai?","IL TUO STIPENDIO È [r]TROPPO BASSO[/r] PER IL LAVORO CHE FAI?")
ART=r'''
ART.hook=sceneHook(G(paper(0,0,170,220,`<rect x="0" y="0" width="124" height="40" fill="${RED_SOFT}"/>`+txt(62,140,"CCNL",44,RED)),"translate(70,-640) rotate(-8 85 110)"));
ART.job=b=>
  cardboardBox(90,1140,300)+cardboardBox(130,960,250)+
  A(pill(720,820,460,"900 € AL MESE",RED),{from:b[0]+":900",inn:"stamp"})+
  guy({x:720,y:1800,s:0.6,look:-0.2,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.ccnl=b=>
  contractDoc(90,660,380,500,-5,{big:"CCNL X",bigCol:RED,sub:"minimi bassi"})+
  A(contractDoc(590,660,380,500,4,{big:"SETTORE",bigCol:GREEN,sub:"minimi giusti"}),{from:b[0]+":SETTORE",inn:"pop"})+
  guy({x:540,y:1800,s:0.45,look:0,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"È REGOLARE",at:b=>b[0]+":REGOLARE"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"COSTITUZIONE",art:"ART. 36",line:"proporzionata|e sufficiente",p1:"PROPORZIONATA E SUFFICIENTE",c1:b=>b[0]+":PROPORZIONATA",p2:"IL GIUDICE PUÒ ALZARLA",c2:b=>b[1]+":GIUDICE"});
ART.compare=b=>
  hoursBar(110,820,860,"CCNL APPLICATO",5,RED,RED_SOFT,b[0])+
  hoursBar(110,960,860,"CCNL DI RIFERIMENTO",10,GREEN,GREEN_SOFT,b[0]+":RAPPRESENTATIVI")+
  guy({x:540,y:1800,s:0.55,look:0,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.diff=b=>
  calculator(130,700,300,-6)+
  A(txt(720,900,"DIFFERENZE",76,GREEN),{from:b[0]+":DIFFERENZE",inn:"stamp"})+
  A(coin(620,1060,48)+coin(730,1030,40)+coin(830,1070,44),{from:b[0]+":RECUPERANO",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("ADEGUIAMO");
ART.cta=sceneCTA;
'''
COVER_TITLE=["IL TUO CCNL","[r]TI PAGA TROPPO POCO[/r]?","[g]LA PAGA SI PUÒ ALZARE[/g]."]
COVER_ART='    coverPair(G(paper(0,0,170,220,`<rect x="0" y="0" width="124" height="40" fill="${RED_SOFT}"/>`+txt(62,140,"CCNL",44,RED)),"translate(110,-640) rotate(-8 85 110)"))'
