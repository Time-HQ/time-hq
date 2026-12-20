// Renders posts.json into 1080x1350 PNGs in ../output/<post-id>/
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const posts = JSON.parse(fs.readFileSync(path.join(__dirname, 'posts.json'), 'utf8'));
const OUT = path.join(__dirname, '..', 'output');
const css = `
@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;800;900&display=swap');
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:Montserrat,sans-serif;background:#F7F5F0;color:#111;position:relative;overflow:hidden}
.wrap{position:absolute;inset:110px 100px 150px;display:flex;flex-direction:column;justify-content:center}
em{font-style:normal;color:#2D5BFF}
.brand{position:absolute;left:100px;bottom:70px;font-weight:800;font-size:30px;letter-spacing:.5px}
.brand span{color:#2D5BFF}
.count{position:absolute;right:100px;bottom:70px;font-weight:600;font-size:28px;color:#888}
.bar{position:absolute;left:0;top:0;height:18px;background:#2D5BFF}
.hook{font-weight:900;font-size:104px;line-height:1.05;letter-spacing:-2px}
.sub{margin-top:60px;font-weight:600;font-size:38px;color:#555}
.n{width:120px;height:120px;border-radius:30px;background:#2D5BFF;color:#fff;font-weight:900;font-size:64px;display:flex;align-items:center;justify-content:center;margin-bottom:60px}
.title{font-weight:900;font-size:80px;line-height:1.08;letter-spacing:-1.5px}
.body{margin-top:44px;font-weight:500;font-size:48px;line-height:1.35;color:#333}
.cta-bg{background:#2D5BFF;color:#fff}.cta-bg .brand,.cta-bg .brand span,.cta-bg .count{color:#fff}
.cta{font-weight:900;font-size:92px;line-height:1.08;letter-spacing:-1.5px}
.cta-bg .sub{color:#DDE4FF}
.quote{font-weight:900;font-size:96px;line-height:1.12;letter-spacing:-2px}
.mark{font-size:220px;line-height:.6;color:#2D5BFF;font-weight:900;margin-bottom:30px}
`;
function html(s, i, total) {
  let inner;
  if (s.hook) inner = `<div class="hook">${s.hook}</div><div class="sub">${s.sub||''}</div>`;
  else if (s.quote) inner = `<div class="mark">“</div><div class="quote">${s.quote}</div>`;
  else if (s.cta) inner = `<div class="cta">${s.cta}</div><div class="sub">${s.sub||''}</div>`;
  else inner = `${s.n?`<div class="n">${s.n}</div>`:''}<div class="title">${s.title}</div><div class="body">${s.body}</div>`;
  const pct = total > 1 ? ((i+1)/total*100) : 100;
  return `<!DOCTYPE html><html><head><style>${css}</style></head><body class="${s.cta?'cta-bg':''}">
  ${s.cta?'':`<div class="bar" style="width:${pct}%"></div>`}
  <div class="wrap">${inner}</div>
  <div class="brand">time<span>.hq</span></div>
  ${total>1?`<div class="count">${i+1}/${total}</div>`:''}</body></html>`;
}
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const p of posts) {
    const dir = path.join(OUT, p.id); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < p.slides.length; i++) {
      await page.setContent(html(p.slides[i], i, p.slides.length), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(dir, `${String(i+1).padStart(2,'0')}.png`) });
    }
    console.log(p.id, p.slides.length, 'slides');
  }
  // profile picture
  await page.setViewportSize({ width: 1080, height: 1080 });
  await page.setContent(`<html><head><style>@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap');body{margin:0;width:1080px;height:1080px;background:#2D5BFF;display:flex;align-items:center;justify-content:center;font-family:Montserrat}</style></head><body>
  <svg width="620" height="620" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-width="9"/><path d="M54 22 L38 54 H50 L46 78 L64 44 H52 Z" fill="#fff"/></svg></body></html>`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(OUT, 'profile-picture.png') });
  await browser.close();
})();
