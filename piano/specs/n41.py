import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_senza_contratto"; TITLE="Lavori senza contratto e non ti pagano"
BEATS=[H,
 {"id":"b02","visual":"bar","say":"Andrea lavora sei mesi in un bar. Niente contratto: «Poi ti metto in regola.»","text":"ANDREA LAVORA 6 MESI IN UN BAR. [r]NIENTE CONTRATTO[/r]: «POI TI METTO IN REGOLA»"},
 {"id":"b03","visual":"months","say":"L'ultimo mese, il titolare non lo paga.","text":"L'ULTIMO MESE, [r]NON LO PAGA[/r]"},
 {"id":"b04","visual":"boss","say":"«Contratto non ce n'è. Quindi non puoi chiedere niente.»","text":"«CONTRATTO NON CE N'È. [r]NON PUOI CHIEDERE NIENTE[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Per lavorare come dipendente non serve per forza un contratto scritto. Se hai lavorato, la paga ti spetta.","text":"NON SERVE PER FORZA UN CONTRATTO SCRITTO: [g]SE HAI LAVORATO, LA PAGA TI SPETTA[/g]"},
 {"id":"b07","visual":"law","say":"Quella del contratto collettivo. Con i contributi e il TFR.","text":"[g]QUELLA DEL CCNL[/g], CON CONTRIBUTI E TFR"},
 {"id":"b08","visual":"proofs","say":"Le prove? Chat, foto dei turni, pagamenti, e chi ti ha visto lavorare.","text":"LE PROVE: [g]CHAT[/g], [g]TURNI[/g], [g]PAGAMENTI[/g], [g]TESTIMONI[/g]"},
 {"id":"b09","visual":"cede","say":"Il titolare ci ripensa. «Va bene, ti pago tutto.»","text":"IL TITOLARE CI RIPENSA. «VA BENE, [g]TI PAGO TUTTO[/g]»"},
]+CTA2("b10","b11","Lavori senza contratto, e non ti pagano?","LAVORI SENZA CONTRATTO E [r]NON TI PAGANO[/r]?")
ART=r'''
ART.hook=sceneHook(G(mug(0,0,1.2,true),"translate(170,-420)"));
ART.bar=b=>
  mug(300,1050,2.2,true)+
  A(G(paper(0,0,320,420,txt(137,260,"?",220,"#a1a1aa")),"translate(560,660)"),{from:b[0]+":CONTRATTO",inn:"pop"})+
  A(stamp(720,1180,"NIENTE CONTRATTO",-8),{from:b[0]+":NIENTE",inn:"stamp"})+
  guy({x:540,y:1800,s:0.45,look:0,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.months=b=>
  monthsGrid(140,660,800,6,3,[null,null,null,null,null,b[0]+":NON"],{title:"6 MESI DI LAVORO",col:RED})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"NIENTE",at:b=>b[0]+":NIENTE"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2126",line:"prestazione|di fatto",p1:"SE HAI LAVORATO, TI SPETTA",c1:b=>b[0]+":LAVORATO",p2:"CCNL + CONTRIBUTI + TFR",c2:b=>b[1]+":CCNL"});
ART.proofs=b=>
  A(phone(90,680,200,chatTxt(24,150,152,"domani alle 7?")+chatTxt(24,240,152,"ok ci sono",GREEN_SOFT),-5),{from:b[0]+":CHAT",inn:"pop"})+
  A(shiftSheet(360,720,300,4),{from:b[0]+":TURNI",inn:"pop"})+
  A(coin(800,860,60)+coin(880,960,48),{from:b[0]+":PAGAMENTI",inn:"drop"})+
  A(G(speech(0,0,300,110,"L'ho visto!",INK),"translate(660,1060)"),{from:b[0]+":TESTIMONI",inn:"pop"})+
  guy({x:420,y:1800,s:0.5,look:0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("TUTTO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["LAVORI", "[r]SENZA CONTRATTO[/r]?", "[g]LA PAGA TI SPETTA[/g]."]
COVER_ART='    coverPair(G(mug(0,0,1.2,true),"translate(200,-420)"))'
