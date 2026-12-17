import * as THREE from 'three';

const D=Math.PI/180;

/* ---------- geometry helpers ---------- */
const cylX=(r,len,seg=24)=>{const g=new THREE.CylinderGeometry(r,r,len,seg);g.rotateZ(Math.PI/2);return g;};
const msh=(geo,m)=>{const me=new THREE.Mesh(geo,m);me.castShadow=true;return me;};
function tubeBetween(p1,p2,r,mat,seg=8){
  const dir=new THREE.Vector3().subVectors(p2,p1);const len=dir.length();
  const me=msh(new THREE.CylinderGeometry(r,r,len,seg),mat);
  me.position.copy(p1).add(p2).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  return me;
}
function curveTube(pts,r,mat,seg=6){
  const curve=new THREE.CatmullRomCurve3(pts);
  return msh(new THREE.TubeGeometry(curve,24,r,seg,false),mat);
}
function springMat(sr,h,coils,tube,mat){
  const pts=[];const n=coils*12;
  for(let i=0;i<=n;i++){const a=i/n*coils*Math.PI*2;const y=-h/2+i/n*h;
    pts.push(new THREE.Vector3(Math.cos(a)*sr,y,Math.sin(a)*sr));}
  return curveTube(pts,tube,mat,5);
}
function hexBolt(r,h,mat){return msh(new THREE.CylinderGeometry(r,r,h,6),mat);}

