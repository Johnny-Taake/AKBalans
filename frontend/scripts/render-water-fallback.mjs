// Record the real, unmodified water scene. Only the first idle pair is allowed;
// the rest of the recording contains its complete decay and calm water.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { WATER_RECORDING_IMPACT } from '../src/animations/water-recording-layout.ts';
const { default: puppeteer } = await import(process.env.PUPPETEER_MODULE || 'puppeteer-core');
const base = process.env.RENDER_URL || 'http://127.0.0.1:5187';
const work = process.env.RENDER_WORK || '/tmp/ak-water-render';
const output = resolve('src/assets/recorded');
const fps = 30, duration = 18, loopStart = 0, blend = 1;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/opt/google/chrome/chrome', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const [name, width, height] of [['landscape', 768, 432], ['portrait', 432, 768]]) {
    if (process.argv.includes('--portrait-only') && name !== 'portrait') continue;
    const impactY = WATER_RECORDING_IMPACT[name];
    const dir = `${work}/${name}`;mkdirSync(dir, { recursive: true });
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', request => request.url().endsWith('/__water-recording')
      ? request.respond({ contentType: 'text/html', body: `<style>html,body{margin:0;overflow:hidden}canvas{display:block;width:100vw;height:100vh}button{position:absolute;left:50%;top:${impactY * 100}%;transform:translate(-50%,-50%);width:200px;height:40px;opacity:0}</style><canvas></canvas><button></button>` })
      : request.continue());
    await page.goto(`${base}/__water-recording`);
    await page.evaluate(async ({ width, height }) => {
      let seed = 4291;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      const { createWater } = await import('/src/animations/water.js');
      const canvas = document.querySelector('canvas');
      window.waterRecording = createWater(canvas, document.querySelector('button'));
      window.waterRecording.resize(width, height);
      // Wait for the same visibility signal that enables the live idle cycle.
      await new Promise(resolve => {
        const observer = new IntersectionObserver(([entry]) => {
          if (entry.intersectionRatio >= .8) { observer.disconnect();resolve(); }
        }, { threshold: .8 });
        observer.observe(document.querySelector('button'));
      });
      window.waterRecording.render(0);
      window.waterRecording.resume();
    }, { width, height });
    for (let i = 0; i < fps * duration; i++) {
      const frame = await page.evaluate(({ i, fps }) => {
        // Stop further idle pairs without stopping the solver or its decay.
        if (i / fps >= 1.8) window.waterRecording.pause();
        const time = i / fps;
        window.waterRecording.render(time - (window.waterTime || 0));
        window.waterTime = time;
        return { png: document.querySelector('canvas').toDataURL('image/png').split(',')[1], offset: parseFloat(document.querySelector('button').style.translate.split(' ')[1]) || 0 };
      }, { i, fps });
      const t = i / fps;
      const expected = t < 1.8 ? -3 * Math.sin(Math.PI * 2 * t / .9) : 0;
      assert(Math.abs(frame.offset - expected) < .0001, `Button timing differs at frame ${i}`);
      writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, Buffer.from(frame.png, 'base64'));
      if (i % 60 === 0) console.log(`${name}: ${i}/${fps * duration} frames`);
    }
    await page.evaluate(() => window.waterRecording.dispose());await page.close();
    // During the quiet tail blend to the exact quiet frame at loopStart. Seeking
    // back to loopStart is then visually seamless, including the first pair.
    const anchor = `${dir}/${String(fps * loopStart).padStart(4, '0')}.png`;
    const file = `${work}/water-${name}.mp4`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-framerate', String(fps), '-i', `${dir}/%04d.png`,
      '-loop', '1', '-framerate', String(fps), '-i', anchor,
      '-filter_complex', `[0:v][1:v]blend=all_expr='A*(1-clip((T-${duration-blend-1/fps})/${blend},0,1))+B*clip((T-${duration-blend-1/fps})/${blend},0,1)',format=yuv420p[v]`,
      '-map', '[v]', '-t', String(duration), '-an', '-c:v', 'libx264', '-preset', 'slow',
      '-crf', '21', '-profile:v', 'baseline', '-level', '3.1', '-g', String(fps * 2),
      '-force_key_frames', String(loopStart), '-movflags', '+faststart', file,
    ], { stdio: 'inherit' });
    mkdirSync(output, { recursive: true });
    copyFileSync(file, `${output}/water-${name}.mp4`);
    console.log(`Ready: water-${name}.mp4`);
  }
} finally { await browser.close(); }
