const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8768/');await page.waitForSelector('.entry');await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('#bookAbout').evaluate(e=>!!e.closest('#settingsDialog')),true);
 assert.equal(await page.locator('#settings').isVisible(),true);
 assert.equal(await page.locator('#search').evaluate(e=>e.getBoundingClientRect().top < document.querySelector('.worship-tools').getBoundingClientRect().top),true);
 await page.locator('#search').fill('၂၄၉');await page.waitForFunction(()=>document.querySelectorAll('.entry').length===1);
 await page.locator('.entry').first().click();await page.waitForSelector('.lyrics');
 assert.match(await page.locator('.lyrics').evaluate(e=>getComputedStyle(e).fontFamily),/DaiSerif/);
 await page.locator('#clearSearch').click();assert.equal(await page.locator('#search').inputValue(),'');
 await page.locator('#settings').click();await page.locator('#readingFont').selectOption('sans');
 assert.match(await page.locator('.lyrics').evaluate(e=>getComputedStyle(e).fontFamily),/DaiSans/);
 await page.locator('.about-settings summary').click();assert.equal(await page.locator('#bookAbout').isVisible(),true);
 await page.locator('[data-template-choice="chapel"]').click();await page.locator('#closeSettings').click();
 await page.reload();await page.waitForSelector('.entry');assert.equal(await page.locator('html').getAttribute('data-template'),'chapel');assert.equal(await page.locator('html').getAttribute('data-reading-font'),'sans');
 await page.locator('#worshipNotes').click();assert.equal(await page.locator('#notesDialog').isVisible(),true);await page.locator('#closeNotes').click();
 await page.locator('#smartAssistantOpen').click();assert.equal(await page.locator('#smartAssistantDialog').isVisible(),true);await page.locator('#smartAssistantClose').click();
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1200,800]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
  const geo=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,settingsRight:document.querySelector('#settings').getBoundingClientRect().right}));
  assert.ok(geo.scroll<=geo.client+1,JSON.stringify({width,...geo}));assert.ok(geo.settingsRight<=width);
 }
 await page.setViewportSize({width:390,height:844});await page.locator('#settings').click();await page.locator('[data-template-choice="fellowship"]').click();await page.locator('#readingFont').selectOption('serif');await page.locator('#closeSettings').click();
 await page.screenshot({path:'/tmp/dai-v18-mobile.png'});await page.setViewportSize({width:1200,height:800});await page.screenshot({path:'/tmp/dai-v18-desktop.png'});
 await page.waitForFunction(()=>document.querySelector('#pwaStatus')?.dataset.state==='ready',{},{timeout:30000});await page.context().setOffline(true);await page.reload();await page.waitForSelector('.entry');assert.equal(await page.locator('#settings').isVisible(),true);assert.equal(errors.length,0,errors.join('\n'));
 console.log('Appearance: phone/tablet/desktop layouts, font persistence, clear/search, about, notes/assistant, and offline tested.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
