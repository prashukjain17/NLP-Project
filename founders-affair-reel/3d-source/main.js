import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {TTFLoader} from 'three/addons/loaders/TTFLoader.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const W=1080,H=1920;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const eio=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const eo=t=>1-Math.pow(1-t,3);
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%100000)/100000;}}

const COPPER=0xc27a45, EMERALD=0x0b4031, CREAM='#efe6d2';

// ---------- renderer ----------
const gl=document.createElement('canvas');gl.id='gl';document.body.appendChild(gl);
const renderer=new THREE.WebGLRenderer({canvas:gl,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(W,H,false);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const pmrem=new THREE.PMREMGenerator(renderer);
const envTex=pmrem.fromScene(new RoomEnvironment(),0.04).texture;

const composer=new EffectComposer(renderer);
const rpass=new RenderPass(new THREE.Scene(),new THREE.PerspectiveCamera());composer.addPass(rpass);
const bloom=new UnrealBloomPass(new THREE.Vector2(W/2,H/2),0.42,0.5,0.9);composer.addPass(bloom);
composer.addPass(new OutputPass());
function render3D(scene,cam){rpass.scene=scene;rpass.camera=cam;composer.render();}

const out=document.getElementById('out'),o2=out.getContext('2d');
function off(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

// ---------- shared assets ----------
function canvasTex(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
function dustTex(){const c=off(64,64),g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,220,170,1)');gr.addColorStop(.3,'rgba(255,190,120,.5)');gr.addColorStop(1,'rgba(255,170,90,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return canvasTex(c);}
const DUST=dustTex();
function makeDust(n,box,seed,size=.035){const r=rng(seed),p=new Float32Array(n*3);
  for(let i=0;i<n;i++){p[i*3]=box[0]+r()*(box[1]-box[0]);p[i*3+1]=box[2]+r()*(box[3]-box[2]);p[i*3+2]=box[4]+r()*(box[5]-box[4]);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const m=new THREE.PointsMaterial({map:DUST,size,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.8,sizeAttenuation:true});
  const pts=new THREE.Points(g,m);pts.userData.base=p.slice();return pts;}
function driftDust(pts,t){const a=pts.geometry.attributes.position,b=pts.userData.base;
  for(let i=0;i<a.count;i++){a.array[i*3]=b[i*3]+Math.sin(t*.3+i)*.15;a.array[i*3+1]=b[i*3+1]+((t*.06+i*.37)%1)*.5;a.array[i*3+2]=b[i*3+2]+Math.cos(t*.25+i*1.7)*.15;}a.needsUpdate=true;}

// volumetric light cone
function lightCone(height,radius,color=0xffc890,strength=.16){
  const geo=new THREE.CylinderGeometry(.06,radius,height,96,24,true);geo.translate(0,-height/2,0);
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{col:{value:new THREE.Color(color)},h:{value:height},s:{value:strength}},
    vertexShader:`varying float vy;varying vec3 vN;varying vec3 vV;void main(){vy=position.y;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 col;uniform float h;uniform float s;varying float vy;varying vec3 vN;varying vec3 vV;
      void main(){float k=clamp(-vy/h,0.,1.);float e=pow(abs(dot(vN,vV)),2.2);float a=s*e*(1.-k*.55)*smoothstep(0.,.08,k);gl_FragColor=vec4(col*a,a);}`});
  return new THREE.Mesh(geo,mat);}

// ---------- typography textures ----------
function panelTexture(title,sub,i){const c=off(520,720),g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,520,720);gr.addColorStop(0,'#0f4a39');gr.addColorStop(.6,'#082a21');gr.addColorStop(1,'#04140f');g.fillStyle=gr;g.fillRect(0,0,520,720);
  const rg=g.createRadialGradient(400,120,10,400,120,420);rg.addColorStop(0,'rgba(194,122,69,.45)');rg.addColorStop(1,'rgba(194,122,69,0)');g.fillStyle=rg;g.fillRect(0,0,520,720);
  g.strokeStyle='rgba(212,150,98,.8)';g.lineWidth=2;g.strokeRect(28,28,464,664);
  g.fillStyle='rgba(239,230,210,.55)';g.font='18px Mont';g.textAlign='center';g.letterSpacing='8px';
  g.fillText('FOUNDER’S AFFAIR · 2027',260,82);
  g.fillStyle=CREAM;g.font='italic 92px Corm';g.letterSpacing='0px';
  const words=title.split(' ');words.forEach((w,k)=>g.fillText(w,260,330+k*96-(words.length-1)*48));
  g.fillStyle='#d4955f';g.fillRect(220,470,80,2);
  g.fillStyle='rgba(239,230,210,.8)';g.font='22px Mont';g.letterSpacing='6px';g.fillText(sub,260,530);
  g.font='16px Mont';g.fillStyle='rgba(239,230,210,.45)';g.fillText('N° 0'+(i+1),260,650);
  return canvasTex(c);}
function cardTexture(){const c=off(900,1260),g=c.getContext('2d');
  g.fillStyle='#0b0f0d';g.fillRect(0,0,900,1260);
  const rg=g.createRadialGradient(450,500,50,450,600,900);rg.addColorStop(0,'#123a2e');rg.addColorStop(1,'#060a08');g.fillStyle=rg;g.fillRect(0,0,900,1260);
  g.strokeStyle='#c98a55';g.lineWidth=3;g.strokeRect(40,40,820,1180);g.lineWidth=1;g.strokeRect(54,54,792,1152);
  g.textAlign='center';g.fillStyle='#d9a06c';g.font='30px Mont';g.letterSpacing='14px';g.fillText('YOU ARE INVITED',450,190);
  g.fillRect(400,230,100,2);
  g.fillStyle=CREAM;g.font='62px Mont';g.letterSpacing='10px';g.fillText('THE DATES FOR',450,420);
  g.fillStyle='#e0a46e';g.font='italic 150px Corm';g.letterSpacing='0px';g.fillText('Founder’s',450,600);g.fillText('Affair',450,740);
  g.fillStyle=CREAM;g.font='62px Mont';g.letterSpacing='10px';g.fillText('2027 ARE',450,880);
  g.strokeStyle='#e0a46e';g.lineWidth=4;g.beginPath();g.moveTo(330,1010);g.lineTo(570,1010);g.moveTo(540,985);g.lineTo(570,1010);g.lineTo(540,1035);g.stroke();
  g.fillStyle='rgba(239,230,210,.4)';g.font='20px Mont';g.letterSpacing='8px';g.fillText('ADMIT ONE',450,1150);
  return canvasTex(c);}

// ---------- materials ----------
const MAT={
  floor:new THREE.MeshStandardMaterial({color:0x0a1511,roughness:.32,metalness:.45,envMap:envTex,envMapIntensity:.25}),
  wall:new THREE.MeshStandardMaterial({color:0x0a1b15,roughness:.75,metalness:.1}),
  copper:new THREE.MeshStandardMaterial({color:COPPER,roughness:.28,metalness:1,envMap:envTex,envMapIntensity:1.0}),
  copperEm:new THREE.MeshStandardMaterial({color:0x3a2010,emissive:0xd08a50,emissiveIntensity:1.4,roughness:.4}),
  body:new THREE.MeshPhysicalMaterial({color:0x121614,roughness:.42,metalness:.55,clearcoat:.35,clearcoatRoughness:.35,envMap:envTex,envMapIntensity:.22}),
  joint:new THREE.MeshStandardMaterial({color:0xa8653a,roughness:.35,metalness:1,envMap:envTex,envMapIntensity:.45}),
};

// ---------- character ----------
let char,mixer,act={},handBone,handCard,hips;const _v=new THREE.Vector3();
function hipsPos(){char.updateMatrixWorld(true);return hips.getWorldPosition(_v).clone();}
async function loadChar(){const gltf=await new GLTFLoader().loadAsync('assets/Xbot.glb');char=gltf.scene;
  char.traverse(o=>{if(o.isMesh||o.isSkinnedMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
    o.material=/Joints/i.test(o.name)?MAT.joint:MAT.body;}
    if(o.isBone&&o.name==='mixamorigRightHand')handBone=o;if(o.isBone&&o.name==='mixamorigHips')hips=o;});
  mixer=new THREE.AnimationMixer(char);
  gltf.animations.forEach(a=>{act[a.name]=mixer.clipAction(a);});
  ['idle','walk'].forEach(n=>{act[n].play();act[n].setEffectiveWeight(0);});
  // glowing invitation card in the right hand (the "lantern")
  handCard=new THREE.Group();
  const cm=new THREE.Mesh(new THREE.BoxGeometry(9,13,.4),new THREE.MeshStandardMaterial({color:0x1a0f08,emissive:0xffb26a,emissiveIntensity:1.1,roughness:.5}));
  const edge=new THREE.Mesh(new THREE.BoxGeometry(10,14,.3),MAT.copper);edge.position.z=-.1;
  handCard.add(edge,cm);const pl=new THREE.PointLight(0xffb070,1.6,3,2);pl.position.set(0,0,6);handCard.add(pl);handCard.userData.light=pl;
  handCard.position.set(0,12,4);handCard.rotation.set(.2,0,.3);handBone.add(handCard);}
function pose(walkW,tWalk,tIdle){act.walk.setEffectiveWeight(walkW);act.idle.setEffectiveWeight(1-walkW);
  act.walk.time=tWalk%act.walk.getClip().duration;act.idle.time=tIdle%act.idle.getClip().duration;mixer.update(0);}

// ---------- SCENE A : gallery corridor ----------
const A=new THREE.Scene();A.background=new THREE.Color(0x030806);A.fog=new THREE.FogExp2(0x030806,.075);
const camA=new THREE.PerspectiveCamera(36,W/H,.05,200);
const spotA=new THREE.SpotLight(0xffd7b0,130,14,.3,.6,1.6);spotA.castShadow=true;spotA.shadow.mapSize.set(2048,2048);spotA.shadow.bias=-.0004;
A.add(spotA,spotA.target);const coneA=lightCone(6.2,1.9);A.add(coneA);
A.add(new THREE.AmbientLight(0x2a4a3e,.6));
const rimA=new THREE.SpotLight(0x7fc4a6,70,12,.5,.8,1.5);A.add(rimA,rimA.target);
const PANELS=[['Pitch Night','MAIN STAGE'],['Founder Talks','KEYNOTES'],['Investor Lounge','BY INVITATION'],['Demo Day','THE SHOWCASE'],['Capital Roundtable','CLOSED DOOR'],['Masterclasses','LEARN FROM THE BEST'],['Startup Expo','100+ BOOTHS']];
function buildCorridor(){
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,30),MAT.floor);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;A.add(floor);
  const wall=new THREE.Mesh(new THREE.PlaneGeometry(200,14),MAT.wall);wall.position.set(0,7,-2.3);wall.receiveShadow=true;A.add(wall);
  // fluted wall strips
  for(let x=-20;x<40;x+=.55){const s=new THREE.Mesh(new THREE.BoxGeometry(.06,14,.08),MAT.wall);s.position.set(x,7,-2.26);s.receiveShadow=true;A.add(s);}
  // skirting copper line
  const sk=new THREE.Mesh(new THREE.BoxGeometry(200,.03,.05),MAT.copperEm);sk.position.set(0,.08,-2.2);A.add(sk);
  const top=new THREE.Mesh(new THREE.BoxGeometry(200,.02,.05),MAT.copperEm);top.position.set(0,3.6,-2.2);A.add(top);
  PANELS.forEach((p,i)=>{const x=-3.4+i*2.9;const g=new THREE.Group();g.position.set(x,1.75,-2.12);
    const fr=new THREE.Mesh(new THREE.BoxGeometry(1.36,1.86,.07),MAT.copper);fr.castShadow=true;fr.receiveShadow=true;
    const tx=panelTexture(p[0],p[1],i);const pm=new THREE.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:0xffffff,emissiveIntensity:.22,roughness:.35,metalness:.1});
    const pa=new THREE.Mesh(new THREE.PlaneGeometry(1.26,1.75),pm);pa.position.z=.04;pa.receiveShadow=true;g.add(fr,pa);
    const wash=new THREE.PointLight(0xffbf8a,1.2,2.2,2);wash.position.set(0,1.15,.35);g.add(wash);A.add(g);});
}
const dustA=makeDust(700,[-6,22,0,4,-2,3],5,.03);A.add(dustA);

