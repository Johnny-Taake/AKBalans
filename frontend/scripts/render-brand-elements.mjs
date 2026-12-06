import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const { default: puppeteer } = await import(process.env.PUPPETEER_MODULE || 'puppeteer-core');
const base = process.env.RENDER_URL || 'http://127.0.0.1:5187';
const ballOnly = process.argv.includes('--ball-only');
const output = resolve('src/assets/recorded');
const work = process.env.RENDER_WORK || '/tmp/ak-brand-render';
for (const dir of [output, `${work}/top`, `${work}/ball`]) mkdirSync(dir, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/opt/google/chrome/chrome', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 752, deviceScaleFactor: 1 });
  if (!ballOnly) {
    await page.goto(`${base}/render-brand.html?kind=top`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => window.renderReady);
    for (let i = 0; i < 134; i++) {
      const png = await page.evaluate(dt => {
        window.renderScene.render(dt);
        return document.querySelector('canvas').toDataURL().split(',')[1];
      }, i ? 1 / 30 : 0);
      writeFileSync(`${work}/top/${String(i).padStart(4, '0')}.png`, Buffer.from(png, 'base64'));
    }
  }
  await page.goto(`${base}/render-brand.html?kind=ball`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.querySelector('.animated-about-logo image[href^="data:"]'));
  await page.evaluate(() => {
    const svg = document.querySelector('.animated-about-logo');
    svg.querySelector(':scope > image').remove();
    svg.querySelector('.animated-about-logo__layers > image').remove();
    svg.setAttribute('viewBox', '326 525 948 910');
    svg.style.cssText = 'position:fixed;left:0;top:0;width:632px;height:607px;max-height:none;margin:0';
    window.framesToBake = svg.getAnimations({ subtree: true });
    window.framesToBake.forEach(a => a.pause());
  });
  for (let i = 0; i < 294; i++) {
    await page.evaluate(t => window.framesToBake.forEach(a => a.currentTime = t), i / 30 * 1000);
    await page.screenshot({ path: `${work}/ball/${String(i).padStart(4, '0')}.png`, omitBackground: true,
      clip: { x: 0, y: 0, width: 632, height: 607 } });
  }
} finally { await browser.close(); }
const ffmpeg = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
if (!ballOnly) {
  ffmpeg(['-framerate','30','-i',`${work}/top/%04d.png`,'-vf','crop=754:592:152:160','-c:v','libwebp_anim','-quality','78','-compression_level','2','-loop','0',`${work}/top.webp`]);
  ffmpeg(['-i',`${work}/top/0000.png`,'-vf','crop=754:592:152:160','-frames:v','1','-quality','88',`${work}/top-still.webp`]);
}
ffmpeg(['-framerate','30','-i',`${work}/ball/%04d.png`,'-c:v','libwebp_anim','-quality','84','-compression_level','4','-loop','0',`${work}/about-ball.webp`]);
// Publish only complete files so a running Vite session never sees empty assets.
for (const file of (ballOnly ? ['about-ball.webp'] : ['top.webp','top-still.webp','about-ball.webp'])) copyFileSync(`${work}/${file}`, `${output}/${file}`);
console.log('Recorded elements ready:', output);
