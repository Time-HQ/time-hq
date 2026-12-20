const { chromium } = require('playwright'); const fs=require('fs'),path=require('path');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'free-pack.json'),'utf8'));
let n=0;
const secs=d.sections.map(s=>`<section><h2>${s.name}</h2>${s.prompts.map(p=>`<div class="p"><div class="t"><span>${++n}</span>${p[0]}</div><div class="b">${p[1].replace(/\[([^\]]+)\]/g,'<i>[$1]</i>')}</div></div>`).join('')}</section>`).join('');
const html=`<!DOCTYPE html><html><head><style>
@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700;900&display=swap');
@page{size:A4;margin:18mm 16mm}
body{font-family:Montserrat,sans-serif;color:#111;font-size:11pt}
.cover{height:250mm;display:flex;flex-direction:column;justify-content:center;page-break-after:always}
.cover h1{font-size:44pt;font-weight:900;line-height:1.05;letter-spacing:-1px;margin:0}
.cover h1 em{font-style:normal;color:#2D5BFF}
.cover p{font-size:14pt;color:#444;margin-top:24px;line-height:1.5}
.brand{font-weight:900;font-size:16pt;margin-top:60px}.brand span{color:#2D5BFF}
.how{background:#F3F5FF;border-radius:10px;padding:14px 18px;margin-bottom:20px;line-height:1.5}
h2{font-size:18pt;font-weight:900;color:#2D5BFF;margin:22px 0 10px}
section{page-break-inside:auto}
.p{border:1.5px solid #E3E3E3;border-radius:10px;padding:12px 16px;margin-bottom:10px;page-break-inside:avoid}
.t{font-weight:900;font-size:12pt;margin-bottom:6px}.t span{display:inline-block;background:#2D5BFF;color:#fff;border-radius:6px;padding:1px 8px;margin-right:8px;font-size:10pt}
.b{line-height:1.5;color:#333}.b i{font-style:normal;color:#2D5BFF;font-weight:700}
.end{page-break-before:always;text-align:center;padding-top:80mm}.end h2{font-size:26pt;color:#111}
</style></head><body>
<div class="cover"><h1>25 AI prompts that give you <em>an hour back</em></h1>
<p>Copy, paste, fill in the <b style="color:#2D5BFF">[blue bits]</b>.<br>Works in ChatGPT, Claude, Gemini or Copilot. All free.</p>
<div class="brand">time<span>.hq</span></div></div>
<div class="how"><b>How to use this:</b> open any free AI chat tool, copy a prompt, swap the blue [brackets] for your details, and send. If the answer isn't quite right, just reply "shorter", "more formal" or "try again". The AI remembers the conversation.</div>
${secs}
<div class="end"><h2>Want more?</h2><p>Follow <b>@time.hq</b> on Instagram for a new tool or shortcut every week.</p><div class="brand">time<span>.hq</span></div></div>
</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent(html,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:path.join(__dirname,'timehq-25-free-prompts.pdf'),format:'A4',printBackground:true,margin:{top:'18mm',bottom:'18mm',left:'16mm',right:'16mm'}});await b.close();console.log('done',n)})();