// ---------- SCENE B : card close-up ----------
const B=new THREE.Scene();B.background=new THREE.Color(0x020504);
const camB=new THREE.PerspectiveCamera(30,W/H,.02,50);
const card=new THREE.Group();
const cardFront=new THREE.Mesh(new THREE.PlaneGeometry(.36,.504),new THREE.MeshStandardMaterial({emissive:0xffffff,emissiveIntensity:.35,roughness:.35,metalness:.3,envMap:envTex,envMapIntensity:.6}));
cardFront.position.z=.0031;
const cardBody=new THREE.Mesh(new THREE.BoxGeometry(.37,.514,.006),MAT.copper);
const cardBack=new THREE.Mesh(new THREE.PlaneGeometry(.36,.504),new THREE.MeshStandardMaterial({color:0x0d2a21,roughness:.5,metalness:.3}));cardBack.rotation.y=Math.PI;cardBack.position.z=-.0031;
card.add(cardBody,cardFront,cardBack);B.add(card);
const keyB=new THREE.SpotLight(0xffe2c4,14,6,.35,.6,1.5);keyB.position.set(.6,2.3,.9);B.add(keyB,keyB.target);
const glowB=new THREE.PointLight(0xffa860,1.2,2,2);B.add(glowB);
B.add(new THREE.AmbientLight(0x204a3c,.4));
const dustB=makeDust(260,[-1.2,1.2,.4,2.4,-1.5,.6],9,.012);B.add(dustB);

