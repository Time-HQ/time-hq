// Renders reels.json into 1080x1920 MP4s with sound, plus a cover JPEG each, in ../output/reels/
// Usage: node render-reels.js [reel-id ...]   Set CHROME to use an installed browser, STILLS=dir to save only one frame per scene.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const reels = JSON.parse(fs.readFileSync(path.join(__dirname, 'reels.json'), 'utf8'));
const OUT = path.join(__dirname, '..', 'output', 'reels'), FPS = 30, RATE = 44100;
const page = `<!DOCTYPE html><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=block');
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;overflow:hidden;font-family:Archivo;color:#111;background:#E9E4D8}
.s{position:absolute;inset:0;background:#E9E4D8;visibility:hidden}.s.red{background:#FF4B2B;color:#fff}
.in{position:absolute;left:84px;right:140px;top:250px;bottom:470px;display:flex;flex-direction:column;justify-content:center}
em{font-style:normal;color:#FF4B2B}.red em{color:#111}
h1{font-stretch:112%;font-weight:850;font-size:132px;line-height:1;letter-spacing:-5px;text-wrap:balance}
h1 b{font-weight:inherit;display:inline-block;white-space:pre}
h2{font-stretch:112%;font-weight:850;font-size:78px;line-height:1.04;letter-spacing:-3px;margin-bottom:56px;text-wrap:balance}
.row{display:flex;align-items:center;gap:30px;height:150px;border-top:5px solid #111;font-stretch:108%;font-weight:800;font-size:66px;letter-spacing:-2px;white-space:nowrap}
.row .l{flex:none;width:236px;color:#5d594f;font-weight:700;font-size:52px;letter-spacing:-1px}.row.n .l{width:70px}.row svg{margin-left:auto;flex:none;overflow:visible}
.line{display:flex;gap:30px;align-items:baseline;font-stretch:112%;font-weight:850;font-size:76px;letter-spacing:-3px;line-height:1.5;white-space:nowrap}
.line .l{flex:none;width:130px;font-size:48px;letter-spacing:-1px;color:#5d594f;font-weight:700}
.prompt{background:#fff;border-radius:48px;padding:64px 60px;font-weight:600;font-size:68px;line-height:1.3;letter-spacing:-1px;min-height:720px}
.brand{position:absolute;left:84px;bottom:390px;font-stretch:112%;font-weight:850;font-size:46px;letter-spacing:-1.6px}
.brand i,.logo i{display:inline-block;width:.24em;height:.24em;border-radius:50%;background:#FF4B2B;margin:0 .06em 0 .08em}.red .brand i{background:#111}
.logo{font-stretch:112%;font-weight:850;font-size:150px;letter-spacing:-7px;margin-top:90px;transform-origin:0 50%}
.follow{font-weight:650;font-size:50px;margin-top:20px}
.spin{flex:none;align-self:center;width:700px;height:700px;border-radius:50%;background:#FF4B2B;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-stretch:112%;font-weight:850;font-size:128px;line-height:.98;letter-spacing:-5px;padding:40px;margin:48px 0}
.after{font-stretch:108%;font-weight:800;font-size:60px;letter-spacing:-2px;line-height:1.1}
</style><body></body><script>
const C=x=>Math.max(0,Math.min(1,x)), out=x=>1-Math.pow(1-C(x),4), pop=x=>{x=C(x);return x===0?0:1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2)};
const tickPath='M-24 2l17 18 32-36';
const dot=(on)=>'<svg width="84" height="84" viewBox="-42 -42 84 84"><circle r="38" fill="none" stroke="#111" stroke-width="5"/>'+(on?'<g class="fill"><circle r="42" fill="#FF4B2B"/><path d="'+tickPath+'" transform="scale(.75)" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>':'')+'</svg>';
// every word becomes its own block so it can rise in, keeping the red ones red
const words=h=>h.split(/(<em>.*?<\\/em>)/).filter(Boolean).map(p=>{const e=/^<em>/.test(p);return p.replace(/<\\/?em>/g,'').split(/(\\s+)/).filter(Boolean).map(w=>/^\\s+$/.test(w)?' ':'<b class="w"'+(e?' style="color:var(--e)"':'')+'>'+w+'</b>').join('')}).join('');
let S;
function build(r){let t=0;S=r.scenes.map((s,i)=>{const o={...s,at:t};t+=s.d;const el=document.createElement('div');el.className='s'+(s.red?' red':'');el.style.setProperty('--e',s.red?'#111':'#FF4B2B');
 let h='';
 if(s.type==='big')h='<h1>'+words(s.text)+'</h1>';
 if(s.type==='stack')h='<h2>'+s.title+'</h2>'+s.lines.map(l=>'<div class="line"><span class="l">'+l+'</span><span>'+s.say+'</span></div>').join('');
 if(s.type==='rows')h='<h2>'+s.title+'</h2>'+s.rows.map(x=>'<div class="row'+(x[0].length<2?' n':'')+'"><span class="l">'+x[0]+'</span><span>'+x[1]+'</span>'+dot(x[2]!==false)+'</div>').join('');
 if(s.type==='prompt')h='<div class="prompt"></div>';
 if(s.type==='board'){let g='';for(let k=0;k<40;k++){const x=52+(k%8)*107,y=52+Math.floor(k/8)*107;g+='<circle cx="'+x+'" cy="'+y+'" r="42" fill="'+(k<s.n-1?'#FF4B2B':'none')+'" stroke="'+(k<s.n-1?'#FF4B2B':'#111')+'" stroke-width="5"/>'}
  const x=52+((s.n-1)%8)*107,y=52+Math.floor((s.n-1)/8)*107;
  h='<svg width="856" height="532" style="overflow:visible;margin-bottom:80px">'+g+'<g transform="translate('+x+' '+y+')"><g class="hit"><circle r="54" fill="#FF4B2B"/><path d="'+tickPath+'" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g></g></svg><h1 style="font-size:116px">'+words(s.text)+'</h1>'}
if(s.type==='spin')h='<h1 style="font-size:108px">'+words(s.text)+'</h1><div class="spin"></div><div class="after">'+s.after+'</div>';
 if(s.type==='end')h='<h1 style="font-size:104px">'+words(s.text)+'</h1><div class="logo">time<i></i>hq</div><div class="follow">Follow for one less decision</div>';
 el.innerHTML='<div class="in">'+h+'</div>'+(s.type==='end'?'':'<div class="brand">time<i></i>hq</div>');document.body.append(el);o.el=el;return o});return t}
// shrink any headline whose longest word is wider than the safe area
function fit(){document.querySelectorAll('.in').forEach(b=>b.querySelectorAll('h1,h2').forEach(h=>{let z=parseFloat(getComputedStyle(h).fontSize);while(h.scrollWidth>b.clientWidth&&z>60){z-=4;h.style.fontSize=z+'px'}}))}
function draw(t){S.forEach((s,i)=>{const u=t-s.at,next=S[i+1],vis=u>=0&&(!next||t<next.at+.5);s.el.style.visibility=vis?'visible':'hidden';if(!vis)return;
 // each new scene opens as a growing circle, from where the red dot sits
 const k=out(u/.5);s.el.style.clipPath=i===0||u>=.5?'none':'circle('+(k*2250)+'px at 190px 1500px)';
 const q=(c)=>[...s.el.querySelectorAll(c)], first=i===0;
 q('.w').forEach((w,j)=>{const p=first?1:out((u-.12-j*.07)/.4);w.style.opacity=p;w.style.transform='translateY('+(1-p)*70+'px)'});
 if(first&&s.type==='big')q('h1').forEach(h=>{h.style.transformOrigin='0 50%';h.style.transform='scale('+(1.06-.06*out(u/.6))+')'});
 if(s.type==='stack')q('.line').forEach((l,j)=>{const p=j===0?1:out((u-.25-j*.3)/.18);l.style.opacity=p;l.style.transform='translateX('+(1-p)*-60+'px)'});
 if(s.type==='rows')q('.row').forEach((l,j)=>{const a=.3+j*.42,p=out((u-a)/.3);l.style.opacity=p;l.style.transform='translateY('+(1-p)*40+'px)';const f=l.querySelector('.fill');if(f)f.style.transform='scale('+pop((u-a-.22)/.3)+')'});
if(s.type==='spin'){const e=q('.spin')[0],w=s.words[Math.floor(u*s.rate+.001)%s.words.length],m=Math.max(...w.split(' ').map(x=>x.length));e.textContent=w;e.style.fontSize=Math.min(140,960/m)+'px'}
 if(s.type==='prompt'){const n=Math.floor(C((u-.35)/3.2)*s.text.length),d=s.text.slice(0,n).replace(/\\[([^\\]]*)(\\]|$)/g,'<em>[$1$2</em>');q('.prompt')[0].innerHTML=d+(n<s.text.length?'<span style="border-left:7px solid #FF4B2B;margin-left:6px"></span>':'')}
 if(s.type==='board')q('.hit')[0].style.transform='scale('+pop((u-.75)/.35)+')';
 if(s.type==='end')q('.logo')[0].style.transform='scale('+(.7+.3*pop((u-.5)/.4))+')',q('.logo,.follow').forEach(e=>e.style.opacity=C((u-.5)/.2));
})}
</script>`;
// Sound made from scratch, so there is no music licence to worry about: soft clock ticks, a pop per tick, a low thump per scene
function sound(r, total, file) {
  const a = new Float32Array(Math.ceil(total * RATE));
  const add = (at, len, f) => { const s = Math.floor(at * RATE); for (let i = 0; i < len * RATE && s + i < a.length; i++) a[s + i] += f(i / RATE); };
  if (r.scenes[0].type !== 'spin') for (let t = 0; t < total - 1; t += .5) add(t, .05, x => .10 * Math.sin(2 * Math.PI * (Math.round(t * 2) % 2 ? 1500 : 1900) * x) * Math.exp(-x * 130));
  const pop = (at, k = 0) => add(at, .16, x => .34 * Math.sin(2 * Math.PI * ((430 + k * 55) * x + 900 * x * x)) * Math.exp(-x * 26));
  const tap = at => add(at, .07, x => .22 * Math.sin(2 * Math.PI * 240 * x) * Math.exp(-x * 60));
  let at = 0;
  r.scenes.forEach((s, i) => {
    if (i) add(at, .3, x => .42 * Math.sin(2 * Math.PI * (95 * x - 70 * x * x)) * Math.exp(-x * 13));
    if (s.type === 'stack') s.lines.forEach((_, j) => tap(at + .25 + j * .3));
    if (s.type === 'rows') s.rows.forEach((x, j) => x[2] === false ? tap(at + .5 + j * .42) : pop(at + .54 + j * .42, j));
    if (s.type === 'prompt') for (let k = 0; k < 40; k++) add(at + .35 + k * .08, .02, x => .07 * Math.sin(2 * Math.PI * (2100 + (k * 37 % 5) * 160) * x) * Math.exp(-x * 220));
    if (s.type === 'spin') for (let k = 0; k < s.d * s.rate; k++) add(at + k / s.rate, .03, x => .16 * Math.sin(2 * Math.PI * (k % 4 ? 1250 : 1700) * x) * Math.exp(-x * 170));
    if (s.type === 'board') { pop(at + .78, 4); pop(at + .9, 8); }
    if (s.type === 'end') [0, 4, 7].forEach((n, j) => add(at + .5 + j * .09, .9, x => .16 * Math.sin(2 * Math.PI * 392 * Math.pow(2, n / 12) * x) * Math.exp(-x * 5)));
    at += s.d;
  });
  const b = Buffer.alloc(44 + a.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
  a.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2));
  fs.writeFileSync(file, b);
}
(async () => {
  const only = process.argv.slice(2), browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  fs.mkdirSync(OUT, { recursive: true });
  for (const r of reels) {
    if (only.length && !only.includes(r.id)) continue;
    const pg = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await pg.setContent(page, { waitUntil: 'networkidle' });
    const total = await pg.evaluate(r => build(r), r);
    await pg.evaluate(async () => { draw(0); await document.fonts.ready; fit(); });
    const frame = async (t, o) => { await pg.evaluate(t => draw(t), t); return pg.screenshot({ type: 'jpeg', quality: 95, ...o }); };
    if (process.env.STILLS) {
      let at = 0;
      for (const [i, s] of r.scenes.entries()) { await frame(at + s.d - .05, { path: path.join(process.env.STILLS, `${r.id}-${i}.jpg`) }); at += s.d; }
    } else {
      await frame(r.cover, { path: path.join(OUT, `${r.id}-cover.jpg`) });
      const wav = path.join(os.tmpdir(), `${r.id}.wav`); sound(r, total, wav);
      const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-preset', 'medium', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-shortest', '-movflags', '+faststart', path.join(OUT, `${r.id}.mp4`)], { stdio: ['pipe', 'ignore', 'ignore'] });
      const done = new Promise((ok, no) => ff.on('close', c => c ? no(new Error(`ffmpeg exit ${c}`)) : ok()));
      for (let f = 0; f < Math.round(total * FPS); f++) if (!ff.stdin.write(await frame(f / FPS))) await new Promise(ok => ff.stdin.once('drain', ok));
      ff.stdin.end(); await done; fs.unlinkSync(wav);
    }
    console.log(r.id, total.toFixed(1) + 's'); await pg.close();
  }
  await browser.close();
})();
