// El puño, tercera vuelta (27-dic-2026): el dueño lo quiere más rudo, más realista o de juego de peleas. Caja de 1024, por planos:
// luz arriba a la izquierda, sombra dura abajo a la derecha. `node puno.cjs salida.png` los dibuja.
const pt=(a)=>a.map((p)=>p.map((v)=>Math.round(v)).join(',')).join(' ');
const poly=(a,fill,o='')=>`<polygon points="${pt(a)}" fill="${fill}" ${o}/>`;
const linea=(a,c,w)=>`<polyline points="${pt(a)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** La silueta, en curva suave: para la versión realista. */
const curva=(a)=>{const n=a.length,q=(i)=>a[(i+n)%n];return `M${q(0)}`+a.map((_,i)=>{const[p0,p1,p2,p3]=[q(i-1),q(i),q(i+1),q(i+2)];const k=.17;return `C${p1[0]+(p2[0]-p0[0])*k},${p1[1]+(p2[1]-p0[1])*k} ${p2[0]-(p3[0]-p1[0])*k},${p2[1]-(p3[1]-p1[1])*k} ${p2}`;}).join('')+'Z';};
let ids=0;
/** Los planos de una forma. En realista se difuminan dentro de su silueta y llevan una luz fina en la orilla. */
const planos=(forma,caras,c)=>{if(!c.suave)return poly(forma,c.m)+caras;const id=`p${++ids}`,d=curva(forma);
 return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${c.o}" stroke="${c.o}" stroke-width="16"/><g clip-path="url(#${id})"><path d="${d}" fill="${c.m}"/><g filter="url(#suave)">${caras}</g><path d="${d}" fill="none" stroke="${c.o}" stroke-width="26" opacity=".55" filter="url(#suave)"/><path d="${d}" fill="none" stroke="${c.w}" stroke-width="7" opacity=".5" transform="translate(5 7)" filter="url(#fino)"/></g>`;};
/** Un dedo que baja sobre la barra: nudillo arriba, falange al frente y la yema metida en la palma. */
function dedo(x,w,t,b,c,g){
 const h=b-t,X=(k)=>x+w*k,Y=(k)=>t+h*k;
 const forma=[[X(.16),Y(0)],[X(.8),Y(-.015)],[X(1),Y(.13)],[X(1.02),Y(.44)],[X(.97),Y(.6)],[X(1),Y(.86)],[X(.82),Y(1)],[X(.2),Y(1)],[X(.02),Y(.86)],[X(.05),Y(.6)],[X(-.02),Y(.44)],[X(0),Y(.14)]];
 return `${c.suave?'':poly(forma,c.o,`stroke="${c.o}" stroke-width="${g}" stroke-linejoin="round"`)}${planos(forma,`${poly([[X(.16),Y(0)],[X(.8),Y(-.015)],[X(.9),Y(.08)],[X(.74),Y(.2)],[X(.2),Y(.22)],[X(0),Y(.14)]],c.l)}
 ${poly([[X(.3),Y(.05)],[X(.62),Y(.04)],[X(.56),Y(.12)],[X(.28),Y(.13)]],c.w)}
 ${poly([[X(.74),Y(.2)],[X(.9),Y(.08)],[X(1),Y(.13)],[X(1.02),Y(.44)],[X(.97),Y(.6)],[X(.72),Y(.52)]],c.s)}
 ${poly([[X(.05),Y(.6)],[X(.72),Y(.52)],[X(.97),Y(.6)],[X(.9),Y(.68)],[X(.12),Y(.7)]],c.d)}
 ${poly([[X(.7),Y(.69)],[X(.9),Y(.68)],[X(1),Y(.86)],[X(.82),Y(1)],[X(.5),Y(1)]],c.s)}
 ${poly([[X(.14),Y(.73)],[X(.4),Y(.72)],[X(.34),Y(.84)],[X(.12),Y(.84)]],c.l)}`,c)}`;}
