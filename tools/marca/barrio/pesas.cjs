// Cuarta vuelta (27-dic-2026): el dueño pide que se entienda que es de entrenamiento. Misma mano ruda, con pesas de verdad.
// `node pesas.cjs salida.png` los dibuja.
const {puno,PIEL,CREMA,ORO,ACERO,poly,linea,rayos,estrella}=require('./puno.cjs');
const O='#1B0F1C';
/** Un disco de canto: cuatro planos y su filo de luz. */
const disco=(x,w,h,[l,m,s])=>{const y=452-h/2,k=Math.min(26,w*.3);const f=[[x+k,y],[x+w-k,y],[x+w,y+k],[x+w,y+h-k],[x+w-k,y+h],[x+k,y+h],[x,y+h-k],[x,y+k]];
 return `${poly(f,O,`stroke="${O}" stroke-width="56" stroke-linejoin="round"`)}${poly(f,m)}${poly([[x+w*.62,y],[x+w-k,y],[x+w,y+k],[x+w,y+h-k],[x+w-k,y+h],[x+w*.62,y+h]],s)}${poly([[x+k,y],[x+w-k,y],[x+w,y+k],[x,y+k]],l)}${poly([[x+w*.16,y+h*.17],[x+w*.32,y+h*.17],[x+w*.32,y+h*.52],[x+w*.16,y+h*.56]],l)}`;};
const mancuerna=(barra,a,b)=>`<rect x="-110" y="400" width="1244" height="104" rx="26" fill="${O}" stroke="${O}" stroke-width="56"/><rect x="-110" y="400" width="1244" height="104" rx="26" fill="${barra[1]}"/><rect x="-100" y="410" width="1224" height="26" rx="10" fill="${barra[0]}"/><rect x="-110" y="468" width="1244" height="36" rx="16" fill="${barra[2]}"/>
 ${disco(-42,112,400,b)}${disco(954,112,400,b)}${disco(66,128,560,a)}${disco(830,128,560,a)}`;
const TEJA=['#FF8A5C','#D8402B','#8E1F1C'],VERDE=['#3FA08F','#0F6158','#0A3F3C'],AMBAR=['#FFE49A','#F0B23C','#A9651C'],NEGRO=['#6B6072','#3A3040','#211827'];
/** El brazo doblado, con el bíceps arriba; la mano llega con su pesa. */
function brazo(c,manga){
 const f=[[-160,700],[120,640],[240,560],[360,520],[470,540],[548,612],[590,560],[600,430],[850,430],[880,560],[880,720],[840,850],[740,930],[600,950],[430,930],[240,960],[-160,1080]];
 return `${poly(f,O,`stroke="${O}" stroke-width="60" stroke-linejoin="round"`)}${poly(f,c.m)}
 ${poly([[120,640],[240,560],[360,520],[470,540],[520,590],[420,610],[300,630],[190,700]],c.l)}${poly([[270,570],[362,540],[430,556],[350,584],[280,606]],c.w)}
 ${poly([[190,790],[330,770],[470,730],[566,640],[600,760],[560,840],[430,930],[240,960],[120,1000]],c.s)}
 ${poly([[600,430],[690,430],[670,590],[640,720],[590,660],[590,560]],c.l)}
 ${poly([[780,430],[850,430],[880,560],[880,720],[840,850],[740,930],[600,950],[720,840],[790,700]],c.s)}
 ${linea([[548,612],[590,690],[584,770]],O,24)}${linea([[250,800],[380,790],[480,740]],O,18)}${linea([[730,520],[742,620],[716,700]],c.d,14)}
 ${poly([[-160,650],[110,610],[150,760],[160,900],[120,1040],[-160,1110]],O,`stroke="${O}" stroke-width="56" stroke-linejoin="round"`)}${poly([[-160,650],[110,610],[150,760],[160,900],[120,1040],[-160,1110]],manga[1])}${poly([[-160,650],[110,610],[128,690],[-160,740]],manga[0])}${poly([[160,880],[120,1040],[-160,1110],[-160,960]],manga[2])}`;
}
/** Pesa rusa con cinta de pelea y ceño: el objeto es la cara. */
const FIERRO={l:'#A79BB0',m:'#5F5368',s:'#382D42'};
const rusa=()=>{const A='M330,440 C250,300 262,130 400,110 L624,110 C762,130 774,300 694,440 L590,420 C642,330 640,232 590,222 L434,222 C384,232 382,330 434,420 Z';
 const C=[[330,384],[694,384],[820,480],[868,620],[846,770],[770,890],[660,940],[364,940],[254,890],[178,770],[156,620],[204,480]];
 return `<g transform="translate(-20 0) rotate(-6 512 512) translate(512 512) scale(.94) translate(-512 -512)"><path d="${A}" fill="${O}" stroke="${O}" stroke-width="60" stroke-linejoin="round"/>${poly(C,O,`stroke="${O}" stroke-width="60" stroke-linejoin="round"`)}
 <path d="${A}" fill="${FIERRO.m}"/>${poly([[400,126],[624,126],[668,160],[356,160]],FIERRO.l)}${poly([[640,140],[716,220],[724,330],[690,420],[620,400],[650,300],[630,214]],FIERRO.s)}
 ${poly(C,FIERRO.m)}${poly([[330,384],[620,384],[500,440],[300,500],[190,600],[204,480]],FIERRO.l)}${poly([[694,384],[820,480],[868,620],[846,770],[770,890],[660,940],[470,940],[640,850],[730,700],[740,520]],FIERRO.s)}
 ${poly([[176,500],[848,500],[866,616],[158,616]],O,`stroke="${O}" stroke-width="34"`)}${poly([[190,494],[834,494],[868,618],[156,618]],TEJA[1])}${poly([[190,494],[620,494],[600,530],[176,530]],TEJA[0])}${poly([[730,494],[834,494],[868,618],[738,618]],TEJA[2])}
 ${poly([[850,540],[990,470],[960,560],[1010,640],[860,612]],O,`stroke="${O}" stroke-width="44" stroke-linejoin="round"`)}${poly([[850,540],[990,470],[960,560],[1010,640],[860,612]],TEJA[1])}
 ${poly([[262,664],[470,716],[452,772],[330,770]],O)}${poly([[762,664],[554,716],[572,772],[694,770]],O)}${poly([[350,704],[440,726],[432,752],[366,752]],'#fff')}${poly([[674,704],[584,726],[592,752],[658,752]],'#fff')}
 ${linea([[430,858],[512,836],[594,858]],'#FFF0D6',24)}</g>`;};