// ---------- SCENE C : the portal ----------
const Cs=new THREE.Scene();Cs.background=new THREE.Color(0x020604);Cs.fog=new THREE.FogExp2(0x020604,.045);
const camC=new THREE.PerspectiveCamera(38,W/H,.05,200);
let portalMat,portalLight;
function buildPortal(){
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,80),MAT.floor);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;Cs.add(floor);
  // monolith walls / columns
  for(let i=0;i<9;i++){[-1,1].forEach(s=>{const c=new THREE.Mesh(new THREE.BoxGeometry(.7,9,.7),MAT.wall);c.position.set(s*3.2,4.5,2-i*3.2);c.receiveShadow=true;c.castShadow=true;Cs.add(c);
    const l=new THREE.Mesh(new THREE.BoxGeometry(.03,9,.03),MAT.copperEm);l.position.set(s*2.84,4.5,2-i*3.2+.36);Cs.add(l);});}
  // steps up to portal
  for(let k=0;k<6;k++){const st=new THREE.Mesh(new THREE.BoxGeometry(5,.16,.6),new THREE.MeshStandardMaterial({color:0x0b1612,roughness:.4,metalness:.4,envMap:envTex,envMapIntensity:.3}));
    st.position.set(0,.08+k*.16,-15+k*-.6);st.receiveShadow=true;st.castShadow=true;Cs.add(st);}
  const pz=-19.4,py=.96;
  const frame=new THREE.Mesh(new THREE.BoxGeometry(2.6,5.2,.3),MAT.copper);frame.position.set(0,py+2.6,pz-.05);Cs.add(frame);
  portalMat=new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,1.05,.6),toneMapped:false});
  const portal=new THREE.Mesh(new THREE.PlaneGeometry(2.2,4.8),portalMat);portal.position.set(0,py+2.5,pz+.11);Cs.add(portal);
  portalLight=new THREE.SpotLight(0xffc48a,50,40,.6,.7,1.2);portalLight.position.set(0,py+2.5,pz+.4);portalLight.target.position.set(0,1.5,-4);portalLight.castShadow=true;portalLight.shadow.mapSize.set(1024,1024);Cs.add(portalLight,portalLight.target);
  const rays=lightCone(20,3.2,0xffc48a,.07);rays.rotation.x=-Math.PI/2+.06;rays.position.set(0,py+2.5,pz+.2);Cs.add(rays);
}
const spotC=new THREE.SpotLight(0xffd7b0,22,12,.28,.6,1.6);spotC.castShadow=true;spotC.shadow.mapSize.set(1024,1024);Cs.add(spotC,spotC.target);
Cs.add(new THREE.AmbientLight(0x1b3a30,.3));
const dustC=makeDust(900,[-4,4,0,6,-20,4],13,.04);Cs.add(dustC);

