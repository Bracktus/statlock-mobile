// The app icon. Writes assets/*.png and a preview: node design/icons/final.js
const path=require('path');const {chromium}=require('playwright');
const K='#14110f',C='#efdfbd',out=path.join(__dirname,'../../assets');
// 108 unit canvas. Launchers show the middle 72 and may crop to any shape, but never inside a 33 unit radius.
const art=f=>`<g fill="${f}"><path fill-rule="evenodd" d="M26.800 45Q53 20.300 81 42.800 55 67.600 26.800 45zM54.300 34.600a9 9 0 1 0 .1 0zM54.700 39.400a4.200 4.200 0 1 1-.1 0z"/><path d="M36.300 68.600l6.600-1 .4 8.300-6.800.3z"/><path d="M45.900 65.200l6.600-1.100.6 12.600-6.800.4z"/><path d="M56 61.200l6.500-1.300.7 17.300-6.800.4z"/><path d="M65.800 57l6.700-1.600.3 21-6.600.5z"/></g>`;
const svg=(px,bg,f,box='0 0 108 108')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${px}" height="${px}" style="display:block">${bg?`<rect width="108" height="108" fill="${bg}"/>`:''}${art(f)}</svg>`;
const mid='18 18 72 72';
(async()=>{const b=await chromium.launch();
const shoot=async(name,px,html)=>{const p=await b.newPage({viewport:{width:px,height:px}});await p.setContent(`<body style="margin:0">${html}`);await p.screenshot({path:path.join(out,name),omitBackground:true});await p.close()};
await shoot('icon.png',1024,svg(1024,C,K,mid));
await shoot('android-icon-foreground.png',1024,svg(1024,null,K));
await shoot('android-icon-monochrome.png',1024,svg(1024,null,'#fff'));
await shoot('splash-icon.png',1024,svg(1024,null,C,mid));
// Web app icons. The maskable one gets extra margin: browsers may crop to the middle 80%.
await shoot('../web/icon-192.png',192,svg(192,C,K,mid));
await shoot('../web/icon-512.png',512,svg(512,C,K,mid));
await shoot('../web/apple-touch-icon.png',180,svg(180,C,K,mid));
await shoot('../web/icon-maskable.png',512,svg(512,C,K,'14 14 80 80'));
await shoot('favicon.png',48,svg(48,C,K,mid));
// Furthest inked pixel from the centre, in icon units.
const p=await b.newPage();await p.setContent(svg(1080,null,'#000'));
const r=await p.evaluate(async()=>{const s=new XMLSerializer().serializeToString(document.querySelector('svg'));const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(s);await i.decode();const c=document.createElement('canvas');c.width=c.height=1080;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,1080,1080).data;let m=0;for(let j=0;j<1080*1080;j++)if(d[j*4+3]>40)m=Math.max(m,Math.hypot(j%1080-540,(j/1080|0)-540));return m/10});
console.log('furthest ink',r.toFixed(1),'of 33 safe,',36,'visible');
const q=await b.newPage({viewport:{width:900,height:240},deviceScaleFactor:2});const v=(px,rad,bg=C,f=K)=>`<div style="width:${px}px;height:${px}px;border-radius:${rad};overflow:hidden">${svg(px,bg,f,mid)}</div>`;
await q.setContent(`<body style="margin:0;padding:32px;background:#3c4654;display:flex;gap:28px;align-items:flex-end">${v(170,'50%')}${v(170,'23%')}${v(170,'50%','#243b33','#bfe8d4')}${v(64,'50%')}${v(48,'50%')}${v(48,'23%')}`);await q.screenshot({path:path.join(__dirname,'final.png')});await b.close()})();
