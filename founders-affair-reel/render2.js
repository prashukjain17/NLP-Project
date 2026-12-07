// node render3d.js stills 1,5   |   node render3d.js all [startFrame] [endFrame]
// Serves the build folder to the page through Playwright's request routing (no web server needed).
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=__dirname;
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.glb':'model/gltf-binary','.ttf':'font/ttf','.json':'application/json','.jpg':'image/jpeg'};
(async()=>{const mode=process.argv[2];
  const b=await chromium.launch({args:['--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const p=await b.newPage({viewport:{width:1080,height:1920}});
  await p.route('http://reel.local/**',async r=>{const u=new URL(r.request().url());const f=path.join(ROOT,decodeURIComponent(u.pathname));
    if(!f.startsWith(ROOT)||!fs.existsSync(f))return r.fulfill({status:404,body:'nf'});
    r.fulfill({status:200,body:fs.readFileSync(f),contentType:TYPES[path.extname(f)]||'application/octet-stream'});});
  p.on('pageerror',e=>console.error('PAGEERR',e.message));
  p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,300));});
  await p.goto('http://reel.local/reel2.html');await p.evaluate(()=>window.ready);
  const grab=async t=>{const d=await p.evaluate(t=>{renderFrame(t);return document.getElementById('c').toDataURL('image/jpeg',.93);},t);
    return Buffer.from(d.split(',')[1],'base64');};
  if(mode==='stills'){fs.mkdirSync(ROOT+'/stills',{recursive:true});
    for(const t of process.argv[3].split(',').map(Number)){const s=Date.now();fs.writeFileSync(`${ROOT}/stills/s_${t}.jpg`,await grab(t));console.log(t,Date.now()-s,'ms');}}
  else{fs.mkdirSync(ROOT+'/frames',{recursive:true});const N=Math.round(23.5*24),a=+(process.argv[3]||0),e=+(process.argv[4]||N);
    for(let i=a;i<e;i++){fs.writeFileSync(`${ROOT}/frames/${String(i).padStart(4,'0')}.jpg`,await grab(i/24));if(i%24==0)console.log('frame',i);}}
  await b.close();})();
