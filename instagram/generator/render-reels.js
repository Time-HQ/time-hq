// Renders reels.json into 1080x1920 MP4s (text cards with fades) in ../output/reels/
const { chromium } = require('playwright'); const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const reels=JSON.parse(fs.readFileSync(path.join(__dirname,'reels.json'),'utf8'));
const OUT=path.join(__dirname,'..','output','reels');
const css=`@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700;900&display=swap');
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#F7F5F0;font-family:Montserrat;color:#111;position:relative}
.wrap{position:absolute;inset:300px 90px 420px;display:flex;flex-direction:column;justify-content:center}
em{font-style:normal;color:#2D5BFF}.big{font-weight:900;font-size:110px;line-height:1.08;letter-spacing:-2px}
.small{margin-top:50px;font-weight:600;font-size:46px;color:#555}
.prompt{background:#fff;border:4px solid #2D5BFF;border-radius:36px;padding:60px;font-weight:600;font-size:60px;line-height:1.35}
.prompt i{font-style:normal;color:#2D5BFF;font-weight:800}
.brand{position:absolute;left:0;right:0;bottom:300px;text-align:center;font-weight:900;font-size:40px}.brand span{color:#2D5BFF}`;
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});
for(const r of reels){const tmp=fs.mkdtempSync('/tmp/claude-0/s/588871646356/scratchpad/reel-');const files=[];
 for(const [i,c] of r.cards.entries()){
  const inner=c.prompt?`<div class="prompt">${c.prompt.replace(/\[([^\]]+)\]/g,'<i>[$1]</i>')}</div>`:`<div class="big">${c.big}</div>${c.small?`<div class="small">${c.small}</div>`:''}`;
  await pg.setContent(`<html><head><style>${css}</style></head><body><div class="wrap">${inner}</div><div class="brand">time<span>.hq</span></div></body></html>`,{waitUntil:'networkidle'});
  await pg.evaluate(()=>document.fonts.ready);const f=path.join(tmp,`${i}.png`);await pg.screenshot({path:f});files.push([f,c.prompt?4.5:2.8]);}
 // build ffmpeg xfade chain
 const args=['-y'];files.forEach(([f,d])=>args.push('-loop','1','-t',String(d),'-i',f));
 let chain='',last='[0:v]',off=0;const fade=0.4;
 for(let i=1;i<files.length;i++){off+=files[i-1][1]-fade;const o=i===files.length-1?'[v]':`[x${i}]`;chain+=`${last}[${i}:v]xfade=transition=fade:duration=${fade}:offset=${off.toFixed(2)}${o};`;last=o;}
 args.push('-filter_complex',chain.slice(0,-1),'-map','[v]','-r','30','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(OUT,`${r.id}.mp4`));
 execFileSync('ffmpeg',args,{stdio:'ignore'});console.log(r.id,'ok');}
await b.close();})();
