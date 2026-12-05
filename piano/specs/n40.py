import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_trattenute"; TITLE="Rompi, paghi?"
BEATS=[H,
 {"id":"b02","visual":"tray","say":"Andrea fa il cameriere. Una sera, gli cade un vassoio di bicchieri.","text":"ANDREA FA IL CAMERIERE. UNA SERA, [r]GLI CADE UN VASSOIO[/r]"},
 {"id":"b03","visual":"slip","say":"A fine mese, in busta paga: meno duecento euro. «Bicchieri rotti.»","text":"A FINE MESE, IN BUSTA: [r]−200 €[/r]. «BICCHIERI ROTTI»"},
 {"id":"b04","visual":"boss","say":"«Rompi, paghi. E la prossima volta te ne scalo il doppio.»","text":"«ROMPI, PAGHI. [r]LA PROSSIMA VOLTA IL DOPPIO[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Le multe disciplinari esistono. Ma solo dopo una contestazione scritta, e al massimo quattro ore di paga.","text":"LE MULTE CI SONO, MA [g]DOPO UNA CONTESTAZIONE SCRITTA[/g] E [g]MAX 4 ORE DI PAGA[/g]"},
 {"id":"b07","visual":"law","say":"E i danni non si scalano a piacere: il datore deve dimostrare la tua colpa.","text":"I DANNI NON SI SCALANO A PIACERE: [g]IL DATORE DEVE DIMOSTRARE LA COLPA[/g]"},
 {"id":"b08","visual":"calc","say":"E se succede ogni mese? In un anno, sono duemilaquattrocento euro da recuperare.","text":"E SE SUCCEDE OGNI MESE? IN UN ANNO, [g]2.400 € DA RECUPERARE[/g]"},
 {"id":"b09","visual":"cede","say":"Il capo ci ripensa. «Va bene, te li ridò.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TE LI RIDÒ[/g]»"},
]+CTA2("b10","b11","Ti scalano soldi dallo stipendio, senza spiegazioni?","TI SCALANO SOLDI DALLO STIPENDIO [r]SENZA SPIEGAZIONI[/r]?")
ART=r'''
ART.hook=sceneHook(G(glass(0,0,0.9),"translate(170,-420)"));
ART.tray=b=>
  A(G(glass(0,0,1.1,-30)+glass(160,40,1.1,25)+glass(-150,60,1.1,-60),"translate(560,1000)"),{from:b[0]+":CADE",inn:"drop"})+
  A(stamp(560,780,"CRASH!",-8),{from:b[0]+":VASSOIO",inn:"stamp"})+
  guy({x:300,y:1800,s:0.55,look:0.3,face:'o',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.slip=b=>
  payslipDoc(110,660,560,720,[["Netto","1.400 €"],["Trattenuta","−200 €",RED]],-3)+
  A(`<ellipse cx="400" cy="1010" rx="250" ry="70" fill="none" stroke="${RED}" stroke-width="9" transform="rotate(-4 400 1010)"/>`,{from:b[0]+":200",inn:"draw"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'angry',eyes:'sly',lh:'point',stamp:"ROMPI, PAGHI",at:b=>b[0]+":PAGHI"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"STATUTO LAVORATORI",art:"ART. 7",line:"sanzioni|disciplinari",p1:"CONTESTAZIONE + MAX 4 ORE",c1:b=>b[0]+":CONTESTAZIONE",p2:"LA COLPA VA DIMOSTRATA",c2:b=>b[1]+":DIMOSTRARE"});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"200 € × 12",70,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(720,1010,"2.400 €",100,GREEN),{from:b[0]+":2.400",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":RECUPERARE",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("RIDÒ");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["TI SCALANO SOLDI", "[r]DALLO STIPENDIO[/r]?", "[g]NON SEMPRE SI PUÒ[/g]."]
COVER_ART='    coverPair(G(glass(0,0,0.9),"translate(200,-420)"))'
