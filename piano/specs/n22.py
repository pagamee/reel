import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA
SLUG="reel_rol"; TITLE="ROL ed ex festività: soldi dimenticati"
BEATS=[H,
 {"id":"b02","visual":"slip","say":"Nella busta paga di Andrea ci sono due voci strane: ROL ed ex festività.","text":"IN BUSTA PAGA CI SONO DUE VOCI STRANE: [g]ROL[/g] ED [g]EX FESTIVITÀ[/g]"},
 {"id":"b03","visual":"hours","say":"Sono ore di permesso. E Andrea, in due anni, non ne ha mai usata una.","text":"SONO [g]ORE DI PERMESSO[/g]. IN 2 ANNI, [r]MAI USATE[/r]"},
 {"id":"b04","visual":"boss","say":"«Non le hai usate? Pazienza: sono scadute.»","text":"«NON LE HAI USATE? PAZIENZA: [r]SONO SCADUTE[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Questi permessi li prevedono i contratti collettivi. E in molti contratti, quelli non goduti vanno pagati.","text":"LI PREVEDONO I CCNL. E IN MOLTI, [g]SE NON LI USI, VANNO PAGATI[/g]"},
 {"id":"b07","visual":"law","say":"Di solito alla scadenza fissata dal contratto, o al più tardi a fine rapporto.","text":"DI SOLITO [g]ALLA SCADENZA DEL CCNL[/g], O AL PIÙ TARDI [g]A FINE RAPPORTO[/g]"},
 {"id":"b08","visual":"calc","say":"In alcuni contratti, tra ROL ed ex festività, si superano le cento ore l'anno.","text":"IN ALCUNI CCNL SI SUPERANO [g]LE 100 ORE L'ANNO[/g]"},
 {"id":"b09","visual":"check","say":"Il consiglio: guarda il saldo dei permessi in busta paga. E controlla che quelli scaduti ti siano stati pagati.","text":"GUARDA IL [g]SALDO PERMESSI[/g] IN BUSTA: QUELLI SCADUTI [g]TE LI HANNO PAGATI?[/g]"},
 {"id":"b10","visual":"cede","say":"Il capo ci ripensa. «Va bene, te li pago in busta.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]TE LI PAGO IN BUSTA[/g]»"},
]+CTA("b11","b12","Hai ore di permesso mai usate, e mai pagate?","HAI ORE DI PERMESSO [r]MAI USATE E MAI PAGATE[/r]?")
ART=r'''
ART.hook=sceneHook(G(paper(0,0,170,220,`<rect x="0" y="0" width="124" height="40" fill="${INDIGO_SOFT}"/>`+txt(62,140,"ROL",56,GREEN)),"translate(70,-640) rotate(-8 85 110)"));
ART.slip=b=>
  payslipDoc(110,660,560,720,[["Residuo ROL","72 h",GREEN],["Ex festività","32 h",GREEN]],-3)+
  A(magnifier(780,1250,110,-20),{from:b[0]+":STRANE",inn:"pop"})+
  guy({x:880,y:1800,s:0.42,look:-0.3,face:'o',brows:'up',l:[-30,200],r:[30,200]});
ART.hours=b=>
  hoursBar(110,820,860,"ORE DI PERMESSO",12,GREEN,GREEN_SOFT,b[0]+":PERMESSO")+
  A(stamp(540,1100,"MAI USATE",-6),{from:b[0]+":MAI",inn:"stamp"})+
  guy({x:540,y:1800,s:0.55,look:0,face:'flat',brows:'worried',eyes:'tired',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"SCADUTE",at:b=>b[0]+":SCADUTE",extra:b=>G(hourglass(0,0,220),"translate(220,1200)")});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CCNL",art:"PERMESSI",line:"ROL|ed ex festività",p1:"NON USATI = PAGATI",c1:b=>b[0]+":PAGATI",p2:"AL PIÙ TARDI A FINE RAPPORTO",c2:b=>b[1]+":FINE"});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(720,880,"ROL + EX FEST.",64,INK),{from:b[0]+"+0.3",inn:"pop"})+
  A(txt(720,1010,"100+ ORE",100,GREEN),{from:b[0]+":100",inn:"stamp"})+
  A(coin(620,1130,48)+coin(730,1100,40)+coin(830,1140,44),{from:b[0]+":ANNO",inn:"drop"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'smirk',brows:'sly',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.check=b=>
  payslipDoc(110,660,560,720,[["Saldo","104 h"],["Pagati?","?",RED]],-3)+
  A(magnifier(760,1240,110,-20),{from:b[0]+":SALDO",inn:"pop"})+
  A(qmark(820,900,110),{from:b[0]+":SCADUTI",inn:"pop"})+
  guy({x:890,y:1800,s:0.42,look:-0.3,face:'smirk',brows:'sly',l:[-30,200],r:[30,200]});
ART.cede=sceneCede("BUSTA");
ART.cta=sceneCTA;
'''
COVER_TITLE=["ORE DI [g]PERMESSO[/g]","[r]MAI USATE[/r]?","[g]TE LE DEVONO PAGARE[/g]."]
COVER_ART='    coverPair(G(paper(0,0,170,220,`<rect x="0" y="0" width="124" height="40" fill="${INDIGO_SOFT}"/>`+txt(62,140,"ROL",56,GREEN)),"translate(110,-640) rotate(-8 85 110)"))'
