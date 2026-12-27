// Cuatro propuestas de logo, sin pixeles, en caja de 1024. `node logos.cjs` las dibuja en logos.png. Falta que el dueño escoja.
const P='#FFF0D6',L='#A33122',M='#F0B23C',V='#0F6158',N='#231519';
// R de trazo grueso: poste, cabeza redonda y pierna.
const logos={
 disco:{name:'Disco con cinta',bg:L,mark:(a,b,f)=>`
  <path fill="${a}" fill-rule="evenodd" d="M512 196a316 316 0 1 0 0 632a316 316 0 1 0 0-632zM512 452a60 60 0 1 1 0 120a60 60 0 1 1 0-120z"/>
  <circle cx="512" cy="512" r="206" fill="none" stroke="${f}" stroke-width="30"/>
  <g transform="rotate(-24 512 512)"><rect x="150" y="452" width="724" height="120" fill="${f}"/><rect x="176" y="474" width="672" height="76" rx="10" fill="${b}"/><rect x="668" y="474" width="92" height="76" fill="${f}"/></g>`},
 erre:{name:'R de disco',bg:L,mark:(a,b)=>`
  <path fill="${a}" fill-rule="evenodd" d="M276 220H532a196 196 0 0 1 0 392H424V804H276zM532 350a66 66 0 1 0 0 132a66 66 0 1 0 0-132z"/>
  <path fill="${b}" d="M462 640L646 596L796 804H588z"/>`},
 nudo:{name:'Nudo de cinta',bg:V,mark:(a,b,f)=>`
  <path d="M150 392H874" stroke="${a}" stroke-width="124" fill="none"/>
  <path d="M468 420L344 764" stroke="${a}" stroke-width="124" fill="none"/>
  <path d="M556 420L680 764" stroke="${a}" stroke-width="124" fill="none"/>
  <path d="M637 646L659 706" stroke="${b}" stroke-width="125" fill="none"/>
  <path d="M400 316L624 286L650 474L426 504z" fill="${a}" stroke="${f}" stroke-width="26" stroke-linejoin="round"/>`},
 giro:{name:'Dos mitades',bg:N,mark:(a,b,f)=>`
  <g stroke="${f}" stroke-width="32" stroke-linejoin="round"><path d="M512 176a336 336 0 0 1 0 672a168 168 0 0 1 0-336a168 168 0 0 0 0-336z" fill="${a}"/>
  <path d="M512 848a336 336 0 0 1 0-672a168 168 0 0 1 0 336a168 168 0 0 0 0 336z" fill="${b}"/></g>
  <circle cx="512" cy="512" r="70" fill="${f}"/>`},
};
module.exports={logos,P,L,M,V,N,icon:(k,mono)=>{const g=logos[k];return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${g.name}"><rect width="1024" height="1024" fill="${mono?mono[0]:g.bg}"/>${g.mark(mono?mono[1]:P,mono?mono[1]:M,mono?mono[0]:g.bg)}</svg>`}};
if(require.main===module)(async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:1240,height:480}});
await p.setContent(`<body style="margin:16px;background:#ddd;display:grid;grid-template-columns:repeat(4,1fr);gap:16px">`+Object.keys(logos).map(k=>`<div><div style="width:260px;border-radius:58px;overflow:hidden">${module.exports.icon(k)}</div><div style="display:flex;gap:12px;margin-top:14px;align-items:center">${[72,48,28].map(s=>`<div style="width:${s}px;height:${s}px;border-radius:${s*.23}px;overflow:hidden">${module.exports.icon(k)}</div>`).join('')}<div style="width:72px;height:72px;border-radius:50%;overflow:hidden">${module.exports.icon(k,['#222','#eee'])}</div></div></div>`).join(''));
await p.screenshot({path:__dirname+'/logos.png'});await b.close()})();
