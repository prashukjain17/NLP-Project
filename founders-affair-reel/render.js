// usage: node render.js stills 1,5,8.5   |   node render.js all
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
  const dir=__dirname;const mode=process.argv[2];
  const b=await chromium.launch({args:['--allow-file-access-from-files']});
  const p=await b.newPage({viewport:{width:1080,height:1920}});
  p.on('pageerror',e=>console.error('PAGEERR',e.message));
  await p.goto('file://'+path.join(dir,'reel.html'));await p.evaluate(()=>window.ready);
  const grab=async t=>{const d=await p.evaluate(t=>{renderFrame(t);return document.getElementById('c').toDataURL('image/jpeg',.93);},t);
    return Buffer.from(d.split(',')[1],'base64');};
  if(mode==='stills'){fs.mkdirSync(dir+'/stills',{recursive:true});
    for(const t of process.argv[3].split(',').map(Number))fs.writeFileSync(`${dir}/stills/s_${t}.jpg`,await grab(t));}
  else{fs.mkdirSync(dir+'/frames',{recursive:true});const N=Math.round(23.5*24);
    for(let i=0;i<N;i++){fs.writeFileSync(`${dir}/frames/${String(i).padStart(4,'0')}.jpg`,await grab(i/24));}}
  await b.close();})();
