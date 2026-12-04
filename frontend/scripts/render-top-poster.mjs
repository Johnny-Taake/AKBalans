// Run with PLAYWRIGHT_MODULE pointing to an installed Playwright module.
// Uses the existing Vite dev server to render the actual scene at time zero.
import { writeFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 752 }, deviceScaleFactor: 1 });
  const origin = process.env.VITE_ORIGIN || 'http://localhost:5173';
  await page.route('**/__top-poster', route => route.fulfill({ contentType: 'text/html', body: '<style>body{margin:0}canvas{width:1280px;height:752px}</style><canvas></canvas>' }));
  await page.goto(`${origin}/__top-poster`);
  const data = await page.evaluate(async () => {
    const { createTop } = await import('/src/animations/top.js');
    const canvas = document.querySelector('canvas');
    const scene = createTop(canvas);
    try {
      await scene.ready;
      scene.resize(1280, 752);
      scene.render(0);
      return canvas.toDataURL('image/png').split(',')[1];
    } finally { scene.dispose(); }
  });
  await writeFile(new URL('../src/animations/assets/top-poster.png', import.meta.url), Buffer.from(data, 'base64'));
  console.log('Rendered top-poster.png from the fully textured 3D scene.');
} finally { await browser.close(); }