// ---------- SCENE D : reveal ----------
const D=new THREE.Scene();D.background=new THREE.Color(0x020604);
const camD=new THREE.PerspectiveCamera(32,W/H,.05,100);
const logoG=new THREE.Group(),dateG=new THREE.Group();D.add(logoG,dateG);
const sweep=new THREE.SpotLight(0xffe0c0,120,20,.35,.8,1.2);D.add(sweep,sweep.target);
const keyD=new THREE.SpotLight(0xffd2a8,35,25,.5,.9,1.2);keyD.position.set(0,6,7);keyD.target.position.set(0,.5,0);D.add(keyD,keyD.target);
const rimD=new THREE.PointLight(0x3fa07f,25,12,2);rimD.position.set(-3,1,-2);D.add(rimD);
D.add(new THREE.AmbientLight(0xfff2e0,.12));
const dustD=makeDust(500,[-3,3,-2,4,-3,2],21,.025);D.add(dustD);
let line3d;
async function buildReveal(){
  const tex=await new THREE.TextureLoader().loadAsync('assets/fa_logo.png');tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const X0=685,Y0=576,CW=647,CH=859;tex.repeat.set(1/CW,1/CH);tex.offset.set(-X0/CW,1+Y0/CH);
  const face=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  const side=new THREE.MeshStandardMaterial({color:0x0e3a2c,roughness:.3,metalness:.8,envMap:envTex,envMapIntensity:1});
  const sideC=MAT.copper;
  const P=(pts)=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,-y):s.moveTo(x,-y));s.closePath();return s;};
  const k=1.0352;const S=a=>a.map(([x,y])=>[x*k,y*k]);
  const parts=[
    [P(S([[667,723],[907,723],[907,822],[783,822],[783,1333],[667,1333]])),0,side],
    [P(S([[947,561],[1081,561],[1193,1381],[1066,1350],[1013,745],[962,1171],[859,1171]])),12,sideC],
    [P(S([[783,975],[1281,975],[1281,1076],[783,1076]])),24,sideC],
  ];
  parts.forEach(([sh,z,sm])=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:34,bevelEnabled:true,bevelThickness:3,bevelSize:2.5,bevelSegments:3,curveSegments:4});
    const m=new THREE.Mesh(geo,[face,sm]);m.position.z=z;m.castShadow=true;logoG.add(m);
    // flip so front cap faces camera: extrude goes +z, front cap at z=depth → fine
  });
  // centre + scale
  const box=new THREE.Box3().setFromObject(logoG);const c=box.getCenter(new THREE.Vector3());
  logoG.children.forEach(m=>{m.position.x-=c.x;m.position.y-=c.y;});
  logoG.scale.setScalar(.00185);
  // date text
  const buf=await (await fetch('fonts/Cinzel_wght_500.ttf')).arrayBuffer();
  const font=new Font(new TTFLoader().parse(buf));
  const tmat=new THREE.MeshPhysicalMaterial({color:0xc8844f,metalness:1,roughness:.3,clearcoat:.4,envMap:envTex,envMapIntensity:.7});
  const mk=(s,size,y,dep)=>{const g=new TextGeometry(s,{font,size,depth:dep,curveSegments:8,bevelEnabled:true,bevelThickness:size*.03,bevelSize:size*.02,bevelSegments:3});
    g.computeBoundingBox();const bb=g.boundingBox;g.translate(-(bb.max.x+bb.min.x)/2,0,0);const m=new THREE.Mesh(g,tmat);m.position.y=y;m.castShadow=true;dateG.add(m);return m;};
  mk('1 — 2',.46,-.05,.09);mk('FEBRUARY',.25,-.52,.06);mk('2027',.2,-.92,.05);
  line3d=new THREE.Mesh(new THREE.BoxGeometry(1.6,.008,.008),MAT.copperEm);line3d.position.y=.62;dateG.add(line3d);
}

