import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const sites = {
  construction: { title: 'Ровный шов', niche: 'Строительство и ремонт', paper: '#eee8de', ink: '#29251e', accent: '#a53d2a' },
  coffee: { title: 'Тёплый круг', niche: 'Кофейня с выпечкой', paper: '#f1e7d5', ink: '#2b211b', accent: '#701e39' },
  fitness: { title: 'Темп', niche: 'Фитнес-студия', paper: '#182fb4', ink: '#ffffff', accent: '#dffc62' },
  it: { title: 'Вектор', niche: 'Мониторинг веб-сервисов', paper: '#17261f', ink: '#eaf3ed', accent: '#92f5bf' },
  interior: { title: 'Свод', niche: 'Студия жилых интерьеров', paper: '#efe8dc', ink: '#322920', accent: '#805437' },
};

async function screenshot(site, name) {
  const file = await readFile(new URL('../.qa-output/' + site + '/' + name + '.png', import.meta.url));
  return 'data:image/png;base64,' + file.toString('base64');
}

function cover({ title, niche, paper, ink, accent }, desktop, mobile) {
  return `<!doctype html><html lang="ru"><meta charset="utf-8"><title>${title}</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;padding:72px 86px;background:${paper};color:${ink};font:30px/1.2 system-ui,sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid currentColor;padding-bottom:24px}
    strong{font-size:30px;letter-spacing:-.04em}
    strong span{color:${accent}}
    p{margin:0;font-size:26px}
    h1{font-size:108px;line-height:1;letter-spacing:-.07em;margin:42px 0 16px}
    figure{margin:0}
    .screens{margin-top:62px;display:grid;grid-template-columns:1040px 290px;gap:46px;align-items:end}
    .desktop,.mobile{background:${ink};overflow:hidden;box-shadow:0 20px 46px #0003}
    .desktop{border:3px solid ${ink};border-radius:8px}
    .mobile{border:6px solid ${ink};border-radius:21px}
    img{display:block;width:100%;height:auto}
  </style>
  <header><strong>PatrolRaven<span>.</span></strong><p>Демонстрационный лендинг</p></header>
  <h1>${title}</h1><p>${niche}</p>
  <div class="screens"><figure class="desktop"><img alt="" src="${desktop}"></figure><figure class="mobile"><img alt="" src="${mobile}"></figure></div></html>`;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  for (const [site, brand] of Object.entries(sites)) {
    const folder = new URL('../kwork/' + site + '/', import.meta.url);
    await mkdir(folder, { recursive: true });
    const [hero, mobile] = await Promise.all([screenshot(site, 'hero'), screenshot(site, 'mobile')]);
    await page.setContent(cover(brand, hero, mobile), { waitUntil: 'load' });
    await page.screenshot({ path: fileURLToPath(new URL('cover.jpg', folder)), type: 'jpeg', quality: 92 });
    for (const name of ['desktop', 'mobile', 'scenario']) {
      const source = name === 'mobile' ? mobile : await screenshot(site, name);
      const jpeg = await page.evaluate(async (source) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
      }, source);
      await writeFile(new URL(name + '.jpg', folder), Buffer.from(jpeg, 'base64'));
    }
    console.log(brand.title + ': 4 JPEG');
  }
} finally {
  await browser.close();
}
