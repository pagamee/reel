import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H2,W,CTA2
SLUG="reel_fattura_120"; TITLE="Pagato a 120 giorni"
BEATS=[H2,
 {"id":"b02","visual":"van","say":"Andrea ha una piccola ditta di trasporti, e lavora per un grande cliente.","text":"ANDREA HA UNA [g]PICCOLA DITTA DI TRASPORTI[/g] E LAVORA PER UN GRANDE CLIENTE"},
 {"id":"b03","visual":"days","say":"Ogni fattura viene pagata dopo centoventi giorni. Quando va bene.","text":"OGNI FATTURA PAGATA [r]DOPO 120 GIORNI[/r]. QUANDO VA BENE"},
 {"id":"b04","visual":"boss","say":"«Da noi si paga così. Se non ti sta bene, ne trovo un altro.»","text":"«DA NOI SI PAGA COSÌ. [r]SE NON TI STA BENE, NE TROVO UN ALTRO[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Tra imprese, per andare oltre sessanta giorni serve un accordo espresso. E se è gravemente iniquo, non vale.","text":"OLTRE 60 GIORNI SERVE [g]UN ACCORDO ESPRESSO[/g]. SE È GRAVEMENTE INIQUO, [g]NON VALE[/g]"},
 {"id":"b07","visual":"law","say":"E per ogni giorno di ritardo maturano gli interessi di mora.","text":"E PER OGNI GIORNO DI RITARDO, [g]INTERESSI DI MORA[/g]"},
 {"id":"b08","visual":"calc","say":"Su anni di fatture, sono migliaia di euro di interessi mai chiesti.","text":"SU ANNI DI FATTURE, [g]MIGLIAIA DI EURO[/g] DI INTERESSI MAI CHIESTI"},
 {"id":"b09","visual":"cede","say":"Il cliente ci ripensa. «Va bene, sessanta giorni.»","text":"IL CLIENTE CI RIPENSA. «VA BENE, [g]60 GIORNI[/g]»"},
]+CTA2("b10","b11","Le tue fatture te le pagano sempre in ritardo?","LE TUE FATTURE [r]TE LE PAGANO SEMPRE IN RITARDO[/r]?")
ART=r'''
ART.hook=sceneHook(G(van(0,0,0.55),"translate(160,-400)"));
ART.van=b=>
  van(330,1300,1.2)+
  A(G(bankBuilding(0,0,300,"")+fitTxt(0,120,"CLIENTE",320,46,INDIGO),"translate(780,1000)"),{from:b[0]+":CLIENTE",inn:"pop"})+
  guy({x:560,y:1800,s:0.45,look:0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.days=b=>
  hoursBar(110,820,860,"30 GIORNI",3,GREEN,GREEN_SOFT,b[0])+
  hoursBar(110,960,860,"120 GIORNI",12,RED,RED_SOFT,b[0]+":120")+
  guy({x:540,y:1800,s:0.55,look:0,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"120 GIORNI",at:b=>b[0]+":COSÌ"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 231/2002",art:"ARTT. 4 E 7",line:"termini|di pagamento",p1:"OLTRE 60 GG: ACCORDO ESPRESSO",c1:b=>b[0]+":ACCORDO",p2:"+ INTERESSI DI MORA",c2:b=>b[1]+":INTERESSI"});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"ANNI DI FATTURE",60,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1010,"MIGLIAIA DI €",76,GREEN),{from:b[0]+":MIGLIAIA",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":INTERESSI",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("60");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["FATTURE PAGATE", "[r]A 120 GIORNI[/r]?", "[g]NON SEMPRE È LEGALE[/g]."]
COVER_ART='    coverPair(G(van(0,0,0.55),"translate(200,-400)"))'
