import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_cessione"; TITLE="L'azienda cambia padrone"
BEATS=[H,
 {"id":"b02","visual":"sold","say":"L'azienda di Andrea viene venduta a un nuovo proprietario.","text":"L'AZIENDA DI ANDREA [r]VIENE VENDUTA[/r] A UN NUOVO PROPRIETARIO"},
 {"id":"b03","visual":"sold","say":"E Andrea aspetta ancora due stipendi.","text":"E ANDREA ASPETTA ANCORA [r]2 STIPENDI[/r]"},
 {"id":"b04","visual":"boss","say":"Il nuovo capo: «Gli arretrati chiedili al vecchio. Io non c'entro.»","text":"«GLI ARRETRATI CHIEDILI AL VECCHIO. [r]IO NON C'ENTRO[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Quando un'azienda passa di mano, il rapporto di lavoro continua con il nuovo proprietario.","text":"SE L'AZIENDA PASSA DI MANO, [g]IL RAPPORTO CONTINUA[/g] CON IL NUOVO"},
 {"id":"b07","visual":"law","say":"E per i crediti che avevi, vecchio e nuovo proprietario rispondono insieme.","text":"PER I TUOI CREDITI, [g]VECCHIO E NUOVO RISPONDONO INSIEME[/g]"},
 {"id":"b08","visual":"both","say":"Quindi Andrea può chiedere gli arretrati a tutti e due.","text":"ANDREA PUÒ CHIEDERE GLI ARRETRATI [g]A TUTTI E DUE[/g]"},
 {"id":"b09","visual":"cede","say":"Il nuovo capo ci ripensa. «Va bene, li paghiamo noi.»","text":"IL NUOVO CAPO CI RIPENSA. «VA BENE, [g]LI PAGHIAMO NOI[/g]»"},
]+CTA2("b10","b11","L'azienda ha cambiato padrone, e ti devono ancora soldi?","L'AZIENDA HA CAMBIATO PADRONE E [r]TI DEVONO ANCORA SOLDI[/r]?")
ART=r'''
const firm=(x,y,label,col=INK)=>G(bankBuilding(0,0,260,"")+fitTxt(0,110,label,300,44,col),`translate(${x},${y})`);
ART.hook=sceneHook(G(house(0,0,170),"translate(170,-430)"));
ART.sold=b=>
  firm(260,1000,"VECCHIO")+
  A(pth("M 430 900 L 620 900 M 590 870 L 620 900 L 590 930","none",10,INK),{from:b[0]+":VENDUTA",inn:"fade"})+
  A(firm(820,1000,"NUOVO",INDIGO),{from:b[0]+":NUOVO",inn:"pop"})+
  A(stamp(540,700,"VENDUTA",-6),{from:b[0]+":VENDUTA",inn:"stamp"})+
  A(pill(540,1250,520,"2 STIPENDI ARRETRATI",RED),{from:b[1]+":2",inn:"stamp"})+
  guy({x:540,y:1800,s:0.42,look:0,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"IO NON C'ENTRO",at:b=>b[0]+":ENTRO"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2112",line:"trasferimento|d'azienda",p1:"IL RAPPORTO CONTINUA",c1:b=>b[0]+":CONTINUA",p2:"VECCHIO + NUOVO: INSIEME",c2:b=>b[1]+":INSIEME"});
ART.both=b=>
  firm(220,1000,"VECCHIO")+firm(860,1000,"NUOVO",INDIGO)+
  A(pth("M 470 1250 L 300 1120 M 300 1160 L 300 1120 L 340 1120","none",10,GREEN)+pth("M 610 1250 L 780 1120 M 780 1160 L 780 1120 L 740 1120","none",10,GREEN),{from:b[0]+":TUTTI",inn:"fade"})+
  guy({x:540,y:1800,s:0.55,look:0,face:'smirk',brows:'sly',l:[-160,-100],bendL:30,lh:'point',r:[160,-100],bendR:30,rh:'point'});
ART.cede=sceneCede("PAGHIAMO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["L'AZIENDA", "[r]CAMBIA PADRONE[/r]?", "[g]GLI ARRETRATI TI SPETTANO[/g]."]
COVER_ART='    coverPair(G(house(0,0,170),"translate(200,-430)"))'
