const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await b.newPage({viewport:{width:960,height:580}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.context().setOffline(true);
 const epoch=new Date("2026-12-16T10:00:00Z");
 await p.clock.install({time:epoch});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-23.html')).href+'#test');
 await p.waitForFunction(()=>!!window.inspectDrive);
 await p.clock.pauseAt(new Date(epoch.getTime()+60000));
 await p.evaluate(()=>document.querySelector('#free').click());
 await p.clock.runFor(32);
 const state=()=>p.evaluate(()=>inspectDrive().environment);
 const s=await state(),samples=[s];
 for(let i=1;i<=24;i++){
  await p.clock.fastForward(60000);
  const env=await state();
  samples.push(env);
  const target=(s.minute+i*60)%1440;
  assert(Math.abs(target-env.minute)<.04, target+' != '+env.minute);
  assert(Number.isFinite(env.light)&&env.environment>0&&env.fog>0);
 }
 const last=await state();
 console.log('24 hour cycle',samples.map(t=>Math.floor(t.minute/60)).join(','),'light',s.light,last.light);
 assert(Math.abs(s.light-last.light)<.005&&new Set(samples.map(t=>t.horizon)).size>=14);
 assert.deepEqual(errors,[]);
 console.log('PASS full cycle via accelerated browser clock, no changes to game JS')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
