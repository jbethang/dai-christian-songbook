const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const csp=[];page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))csp.push(m.text())});
  await page.goto('http://127.0.0.1:8768/');await page.waitForSelector('.entry');await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,390,768,1200]){
    await page.setViewportSize({width,height:844});
    const g=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth,settings:document.querySelector('#settings').getBoundingClientRect().right,icon:getComputedStyle(document.querySelector('[data-filter=lyrics]'),'::before').maskImage}));
    assert.ok(g.w<=g.v+1,JSON.stringify(g));assert.ok(g.settings<=width);assert.match(g.icon,/data:image\/svg/);
  }
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/dai-v111-icons.png'});
  await page.locator('#search').fill('၂၅၈');await page.waitForFunction(()=>document.querySelectorAll('.entry').length===1);
  await page.locator('.entry').first().click();await page.waitForSelector('html[data-reader-mode=full]');
  assert.ok(await page.locator('#readerModeBar').isVisible());
  assert.ok(!await page.locator('#list').isVisible());
  const before=await page.locator('.lyrics').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  await page.locator('#readingLarger').click();
  assert.ok(await page.locator('.lyrics').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>before);
  const geom=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth,r:document.querySelector('#reader').getBoundingClientRect().width}));assert.ok(geom.w<=geom.v+1,JSON.stringify(geom));assert.ok(geom.r>=360);
  await page.locator('#reader .controls [data-icon=exit]').click();await page.waitForFunction(()=>!document.documentElement.dataset.readerMode);
  await page.locator('#reader .controls [data-icon=full]').click();await page.waitForSelector('html[data-reader-mode=full]');
  await page.locator('#readingBack').click();await page.waitForFunction(()=>!document.documentElement.dataset.readerMode);
  assert.equal(await page.locator('#search').inputValue(),'၂၅၈');
  await page.locator('#settings').click();await page.locator('#language').selectOption('en');await page.locator('#closeSettings').click();
  assert.match(await page.locator('#add').innerText(),/Add song/);
  assert.match(await page.locator('[data-filter=favorites]').innerText(),/Favorites/);
  await page.locator('#worshipNotes').click();assert.ok(await page.locator('#notesDialog').isVisible());await page.locator('#closeNotes').click();
  await page.locator('#smartAssistantOpen').click();assert.ok(await page.locator('#smartAssistantDialog').isVisible());await page.locator('#smartAssistantClose').click();
  await page.waitForFunction(()=>document.querySelector('#pwaStatus').dataset.state==='ready',null,{timeout:30000});
  await page.context().setOffline(true);await page.reload();await page.waitForSelector('.entry');
  assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);
  console.log('Icons rendered; mobile/tablet/desktop fit; full mode, exit toggle, font, search, translation, notes/assistant, offline passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
