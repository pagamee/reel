import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_prova"; TITLE="Il periodo di prova non pagato"
BEATS=[H,
 {"id":"b02","visual":"contract","say":"Andrea viene assunto in un negozio, con un mese di prova.","text":"ANDREA VIENE ASSUNTO IN UN NEGOZIO, CON [g]UN MESE DI PROVA[/g]"},
 {"id":"b03","visual":"boss","say":"Dopo tre settimane: «Non sei adatto. E la prova non si paga.»","text":"«NON SEI ADATTO. E [r]LA PROVA NON SI PAGA[/r]»"},
 W("b04"),
 {"id":"b05","visual":"law","say":"Durante la prova sei un dipendente a tutti gli effetti.","text":"IN PROVA SEI UN [g]DIPENDENTE A TUTTI GLI EFFETTI[/g]"},
 {"id":"b06","visual":"law","say":"Quindi ogni giorno lavorato va pagato. Con ferie, tredicesima e TFR maturati.","text":"OGNI GIORNO LAVORATO [g]VA PAGATO[/g], CON FERIE, TREDICESIMA E TFR"},
 {"id":"b07","visual":"sign","say":"E il patto di prova va firmato prima di iniziare. Altrimenti non vale.","text":"IL PATTO DI PROVA VA [g]FIRMATO PRIMA DI INIZIARE[/g]: ALTRIMENTI NON VALE"},
 {"id":"b08","visual":"calc","say":"Tre settimane a tempo pieno: circa mille euro.","text":"3 SETTIMANE A TEMPO PIENO: [g]CIRCA 1.000 €[/g]"},
 {"id":"b09","visual":"cede","say":"Il capo ci ripensa. «Va bene, ti pago i giorni fatti.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TI PAGO I GIORNI FATTI[/g]»"},
]+CTA2("b10","b11","Ti hanno fatto lavorare in prova, gratis?","TI HANNO FATTO LAVORARE [r]IN PROVA, GRATIS[/r]?")
ART=r'''
ART.hook=sceneHook(G(contractDoc(0,0,170,220,-6,{big:"PROVA",bigCol:INDIGO,sub:"1 mese"}),"translate(70,-640)"));
ART.contract=b=>
  contractDoc(330,660,420,560,-3,{big:"PROVA",bigCol:GREEN,sub:"1 mese"})+
  guy({x:200,y:1790,s:0.62,look:0.4,face:'smile',brows:'up',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"GRATIS",at:b=>b[0]+":PAGA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2096",line:"patto|di prova",p1:"DIPENDENTE A TUTTI GLI EFFETTI",c1:b=>b[0]+":DIPENDENTE",p2:"GIORNI PAGATI + FERIE + TFR",c2:b=>b[1]+":PAGATO"});
ART.sign=b=>
  contractDoc(110,660,420,560,-4,{big:"PATTO DI PROVA",bigCol:INDIGO,sub:"firmato"})+
  A(stamp(560,1300,"PRIMA DI INIZIARE",-8,GREEN),{from:b[0]+":FIRMATO",inn:"stamp"})+
  A(G(pencil(0,0,35,260),"translate(720,820)"),{from:b[0]+"+0.2",inn:"pop"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"3 SETTIMANE",64,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1010,"≈ 1.000 €",100,GREEN),{from:b[0]+":CIRCA",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":CIRCA",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("GIORNI");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["IN PROVA", "[r]GRATIS[/r]?", "[g]OGNI GIORNO SI PAGA[/g]."]
COVER_ART='    coverPair(G(contractDoc(0,0,170,220,-6,{big:"PROVA",bigCol:INDIGO,sub:"1 mese"}),"translate(110,-640)"))'
