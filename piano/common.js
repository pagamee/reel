/* ---------- scene ricorrenti del piano ---------- */
const HEART=(x,y,s=1)=>`<path d="M 0 30 C -60 -30 -130 20 0 120 C 130 20 60 -30 0 30 Z" fill="#fca5a5" stroke="${INK}" stroke-width="7" transform="translate(${x},${y}) scale(${s})"/>`;
const sceneWrong=b=>
  guy({x:420,y:1780,s:1.0,look:0.4,face:'smirk',brows:'sly',eyes:'sly',l:[-26,168],bendL:78,r:[40,-236],bendR:30,rh:'up'})+
  boss({x:880,y:1790,s:0.6,look:-0.5,face:'o',brows:'worried',l:[-30,200],r:[30,200]})+
  A(qmark(880,1060,110),{from:b[0]+"+0.4",loop:"bob:10:1.2"})+
  A(sparkle(620,880,60,GREEN,3,-60,80),{from:b[0]+"+0.3",loop:"blink:0.9"});
const sceneCede=(word)=>b=>
  guy({x:290,y:1770,s:0.92,look:0.6,face:'smirk',brows:'sly',eyes:'sly',l:[-30,230],r:[30,230]})+
  boss({x:810,y:1770,s:0.92,look:-0.5,face:'wavy',brows:'worried',sweat:true,l:[-170,-40],bendL:26,lh:'open',r:[160,-40],bendR:26,rh:'open'})+
  A(sparkle(560,860,60,GREEN,3,-70,80),{from:b[0]+":"+word,loop:"blink:0.9"});
const sceneCTA=b=>
  guy({x:330,y:1560,s:0.84,look:0.4,face:'grin',brows:'up',l:[-30,230],r:[210,-120],bendR:30,rh:'dot'})+
  phone(540,640,250,
    rct(12,40,226,70,0,INDIGO_SOFT,0)+txt(125,88,"Pagamee",30,INDIGO)+
    chatBubble(24,140,190,80,"#f4f4f5")+
    A(chatBubble(40,240,190,80,INDIGO_SOFT),{from:b[1]+":SCRIVICI"})+
    A(chatBubble(24,340,170,80,"#f4f4f5"),{from:b[1]+":VERIFICHIAMO"}),-4)+
  thumbOver(556,994,-30,30,0.84)+
  A(sparkle(830,640,60,INDIGO,3,-60,80),{from:b[1]+":SCRIVICI",loop:"blink:0.9"})+
  A(G(pagameeMark(-190,0,120)+sans(-100,38,"Pagamee",112,INK,"start"),"translate(540,1720)"),{from:b[0]+"+0.4",inn:"rise"});
/* libro della legge con due pillole che entrano sulle parole */
const sceneLaw=(o)=>b=>
  book(170,640,740,420,{title:o.title,art:o.art,line:o.line})+
  (o.p1?A(pill(540,1150,820,o.p1,GREEN),{from:o.c1(b),inn:"stamp"}):"")+
  (o.p2?A(pill(540,1290,820,o.p2,o.col2||GREEN),{from:o.c2(b),inn:"stamp"}):"")+
  guy({x:900,y:1800,s:0.45,look:-0.3,face:'smile',brows:'up',l:[-30,200],r:[30,200]});
const sceneHook=(prop)=>b=>
  guy({x:470,y:1760,s:1.12,look:0.35,face:'smirk',brows:'sly',eyes:'sly',l:[-26,168],bendL:78,r:[56,70],bendR:40,rh:'dot',behind:prop})+
  A(sparkle(840,1000,70,GREEN,3,-45,80),{from:b[0]+"+0.5",loop:"blink:0.9"});
const sceneBoss=(o)=>b=>
  boss({x:600,y:1780,s:1.0,look:-0.2,face:o.face||'smirk',brows:o.brows||'sly',eyes:o.eyes||'dot',l:[-200,-60],bendL:30,lh:o.lh||'point',r:o.r||[30,230],bendR:30,rh:o.rh||'dot',behind:o.behind||''})+
  (o.stamp?A(stamp(560,780,o.stamp,-6),{from:o.at(b),inn:"stamp"}):"")+(o.extra?o.extra(b):"");
const coverPair=(prop)=>
  boss({x:870,y:1790,s:0.62,look:-0.5,face:'sad',brows:'worried',sweat:true,l:[-30,230],r:[30,230]})+
  guy({x:400,y:1770,s:1.0,look:0.3,face:'grin',brows:'up',l:[-150,-70],bendL:30,lh:'thumb',r:[56,70],bendR:40,rh:'dot',front:prop})+
  sparkle(180,860,60,GREEN,3,-130,80);
