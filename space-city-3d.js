/* LOVE RECORD · SPACE CITY 3D renderer
 * Visual-layer replacement for SPACE CITY only. Uses the Three.js build already loaded by index.html.
 * Simulation, contacts, relationships, time, events and IndexedDB storage remain in space-city-v1.js.
 */
(()=>{
  'use strict';
  if(window.__LR_SPACE_CITY_3D__)return;
  window.__LR_SPACE_CITY_3D__=true;
  const THREE=window.THREE;
  const $=id=>document.getElementById(id);
  if(!THREE){console.error('[SPACE CITY 3D] Three.js is not available.');return;}
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
  const safeColor=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):fallback;
  const hash=s=>{let h=2166136261;for(const c of String(s||'')){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
  const mat=(color,roughness=.82,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const disposeTree=root=>{if(!root)return;root.traverse(o=>{if(o.geometry)o.geometry.dispose?.();if(o.material){const list=Array.isArray(o.material)?o.material:[o.material];list.forEach(m=>{if(m.map)m.map.dispose?.();m.dispose?.()})}})};
  class SpaceCityRenderer{
    constructor(){this.mode='';this.container=null;this.scene=null;this.camera=null;this.renderer=null;this.root=null;this.worldKey='';this.objects=new Map();this.residents=new Map();this.furniture=new Map();this.pointerMap=new Map();this.spherical={radius:22,theta:Math.PI*.25,phi:Math.PI*.31};this.target=new THREE.Vector3(0,0,0);this.raf=0;this.resizeObserver=null;this.lastTime=0;this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.callbacks={};this.weatherGroup=null;this.weatherPoints=null;this.groundSurface=null;this.weatherKind='';this.paused=false;this.dayLight=null;this.ambient=null;this.clockSprite=null;this.disposed=false;this._touchDistance=0;this._dragged=false;this._downPoint=null;}
    mount(container,mode){
      if(!container)return false;
      if(this.container===container&&this.mode===mode&&this.renderer)return true;
      this.dispose();this.disposed=false;this.container=container;this.mode=mode;
      container.classList.add('sc3d-host');
      const wrap=document.createElement('div');wrap.className='sc3d-viewport';wrap.dataset.sc3dMode=mode;container.appendChild(wrap);this.wrap=wrap;
      this.scene=new THREE.Scene();this.scene.background=new THREE.Color(mode==='city'?0xddebe0:0xe9e0d4);this.scene.fog=new THREE.Fog(mode==='city'?0xddebe0:0xe9e0d4,24,52);
      this.camera=new THREE.PerspectiveCamera(50,1,.1,120);this.setCamera(mode==='city'?24:18,Math.PI*.25,.92);
      try{this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});}catch(e){console.error('[SPACE CITY 3D] WebGL init failed',e);wrap.innerHTML='<div class="sc3d-fallback">当前浏览器暂时无法启动 3D 场景，请检查 WebGL 或浏览器硬件加速设置。</div>';return false;}
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));this.renderer.setSize(Math.max(1,wrap.clientWidth),Math.max(1,wrap.clientHeight),false);
      this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
      if('outputColorSpace'in this.renderer)this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
      this.renderer.domElement.className='sc3d-canvas';this.renderer.domElement.setAttribute('aria-label',mode==='city'?'可旋转的 3D 城市':'可旋转的 3D 室内场景');wrap.appendChild(this.renderer.domElement);
      this.root=new THREE.Group();this.scene.add(this.root);
      this.addLights();this.addControls();this.addOverlay();
      if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(wrap)}else window.addEventListener('resize',this._resize=()=>this.resize());
      this.resize();this.animate();return true;
    }
    addLights(){
      this.ambient=new THREE.HemisphereLight(0xfff8ed,0x9cae9a,1.75);this.scene.add(this.ambient);
      this.dayLight=new THREE.DirectionalLight(0xffedcf,2.25);this.dayLight.position.set(-9,17,11);this.dayLight.castShadow=true;this.dayLight.shadow.mapSize.set(1024,1024);this.dayLight.shadow.camera.left=-18;this.dayLight.shadow.camera.right=18;this.dayLight.shadow.camera.top=18;this.dayLight.shadow.camera.bottom=-18;this.dayLight.shadow.bias=-.00025;this.scene.add(this.dayLight);
      const fill=new THREE.DirectionalLight(0xd6e7ff,.55);fill.position.set(12,9,-10);this.scene.add(fill);
    }
    addOverlay(){
      const tools=document.createElement('div');tools.className='sc3d-tools';tools.innerHTML='<span class="sc3d-hint">单指旋转 · 双指缩放 · 点击建筑或人物</span><div class="sc3d-toolset"><button type="button" data-sc3d-action="reset" aria-label="重置视角">⌖</button><button type="button" data-sc3d-action="minus" aria-label="缩小">−</button><button type="button" data-sc3d-action="plus" aria-label="放大">＋</button></div>';
      tools.addEventListener('pointerdown',e=>e.stopPropagation());tools.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-sc3d-action]');if(!b)return;const a=b.dataset.sc3dAction;if(a==='reset')this.resetView();if(a==='minus')this.zoom(1.16);if(a==='plus')this.zoom(.86)});this.wrap.appendChild(tools);this.tools=tools;
    }
    addControls(){
      const el=this.renderer.domElement;
      el.addEventListener('contextmenu',e=>e.preventDefault());
      el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture?.(e.pointerId);this.pointerMap.set(e.pointerId,{x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY});this._dragged=false;this._downPoint={x:e.clientX,y:e.clientY};if(this.pointerMap.size===2){const p=[...this.pointerMap.values()];this._touchDistance=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}});
      el.addEventListener('pointermove',e=>{if(!this.pointerMap.has(e.pointerId))return;const p=this.pointerMap.get(e.pointerId),dx=e.clientX-p.lastX,dy=e.clientY-p.lastY;if(Math.abs(e.clientX-this._downPoint.x)+Math.abs(e.clientY-this._downPoint.y)>7)this._dragged=true;
        if(this.pointerMap.size>=2){const pts=[...this.pointerMap.values()];const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);if(this._touchDistance>0&&dist>0)this.zoom(this._touchDistance/dist);this._touchDistance=dist;}
        else{this.spherical.theta-=dx*.0065;this.spherical.phi=clamp(this.spherical.phi+dy*.0055,.18,1.43);this.applyCamera();}
        p.lastX=e.clientX;p.lastY=e.clientY;p.x=e.clientX;p.y=e.clientY;
      });
      const end=e=>{if(!this.pointerMap.has(e.pointerId))return;this.pointerMap.delete(e.pointerId);if(this.pointerMap.size<2)this._touchDistance=0;if(this.pointerMap.size===0){if(!this._dragged&&this._downPoint)this.pick(e);this._downPoint=null;}};
      el.addEventListener('pointerup',end);el.addEventListener('pointercancel',e=>this.pointerMap.delete(e.pointerId));
      el.addEventListener('click',e=>e.stopPropagation());
      el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY>0?1.1:.91)},{passive:false});
    }
    setCamera(radius,theta,phi){this.spherical.radius=clamp(radius,9,34);this.spherical.theta=theta;this.spherical.phi=clamp(phi,.18,1.43);this.applyCamera()}
    applyCamera(){if(!this.camera)return;const s=this.spherical;this.camera.position.set(this.target.x+s.radius*Math.sin(s.phi)*Math.sin(s.theta),this.target.y+s.radius*Math.cos(s.phi),this.target.z+s.radius*Math.sin(s.phi)*Math.cos(s.theta));this.camera.lookAt(this.target)}
    resetView(){this.target.set(0,0,0);this.setCamera(this.mode==='city'?24:18,Math.PI*.25,.92)}
    zoom(factor){this.spherical.radius=clamp(this.spherical.radius*factor,8,36);this.applyCamera()}
    resize(){if(!this.renderer||!this.wrap)return;const w=Math.max(1,this.wrap.clientWidth),h=Math.max(1,this.wrap.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false)}
    animate(){if(this.disposed||!this.renderer||this.paused)return;this.raf=requestAnimationFrame(()=>this.animate());const t=performance.now()/1000;this.animateResidents(t);this.renderer.render(this.scene,this.camera)}
    setActive(active){this.paused=!active;if(this.paused){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0}else if(!this.raf&&!this.disposed)this.animate()}
    animateResidents(t){for(const obj of this.residents.values()){const data=obj.userData.resident||{};const walking=['walk','run'].includes(data.pose||data.motion?.action);obj.position.y=walking?Math.abs(Math.sin(t*8+(obj.userData.phase||0)))*.06:Math.sin(t*1.4+(obj.userData.phase||0))*.018;const parts=obj.userData.parts;if(parts){const swing=walking?Math.sin(t*8+(obj.userData.phase||0))*.42:0;if(parts.leftArm)parts.leftArm.rotation.x=swing;if(parts.rightArm)parts.rightArm.rotation.x=-swing;if(parts.leftLeg)parts.leftLeg.rotation.x=-swing*.7;if(parts.rightLeg)parts.rightLeg.rotation.x=swing*.7;}}
      if(this.weatherPoints){const attr=this.weatherPoints.geometry.getAttribute('position');for(let i=0;i<attr.count;i++){let y=attr.getY(i);y-=this.weatherKind==='snow'?.022:this.weatherKind==='wind'?.045:.16;if(y<.2){y=8+Math.random()*2;attr.setX(i,(Math.random()-.5)*22);attr.setZ(i,(Math.random()-.5)*18)}attr.setY(i,y)}attr.needsUpdate=true}
    }
    clearRoot(){if(!this.root)return;while(this.root.children.length){const o=this.root.children[this.root.children.length-1];this.root.remove(o);disposeTree(o)}this.objects.clear();this.residents.clear();this.furniture.clear();this.groundSurface=null;this.weatherPoints=null;}
    mesh(geo,material,parent,x=0,y=0,z=0,cast=true,receive=true){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=receive;(parent||this.root).add(m);return m}
    box(w,h,d,color,parent,x=0,y=0,z=0,radius=0){let geometry;if(radius>0&&THREE.RoundedBoxGeometry){geometry=new THREE.RoundedBoxGeometry(w,h,d,3,radius)}else geometry=new THREE.BoxGeometry(w,h,d);return this.mesh(geometry,typeof color==='number'||typeof color==='string'?mat(color):color,parent,x,y,z)}
    cylinder(rt,rb,h,color,parent,x=0,y=0,z=0,segments=20){return this.mesh(new THREE.CylinderGeometry(rt,rb,h,segments),typeof color==='number'||typeof color==='string'?mat(color):color,parent,x,y,z)}
    sphere(r,color,parent,x=0,y=0,z=0,sx=1,sy=1,sz=1){const m=this.mesh(new THREE.SphereGeometry(r,20,14),typeof color==='number'||typeof color==='string'?mat(color):color,parent,x,y,z);m.scale.set(sx,sy,sz);return m}
    group(parent=this.root){const g=new THREE.Group();parent.add(g);return g}
    roundedBox(w,h,d,color,parent,x,y,z,r=.08){return this.box(w,h,d,color,parent,x,y,z,r)}
    makeLabel(text,color='#fffaf1',ink='#5d5360',width=512,height=128){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const c=canvas.getContext('2d');c.clearRect(0,0,width,height);c.fillStyle=color;c.strokeStyle='rgba(112,91,105,.35)';c.lineWidth=6;const rr=18;c.beginPath();c.roundRect(8,8,width-16,height-16,rr);c.fill();c.stroke();c.fillStyle=ink;c.font='600 46px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(text||''),width/2,height/2,width-34);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sprite.scale.set(2.4,.6,1);return sprite}
    addGround(){
      const grass=mat(0xc6d7b0);this.groundSurface=this.mesh(new THREE.PlaneGeometry(22,18),grass,this.root,0,-.08,0);this.groundSurface.rotation.x=-Math.PI/2;
      const plaza=mat(0xe7dfd0);this.mesh(new THREE.PlaneGeometry(12,3.2),plaza,this.root,0,-.015,0).rotation.x=-Math.PI/2;
      const road=mat(0xd7c8ac),edge=mat(0xf4ead7),line=mat(0xf8f1df);
      this.mesh(new THREE.PlaneGeometry(22,2.35),road,this.root,0,.005,0).rotation.x=-Math.PI/2;
      this.mesh(new THREE.PlaneGeometry(2.35,18),road,this.root,0,.006,0).rotation.x=-Math.PI/2;
      for(const z of [-1.28,1.28])this.mesh(new THREE.PlaneGeometry(22,.08),edge,this.root,0,.012,z).rotation.x=-Math.PI/2;
      for(const x of [-1.28,1.28])this.mesh(new THREE.PlaneGeometry(.08,18),edge,this.root,x,.012,0).rotation.x=-Math.PI/2;
      for(let i=-9;i<=9;i+=2){this.mesh(new THREE.PlaneGeometry(.72,.09),line,this.root,i,.02,0).rotation.x=-Math.PI/2;this.mesh(new THREE.PlaneGeometry(.09,.72),line,this.root,0,.021,i*.82).rotation.x=-Math.PI/2}
      // A curved, shallow river on the eastern edge with soft banks.
      const bankMat=mat(0xb2c5a2),waterMat=new THREE.MeshStandardMaterial({color:0x94cbd5,roughness:.28,metalness:.05,transparent:true,opacity:.94});
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(8.5,-.01,-10),new THREE.Vector3(7.8,-.01,-5),new THREE.Vector3(8.8,-.01,-1),new THREE.Vector3(7.7,-.01,4),new THREE.Vector3(8.4,-.01,10)]);
      this.mesh(new THREE.TubeGeometry(curve,48,1.1,12,false),waterMat,this.root,0,0,0,false,false);
      const bankCurve=new THREE.CatmullRomCurve3(curve.points.map(p=>new THREE.Vector3(p.x-1.18,p.y+.01,p.z)));this.mesh(new THREE.TubeGeometry(bankCurve,48,.09,8,false),bankMat,this.root,0,0,0,false,false);
      this.addFlowerBeds();
    }
    addFlowerBeds(){
      const bedMat=mat(0x9dbb89),soil=mat(0x9a8064);for(const [x,z] of [[-9,-7],[9,-7],[-9,7],[6.7,7]]){this.box(2.0,.18,1.3,soil,this.root,x,.03,z,.12);this.box(1.86,.12,1.16,bedMat,this.root,x,.17,z,.1);for(let i=0;i<5;i++){const xx=x+(i-2)*.3,zz=z+(i%2?-.2:.2);this.cylinder(.12,.1,.25,[0xe4b6b8,0xf0d6a1,0xc5a7d6][i%3],this.root,xx,.34,zz,8);this.sphere(.1,0x73976c,this.root,xx,.52,zz,.75,1.4,.75)}}
    }
    tree(x,z,season='spring',scale=1){const g=this.group();g.position.set(x,0,z);g.scale.setScalar(scale);const trunk=mat(0x9d7658),leaf=mat(season==='autumn'?0xd79b65:season==='winter'?0xc7d0cb:season==='summer'?0x789e78:0x91b98e);this.cylinder(.16,.22,1.2,trunk,g,0,.6,0,12);for(const [dx,dy,dz,r] of [[0,1.55,0,.78],[-.42,1.35,.1,.52],[.4,1.4,-.12,.54],[0,1.95,-.1,.48]])this.sphere(r,leaf,g,dx,dy,dz,1,.88,1);for(let i=0;i<4;i++){const a=i*Math.PI/2;this.sphere(.1,0xe7c4c1,g,Math.cos(a)*.54,1.75,Math.sin(a)*.54,.8,.8,.8)}this.root.add(g);return g}
    lamp(x,z){const g=this.group();this.cylinder(.055,.075,1.9,0x77827e,g,0,.95,0,12);this.box(.5,.12,.35,0x718078,g,0,1.95,0,.04);this.sphere(.22,0xffe7ae,g,0,1.78,0,.8,1,.8);const light=new THREE.PointLight(0xffdda1,.45,4);light.position.set(0,1.8,0);g.add(light);g.position.set(x,0,z);this.root.add(g)}
    buildingColor(type){return ({home:[0xe9c9ad,0xf5e6d2,0xc18e78],cafe:[0xc3d5c3,0xe9eadc,0x829b87],park:[0xc2d5ad,0xe8ead4,0x7f9d78],school:[0xb9cfe0,0xe6edf0,0x8298ad],shop:[0xe5c1c7,0xf2e2dc,0xb57e8a],studio:[0xc9bbdf,0xece5f2,0x9787ad]})[type]||[0xd7c7df,0xf3e9ed,0x9c8ba0]}
    createBuilding(b,index){
      const coords=this.buildingCoords(b,index),x=(coords.x-50)*.18,z=(coords.y-50)*.15,[wall,trim,roof]=this.buildingColor(b.type),g=this.group();g.position.set(x,0,z);g.userData={kind:'building',id:b.id};
      const w=b.type==='home'?3.45:b.type==='school'?3.7:3.25,d=2.65,h=b.type==='school'?3.35:3.0;
      const base=mat(0xc8b69b),walls=mat(wall),trimM=mat(trim),roofM=mat(roof),glass=mat(0x9ebdc4,.26),dark=mat(0x6c7472),door=mat(0x9b745f);
      this.box(w+.26,.25,d+.26,base,g,0,.16,0,.12);this.box(w,h,d,walls,g,0,h/2+.25,0,.13);
      this.box(w+.16,.16,d+.16,trimM,g,0,h+.32,0,.07);
      // Roof cap and contrasting gable-like top.
      const roofMesh=this.mesh(new THREE.ConeGeometry(w*.78,.95,4),roofM,g,0,h+.78,0);roofMesh.rotation.y=Math.PI/4;roofMesh.scale.z=.9;
      this.box(.08,h,d+.1,trimM,g,-w/2-.02,h/2+.25,0,.02);this.box(.08,h,d+.1,trimM,g,w/2+.02,h/2+.25,0,.02);
      // Front facade (positive Z): framed windows and door.
      const floors=b.type==='school'?2:2;for(let floor=0;floor<floors;floor++){for(let col=0;col<3;col++){
        if(floor===0&&col===1)continue;const wx=(col-1)*.91,wy=.95+floor*1.12;
        this.box(.62,.76,.11,trimM,g,wx,wy,d/2+.06,.035);this.box(.49,.62,.035,glass,g,wx,wy,d/2+.13,.018);
        this.box(.49,.025,.04,0xf7efe1,g,wx,wy,d/2+.16,.008);this.box(.025,.62,.04,0xf7efe1,g,wx,wy,d/2+.16,.008);
        this.box(.78,.08,.2,trimM,g,wx,wy-.43,d/2+.12,.025);
      }}
      this.box(.76,1.45,.16,door,g,0,.98,d/2+.1,.05);this.box(.53,.95,.04,mat(0xd6b59a),g,0,.98,d/2+.19,.025);this.sphere(.055,0xd7b56f,g,.22,.92,d/2+.23,.8,.8,.8);
      // Door awning and balcony detail.
      this.box(1.2,.13,.78,roofM,g,0,1.8,d/2+.42,.04);for(let px of [-.52,.52])this.box(.08,.9,.08,trimM,g,px,1.3,d/2+.62,.02);
      for(let px of [-1.22,1.22]){this.box(.08,.42,.08,trimM,g,px,2.35,d/2+.16,.02);this.box(.08,.42,.08,trimM,g,px,2.35,d/2+.42,.02);this.box(1.28,.06,.08,trimM,g,px,2.15,d/2+.29,.02)}
      const label=this.makeLabel(b.name||'小镇建筑');label.position.set(0,h+.95,d/2+.25);g.add(label);
      const sign=this.box(1.28,.38,.09,trimM,g,0,2.0,d/2+.55,.06);sign.userData.kind='building-hit';sign.userData.buildingId=b.id;
      g.traverse(o=>{if(o.isMesh){o.userData.kind='building-hit';o.userData.buildingId=b.id}});
      // Small side details and window flower boxes.
      for(let px of [-.94,.94]){this.box(.44,.14,.2,0xe0bda4,g,px,.66,d/2+.14,.04);for(let j=0;j<3;j++)this.sphere(.09,[0xb1c9a0,0xe0aeb5,0xf0d39f][j],g,px+(j-1)*.12,.85,d/2+.2,.9,1.2,.8)}
      if(b.type==='cafe'){this.box(1.9,.12,.65,0xb47c7d,g,0,2.5,d/2+.4,.06);for(let xx of [-.7,-.35,0,.35,.7])this.box(.06,.2,.63,0xf5e6d7,g,xx,2.5,d/2+.4,.02)}
      if(b.type==='shop'){this.box(1.7,.28,.14,0xd6aab3,g,0,2.0,d/2+.2,.04)}
      this.root.add(g);this.objects.set('building:'+b.id,g);return {x:coords.x,y:coords.y,width:18,height:18};
    }
    buildingCoords(b,index){
      const fallback=[{x:15,y:24},{x:47,y:20},{x:78,y:24},{x:23,y:70},{x:53,y:69},{x:81,y:70}][index%6];
      return {x:clamp(Number.isFinite(Number(b.x))?b.x:fallback.x,8,92),y:clamp(Number.isFinite(Number(b.y))?b.y:fallback.y,10,88)};
    }
    createCity(world){
      this.clearRoot();this.root.add(new THREE.AmbientLight(0xffffff,0));this.addGround();const buildings=(world.map?.buildings||[]).filter(x=>!x.area||x.area===(world.map.activeArea||'中心城区'));
      const boxes={};buildings.forEach((b,i)=>{const box=this.createBuilding(b,i);boxes[b.id]={left:box.x-box.width/2,right:box.x+box.width/2,top:box.y-box.height/2,bottom:box.y+box.height/2}});
      const season=world.settings?.season||'spring';for(const [x,z,s] of [[-9,-5,.9],[-9,5,1.1],[6.8,-6,.85],[6.7,6,.9],[-4.5,-7,.78],[4.8,7,.82]])this.tree(x,z,season,s);
      for(const [x,z] of [[-3.5,-1.7],[3.5,-1.7],[-3.5,1.8],[3.5,1.8]])this.lamp(x,z);
      // Pocket park in the lower-left block.
      const park=mat(0x9fbd91);this.mesh(new THREE.CircleGeometry(1.45,36),park,this.root,-6,.03,5).rotation.x=-Math.PI/2;
      const fountain=this.cylinder(.78,.9,.22,0xb5c9c1,this.root,-6,.18,5,32);this.cylinder(.48,.62,.32,0x8fc1c9,this.root,-6,.42,5,32);this.cylinder(.13,.16,.65,0x9ed0d4,this.root,-6,.8,5,20);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;this.tree(-6+Math.cos(a)*1.65,5+Math.sin(a)*1.65,season,.45)}
      this.addWeather(world.settings?.weather||'sunny');this.updateLighting(world.worldNow,world.settings?.weather,world.settings?.season);this.worldKey=this.cityKey(world);return boxes;
    }
    cityKey(world){return [world.id,world.map?.activeArea||'',world.settings?.season||'spring',(world.map?.buildings||[]).map(b=>b.id+':'+b.type+':'+b.x+':'+b.y).join('|')].join('::')}
    addWeather(kind){if(this.weatherGroup){this.root.remove(this.weatherGroup);disposeTree(this.weatherGroup);this.weatherGroup=null}this.weatherKind=kind;if(!['rain','snow','wind'].includes(kind))return;const group=this.group();this.weatherGroup=group;const count=kind==='rain'?260:kind==='snow'?110:45;const points=[];for(let i=0;i<count;i++)points.push((Math.random()-.5)*22,Math.random()*10,(Math.random()-.5)*18);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));const color=kind==='rain'?0xb8d6e7:kind==='snow'?0xffffff:0xe0e7cf;const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size:kind==='rain'?.055:.09,transparent:true,opacity:kind==='rain'?.7:.82,sizeAttenuation:true}));group.add(p);this.weatherPoints=p;}
    updateLighting(time,weather,season){const d=new Date(Number(time)||Date.now()),hour=d.getHours()+d.getMinutes()/60;const night=hour<6||hour>19,late=hour<8||hour>17;this.dayLight.intensity=night?.7:late?1.45:2.25;this.ambient.intensity=night?1.1:1.75;this.dayLight.color.set(night?0xc9d8f5:late?0xffd6ae:0xffedcf);const bg=night?0x8e9eb0:weather==='cloudy'?0xd0d9d3:season==='winter'?0xe1e8e9:0xddebe0;this.scene.background.setHex(bg);this.scene.fog.color.setHex(bg);if(weather!==this.weatherKind)this.addWeather(weather||'sunny')}
    makeCharacter(r){
      const g=this.group();const outfit=r.outfit||{};const skin=mat(safeColor(outfit.skin,'#f1c9ac')),hair=mat(safeColor(outfit.hairColor,'#493d4c')),top=mat(safeColor(outfit.topColor,'#c4a4d3')),bottom=mat(safeColor(outfit.bottomColor,'#667b9a')),shoe=mat(safeColor(outfit.shoeColor,'#f2eee8')),eye=mat(0x3b3134),white=mat(0xffffff),blush=mat(0xe7a7a2);
      const shadow=this.mesh(new THREE.CircleGeometry(.43,24),new THREE.MeshBasicMaterial({color:0x514b48,transparent:true,opacity:.15,depthWrite:false}),g,0,.025,0);shadow.rotation.x=-Math.PI/2;
      this.box(.5,.62,.34,top,g,0,.86,0,.15);this.box(.52,.16,.36,top,g,0,.55,0,.07);
      // Neck and oversized, softly sculpted face.
      this.cylinder(.11,.13,.18,skin,g,0,1.23,.01,16);this.sphere(.43,skin,g,0,1.66,.03,.92,1.05,.82);
      this.sphere(.16,hair,g,0,2.0,-.015,1.14,.55,1.05);this.sphere(.22,hair,g,-.27,1.82,.06,.78,1.1,.76);this.sphere(.22,hair,g,.27,1.82,.06,.78,1.1,.76);
      const hairStyle=String(outfit.hair||'');if(/long|wave|curl|braid|ponytail|bun|twin/.test(hairStyle)){this.sphere(.22,hair,g,-.34,1.45,-.05,.72,1.3,.7);this.sphere(.22,hair,g,.34,1.45,-.05,.72,1.3,.7)}
      if(/bun/.test(hairStyle))this.sphere(.19,hair,g,0,2.14,-.08,1,1,1);if(/ponytail/.test(hairStyle))this.sphere(.16,hair,g,.39,1.72,-.2,.75,1.5,.8);if(/twin/.test(hairStyle)){this.sphere(.16,hair,g,-.42,1.85,-.03);this.sphere(.16,hair,g,.42,1.85,-.03)}
      // Bangs and face details.
      this.sphere(.17,hair,g,-.13,1.94,.26,1.25,.55,.45);this.sphere(.16,hair,g,.13,1.94,.26,1.25,.55,.45);
      for(const x of [-.15,.15]){this.sphere(.045,white,g,x,1.68,.386,.9,1.15,.45);this.sphere(.025,eye,g,x,1.68,.415,.85,1.2,.55);this.sphere(.01,white,g,x-.008,1.695,.432)}
      this.sphere(.055,blush,g,-.27,1.51,.35,1,.48,.35);this.sphere(.055,blush,g,.27,1.51,.35,1,.48,.35);
      // Arms, hands and short legs.
      const leftArm=this.box(.16,.52,.18,top,g,-.34,.92,.015,.08),rightArm=this.box(.16,.52,.18,top,g,.34,.92,.015,.08);leftArm.position.set(-.34,.91,0);rightArm.position.set(.34,.91,0);
      this.sphere(.09,skin,g,-.35,.62,.03);this.sphere(.09,skin,g,.35,.62,.03);
      const leftLeg=this.box(.18,.46,.2,bottom,g,-.13,.33,0,.07),rightLeg=this.box(.18,.46,.2,bottom,g,.13,.33,0,.07);
      this.box(.22,.15,.35,shoe,g,-.13,.1,.08,.06);this.box(.22,.15,.35,shoe,g,.13,.1,.08,.06);
      const outerId=String(outfit.outer||'outer-none');if(outerId!=='outer-none'){const outer=mat(safeColor(outfit.outerColor,'#ad91bc'));this.box(.57,.52,.39,outer,g,0,.91,-.015,.13);for(const x of [-.39,.39])this.box(.19,.5,.2,outer,g,x,.91,0,.07)}
      const accessory=String(outfit.accessory||'');if(accessory.includes('glasses')){const frame=mat(safeColor(outfit.accessoryColor,'#5b5360'));for(const x of [-.15,.15]){const ring=this.mesh(new THREE.TorusGeometry(.09,.018,7,18),frame,g,x,1.69,.425);ring.scale.set(1.12,.78,1)}this.box(.12,.025,.025,frame,g,0,1.69,.43,.01)}
      if(accessory.includes('hat')||outfit.hat){this.sphere(.34,mat(safeColor(outfit.accessoryColor,'#b9a4ce')),g,0,2.12,-.02,1.2,.42,1);this.box(.68,.055,.5,mat(safeColor(outfit.accessoryColor,'#b9a4ce')),g,0,2.02,.02,.08)}
      if(accessory.includes('bag')){this.box(.34,.45,.16,mat(safeColor(outfit.accessoryColor,'#b68f8a')),g,.47,.77,-.12,.08)}
      if(accessory.includes('necklace')){const chain=this.mesh(new THREE.TorusGeometry(.18,.018,7,28,Math.PI),mat(safeColor(outfit.accessoryColor,'#d5b77e')),g,0,1.15,.2);chain.rotation.x=Math.PI/2}
      g.userData.kind='resident-group';g.userData.residentId=String(r.id);g.traverse(o=>{if(o.isMesh||o.isSprite){o.userData.kind='resident-hit';o.userData.residentId=String(r.id)}});g.userData.parts={leftArm,rightArm,leftLeg,rightLeg};g.userData.appearanceKey=JSON.stringify({outfit:r.outfit||{},kind:r.kind,gender:r.gender});g.userData.phase=Math.random()*6;g.userData.resident=r;
      const label=this.makeLabel(r.name||'居民','#fffaf3','#5f5360',512,112);label.scale.set(1.4,.31,1);label.position.set(0,2.48,0);g.add(label);g.userData.label=label;
      return g;
    }
    syncResidents(world,mode='city',interiorId=''){
      const list=world?.residents||[],used=new Set();for(const r of list){const key=String(r.id);if(mode==='interior'&&(r.buildingId||r.homeId||'home')!==interiorId)continue;used.add(key);let g=this.residents.get(key);const appKey=JSON.stringify({outfit:r.outfit||{},kind:r.kind,gender:r.gender});if(!g||g.userData.appearanceKey!==appKey){if(g){this.root.remove(g);disposeTree(g)}g=this.makeCharacter(r);this.root.add(g);this.residents.set(key,g)}g.userData.resident=r;const p=mode==='city'?(r.position||{x:50,y:60}):(r.roomPosition||{x:18,y:78});if(mode==='city')g.position.set((clamp(p.x,2,98)-50)*.18,0,(clamp(p.y,2,98)-50)*.15);else g.position.set((clamp(p.x,5,95)-50)*.09,0,(clamp(p.y,5,95)-50)*.065);g.visible=true;g.userData.label.visible=true;}
      for(const [key,g] of [...this.residents.entries()])if(!used.has(key)){this.root.remove(g);disposeTree(g);this.residents.delete(key)}
    }
    renderCity(world){
      if(!world)return null;const key=this.cityKey(world);if(this.worldKey!==key||this.mode!=='city'){
        const box=$('scTownMap');if(!this.mount(box,'city'))return null;this.clearRoot();const layout=this.createCity(world);this.syncResidents(world,'city');return layout;
      }
      this.syncResidents(world,'city');this.updateLighting(world.worldNow,world.settings?.weather,world.settings?.season);return this._layout(world);
    }
    _layout(world){const out={},bs=(world.map?.buildings||[]).filter(x=>!x.area||x.area===(world.map.activeArea||'中心城区'));bs.forEach((b,i)=>{const p=this.buildingCoords(b,i);out[b.id]={left:p.x-9,right:p.x+9,top:p.y-9,bottom:p.y+9}});return out}
    renderInterior(world,building,furniture){
      const box=$('scRoom');if(!this.mount(box,'interior'))return false;const key='room:'+world.id+':'+building.id+':'+(furniture||[]).map(x=>x[0]).join('|');if(this.worldKey===key){this.syncResidents(world,'interior',building.id);return true}
      this.clearRoot();this.worldKey=key;this.buildInteriorBase(building);this.buildInteriorFurniture(furniture||[]);this.syncResidents(world,'interior',building.id);this.updateLighting(world.worldNow,world.settings?.weather,world.settings?.season);return true;
    }
    buildInteriorBase(building){
      const floor=mat(0xc89f78),wall=mat(0xf0e4d5),side=mat(0xe4d3c2),trim=mat(0xb58a69),glass=mat(0xa9cbd1,.25),cream=mat(0xfff6e9);
      this.box(12,.22,9,floor,this.root,0,-.12,0,.08);
      for(let z=-3.8;z<4;z+=.34)this.box(11.8,.012,.018,0xb88f6b,this.root,0,.01,z);
      // Dollhouse cutaway walls leave the front and right open for a clear view.
      this.box(12,4.9,.22,wall,this.root,0,2.35,-4.45,.06);this.box(.22,4.9,9,side,this.root,-5.9,2.35,0,.06);
      this.box(12,.22,.22,trim,this.root,0,.25,-4.29,.05);this.box(.22,.22,9,trim,this.root,-5.78,.25,0,.05);
      // Large window with mullions and curtain panels.
      this.box(3.55,2.05,.14,trim,this.root,-1.9,2.85,-4.28,.05);this.box(3.23,1.75,.035,glass,this.root,-1.9,2.85,-4.18,.02);
      for(let x of [-3.0,-1.9,-.8])this.box(.055,1.75,.04,cream,this.root,x,2.85,-4.13,.01);this.box(3.23,.07,.05,cream,this.root,-1.9,2.85,-4.12,.01);
      for(let x of [-3.95,.15]){this.box(.5,2.4,.16,0xc7a48d,this.root,x,2.8,-4.1,.04);for(let i=0;i<4;i++)this.box(.1,2.35,.17,0xd8b99f,this.root,x+(i-1.5)*.11,2.8,-4.0,.015)}
      // Interior door and picture frames.
      this.box(1.25,2.65,.14,0x9d765d,this.root,4.4,1.58,-4.27,.05);this.box(1.02,2.4,.03,0xc7a085,this.root,4.4,1.58,-4.17,.03);
      this.box(1.0,1.2,.08,cream,this.root,4.45,3.1,-4.28,.03);this.box(.82,1.0,.025,0xa9c8bd,this.root,4.45,3.1,-4.21,.01);
      // Ceiling trim, rug and soft floor shadows.
      this.box(11.8,.12,.16,cream,this.root,0,4.65,-4.3,.04);this.box(.16,.12,8.8,cream,this.root,-5.7,4.65,0,.04);
      this.box(5.0,.035,3.25,0xe7d6c1,this.root,0,.025,.75,.16);this.box(4.65,.018,2.92,0xf1e5d5,this.root,0,.05,.75,.12);
      const art=this.makeLabel(building.name||'温馨小屋','#fffaf3','#66566a',512,112);art.scale.set(2.2,.48,1);art.position.set(0,4.1,-4.22);this.root.add(art);
    }
    buildInteriorFurniture(list){
      list.forEach(([name,xp,yp],i)=>{const x=(Number(xp)-50)*.09,z=(Number(yp)-50)*.065,g=this.group();g.position.set(x,0,z);g.userData={kind:'furniture',name,xp:Number(xp),yp:Number(yp)};const wood=mat(0xb58b67),dark=mat(0x80634d),linen=mat(0xf4e8d9),fabric=mat(({沙发:0xc8a0a1,床:0xe5d6c9,长椅:0x9eb49b,餐桌:0xc9a47e,椅子:0xb9a07d})[name]||0xc6b2a4),glass=mat(0x9ebbc1,.3),green=mat(0x8eaa86);
        const leg=(xx,zz,h=.55)=>this.box(.09,h,.09,dark,g,xx,h/2,zz,.025);
        if(/沙发/.test(name)){this.box(2.25,.34,1.0,wood,g,0,.42,0,.13);this.box(2.12,.42,.82,fabric,g,0,.77,.08,.18);this.box(2.12,.78,.2,fabric,g,0,1.12,-.39,.1);for(const xx of [-.98,.98])this.box(.28,.62,.95,fabric,g,xx,.75,0,.12);for(const xx of [-.68,0,.68])this.box(.58,.25,.66,linen,g,xx,1.02,.11,.1);for(const xx of [-.82,.82])for(const zz of [-.32,.32])leg(xx,zz,.3)}
        else if(name==='床'){this.box(2.35,.28,2.85,dark,g,0,.25,0,.08);this.box(2.28,.23,2.75,linen,g,0,.52,0,.1);this.box(2.2,.22,1.85,fabric,g,0,.7,.4,.08);this.box(2.28,1.28,.18,wood,g,0,.92,-1.33,.08);for(const xx of [-.65,.65])this.box(.78,.17,.54,linen,g,xx,.9,-.78,.12);for(const xx of [-.95,.95])for(const zz of [-1.1,1.1])leg(xx,zz,.2)}
        else if(/桌|工作台|课桌|收银台|咖啡机/.test(name)){this.box(name==='咖啡机'?1.0:1.75,.16,name==='咖啡机'?.8:1.0,wood,g,0,.95,0,.07);if(name==='咖啡机'){this.box(.68,.65,.48,linen,g,0,1.35,-.08,.08);this.box(.35,.23,.05,glass,g,0,1.4,.18,.02);this.cylinder(.11,.11,.12,dark,g,.0,1.04,.35,18)}else{for(const xx of [-.65,.65])for(const zz of [-.32,.32])leg(xx,zz,.84);this.box(.9,.05,.16,dark,g,0,.66,-.39,.025)}}
        else if(/书架/.test(name)){this.box(1.25,2.1,.48,dark,g,0,1.08,0,.05);this.box(1.14,1.98,.08,wood,g,0,1.08,.27,.03);for(let y=.48;y<2.0;y+=.45){this.box(1.15,.055,.45,wood,g,0,y,0,.02);for(let j=0;j<4;j++){const book=this.box(.16,.28,.26,[0x9f7b85,0x8ca18d,0xb8a3c7,0xd2b38e][j],g,-.42+j*.27,y+.16,0,.02);book.rotation.z=(j%2?-.06:.04)}}}
        else if(/长椅/.test(name)){this.box(1.9,.16,.55,wood,g,0,.62,0,.05);this.box(1.9,.65,.13,fabric,g,0,.99,-.25,.05);for(const xx of [-.72,.72])leg(xx,0,.55)}
        else if(/喷泉/.test(name)){this.cylinder(.95,1.02,.24,0x9ebdc0,g,0,.15,0,36);this.cylinder(.7,.8,.28,0x8fc4cf,g,0,.38,0,36);this.cylinder(.1,.14,.6,0xb1d5d9,g,0,.74,0,16);this.sphere(.12,0xc0e2e2,g,0,1.05,0)}
        else if(/花坛/.test(name)){this.box(1.7,.36,1.0,wood,g,0,.2,0,.1);for(let j=0;j<7;j++){const xx=(j-3)*.22;this.sphere(.2,[0x9dbb8e,0xd5a9b6,0xe3c68d][j%3],g,xx,.55,(j%2-.5)*.3,.9,1.2,.9)}}
        else if(/服装架/.test(name)){this.box(1.6,.12,.5,wood,g,0,1.25,0,.03);for(let j=0;j<4;j++){const xx=(j-1.5)*.34;this.cylinder(.018,.018,.58,dark,g,xx,.93,0,8);this.box(.25,.38,.06,[0xd7afbd,0xb5c9d9,0xd8c5a2,0xb3c8ad][j],g,xx,.72,0,.02)}}
        else if(/试衣镜/.test(name)){const frame=this.mesh(new THREE.TorusGeometry(.52,.06,10,36),wood,g,0,1.3,0);this.box(.88,1.25,.04,glass,g,0,1.3,.02,.025)}
        else if(/画架/.test(name)){for(const xx of [-.42,.42])this.box(.08,1.9,.08,wood,g,xx,.95,0,.02);this.box(1.1,.1,.1,wood,g,0,1.85,0,.025);this.box(.95,1.0,.06,linen,g,0,1.35,.08,.03);this.box(.7,.72,.025,0xb8cbb8,g,0,1.37,.13,.02)}
        else if(/黑板/.test(name)){this.box(2.15,1.45,.12,wood,g,0,1.5,0,.07);this.box(1.9,1.2,.04,0x536d68,g,0,1.5,.09,.02)}
        else {this.box(1.0,.75,.8,fabric,g,0,.42,0,.12);this.box(1.12,.08,.88,wood,g,0,.83,0,.04);for(const xx of [-.35,.35])for(const zz of [-.28,.28])leg(xx,zz,.4)}
        const label=this.makeLabel(name,'#fffaf2','#695969',384,96);label.scale.set(1.15,.29,1);label.position.set(0,2.45,0);g.add(label);g.traverse(o=>{if(o.isMesh){o.userData.kind='furniture-hit';o.userData.furnitureName=name}});this.root.add(g);this.furniture.set(name,g);
      });
      // A potted plant and a floor lamp bring the room to life.
      for(const x of [-5.1,5.1]){const pot=this.cylinder(.2,.27,.36,0xb88973,this.root,x,.2,3.7,16);this.cylinder(.025,.025,1.1,0x788c67,this.root,x,.88,3.7,10);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;this.sphere(.23,0x91ad86,this.root,x+Math.cos(a)*.2,1.35,3.7+Math.sin(a)*.2,.65,1.3,.65)}}
    }
    syncInteriorResidents(world,buildingId){this.syncResidents(world,'interior',buildingId)}
    pick(e){if(!this.camera||!this.renderer)return;const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.x=((e.clientX-rect.left)/rect.width)*2-1;this.pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;this.raycaster.setFromCamera(this.pointer,this.camera);const targets=[];this.root.traverse(o=>{if(o.isMesh||o.isSprite){if(o.userData.kind)targets.push(o)}});const hit=this.raycaster.intersectObjects(targets,false)[0];if(hit){let o=hit.object;while(o&&!o.userData.kind)o=o.parent;if(o?.userData.kind==='building-hit'){this.callbacks.onBuilding?.(o.userData.buildingId);return}if(o?.userData.kind==='furniture-hit'){const g=o.parent;const d=g?.userData;if(d)this.callbacks.onFurniture?.(d.name,d.xp,d.yp);return}if(o?.userData.kind==='resident-hit'){this.callbacks.onResident?.(o.userData.residentId);return}}
      if(this.mode==='city'&&this.groundSurface){const groundHit=this.raycaster.intersectObject(this.groundSurface,false)[0];if(groundHit){const p=groundHit.point;this.callbacks.onGround?.(clamp(p.x/.18+50,2,98),clamp(p.z/.15+50,3,97));}}
    }
    dispose(){this.disposed=true;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;if(this.resizeObserver)this.resizeObserver.disconnect();if(this._resize)window.removeEventListener('resize',this._resize);if(this.renderer){this.renderer.dispose();this.renderer.domElement.remove()}if(this.wrap?.parentNode)this.wrap.remove();this.clearRoot();this.scene=null;this.camera=null;this.renderer=null;this.root=null;this.container=null;this.wrap=null;this.mode='';this.worldKey='';this.callbacks={};this.pointerMap.clear();this.residents.clear();this.furniture.clear()}
  }
  const renderer=new SpaceCityRenderer();
  const host=()=>window.LRSpaceCity3DHost||{};
  window.LRSpaceCity3D={
    renderCity(world){const h=host();renderer.callbacks={onBuilding:id=>h.enterBuilding?.(id),onResident:id=>h.openResident?.(id),onGround:(x,y)=>h.moveResident?.(x,y)};const result=renderer.renderCity(world);renderer.setActive(!document.hidden&&!$('scViewMap')?.hidden);return result},
    renderInterior(world,building,furniture){const h=host();renderer.callbacks={onResident:id=>h.openResident?.(id),onFurniture:(name,x,y)=>h.useFurniture?.(name,x,y)};const result=renderer.renderInterior(world,building,furniture);renderer.setActive(!document.hidden);return result},
    syncCityResidents(world){if(renderer.mode==='city')renderer.syncResidents(world,'city')},
    syncInteriorResidents(world,buildingId){if(renderer.mode==='interior')renderer.syncInteriorResidents(world,buildingId)},
    setLayout(world){return renderer._layout(world)},
    setActive(active){renderer.setActive(!!active)},
    dispose(){renderer.dispose()}
  };
  document.addEventListener('visibilitychange',()=>{if(renderer.mode==='city')renderer.setActive(!document.hidden&&!$('scViewMap')?.hidden);else if(renderer.mode==='interior')renderer.setActive(!document.hidden)});
  const style=document.createElement('style');style.id='scCity3DStyles';style.textContent=`
#space.lr-space-city-shell .sc-town-map{position:relative!important;height:min(70vh,720px)!important;min-height:540px!important;max-height:none!important;overflow:hidden!important;border:1px solid rgba(255,255,255,.8)!important;border-radius:24px!important;background:#dcebe0!important;box-shadow:0 18px 42px rgba(78,101,82,.16),inset 0 0 0 5px rgba(255,255,255,.22)!important;touch-action:none!important;isolation:isolate!important}
#space.lr-space-city-shell .sc-town-map:before{display:none!important}
#space.lr-space-city-shell .sc-town-map>.sc-map-river,#space.lr-space-city-shell .sc-town-map>.sc-road,#space.lr-space-city-shell .sc-town-map>#scBuildings,#space.lr-space-city-shell .sc-town-map>#scSprites{display:none!important}
#space.lr-space-city-shell .sc3d-viewport{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;border-radius:inherit;touch-action:none;background:linear-gradient(145deg,#dcebe0,#f0e7dc)}
#space.lr-space-city-shell .sc3d-canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
#space.lr-space-city-shell .sc3d-tools{position:absolute;top:12px;left:12px;right:12px;z-index:6;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;pointer-events:none}
#space.lr-space-city-shell .sc3d-hint{padding:8px 11px;border:1px solid rgba(255,255,255,.82);border-radius:99px;background:rgba(255,252,246,.78);backdrop-filter:blur(14px);color:#65756a;font:10px/1.2 system-ui,sans-serif;box-shadow:0 4px 16px rgba(70,83,68,.08)}
#space.lr-space-city-shell .sc3d-toolset{display:flex;gap:5px;pointer-events:auto}
#space.lr-space-city-shell .sc3d-toolset button{width:34px;height:34px;border:1px solid rgba(255,255,255,.9);border-radius:50%;background:rgba(255,252,246,.86);color:#65756a;font:18px/1 system-ui,sans-serif;box-shadow:0 4px 16px rgba(70,83,68,.1);backdrop-filter:blur(12px)}
#space.lr-space-city-shell .sc3d-fallback{display:grid;place-items:center;height:100%;padding:24px;text-align:center;color:#776b70;font:13px/1.7 system-ui,sans-serif}
#space.lr-space-city-shell .sc-room{position:relative!important;height:min(68vh,680px)!important;min-height:510px!important;overflow:hidden!important;border:1px solid rgba(255,255,255,.85)!important;border-radius:24px!important;background:#e8ded1!important;box-shadow:0 18px 42px rgba(85,65,55,.15)!important;touch-action:none!important}
#space.lr-space-city-shell .sc-room>.sc-room-window,#space.lr-space-city-shell .sc-room>.sc-room-door{display:none!important}
#space.lr-space-city-shell .sc-room-furniture{display:none!important}
#space.lr-space-city-shell .sc-room-residents{display:none!important}
#space.lr-space-city-shell #scRoomFurniture{position:absolute!important;inset:0!important;display:block!important;pointer-events:none!important;z-index:1!important}
#space.lr-space-city-shell #scRoomFurniture .sc-furniture{position:absolute!important;opacity:0!important;visibility:visible!important;pointer-events:none!important;width:12%!important;height:14%!important;min-width:0!important;min-height:0!important;padding:0!important;border:0!important;box-shadow:none!important}
#space.lr-space-city-shell #scRoomFurniture .sc-furniture>*{display:none!important}
#space.lr-space-city-shell .sc-root{max-width:980px!important;padding:14px 14px 110px!important;background:linear-gradient(180deg,#f4f1e9 0%,#f7f4ee 100%)!important;font-family:system-ui,-apple-system,'Noto Sans SC',sans-serif!important;color:#5e625d!important}
#space.lr-space-city-shell .sc-header{padding:13px 7px 16px!important}
#space.lr-space-city-shell .sc-header .sc-kicker{font:700 9px/1.2 system-ui,sans-serif!important;letter-spacing:.17em!important;color:#99a392!important}
#space.lr-space-city-shell .sc-header h1{font:750 26px/1.15 system-ui,sans-serif!important;letter-spacing:-.035em!important;color:#59685d!important;margin:7px 0 5px!important}
#space.lr-space-city-shell .sc-header p{font:11px/1.5 system-ui,sans-serif!important;color:#92998e!important}
#space.lr-space-city-shell .sc-panel{border:1px solid rgba(255,255,255,.9)!important;border-radius:22px!important;background:rgba(255,253,248,.86)!important;box-shadow:0 9px 28px rgba(86,91,75,.055)!important;padding:15px!important}
#space.lr-space-city-shell .sc-panel-head h2,#space.lr-space-city-shell .sc-view-head h2{font-family:system-ui,sans-serif!important;color:#5e6d60!important}
#space.lr-space-city-shell .sc-city-card,#space.lr-space-city-shell .sc-resident-card,#space.lr-space-city-shell .sc-family-card,#space.lr-space-city-shell .sc-rel-card{border:1px solid #ebe8de!important;border-radius:16px!important;background:#fffefa!important;padding:13px!important;box-shadow:0 4px 14px rgba(72,84,68,.035)!important}
#space.lr-space-city-shell .sc-btn,#space.lr-space-city-shell .sc-tabs button,#space.lr-space-city-shell .sc-record-tabs button{border-radius:999px!important;font-family:system-ui,sans-serif!important}
#space.lr-space-city-shell .sc-primary{background:linear-gradient(135deg,#91a78f,#78917e)!important;border-color:#849b82!important;color:white!important}
#space.lr-space-city-shell .sc-soft{background:#f1f2ea!important;border-color:#e1e6dc!important;color:#708071!important}
#space.lr-space-city-shell .sc-map-meta{font:11px system-ui,sans-serif!important;color:#879487!important}
#space.lr-space-city-shell .sc-map-help{font:10px system-ui,sans-serif!important;color:#899489!important}
#space.lr-space-city-shell .sc-control-panel{border:1px solid #e7e8df!important;border-radius:18px!important;background:rgba(255,253,248,.92)!important;padding:12px!important}
#space.lr-space-city-shell .sc-shortcuts button{border:1px solid #e8e8df!important;border-radius:13px!important;background:#fffefa!important;color:#78877a!important;font:11px system-ui,sans-serif!important}
#space.lr-space-city-shell .sc-tabs button.active,#space.lr-space-city-shell .sc-record-tabs button.active{background:#879f89!important;border-color:#879f89!important;color:#fff!important}
#space.lr-space-city-shell .sc-interior{padding-bottom:20px}
@media(max-width:600px){#space.lr-space-city-shell .sc-town-map{height:68svh!important;min-height:490px!important}#space.lr-space-city-shell .sc-room{height:66svh!important;min-height:470px!important}#space.lr-space-city-shell .sc3d-hint{font-size:9px;padding:7px 9px}}
`;document.head.appendChild(style);
})();
