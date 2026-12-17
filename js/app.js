import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { I,PARTS,LESSONS,GLOSSARY,ENGINES,ICONS } from './data.js';
import { buildEngine,updateEngine } from './engines.js';

const $=s=>document.querySelector(s);
let lang='ru';
const t=k=>{const v=I[lang][k];return typeof v==='function'?v:v;};
const SCOL=['#4cc3ff','#a78bfa','#ff8a3d','#8fa3bd'];

/* ===== renderer / scene ===== */
const canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.localClippingEnabled=true;

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0a0f16);
scene.fog=new THREE.Fog(0x0a0f16,14,30);
const camera=new THREE.PerspectiveCamera(40,1,0.1,120);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;controls.dampingFactor=0.08;
controls.maxDistance=18;controls.minDistance=2.4;

const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;

scene.add(new THREE.HemisphereLight(0xbfd4ee,0x10151d,0.55));
const key=new THREE.DirectionalLight(0xfff2df,2.1);
key.position.set(6,9,5);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
key.shadow.camera.left=-6;key.shadow.camera.right=6;
key.shadow.camera.top=6;key.shadow.camera.bottom=-6;
key.shadow.camera.far=30;key.shadow.bias=-0.0004;
scene.add(key);
const rim=new THREE.DirectionalLight(0x6ea8ff,0.9);rim.position.set(-7,3,-6);scene.add(rim);

const ground=new THREE.Mesh(new THREE.CircleGeometry(6.5,64),
  new THREE.MeshStandardMaterial({color:0x0c121b,metalness:0.1,roughness:0.95}));
ground.rotation.x=-Math.PI/2;ground.position.y=-0.88;ground.receiveShadow=true;scene.add(ground);
const grid=new THREE.PolarGridHelper(6.4,12,6,64,0x24344a,0x18222f);
grid.position.y=-0.87;scene.add(grid);

/* ===== state ===== */
let E=null,theta=0,running=false,speedFactor=1,selected=null,hovered=null;
let stepMode=false,stepIdx=0,cutOn=false;

function disposeEngine(){
  if(!E)return;
  E.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material.map)o.material.map.dispose();o.material.dispose();}});
  scene.remove(E.root);E=null;
}
function loadEngine(cfg){
  disposeEngine();theta=0;running=false;selected=null;hovered=null;
  E=buildEngine(cfg);
  E.root.position.y=1.05;
  scene.add(E.root);
  /* labels */
  E.labelGroup.clear();
  E.labels.forEach(([uid,txt,pos])=>{
    const c=document.createElement('canvas');c.width=256;c.height=64;
    const x=c.getContext('2d');
    x.fillStyle='rgba(10,16,24,0.88)';x.beginPath();x.roundRect(2,2,252,58,14);x.fill();
    x.strokeStyle='#ff8a3d';x.lineWidth=2;x.stroke();
    x.fillStyle='#f1f5fa';x.font='600 25px Inter, Arial';x.textAlign='center';x.textBaseline='middle';
    x.fillText(txt,128,34);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));
    sp.scale.set(1.15,0.29,1);sp.position.set(...pos);sp.visible=labelsOn;E.labelGroup.add(sp);
  });
  E.cutPlane.constant=cutOn?0.5:1000;
  /* camera */
  const d=cfg.cam.dist;
  camera.position.set(d*0.55,d*0.5,d*0.95);
  controls.target.set(0,cfg.cam.y,0);
  updateRunBtn();
  $('#explode').value=0;
  exitStep();
}
let labelsOn=false;

