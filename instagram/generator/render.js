// Renders posts.json into 1080x1350 JPEGs in ../output/<post-id>/ (Instagram's API only takes JPEG).
// Usage: node render.js [post-id ...]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const posts = JSON.parse(fs.readFileSync(path.join(__dirname, 'posts.json'), 'utf8'));
const OUT = path.join(__dirname, '..', 'output');
const RED = '#FF4B2B', INK = '#111', CREAM = '#E9E4D8', W = 912;
const css = `
@import url('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=block');
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:Archivo,sans-serif;background:${CREAM};color:${INK};position:relative;overflow:hidden}
svg{position:absolute;left:84px;top:84px;overflow:visible}
.text{position:absolute;left:84px;right:84px}
h1{font-stretch:112%;font-weight:850;font-size:94px;line-height:1;letter-spacing:-3.5px;text-wrap:balance}
em{font-style:normal;color:${RED}}
p{margin-top:32px;font-weight:550;font-size:48px;line-height:1.3;max-width:890px;text-wrap:balance}
.li{display:flex;align-items:center;gap:32px;height:112px;border-top:5px solid ${INK};font-stretch:108%;font-weight:750;font-size:52px;letter-spacing:-1.5px}
.foot{position:absolute;left:84px;right:84px;bottom:76px;display:flex;justify-content:space-between;font-weight:800;font-size:34px}
.foot i{display:inline-block;width:.24em;height:.24em;border-radius:50%;background:${RED};margin:0 .06em 0 .08em}
.foot .name{font-stretch:112%;font-weight:850;letter-spacing:-1.2px}
.red{background:${RED};color:#fff}.red em{color:${INK}}.red .foot i{background:${INK}}`;
const tick = (x, y, k, c) => `<path d="M${x-24*k} ${y+2*k}l${17*k} ${18*k} ${32*k} ${-36*k}" fill="none" stroke="${c}" stroke-width="${11*k}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, on, c = RED) => `<circle cx="${x}" cy="${y}" r="${on ? r : r - 2.5}" fill="${on ? c : 'none'}" stroke="${on ? 'none' : (c === RED ? INK : c)}" stroke-width="5"/>`;
// 8 x 5 board: one more circle filled per post in the series
function board(n) {
  let s = '';
  for (let i = 0; i < 40; i++) {
    const x = 57 + (i % 8) * 114, y = 57 + Math.floor(i / 8) * 114, now = i === n - 1;
    s += dot(x, y, now ? 57 : 45, i < n) + (now ? tick(x, y, 1, '#fff') : '');
  }
  return s;
}
// carousel progress: one circle per slide, the current one larger
function steps(i, total, c) {
  let s = '';
  for (let k = 0; k < total; k++) s += dot(36 + k * 105, 36, k === i ? 42 : 34, k <= i, c);
  return s;
}
// cover art: as many big circles as the post has things to give
function cover(n) {
  const gap = 24, r = Math.min(210, (W - gap * (n - 1)) / n / 2);
  let s = '';
  for (let k = 0; k < n; k++) s += dot(r + k * (2 * r + gap), 210, r, true);
  return s;
}
function html(s, i, total, isSeries) {
  let art = '', top = 712, size = 94, title = s.title, body = s.body || '', cls = '';
  if (isSeries) { art = board(s.board); if (!s.board) size = 80; }
  else if (s.list) {
    top = 84; size = 92; body = '';
    title = s.title + `</h1><div style="margin-top:44px">${s.list.map(x => `<div class="li"><svg width="64" height="64" style="position:static;flex:none"><circle cx="32" cy="32" r="29" fill="none" stroke="${INK}" stroke-width="5"/></svg>${x}</div>`).join('')}</div><h1 style="font-size:64px;letter-spacing:-2px;margin-top:40px;color:${RED}">${s.body}`;
  }
  else if (s.hook) { art = cover(s.dots); title = s.hook; body = s.sub || ''; top = 600; size = 116; }
  else if (s.quote) {
    title = s.quote; size = 116; top = 690;
    // a field of small jobs with one big thing protected in the middle
    for (let k = 0; k < 40; k++) { const c = k % 8, w = Math.floor(k / 8); if (c > 1 && c < 6 && w > 0 && w < 4) continue; art += dot(57 + c * 114, 57 + w * 114, 45, false); }
    art += dot(W / 2, 285, 158, true);
  }
  else if (s.cta) { art = steps(i, total, '#fff') + tick(150, 420, 5.2, '#fff'); title = s.cta; body = s.sub || ''; cls = 'red'; top = 690; size = 104; }
  else {
    art = steps(i, total, RED);
    art += s.n ? `<text x="-14" y="560" font-family="Archivo" font-weight="850" font-size="420" letter-spacing="-20" style="font-stretch:112%" fill="${RED}">${s.n}</text>` : tick(150, 420, 5.2, RED);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body class="${cls}"><svg width="${W}" height="600">${art}</svg>
  <div class="text" style="top:${top}px"><h1 style="font-size:${size}px">${title}</h1>${body ? `<p${isSeries ? ' style="font-size:42px"' : ''}>${body}</p>` : ''}</div>
  <div class="foot"><div class="name">time<i></i>hq</div></div></body></html>`;
}
// Logo files: round-crop-safe profile picture, icon and name, on light, dark and transparent backgrounds
async function logo(browser, page) {
  const dir = path.join(OUT, 'logo'); fs.mkdirSync(dir, { recursive: true });
  const base = `<!DOCTYPE html><style>${css} body{width:auto;height:auto;background:none;display:flex;align-items:center;justify-content:center}svg{position:static}.w{font-stretch:112%;font-weight:850;font-size:400px;letter-spacing:-19px;line-height:1}.w i{display:inline-block;width:.24em;height:.24em;border-radius:50%;background:${RED};margin:0 .06em 0 .09em}</style>`;
  const icon = (c, k) => `<svg width="${1080 * k}" height="${1080 * k}" viewBox="-100 -100 200 200"><g transform="translate(-4 12)"><text x="-86" y="66" font-family="Archivo" font-weight="900" font-size="230" style="font-stretch:112%" fill="${c}">t</text><circle cx="58" cy="38" r="30" fill="${RED}"/></g></svg>`;
  const save = async (w, h, bg, inner, name) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`${base}<body style="width:${w}px;height:${h}px;${bg ? `background:${bg}` : ''}">${inner}</body>`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(dir, name), omitBackground: !bg, ...(name.endsWith('.jpg') ? { type: 'jpeg', quality: 95 } : {}) });
  };
  const word = c => `<div class="w" style="color:${c}">time<i></i>hq</div>`;
  await save(1080, 1080, INK, icon(CREAM, .66), 'profile-picture.jpg');
  await save(1080, 1080, null, icon(INK, .9), 'icon-dark-on-transparent.png');
  await save(1080, 1080, null, icon(CREAM, .9), 'icon-light-on-transparent.png');
  await save(2000, 700, CREAM, word(INK), 'name-on-cream.png');
  await save(2000, 700, INK, word(CREAM), 'name-on-black.png');
  await save(2000, 700, null, word(INK), 'name-dark-on-transparent.png');
  await save(2000, 700, null, word(CREAM), 'name-light-on-transparent.png');
}
(async () => {
  const only = process.argv.slice(2);
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  const shot = (html, file) => page.setContent(html, { waitUntil: 'networkidle' }).then(() => page.evaluate(() => document.fonts.ready)).then(() => page.screenshot({ path: file, type: 'jpeg', quality: 95 }));
  for (const p of posts) {
    if (only.length && !only.includes(p.id)) continue;
    const series = p.type === 'series', dir = path.join(OUT, p.id);
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < p.slides.length; i++) {
      const s = p.slides[i];
      const file = path.join(dir, series && s.board === 0 ? '00-opening.jpg' : `${String(series ? s.board : i + 1).padStart(2, '0')}.jpg`);
      await shot(html(s, i, p.slides.length, series), file);
      const room = await page.evaluate(() => document.querySelector('.foot').getBoundingClientRect().top - document.querySelector('.text').getBoundingClientRect().bottom);
      if (room < 24) console.warn(`${p.id} slide ${i + 1}: text too close to the footer (${Math.round(room)}px)`);
    }
    console.log(p.id, p.slides.length, 'slides');
  }
  if (!only.length || only.includes('logo')) await logo(browser, page);
  await browser.close();
})();
