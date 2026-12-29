// Round 2: option A redrawn in Deadlock's visual language. node design/icons/round2.cjs
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const K='#14110f',C='#efdfbd',S='#70f8c1',A='#d4860b';
const pt=(r,a)=>[54+r*Math.sin(a),54-r*Math.cos(a)].map(n=>n.toFixed(2)).join(' ');
const teeth=(n,r1,r2)=>'M'+Array.from({length:n*2},(_,i)=>pt(i%2?r1:r2,i*Math.PI/n)).join('L')+'z';
// Ring broken into arcs, like a stamped seal.
const arcs=(n,r,w,gap,off,c)=>Array.from({length:n},(_,i)=>{const a=off+i*2*Math.PI/n+gap,b=off+(i+1)*2*Math.PI/n-gap;return `<path d="M${pt(r,a)}A${r} ${r} 0 0 1 ${pt(r,b)}" fill="none" stroke="${c}" stroke-width="${w}"/>`}).join('');
const keyhole=(x,y,s,f)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${f}"><circle r="9.500"/><path d="M-3.500 5h7L8 34H-8z"/></g>`;
const chart=(f)=>`<path d="M34.500 60l9-1 .5 18H34z" fill="${f}"/>${keyhole(54,45.5,.93,f)}<path d="M64.500 36l9.500-1.500V77H64z" fill="${f}"/>`;
const eye=(x,y,s,o,i)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 0Q0-27 30 0Q0 27-30 0z" fill="${o}"/><circle r="10.500" fill="${i}"/><circle r="4.500" fill="${o}"/></g>`;
const icons={
 1:{name:'Inked seal',bg:K,art:arcs(4,32,4.5,.07,Math.PI/4,C)+`<g transform="translate(54 54) scale(.83) translate(-54 -56)">${chart(C)}</g>`},
 2:{name:'Bone seal',bg:K,art:`<path d="${teeth(28,30.5,34.5)}" fill="${C}"/><circle cx="54" cy="54" r="27.300" fill="none" stroke="${K}" stroke-width="1.700"/><g transform="translate(54 54) scale(.76) translate(-54 -56)">${chart(K)}</g>`},
 3:{name:'Guided hand chart',bg:K,art:`<g fill="${C}"><path d="M34 47.500q4-3 7.500 0V58H34z"/><path d="M43.300 40q4-3 7.500 0V58h-7.500z"/><path d="M52.600 32.500q4-3 7.500 0V58h-7.500z"/><path d="M61.900 25q4-3 7.500 0V58h-7.500z"/><path d="M34 56h35.400v7.500L74 50q3.500-3.500 7 .5L74.500 72 65 82l1 28H42l1-28q-9-7-9-17z"/></g>${keyhole(52,64,.52,K)}`},
 4:{name:'Soul keyhole',bg:'#0f2a24',art:`<path d="${teeth(24,29.500,34)}" fill="${S}"/><circle cx="54" cy="54" r="26.500" fill="#0b1c18"/><g transform="translate(54 54) scale(.74) translate(-54 -56)">${chart(S)}</g>`},
 5:{name:'Eye over the odds',bg:C,art:eye(54,41,.98,K,C)+`<g fill="${K}"><path d="M29.500 73l8-.5V82H29z"/><path d="M42 68.500l8-.5v14h-8z"/><path d="M54.500 63.500l8-.5v19h-8z"/><path d="M67.500 57l8-.8V82H67z"/></g>`},
 6:{name:'Amber sunburst',bg:A,art:`<g fill="#6f3806">${Array.from({length:12},(_,i)=>`<path d="M54 54L${pt(90,i*Math.PI/6-.13)}L${pt(90,i*Math.PI/6+.13)}z"/>`).join('')}</g><circle cx="54" cy="54" r="31" fill="${K}"/><g transform="translate(54 54) scale(.86) translate(-54 -56)">${chart(C)}</g>`},
};
const svg=(k,px)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="${px}" height="${px}"><defs><filter id="ink${k}" x="0" y="0" width="108" height="108" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".16" numOctaves="3" seed="${+k+3}"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter></defs><rect width="108" height="108" fill="${icons[k].bg}"/><g filter="url(#ink${k})">${icons[k].art}</g></svg>`;
const crop=(k,px,r)=>`<div style="width:${px}px;height:${px}px;overflow:hidden;border-radius:${r};position:relative"><div style="position:absolute;left:${-px*.25}px;top:${-px*.25}px">${svg(k,px*1.5)}</div></div>`;
(async()=>{for(const k in icons)fs.writeFileSync(path.join(__dirname,`A${k}.svg`),svg(k,1024));
const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:300},deviceScaleFactor:2});
await p.setContent(`<body style="margin:0;padding:32px;background:#3c4654;font:600 20px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px">${Object.keys(icons).map(k=>`<div><div style="display:flex;align-items:flex-end;gap:18px">${crop(k,150,'23%')}${crop(k,60,'50%')}</div><div style="margin-top:12px">A${k}. ${icons[k].name}</div></div>`).join('')}</div></body>`);
await p.screenshot({path:path.join(__dirname,'options-2.png'),fullPage:true});await b.close()})();
