import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_appalto"; TITLE="Lavori in appalto e non ti pagano"
BEATS=[H,
 {"id":"b02","visual":"job","say":"Andrea fa le pulizie in un grande supermercato. Ma è assunto da una cooperativa.","text":"ANDREA FA LE PULIZIE IN UN SUPERMERCATO, ASSUNTO DA UNA [r]COOPERATIVA[/r]"},
 {"id":"b03","visual":"gone","say":"Da tre mesi la cooperativa non lo paga. E ora è sparita.","text":"DA 3 MESI [r]NON LO PAGA[/r]. E ORA È SPARITA"},
 {"id":"b04","visual":"boss","say":"Il supermercato: «Noi non c'entriamo. Non sei un nostro dipendente.»","text":"«NOI NON C'ENTRIAMO. [r]NON SEI UN NOSTRO DIPENDENTE[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Negli appalti, il committente risponde insieme all'appaltatore.","text":"NEGLI APPALTI IL COMMITTENTE [g]RISPONDE INSIEME[/g] ALL'APPALTATORE"},
 {"id":"b07","visual":"law","say":"Per stipendi, TFR e contributi. Fino a due anni dalla fine dell'appalto.","text":"PER [g]STIPENDI, TFR E CONTRIBUTI[/g], FINO A 2 ANNI DALLA FINE"},
 {"id":"b08","visual":"claim","say":"Quindi Andrea può chiedere gli arretrati direttamente al supermercato.","text":"ANDREA PUÒ CHIEDERE GLI ARRETRATI [g]DIRETTAMENTE AL SUPERMERCATO[/g]"},
 {"id":"b09","visual":"cede","say":"Il supermercato ci ripensa. «Va bene, paghiamo noi.»","text":"IL SUPERMERCATO CI RIPENSA. «VA BENE, [g]PAGHIAMO NOI[/g]»"},
]+CTA2("b10","b11","Lavori in appalto, e non ti pagano?","LAVORI IN APPALTO E [r]NON TI PAGANO[/r]?")
ART=r'''
const market=(x,y)=>G(bankBuilding(0,0,300,"")+fitTxt(0,120,"SUPERMERCATO",340,46,INDIGO),`translate(${x},${y})`);
ART.hook=sceneHook(G(mop(0,0,0.55),"translate(170,-420)"));
ART.job=b=>
  market(720,1000)+
  A(pill(320,800,440,"COOPERATIVA",RED),{from:b[0]+":COOPERATIVA",inn:"stamp"})+
  mop(560,1650,0.9)+
  guy({x:340,y:1800,s:0.55,look:0.3,face:'smile',brows:'up',l:[-30,200],r:[120,-60],bendR:30,rh:'dot'});
ART.gone=b=>
  monthsGrid(260,660,560,3,3,[b[0]+"+0.3",b[0]+"+0.6",b[0]+"+0.9"],{title:"STIPENDI",col:RED})+
  A(stamp(540,1250,"SPARITA",-8),{from:b[0]+":SPARITA",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"NON C'ENTRIAMO",at:b=>b[0]+":ENTRIAMO"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 276/2003",art:"ART. 29",line:"responsabilità|solidale",p1:"COMMITTENTE + APPALTATORE",c1:b=>b[0]+":COMMITTENTE",p2:"STIPENDI, TFR, CONTRIBUTI",c2:b=>b[1]+":STIPENDI"});
ART.claim=b=>
  market(760,1000)+
  A(pth("M 380 1150 L 560 1000 M 520 1000 L 560 1000 L 556 1040","none",12,GREEN),{from:b[0]+":DIRETTAMENTE",inn:"fade"})+
  A(coin(640,1250,56)+coin(760,1220,46)+coin(870,1270,50),{from:b[0]+":SUPERMERCATO",inn:"drop"})+
  guy({x:300,y:1800,s:0.6,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[150,-120],bendR:30,rh:'point'});
ART.cede=sceneCede("PAGHIAMO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["LAVORI IN APPALTO", "E [r]NON TI PAGANO[/r]?", "[g]PAGA ANCHE IL COMMITTENTE[/g]."]
COVER_ART='    coverPair(G(mop(0,0,0.55),"translate(200,-420)"))'