function puno({c,g=26,venda,barra,giro=-13,rayas='',pesa='',escala=1.04,en=[512,512],brazo=true}){
 const D=[[258,132,306,632],[390,136,262,640],[526,130,276,634],[656,112,324,604]];
 const palma=[[246,600],[330,560],[700,560],[778,600],[782,694],[742,792],[700,846],[336,846],[262,772],[226,690]];
 const pulgar=[[214,640],[262,566],[352,556],[470,580],[590,566],[646,600],[650,658],[604,706],[486,726],[398,770],[300,790],[232,744]];
 const ante=[[352,900],[690,900],[748,1500],[280,1500]];
 const v=[[330,828],[708,828],[716,866],[704,946],[718,1012],[326,1012],[340,946],[322,866]];
 const borde=`stroke="${c.o}" stroke-width="${g*2}" stroke-linejoin="round"`;
 return `<g transform="translate(${en}) rotate(${giro}) scale(${escala}) translate(-512 -590)">${rayas}
 ${pesa||`<rect x="40" y="396" width="944" height="112" rx="22" fill="${c.o}" stroke="${c.o}" stroke-width="${g*2}"/>
 <rect x="40" y="396" width="944" height="112" rx="22" fill="${barra[1]}"/><rect x="48" y="408" width="928" height="26" rx="10" fill="${barra[0]}"/><rect x="40" y="470" width="944" height="38" rx="14" fill="${barra[2]}"/>
 ${[96,146,196,828,878,928].map((x)=>linea([[x,440],[x-20,468]],barra[2],10)).join('')}`}
 ${brazo?poly(ante,c.o,borde):''}${poly(palma,c.o,borde)}${poly(pulgar,c.o,borde)}${poly(v,c.o,borde)}
 ${D.map(([x,w,t,b])=>dedo(x,w,t,b,c,g*2)).join('')}
 ${!brazo?'':planos(ante,poly([[560,1000],[700,1000],[748,1500],[600,1500]],c.s)+(c.suave?linea([[420,1010],[440,1080],[410,1160]],c.l,16)+linea([[520,1010],[505,1100],[530,1200]],c.l,12):''),c)}
 ${poly([[330,690],[650,640],[778,600],[782,694],[742,792],[700,846],[336,846],[290,780]],c.o,`stroke="${c.o}" stroke-width="${g*.8}" stroke-linejoin="round"`)}
 ${planos([[400,760],[604,706],[660,640],[772,612],[776,690],[738,788],[700,846],[336,846],[300,790]],`${poly([[676,644],[772,612],[776,690],[738,788],[700,846],[590,846],[650,760]],c.s)}${poly([[420,778],[560,738],[540,790],[430,820]],c.l)}`,c)}
 ${poly(pulgar,c.o,`stroke="${c.o}" stroke-width="${g}" stroke-linejoin="round"`)}
 ${planos(pulgar,`${poly([[214,640],[262,566],[352,556],[470,580],[590,566],[620,584],[480,622],[350,612],[262,650]],c.l)}
 ${poly([[276,590],[344,574],[400,590],[340,600],[280,622]],c.w)}
 ${poly([[232,744],[300,790],[398,770],[486,726],[604,706],[650,658],[640,640],[500,680],[400,700],[300,740]],c.s)}`,c)}
 ${linea([[466,596],[454,640],[470,690]],c.o,g*.42)}${c.suave?linea([[446,604],[438,640],[448,676]],c.s,6)+linea([[486,604],[476,640],[490,680]],c.s,6):''}
 ${poly([[566,590],[618,586],[634,612],[622,640],[572,648],[552,620]],c.u,`stroke="${c.o}" stroke-width="${g*.42}" stroke-linejoin="round"`)}
 ${poly(v,venda[1])}${poly([[330,828],[560,828],[540,1012],[326,1012],[340,946],[322,866]],venda[0])}
 ${linea([[322,882],[520,914],[712,874]],c.o,g*.5)}${linea([[336,950],[530,972],[706,936]],c.o,g*.5)}${linea([[420,832],[610,868],[714,850]],c.o,g*.34)}</g>`;
}
const PIEL={o:'#1B0F1C',w:'#FFE2BC',l:'#F2AF78',m:'#CC7443',s:'#8E3F2B',d:'#6A2A24',u:'#F7CFA6'};
const CREMA={o:'#1B0F1C',w:'#FFFFFF',l:'#FFF0D6',m:'#EBC08D',s:'#B06A43',d:'#7E3E2C',u:'#FFF6E6'};
const ACERO=['#F4F1EA','#A9A3A6','#5E5560'],ORO=['#FFE49A','#F0B23C','#A9651C'];
const estrella=(r1,r2,n,c)=>poly(Array.from({length:n*2},(_,i)=>{const r=(i%2?r2:r1)*(1+.13*Math.sin(i*7.3)),a=Math.PI*i/n;return [512+r*Math.cos(a),512+r*Math.sin(a)];}),c);
const rayos=(c)=>Array.from({length:14},(_,i)=>{const a=i*Math.PI/7,b=a+.17;return poly([[512,512],[512+1100*Math.cos(a),512+1100*Math.sin(a)],[512+1100*Math.cos(b),512+1100*Math.sin(b)]],c);}).join('');
const REAL={o:'#120A10',w:'#FFE9CF',l:'#E8AA7C',m:'#B4714C',s:'#6B3527',d:'#4A211B',u:'#EBC0A0',suave:true};
const FILTROS='<defs><filter id="suave" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter><filter id="fino"><feGaussianBlur stdDeviation="3"/></filter><radialGradient id="foco" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#C2452F"/><stop offset=".55" stop-color="#6E1D1A"/><stop offset="1" stop-color="#230B12"/></radialGradient></defs>';
const logos={
 ruda:{name:'Puño rudo',fondo:'<rect width="1024" height="1024" fill="#A33122"/>',dibujo:puno({c:CREMA,venda:['#0F6158','#0A3F3C'],barra:ORO,g:28})},
 peleas:{name:'Puño de juego de peleas',fondo:`<rect width="1024" height="1024" fill="#7E1D1A"/>${rayos('#A33122')}${estrella(520,350,13,'#F0B23C')}${estrella(410,290,13,'#FFE08A')}`,dibujo:puno({c:PIEL,venda:['#D8402B','#8E1F1C'],barra:ACERO,g:30,giro:-20})},
 real:{name:'Puño realista',fondo:FILTROS+'<rect width="1024" height="1024" fill="url(#foco)"/>',dibujo:puno({c:REAL,venda:['#EFE3CC','#A8937C'],barra:['#E9E6E4','#8D8A90','#37343D'],g:12,giro:-15})},
};
const icon=(k)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${logos[k].name}">${logos[k].fondo}${logos[k].dibujo}</svg>`;
module.exports={logos,icon,poly,linea,rayos,estrella,puno,PIEL,CREMA,ACERO,ORO};
if(require.main===module)(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:430}});
const c=(s,r,h)=>`<div style="width:${s}px;height:${s}px;border-radius:${r};overflow:hidden">${h}</div>`;
await p.setContent(`<style>svg{display:block;width:100%}</style><body style="margin:16px;background:#ddd;display:flex;gap:20px">`+Object.keys(logos).map(k=>`<div style="display:flex;gap:12px;align-items:end">${c(370,'84px',icon(k))}<div style="display:grid;gap:10px">${c(76,'50%',icon(k))}${c(48,'11px',icon(k))}${c(24,'5px',icon(k))}</div></div>`).join(''));
await p.screenshot({path:process.argv[2]??__dirname+'/puno.png'});await b.close()})();
