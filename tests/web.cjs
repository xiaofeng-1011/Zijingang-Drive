const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const dist=path.resolve(__dirname,'../dist'),server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
  if(!/^(index\.html|assets\/[\w.-]+)$/.test(name)||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('jpg')?'image/jpeg':'application/octet-stream')
  fs.createReadStream(path.join(dist,name)).pipe(res)
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await b.newPage({viewport:{width:1200,height:800}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://127.0.0.1:'+server.address().port+'/#test');await p.waitForFunction(()=>!!window.inspectDrive)
  const courses=require('../assets/courses.json');
  for(const [j,course] of courses.entries()){
   await p.click('#race');const item=p.locator('#courseList button').nth(j);await item.click()
   assert.equal(await p.innerText('#courseTitle'),course.name)
   await p.click('#launch');await p.waitForFunction(()=>inspectDrive().sceneState==='grid'&&inspectDrive().onRoad)
   const s=await p.evaluate(()=>inspectDrive())
   assert.equal(s.course,course.id);assert.equal(s.x,course.xyz[0][0]);assert.equal(s.z,course.xyz[0][2])
   assert.equal(s.collisions,0);console.log(s.course,s.terrain,s.environment.weather)
   await p.click('#pause');await p.click('#leave')
  }
  assert.deepEqual(errors,[]);console.log('PASS: all five web starting grids')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1})
