const {spawn}=require('child_process');const pp=require('puppeteer-core');const fs=require('fs');
const sv=spawn('node',['server.js'],{env:{...process.env,ADMIN_PASSWORD:'localtest123',PORT:'3119',DATABASE_URL:''}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await sleep(3500);
 const b=await pp.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
 const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.setViewport({width:1200,height:860});await p.goto('http://localhost:3119');await sleep(800);
 await p.type('#u','ibrahim');await p.type('#p','localtest123');await p.click('#lg');await sleep(1200);
 await p.evaluate(()=>{window.print=()=>{window.__printed=1}});
 for(let i=0;i<4;i++){const b64=fs.readFileSync('/tmp/doc'+i+'.jpg').toString('base64');await p.evaluate(async(b64,k)=>{await api('/api/fleet/1/docs',{method:'POST',body:{kind:k,filename:'x.jpg',mime:'image/jpeg',data:b64}})},b64,['car_license','driver_license','police_record','medical'][i])}
 await p.evaluate(()=>{profile(data[0].id)});await sleep(1000);
 await p.evaluate(()=>document.querySelector('#ps').click());await sleep(600);
 await p.screenshot({path:'/downloads/fleet-app/ps-d1.png'});
 await p.evaluate(()=>{const g=k=>document.querySelector('.sg[data-k='+k+']');g('size').children[3].click();g('ori').children[2].click();g('mar').children[1].click();g('q').children[1].click();g('fit').children[1].click()});await sleep(400);
 await p.screenshot({path:'/downloads/fleet-app/ps-d2.png'});
 const cdp=await p.target().createCDPSession();await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp/dl2'});
 await p.evaluate(()=>{const g=k=>document.querySelector('.sg[data-k='+k+']');g('size').children[0].click()});
 await p.evaluate(()=>document.querySelector('#gd').click());await sleep(10000);
 await p.evaluate(()=>{profile(data[0].id)});await sleep(800);await p.evaluate(()=>document.querySelector('#ps').click());await sleep(300);
 await p.evaluate(()=>document.querySelector('#gp').click());await sleep(2500);
 await p.emulateMediaType('print');await p.pdf({path:'/tmp/print2.pdf',preferCSSPageSize:true,printBackground:true});await p.emulateMediaType('screen');
 // mobile
 await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await p.evaluate(()=>{document.querySelectorAll('.ov').forEach(o=>o.remove());profile(data[0].id)});await sleep(800);await p.evaluate(()=>document.querySelector('#ps').click());await sleep(500);
 await p.screenshot({path:'/downloads/fleet-app/ps-m1.png'});
 await p.evaluate(()=>{document.querySelector('.dw').scrollTo(0,9999)});await sleep(300);await p.screenshot({path:'/downloads/fleet-app/ps-m2.png'});
 console.log(JSON.stringify({errs,printed:await p.evaluate(()=>window.__printed),dl:fs.readdirSync('/tmp/dl2')}));
 await b.close();sv.kill();})().catch(e=>{console.log('ERR',e.message);sv.kill();process.exit(1)});
