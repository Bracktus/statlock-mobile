// Renders the icon candidates and a comparison sheet: node design/icons/render.cjs
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const G='#e6b872',K='#12100e',I='#f3ece0',R='#c8452f',T='#1f4a45';
// Artwork is drawn on a 108 unit canvas; Android only guarantees the central 66 unit circle.
const icons={
 A:{name:'Keyhole chart',bg:K,art:`<g fill="${G}"><rect x="29" y="60" width="13" height="19" rx="2"/><rect x="66" y="32" width="13" height="47" rx="2"/><circle cx="54" cy="42" r="9.5"/><path d="M50.5 48h7L61 79H47z"/></g>`},
 B:{name:'Padlock stats',bg:G,art:`<path d="M40 51V41a14 14 0 0 1 28 0v10" fill="none" stroke="${K}" stroke-width="7.5"/><rect x="29" y="48" width="50" height="37" rx="6" fill="${K}"/><g fill="${G}"><rect x="38" y="68" width="8" height="9" rx="1"/><rect x="50" y="62" width="8" height="15" rx="1"/><rect x="62" y="55" width="8" height="22" rx="1"/></g>`},
 C:{name:'Deco skyline',bg:T,art:`<circle cx="54" cy="47" r="25" fill="${G}"/><g fill="${K}"><path d="M26 108V72h16v36z"/><path d="M66 108V64h16v44z"/><path d="M42 108V56h4v-7h4v-7h2.500V29h3v13H58v7h4v7h4v52z"/></g><g fill="${G}"><rect x="48" y="60" width="3" height="20"/><rect x="57" y="60" width="3" height="20"/><rect x="32.500" y="77" width="3" height="10"/><rect x="72.500" y="70" width="3" height="15"/></g>`},
 D:{name:'Watching eye',bg:K,art:`<path d="M22 54Q54 20 86 54Q54 88 22 54z" fill="${I}"/><circle cx="54" cy="54" r="16.500" fill="${R}"/><circle cx="54" cy="49.500" r="5.500" fill="${K}"/><path d="M52 53h4l2.500 11.500h-9z" fill="${K}"/>`},
 E:{name:'D monogram',bg:R,art:`<path fill-rule="evenodd" fill="${I}" d="M33 27h20a27 27 0 0 1 0 54H33zM54 39.500a8.500 8.500 0 0 0-4.300 15.800L46.500 70h15l-3.200-14.700A8.500 8.500 0 0 0 54 39.500z"/>`},
 F:{name:'Tarot card',bg:'#2b2140',art:`<g transform="rotate(-9 54 54)"><rect x="34" y="24" width="40" height="60" rx="5" fill="${I}"/><rect x="38" y="28" width="32" height="52" rx="2.500" fill="none" stroke="#2b2140" stroke-width="1.800"/><circle cx="54" cy="47" r="8" fill="${R}"/><path d="M51 52h6l3.500 19h-13z" fill="${R}"/></g>`},
};
const svg=(k,px)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="${px}" height="${px}"><rect width="108" height="108" fill="${icons[k].bg}"/>${icons[k].art}</svg>`;
// Launchers crop to the middle 72 units.
const crop=(k,px,r)=>`<div style="width:${px}px;height:${px}px;overflow:hidden;border-radius:${r};position:relative"><div style="position:absolute;left:${-px*.25}px;top:${-px*.25}px">${svg(k,px*1.5)}</div></div>`;
(async()=>{for(const k in icons)fs.writeFileSync(path.join(__dirname,`${k}.svg`),svg(k,1024));
const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:300},deviceScaleFactor:2});
await p.setContent(`<body style="margin:0;padding:32px;background:#3c4654;font:600 20px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px">${Object.keys(icons).map(k=>`<div><div style="display:flex;align-items:flex-end;gap:18px">${crop(k,150,'23%')}${crop(k,60,'50%')}</div><div style="margin-top:12px">${k}. ${icons[k].name}</div></div>`).join('')}</div></body>`);
await p.screenshot({path:path.join(__dirname,'options.png'),fullPage:true});await b.close()})();
