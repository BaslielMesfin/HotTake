// Read-only lab run. Every sample gets a fresh, signed-out browser context.
import {chromium} from 'playwright';

const url=process.argv[2] || 'http://127.0.0.1:4187/';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL});
try{
 for(let run=1;run<=3;run++){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,serviceWorkers:'block'});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{
   offline:false,latency:120,downloadThroughput:200000,uploadThroughput:90000
  });
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.addInitScript(()=>{
   window.shiftSum=0;
   new PerformanceObserver(list=>{
    for(const entry of list.getEntries())if(!entry.hadRecentInput)window.shiftSum+=entry.value;
   }).observe({type:'layout-shift',buffered:true});
  });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.name));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForSelector('.take-card',{timeout:30000});
  await page.waitForTimeout(1800);
  const metrics=await page.evaluate(()=>{
   const resources=performance.getEntriesByType('resource');
   const kib=entries=>Math.round(entries.reduce((sum,r)=>sum+r.transferSize,0)/1024);
   const measure=performance.getEntriesByName('first-take','measure')[0];
   if(!measure)throw Error('Missing first-take measure');
   return {
    firstTakeMs:Math.round(measure.duration),
    feedRequestsMs:resources.filter(r=>r.name.includes('/api/state')).map(r=>Math.round(r.duration)),
    resourceKiB:kib(resources),
    fontKiB:kib(resources.filter(r=>r.name.includes('/fonts/'))),
    scriptKiB:kib(resources.filter(r=>r.name.includes('.js'))),
    shiftSum:window.shiftSum,
    takes:document.querySelectorAll('.take-card').length
   };
  });
  console.log(JSON.stringify({run,...metrics,errors}));
  await page.close();
 }
}finally{await browser.close()}
