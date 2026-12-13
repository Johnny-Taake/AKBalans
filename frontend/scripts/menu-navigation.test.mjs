// Requires Vite and an installed Playwright; delays cold section imports to expose layout shifts.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route('**/src/pages/**/*.vue*', async route => {await new Promise(resolve=>setTimeout(resolve,500));await route.continue()});
 for(const [start,target,label] of [['contacts','about','О компании'],['about','contacts','Контакты'],['faq','home','Главная']]) {
  await page.goto((process.env.TEST_SITE_URL || 'http://127.0.0.1:5187')+'/'+start);
  await page.waitForSelector('#app[data-ready="true"]');
  await page.getByRole('button',{name:'Открыть меню',exact:true}).click();
  await page.getByRole('link',{name:label,exact:true}).click();
  await page.waitForFunction(id => Math.abs(document.getElementById(id).getBoundingClientRect().top) < 2, target, {timeout:15000});
  await page.waitForTimeout(700);
  const top=await page.locator('#'+target).evaluate(el=>el.getBoundingClientRect().top);
  assert(Math.abs(top)<2, `${start} -> ${target}: stopped ${top}px from target`);
  assert.equal(new URL(page.url()).pathname, target === 'home' ? '/' : '/' + target);
  console.log(`${start} -> ${target}: aligned, URL matches section`);
 }
} finally {await browser.close()}
