import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_fine_rapporto"; TITLE="L'ultima busta che non arriva"
BEATS=[H,
 {"id":"b02","visual":"leave","say":"Andrea si dimette, con il preavviso. Ultimo giorno di lavoro.","text":"ANDREA SI DIMETTE, CON IL PREAVVISO. [g]ULTIMO GIORNO[/g]"},
 {"id":"b03","visual":"wait","say":"Passano tre mesi. Niente ultimo stipendio, niente TFR.","text":"PASSANO 3 MESI: [r]NIENTE ULTIMO STIPENDIO, NIENTE TFR[/r]"},
 {"id":"b04","visual":"boss","say":"«Le competenze finali? Con calma, ho altro da fare.»","text":"«LE COMPETENZE FINALI? [r]CON CALMA[/r], HO ALTRO DA FARE»"},
 W("b05"),
 {"id":"b06","visual":"list","say":"A fine rapporto spettano l'ultimo stipendio, le ferie non godute, i ratei di tredicesima e il TFR.","text":"SPETTANO [g]ULTIMO STIPENDIO[/g], [g]FERIE[/g], [g]RATEI[/g] E [g]TFR[/g]"},
 {"id":"b07","visual":"law","say":"Vanno pagati nei tempi del contratto collettivo. Dopo, maturano interessi e rivalutazione.","text":"NEI TEMPI DEL CCNL. DOPO, [g]INTERESSI E RIVALUTAZIONE[/g]"},
 {"id":"b08","visual":"decree","say":"E con l'ultima busta paga si può chiedere un decreto ingiuntivo.","text":"CON L'ULTIMA BUSTA PAGA, [g]DECRETO INGIUNTIVO[/g]"},
 {"id":"b09","visual":"cede","say":"Il vecchio capo ci ripensa. «Va bene, bonifico entro venerdì.»","text":"IL VECCHIO CAPO CI RIPENSA. «VA BENE, [g]BONIFICO ENTRO VENERDÌ[/g]»"},
]+CTA2("b10","b11","Te ne sei andato, e ti devono ancora l'ultima busta?","TE NE SEI ANDATO E [r]TI DEVONO L'ULTIMA BUSTA[/r]?")
ART=r'''
ART.hook=sceneHook(G(cardboardBox(0,0,200),"translate(90,-480)"));
ART.leave=b=>
  guy({x:330,y:1770,s:0.95,look:0.5,face:'smile',brows:'up',l:[118,118],bendL:30,r:[-118,118],bendR:30,front:cardboardBox(-170,-470,340)})+
  A(stamp(780,900,"ULTIMO GIORNO",-6,GREEN),{from:b[0]+":ULTIMO",inn:"stamp"});
ART.wait=b=>
  monthsGrid(260,660,560,3,3,[b[0]+"+0.3",b[0]+"+0.6",b[0]+"+0.9"],{title:"IN ATTESA",col:RED})+
  A(pill(540,1250,600,"0 € DI TFR",RED),{from:b[0]+":TFR",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'sad',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"CON CALMA",at:b=>b[0]+":CALMA"});
ART.wrong=sceneWrong;
ART.list=b=>
  checklist(150,660,780,"FINE RAPPORTO",[{t:"ULTIMO STIPENDIO",from:b[0]+":STIPENDIO"},{t:"FERIE NON GODUTE",from:b[0]+":FERIE"},{t:"RATEI DI 13ª",from:b[0]+":RATEI"},{t:"TFR",from:b[0]+":TFR"}])+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.law=sceneLaw({title:"CCNL",art:"FINE RAPPORTO",line:"competenze|finali",p1:"NEI TEMPI DEL CCNL",c1:b=>b[0]+":TEMPI",p2:"+ INTERESSI E RIVALUTAZIONE",c2:b=>b[0]+":INTERESSI"});
ART.decree=b=>
  A(decreeDoc(620,680,330,440,5),{from:b[0]+":DECRETO",inn:"pop"})+
  payslipDoc(110,700,380,480,[["Ultima busta","✓"]],-6)+
  guy({x:540,y:1790,s:0.55,look:0,face:'smirk',brows:'sly',l:[-150,-60],bendL:30,lh:'open',r:[150,-60],bendR:30,rh:'open'});
ART.cede=sceneCede("BONIFICO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["TE NE SEI ANDATO", "E [r]L'ULTIMA BUSTA NON ARRIVA[/r]?", "[g]TI SPETTA TUTTO[/g]."]
COVER_ART='    coverPair(G(cardboardBox(0,0,200),"translate(130,-480)"))'
