import assert from 'node:assert/strict';
// Run against a production build served by Vite preview.
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE_URL || 'http://127.0.0.1:5189';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
 for(const mode of ['nested','document']) for(const [target,label] of [['home','Главная'],['about','О компании']]) {
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,...(mode==='document'?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'}:{})});
  const page=await context.newPage();let hold=true;const pending=[];
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(!url.startsWith(site))return route.abort();
   if(hold && /\/assets\/(Services|Advantages|Reviews|Hero|FAQ)-.*\.js/.test(url)){pending.push(route);return;}
   return route.continue();
  });
  await page.goto(site+'/contacts',{waitUntil:'domcontentloaded'});
  await page.locator('#app[data-ready="true"]').waitFor({timeout:12000});
  await page.getByRole('button',{name:'Открыть меню',exact:true}).click();
  const start=Date.now();
  await page.getByRole('button',{name:label,exact:true}).click();
  await page.waitForFunction(id=>Math.abs(document.getElementById(id).getBoundingClientRect().top)<2,target,{timeout:3000});
  assert(pending.length>0,'test must hold unrelated section requests');
  console.log('PASS blocked modules',mode,target,Date.now()-start,'ms');
  hold=false;await Promise.all(pending.map(route=>route.continue().catch(()=>{})));
  await page.waitForTimeout(1800);
  const top=await page.locator('#'+target).evaluate(el=>el.getBoundingClientRect().top);
  assert(Math.abs(top)<2,`late sections displaced ${target} by ${top}px`);
  await context.close();
 }
}finally{await browser.close();}
