import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_acconti"; TITLE="Lo stipendio a rate"
BEATS=[H,
 {"id":"b02","visual":"slip","say":"Andrea dovrebbe prendere millequattrocento euro al mese.","text":"ANDREA DOVREBBE PRENDERE [g]1.400 €[/g] AL MESE"},
 {"id":"b03","visual":"acconti","say":"Ma da sei mesi gli arrivano solo acconti: trecento, cinquecento, quando va bene ottocento.","text":"MA DA 6 MESI ARRIVANO SOLO [r]ACCONTI[/r]: 300, 500, QUANDO VA BENE 800"},
 {"id":"b04","visual":"boss","say":"«Intanto prendi questi. Il resto, prima o poi.»","text":"«INTANTO PRENDI QUESTI. [r]IL RESTO, PRIMA O POI[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Lo stipendio va pagato tutto, alla scadenza. Gli acconti non cancellano il resto.","text":"LO STIPENDIO VA PAGATO [g]TUTTO, ALLA SCADENZA[/g]. GLI ACCONTI NON CANCELLANO IL RESTO"},
 {"id":"b07","visual":"law","say":"E su quello che manca maturano interessi e rivalutazione.","text":"SU QUELLO CHE MANCA MATURANO [g]INTERESSI E RIVALUTAZIONE[/g]"},
 {"id":"b08","visual":"calc","say":"In sei mesi mancano più di cinquemila euro.","text":"IN 6 MESI MANCANO [r]OLTRE 5.000 €[/r]"},
 {"id":"b09","visual":"decree","say":"E con le buste paga si può chiedere al giudice un decreto ingiuntivo.","text":"CON LE BUSTE PAGA SI CHIEDE UN [g]DECRETO INGIUNTIVO[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, saldo tutto.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]SALDO TUTTO[/g]»"},
]+CTA2("b11","b12","Ti pagano a rate, quando gli va?","TI PAGANO [r]A RATE, QUANDO GLI VA[/r]?")
ART=r'''
ART.hook=sceneHook(G(envelope(0,0,180,-8,true),"translate(90,-560)"));
ART.slip=b=>
  payslipDoc(110,660,560,720,[["Netto","1.400 €",GREEN],["Pagato","?",RED]],-3)+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.acconti=b=>
  A(G(envelope(0,0,250,-6,true)+txt(125,230,"300 €",64,RED),"translate(80,760)"),{from:b[0]+":300",inn:"pop"})+
  A(G(envelope(0,0,250,4,true)+txt(125,230,"500 €",64,RED),"translate(410,720)"),{from:b[0]+":500",inn:"pop"})+
  A(G(envelope(0,0,250,-3,true)+txt(125,230,"800 €",64,RED),"translate(740,760)"),{from:b[0]+":800",inn:"pop"})+
  guy({x:540,y:1800,s:0.55,look:0,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"PRIMA O POI",at:b=>b[0]+":PRIMA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2099",line:"retribuzione|alla scadenza",p1:"TUTTO, ALLA SCADENZA",c1:b=>b[0]+":TUTTO",p2:"+ INTERESSI E RIVALUTAZIONE",c2:b=>b[1]+":INTERESSI"});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"6 MESI",70,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1010,"−5.000 €",100,RED),{from:b[0]+":OLTRE",inn:"stamp"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.decree=b=>
  A(decreeDoc(620,680,330,440,5),{from:b[0]+":DECRETO",inn:"pop"})+
  payslipDoc(110,700,380,480,[["Netto","1.400 €"]],-6)+
  guy({x:540,y:1790,s:0.55,look:0,face:'smirk',brows:'sly',l:[-150,-60],bendL:30,lh:'open',r:[150,-60],bendR:30,rh:'open'});
ART.cede=sceneCede("SALDO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["LO STIPENDIO", "[r]A RATE[/r]?", "[g]IL RESTO TI SPETTA[/g]."]
COVER_ART='    coverPair(G(envelope(0,0,180,-8,true),"translate(130,-560)"))'