// ---------- 2D overlay helpers ----------
const grain=[0,1,2,3].map(k=>{const c=off(540,960),g=c.getContext('2d'),d=g.createImageData(540,960),r=rng(100+k);
  for(let i=0;i<d.data.length;i+=4){const v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255;}g.putImageData(d,0,0);return c;});
let eicImg;
function finish(t,{wm=1}={}){
  o2.save();o2.globalCompositeOperation='overlay';o2.globalAlpha=.07;o2.drawImage(grain[Math.floor(t*12)%4],0,0,W,H);o2.restore();
  const vg=o2.createRadialGradient(W/2,H*.5,H*.28,W/2,H*.5,H*.78);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.6)');o2.fillStyle=vg;o2.fillRect(0,0,W,H);
  if(wm>0&&eicImg){o2.globalAlpha=.85*wm;const w=150,h=w*eicImg.height/eicImg.width;o2.drawImage(eicImg,64,70,w,h);o2.globalAlpha=1;}
}
const tmp=[off(W,H),off(W,H),off(W,H)];

// ---------- shots ----------
function shotWalk(t){ // 0 - 4.6
  A.add(char);const stop=seg(t,3.3,4.3),ws=1-eio(stop);
  const speed=1.25;const x=t<3.3?t*speed:3.3*speed+speed*(1.0*(seg(t,3.3,4.3)-.5*seg(t,3.3,4.3)**2));
  char.position.set(x-1.5,0,0);char.rotation.y=Math.PI/2-.25*eio(seg(t,3.6,4.4));
  pose(ws,x/speed*1.0,t);
  const hp=hipsPos(),cx=hp.x;camA.position.set(cx,1.2,5.6);camA.lookAt(cx,1.55,0);
  spotA.position.set(cx+.3,6.2,1.2);spotA.target.position.set(cx,0,0);coneA.position.copy(spotA.position);
  coneA.lookAt(cx,0,0);coneA.rotateX(-Math.PI/2);
  rimA.position.set(cx-3,3,-1);rimA.target.position.set(cx,1.2,0);
  handCard.userData.light.intensity=1.6;driftDust(dustA,t);
  render3D(A,camA);o2.drawImage(gl,0,0);
  o2.fillStyle=`rgba(0,0,0,${1-eo(seg(t,0,.8))})`;o2.fillRect(0,0,W,H);
  finish(t);}

