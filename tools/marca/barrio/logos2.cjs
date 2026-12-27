// Segunda vuelta de logos (docs/research/marca.md), sin pixeles, en caja de 1024: lo que importa cabe en el círculo de 660 del centro.
// `node logos2.cjs` los dibuja en logos2.png a tres tamaños y en un color. Falta que el dueño escoja.
const P='#FFF0D6',L='#A33122',M='#F0B23C',V='#0F6158',N='#231519',C='#40203A',S='#E9976A';
// Cada dibujo recibe: a, el claro; b, el acento; f, el fondo; mono, si va en un solo color.
/** La cabeza de frente: una oreja en punta y la otra de coliflor, como la de quien lleva años en el tapete. */
const cat=(a,b,f,banda)=>`<g transform="translate(512 512) scale(1.1) translate(-525 -522)">
  <path fill="${a}" d="M262 560C262 470 262 330 272 250C275 224 302 216 322 232L426 318C478 306 556 306 606 318C626 262 692 230 746 258C808 290 812 372 770 430C784 474 788 520 788 560C788 724 670 812 525 812C380 812 262 724 262 560Z"/>
  <path d="${banda?'M672 336C690 304 730 308 738 338C741 350 738 360 732 368':'M676 346C692 318 730 322 738 350C744 374 728 394 706 390'}" fill="none" stroke="${f}" stroke-width="28" stroke-linecap="round"/>
  ${banda?`<path d="M250 424C400 392 650 392 800 424V506C650 474 400 474 250 506Z" fill="${b}" stroke="${f}" stroke-width="20"/>`:''}
  <g transform="translate(0 ${banda?34:0})"><path d="M344 536H480M570 536H706" stroke="${f}" stroke-width="42" stroke-linecap="round"/>
  <path d="M370 548a42 42 0 0 0 84 0zM596 548a42 42 0 0 0 84 0z" fill="${f}"/>
  <path d="M480 632H570C584 632 590 648 580 658L540 694C531 702 519 702 510 694L470 658C460 648 466 632 480 632Z" fill="${banda?f:b}"/>
  <path d="M525 700V716M525 716C508 750 466 750 446 726M525 716C542 750 584 750 604 726" fill="none" stroke="${f}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
/** Un puño sobre la barra: cuatro dedos gruesos, el pulgar en una sola línea y la muñeca. `t`, la cinta en dos dedos. */
const mano=(k,bar,f,t)=>{
 const dedos=[[274,322,604],[400,292,616],[526,296,616],[652,330,600]];
 return `<g transform="rotate(-14 512 512) translate(0 -30)">
  <path d="M120 446H904" stroke="${bar}" stroke-width="112" stroke-linecap="round"/>
  <rect x="248" y="300" width="530" height="330" rx="60" fill="${f}"/>
  ${dedos.map(([x,y,z])=>`<rect x="${x}" y="${y}" width="100" height="${z-y}" rx="50" fill="${k}"/>`).join('')}
  ${t?`<path d="M400 394H500M526 394H626" stroke="${t}" stroke-width="56"/>`:''}
  <path d="M328 640H700A52 52 0 0 1 752 692V716C752 800 712 850 668 878V1200H358V878C306 846 274 800 274 716V694A54 54 0 0 1 328 640Z" fill="${k}"/>
  <path d="M372 772H560A79 79 0 0 0 612 626" fill="none" stroke="${f}" stroke-width="28" stroke-linecap="round"/></g>`;
};
const logos={
 gato:{name:'Gato luchador',bg:L,mark:(a,b,f)=>cat(a,b,f)},
 banda:{name:'Gato con banda',bg:V,mark:(a,b,f)=>cat(a,b,f,true)},
 letra:{name:'La r que rueda',bg:L,mark:(a,b)=>`
  <path d="M396 330V726" stroke="${a}" stroke-width="168" stroke-linecap="round"/>
  <path d="M396 520C410 420 480 372 566 366" fill="none" stroke="${a}" stroke-width="150" stroke-linecap="round"/>
  <circle cx="692" cy="420" r="104" fill="${b}"/>`},
 agarre:{name:'El agarre',bg:L,mark:(a,b,f)=>mano(a,b,f)},
 cinta:{name:'El agarre con cinta',bg:L,mark:(a,b,f,mono)=>mano(a,b,f,mono?f:V)},
 mostaza:{name:'El agarre, mostaza',bg:M,mark:(a,b,f,mono)=>mano(mono?a:L,mono?a:C,f,mono?f:P)},
 atleta:{name:'El Atleta',bg:'#FFD98A',mark:(a,b,f,mono)=>{const pelo=mono?a:C,piel=mono?f:S,banda=mono?f:'#B83418',ropa=mono?a:V,l=mono?a:C;return `<g transform="translate(512 540) scale(1.32) translate(-540 -500)">
  <path d="M236 900C236 780 330 724 430 712H594C694 724 788 780 788 900V1024H236Z" fill="${ropa}"/>
  <path d="M430 640H594V724C594 780 430 780 430 724Z" fill="${piel}"/>
  <path d="M344 420H680V560C680 660 606 716 512 716S344 660 344 560Z" fill="${piel}"${mono?` stroke="${a}" stroke-width="26"`:''}/>
  <path d="M318 430C296 300 380 214 470 226C520 168 640 176 668 250C736 270 736 370 706 430Z" fill="${pelo}"/>
  <path d="M326 400H698V470H326Z" fill="${banda}"/><path d="M690 420L800 386L786 440L820 486L690 462Z" fill="${mono?a:banda}"/>
  <path d="M414 548H474M550 548H610" stroke="${l}" stroke-width="34" stroke-linecap="round"/>
  <path d="M470 636C500 650 540 646 566 624" stroke="${l}" stroke-width="22" fill="none" stroke-linecap="round"/></g>`}},
};
const icon=(k,mono)=>{const g=logos[k],f=mono?mono[0]:g.bg;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${g.name}"><rect width="1024" height="1024" fill="${f}"/>${g.mark(mono?mono[1]:P,mono?mono[1]:M,f,!!mono)}</svg>`};
module.exports={logos,icon};
if(require.main===module)(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:1000}});
const c=(s,r,h)=>`<div style="width:${s}px;height:${s}px;border-radius:${r};overflow:hidden">${h}</div>`;
await p.setContent(`<style>svg{display:block;width:100%}</style><body style="margin:16px;background:#ddd;display:grid;grid-template-columns:repeat(3,1fr);gap:20px">`+Object.keys(logos).map(k=>`<div style="display:flex;gap:12px;align-items:end">${c(280,'62px',icon(k))}<div style="display:grid;gap:10px">${c(76,'50%',icon(k))}${c(48,'11px',icon(k))}${c(24,'5px',icon(k))}${c(64,'50%',icon(k,['#2b2b2f','#f2f2f2']))}</div></div>`).join(''));
await p.screenshot({path:process.argv[2]??__dirname+'/logos2.png'});await b.close()})();
