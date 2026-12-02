import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_azienda_chiusa"; TITLE="L'azienda chiude e sparisce, ma non fallisce"
BEATS=[H,
 {"id":"b02","visual":"closed","say":"La piccola azienda di Andrea chiude da un giorno all'altro. Niente TFR, e due stipendi arretrati.","text":"L'AZIENDA CHIUDE DA UN GIORNO ALL'ALTRO: [r]NIENTE TFR[/r] E [r]2 STIPENDI ARRETRATI[/r]"},
 {"id":"b03","visual":"boss","say":"«Siamo troppo piccoli per fallire. Non avrai niente.»","text":"«SIAMO TROPPO PICCOLI PER FALLIRE. [r]NON AVRAI NIENTE[/r]»"},
 W("b04"),
 {"id":"b05","visual":"law","say":"Anche se l'azienda è troppo piccola per fallire, una strada c'è.","text":"ANCHE SE È TROPPO PICCOLA PER FALLIRE, [g]UNA STRADA C'È[/g]"},
 {"id":"b06","visual":"law","say":"Prima si ottiene un decreto ingiuntivo, poi si prova a pignorare.","text":"PRIMA UN [g]DECRETO INGIUNTIVO[/g], POI SI PROVA A [g]PIGNORARE[/g]"},
 {"id":"b07","visual":"fund","say":"Se non c'è niente da pignorare, il TFR lo paga il Fondo di garanzia dell'INPS.","text":"SE NON C'È NIENTE DA PIGNORARE, [g]IL TFR LO PAGA IL FONDO DI GARANZIA INPS[/g]"},
 {"id":"b08","visual":"fund","say":"E, entro certi limiti, anche le ultime tre mensilità.","text":"E, ENTRO CERTI LIMITI, [g]ANCHE LE ULTIME 3 MENSILITÀ[/g]"},
 {"id":"b09","visual":"steps","say":"Ci sono passaggi e tempi precisi. Per questo conviene muoversi subito.","text":"CI SONO [r]PASSAGGI E TEMPI PRECISI[/r]: CONVIENE [g]MUOVERSI SUBITO[/g]"},
 {"id":"b10","visual":"paid","say":"Così Andrea segue la strada giusta, e recupera TFR e stipendi.","text":"COSÌ ANDREA [g]RECUPERA TFR E STIPENDI[/g]"},
]+CTA("b11","b12","La tua azienda ha chiuso senza pagarti?","LA TUA AZIENDA HA CHIUSO [r]SENZA PAGARTI[/r]?")
ART=r'''
const closedSign=(x,y,w,rot=-8)=>G(rct(0,0,w,w*0.5,14,RED_SOFT,7)+fitTxt(w/2,w*0.34,"CHIUSO",w*0.8,w*0.24,RED),`translate(${x},${y}) rotate(${rot} ${w/2} ${w*0.25})`);
ART.hook=sceneHook(G(closedSign(0,0,200),"translate(60,-600)"));
ART.closed=b=>
  house(330,1260,400,"#e5e7eb")+
  A(closedSign(170,1000,320,-6),{from:b[0]+":CHIUDE",inn:"stamp"})+
  A(pill(790,800,400,"TFR: 0 €",RED),{from:b[0]+":TFR",inn:"stamp"})+
  A(pill(790,940,400,"2 STIPENDI",RED),{from:b[0]+":STIPENDI",inn:"stamp"})+
  guy({x:790,y:1800,s:0.55,look:-0.3,face:'sad',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"NIENTE",at:b=>b[0]+":NIENTE"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"LEGGE 297/1982",art:"ART. 2",line:"esecuzione|forzata",p1:"UNA STRADA C'È",c1:b=>b[0]+":STRADA",p2:"DECRETO + PIGNORAMENTO",c2:b=>b[1]+":PIGNORARE"});
ART.fund=b=>
  bigUmbrella(540,980,300,["FONDO DI","GARANZIA","INPS"])+drops([200,320,760,880],700)+
  guy({x:900,y:1800,s:0.45,look:-0.3,face:'grin',brows:'up',l:[-30,200],r:[30,200]})+
  A(pill(470,1330,560,"TFR",GREEN),{from:b[0]+":TFR",inn:"stamp"})+
  A(pill(470,1460,560,"ULTIME 3 MENSILITÀ",GREEN),{from:b[1]+":MENSILITÀ",inn:"stamp"});
ART.steps=b=>
  checklist(150,680,780,"I PASSAGGI",[{t:"DECRETO INGIUNTIVO",from:b[0]+"+0.3"},{t:"PIGNORAMENTO",from:b[0]+"+0.9"},{t:"DOMANDA ALL'INPS",from:b[0]+":MUOVERSI"}])+
  A(alarmClock(220,1350,90),{from:b[0]+":TEMPI",inn:"pop"})+
  guy({x:760,y:1800,s:0.45,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.paid=b=>
  guy({x:400,y:1780,s:0.92,look:0.5,face:'grin',brows:'up',l:[-30,230],r:[150,-40],bendR:30,rh:'dot',behind:folder(90,-720,260,"DOCUMENTI",-4)})+
  A(coin(720,1000,60,"TFR")+coin(850,950,50)+coin(800,1100,46),{from:b[0]+":RECUPERA",inn:"drop"});
ART.cta=sceneCTA;
'''
COVER_TITLE=["L'AZIENDA [r]CHIUDE[/r]","[r]E NON TI PAGA[/r]?","[g]IL TFR SI PUÒ RECUPERARE[/g]."]
COVER_ART='    coverPair(G(closedSign(0,0,200),"translate(100,-600)"))'
