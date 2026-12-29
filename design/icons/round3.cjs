// Round 3: clean edges, slightly off-grid, like cut paper. node design/icons/round3.cjs
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const K='#14110f',C='#efdfbd',S='#70f8c1',G='#0d211c';
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1}; // repeatable, -1..1
const pt=(r,a)=>[54+r*Math.sin(a),54-r*Math.cos(a)].map(n=>n.toFixed(2)).join(' ');
// Teeth vary a little in height and spacing.
const teeth=(n,r1,r2)=>'M'+Array.from({length:n*2},(_,i)=>pt((i%2?r1:r2)+rnd()*(i%2?.3:.8),i*Math.PI/n+rnd()*.018)).join('L')+'z';
// Ring segments of unequal length, each with a slightly tapering width.
const segs=(cuts,r,w,c)=>cuts.map((a,i)=>{const s=a+.06,e=(i+1<cuts.length?cuts[i+1]:cuts[0]+2*Math.PI)-.06,w1=w*(1+rnd()*.12),w2=w*(1+rnd()*.12),l=e-s>Math.PI?1:0;
 return `<path fill="${c}" d="M${pt(r+w1/2,s)}A${r+w1/2} ${r+w1/2} 0 ${l} 1 ${pt(r+w2/2,e)}L${pt(r-w2/2,e-.02)}A${r-w2/2} ${r-w2/2} 0 ${l} 0 ${pt(r-w1/2,s+.03)}z"/>`}).join('');
const keyhole=(x,y,s,f,t=0)=>`<path transform="translate(${x} ${y}) rotate(${t}) scale(${s})" fill="${f}" d="M-4.200 8.200A9.500 9.500 0 1 1 4 8.300L8.200 33.500-7.600 34.300z"/>`;
const chart=f=>`<path d="M33.500 60.500l9.800-1.600.9 18.300-10 .6z" fill="${f}"/>${keyhole(54.300,45,.95,f,-1.5)}<path d="M64.600 36.200l9.700-2.400.6 43-9.300.7z" fill="${f}"/>`;
const finger=(x,y,h,t,w=7.600)=>`<path transform="translate(${x} ${y}) rotate(${t})" d="M${-w/2} 0V${-h+w/2}a${w/2} ${w/2+.6} 0 0 1 ${w} .5V0z"/>`;
const hand=(f,bg)=>`<g fill="${f}">${finger(38.500,58,14,-7,7)}${finger(47,57,21.500,-2.500)}${finger(55.800,57,29,1)}${finger(64.800,58,34.500,4.500,7.900)}<path d="M34.200 55.500L68.900 54.500l.6 10.300 5.200-13.600a3.900 3.900 0 0 1 7.400 2.300L76.300 71 67 82.500 68.300 110H41.500l1.200-27.200Q34.800 74 34.200 55.500z"/></g>${keyhole(53.600,64,.56,bg,2)}`;
const at=(s,inner,t=0)=>`<g transform="translate(54 54) rotate(${t}) scale(${s}) translate(-54 -56)">${inner}</g>`;
const icons={
 1:{name:'Broken ring',bg:K,art:segs([.75,2.42,3.85,5.52],31.500,4.600,C)+at(.8,chart(C),1)},
 2:{name:'Bone seal',bg:K,art:`<path d="${teeth(22,30.300,34.300)}" fill="${C}"/><circle cx="54.400" cy="53.700" r="26.800" fill="none" stroke="${K}" stroke-width="1.600"/>${at(.75,chart(K),-1.5)}`},
 3:{name:'Hand, bone',bg:K,art:hand(C,K)},
 4:{name:'Hand, soul green',bg:G,art:hand(S,G)},
 5:{name:'Soul seal',bg:G,art:`<path d="${teeth(22,29.800,34)}" fill="${S}"/><circle cx="54.500" cy="53.600" r="26" fill="${G}"/>${at(.74,chart(S),-1)}`},
 6:{name:'Eye over the odds',bg:C,art:`<path d="M24.500 43Q53 14.500 83.800 40.500 55 68.500 24.500 43z" fill="${K}"/><circle cx="54.500" cy="41.300" r="10.300" fill="${C}"/><circle cx="55" cy="41" r="4.700" fill="${K}"/><g fill="${K}"><path d="M30.500 74.200l7.900-1.200.5 9.200-8.200.4z"/><path d="M42.300 70l8-1.300.7 13.200-8.200.5z"/><path d="M54.500 65.300l7.800-1.500.8 18-8.100.4z"/><path d="M66.300 59.500l8.200-1.900.4 24-8 .5z"/></g>`},
};
const svg=(k,px)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="${px}" height="${px}"><rect width="108" height="108" fill="${icons[k].bg}"/>${icons[k].art}</svg>`;
const crop=(k,px,r)=>`<div style="width:${px}px;height:${px}px;overflow:hidden;border-radius:${r};position:relative"><div style="position:absolute;left:${-px*.25}px;top:${-px*.25}px">${svg(k,px*1.5)}</div></div>`;
(async()=>{for(const k in icons)fs.writeFileSync(path.join(__dirname,`round3-${k}.svg`),svg(k,1024));
const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:300},deviceScaleFactor:2});
await p.setContent(`<body style="margin:0;padding:32px;background:#3c4654;font:600 20px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px">${Object.keys(icons).map(k=>`<div><div style="display:flex;align-items:flex-end;gap:18px">${crop(k,150,'23%')}${crop(k,60,'50%')}</div><div style="margin-top:12px">${k}. ${icons[k].name}</div></div>`).join('')}</div></body>`);
await p.screenshot({path:path.join(__dirname,'options-3.png'),fullPage:true});await b.close()})();
