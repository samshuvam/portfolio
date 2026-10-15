import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAirliner } from './airliner';
import { observationTraffic } from './trafficSchedule';
import { sampleAirportFlight, TAXI_ROUTES, AIRPORT_METRES_PER_UNIT } from './airportMotion';
import { getWorld } from '../lib/world';
import { getState } from '../lib/store';

// A fixed observation deck until the visitor opts into exploring. The airport
// has its own clock; scrolling never changes an aircraft's speed or position.
export function createAirportScene(canvas,{onTraffic,onSelect,reducedMotion=false}={}) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,1400);
  const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer),environment=pmrem.fromScene(room,.025),env=environment.texture;
  room.dispose();
  scene.environment=env;
  const hemi=new THREE.HemisphereLight('#d4e8ed','#424c3b',1.8);scene.add(hemi);
  const sun=new THREE.DirectionalLight('#fff0d6',3);sun.position.set(-70,120,80);scene.add(sun);
  const mats=[],geos=new Set(),textures=[];
  const material=(color,roughness=.6,metalness=0)=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness});mats.push(m);return m;};
  const grass=material('#6b826a',.97),asphalt=material('#34434a',.95),apron=material('#9ca8a7',.88),pearl=material('#e1e5df',.4),copper=material('#d1d6c8',.25,.65),dark=material('#173f45',.28,.4),gold=material('#dabd77',.38,.6),yellow=material('#f1cf76'),white=material('#ecf0e8');
  const glass=material('#507f88',.13,.7);glass.emissive.set('#bdcfb8');glass.emissiveIntensity=.13;
  const boxGeo=new THREE.BoxGeometry(1,1,1),cylGeo=new THREE.CylinderGeometry(1,1,1,16),coneGeo=new THREE.ConeGeometry(1,1,10);[boxGeo,cylGeo,coneGeo].forEach(g=>geos.add(g));
  function mesh(geo,m,x,y,z,sx,sy,sz,parent=scene){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;}
  const box=(m,x,y,z,w,h,d,parent)=>mesh(boxGeo,m,x,y,z,w,h,d,parent);
  const cylinder=(m,x,y,z,r,h,parent)=>mesh(cylGeo,m,x,y,z,r,h,r,parent);
  box(grass,30,-.35,0,600,.6,480);box(apron,51,.08,37,134,.08,64);
  // Two independent runways: nearby arrivals, remote occasional departures.
  const blueLamp=material('#b9d9ed'),greenLamp=material('#c8e5da');for(const m of [blueLamp,greenLamp]){m.emissive.copy(m.color);m.emissiveIntensity=1;}
  function runway(z,length,width){box(asphalt,30,.08,z,length,.08,width);for(let x=-length/2+30;x<length/2+30;x+=8)box(white,x,.125,z,3.8,.006,.18);for(const side of [-1,1]){box(white,30,.125,z+side*(width/2-.4),length,.006,.1);for(let x=-length/2+30;x<length/2+30;x+=7){const bulb=side<0?blueLamp:greenLamp;box(bulb,x,.14,z+side*(width/2+.3),.13,.1,.13);}}for(const x of [-49,109])for(let i=-3;i<=3;i++)box(white,x,.125,z+i*.55,4.2,.006,.24);}
  runway(-14,190,6);runway(135,172,5);
  box(asphalt,44,.07,5,158,.1,3);box(yellow,44,.125,5,156,.006,.1);
  for(const x of [0,36,109]){box(asphalt,x,.07,-4,3,.1,19);box(yellow,x,.125,-4,.1,.006,19);}
  box(apron,145,.08,24,52,.08,47);
  box(asphalt,140,.07,5,40,.1,3);box(yellow,140,.125,5,40,.006,.1);
  for(const x of [132,150]){box(yellow,x,.17,25,.08,.015,14);box(yellow,x,.17,28,6,.015,.1);}
  function ribbon(points,width,y,m){
    const positions=[];
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
      const nx=-dz/len*width/2,nz=dx/len*width/2;
      positions.push(a.x+nx,y,a.z+nz,b.x+nx,y,b.z+nz,a.x-nx,y,a.z-nz,b.x+nx,y,b.z+nz,b.x-nx,y,b.z-nz,a.x-nx,y,a.z-nz);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));g.computeVertexNormals();geos.add(g);scene.add(new THREE.Mesh(g,m));
  }
  for(const points of TAXI_ROUTES){ribbon(points,3.5,.121,asphalt);ribbon(points,.10,.125,yellow);}
  // A grand glass concourse with two sweeping roof wings, rooftop gardens,
  // repetitive structural ribs and a separate arrival hall.
  box(dark,50,3.2,58,98,6.4,17);box(glass,50,3.5,49.42,96,5.8,.12);
  for(let x=3;x<=98;x+=3){box(pearl,x,3.3,49.25,.14,6.6,.25);box(pearl,x,3.3,66.5,.18,6.6,.25);}
  for(let x=0;x<=100;x+=2){const y=7.1+2.5*Math.sin(x/100*Math.PI);box(glass,x,6.9+(y-7)/2,49.42,1.94,Math.max(.1,y-6.8),.12);const roof=box(copper,x,y,58,2.16,.24,20);roof.rotation.z=Math.cos(x/100*Math.PI)*.085;}
  box(gold,50,7.65,48.5,100,.18,.24);box(glass,50,7.1,58,28,2.6,14);
  box(pearl,50,8.75,58,30,.22,15.5);box(grass,50,8.95,58,27,.12,13);
  for(let x=39;x<63;x+=4){cylinder(dark,x,9.1,59,.14,.65);mesh(coneGeo,grass,x,9.7,59,.8,1.2,.8);}
  // Jet bridges and passenger piers, each with a parked aircraft and stand.
  const parked=[];
  for(let i=0;i<5;i++){const x=9+i*21;box(glass,x,2.2,37,5,3,24);box(pearl,x,3.85,37,5.4,.24,24);for(let z=28;z<46;z+=3)box(pearl,x,2,z,.18,3.9,.18);
    const bridge=box(dark,x+2,1.5,23,8,1.1,1.3);bridge.rotation.y=.35;box(pearl,x+5.3,1.5,21.8,1.9,1.4,2);
    box(yellow,x+1,.17,16,.08,.015,9);box(yellow,x+1,.17,18,5,.015,.08);
    const plane=createAirliner({variant:i%2?'kalyani':undefined});plane.group.scale.setScalar(1.65);plane.group.position.set(x+1,.846,15);plane.group.rotation.y=-Math.PI/2;plane.setGear(1);scene.add(plane.group);parked.push(plane);
  }
  box(dark,-12,2.7,72,26,5.4,17);box(glass,-12,3,63.4,25,4.5,.1);box(pearl,-12,5.65,72,28,.3,20);
  // Sculpted control tower overlooking both runways.
  cylinder(pearl,115,8,54,2.0,16);cylinder(dark,115,16.5,54,5,3);cylinder(glass,115,17,54,5.2,2);cylinder(copper,115,18.7,54,5.8,.4);
  cylinder(pearl,115,20,54,.09,2.5);
  // A low satellite arrivals building beside the two remote stands.
  box(dark,147,2.2,44,40,4.4,13);box(glass,147,2.4,37.4,38,3.7,.12);
  box(pearl,147,4.55,44,43,.3,15);for(let x=129;x<167;x+=4)box(pearl,x,2.2,37.2,.16,4.4,.2);
  const beacon=material('#e7957d');beacon.emissive.set('#ff5932');beacon.emissiveIntensity=2;cylinder(beacon,115,21.35,54,.16,.2);
  // Ground transport has its own routes. Vehicles remain small at this scale.
  const vehicles=[];for(let i=0;i<9;i++){const g=new THREE.Group();box(i%3?pearl:yellow,0,.35,0,1.5,.55,.7,g);box(glass,-.2,.75,0,.8,.45,.66,g);for(const x of [-.48,.48])for(const z of [-.4,.4]){const wheel=cylinder(dark,x,.18,z,.18,.1,g);wheel.rotation.x=Math.PI/2;}scene.add(g);vehicles.push(g);}
  box(asphalt,50,.04,87,155,.07,9);box(white,50,.09,87,150,.015,.12);
  for(let i=0;i<30;i++){const x=-31+i*5;box(dark,x,.06,103,3,.09,20);box(white,x-1.4,.12,103,.07,.01,19);}
  for(let i=0;i<42;i++){const x=-44+i*4;const z=81+Math.sin(i*2.1)*3;cylinder(dark,x,.7,z,.12,1.4);mesh(coneGeo,grass,x,2,z,.65,2.1,.65);}
  // Signage is real geometry in the terminal, separate from the UI board.
  const signCanvas=document.createElement('canvas');signCanvas.width=1536;signCanvas.height=160;const sg=signCanvas.getContext('2d');sg.fillStyle='#14383b';sg.fillRect(0,0,1536,160);sg.fillStyle='#e9ecdb';sg.font='48px sans-serif';sg.textAlign='center';sg.fillText('SHUVAM INTERNATIONAL  /  OPEN DESTINATIONS',768,100);
  const signTex=new THREE.CanvasTexture(signCanvas);signTex.colorSpace=THREE.SRGBColorSpace;textures.push(signTex);const signMat=new THREE.MeshBasicMaterial({map:signTex});mats.push(signMat);const signGeo=new THREE.PlaneGeometry(42,4.38);geos.add(signGeo);const sign= new THREE.Mesh(signGeo,signMat);sign.position.set(50,5.2,49.1);sign.rotation.y=Math.PI;scene.add(sign);
  const moving=[createAirliner(),createAirliner({variant:'kalyani'})];moving.forEach(p=>{p.group.scale.setScalar(1.8);scene.add(p.group);});
  // Bake the architecture into material batches. Keep aircraft, vehicles and
  // beacon separate, so a large terminal costs only a few static draws.
  scene.updateMatrixWorld(true);const dynamic=new Set([...moving,...parked].map(p=>p.group).concat(vehicles));const batches=new Map(),remove=[];
  scene.traverse(o=>{if(!o.isMesh||o.material===beacon)return;let parent=o;while(parent){if(dynamic.has(parent))return;parent=parent.parent;}let batch=batches.get(o.material);if(!batch){batch=[];batches.set(o.material,batch);}const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);batch.push(g);remove.push(o);});
  remove.forEach(o=>o.removeFromParent());for(const [m,parts] of batches){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());geos.add(g);scene.add(new THREE.Mesh(g,m));}
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sc=shadowCanvas.getContext('2d'),gradient=sc.createRadialGradient(32,32,1,32,32,32);gradient.addColorStop(0,'#000000aa');gradient.addColorStop(.5,'#00000066');gradient.addColorStop(1,'#00000000');sc.fillStyle=gradient;sc.fillRect(0,0,64,64);
  const shadowTexture=new THREE.CanvasTexture(shadowCanvas);textures.push(shadowTexture);
  const shadowGeo=new THREE.PlaneGeometry(2,2);geos.add(shadowGeo);
  const shadows=[...moving,...parked].map(()=>{const m=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.25,depthWrite:false});mats.push(m);const s=new THREE.Mesh(shadowGeo,m);s.rotation.x=-Math.PI/2;s.scale.set(4.1,2.6,1);scene.add(s);return s;});
  const skyDay=new THREE.Color('#c1d5df'),skyNight=new THREE.Color('#132437');
  scene.background=new THREE.Color();scene.fog=new THREE.Fog(skyDay,270,730);
  let disposed=false,raf=0,last=0,time=0,active=false,paused=reducedMotion,night=0,trafficKey='',exploring=false,customView=false,transition=null,pointerDown=null;
  const controls=new OrbitControls(camera,canvas);controls.disconnect();controls.enabled=false;
  controls.target.set(44,0,28);controls.cursor.set(60,0,28);
  controls.minDistance=18;controls.maxDistance=360;controls.maxTargetRadius=145;
  controls.minPolarAngle=.13;controls.maxPolarAngle=1.35;controls.screenSpacePanning=false;
  controls.rotateSpeed=.6;controls.zoomSpeed=.75;controls.panSpeed=.7;
  camera.position.set(132,84,-156);controls.update();
  const presets={overview:[[132,84,-156],[44,0,28]],runway:[[-10,14,-52],[-22,.7,-14]],terminal:[[84,23,-8],[52,3,44]],tower:[[123,35,35],[42,0,3]]};
  function lighting(){const state=getState(),elev=state.themePref==='night'?-12:state.themePref==='day'?35:getWorld().sun.elevation;night=THREE.MathUtils.clamp((4-elev)/16,0,1);scene.background.lerpColors(skyDay,skyNight,night);scene.fog.color.copy(scene.background);sun.intensity=3-2.1*night;hemi.intensity=1.8-.75*night;scene.environmentIntensity=.8-.35*night;glass.emissiveIntensity=.12+.6*night;renderer.toneMappingExposure=1.1;}
  function groundShadow(s,plane,altitude=0,opacity=1){s.visible=plane.group.visible;s.position.set(plane.group.position.x,.135,plane.group.position.z);s.rotation.z=plane.group.rotation.y;s.material.opacity=Math.max(0,.4-altitude*.022)*(1-night*.45)*opacity;}
  function render(){if(disposed)return;lighting();const rows=[];
    moving.forEach((plane,i)=>{
      const f=observationTraffic(time,i),p=sampleAirportFlight(f);
      rows.push({...f.flight,status:f.status,visible:f.visible,speed:Math.round(p.speed*AIRPORT_METRES_PER_UNIT*1.94384),altitude:Math.round(p.altitude*AIRPORT_METRES_PER_UNIT*3.28084),slot:i});
      plane.group.visible=f.visible;plane.group.userData.call=f.flight.call;
      plane.group.position.set(p.x,p.y,p.z);plane.group.rotation.set(0,p.yaw,p.pitch);plane.setGear(p.gear);
      // A long stand dwell ends in a gentle turnaround dissolve, never mid-flight.
      const opacity=p.opacity??1;
      if(plane.opacity!==opacity){plane.opacity=opacity;plane.group.traverse(o=>{if(!o.isMesh||o.material.isShaderMaterial)return;const transparent=opacity<1;if(o.material.transparent!==transparent){o.material.transparent=transparent;o.material.needsUpdate=true;}o.material.opacity=opacity;});}
      plane.update(time+i,{night,landing:p.grounded?0:1});groundShadow(shadows[i],plane,p.altitude,opacity);
    });
    const key=rows.map(r=>r.call+r.status+Math.floor(time)).join('|');if(key!==trafficKey){trafficKey=key;onTraffic?.(rows);}
    parked.forEach((p,i)=>{p.update(time,{night,landing:0});groundShadow(shadows[i+moving.length],p);});
    // Service vehicles stay on their own side of the road, facing their travel.
    vehicles.forEach((v,i)=>{const direction=i%2?-1:1,t=(time*(i<5?.003:.006)+i*.13)%1;v.position.set(direction>0?-30+158*t:128-158*t,0,(i<5?9:87)+direction*1.3);v.rotation.y=direction>0?0:Math.PI;});
    beacon.emissiveIntensity=paused?1:(Math.sin(time*4)>0?2:.1);
    renderer.render(scene,camera);
  }
  function frame(now){raf=0;if(disposed)return;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;if(!paused)time+=dt;
    if(transition){transition.elapsed+=dt;const p=Math.min(1,transition.elapsed/.85),q=p*p*(3-2*p);camera.position.lerpVectors(transition.from,transition.to,q);controls.target.lerpVectors(transition.targetFrom,transition.targetTo,q);controls.update();if(p===1)transition=null;}
    render();if(active&&(!paused||transition))raf=requestAnimationFrame(frame);else last=0;
  }
  function refreshLoop(){cancelAnimationFrame(raf);raf=0;last=0;if(active&&(!paused||transition))raf=requestAnimationFrame(frame);else render();}
  const onControlChange=()=>render(),onControlStart=()=>{transition=null;customView=true;};
  controls.addEventListener('change',onControlChange);controls.addEventListener('start',onControlStart);
  const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();
  const down=e=>{pointerDown={x:e.clientX,y:e.clientY};};
  const up=e=>{if(!exploring||!pointerDown)return;const origin=pointerDown;pointerDown=null;if(Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>6)return;
    const rect=canvas.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(mouse,camera);
    const hit=raycaster.intersectObjects(moving.filter(p=>p.group.visible).map(p=>p.group),true)[0];if(!hit)return;
    let group=hit.object;while(group&&!group.userData.call)group=group.parent;if(group)onSelect?.(group.userData.call);
  };
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);
  const themeObserver=new MutationObserver(()=>{if(paused||!active)render();});themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-phase']});
  const ready=Promise.all([...moving,...parked].map(p=>p.ready)).then(()=>render());
  return {
    ready,
    resize(w,h){if(w<=0||h<=0)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<.8?58:43;camera.updateProjectionMatrix();render();},
    setActive(value){active=!!value;refreshLoop();},
    setPaused(value){paused=!!value;refreshLoop();},
    setExploring(value){if(exploring===!!value)return;exploring=!!value;controls.enabled=exploring;if(exploring){controls.connect(canvas);controls.listenToKeyEvents(canvas);}else{controls.disconnect();pointerDown=null;}render();},
    setPointer(x,y){if(exploring||customView||reducedMotion)return;camera.position.set(132+x*2,84+y*1.2,-156);camera.lookAt(controls.target);if(paused)render();},
    setView(name){const preset=presets[name]||presets.overview;customView=true;transition={elapsed:0,from:camera.position.clone(),to:new THREE.Vector3(...preset[0]),targetFrom:controls.target.clone(),targetTo:new THREE.Vector3(...preset[1])};if(reducedMotion){camera.position.copy(transition.to);controls.target.copy(transition.targetTo);transition=null;controls.update();}refreshLoop();},
    zoom(factor){transition=null;customView=true;const offset=camera.position.clone().sub(controls.target);offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(offset);controls.update();render();},
    dispose(){disposed=true;cancelAnimationFrame(raf);themeObserver.disconnect();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);controls.removeEventListener('change',onControlChange);controls.dispose();[...moving,...parked].forEach(p=>p.dispose());geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());environment.dispose();pmrem.dispose();renderer.dispose();},
  };
}