function shotCard(t){ // 4.6 - 7.4
  const lt=t-4.6;B.remove(char);
  const push=eio(seg(lt,0,2.8));
  camB.position.set(lerp(.18,.12,push),lerp(1.42,1.36,push),lerp(1.05,.88,push));camB.lookAt(-.02,1.27,-.48);
  const flip=eio(seg(lt,2.3,2.8));
  card.position.set(-.02+flip*.12,1.28+Math.sin(lt*1.6)*.01+flip*.06,-.48+flip*.35);
  card.rotation.set(-.12+Math.sin(lt*1.2)*.02,.35+flip*Math.PI*1.1,.05);
  // card must face camera: rotate group toward camera then add offsets
  const look=new THREE.Object3D();look.position.copy(card.position);look.lookAt(camB.position);
  card.quaternion.copy(look.quaternion);card.rotateY(flip*Math.PI*1.1);card.rotateX(-.05+Math.sin(lt*1.2)*.02);card.rotateZ(.04);
  keyB.target.position.copy(card.position);glowB.position.set(card.position.x,card.position.y-.35,card.position.z+.1);
  driftDust(dustB,t);
  render3D(B,camB);o2.drawImage(gl,0,0);
  o2.fillStyle=`rgba(0,0,0,${1-eo(seg(lt,0,.3))})`;o2.fillRect(0,0,W,H);
  finish(t);}

