import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_stage"; TITLE="Stage o lavoro vero?"
BEATS=[H,
 {"id":"b02","visual":"intern","say":"Andrea fa uno stage in un'agenzia. Seicento euro al mese di rimborso.","text":"ANDREA FA UNO [g]STAGE[/g]: [r]600 € AL MESE[/r] DI RIMBORSO"},
 {"id":"b03","visual":"work","say":"Ma nessuno gli insegna niente. Segue i clienti da solo, ha gli orari di tutti, e resta fino a tardi.","text":"NESSUNO GLI INSEGNA NIENTE: [r]CLIENTI DA SOLO[/r], [r]ORARI[/r] E [r]SERE TARDI[/r]"},
 {"id":"b04","visual":"boss","say":"«Sei uno stagista. Ringrazia che impari il mestiere.»","text":"«SEI UNO STAGISTA. [r]RINGRAZIA[/r] CHE IMPARI IL MESTIERE»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Lo stage, o tirocinio, non è un rapporto di lavoro: serve a formarti, con un progetto formativo e un tutor.","text":"IL TIROCINIO NON È LAVORO: SERVE A [g]FORMARTI[/g], CON PROGETTO E TUTOR"},
 {"id":"b07","visual":"law","say":"Se invece lavori come un dipendente, il giudice può riconoscerlo come lavoro subordinato.","text":"SE LAVORI COME UN DIPENDENTE, [g]PUÒ ESSERE RICONOSCIUTO COME LAVORO SUBORDINATO[/g]"},
 {"id":"b08","visual":"diff","say":"E allora ti spettano la paga del contratto collettivo, i contributi e il TFR.","text":"E ALLORA SPETTANO [g]PAGA DEL CCNL[/g], [g]CONTRIBUTI[/g] E [g]TFR[/g]"},
 {"id":"b09","visual":"proofs","say":"Il consiglio: conserva mail, turni e messaggi che mostrano il lavoro che facevi davvero.","text":"CONSERVA [g]MAIL[/g], [g]TURNI[/g] E [g]MESSAGGI[/g]: SONO LE TUE PROVE"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, ti assumiamo. E sistemiamo il passato.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TI ASSUMIAMO[/g]»"},
]+CTA("b11","b12","Sei stagista, ma lavori come un dipendente?","SEI STAGISTA, MA [r]LAVORI COME UN DIPENDENTE[/r]?")
ART=r'''
const stageTag=(x,y,w,label,col=INDIGO,soft=INDIGO_SOFT,rot=-6)=>G(rct(0,0,w,w*0.55,16,soft,7)+fitTxt(w/2,w*0.36,label,w*0.8,w*0.24,col),`translate(${x},${y}) rotate(${rot} ${w/2} ${w*0.27})`);
ART.hook=sceneHook(G(stageTag(0,0,200,"STAGE"),"translate(60,-600)"));
ART.intern=b=>
  A(stageTag(110,700,380,"STAGE"),{from:b[0]+":STAGE",inn:"stamp"})+
  A(G(envelope(0,0,320,5,true)+txt(160,280,"600 €",76,RED),"translate(600,820)"),{from:b[0]+":600",inn:"pop"})+
  guy({x:400,y:1800,s:0.55,look:0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.work=b=>
  A(pill(540,760,760,"CLIENTI DA SOLO",RED),{from:b[0]+":CLIENTI",inn:"stamp"})+
  A(pill(540,900,760,"GLI ORARI DI TUTTI",RED),{from:b[0]+":ORARI",inn:"stamp"})+
  A(pill(540,1040,760,"FINO A TARDI",RED),{from:b[0]+":SERE",inn:"stamp"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"RINGRAZIA",at:b=>b[0]+":RINGRAZIA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"TIROCINIO",art:"STAGE",line:"progetto|formativo",p1:"FORMAZIONE + TUTOR",c1:b=>b[0]+":FORMARTI",p2:"= LAVORO SUBORDINATO",c2:b=>b[1]+":SUBORDINATO"});
ART.diff=b=>
  A(card(30,700,320,320,"PAGA",G(iconPiggy(),"scale(0.8)")),{from:b[0]+":PAGA",inn:"pop"})+
  A(card(380,700,320,320,"CONTRIBUTI",coin(0,0,80)),{from:b[0]+":CONTRIBUTI",inn:"pop"})+
  A(card(730,700,320,320,"TFR",G(iconSack(),"scale(0.8)")),{from:b[0]+":TFR",inn:"pop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'grin',brows:'up',l:[-30,200],r:[30,200]});
ART.proofs=b=>
  A(mailIcon(70,760,270,"21:40",-5),{from:b[0]+":MAIL",inn:"pop"})+
  A(shiftSheet(440,700,300,4),{from:b[0]+":TURNI",inn:"pop"})+
  A(phone(780,680,180,chatTxt(24,140,132,"ok")+chatTxt(24,230,132,"ci sono"),-4),{from:b[0]+":MESSAGGI",inn:"pop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("ASSUMIAMO");
ART.cta=sceneCTA;
'''
COVER_TITLE=["[r]STAGISTA[/r] SULLA CARTA,","DIPENDENTE NEI FATTI?","[g]TI SPETTA LA PAGA VERA[/g]."]
COVER_ART='    coverPair(G(stageTag(0,0,200,"STAGE"),"translate(100,-600)"))'
