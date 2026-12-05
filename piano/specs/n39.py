import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_tfr_licenziato"; TITLE="Licenziato: il TFR te lo scordi?"
BEATS=[H,
 {"id":"b02","visual":"years","say":"Andrea lavora da otto anni nella stessa azienda. Un giorno, una lite con il capo.","text":"ANDREA LAVORA LÌ DA [g]8 ANNI[/g]. UN GIORNO, [r]UNA LITE CON IL CAPO[/r]"},
 {"id":"b03","visual":"letter","say":"E arriva la lettera: licenziato per giusta causa.","text":"ARRIVA LA LETTERA: [r]LICENZIATO PER GIUSTA CAUSA[/r]"},
 {"id":"b04","visual":"boss","say":"«E il TFR te lo scordi. Te ne vai per colpa tua.»","text":"«E IL TFR TE LO SCORDI. [r]TE NE VAI PER COLPA TUA[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Il TFR spetta in ogni caso di fine rapporto. Anche se ti licenziano per giusta causa.","text":"IL TFR SPETTA [g]IN OGNI CASO[/g] DI FINE RAPPORTO. [g]ANCHE CON LA GIUSTA CAUSA[/g]"},
 {"id":"b07","visual":"law","say":"Non è un premio: è stipendio che hai già guadagnato, messo da parte mese dopo mese.","text":"NON È UN PREMIO: È [g]STIPENDIO GIÀ GUADAGNATO[/g], MESSO DA PARTE"},
 {"id":"b08","visual":"jar","say":"Dopo otto anni, sono quasi otto mensilità.","text":"DOPO 8 ANNI: [g]QUASI 8 MENSILITÀ[/g]"},
 {"id":"b09","visual":"both","say":"E il licenziamento si può anche contestare. Ma il TFR va pagato comunque.","text":"IL LICENZIAMENTO SI PUÒ CONTESTARE. MA IL TFR [g]VA PAGATO COMUNQUE[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, te lo pago.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TE LO PAGO[/g]»"},
]+CTA2("b11","b12","Ti hanno licenziato, e il TFR non arriva?","TI HANNO LICENZIATO E [r]IL TFR NON ARRIVA[/r]?")
ART=r'''
ART.hook=sceneHook(G(letter(0,0,150,"LICENZIATO",-8),"translate(80,-640)"));
ART.years=b=>
  A(G(paper(0,0,300,300,txt(127,110,"IN AZIENDA DA",30,"#52525b")+txt(127,215,"8 ANNI",78,GREEN)),"translate(120,700) rotate(-5 150 150)"),{from:b[0]+":8",inn:"pop"})+
  A(G(speech(0,0,300,120,"!!",RED),"translate(640,760)"),{from:b[0]+":LITE",inn:"pop"})+
  guy({x:380,y:1800,s:0.55,look:0.3,face:'flat',brows:'worried',l:[-30,200],r:[30,200]})+
  boss({x:820,y:1800,s:0.55,look:-0.4,face:'smirk',brows:'angry',l:[-30,200],r:[30,200]});
ART.letter=b=>
  letter(330,680,420,"LICENZIAMENTO",-3)+
  A(stamp(540,1300,"GIUSTA CAUSA",-8),{from:b[0]+":GIUSTA",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'o',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'angry',eyes:'sly',lh:'point',stamp:"TE LO SCORDI",at:b=>b[0]+":SCORDI"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2120",line:"in ogni caso|di cessazione",p1:"IN OGNI CASO, ANCHE GIUSTA CAUSA",c1:b=>b[0]+":OGNI",p2:"STIPENDIO GIÀ GUADAGNATO",c2:b=>b[1]+":STIPENDIO"});
ART.jar=b=>
  jar(330,1150,620,[{m:"",from:b[0]+"+0.1"},{m:"",from:b[0]+"+0.25"},{m:"",from:b[0]+"+0.4"},{m:"",from:b[0]+"+0.55"},{m:"",from:b[0]+"+0.7"},{m:"",from:b[0]+":QUASI"}])+
  A(txt(780,980,"8 ANNI",76,INK),{from:b[0]+":8",inn:"pop"})+
  A(txt(780,1100,"≈ 8 MESI",76,GREEN),{from:b[0]+":MENSILITÀ",inn:"stamp"})+
  guy({x:800,y:1800,s:0.45,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.both=b=>
  letter(110,700,300,"LICENZIAMENTO",-5)+
  A(stamp(260,1180,"SI CONTESTA",-8,INDIGO),{from:b[0]+":CONTESTARE",inn:"stamp"})+
  jar(780,1000,420,[{m:"",from:b[0]+":TFR"},{m:"",from:b[0]+":TFR+0.2"}])+
  A(stamp(780,1300,"SI PAGA",-8,GREEN),{from:b[0]+":PAGATO",inn:"stamp"})+
  guy({x:540,y:1800,s:0.42,look:0,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("PAGO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["LICENZIATO", "E [r]NIENTE TFR[/r]?", "[g]TI SPETTA LO STESSO[/g]."]
COVER_ART='    coverPair(G(letter(0,0,150,"LICENZIATO",-8),"translate(120,-640)"))'