function shotPanels(t){ // 7.4 - 10.6
  const lt=t-7.4;A.add(char);
  const x=6+lt*1.25;char.position.set(x,0,0);char.rotation.y=Math.PI/2;pose(1,x/1.25,t);
  spotA.position.set(x+.3,6.2,1.2);spotA.target.position.set(x,0,0);coneA.position.copy(spotA.position);coneA.lookAt(x,0,0);coneA.rotateX(-Math.PI/2);
  rimA.position.set(x-3,3,-1);rimA.target.position.set(x,1.2,0);driftDust(dustA,t);
  const views=[
    ()=>{camA.fov=30;camA.position.set(x+1.6,1.55,1.6);camA.lookAt(x+.1,1.25,0);}, // card hand / torso 3/4
    ()=>{camA.fov=28;camA.position.set(x+1.4+lt*.15,.22,2.6);camA.lookAt(x,.35,0);},   // feet, low angle
    ()=>{camA.fov=24;camA.position.set(x+2.4,1.7,.9);camA.lookAt(x,1.62,0);},          // head, front 3/4
  ];
  o2.fillStyle='#030806';o2.fillRect(0,0,W,H);
  const P=[{y0:90,y1:640,sl:70,t0:.1,dir:1},{y0:670,y1:1230,sl:-60,t0:.55,dir:-1},{y0:1260,y1:1830,sl:70,t0:1.0,dir:1}];
  const outp=eio(seg(lt,2.75,3.2));
  P.forEach((p,i)=>{const pin=eo(seg(lt,p.t0,p.t0+.55));if(pin<=0)return;
    views[i]();camA.updateProjectionMatrix();render3D(A,camA);
    const g=tmp[i].getContext('2d');g.clearRect(0,0,W,H);
    // crop centre of the render into the panel band
    const bandH=p.y1-p.y0+Math.abs(p.sl);const sy=(H-bandH)/2;
    g.drawImage(gl,0,sy,W,bandH,0,p.y0-Math.max(0,-p.sl),W,bandH);
    const dx=(1-pin)*W*1.05*p.dir+outp*W*1.1*(i%2?1:-1);
    o2.save();o2.translate(dx,0);o2.beginPath();
    o2.moveTo(50,p.y0+(p.sl>0?p.sl:0));o2.lineTo(W-50,p.y0+(p.sl<0?-p.sl:0));o2.lineTo(W-50,p.y1);o2.lineTo(50,p.y1-(p.sl>0?0:0));o2.closePath();
    o2.save();o2.clip();o2.globalAlpha=pin;o2.drawImage(tmp[i],0,0);o2.restore();
    o2.strokeStyle='rgba(212,150,98,.9)';o2.lineWidth=2;o2.stroke();o2.restore();});
  camA.fov=36;camA.updateProjectionMatrix();
  // label
  o2.save();o2.globalAlpha=eo(seg(lt,1.4,2.0))*(1-outp);o2.fillStyle=CREAM;o2.font='24px Mont';o2.letterSpacing='12px';o2.textAlign='center';
  o2.fillText('BUILDERS · BACKERS · BELIEVERS',W/2,1880);o2.restore();
  finish(t);}