/* chiusura della nuova serie: "Noi di Pagamee recuperiamo i tuoi crediti..." */
const sceneCTA2=b=>
  guy({x:330,y:1560,s:0.84,look:0.4,face:'grin',brows:'up',l:[-30,230],r:[210,-120],bendR:30,rh:'dot'})+
  phone(540,640,250,
    rct(12,40,226,70,0,INDIGO_SOFT,0)+txt(125,88,"Pagamee",30,INDIGO)+
    chatBubble(24,140,190,80,"#f4f4f5")+
    A(chatBubble(40,240,190,80,INDIGO_SOFT),{from:b[1]+":RECUPERIAMO"})+
    A(chatBubble(24,340,170,80,"#f4f4f5"),{from:b[1]+":SCRIVICI"}),-4)+
  thumbOver(556,994,-30,30,0.84)+
  A(sparkle(830,640,60,INDIGO,3,-60,80),{from:b[1]+":PAGAMEE",loop:"blink:0.9"})+
  A(G(pagameeMark(-190,0,120)+sans(-100,38,"Pagamee",112,INK,"start"),"translate(540,1720)"),{from:b[0]+"+0.4",inn:"rise"});
/* fattura: foglio con intestazione e importo */
const invoice=(x,y,w,amount,rot=0,col=INK)=>paper(x,y,w,w*1.25,
  `<rect x="0" y="0" width="${w-46}" height="${w*0.2}" fill="${INDIGO_SOFT}"/>`+fitTxt((w-46)/2,w*0.14,"FATTURA",(w-46)*0.8,w*0.11,INDIGO)+
  lines(w*0.1,w*0.36,w*0.62,3,w*0.12,"#d4d4d8",5)+fitTxt((w-46)/2,w*1.05,amount,(w-46)*0.85,w*0.17,col),rot);
/* furgone della ditta di trasporti; (x,y) = ruote a terra, al centro */
const van=(x,y,s=1)=>G(rct(-170,-190,240,160,14,"#e0e7ff",7)+pth("M 70 -150 L 140 -150 L 180 -90 L 180 -30 L 70 -30 Z","#c7d2fe",7)+
  rct(92,-136,52,40,6,"#f8fafc",5)+cir(-100,-20,34,"#3f3f46",7)+cir(110,-20,34,"#3f3f46",7)+cir(-100,-20,12,"#d4d4d8",0)+cir(110,-20,12,"#d4d4d8",0),
  `translate(${x},${y}) scale(${s})`);
/* lampadina (elettricista) */
const bulb=(x,y,s=1)=>G(`<path d="M -70 -10 A 90 90 0 1 1 70 -10 Q 40 30 40 70 L -40 70 Q -40 30 -70 -10 Z" fill="#fde68a" stroke="${INK}" stroke-width="8"/>`+
  rct(-42,70,84,24,6,"#a1a1aa",6)+rct(-36,94,72,22,6,"#a1a1aa",6)+pth("M -24 40 L -12 -30 L 0 10 L 12 -30 L 24 40","none",6,"#b45309"),`translate(${x},${y}) scale(${s})`);
/* scopa a frange (pulizie) */
const mop=(x,y,s=1)=>G(ln(0,-260,0,40,12,"#a16207")+`<path d="M -60 40 L 60 40 L 80 120 L -80 120 Z" fill="#e0e7ff" stroke="${INK}" stroke-width="7"/>`+
  ln(-50,60,-60,118,4,"#94a3b8")+ln(-20,60,-22,118,4,"#94a3b8")+ln(20,60,22,118,4,"#94a3b8")+ln(50,60,60,118,4,"#94a3b8"),`translate(${x},${y}) scale(${s})`);
/* bicchiere (cameriere) */
const glass=(x,y,s=1,rot=0)=>G(`<path d="M -40 -90 L 40 -90 Q 44 -20 0 0 Q -44 -20 -40 -90 Z" fill="rgba(191,219,254,0.5)" stroke="${INK}" stroke-width="6"/>`+ln(0,0,0,60,6)+ln(-28,60,28,60,7),`translate(${x},${y}) rotate(${rot}) scale(${s})`);
/* macchina fotografica */
const camera=(x,y,s=1)=>G(rct(-110,-60,220,140,18,"#e4e4e7",7)+rct(-60,-86,70,30,8,"#d4d4d8",6)+cir(0,10,46,"#3f3f46",7)+cir(0,10,24,"#93c5fd",5)+cir(72,-30,8,RED,0),`translate(${x},${y}) scale(${s})`);
