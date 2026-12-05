import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from _h import H,W,CTA2
SLUG="reel_tfr_calcolo"; TITLE="Il TFR solo sulla paga base"
BEATS=[H,
 {"id":"b02","visual":"slip","say":"Andrea prende milleottocento euro: milleseicento di paga base, più duecento di superminimo.","text":"ANDREA PRENDE [g]1.800 €[/g]: 1.600 DI PAGA BASE + [g]200 DI SUPERMINIMO[/g]"},
 {"id":"b03","visual":"slip","say":"Quando se ne va, scopre che il TFR è calcolato solo sulla paga base.","text":"QUANDO SE NE VA: TFR CALCOLATO [r]SOLO SULLA PAGA BASE[/r]"},
 {"id":"b04","visual":"boss","say":"«Il superminimo è un regalo mio. Nel TFR non entra.»","text":"«IL SUPERMINIMO È UN REGALO MIO. [r]NEL TFR NON ENTRA[/r]»"},
 W("b05"),
 {"id":"b06","visual":"law","say":"Di regola, il TFR si calcola su tutto quello che ricevi in modo non occasionale.","text":"DI REGOLA, IL TFR SI CALCOLA [g]SU TUTTO QUELLO CHE RICEVI[/g] IN MODO NON OCCASIONALE"},
 {"id":"b07","visual":"law","say":"Quindi anche superminimo e indennità fisse. Salvo quello che dice il tuo contratto collettivo.","text":"QUINDI ANCHE [g]SUPERMINIMO[/g] E [g]INDENNITÀ FISSE[/g], SALVO IL TUO CCNL"},
 {"id":"b08","visual":"calc","say":"In dieci anni, duecento euro esclusi ogni mese fanno quasi duemila euro di TFR in meno.","text":"IN 10 ANNI, 200 € ESCLUSI AL MESE FANNO [r]QUASI 2.000 € DI TFR IN MENO[/r]"},
 {"id":"b09","visual":"cede","say":"Il capo ci ripensa. «Va bene, ricalcolo tutto.»","text":"IL CAPO CI RIPENSA. «VA BENE, [g]RICALCOLO TUTTO[/g]»"},
]+CTA2("b10","b11","Ti hanno calcolato il TFR solo sulla paga base?","TI HANNO CALCOLATO IL TFR [r]SOLO SULLA PAGA BASE[/r]?")
ART=r'''
ART.hook=sceneHook(G(calculator(0,0,180,-8),"translate(90,-560)"));
ART.slip=b=>
  payslipDoc(110,660,560,720,[["Paga base","1.600 €"],["Superminimo","200 €",GREEN]],-3)+
  A(`<ellipse cx="400" cy="1010" rx="250" ry="70" fill="none" stroke="${GREEN}" stroke-width="9" transform="rotate(-4 400 1010)"/>`,{from:b[0]+":SUPERMINIMO",inn:"draw"})+
  A(stamp(560,1250,"ESCLUSO DAL TFR",-8),{from:b[1]+":SOLO",inn:"stamp"})+
  guy({x:880,y:1800,s:0.45,look:-0.3,face:'o',brows:'worried',l:[-30,200],r:[30,200]});
ART.boss=sceneBoss({face:'smirk',brows:'sly',eyes:'sly',lh:'open',stamp:"NON ENTRA",at:b=>b[0]+":ENTRA"});
ART.wrong=sceneWrong;
ART.law=sceneLaw({title:"CODICE CIVILE",art:"ART. 2120",line:"retribuzione|utile",p1:"TUTTO IL NON OCCASIONALE",c1:b=>b[0]+":TUTTO",p2:"ANCHE IL SUPERMINIMO",c2:b=>b[1]+":SUPERMINIMO"});
ART.calc=b=>
  calculator(130,700,300,-6)+
  A(txt(750,860,"200 € × 13 × 10 anni",44,INK),{from:b[0]+"+0.2",inn:"pop"})+
  A(txt(750,960,"÷ 13,5",56,"#52525b"),{from:b[0]+":ESCLUSI",inn:"pop"})+
  A(txt(750,1100,"≈ −1.900 €",88,RED),{from:b[0]+":2.000",inn:"stamp"})+
  guy({x:420,y:1790,s:0.62,look:0.4,face:'o',brows:'up',l:[-30,200],r:[120,-160],bendR:30,rh:'point'});
ART.cede=sceneCede("TUTTO");
ART.cta=sceneCTA2;
'''
COVER_TITLE=["TFR SOLO", "[r]SULLA PAGA BASE[/r]?", "[g]CONTA ANCHE IL SUPERMINIMO[/g]."]
COVER_ART='    coverPair(G(calculator(0,0,180,-8),"translate(110,-560)"))'