function shotPortal(t){ // 10.6 - 14.6
  const lt=t-10.6;Cs.add(char);
  const walk=seg(lt,1.3,1.8),ws=eio(walk);
  const z=lt<1.3?0:-(lt-1.3-.25*(1-walk))*1.3*ws;
  char.position.set(0,0,z);char.rotation.y=Math.PI;pose(ws,Math.max(0,lt-1.3),t);
  const crane=eio(seg(lt,0,4));
  camC.position.set(lerp(.6,0,crane),lerp(1.2,2.4,crane),z+lerp(3.6,4.6,crane));camC.lookAt(0,lerp(1.4,2.2,crane),z-8);
  spotC.position.set(0,6.5,z+1);spotC.target.position.set(0,0,z);
  const pI=lerp(1.0,2.2,eio(seg(lt,1,4)));portalMat.color.setRGB(2.4*pI,1.5*pI,.8*pI);portalLight.intensity=9*pI;
  bloom.strength=lerp(.42,.9,seg(lt,2.5,4));
  driftDust(dustC,t);render3D(Cs,camC);o2.drawImage(gl,0,0);bloom.strength=.42;
  // flash into reveal
  const fl=seg(lt,3.6,4.0);o2.fillStyle=`rgba(255,226,190,${eio(fl)*.95})`;o2.fillRect(0,0,W,H);
  finish(t);}

function shotReveal(t){ // 14.6 - 23.5
  const lt=t-14.6;
  const r=eo(seg(lt,0,2.2));
  logoG.rotation.set(.08*(1-r),lerp(-1.1,0,r)+Math.sin(lt*.6)*.03*r,0);logoG.position.set(0,lerp(.8,1.42,r),0);
  const d=eo(seg(lt,1.4,3.0));dateG.position.set(0,lerp(-.5,-.3,d),0);dateG.rotation.x=lerp(.5,0,d);
  dateG.children.forEach((m,i)=>{m.visible=d>0.01;});
  line3d.scale.x=Math.max(.001,eio(seg(lt,1.2,2.4)));
  dateG.children.forEach(m=>{m.material.transparent=true;m.material.opacity=d;});
  line3d.material.transparent=false;
  camD.position.set(Math.sin(lt*.15)*.25,.45,lerp(8.6,7.9,eio(seg(lt,0,8.9))));camD.lookAt(0,.45,0);
  const sw=seg(lt,.6,3.6);sweep.position.set(lerp(-5,5,sw),3,4);sweep.target.position.set(0,.6,0);sweep.intensity=90*Math.sin(Math.PI*sw);
  driftDust(dustD,t);render3D(D,camD);o2.drawImage(gl,0,0);
  // white flash fade-in from previous shot
  o2.fillStyle=`rgba(255,226,190,${.95*(1-eo(seg(lt,0,.9)))})`;o2.fillRect(0,0,W,H);
  // presented by
  o2.save();o2.globalAlpha=eo(seg(lt,3.0,4.0));o2.textAlign='center';o2.fillStyle='rgba(239,230,210,.7)';o2.font='20px Mont';o2.letterSpacing='10px';
  o2.fillText('PRESENTED BY',W/2,1765);if(eicImg){const w=130,h=w*eicImg.height/eicImg.width;o2.drawImage(eicImg,W/2-w/2,1785,w,h);}o2.restore();
  finish(t,{wm:1-seg(lt,2.5,3.5)});
  if(t>=20.0&&t<20.2){o2.fillStyle='#000';o2.fillRect(0,0,W,H);}
  o2.fillStyle=`rgba(0,0,0,${eio(seg(t,22.0,23.4))})`;o2.fillRect(0,0,W,H);}

window.renderFrame=function(t){o2.setTransform(1,0,0,1,0,0);o2.globalAlpha=1;
  if(t<4.6)shotWalk(t);else if(t<7.4)shotCard(t);else if(t<10.6)shotPanels(t);else if(t<14.6)shotPortal(t);else shotReveal(t);
  return true;};

window.ready=(async()=>{
  await Promise.all(['40px Corm','italic 40px Corm','40px Cinzel','40px Mont','40px MontB'].map(f=>document.fonts.load(f)));
  eicImg=new Image();eicImg.src='assets/eic_logo.png';await eicImg.decode();
  {const ct=cardTexture();cardFront.material.map=ct;cardFront.material.emissiveMap=ct;cardFront.material.needsUpdate=true;}
  await loadChar();buildCorridor();buildPortal();await buildReveal();
  // warm up shaders in each scene
  [[A,camA],[B,camB],[Cs,camC],[D,camD]].forEach(([s,c])=>{s.add(char);renderer.compile(s,c);});
  return true;})();
