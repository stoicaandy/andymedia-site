import PDF from "pdfkit";
import sharp from "sharp";
import QRCode from "qrcode";
import {mkdirSync,readFileSync,createWriteStream} from "node:fs";
import {finished} from "node:stream/promises";
import {join} from "node:path";
const out="demonstratii-ANDYmedia";
mkdirSync(out,{recursive:true});
const brand=process.env.ANDYMEDIA_DEMO_BRAND || join(process.env.USERPROFILE,"Desktop");
const headers=["alb","negru"].map(x=>readFileSync(join(brand,"antet "+x+".jpg")));
const logo=await sharp("public/logo/logo.svg",{density:500}).resize(760).png().toBuffer();
const models=JSON.parse(readFileSync(".andymedia-local/test/catalog.json","utf8")).filter(x=>x._type==="equipment");
if(models.length!==49||models[0].title!=="d&b audiotechnik D80"||!models[32].title.includes("RETRO"))throw Error("Verifică ordinea catalogului demonstrativ");
const gold="#D4AF37",ink="#111111",gray="#505050",pale="#f2f2f2",white="#ffffff";
const money=n=>n.toLocaleString("ro-RO",{minimumFractionDigits:2,maximumFractionDigits:2});
const names=["Oferta-simpla","Oferta-complexa","Tarife","Logistica","Etichete"];
const concepts=["A-Precizie","B-Scena","C-Registru"];
const rows=[[2,2,250],[5,2,300],[0,1,400],[9,1,280],[10,1,140],[13,2,110],[8,2,180],[14,2,160],[27,6,150],[29,8,90],[32,4,125],[43,1,210],[33,12,350],[40,1,250],[41,1,110]];
const simple=[rows[10]];
const services=[["Transport local",1,350],["Montaj și demontare",1,750],["Operare audio și lumini",1,1200]];
const mm=x=>x*72/25.4;
for(const [v,concept] of concepts.entries())for(const [k,name] of names.entries()){
const d=new PDF({size:"A4",margin:0,autoFirstPage:false,info:{Title:"ANDYmedia  /  "+concept+"  /  "+name+"  /  DEMO"}});
const stream=createWriteStream(join(out,concept+"-"+name+".pdf"));d.pipe(stream);
for(const [key,file] of [["r","400Regular"],["b","700Bold"]])d.registerFont(key,"node_modules/@expo-google-fonts/noto-sans/"+file+"/NotoSans_"+file+".ttf");
function text(s,x,y,w,z=9,b=false,c=ink,align="left"){
d.font(b?"b":"r").fontSize(z).fillColor(c);
while(d.widthOfString(String(s))>w-0.5&&z>6)d.fontSize(z-=.2);
if(d.widthOfString(String(s))>w)throw Error(String(s));
d.text(String(s),x,y,{width:w,align,lineBreak:false});
}
function box(x,y,w,h,c){d.rect(x,y,w,h).fill(c)}
const rule=(y,c="#cccccc",h=.55)=>box(36,y,523,h,c);
const wide=v===2&&k===2;
const pages=k===2&&!wide?2:1,code=["OF 026","OF 027","TR 012","LG 018","QR 004"][k];
for(let page=1;page<=pages;page++){
d.addPage({size:"A4",layout:wide?"landscape":"portrait",margin:0});
if(wide){
d.image(headers[0],26,17,{width:340});
text("LISTĂ GENERALĂ DE TARIFE",392,17,424,21,true,ink,"right");
text("TR 012    /    12.12.2026    /    DEMO    /    RON fără TVA",395,54,421,10,true,gray,"right");
for(let col=0;col<2;col++){
const x=26+col*402;
box(x,90,388,21,gold);
const line=(data,y,b=false)=>{
let left=x;
[169,42,44,63,70].forEach((w,i)=>{
text(data[i],left+4,y,w-8,b?8:9,b||i===4,ink,i?"right":"left");
left+=w;
})};
line(["MODEL","REF.","U.M.","1 ZI","3 ZILE"],94,true);
models.slice(col*25,col*25+25).forEach((m,i)=>{
const r=rows.find(a=>a[0]===i+25*col)?.[2]??(75+25*((i+25*col)%11));
line([m.title,"#"+m.inventoryNumber,m.stockUnit==="square-metre"?"m²":"buc.",money(r),money(r*2.5)],114+i*16.5);
box(x,127+i*16.5,388,.5,"#cccccc")});
}
box(26,537,790,1,ink);
text("DEMO   /   C · Registru   /   Tarife fictive. Pachetul de trei zile reprezintă 2,5 tarife zilnice. Transportul și operarea se cotează separat.",26,548,720,9,true);
text("01 / 01",750,548,66,9,true,ink,"right");
continue;
}
const title=["Ofertă comercială","Ofertă de producție tehnică","Listă generală de tarife","Fișă de încărcare","Etichete de inventar"][k];
const topic=["Lumini Retro  /  închiriere","Concert în aer liber  /  pachet integrat",page===1?"Audio și monitorizare":"Lumini, video și scenă","Concert în aer liber  /  transport","Probă de tipar  /  80 × 35 mm"][k];
if(v===0){
d.image(headers[0],36,24,{width:523});rule(127,gold,2);
text(title,36,140,365,25,true);text(code,414,145,145,16,true,ink,"right");
text(topic,36,181,370,10,false,gray);text("12 DEC 2026",420,181,139,9,true,gray,"right");
}else if(v===1){
box(36,24,523,95,ink);d.image(headers[1],36,24,{width:523});box(36,119,523,3,gold);
box(36,134,83,62,ink);text(code,42,146,71,13,true,white,"center");text("12.12.2026",42,171,71,9,true,gold,"center");
text(title,134,130,425,26,true);if(k<2){
const value=k?rows.concat(services).reduce((a,[,q,r])=>a+q*r,0)*.95:500;
text(topic,135,174,247,10,true);
text(money(value)+" RON",388,164,171,17,true,ink,"right");
text("TOTAL FĂRĂ TVA",388,187,171,7,true,gray,"right");
}else text(topic,135,174,424,11,true);
}else{
d.image(headers[0],36,22,{width:425});
box(478,22,81,75,gold);text("DEMO",484,31,69,10,true,ink,"center");text(code,484,53,69,15,true,ink,"center");
rule(111,ink,1.3);text(title.toUpperCase(),36,123,523,21,true);
rule(164);text(topic,36,174,390,10,true);text("12 / 12 / 2026",430,174,129,9,true,ink,"right");rule(196,ink);
}
rule(786,ink,1);text("DEMO   /   "+concept.replace("-"," · ")+"   /   "+code,36,796,205,8,true);
text("Date de probă · fără valoare comercială",246,796,226,8,false,gray);
text("0"+page+"   /   0"+pages,475,794,84,10,true,ink,"right");
let y=213;
function band(label,content){
text(label,36,y,105,8.5,true,gray);text(content,148,y-2,411,10,true);y+=19;
}
function table(values,widths,head=false,h=20,i=0){
const dark=head&&v===1;
if(head||v===0&&i%2===0)box(36,y,523,h,head?[pale,ink,gold][v]:"#f6f6f6");
if(v===2||head)rule(y+h-.4,head?ink:"#cccccc");
let x=36;
values.forEach((s,j)=>{if(v===2&&j)box(x,y,.4,h,"#bbbbbb");
text(s,x+6,y+(h-(head?11:12))/2-1,widths[j]-12,head?8:9,head||j===values.length-1,dark?white:ink,j===0?"left":"right");x+=widths[j]});
y+=h;
}
function section(label){
if(v===1)box(36,y+4,4,11,gold);
text(label,v===1?46:36,y+2,500,9,true);y+=19;
}
if(k<2){
band("BENEFICIAR","Asociația Exemplu · Bacău  /  beneficiar fictiv");
band("EVENIMENT",k?"Concert în parc · 19 iunie 2027 · Bacău":"Seară acustică · 19 iunie 2027 · Bacău");
band("OBIECT",k?"Sonorizare, iluminat și ecran LED de 4 × 3 m":"Patru corpuri Retro în două flightcase-uri · o zi");
y+=6;
const widths=[239,65,57,79,83];
table(["ECHIPAMENT / SERVICIU","CANT.","U.M.","TARIF","RON"],widths,true,21);
let sum=0;
const items=k?[...rows,...services]:simple;
items.forEach(([id,q,r],i)=>{
if(k&&[0,8,12,15].includes(i))section(({0:"01    AUDIO",8:"02    ILUMINAT",12:"03    VIDEO",15:"04    SERVICII"})[i]);
table([typeof id==="string"?id:models[id].title,q,id===33?"m²":typeof id==="string"?"serv.":"buc.",money(r),money(q*r)],widths,false,k?15:35,i);sum+=q*r});
y+=10;
if(k){text("Subtotal   "+money(sum)+" RON     /     Reducere 5%   −"+money(sum*.05)+" RON",36,y,523,9,true,gray,"right");y+=19;sum*=.95}
box(36,y,523,41,[pale,ink,white][v]);if(v===2){rule(y,ink,1.5);rule(y+41,ink,1.5)}
box(36,y,5,41,gold);
text("TOTAL  /  FĂRĂ TVA",50,y+13,200,10,true,v===1?white:ink);
text(money(sum)+" RON",243,y+5,304,20,true,v===1?gold:ink,"right");y+=53;
if(!k){
section("PREGĂTIRE ȘI PREDARE");
for(const [a,b] of [["Ambalare","2 flightcase-uri reutilizabile, fiecare cu 2 corpuri."],["Ridicare","19 iunie, ora 10:00 · depozit Bacău"],["Retur","20 iunie, ora 10:00 · verificare la predare"],["În sarcina beneficiarului","Transport, instalare și operare."]]){
rule(y);text(a,36,y+9,170,10,true);text(b,209,y+9,350,10);y+=34}
y+=21;section("CONFIRMARE");
text("Pentru rezervare, comunicați codul OF 026 și numele persoanei care va prelua echipamentele.",36,y+3,523,10);y+=42}
text("Valabilă până la 22.12.2026   /   Avans 30% la confirmare   /   Sold înainte de eveniment.",36,y,523,9,true);
text("Tarife fictive în RON, pentru o zi. Regimul fiscal și disponibilitatea se confirmă separat.",36,y+16,523,9,false,gray);
if(y>749)throw Error("overflow "+y);
}
if(k===2){
band("CONDIȚII","RON / zi · fără TVA · valori fictive pentru comparație");
const widths=[239,64,69,72,79];
table(["MODEL","REF.","U.M.","1 ZI","3 ZILE"],widths,true,23);
models.slice(page===1?0:26,page===1?26:49).forEach((m,i)=>{
const id=i+(page===1?0:26),r=rows.find(a=>a[0]===id)?.[2]??(75+25*(id%11));
table([m.title,"#"+m.inventoryNumber,m.stockUnit==="square-metre"?"m²":"buc.",money(r),money(r*2.5)],widths,false,18.5,i)});
y+=12;text("Pachetul de trei zile reprezintă 2,5 tarife zilnice. Transportul și operarea se cotează separat.",36,y,523,9);
text("Selecția finală depinde de disponibilitate. Referința identifică modelul din exemplu.",36,y+16,523,9,false,gray);
}
if(k===3){
band("DESTINAȚIE","Bacău · 19.06.2027 · acces tehnic 08:00");
band("TRANSPORT","Vehicul demonstrativ 01 · retur 20.06, ora 10:00");
band("ECHIPĂ","Tehnician 01 · Tehnician 02 · Tehnician 03");
const widths=[197,105,73,74,74];
table(["CONȚINUT","CONTAINER","BUC.","PLECARE","RETUR"],widths,true,23);
for(let i=0;i<10;i++){
if([0,4,6].includes(i))section(i===0?"01    VIDEO   /   24 cabinete · 500 × 1.000 mm · 12 m²":i===4?"02    LUMINI   /   4 corpuri":"03    AUDIO   /   verificare individuală");
table([i<4?"Cabinet LED P3.9 Nova":i<6?models[32].title:models[rows[i-6][0]].title,i<6?"CT-DEMO-0"+(i+1):"Individual",i<4?6:i<6?2:rows[i-6][1],"",""],widths,false,25,i);
for(const x of [442,516])d.rect(x,y-18,11,11).lineWidth(.8).stroke(ink)}
y+=16;section("EXCEPȚII ȘI OBSERVAȚII LA RETUR");rule(y+19);rule(y+46);y+=70;
text("Predat de",36,y,230,9,true);text("Primit de",314,y,235,9,true);box(36,y+40,235,.6,ink);box(314,y+40,245,.6,ink);
}
if(k===4){
band("IMPRIMARE","A4 · scară 100% · fără ajustare · decupare pe contur");
band("CONTROL","QR de probă, fără acces la platformă sau date private");
for(let i=0;i<8;i++){
const x=55+(i%2)*259,t=274+Math.floor(i/2)*113,w=mm(80),h=mm(35);
const id=(i%2?"CT":"EQ")+"-D00"+(1+Math.floor(i/2)),label=i%2?"Flightcase "+(i<4?"Retro":"LED"):i<4?"RETRO 6 × 50W COB LED":"Cabinet LED P3.9 Nova";
const qr=await QRCode.toBuffer("https://example.invalid/demo/"+id,{margin:4,scale:12,errorCorrectionLevel:"Q"});
d.rect(x,t,w,h).lineWidth(.6).stroke(ink);
const tx=x+(v===2?90:8);
if(v===1)box(x,t,141,h,ink);else box(tx,t+6,91,28,ink);
d.image(logo,tx+4,t+8,{fit:[83,24],align:"center",valign:"center"});
if(v===2)box(x+83,t,3,h,gold);else box(tx,t+38,125,1.8,gold);
d.image(qr,x+(v===2?2:144),t+10,{width:79});
const c=v===1?white:ink;
text(id,tx,t+40,125,19,true,c);
text(label,tx,t+68,125,9,true,c);
text(i%2?"CONTAINER   /   DEMO":"UNITATE   /   DEMO",tx,t+83,125,7,true,v===1?gold:gray);
}
box(55,748,mm(50),.8,ink);for(const x of [55,55+mm(50)])box(x,744,.8,9,ink);
text("50 mm   /   măsoară acest reper înainte de tiraj",213,741,340,9,true);
}
}
d.end();await finished(stream);
}
