import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_malato_ferie"; TITLE="Ti ammali in ferie: i giorni non sono persi"
BEATS=[H,
 {"id":"b02","visual":"trip","say":"Andrea parte per due settimane di ferie. Il terzo giorno, si ammala.","text":"ANDREA PARTE PER [g]2 SETTIMANE DI FERIE[/g]. IL TERZO GIORNO [r]SI AMMALA[/r]"},
 {"id":"b03","visual":"sick","say":"Febbre alta, una settimana a letto, con il certificato del medico.","text":"[r]FEBBRE ALTA[/r]: UNA SETTIMANA A LETTO, CON IL [g]CERTIFICATO[/g]"},
 {"id":"b04","visual":"boss","say":"«Eri in ferie. Sfortuna tua: quei giorni sono andati.»","text":"«ERI IN FERIE. [r]SFORTUNA TUA[/r]: QUEI GIORNI SONO ANDATI»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Le ferie servono a riposare. E se la malattia non te lo permette, di regola le ferie si sospendono.","text":"LE FERIE SERVONO A RIPOSARE: CON LA MALATTIA, DI REGOLA, [g]SI SOSPENDONO[/g]"},
 {"id":"b07","visual":"law","say":"Lo hanno detto la Corte costituzionale e la Corte di giustizia europea.","text":"LO HANNO DETTO LA [g]CORTE COSTITUZIONALE[/g] E LA [g]CORTE UE[/g]"},
 {"id":"b08","visual":"how","say":"Serve il certificato medico, e devi avvisare subito il datore di lavoro.","text":"SERVE IL [g]CERTIFICATO[/g], E DEVI [g]AVVISARE SUBITO[/g] IL DATORE"},
 {"id":"b09","visual":"days","say":"Quei giorni di ferie restano tuoi: li fai dopo. E se il rapporto finisce, te li devono pagare.","text":"QUEI GIORNI [g]RESTANO TUOI[/g]. A FINE RAPPORTO, [g]VANNO PAGATI[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, li recuperi.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]LI RECUPERI[/g]»"},
]+CTA("b11","b12","Ti hanno tolto le ferie in cui eri malato?","TI HANNO TOLTO LE FERIE [r]IN CUI ERI MALATO[/r]?")
ART=r'''
const cert=(x,y,rot=-5)=>G(paper(0,0,260,300,txt(107,70,"CERTIFICATO",30,INDIGO)+lines(26,120,170,3,40)+txt(107,260,"7 GG",56,RED)),`translate(${x},${y}) rotate(${rot} 130 150)`);
ART.hook=sceneHook(G(suitcase(0,0,0.6),"translate(180,-450)"));
ART.trip=b=>
  suitcase(300,1180,1.3)+
  A(G(thermometer(0,0,20),"translate(760,920) scale(1.8)"),{from:b[0]+":AMMALA",inn:"pop"})+
  guy({x:600,y:1800,s:0.55,look:0.2,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.sick=b=>
  bed(300,1440,560,false)+guy({x:780,y:1790,s:0.62,look:-0.3,face:'sad',brows:'worried',sweat:true,l:[-30,200],r:[30,200]})+
  A(cert(120,700),{from:b[0]+":CERTIFICATO",inn:"pop"})+
  G(thermometer(0,0,30),"translate(560,980) scale(1.8)");
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"SFORTUNA TUA",at:b=>b[0]+":SFORTUNA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CORTE COST.",art:"616/1987",line:"ferie|e malattia",p1:"MALATTIA: FERIE SOSPESE",c1:b=>b[0]+":SOSPENDONO",p2:"ANCHE PER LA CORTE UE",c2:b=>b[1]+":UE"});
ART.how=b=>
  A(cert(110,700),{from:b[0]+":CERTIFICATO",inn:"pop"})+
  A(phone(620,660,260,rct(12,40,236,70,0,INDIGO_SOFT,0)+txt(130,88,"AL DATORE",28,INDIGO)+chatTxt(24,160,212,"sono malato",GREEN_SOFT)+chatTxt(24,250,212,"certificato ✓",GREEN_SOFT),4),{from:b[0]+":AVVISARE",inn:"pop"})+
  guy({x:420,y:1800,s:0.5,look:0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.days=b=>
  shield(360,720,360,"7 GIORNI","restano tuoi")+
  A(coin(800,1000,56)+coin(900,960,44)+coin(860,1090,48),{from:b[0]+":PAGATI",inn:"drop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'grin',brows:'up',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("RECUPERI");
ART.cta=sceneCTA;
'''
COVER_TITLE=["TI AMMALI","[r]IN FERIE[/r]?","[g]QUEI GIORNI NON SONO PERSI[/g]."]
COVER_ART='    coverPair(G(suitcase(0,0,0.6),"translate(200,-450)"))'
