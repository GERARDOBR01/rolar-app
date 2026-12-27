import fs from 'node:fs';import {createRequire} from 'node:module';const sharp=createRequire(import.meta.url)('sharp');
const PAL=['#1B1026','#241430','#2E1836','#3C1C3C','#4A2140','#5C2744','#6E2C46','#823248','#97384A','#AC4146','#C24A40','#D5573E','#E8643C','#F4774A','#FF8A4C','#FF9F55','#FFB35E','#FFC674','#FFD98A','#FFE5B2','#FFF1D8','#FFFAEE',
'#0C3C44','#0E4C50','#0F5C5C','#117070','#128479','#279C8A','#3CB49C','#68C8AE','#94DCC0','#5C4038','#73503E','#8A5C44','#A27050','#B98258','#CB996A','#DDB07C','#3A2C48','#4C3A58','#5E4A68','#7C6478','#9C8088','#1F4A3C','#2E6A4A'].map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],W=230,H=236,out={};
for(const id of ['sotano','hierro','tatami','academia','lago','hamaca']){
 const data=await sharp(`../../../apps/mobile/assets/escenas/${id}.webp`).resize(W,H,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer();
 // el estandarte sin letras: cada punto toma el rojo de la orilla de su renglón
 if(id==='academia')for(let y=64;y<82;y++)for(let x=172;x<201;x++){const i=(y*W+x)*3,j=(y*W+170)*3;for(let c=0;c<3;c++)data[i+c]=data[j+c]}
 const o=Buffer.alloc(W*H*3);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*3;const r=data[i],g=data[i+1],b=data[i+2];
  const m=Math.max(0,b-Math.max(g,r*.6))/255;const d=(B4[(y%4)*4+x%4]/15-.5)*7;const f=v=>(v-128)*1.1+128+d;
  const c=[f(r+m*86),f(g+m*30),f(b-m*165)];let k=0,bd=1e9;PAL.forEach((p,n)=>{const q=.35*(p[0]-c[0])**2+.5*(p[1]-c[1])**2+.15*(p[2]-c[2])**2;if(q<bd){bd=q;k=n}});o.set(PAL[k],i)}
 const png=await sharp(o,{raw:{width:W,height:H,channels:3}}).png({palette:true,dither:0,effort:10}).toBuffer();
 out[id]='data:image/png;base64,'+png.toString('base64');console.log(id,png.length>>10,'KB');
}
fs.writeFileSync('lugares.json',JSON.stringify(out));
fs.writeFileSync('lug.html','<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;gap:6px">'+Object.values(out).map(s=>`<img src="${s}" style="image-rendering:pixelated;width:460px">`).join(''));
