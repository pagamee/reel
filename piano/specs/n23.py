import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_contanti"; TITLE="Stipendio in contanti, e meno della busta paga"
BEATS=[H,
 {"id":"b02","visual":"cash","say":"Ogni mese, Andrea riceve lo stipendio in contanti, dentro una busta.","text":"OGNI MESE ANDREA RICEVE LO STIPENDIO [r]IN CONTANTI[/r], DENTRO UNA BUSTA"},
 {"id":"b03","visual":"slip","say":"In busta paga c'è scritto millequattrocento euro. Nella busta coi soldi, ce ne sono mille.","text":"IN BUSTA PAGA: [g]1.400 €[/g]. IN MANO: [r]1.000 €[/r]"},
 {"id":"b04","visual":"boss","say":"«I contanti non lasciano tracce. E la busta paga l'hai firmata.»","text":"«I CONTANTI [r]NON LASCIANO TRACCE[/r]. E LA BUSTA PAGA L'HAI FIRMATA»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Dal duemiladiciotto, lo stipendio non si può più dare in contanti al lavoratore.","text":"DAL 2018 LO STIPENDIO [r]NON SI PUÒ DARE IN CONTANTI[/r]"},
 {"id":"b07","visual":"law","say":"Serve un bonifico, o un altro mezzo tracciabile. E chi non lo rispetta rischia una multa fino a cinquemila euro.","text":"SERVE UN [g]MEZZO TRACCIABILE[/g]. ALTRIMENTI [r]MULTA FINO A 5.000 €[/r]"},
 {"id":"b08","visual":"sign","say":"E la legge lo dice chiaro: la firma sulla busta paga non prova il pagamento.","text":"E LA FIRMA SULLA BUSTA PAGA [g]NON PROVA IL PAGAMENTO[/g]"},
 {"id":"b09","visual":"diff","say":"Quattrocento euro al mese che mancano, per tre anni: oltre quattordicimila euro da recuperare.","text":"400 € AL MESE PER 3 ANNI: [g]OLTRE 14.000 €[/g] DA RECUPERARE"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene: da ora bonifico, e sistemiamo il resto.»","text":"IL CAPO CI RIPENSA. «VA BENE: [g]BONIFICO, E SISTEMIAMO IL RESTO[/g]»"},
]+CTA("b11","b12","Ti pagano in contanti, e meno della busta paga?","TI PAGANO IN CONTANTI, [r]E MENO DELLA BUSTA PAGA[/r]?")
ART=r'''
ART.hook=sceneHook(G(envelope(0,0,180,-8,true),"translate(90,-560)"));
ART.cash=b=>
  A(envelope(290,860,500,-4,true),{from:b[0]+":CONTANTI",inn:"pop"})+
  guy({x:540,y:1800,s:0.55,look:0,face:'flat',brows:'worried',l:[-30,200],r:[30,200]});
ART.slip=b=>
  payslipDoc(90,660,480,620,[["Netto","1.400 €",GREEN]],-4)+
  A(G(envelope(0,0,330,5,true)+txt(165,290,"1.000 €",80,RED),"translate(620,860)"),{from:b[0]+":MANO",inn:"pop"})+
  guy({x:540,y:1800,s:0.45,look:0,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"NESSUNA TRACCIA",at:b=>b[0]+":TRACCE"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"LEGGE 205/2017",art:"COMMA 910",line:"mezzi|tracciabili",p1:"NIENTE CONTANTI IN MANO",c1:b=>b[0]+":CONTANTI",p2:"MULTA FINO A 5.000 €",c2:b=>b[1]+":5.000",col2:RED});
ART.sign=b=>
  payslipDoc(110,660,560,720,[["Netto","1.400 €"],["Firma","✓"]],-3)+
  A(stamp(760,1300,"NON È UNA PROVA",-8,GREEN),{from:b[0]+":PROVA",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.diff=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"400 € × 36",70,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1010,"14.000 €",100,GREEN),{from:b[0]+":OLTRE",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":RECUPERARE",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("BONIFICO");
ART.cta=sceneCTA;
'''
COVER_TITLE=["PAGATO [r]IN CONTANTI[/r]","E [r]MENO DELLA BUSTA[/r]?","[g]LA DIFFERENZA SI RECUPERA[/g]."]
COVER_ART='    coverPair(G(envelope(0,0,180,-8,true),"translate(130,-560)"))'
