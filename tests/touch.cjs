const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve(__dirname,'../Zijingang-Drive-22.html')).href+'#test');
 await p.waitForFunction(()=>!!window.inspectDrive);

 await p.waitForFunction(()=>window.inspectDrive!==undefined);
 const cdp=await p.context().newCDPSession(p);
 const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await p.tap('#garageOpen');
 await p.locator('#carList button').nth(1).tap();
 await p.locator('#paints button').nth(6).tap();
 const snapshot=()=>p.screenshot({clip:{x:30,y:140,width:330,height:185}});
 const before=await snapshot();
 await touch('touchStart',[{id:0,x:110,y:215}]);
 for(const x of [130,160,190,220])await touch('touchMove',[{id:0,x,y:215}]);
 await touch('touchEnd',[]);await p.waitForTimeout(200);
 assert(!before.equals(await snapshot()),'swipe should rotate the model');
 await p.tap('#useCar');
 assert.equal(await p.evaluate(()=>inspectDrive().carId),'yunchi');
 assert.equal(await p.evaluate(()=>inspectDrive().paintHex),'#864acb');
 await p.tap('#free');
 const center=async(name,id)=>{const r=await p.locator('#touch button[data-key="'+name+'"]').boundingBox();return {id,x:r.x+r.width/2,y:r.y+r.height/2}};
 const gas=await center('gas',0),right=await center('right',1);
 if(process.env.CAPTURE)await p.screenshot({path:'mobile.png'});
 await p.tap('#camera');await p.waitForFunction(()=>inspectDrive().camera.view===1&&inspectDrive().camera.blend===1);
 await touch('touchStart',[gas]);await p.waitForFunction(()=>window.inspectDrive().v>4);
 await touch('touchStart',[gas,right]);await p.waitForFunction(()=>window.inspectDrive().yaw<-.1);
 await touch('touchEnd',[]);await p.waitForFunction(()=>window.inspectDrive().steer===0);
 assert.equal(await p.locator('.pressed').count(),0);
 await p.tap('#reset');await p.setViewportSize({width:844,height:390});await p.waitForTimeout(500);
 if(process.env.CAPTURE)await p.screenshot({path:'wide.png'});
 await p.tap('#camera');await p.waitForFunction(()=>inspectDrive().camera.view===2&&inspectDrive().camera.blend===1);
 await p.tap('#info');await p.tap('#resume');console.log('PASS: touch garage, drag, paint, simultaneous controls, camera, rotate device');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
