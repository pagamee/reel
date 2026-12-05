import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H2,W,CTA2
SLUG="reel_fattura_saldo"; TITLE="Pagato a metà e lo chiamano saldo"
BEATS=[H2,
 {"id":"b02","visual":"job","say":"Andrea è un fotografo. Per un evento aziendale, fa una fattura da duemilacinquecento euro.","text":"ANDREA È UN [g]FOTOGRAFO[/g]. EVENTO AZIENDALE: FATTURA DA [g]2.500 €[/g]"},
 {"id":"b03","visual":"transfer","say":"Arriva un bonifico da mille euro. Causale: «saldo».","text":"ARRIVA UN BONIFICO DA [r]1.000 €[/r]. CAUSALE: [r]«SALDO»[/r]"},
 {"id":"b04","visual":"boss","say":"«C'è scritto saldo. Siamo pari.»","text":"«C'È SCRITTO SALDO. [r]SIAMO PARI[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Una causale non chiude un debito. Per rinunciare al resto, serve il tuo accordo.","text":"UNA CAUSALE [g]NON CHIUDE UN DEBITO[/g]: PER RINUNCIARE AL RESTO SERVE [g]IL TUO ACCORDO[/g]"},
 {"id":"b07","visual":"law","say":"Quei mille euro valgono come acconto. E sul resto maturano gli interessi di mora.","text":"QUEI 1.000 € SONO [g]UN ACCONTO[/g]. SUL RESTO MATURANO [g]GLI INTERESSI DI MORA[/g]"},
 {"id":"b08","visual":"reply","say":"Il consiglio: rispondi subito per iscritto. «Ricevuti come acconto. Restano millecinquecento euro.»","text":"RISPONDI PER ISCRITTO: «[g]RICEVUTI COME ACCONTO[/g]. RESTANO 1.500 €»"},
 {"id":"b09","visual":"cede","say":"Il cliente ci ripensa. «Va bene, ti mando il resto.»","text":"IL CLIENTE CI RIPENSA. «VA BENE, [g]TI MANDO IL RESTO[/g]»"},
]+CTA2("b10","b11","Ti hanno pagato solo una parte, e lo chiamano saldo?","TI HANNO PAGATO SOLO UNA PARTE E [r]LO CHIAMANO SALDO[/r]?")
ART=r'''
ART.hook=sceneHook(G(camera(0,0,0.8),"translate(180,-430)"));
ART.job=b=>
  camera(330,1000,1.6)+
  A(sparkle(330,780,70,GOLD,3,-60,80),{from:b[0]+":EVENTO",loop:"blink:0.9"})+
  A(invoice(560,640,320,"2.500 €",5),{from:b[0]+":FATTURA",inn:"pop"})+
  guy({x:780,y:1800,s:0.5,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.transfer=b=>
  phone(120,640,340,chatTxt(30,200,280,"BONIFICO 1.000 €",GREEN_SOFT)+chatTxt(30,300,280,"causale: SALDO"),-4)+
  A(stamp(700,860,"SALDO?",-8),{from:b[0]+":SALDO",inn:"stamp"})+
  guy({x:800,y:1800,s:0.5,look:-0.3,face:'o',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"SIAMO PARI",at:b=>b[0]+":PARI"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 1181",line:"adempimento|parziale",p1:"SERVE IL TUO ACCORDO",c1:b=>b[0]+":ACCORDO",p2:"ACCONTO + INTERESSI",c2:b=>b[1]+":ACCONTO"});
ART.reply=b=>
  A(phone(330,640,420,chatTxt(30,200,360,"Ricevuti come acconto",GREEN_SOFT)+chatTxt(30,300,360,"Restano 1.500 €",GREEN_SOFT),3),{from:b[0]+"+0.2",inn:"pop"})+
  A(stamp(540,1320,"PER ISCRITTO",-6,GREEN),{from:b[0]+":ISCRITTO",inn:"stamp"})+
  guy({x:180,y:1800,s:0.42,look:0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("RESTO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["PAGATO A METÀ", "[r]E LO CHIAMANO SALDO[/r]?", "[g]IL RESTO TI SPETTA[/g]."]
COVER_ART='    coverPair(G(camera(0,0,0.8),"translate(200,-430)"))'
