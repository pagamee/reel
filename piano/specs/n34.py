import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_badante"; TITLE="Il TFR di colf e badanti"
BEATS=[H,
 {"id":"b02","visual":"home","say":"Per quattro anni Andrea ha fatto il badante a un signore anziano, giorno e notte.","text":"PER 4 ANNI ANDREA HA FATTO IL [g]BADANTE[/g], GIORNO E NOTTE"},
 {"id":"b03","visual":"home","say":"Poi il signore va in una casa di riposo, e il rapporto finisce.","text":"POI IL SIGNORE VA IN UNA CASA DI RIPOSO: [r]IL RAPPORTO FINISCE[/r]"},
 {"id":"b04","visual":"boss","say":"Il figlio: «Il TFR? Non siamo mica un'azienda.»","text":"«IL TFR? [r]NON SIAMO MICA UN'AZIENDA[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Il TFR spetta anche a colf e badanti. Lo prevede il loro contratto collettivo.","text":"IL TFR SPETTA [g]ANCHE A COLF E BADANTI[/g]: LO PREVEDE IL LORO CCNL"},
 {"id":"b07","visual":"law","say":"E per chi vive in casa, si calcola anche sul valore di vitto e alloggio.","text":"PER CHI VIVE IN CASA, CONTANO ANCHE [g]VITTO E ALLOGGIO[/g]"},
 {"id":"b08","visual":"calc","say":"Dopo quattro anni, possono essere diverse migliaia di euro.","text":"DOPO 4 ANNI, POSSONO ESSERE [g]DIVERSE MIGLIAIA DI EURO[/g]"},
 {"id":"b09","visual":"cede","say":"Il figlio ci ripensa. «Va bene, facciamo i conti.»","text":"IL FIGLIO CI RIPENSA. «VA BENE, [g]FACCIAMO I CONTI[/g]»"},
]+CTA2("b10","b11","Hai fatto la colf o il badante, e il TFR non è mai arrivato?","COLF O BADANTE, E [r]IL TFR NON È MAI ARRIVATO[/r]?")
ART=r'''
ART.hook=sceneHook(G(house(0,0,170,"#fde68a"),"translate(170,-430)"));
ART.home=b=>
  house(330,1300,420,"#fde68a")+
  A(G(paper(0,0,300,240,txt(127,80,"4 ANNI",64,GREEN)+txt(127,170,"giorno e notte",34,"#52525b")),"translate(620,700) rotate(4 150 120)"),{from:b[0]+":4",inn:"pop"})+
  A(stamp(330,800,"FINE RAPPORTO",-8),{from:b[1]+":FINISCE",inn:"stamp"})+
  guy({x:800,y:1800,s:0.55,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"NON SIAMO UN'AZIENDA",at:b=>b[0]+":AZIENDA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CCNL",art:"LAVORO DOMESTICO",line:"TFR|colf e badanti",p1:"TFR ANCHE A COLF E BADANTI",c1:b=>b[0]+":COLF",p2:"+ VITTO E ALLOGGIO",c2:b=>b[1]+":VITTO"});
ART.calc=b=>
  jar(330,1150,620,[{m:"",from:b[0]+"+0.2"},{m:"",from:b[0]+"+0.5"},{m:"",from:b[0]+"+0.8"},{m:"",from:b[0]+":MIGLIAIA"}])+
  A(txt(770,980,"4 ANNI",70,INK),{from:b[0]+":4",inn:"pop"})+
  A(txt(770,1100,"MIGLIAIA DI €",64,GREEN),{from:b[0]+":MIGLIAIA",inn:"stamp"})+
  guy({x:800,y:1800,s:0.45,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("CONTI");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["COLF O BADANTE", "[r]E NIENTE TFR[/r]?", "[g]TI SPETTA ANCHE A TE[/g]."]
COVER_ART='    coverPair(G(house(0,0,170,"#fde68a"),"translate(200,-430)"))'
