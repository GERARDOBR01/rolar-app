// Los simples (27-dic-2026): el dueño pidió uno minimalista que diga fitness y vaya con la app. Planos, sin contorno ni sombra.
// `node simples.cjs salida.png` los dibuja.
const LADRILLO='#A33122',VERDE='#0F6158',CREMA='#FFF0D6',AMBAR='#F0B23C';
const r=(x,y,w,h,q,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${c}"/>`;
const fondo=(c)=>`<rect width="1024" height="1024" fill="${c}"/>`;
const logos={
 mancuerna:{name:'Mancuerna simple',fondo:fondo(LADRILLO),dibujo:`<g transform="rotate(-35 512 512)">${r(300,464,424,96,0,CREMA)}${r(262,292,112,440,44,CREMA)}${r(650,292,112,440,44,CREMA)}${r(136,372,96,280,40,AMBAR)}${r(792,372,96,280,40,AMBAR)}</g>`},
 cinta:{name:'Pesa rusa con cinta',fondo:fondo(VERDE),dibujo:`<path d="M396 452 L356 296 Q336 196 440 196 L584 196 Q688 196 668 296 L628 452" fill="none" stroke="${CREMA}" stroke-width="92" stroke-linejoin="round"/>
  <path d="M512 372 C690 372 792 484 792 618 C792 716 744 792 690 838 Q672 852 644 852 L380 852 Q352 852 334 838 C280 792 232 716 232 618 C232 484 334 372 512 372Z" fill="${CREMA}"/>
  <clipPath id="bola"><path d="M512 372C690 372 792 484 792 618C792 716 744 792 690 838Q672 852 644 852L380 852Q352 852 334 838C280 792 232 716 232 618C232 484 334 372 512 372Z"/></clipPath><path clip-path="url(#bola)" d="M220 552 H804 V652 H220Z" fill="${LADRILLO}"/><path d="M546 612 L642 760 L570 792 L500 640Z M478 612 L382 760 L454 792 L524 640Z" fill="${LADRILLO}" stroke="${CREMA}" stroke-width="20" stroke-linejoin="round"/>${r(446,540,132,124,34,LADRILLO)}<rect x="446" y="540" width="132" height="124" rx="34" fill="none" stroke="${CREMA}" stroke-width="20"/>`},
};
const icon=(k)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${logos[k].name}">${logos[k].fondo}${logos[k].dibujo}</svg>`;
module.exports={logos,icon};
if(require.main===module)(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:430}});
const c=(s,q,h)=>`<div style="width:${s}px;height:${s}px;border-radius:${q};overflow:hidden">${h}</div>`;
await p.setContent(`<style>svg{display:block;width:100%}</style><body style="margin:16px;background:#ddd;display:flex;gap:20px">`+Object.keys(logos).map(k=>`<div style="display:flex;gap:12px;align-items:end">${c(370,'84px',icon(k))}<div style="display:grid;gap:10px">${c(76,'50%',icon(k))}${c(48,'11px',icon(k))}${c(24,'5px',icon(k))}</div></div>`).join(''));
await p.screenshot({path:process.argv[2]??__dirname+'/simples.png'});await b.close()})();
