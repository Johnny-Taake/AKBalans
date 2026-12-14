const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5173';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 await page.route('**/*',r=>(r.request().url().startsWith(site) || /https:\/\/fonts\.(googleapis|gstatic|cdnfonts)\.com\//.test(r.request().url()))?r.continue():r.abort());
 for(const [width,height] of [[390,844],[1400,900],[1600,1000],[1920,1200],[2560,1440],[3840,2160]]) {
  await page.setViewportSize({width,height});
  for(const name of ['home','about','services','advantages','reviews','faq','contacts']) {
   await page.goto(site+'/'+(name==='home'?'':name));
   await page.locator('#app[data-ready="true"]').waitFor();
   await page.locator('#'+name+' h1').waitFor();
   await page.evaluate(()=>document.fonts.ready);
   const m=await page.locator('#'+name).evaluate(el=>{
    const box=el.getBoundingClientRect(); const heading=el.querySelector('h1');
    return {width:box.width,height:box.height,font:parseFloat(getComputedStyle(heading).fontSize),overflow:el.scrollWidth-el.clientWidth,root:parseFloat(getComputedStyle(document.documentElement).fontSize)};
   });
   assert(m.overflow<3,`${name} ${width} overflow ${m.overflow}`);
   if(width>=1400) assert(Math.abs(m.root-width/87.5)<.1,JSON.stringify(m));
   console.log(width,name,JSON.stringify(m));
   if (width >= 1400 && name !== 'home') assert(Math.abs(m.font / width - 56 / 1400) < .0001, `${name}: heading scale changed`);
  }
 }
}finally{await browser.close()}
