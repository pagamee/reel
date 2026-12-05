import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H2,W,CTA2
SLUG="reel_fattura_comune"; TITLE="Il Comune che paga in ritardo"
BEATS=[H2,
 {"id":"b02","visual":"job","say":"Andrea ha una piccola impresa di manutenzione. Lavora per il Comune.","text":"ANDREA HA UNA PICCOLA IMPRESA. [g]LAVORA PER IL COMUNE[/g]"},
 {"id":"b03","visual":"months","say":"Le sue fatture vengono pagate dopo otto mesi.","text":"LE FATTURE VENGONO PAGATE [r]DOPO 8 MESI[/r]"},
 {"id":"b04","visual":"boss","say":"«È la pubblica amministrazione. Abbi pazienza.»","text":"«È LA PUBBLICA AMMINISTRAZIONE. [r]ABBI PAZIENZA[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Anche la pubblica amministrazione deve pagare entro trenta giorni. Sessanta, in alcuni casi, come la sanità.","text":"ANCHE LA PA DEVE PAGARE [g]ENTRO 30 GIORNI[/g]. 60 IN ALCUNI CASI, COME LA SANITÀ"},
 {"id":"b07","visual":"law","say":"Se paga in ritardo, gli interessi di mora scattano in automatico. Come tra privati.","text":"SE PAGA IN RITARDO, [g]GLI INTERESSI DI MORA[/g] SCATTANO [g]IN AUTOMATICO[/g]"},
 {"id":"b08","visual":"decree","say":"E se non paga proprio, si può chiedere un decreto ingiuntivo anche contro un ente pubblico.","text":"E SE NON PAGA, [g]DECRETO INGIUNTIVO[/g] ANCHE CONTRO UN ENTE PUBBLICO"},
 {"id":"b09","visual":"cede","say":"Il Comune ci ripensa. «Va bene, liquidiamo con gli interessi.»","text":"IL COMUNE CI RIPENSA. «VA BENE, [g]LIQUIDIAMO CON GLI INTERESSI[/g]»"},
]+CTA2("b10","b11","Un ente pubblico ti paga sempre in ritardo?","UN ENTE PUBBLICO TI PAGA [r]SEMPRE IN RITARDO[/r]?")
ART=r'''
ART.hook=sceneHook(G(bankBuilding(0,0,220,"COMUNE"),"translate(200,-380)"));
ART.job=b=>
  bankBuilding(540,1060,520,"COMUNE")+
  A(van(260,1500,0.9),{from:b[0]+":LAVORA",inn:"slide"})+
  guy({x:820,y:1800,s:0.45,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.months=b=>
  monthsGrid(140,660,800,8,4,[null,null,null,null,null,null,null,b[0]+":8"],{title:"MESI DI ATTESA",col:RED})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"PAZIENZA",at:b=>b[0]+":PAZIENZA",extra:b=>G(hourglass(0,0,220),"translate(220,1200)")});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 231/2002",art:"ART. 4",line:"termini di|pagamento",p1:"PA: 30 GIORNI (60 SANITÀ)",c1:b=>b[0]+":30",p2:"MORA AUTOMATICA",c2:b=>b[1]+":AUTOMATICO"});
ART.decree=b=>
  A(decreeDoc(110,680,360,480,-5),{from:b[0]+":DECRETO",inn:"pop"})+
  A(bankBuilding(780,1000,300,"COMUNE"),{from:b[0]+":ENTE",inn:"pop"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("INTERESSI");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["IL COMUNE", "[r]PAGA IN RITARDO[/r]?", "[g]CI SONO GLI INTERESSI[/g]."]
COVER_ART='    coverPair(G(bankBuilding(0,0,220,"COMUNE"),"translate(220,-380)"))'
