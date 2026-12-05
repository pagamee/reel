import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_tfr_rivalutazione"; TITLE="Il TFR senza rivalutazione"
BEATS=[H,
 {"id":"b02","visual":"years","say":"Dopo dieci anni, Andrea lascia l'azienda. Gli arriva il TFR.","text":"DOPO [g]10 ANNI[/g] ANDREA LASCIA L'AZIENDA. ARRIVA IL TFR"},
 {"id":"b03","visual":"years","say":"Ma la cifra è più bassa di quella che si aspettava.","text":"MA LA CIFRA È [r]PIÙ BASSA DEL PREVISTO[/r]"},
 {"id":"b04","visual":"boss","say":"«Ho sommato quello che ho messo da parte ogni anno. Fine.»","text":"«HO SOMMATO QUELLO MESSO DA PARTE OGNI ANNO. [r]FINE[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Il TFR messo da parte va rivalutato ogni anno: uno e mezzo per cento, più tre quarti dell'inflazione.","text":"OGNI ANNO VA [g]RIVALUTATO[/g]: [g]1,5% + 75% DELL'INFLAZIONE[/g]"},
 {"id":"b07","visual":"rate","say":"Nel duemilaventidue, con l'inflazione alta, la rivalutazione è stata quasi del dieci per cento.","text":"NEL 2022 LA RIVALUTAZIONE È STATA [g]QUASI DEL 10%[/g]"},
 {"id":"b08","visual":"check","say":"Il consiglio: chiedi il prospetto di calcolo, anno per anno. Se manca la rivalutazione, la differenza si recupera.","text":"CHIEDI IL [g]PROSPETTO DI CALCOLO[/g]: SE MANCA LA RIVALUTAZIONE, [g]SI RECUPERA[/g]"},
 {"id":"b09","visual":"cede","say":"Il capo ci ripensa. «Va bene, rifacciamo il conto.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]RIFACCIAMO IL CONTO[/g]»"},
]+CTA2("b10","b11","Il tuo TFR ti sembra troppo basso?","IL TUO TFR TI SEMBRA [r]TROPPO BASSO[/r]?")
ART=r'''
ART.hook=sceneHook(G(jar(0,0,200,[]),"translate(180,-470)"));
ART.years=b=>
  jar(330,1150,620,[{m:"",from:b[0]+"+0.1"},{m:"",from:b[0]+"+0.3"},{m:"",from:b[0]+"+0.5"}])+
  A(G(paper(0,0,360,260,txt(157,90,"IN AZIENDA DA",30,"#52525b")+txt(157,190,"10 ANNI",72,GREEN)),"translate(600,700) rotate(4 180 130)"),{from:b[0]+":10",inn:"pop"})+
  A(stamp(760,1150,"TROPPO POCO?",-8),{from:b[1]+":BASSA",inn:"stamp"})+
  guy({x:800,y:1800,s:0.45,look:-0.3,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"FINE",at:b=>b[0]+":FINE"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2120",line:"rivalutazione|annuale",p1:"RIVALUTATO OGNI ANNO",c1:b=>b[0]+":RIVALUTATO",p2:"1,5% + 75% INFLAZIONE",c2:b=>b[0]+":75%"});
ART.rate=b=>
  txt(110,790,"ANNO NORMALE",50,"#52525b","start")+
  hoursBar(110,820,860,"≈ 3%",4,GREEN,GREEN_SOFT,b[0])+
  txt(110,1010,"2022",50,"#52525b","start")+
  hoursBar(110,1040,860,"≈ 10%",12,INDIGO,INDIGO_SOFT,b[0]+":2022")+
  guy({x:540,y:1800,s:0.55,look:0,face:'o',brows:'up',l:[-30,200],r:[30,200]});
ART.check=b=>
  G(paper(0,0,420,520,`<rect x="0" y="0" width="374" height="80" fill="${INDIGO_SOFT}"/>`+txt(187,56,"PROSPETTO TFR",40,INDIGO)+lines(40,150,300,6,52)),"translate(130,680) rotate(-4 210 260)")+
  A(magnifier(700,1100,120,-20),{from:b[0]+":PROSPETTO",inn:"pop"})+
  A(stamp(560,1330,"SI RECUPERA",-8,GREEN),{from:b[0]+":RECUPERA",inn:"stamp"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("CONTO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["IL TUO TFR", "[r]È TROPPO BASSO[/r]?", "[g]CONTROLLA LA RIVALUTAZIONE[/g]."]
COVER_ART='    coverPair(G(jar(0,0,200,[]),"translate(200,-470)"))'