/* ===== landing ===== */
function renderCards(){
  const box=$('#engineCards');box.innerHTML='';
  ENGINES.forEach(e=>{
    const card=document.createElement('div');card.className='ecard';
    card.innerHTML=`<div class="ic">${ICONS[e.icon]}</div>
      <h3>${e.name[lang]}</h3>
      <div class="arname">${e.name[lang==='ru'?'ar':'ru']}</div>
      <div class="chips">${e.chips[lang].map(c=>`<span>${c}</span>`).join('')}</div>
      <span class="open">${t('open')}</span>`;
    card.addEventListener('click',()=>openEngine(e));
    box.appendChild(card);
  });
}
function openEngine(e){
  $('#landing').classList.add('hidden');
  $('#viewer').classList.remove('hidden');
  $('#eName').textContent=e.name[lang];
  $('#eSpec').textContent=e.chips[lang].join(' · ');
  $('#loader').classList.remove('hidden');
  setTimeout(()=>{
    loadEngine(e);
    resize();
    $('#loader').classList.add('hidden');
    renderLessons();
  },60);
}
$('#btnBack').addEventListener('click',()=>{
  $('#viewer').classList.add('hidden');
  $('#landing').classList.remove('hidden');
  disposeEngine();
});

/* ===== lessons / glossary / info ===== */
function renderLessons(){
  const box=$('#lessonList');box.innerHTML='';
  const eng=ENGINES.find(e=>$('#eName').textContent===e.name[lang])||null;
  LESSONS.forEach((ls,i)=>{
    const d=ls[lang];
    const div=document.createElement('div');div.className='lesson';
    const b=document.createElement('button');
    b.innerHTML='<span class="n">'+(i+1)+'.</span>'+d.title;
    const body=document.createElement('div');body.className='body';
    let paras=d.body.slice();
    if(ls.note&&eng)paras=[eng.note[lang],...paras];
    body.innerHTML=paras.map(p=>'<p>'+p+'</p>').join('');
    b.addEventListener('click',()=>{
      const open=div.classList.contains('open');
      document.querySelectorAll('.lesson').forEach(x=>x.classList.remove('open'));
      if(!open){div.classList.add('open');if(ls.focus.length)highlightFocus(ls.focus);}
    });
    div.appendChild(b);div.appendChild(body);box.appendChild(div);
  });
}
function highlightFocus(ids){
  ids.forEach(id=>{for(const uid in E.parts){if(E.parts[uid].key===id)setEm(uid,0x5a3c10);}});
  setTimeout(()=>{for(const uid in E.parts)setEm(uid,uid===selected?0x7a4a10:0);},1800);
}
function renderGlossary(){
  const tbl=$('#glTable');tbl.innerHTML='';
  GLOSSARY.forEach(([ru,ar])=>{
    const tr=document.createElement('tr');
    tr.innerHTML=lang==='ru'?'<td>'+ru+'</td><td>'+ar+'</td>':'<td>'+ar+'</td><td>'+ru+'</td>';
    tbl.appendChild(tr);
  });
}
function setEm(uid,hex){
  E.pickables.forEach(m=>{if(m.userData.uid===uid&&m.material.emissive)m.material.emissive.setHex(hex);});
}
function showPart(uid){
  const p=E.parts[uid],pd=PARTS[p.key];if(!pd)return;
  $('#partCard').innerHTML='<div class="pname">'+t('partName')(pd)+'</div>'+
    '<div class="pname-ar">'+t('partAlt')(pd)+'</div>'+
    '<div class="desc"><b>'+t('desc')+'</b> '+t('partDesc')(pd)+
    '<span class="alt">'+t('partDescAlt')(pd)+'</span></div>';
}

