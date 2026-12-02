import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_festivi"; TITLE="Lavori a Natale e ti pagano uguale"
BEATS=[H,
 {"id":"b02","visual":"shop","say":"Andrea lavora in un supermercato. A Natale, a Santo Stefano, e quasi tutte le domeniche.","text":"ANDREA LAVORA A [r]NATALE[/r], A [r]SANTO STEFANO[/r] E QUASI TUTTE LE DOMENICHE"},
 {"id":"b03","visual":"slip","say":"Ma in busta paga, quei giorni valgono come un martedì qualsiasi.","text":"MA IN BUSTA QUEI GIORNI VALGONO [r]COME UN MARTEDÌ QUALSIASI[/r]"},
 {"id":"b04","visual":"boss","say":"«Il negozio è aperto, e tu lavori. Che differenza fa?»","text":"«IL NEGOZIO È APERTO E TU LAVORI. [r]CHE DIFFERENZA FA?[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Per legge, se lavori in una festività nazionale, oltre alla paga normale ti spettano le ore lavorate, con la maggiorazione per il lavoro festivo.","text":"NEI FESTIVI: [g]PAGA NORMALE + ORE LAVORATE[/g], CON LA MAGGIORAZIONE"},
 {"id":"b07","visual":"law","say":"E se una festività cade di domenica, a chi ha lo stipendio mensile spetta una giornata di paga in più.","text":"FESTA DI DOMENICA? CON LO STIPENDIO MENSILE, [g]UNA GIORNATA IN PIÙ[/g]"},
 {"id":"b08","visual":"sunday","say":"Per le domeniche, molti contratti collettivi prevedono una maggiorazione, e il riposo in un altro giorno.","text":"DOMENICHE: IN MOLTI CCNL [g]MAGGIORAZIONE[/g] E [g]RIPOSO IN UN ALTRO GIORNO[/g]"},
 {"id":"b09","visual":"calc","say":"Anni di festivi pagati come giorni normali possono diventare una bella cifra. E si recuperano.","text":"ANNI DI FESTIVI PAGATI COME GIORNI NORMALI: [g]SI RECUPERANO[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, ti pago le maggiorazioni.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TI PAGO LE MAGGIORAZIONI[/g]»"},
]+CTA("b11","b12","Lavori nei festivi e ti pagano come sempre?","LAVORI NEI FESTIVI E [r]TI PAGANO COME SEMPRE[/r]?")
ART=r'''
const calPage=(x,y,w,mon,day,col=RED,rot=0)=>paper(x,y,w,w*1.1,
  `<rect x="0" y="0" width="${w-46}" height="${w*0.3}" fill="${col===RED?RED_SOFT:GREEN_SOFT}"/>`+
  fitTxt((w-46)/2,w*0.22,mon,(w-46)*0.86,w*0.17,col)+fitTxt((w-46)/2,w*0.8,day,(w-46)*0.86,w*0.36,INK),rot);
ART.hook=sceneHook(G(calPage(0,0,170,"DIC","25"),"translate(70,-650) rotate(-8 85 95)"));
ART.shop=b=>
  A(calPage(90,700,270,"DICEMBRE","25",RED,-6),{from:b[0]+":NATALE",inn:"pop"})+
  A(calPage(400,680,270,"DICEMBRE","26",RED,3),{from:b[0]+":STEFANO",inn:"pop"})+
  A(calPage(710,700,270,"OGNI","DOM",RED,-3),{from:b[0]+":DOMENICHE",inn:"pop"})+
  guy({x:540,y:1800,s:0.55,look:0,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.slip=b=>
  payslipDoc(110,660,560,720,[["Natale","normale",RED],["Domenica","normale",RED]],-3)+
  A(`<ellipse cx="420" cy="1010" rx="250" ry="150" fill="none" stroke="${RED}" stroke-width="9" transform="rotate(-5 420 1010)"/>`,{from:b[0]+":MARTEDÌ",inn:"draw"})+
  guy({x:870,y:1790,s:0.6,look:-0.3,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"CHE DIFFERENZA FA?",at:b=>b[0]+":DIFFERENZA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"LEGGE 260/1949",art:"FESTIVITÀ",line:"maggiorazione|per lavoro festivo",p1:"PAGA + ORE CON MAGGIORAZIONE",c1:b=>b[0]+":ORE",p2:"FESTA DI DOMENICA: +1 GIORNATA",c2:b=>b[1]+":GIORNATA"});
ART.sunday=b=>
  A(calPage(110,700,330,"DOMENICA","+ %",GREEN,-5),{from:b[0]+":MAGGIORAZIONE",inn:"pop"})+
  A(calPage(600,700,330,"UN ALTRO GIORNO","RIPOSO",GREEN,4),{from:b[0]+":RIPOSO",inn:"pop"})+
  guy({x:540,y:1800,s:0.5,look:0,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,900,"FESTIVI × ANNI",64,INK),{from:b[0]+"+0.3",inn:"pop"})+
  A(txt(720,1020,"SI RECUPERANO",64,GREEN),{from:b[0]+":RECUPERANO",inn:"stamp"})+
  A(coin(620,1140,48)+coin(730,1110,40)+coin(830,1150,44),{from:b[0]+":RECUPERANO",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("MAGGIORAZIONI");
ART.cta=sceneCTA;
'''
COVER_TITLE=["LAVORI A [r]NATALE[/r]","E TI PAGANO [r]UGUALE[/r]?","[g]TI SPETTA DI PIÙ[/g]."]
COVER_ART='    coverPair(G(calPage(0,0,170,"DIC","25"),"translate(110,-650) rotate(-8 85 95)"))'