const rojo='<rect width="1024" height="1024" fill="#A33122"/>',verde='<rect width="1024" height="1024" fill="#0F6158"/>';
const logos={
 // `seguro`: el círculo que ningún teléfono debe cortar (las puntas de la mancuerna). `sangra`: hacia dónde sale el brazo, en grados.
 mancuerna:{name:'Puño con mancuerna',fondo:rojo,seguro:{x:485,y:441,r:464},sangra:{hacia:74,ancho:25},dibujo:puno({c:CREMA,venda:['#0F6158','#0A3F3C'],g:28,giro:-16,escala:.71,en:[512,535],pesa:mancuerna(ACERO,AMBAR,VERDE)})},
 brazo:{name:'Brazo con mancuerna',fondo:`<rect width="1024" height="1024" fill="#F0B23C"/>${rayos('#FFD071')}`,dibujo:'<g transform="translate(-60 84) scale(.92)">'+brazo(PIEL,VERDE)+puno({c:PIEL,venda:['#D8402B','#8E1F1C'],g:36,giro:-6,escala:.52,en:[712,366],brazo:false,pesa:mancuerna(ACERO,NEGRO,TEJA)})+'</g>'},
 rusa:{name:'Pesa rusa con cinta',fondo:verde,dibujo:rusa()},
};
const icon=(k)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${logos[k].name}">${logos[k].fondo}${logos[k].dibujo}</svg>`;
module.exports={logos,icon};
if(require.main===module)(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:430}});
const c=(s,r,h)=>`<div style="width:${s}px;height:${s}px;border-radius:${r};overflow:hidden">${h}</div>`;
await p.setContent(`<style>svg{display:block;width:100%}</style><body style="margin:16px;background:#ddd;display:flex;gap:20px">`+Object.keys(logos).map(k=>`<div style="display:flex;gap:12px;align-items:end">${c(370,'84px',icon(k))}<div style="display:grid;gap:10px">${c(76,'50%',icon(k))}${c(48,'11px',icon(k))}${c(24,'5px',icon(k))}</div></div>`).join(''));
await p.screenshot({path:process.argv[2]??__dirname+'/pesas.png'});await b.close()})();