/* ===== picking ===== */
const rayc=new THREE.Raycaster(),ptr=new THREE.Vector2();
function pickPart(){
  const hits=rayc.intersectObjects(E.root.children,true).filter(h=>h.object.userData.uid&&h.object.visible);
  if(!hits.length)return null;
  const first=hits[0];
  if(first.object.userData.uid.startsWith('block')||first.object.userData.uid.startsWith('liner')){
    const alt=hits.find(h=>!h.object.userData.uid.startsWith('block')&&!h.object.userData.uid.startsWith('liner')&&h.distance<first.distance+0.35);
    if(alt)return alt.object.userData.uid;
  }
  return first.object.userData.uid;
}
let downPos=null;
canvas.addEventListener('pointerdown',e=>{downPos=[e.clientX,e.clientY];});
canvas.addEventListener('pointerup',e=>{
  if(!downPos||!E)return;
  const dx=e.clientX-downPos[0],dy=e.clientY-downPos[1];
  if(dx*dx+dy*dy<25){
    setRay(e);const uid=pickPart();if(uid)selectPart(uid);
  }
  downPos=null;
});
canvas.addEventListener('pointermove',e=>{
  if(!E)return;
  setRay(e);
  const uid=pickPart(),tip=$('#tip');
  if(uid){
    const pd=PARTS[E.parts[uid].key];
    tip.style.display='block';
    const r=canvas.getBoundingClientRect();
    tip.style.left=(e.clientX-r.left+14)+'px';tip.style.top=(e.clientY-r.top+10)+'px';
    tip.innerHTML=pd.ru+'<div class="ar">'+pd.ar+'</div>';
    if(hovered&&hovered!==uid&&hovered!==selected)setEm(hovered,0);
    if(uid!==selected)setEm(uid,0x2a2f4a);
    hovered=uid;
  }else{
    tip.style.display='none';
    if(hovered&&hovered!==selected)setEm(hovered,0);
    hovered=null;
  }
});
function setRay(e){
  const r=canvas.getBoundingClientRect();
  ptr.x=((e.clientX-r.left)/r.width)*2-1;ptr.y=-((e.clientY-r.top)/r.height)*2+1;
  rayc.setFromCamera(ptr,camera);
}
function selectPart(uid){
  if(selected&&selected!==uid)setEm(selected,0);
  selected=uid;setEm(uid,0x7a4a10);showPart(uid);
}

/* ===== controls ===== */
function setAllTargets(v){for(const uid in E.parts)E.parts[uid].target=v;}
function exitStep(){stepMode=false;$('#btnNext').style.display='none';$('#stepLbl').textContent='';}
$('#explode').addEventListener('input',e=>{
  if(!E)return;exitStep();
  const v=+e.target.value/100;setAllTargets(v);
  if(v>0.05&&running){running=false;updateRunBtn();}
});
function updateRunBtn(){const b=$('#btnRun');b.textContent=running?t('stop'):t('run');b.classList.toggle('on',running);}
$('#btnRun').addEventListener('click',()=>{
  if(!E)return;
  if(E.parts.piston.t>0.05||E.parts.head0.t>0.05){setAllTargets(0);$('#explode').value=0;exitStep();}
  running=!running;updateRunBtn();
});
$('#speed').addEventListener('input',e=>{speedFactor=+e.target.value/60;});
$('#btnCut').addEventListener('click',()=>{
  if(!E)return;cutOn=!cutOn;E.cutPlane.constant=cutOn?0.5:1000;
  $('#btnCut').classList.toggle('on',cutOn);
});
$('#btnLabels').addEventListener('click',()=>{
  if(!E)return;labelsOn=!labelsOn;E.labelGroup.visible=labelsOn;
  $('#btnLabels').classList.toggle('on',labelsOn);
});
$('#btnAuto').addEventListener('click',()=>{
  controls.autoRotate=!controls.autoRotate;controls.autoRotateSpeed=1.1;
  $('#btnAuto').classList.toggle('on',controls.autoRotate);
});
$('#btnReset').addEventListener('click',()=>{
  const d=ENGINES.find(e=>$('#eName').textContent===e.name[lang])?.cam.dist||6.5;
  camera.position.set(d*0.55,d*0.5,d*0.95);
  controls.target.set(0,ENGINES.find(e=>$('#eName').textContent===e.name[lang])?.cam.y||1.4,0);
});
const STEP_KEYS={crank:0,rod:1,piston:2,liner:3,head:4,pan:5,turbo:6};
function stepOrder(){
  const o=['crank','rod','piston'];
  for(const uid in E.parts)if(uid.startsWith('liner'))o.push(uid);
  for(const uid in E.parts)if(uid.startsWith('head'))o.push(uid);
  o.push('pan');if(E.parts.turbo)o.push('turbo');
  return o;
}
$('#btnStep').addEventListener('click',()=>{
  if(!E)return;
  setAllTargets(1);$('#explode').value=100;running=false;updateRunBtn();
  stepMode=true;stepIdx=0;$('#btnNext').style.display='';
  $('#stepLbl').textContent=t('stepStart');
});
$('#btnNext').addEventListener('click',()=>{
  if(!stepMode||!E)return;
  const order=stepOrder();
  if(stepIdx<order.length){
    const uid=order[stepIdx];
    E.parts[uid].target=0;
    const key=E.parts[uid].key;
    const li=STEP_KEYS[key]!==undefined?STEP_KEYS[key]:3;
    $('#stepLbl').textContent=t('stepN')(stepIdx+1,order.length,t('steps')[li]||key);
    stepIdx++;
  }else $('#stepLbl').textContent=t('stepDone');
});

