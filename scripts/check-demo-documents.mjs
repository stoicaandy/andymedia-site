import {createCanvas} from '@napi-rs/canvas';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import jsQR from 'jsqr';
import fs from 'node:fs';
const path='demonstratii-ANDYmedia/';
const tiles=[];
const canvas=createCanvas(5*270,3*385),ctx=canvas.getContext('2d');
let count=0,codes=0;
for(const f of fs.readdirSync(path).filter(x=>x.endsWith('.pdf')).sort()){
const pdf=await getDocument({data:new Uint8Array(fs.readFileSync(path+f)),useSystemFonts:false}).promise;
if(pdf.numPages!==(f.includes('Tarife')&&!f.startsWith('C')?2:1))throw Error(f);
for(let i=1;i<=pdf.numPages;i++){
let page=await pdf.getPage(i), viewport=page.getViewport({scale:f.includes('Etichete')?3:1.2}),c=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height)),ct=c.getContext('2d');
await page.render({canvasContext:ct,viewport}).promise;count++;
if(i===1){
const preview=createCanvas(540,Math.round(540*c.height/c.width));
preview.getContext('2d').drawImage(c,0,0,preview.width,preview.height);
const title=['Precizie','Scenă','Registru'][f.charCodeAt(0)-65];
tiles.push({f,html:'<a href="'+f+'" target="_blank"><b>'+f[0]+' &nbsp; '+title+'</b> · '+pdf.numPages+' pag.<img alt="Prima pagină" src="'+preview.toDataURL('image/png')+'"></a>'});
}
if(i===1)ctx.drawImage(c,['simpla','complexa','Tarife','Logistica','Etichete'].findIndex(x=>f.includes(x))*270,(f.charCodeAt(0)-65)*385,267,267*viewport.height/viewport.width);
if(f.includes('Etichete'))for(let j=0;j<8;j++){
let x=55+j%2*259+(f.startsWith('C')?2:144),y=284+Math.floor(j/2)*113;
let data=ct.getImageData(x*3,y*3,237,237);
let qr=jsQR(data.data,237,237);
if(qr?.data!=='https://example.invalid/demo/'+(j%2?'CT':'EQ')+'-D00'+(1+Math.floor(j/2)))throw Error(f+j); codes++;
}
}
await pdf.cleanup();
}
console.log(count,codes);fs.writeFileSync('.andymedia-local/proof.png',canvas.toBuffer('image/png'));
if(tiles.length!==15||codes!==24||count!==17)throw Error('Set incomplet');
const groups=['simpla','complexa','Tarife','Logistica','Etichete'];
const labels=['Ofertă simplă','Ofertă complexă','Lista generală de tarife','Fișă de încărcare','Etichete de inventar'];
fs.writeFileSync(path+'Comparatie.html',`<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ANDYmedia · Documente demonstrative</title>
<style>body{margin:0 auto;padding:3vw;background:#111;color:white;max-width:1550px;font:16px/1.5 system-ui}h1{font-size:clamp(24px,4vw,48px);margin:0}nav{display:flex;flex-wrap:wrap;gap:18px}a{color:#d4af37}section{display:grid;grid-template-columns:repeat(3,1fr);gap:2vw}section a{text-decoration:none}img{width:100%;margin-top:12px}h2{border-top:1px solid #555;padding-top:1em;margin-top:2em}a:hover img{outline:2px solid #d4af37}@media(max-width:750px){section{grid-template-columns:1fr}}</style>
<h1>ANDYmedia · Documente demonstrative</h1>
<p>Deschide imaginea pentru PDF-ul integral. Toate prețurile sunt fictive. Imprimă etichetele la scară 100%.</p>
<nav>${labels.map((l,i)=>'<a href="#d'+i+'">'+l+'</a>').join('')}</nav>
${groups.map((g,i)=>'<h2 id="d'+i+'">'+labels[i]+'</h2><section>'+tiles.filter(t=>t.f.includes(g)).map(t=>t.html).join('')+'</section>').join('')}</html>`);
