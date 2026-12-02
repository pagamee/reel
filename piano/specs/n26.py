import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_fondo_pensione"; TITLE="Il TFR nel fondo pensione, mai versato"
BEATS=[H,
 {"id":"b02","visual":"choice","say":"Anni fa, Andrea ha scelto di mandare il suo TFR a un fondo pensione.","text":"ANDREA HA SCELTO DI MANDARE IL SUO TFR A UN [g]FONDO PENSIONE[/g]"},
 {"id":"b03","visual":"statement","say":"Un giorno apre l'estratto conto del fondo. Da un anno e mezzo, non è arrivato niente.","text":"APRE L'ESTRATTO CONTO: [r]DA UN ANNO E MEZZO NON È ARRIVATO NIENTE[/r]"},
 {"id":"b04","visual":"boss","say":"«Tranquillo, tanto sono soldi per la pensione. Prima o poi li verso.»","text":"«TRANQUILLO, SONO SOLDI PER LA PENSIONE. [r]PRIMA O POI LI VERSO[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Se hai scelto il fondo pensione, l'azienda deve versarci il TFR, e i contributi previsti, alle scadenze.","text":"L'AZIENDA DEVE VERSARE AL FONDO [g]TFR E CONTRIBUTI[/g], [g]ALLE SCADENZE[/g]"},
 {"id":"b07","visual":"law","say":"Se non lo fa, sono soldi tuoi che mancano. E si possono recuperare.","text":"SE NON LO FA, SONO [r]SOLDI TUOI CHE MANCANO[/r]. E [g]SI RECUPERANO[/g]"},
 {"id":"b08","visual":"fund","say":"E se l'azienda è insolvente, c'è anche un Fondo di garanzia dell'INPS, apposta per questi versamenti.","text":"SE L'AZIENDA È INSOLVENTE, C'È UN [g]FONDO DI GARANZIA INPS[/g] APPOSTA"},
 {"id":"b09","visual":"check","say":"Il consiglio: controlla l'estratto del fondo almeno una volta l'anno. È lì che vedi se mancano versamenti.","text":"CONTROLLA L'[g]ESTRATTO DEL FONDO[/g] ALMENO UNA VOLTA L'ANNO"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, verso tutto entro il mese.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]VERSO TUTTO[/g]»"},
]+CTA("b11","b12","Il tuo fondo pensione è fermo da mesi?","IL TUO FONDO PENSIONE È [r]FERMO DA MESI[/r]?")
ART=r'''
const fundPhone=(x,y,w,big,bigCol,rot)=>phone(x,y,w,rct(12,40,w-24,70,0,INDIGO_SOFT,0)+txt(w/2,88,"FONDO",32,INDIGO)+
  txt(w*0.16,180,"GEN",30,"#52525b","start")+txt(w*0.84,180,"0 €",30,RED,"end")+
  txt(w*0.16,240,"FEB",30,"#52525b","start")+txt(w*0.84,240,"0 €",30,RED,"end")+
  txt(w*0.16,300,"MAR",30,"#52525b","start")+txt(w*0.84,300,"0 €",30,RED,"end")+
  txt(w/2,430,big,70,bigCol),rot);
ART.hook=sceneHook(G(iconPiggy(),"translate(180,-470) scale(0.8)"));
ART.choice=b=>
  sack(270,1000,1.3)+
  A(pth("M 420 1000 L 600 1000 M 565 965 L 600 1000 L 565 1035","none",12,GREEN),{from:b[0]+":MANDARE",inn:"fade"})+
  A(G(bankBuilding(0,0,300,"")+txt(0,130,"FONDO",50,INDIGO),"translate(790,1060)"),{from:b[0]+":FONDO",inn:"pop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.statement=b=>
  fundPhone(380,640,320,"+ 0 €",RED,-3)+
  A(stamp(540,1300,"18 MESI",-8),{from:b[0]+":ANNO",inn:"stamp"})+
  guy({x:880,y:1800,s:0.5,look:-0.3,face:'o',brows:'worried',sweat:true,l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"PRIMA O POI",at:b=>b[0]+":PRIMA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"D.LGS. 252/2005",art:"ART. 8",line:"versamenti|alle scadenze",p1:"TFR E CONTRIBUTI AL FONDO",c1:b=>b[0]+":TFR",p2:"SOLDI TUOI: SI RECUPERANO",c2:b=>b[1]+":RECUPERANO"});
ART.fund=b=>
  A(bigUmbrella(540,980,300,["FONDO DI","GARANZIA","INPS"]),{from:b[0]+":FONDO",inn:"pop"})+drops([200,320,760,880],700)+
  G(iconPiggy(),"translate(470,1330) scale(0.9)")+
  guy({x:900,y:1800,s:0.45,look:-0.3,face:'grin',brows:'up',l:[-30,200],r:[30,200]});
ART.check=b=>
  fundPhone(300,640,320,"?",RED,-3)+
  A(magnifier(760,1100,120,-20),{from:b[0]+":ESTRATTO",inn:"pop"})+
  guy({x:860,y:1800,s:0.45,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("VERSO");
ART.cta=sceneCTA;
'''
COVER_TITLE=["IL TUO [g]FONDO PENSIONE[/g]","[r]È FERMO[/r]?","[g]QUEI SOLDI SI RECUPERANO[/g]."]
COVER_ART='    coverPair(G(iconPiggy(),"translate(200,-470) scale(0.8)"))'
