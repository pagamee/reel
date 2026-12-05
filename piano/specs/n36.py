import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H2,W,CTA2
SLUG="reel_fattura_interessi"; TITLE="La fattura che il cliente non paga"
BEATS=[H2,
 {"id":"b02","visual":"work","say":"Andrea fa il grafico freelance. Consegna il lavoro, e manda la fattura: duemila euro.","text":"ANDREA FA IL [g]GRAFICO FREELANCE[/g]. MANDA LA FATTURA: [g]2.000 €[/g]"},
 {"id":"b03","visual":"wait","say":"Passano quattro mesi. Il cliente non risponde più.","text":"PASSANO 4 MESI. [r]IL CLIENTE NON RISPONDE PIÙ[/r]"},
 {"id":"b04","visual":"boss","say":"Poi: «Ti pago quando posso. E ringrazia.»","text":"«TI PAGO QUANDO POSSO. [r]E RINGRAZIA[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Tra imprese e professionisti, una fattura si paga di regola entro trenta giorni.","text":"TRA IMPRESE E PROFESSIONISTI, DI REGOLA [g]ENTRO 30 GIORNI[/g]"},
 {"id":"b07","visual":"law","say":"Dopo, scattano in automatico gli interessi di mora: il tasso della BCE, più otto punti.","text":"DOPO, [g]INTERESSI DI MORA AUTOMATICI[/g]: TASSO BCE + 8 PUNTI"},
 {"id":"b08","visual":"forty","say":"E in più, quaranta euro per ogni fattura, senza doverli dimostrare.","text":"E [g]40 € IN PIÙ[/g] PER OGNI FATTURA, SENZA DOVERLI DIMOSTRARE"},
 {"id":"b09","visual":"cede","say":"Il cliente ci ripensa. «Va bene, pago tutto.»","text":"IL CLIENTE CI RIPENSA. «VA BENE, [g]PAGO TUTTO[/g]»"},
]+CTA2("b10","b11","Hai fatture che nessuno ti paga?","HAI FATTURE CHE [r]NESSUNO TI PAGA[/r]?")
ART=r'''
ART.hook=sceneHook(G(invoice(0,0,170,"2.000 €",-8),"translate(70,-640)"));
ART.work=b=>
  desk(120,1380,560)+monitor(400,1380,360,true)+
  A(invoice(640,680,330,"2.000 €",4,GREEN),{from:b[0]+":FATTURA",inn:"pop"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.wait=b=>
  monthsGrid(140,660,800,4,4,[b[0]+"+0.2",b[0]+"+0.45",b[0]+"+0.7",b[0]+":4"],{title:"IN ATTESA",col:RED})+
  phone(400,1000,200,txt(88,200,"…",80,"#a1a1aa"),-4)+
  guy({x:840,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'point',stamp:"RINGRAZIA",at:b=>b[0]+":RINGRAZIA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 231/2002",art:"ARTT. 4 E 5",line:"ritardi|nei pagamenti",p1:"ENTRO 30 GIORNI",c1:b=>b[0]+":30",p2:"INTERESSI: BCE + 8 PUNTI",c2:b=>b[1]+":INTERESSI"});
ART.forty=b=>
  invoice(120,700,360,"2.000 €",-5)+
  A(coin(720,960,150,"40 €"),{from:b[0]+":40",inn:"stamp"})+
  A(stamp(720,1230,"PER OGNI FATTURA",-6,GREEN),{from:b[0]+":OGNI",inn:"stamp"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("TUTTO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["IL CLIENTE", "[r]NON PAGA LA FATTURA[/r]?", "[g]CI SONO GLI INTERESSI[/g]."]
COVER_ART='    coverPair(G(invoice(0,0,170,"2.000 €",-8),"translate(110,-640)"))'
