import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H2,W,CTA2
SLUG="reel_fattura_decreto"; TITLE="«Fammi causa, ci vorranno anni»"
BEATS=[H2,
 {"id":"b02","visual":"job","say":"Andrea è un elettricista. Ha rifatto l'impianto di un ristorante.","text":"ANDREA È UN [g]ELETTRICISTA[/g]: HA RIFATTO L'IMPIANTO DI UN RISTORANTE"},
 {"id":"b03","visual":"unpaid","say":"Fattura da tremila euro. Mai pagata.","text":"FATTURA DA [g]3.000 €[/g]. [r]MAI PAGATA[/r]"},
 {"id":"b04","visual":"boss","say":"«Fammi causa. Ci vorranno anni.»","text":"«FAMMI CAUSA. [r]CI VORRANNO ANNI[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Non serve per forza una causa lunga: c'è il decreto ingiuntivo.","text":"NON SERVE PER FORZA UNA CAUSA LUNGA: C'È IL [g]DECRETO INGIUNTIVO[/g]"},
 {"id":"b07","visual":"law","say":"Per un'impresa, bastano la fattura e l'estratto delle scritture contabili.","text":"BASTANO [g]LA FATTURA[/g] E [g]L'ESTRATTO DELLE SCRITTURE CONTABILI[/g]"},
 {"id":"b08","visual":"decree","say":"Il giudice ordina di pagare. E se il cliente non si oppone entro quaranta giorni, si può pignorare.","text":"SE NON SI OPPONE [g]ENTRO 40 GIORNI[/g], SI PUÒ [g]PIGNORARE[/g]"},
 {"id":"b09","visual":"cede","say":"Il cliente ci ripensa. «Va bene, ti faccio il bonifico.»","text":"IL CLIENTE CI RIPENSA. «VA BENE, [g]TI FACCIO IL BONIFICO[/g]»"},
]+CTA2("b10","b11","Un cliente non ti paga, e ti dice «fammi causa»?","UN CLIENTE NON TI PAGA E TI DICE [r]«FAMMI CAUSA»[/r]?")
ART=r'''
ART.hook=sceneHook(G(gavel(0,0,0.7,-30),"translate(170,-470)"));
ART.job=b=>
  bulb(330,1000,1.6)+
  A(sparkle(330,780,70,GOLD,3,-60,80),{from:b[0]+":IMPIANTO",loop:"blink:0.9"})+
  guy({x:780,y:1800,s:0.55,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[-120,-160],bendR:30,rh:'point'});
ART.unpaid=b=>
  invoice(330,680,420,"3.000 €",-3)+
  A(stamp(540,1300,"MAI PAGATA",-8),{from:b[0]+":MAI",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"CI VORRANNO ANNI",at:b=>b[0]+":ANNI",extra:b=>G(hourglass(0,0,220),"translate(220,1200)")});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE PROC. CIVILE",art:"ARTT. 633-634",line:"decreto|ingiuntivo",p1:"DECRETO INGIUNTIVO",c1:b=>b[0]+":DECRETO",p2:"FATTURA + SCRITTURE CONTABILI",c2:b=>b[1]+":FATTURA"});
ART.decree=b=>
  A(decreeDoc(110,680,360,480,-5),{from:b[0]+"+0.2",inn:"pop"})+
  A(G(paper(0,0,300,300,txt(127,110,"OPPOSIZIONE",34,"#52525b")+txt(127,210,"40",100,INDIGO)+txt(127,270,"GIORNI",40,INDIGO)),"translate(620,700) rotate(5 150 150)"),{from:b[0]+":40",inn:"pop"})+
  A(stamp(540,1320,"PIGNORAMENTO",-6,GREEN),{from:b[0]+":PIGNORARE",inn:"stamp"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("BONIFICO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["«FAMMI CAUSA,", "[r]CI VORRANNO ANNI[/r]»?", "[g]C'È IL DECRETO INGIUNTIVO[/g]."]
COVER_ART='    coverPair(G(gavel(0,0,0.7,-30),"translate(200,-470)"))'