/* ---------- engine builder ---------- */
export function buildEngine(cfg){
  const b=cfg.build;
  const root=new THREE.Group();
  const parts={},pickables=[],cutMats=[],glows=[];
  const cutPlane=new THREE.Plane(new THREE.Vector3(0,0,-1),1000);
  function M(c,o={}){const m=new THREE.MeshStandardMaterial({color:c,metalness:o.m??0.8,roughness:o.r??0.4,transparent:!!o.t,opacity:o.o??1});
    if(o.cut){m.clippingPlanes=[cutPlane];m.clipShadows=true;cutMats.push(m);}return m;}
  function addPart(uid,key,group,off){group.traverse(o=>{if(o.isMesh){o.userData.uid=uid;pickables.push(o);}});
    parts[uid]={key,group,off,t:0,target:0};root.add(group);return group;}
  const G=()=>new THREE.Group();

  const xs=b.cyls.map(c=>c.x);
  const xF=Math.min(...xs)-0.62, xR=Math.max(...xs)+0.62;
  const dirOf=bi=>{const be=b.bankA[bi];return new THREE.Vector3(0,Math.cos(be),Math.sin(be));};
  const type=cfg.type;

  /* ===== crankshaft ===== */
  const crankG=G();
  const shaftM=M(0x525b68,{m:0.9,r:0.32}), webM=M(0x3c444f,{m:0.85,r:0.45}),
        pinM=M(0x99a3b0,{m:0.92,r:0.25});
  const ux=[...new Set(xs)].sort((p,q)=>p-q);
  for(let k=0;k<ux.length-1;k++){
    const a=ux[k]+0.1,c=ux[k+1]-0.1;
    const j=msh(cylX(0.088,c-a),shaftM);j.position.set((a+c)/2,0,0);crankG.add(j);
  }
  const stubF=msh(cylX(0.088,xF-Math.min(...xs)+0.75),shaftM);
  stubF.position.set((xF-0.75+Math.min(...xs))/2,0,0);crankG.add(stubF);
  const stubR=msh(cylX(0.088,xR+0.14-Math.max(...xs)),shaftM);
  stubR.position.set((Math.max(...xs)+xR+0.14)/2,0,0);crankG.add(stubR);
  b.cyls.forEach(c=>{
    const wx=c.x+(b.bankA[c.b]? (c.b===0?-0.075:0.075):0);
    for(const s of[-0.07,0.07]){
      const web=msh(new THREE.BoxGeometry(0.085,0.54,0.19),webM);
      web.position.set(wx+s,Math.cos(c.a0)*0.2,Math.sin(c.a0)*0.2);web.rotation.x=c.a0;crankG.add(web);
      const cw=msh(new THREE.BoxGeometry(0.085,0.32,0.46),webM);
      cw.position.set(wx+s,-Math.cos(c.a0)*0.27,-Math.sin(c.a0)*0.27);cw.rotation.x=c.a0;crankG.add(cw);
    }
    const pin=msh(cylX(0.078,0.22,18),pinM);
    pin.position.set(wx,Math.cos(c.a0)*b.R,Math.sin(c.a0)*b.R);crankG.add(pin);
  });
  const fx=xR+0.28,px=xF-0.26;
  const flyG=G();
  const fly=msh(new THREE.CylinderGeometry(0.54,0.54,0.09,44),M(0x6b7684,{m:0.85,r:0.4}));
  fly.rotation.z=Math.PI/2;flyG.add(fly);
  const rim=msh(new THREE.TorusGeometry(0.52,0.045,8,48),M(0x8d97a6,{m:0.9,r:0.3}));
  rim.rotation.y=Math.PI/2;flyG.add(rim);
  flyG.position.set(fx,0,0);crankG.add(flyG);
  const pulG=G();
  const pul=msh(new THREE.CylinderGeometry(0.18,0.18,0.08,24),M(0x77828f,{m:0.85,r:0.4}));
  pul.rotation.z=Math.PI/2;pulG.add(pul);
  for(const yy of[-0.02,0.02]){const gr=msh(new THREE.TorusGeometry(0.185,0.012,6,24),M(0x2c333b,{m:0.5,r:0.7}));
    gr.rotation.y=Math.PI/2;pulG.add(gr);}
  pulG.position.set(px,0,0);crankG.add(pulG);
  const crankSprocket=msh(cylX(0.17,0.05,22),M(0x8d97a6,{m:0.9,r:0.3}));
  crankSprocket.position.set(xF,0,0);crankG.add(crankSprocket);
  addPart('crank','crank',crankG,new THREE.Vector3(0,-0.85,0));

  /* ===== banks (block, liners, head) ===== */
  const bankCyls=[[],[]];
  b.cyls.forEach((c,i)=>bankCyls[c.b].push({...c,i}));
  const cams=[],sprockets=[],valveSets=[];
  b.bankA.forEach((be,bi)=>{
    const bank=G();bank.rotation.x=be;root.add(bank);
    const cs=bankCyls[bi];if(!cs.length)return;
    const xmin=Math.min(...cs.map(c=>c.x))-0.42,xmax=Math.max(...cs.map(c=>c.x))+0.42;
    /* bank block */
    const bg=G();
    const blk=msh(new THREE.BoxGeometry(xmax-xmin,1.36,0.85),M(0x5f6b7d,{t:true,o:0.32,m:0.35,r:0.65,cut:1}));
    blk.position.set((xmin+xmax)/2,1.02,0);bg.add(blk);
    const skirt=msh(new THREE.BoxGeometry(xmax-xmin+0.1,0.55,0.9),M(0x4a5563,{t:true,o:0.4,m:0.4,r:0.6,cut:1}));
    skirt.position.set((xmin+xmax)/2,0.1,0);bg.add(skirt);
    addPart('block'+bi,'block',bg,new THREE.Vector3(0,0,0));
    /* liners */
    const lg=G();
    cs.forEach(c=>{
      const lin=msh(new THREE.CylinderGeometry(b.bore+0.03,b.bore+0.03,1.14,28,1,true),
        M(0xa8b8ca,{t:true,o:0.36,m:0.9,r:0.22,side:THREE.DoubleSide,cut:1}));
      lin.position.set(c.x,1.06,0);lg.add(lin);
    });
    addPart('liner'+bi,'liner',lg,new THREE.Vector3(0,0.55,0));
    /* head group */
    const hg=G();
    const hb=msh(new THREE.BoxGeometry(xmax-xmin,0.46,0.88),M(0x8b95a5,{t:true,o:0.55,m:0.5,r:0.55,cut:1}));
    hb.position.set((xmin+xmax)/2,1.85,0);hg.add(hb);
    const cov=msh(new THREE.BoxGeometry(xmax-xmin-0.3,0.2,0.62),M(0x99a3b3,{t:true,o:0.5,m:0.5,r:0.5,cut:1}));
    cov.position.set((xmin+xmax)/2,2.17,0);hg.add(cov);
    addPart('head'+bi,'head',hg,new THREE.Vector3(0,1.5,0));
    /* valves + springs + glow */
    const valves=[];
    cs.forEach(c=>{
      for(const[dx,dz,tp]of[[-0.1,-0.18,'in'],[0.1,0.18,'ex']]){
        const vg=G();
        const stem=msh(new THREE.CylinderGeometry(0.024,0.024,0.5,10),M(0xcdd6e0,{m:0.9,r:0.3}));
        stem.position.y=0.25;vg.add(stem);
        const disc=msh(new THREE.CylinderGeometry(0.088,0.07,0.04,16),M(tp==='in'?0x4da3ff:0xb3543e,{m:0.85,r:0.35}));
        disc.position.y=0.005;vg.add(disc);
        const ret=msh(new THREE.CylinderGeometry(0.055,0.055,0.03,12),M(0xaeb8c6,{m:0.8,r:0.4}));
        ret.position.y=0.47;vg.add(ret);
        const spr=springMat(0.052,0.3,5,0.011,M(0xaeb8c6,{m:0.7,r:0.5}));
        spr.position.y=0.3;vg.add(spr);
        vg.position.set(c.x+dx,1.72,dz);
        vg.userData={tp,baseY:1.72};hg.add(vg);valves.push(vg);
      }
      const glow=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,10),
        new THREE.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:0}));
      glow.position.set(c.x,2.0,0);hg.add(glow);glows[c.i]=glow;
      /* plug or injector */
      if(b.diesel){
        const ig=G();
        const body=msh(new THREE.CylinderGeometry(0.05,0.05,0.3,12),M(0x9aa5b3,{m:0.9,r:0.3}));
        body.position.y=0.15;ig.add(body);
        const hex=hexBolt(0.062,0.06,M(0xb9c2cd,{m:0.9,r:0.3}));hex.position.y=0.2;ig.add(hex);
        const nut=msh(new THREE.CylinderGeometry(0.035,0.035,0.12,10),M(0x8d97a6,{m:0.9,r:0.3}));
        nut.position.y=0.38;ig.add(nut);
        ig.position.set(c.x,2.08,0);ig.rotation.x=0.35;hg.add(ig);
        const line=curveTube([new THREE.Vector3(c.x+0.02,2.5,0),new THREE.Vector3(c.x+0.05,2.62,-0.05),
          new THREE.Vector3((xmin+xmax)/2,2.72,-0.12)],0.018,M(0x6d7889,{m:0.9,r:0.3}));
        hg.add(line);
      }else{
        const pg=G();
        const metal=msh(new THREE.CylinderGeometry(0.052,0.052,0.09,12),M(0xc0c8d4,{m:0.9,r:0.3}));
        metal.position.y=0.045;pg.add(metal);
        const hex=hexBolt(0.06,0.06,M(0xb9c2cd,{m:0.9,r:0.3}));hex.position.y=0.11;pg.add(hex);
        const cer=msh(new THREE.CylinderGeometry(0.036,0.036,0.17,10),M(0xe8e2d0,{m:0.1,r:0.6}));
        cer.position.y=0.22;pg.add(cer);
        for(let r=0;r<3;r++){const rb=msh(new THREE.TorusGeometry(0.037,0.006,6,14),M(0xd8d2c0,{m:0.1,r:0.6}));
          rb.rotation.x=Math.PI/2;rb.position.y=0.18+r*0.045;pg.add(rb);}
        const tip=msh(new THREE.CylinderGeometry(0.02,0.02,0.06,8),M(0xd0d8e2,{m:0.9,r:0.3}));
        tip.position.y=-0.02;pg.add(tip);
        pg.position.set(c.x,2.06,0);pg.rotation.x=0.28;hg.add(pg);
      }
    });
    valveSets.push(valves);
    /* camshaft + lobes + sprocket */
    const camG=G();
    const camX=(xmin+xmax)/2;
    const cam=msh(cylX(0.05,xmax-xmin+0.5,16),M(0x55606e,{m:0.85,r:0.35}));
    camG.add(cam);
    cs.forEach(c=>{
      for(const[dx,dz]of[[-0.1,-0.18],[0.1,0.18]]){
        const base=msh(new THREE.CylinderGeometry(0.075,0.075,0.09,18),M(0x6c7a8a,{m:0.8,r:0.35}));
        base.rotation.z=Math.PI/2;base.position.set(c.x+dx-camX,0,dz);camG.add(base);
        const nose=msh(new THREE.SphereGeometry(0.075,14,10),M(0x6c7a8a,{m:0.8,r:0.35}));
        nose.scale.set(0.55,1.15,1.05);nose.position.set(c.x+dx-camX,0.05,dz);camG.add(nose);
      }
    });
    camG.position.set(camX,2.42,0);hg.add(camG);
    cams.push(camG);
    const spr2=msh(cylX(0.24,0.05,28),M(0x8d97a6,{m:0.9,r:0.3}));
    spr2.position.set(xF-camX,0,0);camG.add(spr2);sprockets.push(spr2);
    /* intake + exhaust */
    const ig=G();
    const plen=msh(cylX(0.15,xmax-xmin+0.55,16),M(0x2f6fb3,{t:true,o:0.5,m:0.4,r:0.5}));
    plen.position.set((xmin+xmax)/2,1.95,-0.62);ig.add(plen);
    cs.forEach(c=>{
      const run=curveTube([new THREE.Vector3(c.x,1.95,-0.5),new THREE.Vector3(c.x,1.86,-0.3),
        new THREE.Vector3(c.x,1.78,-0.12)],0.055,M(0x2f6fb3,{t:true,o:0.5,m:0.4,r:0.5}));
      ig.add(run);
    });
    addPart('intake'+bi,'intake',ig,new THREE.Vector3(0,0,0));hg.add(ig);
    const eg=G();
    cs.forEach(c=>{
      const run=curveTube([new THREE.Vector3(c.x,1.78,0.14),new THREE.Vector3(c.x,1.6,0.42),
        new THREE.Vector3(c.x,1.34,0.56)],0.055,M(0x8a4034,{m:0.5,r:0.6}));
      eg.add(run);
    });
    const col=msh(cylX(0.09,xmax-xmin+0.4,14),M(0x7a3b30,{m:0.55,r:0.6}));
    col.position.set((xmin+xmax)/2,1.3,0.56);eg.add(col);
    addPart('exhaust'+bi,'exhaust',eg,new THREE.Vector3(0,0,0));hg.add(eg);
    /* chain drive (in bank frame) */
    const chG=G();
    const r1=0.19,r2=0.26,cy2=2.42;
    const dd=cy2,ca=Math.acos((r1-r2)/dd),sa=Math.asin(Math.sin(ca));
    const p1a=new THREE.Vector3(xF,r1*Math.cos(ca),r1*Math.sin(ca));
    const p1b=new THREE.Vector3(xF,r1*Math.cos(ca),-r1*Math.sin(ca));
    const p2a=new THREE.Vector3(xF,cy2+r2*Math.cos(ca),r2*Math.sin(ca));
    const p2b=new THREE.Vector3(xF,cy2+r2*Math.cos(ca),-r2*Math.sin(ca));
    chG.add(tubeBetween(p1a,p2a,0.022,M(0x39424d,{m:0.4,r:0.7})));
    chG.add(tubeBetween(p1b,p2b,0.022,M(0x39424d,{m:0.4,r:0.7})));
    const arc=(cyy,r,a0,a1)=>{
      const pts=[];const n=18;
      for(let i=0;i<=n;i++){const F=a0+(a1-a0)*i/n;pts.push(new THREE.Vector3(xF,cyy+Math.cos(F)*r,Math.sin(F)*r));}
      return curveTube(pts,0.022,M(0x39424d,{m:0.4,r:0.7}));
    };
    chG.add(arc(0,r1,ca,2*Math.PI-ca));
    chG.add(arc(cy2,r2,-ca,ca));
    addPart('chain'+bi,'chain',chG,new THREE.Vector3(0,0,0));bank.add(chG);
  });

  /* ===== pistons ===== */
  const pisG=G();const pis=[];
  b.cyls.forEach(c=>{
    const pg=G();const be=b.bankA[c.b];
    const pm=M(0xd9dde3,{m:0.8,r:0.35}),pm2=M(0xc4cad2,{m:0.8,r:0.4});
    const crown=msh(new THREE.CylinderGeometry(b.bore-0.005,b.bore-0.005,0.24,30),pm);
    crown.position.y=0.1;pg.add(crown);
    if(b.diesel){const bowl=msh(new THREE.CylinderGeometry(0.14,0.14,0.03,20),M(0x4a4f58,{m:0.6,r:0.6}));
      bowl.position.y=0.225;pg.add(bowl);}
    else{const dome=msh(new THREE.SphereGeometry(b.bore-0.01,24,12,0,Math.PI*2,0,Math.PI/2),pm);
      dome.scale.y=0.18;dome.position.y=0.215;pg.add(dome);}
    for(let r=0;r<3;r++){const ring=msh(new THREE.TorusGeometry(b.bore+0.006,0.011,8,36),M(0x2e3540,{m:0.6,r:0.6}));
      ring.rotation.x=Math.PI/2;ring.position.y=0.16-r*0.055;pg.add(ring);}
    const skirt=msh(new THREE.CylinderGeometry(b.bore-0.01,b.bore-0.02,0.2,30),pm2);
    skirt.position.y=-0.1;pg.add(skirt);
    const pin=msh(cylX(0.048,0.52,12),M(0x9aa5b3,{m:0.9,r:0.25}));pg.add(pin);
    pis.push({g:pg,c});
    pisG.add(pg);
  });
  addPart('piston','piston',pisG,new THREE.Vector3(0,0,0));

  /* ===== rods ===== */
  const rodG=G();const rods=[];
  b.cyls.forEach(c=>{
    const rg=G();
    const rm=M(0x8791a0,{m:0.8,r:0.35}),rm2=M(0x9aa5b3,{m:0.9,r:0.3});
    const beam=msh(new THREE.BoxGeometry(0.075,0.88,0.1),rm);rg.add(beam);
    const beam2=msh(new THREE.BoxGeometry(0.11,0.8,0.045),rm);rg.add(beam2);
    const cap=msh(new THREE.CylinderGeometry(0.15,0.15,0.1,22),rm2);
    cap.rotation.z=Math.PI/2;cap.position.y=-0.5;rg.add(cap);
    const big=msh(new THREE.TorusGeometry(0.132,0.045,10,26),rm2);
    big.rotation.y=Math.PI/2;big.position.y=-0.5;rg.add(big);
    const small=msh(new THREE.TorusGeometry(0.078,0.032,10,20),rm2);
    small.rotation.y=Math.PI/2;small.position.y=0.5;rg.add(small);
    for(const s of[-0.11,0.11]){const bolt=hexBolt(0.028,0.05,rm2);bolt.rotation.z=Math.PI/2;bolt.position.set(s*0.8,-0.56,0);rg.add(bolt);}
    rods.push({g:rg,c});rodG.add(rg);
  });
  addPart('rod','rod',rodG,new THREE.Vector3(0,0,0));

  /* ===== oil pan ===== */
  {
    const pg=G();
    const halfZ=type==='v'?0.62:(type==='boxer'?0.5:0.44);
    const pan=msh(new THREE.BoxGeometry(xR-xF+0.5,0.62,halfZ*2),M(0x3a424e,{t:true,o:0.7,m:0.6,r:0.5,cut:1}));
    pan.position.set((xF+xR)/2,-0.28,0);pg.add(pan);
    const oil=msh(new THREE.BoxGeometry(xR-xF+0.3,0.26,halfZ*2-0.16),M(0x8a6d1e,{m:0.2,r:0.8,t:true,o:0.85}));
    oil.position.set((xF+xR)/2,-0.42,0);pg.add(oil);
    const pick=curveTube([new THREE.Vector3((xF+xR)/2+0.4,-0.4,0),new THREE.Vector3((xF+xR)/2+0.2,-0.15,0),
      new THREE.Vector3((xF+xR)/2-0.3,0.05,0)],0.03,M(0x9aa5b3,{m:0.9,r:0.3}));
    pg.add(pick);
    addPart('pan','pan',pg,new THREE.Vector3(0,-1.25,0));
  }

  /* ===== turbo (diesel) ===== */
  let turbo=null;
  if(b.turbo){
    const tg=G();
    const hot=M(0x9c4a3a,{m:0.6,r:0.5}),cold=M(0x4a6b8a,{m:0.6,r:0.5});
    const tH=msh(new THREE.TorusGeometry(0.2,0.11,12,24),hot);
    tH.scale.set(1,1,0.75);tg.add(tH);
    const cH=msh(new THREE.TorusGeometry(0.2,0.11,12,24),cold);
    cH.scale.set(1,1,0.75);cH.position.z=-0.34;tg.add(cH);
    const cart=msh(cylX(0.09,0.36,14),M(0x8d97a6,{m:0.9,r:0.3}));tg.add(cart);
    const inlet=msh(cylX(0.1,0.5,14),cold);inlet.position.set(0.3,0.05,0);tg.add(inlet);
    const out=msh(cylX(0.11,0.5,14),hot);out.position.set(-0.3,0.05,0);tg.add(out);
    tg.position.set(xR+0.35,1.15,0.75);
    addPart('turbo','turbo',tg,new THREE.Vector3(0.55,-0.15,0.55));
    turbo=tg;
  }

  /* ===== labels ===== */
  const labelGroup=G();root.add(labelGroup);
  const labelDefs=type==='inline'?[
    ['block','Блок цилиндров',[0,1.0,0.55]],['head','Головка блока',[0,2.05,0.6]],
    ['piston','Поршень',[xs[0],1.45,0.4]],['crank','Коленвал',[0.6,-0.05,0.5]],
    ['crank','Маховик',[fx,0.68,0]],['cam','Распредвал',[xs[2],2.6,0.3]],
    ['pan','Поддон',[0,-0.55,0.5]],['rod','Шатун',[xs[3]-0.3,0.75,0.4]],
    ['chain','Привод ГРМ',[xF-0.05,1.25,0]],['plug',b.diesel?'Форсунка':'Свеча',[xs[1],2.55,0]]
  ]:type==='v'?[
    ['block','Блок цилиндров',[0,0.8,0.5]],['head','Головка блока',[xs[0],1.9*Math.cos(30*D)+0.15,1.9*Math.sin(30*D)]],
    ['piston','Поршень',[xs[0],1.25,0.65]],['crank','Коленвал',[0.5,0,0.55]],
    ['cam','Распредвал',[xs[0],2.6*Math.cos(30*D),2.6*Math.sin(30*D)]],
    ['pan','Поддон',[0,-0.55,0.5]],['chain','Привод ГРМ',[xF-0.05,1.25,0.15]]
  ]:[
    ['block','Блок цилиндров',[0,0.35,0.8]],['head','Головка блока',[xs[0],0.3,2.15]],
    ['piston','Поршень',[xs[0],0,1.45]],['crank','Коленвал',[0.5,0.05,0.5]],
    ['cam','Распредвал',[xs[1],-0.3,2.5]],['pan','Поддон',[0,-0.55,0]],
    ['chain','Привод ГРМ',[xF-0.05,0,1.6]]
  ];
  if(b.turbo)labelDefs.push(['turbo','Турбо',[xR+0.35,1.7,0.75]]);
  const byValve=new Map();
  valveSets.forEach((vs,bi)=>{vs.forEach((vg,k)=>{const cy=bankCyls[bi][Math.floor(k/2)];byValve.set(vg,cy?cy.i:0);});});
  return {root,parts,pickables,cutMats,cutPlane,glows,labels:labelDefs,labelGroup,cams,sprockets,valveSets,byValve,
    pis,rods,b,cfg,dirOf,fx,px,crankG,flyG,pulG,
    strokes(th){return b.cyls.map(c=>{let p=(th+c.a0-b.bankA[c.b])%(Math.PI*4);if(p<0)p+=Math.PI*4;return Math.min(3,Math.floor(p/Math.PI));});}
  };
}