/* ===== HUD ===== */
function renderLegend(){$('#legend').innerHTML=t('legend');}
function renderHud(){
  if(!E){$('#hud').innerHTML='';return;}
  const st=E.strokes(theta);
  const cfg=E.cfg;
  let dots='';
  st.forEach((s,i)=>{dots+='<div class="dot" style="background:'+SCOL[s]+'">'+(i+1)+'</div>';});
  $('#hud').innerHTML=
    '<div class="sname" style="color:'+SCOL[st[0]]+'">'+t('strokeOf')(t('strokes')[st[0]])+'</div>'+
    '<div class="fire">'+t('fire')(cfg.build.fire)+'</div>'+
    '<div class="dots">'+dots+'</div>';
}

/* ===== language ===== */
function applyStatic(){
  document.querySelectorAll('[data-i]').forEach(el=>{
    const k=el.getAttribute('data-i');const v=t(k);
    if(typeof v==='string')el.textContent=v;
  });
}
function setLang(l){
  lang=l;document.body.classList.toggle('ar',l==='ar');
  $('#lgRu').classList.toggle('on',l==='ru');$('#lgAr').classList.toggle('on',l==='ar');
  $('#lgRu2').classList.toggle('on',l==='ru');$('#lgAr2').classList.toggle('on',l==='ar');
  applyStatic();renderCards();renderGlossary();renderLegend();
  if(E&&$('#viewer')&&!$('#viewer').classList.contains('hidden')){
    renderLessons();updateRunBtn();
    const e=ENGINES.find(x=>x.id===E.cfg.id);
    $('#eName').textContent=e.name[lang];$('#eSpec').textContent=e.chips[lang].join(' · ');
    if(selected)showPart(selected);
  }
}
$('#lgRu').addEventListener('click',()=>setLang('ru'));
$('#lgAr').addEventListener('click',()=>setLang('ar'));
$('#lgRu2').addEventListener('click',()=>setLang('ru'));
$('#lgAr2').addEventListener('click',()=>setLang('ar'));

/* ===== resize & loop ===== */
function resize(){
  const st=$('#stage');if(!st.clientWidth)return;
  renderer.setSize(st.clientWidth,st.clientHeight,false);
  camera.aspect=st.clientWidth/st.clientHeight;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);

const clock=new THREE.Clock();
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),0.05);
  if(E){
    for(const uid in E.parts){const p=E.parts[uid];p.t+=(p.target-p.t)*Math.min(1,dt*4);if(Math.abs(p.target-p.t)<0.004)p.t=p.target;}
    const headT=Math.max(E.parts.head0?E.parts.head0.t:0,E.parts.head1?E.parts.head1.t:0);
    if(running&&E.parts.piston.t<0.05&&headT<0.05)theta+=dt*4.2*speedFactor;
    updateEngine(E,theta,dt);
    renderHud();
  }
  controls.update();
  renderer.render(scene,camera);
}
setLang('ru');
resize();tick();