/* ---------- per-frame kinematics ---------- */
export function updateEngine(E,th,dt){
  const b=E.b,tP=E.parts.piston.t,tR=E.parts.rod.t,tC=E.parts.crank.t;
  const tH=Math.max(E.parts.head0?E.parts.head0.t:0,E.parts.head1?E.parts.head1.t:0);
  E.crankG.rotation.x=th;
  E.crankG.position.y=-0.85*tC;
  E.flyG.position.x=E.fx+1.25*tC;
  E.pulG.position.x=E.px-1.05*tC;
  const R=b.R,L=b.L;
  b.cyls.forEach((c,i)=>{
    const be=b.bankA[c.b],d=E.dirOf(c.b);
    let ps=th+c.a0-be;const psi=((ps%(Math.PI*4))+Math.PI*4)%(Math.PI*4);
    const pd=R*Math.cos(ps)+Math.sqrt(L*L-R*R*Math.sin(ps)*Math.sin(ps));
    const pg=E.pis[i].g;
    pg.position.set(c.x,0,0).addScaledVector(d,pd+1.05*tP);
    const cy=R*Math.cos(th+c.a0),cz=R*Math.sin(th+c.a0);
    const ey=cy-0.85*tC+d.y*0.55*tR,ez=cz+d.z*0.55*tR;
    const py=pg.position.y,pz=pg.position.z;
    const dy=py-ey,dz=pz-ez;
    const rg=E.rods[i].g;
    rg.position.set(c.x,ey+dy/2,ez+dz/2);
    rg.rotation.x=Math.atan2(dz,dy);
  });
  if(tH<0.05){
    E.cams.forEach(camG=>{camG.rotation.x=th/2;});
    E.valveSets.forEach((valves,bi)=>{
      const be=b.bankA[bi];
      valves.forEach(vg=>{
        const c=E.byValve.get(vg);if(c===undefined)return;
        let ps=th+c.a0-be;const psi=((ps%(Math.PI*4))+Math.PI*4)%(Math.PI*4);
        const liftIn=Math.max(0,Math.sin(psi))*0.09;
        const liftEx=psi>Math.PI*3?Math.max(0,Math.sin(psi-Math.PI*3))*0.09:0;
        vg.position.y=vg.userData.baseY-(vg.userData.tp==='in'?liftIn:liftEx);
      });
    });
    E.glows.forEach((gl,i)=>{
      if(!gl)return;
      const c=b.cyls[i];const ps=th+c.a0-b.bankA[c.b];
      const p2=((ps%(Math.PI*4))+Math.PI*4)%(Math.PI*4);
      gl.material.opacity=Math.abs(p2-Math.PI*2)<0.2*Math.PI?0.95:0;
    });
  }else{E.glows.forEach(g=>{if(g)g.material.opacity=0;});}
  /* static part explode */
  for(const uid in E.parts){
    if(uid==='piston'||uid==='rod'||uid==='crank')continue;
    const p=E.parts[uid];
    p.group.position.set(p.off.x*p.t,p.off.y*p.t,p.off.z*p.t);
  }
  /* labels follow nothing (static) */
}
