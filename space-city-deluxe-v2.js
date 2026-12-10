/* LOVE RECORD · SPACE CITY REALISM V6
 * Dedicated visual layer for SPACE CITY only.
 * Uses CC0 textured GLB assets for major city/shop models; graceful procedural fallback remains.
 * Simulation, residents, wardrobes, events and IndexedDB remain owned by space-city-v1.js.
 */
(()=>{
  'use strict';
  if(window.__LR_SPACE_CITY_REALISM_V6__)return;
  window.__LR_SPACE_CITY_REALISM_V6__=true;
  const THREE=window.THREE;
  if(!THREE){console.error('[SPACE CITY REALISM V6] Three.js unavailable; previous renderer retained.');return;}
  const $=id=>document.getElementById(id);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const hex=(v,f)=>/^#[\da-f]{6}$/i.test(String(v||''))?String(v):f;
  const color=(v)=>new THREE.Color(v);
  const mat=(c,r=.78,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const disposeTree=root=>{if(!root)return;root.traverse(o=>{if(o.geometry)o.geometry.dispose?.();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{if(m.map)m.map.dispose?.();m.dispose?.()})}})};
  const safeName=s=>String(s||'').replace(/[<>"']/g,'');
  const worldViewVisible=()=>{const modal=$('scModal'),interior=$('scInterior'),world=$('scWorld'),map=$('scViewMap');return !document.hidden&&(!modal||modal.hidden)&&((!!interior&&!interior.hidden)|| (!!world&&!world.hidden&&!!map&&!map.hidden));};
  const colorMap={
    home:[0xe4d8cb,0xf5efe5,0x87786f],cafe:[0xd6dfd4,0xf5eee0,0x7d8d80],park:[0xd8e3c8,0xf0f0df,0x78947a],
    school:[0xd9dedc,0xf4f1e9,0x798b91],shop:[0xe8d9d2,0xf7eee6,0x947b78],studio:[0xe1dce6,0xf6f1ed,0x8c8191]
  };
  class DeluxeRenderer{
    constructor(){
      this.mode='';this.container=null;this.wrap=null;this.scene=null;this.camera=null;this.renderer=null;this.root=null;this.raf=0;this.resizeObserver=null;this._resize=null;this.disposed=true;
      this.worldKey='';this.objects=new Map();this.residents=new Map();this.furniture=new Map();this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.pointerMap=new Map();this.drag=false;this.down=null;this.pinch=0;
      this.spherical={radius:27,theta:.76,phi:.84};this.target=new THREE.Vector3(0,.48,0);this.callbacks={};this.ambient=null;this.sun=null;this.weatherPoints=null;this.weatherKind='';this.groundSurface=null;this.paused=false;this.lastFrame=0;this.wardrobe=null;this.cityWorld=null;this.gltfLoader=null;this.gltfReady=false;this.externalModelCache=new Map();this.externalModelPromises=new Map();this.currentInteriorBuilding=null;this.externalInteriorLoaded=false;
    }

    mapX(value){const a=[[0,-31],[15,-24],[23,-20],[47,-3],[53,3],[78,20],[81,24],[100,31]],v=clamp(value,0,100);for(let i=1;i<a.length;i++){if(v<=a[i][0]){const [x0,y0]=a[i-1],[x1,y1]=a[i],t=(v-x0)/(x1-x0);return y0+(y1-y0)*t;}}return 31;}
    mapZ(value){const a=[[0,-29],[20,-17],[24,-14.5],[69,14.5],[70,17],[100,29]],v=clamp(value,0,100);for(let i=1;i<a.length;i++){if(v<=a[i][0]){const [x0,y0]=a[i-1],[x1,y1]=a[i],t=(v-x0)/(x1-x0);return y0+(y1-y0)*t;}}return 29;}
    unmapAxis(value,anchors){for(let i=1;i<anchors.length;i++){if(value<=anchors[i][1]){const [x0,y0]=anchors[i-1],[x1,y1]=anchors[i],t=(value-y0)/(y1-y0);return clamp(x0+(x1-x0)*t,0,100);}}return 100;}
    unmapX(value){return this.unmapAxis(value,[[0,-31],[15,-24],[23,-20],[47,-3],[53,3],[78,20],[81,24],[100,31]]);}
    unmapZ(value){return this.unmapAxis(value,[[0,-29],[20,-17],[24,-14.5],[69,14.5],[70,17],[100,29]]);}
    externalSpec(type){
      const assets={
        home:{url:'https://cdn.mint.gg/owned-artifacts/01f86521f77d99ab808374f23b3f05a418f779b07fdbcda8a597afef3fe38082',extent:7.8},
        cafe:{url:'https://cdn.mint.gg/owned-artifacts/415af433b5aedff34ee3cf16cd2e05400102b698e2a2e60eb72c4853a47b98ce',extent:7.4},
        park:{url:'https://cdn.mint.gg/owned-artifacts/fb8ec645aea6dad4bd7c25dbdc53d7ff3a10fcf6ba54a5ccc8d9d2bdecdc54bf',extent:8.6},
        school:{url:'https://tevy.dev/models/school-building/v1/lod0.glb',extent:8.5},
        shop:{url:'https://cdn.mint.gg/owned-artifacts/c0da32250aca12823141481c2b9d2122c0565b2b34206f823cc590568435c977',extent:7.1},
        studio:{url:'https://cdn.mint.gg/owned-artifacts/8b801bfaa83ecae8a690dcdc4b7215a67402b0dc0d19aa32ad7ccae1f6374aec',extent:6.3}
      };
      return assets[type]||null;
    }
    installGLTFLoader(){
      if(this.gltfLoader||!window.LRSpaceCityGLTFLoader)return;
      try{this.gltfLoader=new window.LRSpaceCityGLTFLoader();this.gltfReady=true;if(this.mode==='city')this.attachAllBuildingAssets();if(this.mode==='interior'&&this.currentInteriorBuilding)this.attachInteriorAsset(this.currentInteriorBuilding);}
      catch(e){console.warn('[SPACE CITY] GLB loader unavailable; using local fallback models.',e);}
    }
    loadExternalScene(url){
      if(this.externalModelCache.has(url))return Promise.resolve(this.externalModelCache.get(url));
      if(this.externalModelPromises.has(url))return this.externalModelPromises.get(url);
      if(!this.gltfLoader)return Promise.reject(new Error('GLB loader is not ready'));
      // Asset endpoints intentionally have no .glb suffix. Fetch binary bytes and
      // parse them explicitly so GLTFLoader never guesses JSON from the URL.
      const promise=fetch(url,{mode:'cors',credentials:'omit',cache:'force-cache'}).then(response=>{
        if(!response.ok)throw new Error('GLB HTTP '+response.status);
        return response.arrayBuffer();
      }).then(buffer=>new Promise((resolve,reject)=>{
        const basePath=url.slice(0,url.lastIndexOf('/')+1);
        this.gltfLoader.parse(buffer,basePath,gltf=>{
          const template=gltf?.scene;
          if(!template){reject(new Error('GLB has no scene'));return;}
          this.externalModelCache.set(url,template);resolve(template);
        },reject);
      }));
      this.externalModelPromises.set(url,promise);promise.catch(()=>this.externalModelPromises.delete(url));return promise;
    }
    furnitureSpec(name){
      const n=String(name||'').toLowerCase();
      if(/沙发|sofa|couch/.test(n))return {url:'https://cdn.mint.gg/owned-artifacts/d1d3217efc8735f9a2af1183b753145da02687d98370f3b348793dca1dc645bc',extent:2.0,rotation:0};
      if(/床|bed/.test(n))return {url:'https://cdn.mint.gg/owned-artifacts/645e19e57d565e7e1c447cf9ca9334d4358e5c28ca4d94e07a556cdb728303f4',extent:2.05,rotation:0};
      if(/餐桌|工作台|课桌|茶几|咖啡桌|coffee table|desk/.test(n))return {url:'https://cdn.mint.gg/owned-artifacts/002327537fa7d8e85e5ce76092439791fd973ed152658e7be66b0e24584eeecf',extent:1.89,rotation:0};
      if(/椅|凳|chair|stool/.test(n))return {url:'https://mint.gg/examples/library-imports/modern-oak-armchair.glb',extent:1.02,rotation:0};
      return null;
    }
    attachFurnitureAsset(group,name){
      if(!this.gltfLoader||!group||group.userData.scFurnitureAssetRequested)return;
      const spec=this.furnitureSpec(name);if(!spec)return;group.userData.scFurnitureAssetRequested=true;
      this.loadExternalScene(spec.url).then(template=>{
        if(!group.parent||this.disposed||this.mode!=='interior')return;
        const model=this.normalizeImportedModel(template,spec.extent);model.rotation.y=spec.rotation||0;
        model.traverse(o=>{if(o.isMesh){o.userData.kind='furniture-hit';o.userData.furnitureName=name;o.userData.scImportedAsset=true;}});
        group.add(model);
        // Keep transparent collision proxies so the existing furniture tap action
        // still works; hide only the old visible primitive replacement.
        group.traverse(o=>{
          if(!o.isMesh||o.userData.scImportedAsset)return;
          if(o.userData.kind==='furniture-hit'){
            const wasArray=Array.isArray(o.material),old=wasArray?o.material:[o.material];
            const copies=old.map(m=>{if(!m)return m;const c=m.clone();c.transparent=true;c.opacity=0;c.colorWrite=false;c.depthWrite=false;return c;});
            o.material=wasArray?copies:copies[0];
          }else o.visible=false;
        });
        group.userData.scFurnitureAssetLoaded=true;
      }).catch(e=>{group.userData.scFurnitureAssetRequested=false;console.warn('[SPACE CITY] Furniture GLB unavailable; detailed local fallback retained.',name,e);});
    }
    normalizeImportedModel(template,extent){
      const model=template.clone(true);const box=new THREE.Box3().setFromObject(model);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());
      const denom=Math.max(size.x,size.z,0.001),scale=extent/denom;model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
      model.traverse(o=>{if(o.isMesh){o.userData.scImportedAsset=true;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;if(o.geometry)o.geometry=o.geometry.clone();const wasArray=Array.isArray(o.material),mats=wasArray?o.material:[o.material];const copies=mats.map(m=>{if(!m)return m;const c=m.clone();if(m.map){c.map=m.map.clone();c.map.needsUpdate=true;}if(m.normalMap){c.normalMap=m.normalMap.clone();c.normalMap.needsUpdate=true;}if(m.roughnessMap){c.roughnessMap=m.roughnessMap.clone();c.roughnessMap.needsUpdate=true;}c.roughness=Math.max(.5,Number(c.roughness)||.75);c.needsUpdate=true;return c;});o.material=wasArray?copies:copies[0];}});
      return model;
    }
    attachBuildingAsset(g,type){
      if(!this.gltfLoader||!g||g.userData.scAssetRequested)return;
      const spec=this.externalSpec(type);if(!spec)return;g.userData.scAssetRequested=true;
      this.loadExternalScene(spec.url).then(template=>{
        if(!g.parent||this.disposed||this.mode!=='city')return;
        const model=this.normalizeImportedModel(template,spec.extent);
        model.traverse(o=>{if(o.isMesh){o.userData.kind='building-hit';o.userData.buildingId=g.userData.id;}});
        g.add(model);
        g.traverse(o=>{if(o.isMesh&&!o.userData.scImportedAsset)o.visible=false;});
        g.userData.scAssetLoaded=true;
      }).catch(e=>{g.userData.scAssetRequested=false;console.warn('[SPACE CITY] Imported building model unavailable; fallback kept.',e);});
    }
    attachAllBuildingAssets(){
      if(!this.gltfLoader||this.mode!=='city')return;
      for(const [key,g] of this.objects.entries())if(key.startsWith('building:')&&g.userData.buildingType)this.attachBuildingAsset(g,g.userData.buildingType);
    }
    attachInteriorAsset(building){
      if(!this.gltfLoader||!building||building.type!=='shop'||this.externalInteriorLoaded||this.mode!=='interior')return;
      this.externalInteriorLoaded=true;
      const url='https://cdn.mint.gg/owned-artifacts/5cadab884f0f9b2e40ee3cf16a46c2464d6fe88b49eb23df1474d86aae9bbd8ed71';
      this.loadExternalScene(url).then(template=>{
        if(this.disposed||this.mode!=='interior'||this.currentInteriorBuilding?.id!==building.id)return;
        const model=this.normalizeImportedModel(template,9.1);model.userData.scImportedAssetRoot=true;
        model.traverse(o=>{if(o.isMesh)o.userData.scImportedAsset=true;});
        this.root.add(model);
        this.root.traverse(o=>{
          if(!o.isMesh||o.userData.scImportedAsset)return;
          let owner=o, resident=false;while(owner&&owner!==this.root){if(owner.userData?.resident){resident=true;break;}owner=owner.parent;}
          if(resident)return;
          if(o.userData.kind==='furniture-hit'){
            const wasArray=Array.isArray(o.material),old=wasArray?o.material:[o.material];const copies=old.map(m=>{const c=m.clone();c.transparent=true;c.opacity=0;c.colorWrite=false;c.depthWrite=false;return c;});o.material=wasArray?copies:copies[0];
          }else o.visible=false;
        });
      }).catch(e=>{this.externalInteriorLoaded=false;console.warn('[SPACE CITY] Clothing-store interior model unavailable; local scene kept.',e);});
    }

    group(parent=this.root){const g=new THREE.Group();parent?.add(g);return g;}
    mesh(geo,material,parent=this.root,x=0,y=0,z=0,cast=true,receive=true){const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=receive;parent?.add(o);return o;}
    sphere(r,c,parent=this.root,x=0,y=0,z=0,sx=1,sy=1,sz=1,segments=24){const o=this.mesh(new THREE.SphereGeometry(r,segments,Math.max(12,Math.floor(segments*.68))),mat(c),parent,x,y,z);o.scale.set(sx,sy,sz);return o;}
    cylinder(rt,rb,h,c,parent=this.root,x=0,y=0,z=0,segments=24){return this.mesh(new THREE.CylinderGeometry(rt,rb,h,segments,1,false),mat(c),parent,x,y,z);}
    curve(points,r,c,parent=this.root,segments=32){const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));return this.mesh(new THREE.TubeGeometry(path,segments,r,8,false),mat(c),parent);}
    softBox(w,h,d,c,parent=this.root,x=0,y=0,z=0,r=.12,bevel=.055){
      const s=new THREE.Shape();const rr=Math.min(r,w/2,h/2);s.moveTo(-w/2+rr,-h/2);s.lineTo(w/2-rr,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+rr);s.lineTo(w/2,h/2-rr);s.quadraticCurveTo(w/2,h/2,w/2-rr,h/2);s.lineTo(-w/2+rr,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-rr);s.lineTo(-w/2,-h/2+rr);s.quadraticCurveTo(-w/2,-h/2,-w/2+rr,-h/2);
      const g=new THREE.ExtrudeGeometry(s,{depth:d,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:Math.min(bevel,d*.22),bevelThickness:Math.min(bevel,d*.22),curveSegments:6});g.translate(0,0,-d/2);
      return this.mesh(g,mat(c),parent,x,y,z);
    }
    lathe(points,c,parent=this.root,x=0,y=0,z=0,segments=28){const geo=new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(p[0],p[1])),segments);return this.mesh(geo,mat(c),parent,x,y,z);}
    limb(a,b,r1,r2,c,parent=this.root,segments=16){
      const p1=new THREE.Vector3(...a),p2=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(p2,p1),len=dir.length();
      const o=this.mesh(new THREE.CylinderGeometry(r2,r1,len,segments,1,false),mat(c),parent);o.position.copy(p1).add(p2).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
      this.sphere(r1,c,parent,...a,1,1,1,segments);this.sphere(r2,c,parent,...b,1,1,1,segments);return o;
    }
    shapeMesh(points,depth,c,parent=this.root,x=0,y=0,z=0,bevel=.04){
      const s=new THREE.Shape();s.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)s.lineTo(points[i][0],points[i][1]);s.closePath();
      const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,steps:1});g.translate(0,0,-depth/2);return this.mesh(g,mat(c),parent,x,y,z);
    }
    label(text,bg='#fffaf3',ink='#5e5360',w=512,h=112){
      const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.clearRect(0,0,w,h);x.shadowColor='rgba(75,67,73,.12)';x.shadowBlur=12;x.fillStyle=bg;x.beginPath();x.roundRect(9,9,w-18,h-18,28);x.fill();x.shadowBlur=0;x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=5;x.stroke();x.fillStyle=ink;x.font='600 43px system-ui,"Microsoft YaHei",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(text||''),w/2,h/2,w-50);
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sp.scale.set(2.7,.58,1);return sp;
    }
    surfaceTexture(base,kind='plaster',seed=1){
      const c=document.createElement('canvas');c.width=512;c.height=512;const x=c.getContext('2d');const rgb=n=>'#'+Number(n).toString(16).padStart(6,'0');const baseColor=typeof base==='number'?rgb(base):String(base||'#ddd4c8');
      const g=x.createLinearGradient(0,0,512,512);g.addColorStop(0,'#ffffff');g.addColorStop(.55,baseColor);g.addColorStop(1,'#d8d0c7');x.fillStyle=g;x.fillRect(0,0,512,512);
      let state=(Number(seed)||1)>>>0;const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
      if(kind==='roof'){
        for(let row=0;row<18;row++){const y=row*30;for(let col=-1;col<12;col++){const xx=col*48+(row%2)*24;x.fillStyle=rand()>.5?'rgba(255,255,255,.13)':'rgba(50,43,41,.08)';x.beginPath();x.roundRect(xx+2,y+2,43,25,5);x.fill();x.strokeStyle='rgba(70,56,49,.20)';x.lineWidth=1;x.stroke();x.beginPath();x.moveTo(xx+5,y+20);x.quadraticCurveTo(xx+22,y+24,xx+40,y+20);x.stroke();}}
      }else if(kind==='wood'){
        for(let i=0;i<95;i++){const y=rand()*512;x.strokeStyle=rand()>.5?'rgba(98,69,50,.10)':'rgba(255,255,255,.13)';x.lineWidth=.5+rand()*2;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(160,y-6,350,y+8,512,y-3);x.stroke();}
        for(let i=0;i<15;i++){const xx=rand()*512,yy=rand()*512;x.strokeStyle='rgba(91,64,49,.10)';x.beginPath();x.ellipse(xx,yy,9+rand()*13,2+rand()*3,rand(),0,Math.PI*2);x.stroke();}
      }else{
        for(let i=0;i<3600;i++){const a=rand(),xx=rand()*512,yy=rand()*512;x.fillStyle=a>.5?'rgba(255,255,255,.10)':'rgba(82,75,69,.035)';x.fillRect(xx,yy,1+rand()*2,1+rand()*2);}
        for(let i=0;i<24;i++){const y=i*22;x.strokeStyle='rgba(255,255,255,.055)';x.lineWidth=1;x.beginPath();x.moveTo(0,y);x.lineTo(512,y);x.stroke();}
      }
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(8,this.renderer?.capabilities?.getMaxAnisotropy?.()||4);return tex;
    }
    addFacadeSurface(g,w,h,d,wall,seed){
      const tex=this.surfaceTexture(wall,'plaster',seed);const side=this.mesh(new THREE.PlaneGeometry(w-.10,h-.10),new THREE.MeshStandardMaterial({map:tex,roughness:.94,metalness:0}),g,0,h/2+.45,d/2+.012,false,true);side.material.side=THREE.DoubleSide;
      const sideTex=this.surfaceTexture(wall,'plaster',seed+11);const flank=this.mesh(new THREE.PlaneGeometry(d-.10,h-.10),new THREE.MeshStandardMaterial({map:sideTex,roughness:.95}),g,w/2+.012,h/2+.45,0,false,true);flank.rotation.y=Math.PI/2;flank.material.side=THREE.DoubleSide;
      return side;
    }
    mount(container,mode){
      if(!container)return false;
      if(this.container===container&&this.mode===mode&&this.renderer)return true;
      this.disposeMain();this.disposed=false;this.container=container;this.mode=mode;container.classList.add('sc3d-host');
      const wrap=document.createElement('div');wrap.className='sc3d-viewport sc3d-deluxe-v3-viewport';wrap.dataset.sc3dMode=mode;container.appendChild(wrap);this.wrap=wrap;
      const bg=mode==='city'?0xe8eee5:0xf2e7df;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(bg);this.scene.fog=new THREE.Fog(bg,62,112);
      this.camera=new THREE.PerspectiveCamera(58,1,.1,180);this.setCamera(mode==='city'?38:18,.76,.84);
      try{this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){console.error('[SPACE CITY REALISM V6] WebGL init failed',e);wrap.innerHTML='<div class="sc3d-fallback">当前浏览器无法启动 3D 场景。可以检查浏览器硬件加速后重试。</div>';return false;}
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));this.renderer.setSize(Math.max(1,wrap.clientWidth),Math.max(1,wrap.clientHeight),false);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
      if('outputColorSpace'in this.renderer)this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
      this.renderer.domElement.className='sc3d-canvas';this.renderer.domElement.setAttribute('aria-label',mode==='city'?'SPACE CITY 可旋转 3D 城市':'SPACE CITY 3D 室内');wrap.appendChild(this.renderer.domElement);this.root=this.group(this.scene);this.addLights();this.addControls();this.addTools();
      if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(wrap);}else{this._resize=()=>this.resize();window.addEventListener('resize',this._resize);}
      this.resize();this.animate();return true;
    }
    addLights(){this.ambient=new THREE.HemisphereLight(0xfffaf3,0x818a80,1.62);this.scene.add(this.ambient);this.sun=new THREE.DirectionalLight(0xffe7d0,2.75);this.sun.position.set(-12,20,12);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.camera.left=-30;this.sun.shadow.camera.right=30;this.sun.shadow.camera.top=30;this.sun.shadow.camera.bottom=-30;this.sun.shadow.bias=-.0003;this.scene.add(this.sun);const fill=new THREE.DirectionalLight(0xd9e9ff,.52);fill.position.set(14,10,-12);this.scene.add(fill);}
    addTools(){
      const bar=document.createElement('div');bar.className='sc3d-tools sc3d-deluxe-v3-tools';bar.innerHTML='<span class="sc3d-hint"><b>SPACE CITY</b><small>拖动旋转 · 双指缩放 · 点击地点</small></span><div class="sc3d-toolset"><button type="button" data-sc3d-action="reset" aria-label="重置视角">⌖</button><button type="button" data-sc3d-action="minus" aria-label="缩小">−</button><button type="button" data-sc3d-action="plus" aria-label="放大">＋</button><button type="button" data-sc3d-action="fullscreen" aria-label="切换沉浸显示">⛶</button></div>';
      bar.addEventListener('pointerdown',e=>e.stopPropagation());bar.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-sc3d-action]');if(!b)return;const a=b.dataset.sc3dAction;if(a==='reset')this.resetView();if(a==='minus')this.zoom(1.15);if(a==='plus')this.zoom(.87);if(a==='fullscreen'){if(document.fullscreenElement)window.LRSpaceCityImmersive?.exit();else window.LRSpaceCityImmersive?.enter(window.LRSpaceCity3DHost?.getDisplayMode?.()||'portrait');}});this.wrap.appendChild(bar);
    }
    addControls(){
      const el=this.renderer.domElement;el.style.touchAction='none';el.addEventListener('contextmenu',e=>e.preventDefault());
      el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture?.(e.pointerId);this.pointerMap.set(e.pointerId,{x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY});this.drag=false;this.down={x:e.clientX,y:e.clientY};if(this.pointerMap.size===2){const a=[...this.pointerMap.values()];this.pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}});
      el.addEventListener('pointermove',e=>{if(!this.pointerMap.has(e.pointerId))return;const p=this.pointerMap.get(e.pointerId),dx=e.clientX-p.lastX,dy=e.clientY-p.lastY;if(this.down&&Math.abs(e.clientX-this.down.x)+Math.abs(e.clientY-this.down.y)>7)this.drag=true;
        if(this.pointerMap.size>=2){const a=[...this.pointerMap.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(this.pinch&&d)this.zoom(this.pinch/d);this.pinch=d;}else{this.spherical.theta-=dx*.006;this.spherical.phi=clamp(this.spherical.phi+dy*.0048,.25,1.38);this.applyCamera();}p.x=e.clientX;p.y=e.clientY;p.lastX=e.clientX;p.lastY=e.clientY;});
      const end=e=>{if(!this.pointerMap.has(e.pointerId))return;this.pointerMap.delete(e.pointerId);if(this.pointerMap.size<2)this.pinch=0;if(!this.pointerMap.size){if(!this.drag&&this.down)this.pick(e);this.down=null;}};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',e=>this.pointerMap.delete(e.pointerId));el.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY>0?1.1:.91)},{passive:false});
    }
    setCamera(r,t,p){this.spherical.radius=clamp(r,12,82);this.spherical.theta=t;this.spherical.phi=clamp(p,.2,1.4);this.applyCamera();}
    applyCamera(){if(!this.camera)return;const s=this.spherical;this.camera.position.set(this.target.x+s.radius*Math.sin(s.phi)*Math.sin(s.theta),this.target.y+s.radius*Math.cos(s.phi),this.target.z+s.radius*Math.sin(s.phi)*Math.cos(s.theta));this.camera.lookAt(this.target);}
    resetView(){this.target.set(0,.48,0);let radius=18;if(this.mode==='city'){const w=Math.max(1,this.wrap?.clientWidth||1),h=Math.max(1,this.wrap?.clientHeight||1),ratio=w/h;radius=ratio<.68?66:ratio<.95?63:ratio>1.7?56:59;this.camera.fov=ratio<.68?57:ratio<.95?55:ratio>1.7?47:50;this.camera.updateProjectionMatrix();}this.setCamera(radius,.76,.84);}
    zoom(f){this.spherical.radius=clamp(this.spherical.radius*f,15,82);this.applyCamera();}
    resize(){if(!this.renderer||!this.wrap)return;const w=Math.max(1,this.wrap.clientWidth),h=Math.max(1,this.wrap.clientHeight),ratio=w/h;this.camera.aspect=ratio;if(this.mode==='city'){this.camera.fov=ratio<.68?57:ratio<.95?55:ratio>1.7?47:50;if(this.worldKey===''){this.spherical.radius=ratio<.68?66:ratio<.95?63:ratio>1.7?56:59;this.applyCamera();}}this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
    animate(){if(this.disposed||!this.renderer||this.paused)return;this.raf=requestAnimationFrame(()=>this.animate());const t=performance.now()/1000;this.animateResidents(t);if(this.weatherPoints){const a=this.weatherPoints.geometry.getAttribute('position');for(let i=0;i<a.count;i++){let y=a.getY(i)- (this.weatherKind==='snow'?.018:this.weatherKind==='wind'?.035:.14);if(y<.16){y=8+Math.random()*2;a.setX(i,(Math.random()-.5)*58);a.setZ(i,(Math.random()-.5)*52);}a.setY(i,y);}a.needsUpdate=true;}this.renderer.render(this.scene,this.camera);}
    setActive(active){this.paused=!active;if(this.paused){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;}else if(!this.raf&&!this.disposed)this.animate();}
    animateResidents(t){for(const o of this.residents.values()){const d=o.userData.resident||{},walking=['walk','run'].includes(d.pose||d.motion?.action),phase=o.userData.phase||0;o.position.y=(walking?.035:.012)*Math.sin(t*(walking?9:1.6)+phase);const p=o.userData.parts;if(p){const s=walking?Math.sin(t*9+phase)*.34:Math.sin(t*1.5+phase)*.018;if(p.leftArm)p.leftArm.rotation.x=s;if(p.rightArm)p.rightArm.rotation.x=-s;if(p.leftLeg)p.leftLeg.rotation.x=-s*.7;if(p.rightLeg)p.rightLeg.rotation.x=s*.7;}}}
    clearRoot(){if(!this.root)return;while(this.root.children.length){const o=this.root.children[this.root.children.length-1];this.root.remove(o);disposeTree(o);}this.objects.clear();this.residents.clear();this.furniture.clear();this.weatherPoints=null;this.groundSurface=null;}
    addGround(){
      const grass=mat(0xb9d2a8),road=mat(0xe5d7bf),edge=mat(0xf7efdf),path=mat(0xd7c6a8),water=mat(0x9bcbd4,.24,.05),bank=mat(0xd6d9bb);
      this.groundSurface=this.mesh(new THREE.PlaneGeometry(76,66),grass,this.root,0,-.12,0,false,true);this.groundSurface.rotation.x=-Math.PI/2;
      const plaza=this.mesh(new THREE.PlaneGeometry(76,2.45),path,this.root,0,-.105,0,false,true);plaza.rotation.x=-Math.PI/2;
      const r1=this.mesh(new THREE.PlaneGeometry(76,2.6),road,this.root,0,-.09,0,false,true);r1.rotation.x=-Math.PI/2;const r2=this.mesh(new THREE.PlaneGeometry(2.4,66),road,this.root,-7.25,-.088,0,false,true);r2.rotation.x=-Math.PI/2;const r3=this.mesh(new THREE.PlaneGeometry(2.4,66),road,this.root,7.25,-.088,0,false,true);r3.rotation.x=-Math.PI/2;
      for(const z of [-1.38,1.38]){const m=this.mesh(new THREE.PlaneGeometry(64,.10),edge,this.root,0,-.078,z,false,false);m.rotation.x=-Math.PI/2;}for(const x of [-1.43,1.43]){const m=this.mesh(new THREE.PlaneGeometry(.10,66),edge,this.root,x,-.078,0,false,false);m.rotation.x=-Math.PI/2;}
      // Curved river with natural banks and stepping-stone edge.
      const pathCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(32.2,-.06,-24),new THREE.Vector3(31.9,-.06,-12),new THREE.Vector3(32.4,-.06,0),new THREE.Vector3(31.8,-.06,12),new THREE.Vector3(32.1,-.06,24)]);
      this.mesh(new THREE.TubeGeometry(pathCurve,64,1.08,18,false),water,this.root,0,0,0,false,false);
      const bankCurve=new THREE.CatmullRomCurve3(pathCurve.points.map(p=>new THREE.Vector3(p.x-1.18,p.y+.01,p.z)));this.mesh(new THREE.TubeGeometry(bankCurve,64,.13,10,false),bank,this.root,0,0,0,false,false);
      // Crosswalks and decorative paving, not a flat pixel grid.
      for(let i=-5;i<=5;i++){const m=this.mesh(new THREE.PlaneGeometry(.38,.075),edge,this.root,i*.52,-.072,-1.34,false,false);m.rotation.x=-Math.PI/2;for(const streetX of [-5.55,5.55]){const n=this.mesh(new THREE.PlaneGeometry(.075,.38),edge,this.root,streetX-1.14,-.071,i*.52,false,false);n.rotation.x=-Math.PI/2;}}
      this.addRoadFurniture();
    }
    makeLeaf(parent,x,y,z,s,c){const o=this.sphere(.22,c,parent,x,y,z,.58,1.45,.48,18);o.rotation.z=(Math.random()-.5)*.7;o.rotation.x=(Math.random()-.5)*.5;return o;}
    tree(x,z,season='spring',scale=1,parent=this.root){const g=this.group(parent);g.position.set(x,0,z);g.scale.setScalar(scale);const trunk=mat(0x98715a),leaf=season==='autumn'?0xd99b68:season==='winter'?0xb8c7c0:season==='summer'?0x709e76:0x8eb68a;
      this.lathe([[.12,0],[.17,.18],[.13,.42],[.1,.78],[.06,1.18],[.04,1.5]],0x98715a,g,0,0,0,14);
      const clusters=[[0,1.58,0,.65],[-.42,1.34,.04,.43],[.38,1.38,-.12,.48],[.05,2.0,-.04,.48],[-.12,1.72,.42,.36]];clusters.forEach(([a,b,c0,r])=>this.sphere(r,leaf,g,a,b,c0,1,.93,.88,22));
      for(let i=0;i<8;i++){const a=i*Math.PI/4;this.makeLeaf(g,Math.cos(a)*.55,1.64+(i%3)*.1,Math.sin(a)*.45,.4,season==='autumn'?0xe8b078:0xb1c99b)}
      if(season==='spring')for(let i=0;i<5;i++){const a=i*Math.PI*2/5;this.sphere(.075,0xf1c7ce,g,Math.cos(a)*.52,1.75,Math.sin(a)*.52,.9,1.1,.9,12)}return g;}
    planter(x,z,scale=1){const g=this.group();g.position.set(x,0,z);g.scale.setScalar(scale);this.lathe([[.22,0],[.27,.08],[.3,.42],[.25,.48],[.23,.5]],0xc58f83,g,0,0,0,20);const soil=this.cylinder(.22,.22,.03,0x77644d,g,0,.46,0,20);for(let i=0;i<7;i++){const a=i*Math.PI*2/7;this.curve([[0,.48,0],[Math.cos(a)*.17,.72,Math.sin(a)*.17],[Math.cos(a)*.25,.88,Math.sin(a)*.25]],.026,0x6c956f,g,10);this.sphere(.13,[0x91b58a,0xd4a4b0,0xe4c78d][i%3],g,Math.cos(a)*.25,.87,Math.sin(a)*.25,.65,1.18,.7,14);}this.root.add(g);}
    lamp(x,z){const g=this.group();this.lathe([[.1,0],[.16,.08],[.09,.16],[.055,1.4],[.08,1.48]],0x74827b,g,0,0,0,16);this.sphere(.19,0xf4e0b4,g,0,1.65,0,.9,1,.9,18);const cap=this.mesh(new THREE.SphereGeometry(.22,18,10,0,Math.PI*2,0,Math.PI*.48),mat(0x74827b),g,0,1.72,0);const light=new THREE.PointLight(0xffe0a6,.25,4);light.position.set(0,1.65,0);g.add(light);g.position.set(x,0,z);this.root.add(g);}
    bench(x,z){const g=this.group();const wood=0xb88969,iron=0x74827a;this.softBox(1.45,.13,.38,wood,g,0,.55,0,.12);this.softBox(1.45,.62,.12,wood,g,0,.86,-.18,.1);for(const xx of [-.55,.55]){this.lathe([[.04,0],[.06,.1],[.055,.5],[.08,.58]],iron,g,xx,0,.08,12);this.lathe([[.04,0],[.06,.1],[.055,.5],[.08,.58]],iron,g,xx,0,-.25,12);}g.position.set(x,0,z);this.root.add(g);}
    makePark(x,z,parent=this.root){const g=this.group(parent);g.position.set(x,0,z);const turf=this.mesh(new THREE.CircleGeometry(2.2,48),mat(0x9fbd91),g,0,-.02,0,false,true);turf.rotation.x=-Math.PI/2;this.cylinder(1.05,1.15,.2,0xd7e1d4,g,0,.12,0,40);this.cylinder(.78,.95,.22,0x9bcbd2,g,0,.31,0,40);this.cylinder(.12,.18,.72,0xb0cbd0,g,0,.73,0,20);for(let i=0;i<6;i++){const a=i*Math.PI/3;this.tree(Math.cos(a)*1.65,Math.sin(a)*1.65,'spring',.5,g);}return g;}
    addRoadFurniture(){for(const [x,z] of [[-11.5,-17],[-11.5,-3],[-11.5,13],[11.5,-17],[11.5,-3],[11.5,13],[-27,-9],[-27,10]])this.lamp(x,z);this.bench(-11.5,6.0);this.bench(11.5,-7.0);this.planter(-11.5,2.4,.9);this.planter(11.5,16.0,.8);}
    buildingBase(g,w,d){this.softBox(w+.34,.24,d+.34,0xd3bea6,g,0,.13,0,.15);this.softBox(w,.20,d,0xb9a48f,g,0,.35,0,.12);}
    makeWindow(g,x,y,z,w=.68,h=.86,trim=0xfff5e9,glass=0xa9cdd3){this.softBox(w+.19,h+.2,.105,trim,g,x,y,z,.075,.025);const pane=this.softBox(w,h,.055,glass,g,x,y,z+.07,.045,.012);pane.material.roughness=.24;pane.material.metalness=.04;pane.material.transparent=true;pane.material.opacity=.48;pane.material.depthWrite=false;pane.material.side=THREE.DoubleSide;this.softBox(.045,h,.025,0xfaf3e9,g,x,y,z+.105,.018,.008);this.softBox(w,.04,.025,0xfaf3e9,g,x,y,z+h*.03+.105,.018,.008);this.softBox(w+.25,.09,.23,0xd4b49a,g,x,y-h*.58,z+.13,.04,.015);}
    addBalcony(g,x,y,z,w=1.05){const metal=0x89938a;this.softBox(w,.08,.5,0xc9b8a5,g,x,y-.42,z,.06);this.softBox(w,.055,.05,metal,g,x,y-.08,z+.23,.025);for(let i=0;i<5;i++){const xx=x-w*.44+i*w*.22;this.cylinder(.022,.022,.38,metal,g,xx,y-.25,z+.23,8);}}
    addAwning(g,width,z,colorA=0xd6a1a6){const stripe=mat(0xfff2e7),base=mat(colorA);this.softBox(width,.16,.72,base,g,0,2.12,z,.08);for(let i=0;i<7;i++){const x=-width/2+(i+.5)*width/7;this.softBox(width/7-.015,.17,.73,i%2?stripe:base,g,x,2.12,z,.045);this.softBox(width/7-.015,.09,.11,i%2?stripe:base,g,x,2.02,z+.34,.035);}}
    createBuilding(b,index){
      const fallback=[{x:15,y:24},{x:47,y:20},{x:78,y:24},{x:23,y:70},{x:53,y:69},{x:81,y:70}][index%6];const px=clamp(Number.isFinite(Number(b.x))?b.x:fallback.x,2,98),py=clamp(Number.isFinite(Number(b.y))?b.y:fallback.y,2,98);const x=this.mapX(px),z=this.mapZ(py),type=b.type||'home';
      if(type==='park'){const p=this.group();p.userData={kind:'building',id:b.id,buildingType:'park'};p.position.set(x,0,z);this.makePark(0,0,p);const tag=this.label(b.name||'中央公园','#f8fff3','#587360');tag.position.set(0,2.6,0);tag.userData.kind='building-hit';tag.userData.buildingId=b.id;p.add(tag);this.objects.set('building:'+b.id,p);this.attachBuildingAsset(p,type);return {x:px,y:py,width:14,height:14};}
      const [wall,trim,roof]=colorMap[type]||colorMap.home;const g=this.group();g.position.set(x,0,z);g.userData={kind:'building',id:b.id,buildingType:type};const w=type==='school'?4.55:type==='studio'?4.05:3.9,d=3.45,h=type==='school'?4.05:3.25;
      this.buildingBase(g,w,d);this.softBox(w,h,d,wall,g,0,h/2+.45,0,.24,.07);this.addFacadeSurface(g,w,h,d,wall,index+7);this.softBox(w+.22,.16,d+.18,trim,g,0,h+.54,0,.08,.025);
      // Gabled roof with a fine tile texture, softened eaves and ridge cap.
      const roofShape=[[ -w/2-.18,h+.54 ],[0,h+1.35],[w/2+.18,h+.54]];const roofMesh=this.shapeMesh(roofShape,d+.42,roof,g,0,0,0,.06);roofMesh.position.y=0;roofMesh.material.dispose();roofMesh.material=new THREE.MeshStandardMaterial({map:this.surfaceTexture(roof,'roof',index+19),roughness:.9,metalness:.015,side:THREE.DoubleSide});
      this.curve([[-w/2-.18,h+.55,-d/2-.22],[0,h+1.35,-d/2-.22],[w/2+.18,h+.55,-d/2-.22]],.045,trim,g,36);this.curve([[-w/2-.18,h+.55,d/2+.22],[0,h+1.35,d/2+.22],[w/2+.18,h+.55,d/2+.22]],.045,trim,g,36);
      this.softBox(w+.35,.13,.25,trim,g,0,h+.6,d/2+.06,.08,.025);
      // Ground-floor facade and upper windows.
      const front=d/2+.14;
      if(['cafe','shop','studio'].includes(type)){
        this.makeWindow(g,-.93,1.53,front,1.05,1.35,trim,0xa6c9ca);this.makeWindow(g,.93,1.53,front,1.05,1.35,trim,0xa6c9ca);for(const xx of [-1.28,1.28]){this.softBox(.58,.12,.28,0x8e7c6d,g,xx,.83,front-.22,.035,.01);for(let k=0;k<3;k++)this.softBox(.105,.23,.12,[0xd6a4a7,0xb5c0a9,0xc7b7d1][k],g,xx-.18+k*.18,1.0,front-.16,.025,.006);}
        this.softBox(.74,1.54,.17,0x8d6757,g,0,1.27,front+.09,.08);this.softBox(.52,1.23,.05,0xd2b49b,g,0,1.27,front+.19,.04);
        this.cylinder(.045,.045,.14,0xd2b88e,g,.2,1.25,front+.24,10);
        this.addAwning(g,type==='studio'?3.0:3.25,front+.45,type==='cafe'?0xa8b6a5:type==='shop'?0xc5a49a:0xaaa0b5);
        // Upper-storey windows and shallow balconies make the storefront read as a lived-in building.
        for(const xx of [-1.12,1.12]){this.makeWindow(g,xx,2.72,front-.02,.76,.78,trim,0x9fb8b8);this.addBalcony(g,xx,2.53,front+.2,.92);}
      }else{
        for(let floor=0;floor<2;floor++)for(let col=0;col<3;col++){const wx=(col-1)*1.06,wy=1.18+floor*1.12;this.makeWindow(g,wx,wy,front,.62,.72,trim,0xa8cbd0);if(floor===0&&col===1)this.addBalcony(g,wx,wy-.03,front+.23,.82);}
        this.softBox(.8,1.45,.16,0x98745f,g,0,1.05,front+.1,.08);this.softBox(.55,1.07,.055,0xd3b49b,g,0,1.05,front+.2,.04);this.sphere(.045,0xd6b57c,g,.22,1.0,front+.24,.9,1,1,12);
      }
      // Floor cornices, roof edge detail, downspouts and wall lighting.
      for(const yy of [1.02,2.23])this.softBox(w+.08,.075,.08,trim,g,0,yy,front+.035,.03,.015);
      for(const xx of [-w/2+.12,w/2-.12]){this.lathe([[.035,0],[.05,.12],[.035,h+.1],[.045,h+.2]],trim,g,xx,.4,front+.18,10);this.sphere(.09,0xffe6b2,g,xx,2.5,front+.23,.75,1,.65,12);}
      // Signboards use a soft lit backing and real text texture.
      const signBg=type==='cafe'?0x8b6d61:type==='shop'?0xb77f89:type==='school'?0x8099ac:type==='studio'?0x8d7aa4:0xa9857a;
      this.softBox(type==='school'?2.5:2.15,.48,.13,signBg,g,0,h+.05,front+.12,.09,.025);const sign=this.label(b.name||'生活空间','#fffaf2',type==='school'?'#5f7181':'#6b5a5d',512,112);sign.scale.set(type==='school'?2.25:1.95,.42,1);sign.position.set(0,h+.08,front+.22);g.add(sign);
      // Architectural finishing: downpipes, corner pilasters, wall lamps, steps and roof vents.
      for(const xx of [-w/2+.12,w/2-.12]){this.lathe([[.035,0],[.045,.18],[.04,h+.48],[.055,h+.62]],0x857d75,g,xx,.38,front+.22,10);this.sphere(.06,0xffe5b9,g,xx,2.5,front+.24,.8,1,.7,12);}
      for(const xx of [-.72,.72]){this.softBox(.12,.32,.12,0x8f9b9a,g,xx,.23,front+.24,.04,.01);this.softBox(.62,.08,.55,0xd0c1ae,g,xx,.12,front+.42,.05,.01);}
      this.softBox(1.25,.12,.68,0xd0c2b5,g,0,.09,front+.55,.07,.02);
      for(const xx of [-.95,.95]){this.softBox(.52,.26,.2,0xe7e5dd,g,xx,h-.03,-d/2-.14,.07,.02);this.softBox(.36,.045,.12,0x8b9694,g,xx,h+.11,-d/2-.11,.025,.01);}
      for(let i=0;i<3;i++){const x0=-.28+i*.28;this.sphere(.035,0x9eaa9e,g,x0,h+1.02,-.15,.8,1.15,.8,10);}
      // Flower boxes with stems and small flowers below each storefront window.
      for(const xx of [-1.35,1.35]){this.softBox(.82,.18,.26,0xc6a18e,g,xx,.48,front+.18,.07);for(let j=0;j<4;j++){const fx=xx+(j-1.5)*.16;this.curve([[fx,.56,front+.18],[fx+.025,.78,front+.2],[fx+.05,.88,front+.2]],.018,0x789b77,g,10);this.sphere(.075,[0xd79eae,0xe5c99a,0xa8c5a2,0xc0a5d5][j],g,fx+.05,.88,front+.2,.9,1.1,.85,12);}}
      if(type==='cafe'){this.softBox(1.3,.11,.75,0xa77f6b,g,0,.18,front+.85,.08);for(const xx of [-.48,.48])this.cylinder(.045,.055,.9,0x90745f,g,xx,.55,front+.8,12);for(const [cx,cz] of [[-2.15,1.1],[2.1,1.1]]){this.planterAt(g,cx,.02,cz,.65);}}
      if(type==='shop'){this.softBox(2.6,.11,.18,0xc28b94,g,0,2.55,front+.3,.06);for(let i=0;i<4;i++)this.sphere(.12,[0xf7d9b0,0xf4e9ce,0xd9e6d3,0xe8cbdc][i],g,-.9+i*.6,2.65,front+.32,1,1,1,14);}
      if(type==='school'){for(const xx of [-1.25,1.25])this.addBalcony(g,xx,2.43,front+.22,.95);this.softBox(1.1,.32,.13,0x869ca8,g,0,2.95,front+.16,.08);}
      if(type==='studio'){this.softBox(1.8,.09,.13,0x8d7aa4,g,0,1.15,front+.25,.05);for(let i=0;i<3;i++){const x0=-.5+i*.5;this.sphere(.11,[0xc9addb,0xe4c39a,0xa6c7b6][i],g,x0,1.58,front+.25,1,1.2,1,14);}}
      g.traverse(o=>{if(o.isMesh||o.isSprite){o.userData.kind='building-hit';o.userData.buildingId=b.id;}});this.objects.set('building:'+b.id,g);this.attachBuildingAsset(g,type);return {x:px,y:py,width:14,height:14};
    }
    planterAt(parent,x,y,z,s=1){const g=this.group(parent);g.position.set(x,y,z);g.scale.setScalar(s);this.lathe([[.17,0],[.23,.06],[.25,.32],[.21,.38]],0xc58f83,g,0,0,0,18);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;this.curve([[0,.34,0],[Math.cos(a)*.11,.62,Math.sin(a)*.1],[Math.cos(a)*.2,.75,Math.sin(a)*.2]],.025,0x739477,g,10);this.sphere(.12,0x91b58c,g,Math.cos(a)*.2,.74,Math.sin(a)*.2,.7,1.2,.7,12);}return g;}
    cityKey(w){return [w.id,w.map?.activeArea||'',w.settings?.season||'spring',(w.map?.buildings||[]).map(b=>[b.id,b.type,b.x,b.y,b.name].join(':')).join('|')].join('::');}
    buildCity(w){this.clearRoot();this.addGround();const active=w.map?.activeArea||'中心城区';const list=(w.map?.buildings||[]).filter(b=>!b.area||b.area===active);list.forEach((b,i)=>this.createBuilding(b,i));const season=w.settings?.season||'spring';for(const [x,z,s] of [[-27,-22,.92],[-27,22,1.05],[-13,-25,.75],[13,25,.78],[0,-25,.7],[0,25,.72]])this.tree(x,z,season,s);this.addWeather(w.settings?.weather||'sunny');this.updateLighting(w.worldNow,w.settings?.weather,season);this.worldKey=this.cityKey(w);this.cityWorld=w;this.attachAllBuildingAssets();}
    updateLighting(time,weather,season){if(!this.sun||!this.ambient)return;const d=new Date(Number(time)||Date.now()),h=d.getHours()+d.getMinutes()/60,night=h<5.6||h>19.2,late=(h<8||h>17.2)&&!night;this.sun.intensity=night?.72:late?1.5:2.4;this.ambient.intensity=night?1.05:1.45;this.sun.color.set(night?0xc8d4ef:late?0xffd0ac:0xffedcf);const bg=night?0x8595ad:weather==='cloudy'?0xd3dcd5:season==='winter'?0xe6edef:0xe8eee5;this.scene.background.setHex(bg);this.scene.fog.color.setHex(bg);if(weather!==this.weatherKind)this.addWeather(weather||'sunny');}
    addWeather(kind){if(this.weatherPoints){this.root.remove(this.weatherPoints);disposeTree(this.weatherPoints);this.weatherPoints=null;}this.weatherKind=kind;if(!['rain','snow','wind'].includes(kind))return;const count=kind==='rain'?230:kind==='snow'?95:35,pts=[];for(let i=0;i<count;i++)pts.push((Math.random()-.5)*58,Math.random()*10,(Math.random()-.5)*52);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const p=new THREE.Points(geo,new THREE.PointsMaterial({color:kind==='rain'?0xb8d7e5:0xffffff,size:kind==='rain'?.045:.085,transparent:true,opacity:.76,sizeAttenuation:true}));this.root.add(p);this.weatherPoints=p;}
    makeCharacter(resident,outfitOverride,parent=this.root){
      const r=resident||{},o={...(r.outfit||{}),...(outfitOverride||{})};const g=this.group(parent);g.userData.resident=r;
      const skin=hex(o.skin,'#f1c9ac'),hair=hex(o.hairColor,'#463843'),top=hex(o.topColor,'#c7a5d1'),bottom=hex(o.bottomColor,'#667d9b'),outer=hex(o.outerColor,'#b59ab9'),shoe=hex(o.shoeColor,'#f5eee4'),acc=hex(o.accessoryColor,'#d3ae76');
      const skinMat=mat(skin),hairMat=mat(hair,.9),clothMat=mat(top,.91),bottomMat=mat(bottom,.9),shoeMat=mat(shoe,.66),accent=mat(acc,.38,.25),eyeMat=mat(0x342c35,.42),white=mat(0xfffdfb,.3),blush=mat(0xe8a6a1,.8);
      // soft contact shadow and a refined doll-like silhouette
      const shadow=this.mesh(new THREE.CircleGeometry(.42,32),new THREE.MeshBasicMaterial({color:0x4b4d4b,transparent:true,opacity:.15,depthWrite:false}),g,0,.025,0,false,false);shadow.rotation.x=-Math.PI/2;
      const female=/female|女性|feminine/i.test(String(r.gender||o.bodyShape||''));const shoulder=female?.26:.29,waist=female?.205:.235,hip=female?.285:.265;
      // Torso is a sculpted lathed garment silhouette, not a rectangular block.
      const torsoPts=[[0,.56],[.19,.56],[hip,.66],[waist,.86],[shoulder,1.12],[.30,1.28],[0,1.3]];this.lathe(torsoPts,o.dress?top:top,g,0,0,0,36);
      const neck=this.lathe([[.085,1.22],[.09,1.37],[.075,1.48],[0,1.48]],skin,g,0,0,0,24);
      // head / face
      const head=this.sphere(.355,skin,g,0,1.72,.04,.93,1.08,.85,32);if(o.faceShape==='round')head.scale.set(.97,1.0,.86);if(o.faceShape==='soft-square')head.scale.set(.99,1.02,.86);
      this.sphere(.075,skin,g,-.345,1.69,.02,.85,1.05,.72,18);this.sphere(.075,skin,g,.345,1.69,.02,.85,1.05,.72,18);
      // nose and soft cheek tint
      this.sphere(.036,skin,g,0,1.61,.355,.7,.85,.72,16);this.sphere(.065,0xeaa4a0,g,-.225,1.52,.285,.9,.5,.35,16);this.sphere(.065,0xeaa4a0,g,.225,1.52,.285,.9,.5,.35,16);
      // Large but understated eyes, upper lashes and expression-aware mouth.
      const eyeY=1.71+(o.eyeShape==='down' ? -.018 : 0), eyeX=o.eyeShape==='narrow'?.155:.145, eyeScale=o.eyeShape==='round'?1.18:o.eyeShape==='narrow'?.78:.94;
      for(const x of [-eyeX,eyeX]){this.sphere(.064,white,g,x,eyeY,.34,.78,eyeScale,.38,18);this.sphere(.039,eyeMat,g,x,eyeY-.004,.371,.82,1.05,.38,16);this.sphere(.014,white,g,x-.012,eyeY+.018,.387,.8,1,.5,12);const brow=o.browShape==='straight'?[[x-.075,eyeY+.105,.34],[x,eyeY+.108,.36],[x+.075,eyeY+.105,.34]]:o.browShape==='arched'?[[x-.075,eyeY+.085,.34],[x,eyeY+.14,.36],[x+.075,eyeY+.085,.34]]:[[x-.075,eyeY+.07,.34],[x,eyeY+.092,.36],[x+.075,eyeY+.065,.34]];this.curve(brow,.012,hair,g,12);}
      this.curve([[-.07,1.48,.356],[0,1.465,.365],[.07,1.48,.356]],.012,0xb66b70,g,12);
      if(o.expression==='happy'||o.expression==='laugh')this.curve([[-.09,1.48,.36],[0,1.43,.38],[.09,1.48,.36]],.019,0xa95862,g,16);
      // Hair cap, layered fringe and style-specific silhouette.
      this.sphere(.38,hair,g,0,1.98,-.015,1,.57,.92,28);this.sphere(.29,hair,g,-.26,1.84,-.015,.6,1.05,.72,22);this.sphere(.29,hair,g,.26,1.84,-.015,.6,1.05,.72,22);
      const hs=String(o.hair||'hair-wave');
      // fringe strands are individually curved, giving the hair a designed shape
      for(let i=0;i<5;i++){const x=-.23+i*.115,drop=(i===2?.10:i%2?.03:.07);this.curve([[x-.06,2.01,.285],[x-.025,1.97-drop,.34],[x+.02,1.85-drop,.345]],.055,hair,g,18);}
      const long=/long|wave|curl|middle|ponytail|twin|braid|frenchbraid|halfup|wolf|mullet|curtain/.test(hs);
      if(long){this.sphere(.27,hair,g,-.3,1.42,-.08,.72,1.85,.8,22);this.sphere(.27,hair,g,.3,1.42,-.08,.72,1.85,.8,22);}
      if(/long|middle/.test(hs)){for(const x of [-.27,.27])this.curve([[x,1.92,-.12],[x*1.1,1.56,-.18],[x*1.05,.96,-.15],[x*.92,.72,-.10]],.105,hair,g,28);}
      if(/wave|curl/.test(hs)){for(const x of [-.31,.31])for(let j=0;j<3;j++){this.sphere(.15,hair,g,x+(j%2?-.06:.04),1.2-j*.15,-.08,.8,1.1,.8,18);}}
      if(/ponytail/.test(hs)){const side=hs.includes('low')?.22:.4;this.sphere(.14,hair,g,side,1.62,-.3,.8,1.1,.8,18);this.curve([[side,1.58,-.25],[side+.14,1.28,-.35],[side+.1,.95,-.38]],.09,hair,g,18);}
      if(/twin/.test(hs)){for(const x of [-.42,.42]){this.sphere(.17,hair,g,x,1.82,-.08,1,1.1,.9,18);this.curve([[x,1.7,-.08],[x*1.2,1.35,-.12],[x*1.05,1.08,-.18]],.085,hair,g,18);}}
      if(/bun/.test(hs)){this.sphere(.17,hair,g,0,2.22,-.13,1,1,1,18);}
      if(/braid/.test(hs)){for(const x of [-.3,.3])for(let j=0;j<5;j++)this.sphere(.095,hair,g,x,1.44-j*.13,-.16,.8,1.15,.8,14);}
      if(/wolf|mullet/.test(hs)){for(const x of [-.29,.29])this.curve([[x,1.88,-.16],[x*1.05,1.35,-.24],[x*1.1,.83,-.12]],.09,hair,g,20);}
      if(/curtain|middle/.test(hs)){this.curve([[0,2.03,.29],[-.09,1.91,.34],[-.12,1.77,.33]],.048,hair,g,16);this.curve([[0,2.03,.29],[.09,1.91,.34],[.12,1.77,.33]],.048,hair,g,16);}
      if(/bob/.test(hs)){for(const side of [-1,1]){this.curve([[side*.29,1.89,-.06],[side*.38,1.58,-.11],[side*.34,1.16,-.02]],.095,hair,g,24);this.sphere(.12,hair,g,side*.31,1.18,-.02,.82,.72,.8,18);}}
      if(/pixie|sidepart|short/.test(hs)){this.curve([[-.28,1.91,.08],[-.17,1.82,.34],[.02,1.77,.35],[.23,1.9,.22]],.06,hair,g,18);if(/sidepart/.test(hs))this.curve([[.12,2.08,.22],[.03,1.98,.35],[-.14,1.91,.34]],.045,hair,g,16);}
      // Lower body and legs; dress / skirts have a softer flared silhouette.
      const dress=String(o.dress||'');const isDress=!!dress&&dress!=='none';const bottomType=String(o.bottom||'bottom-pants');
      if(isDress){this.lathe([[0,.43],[.23,.43],[.34,.56],[.4,.95],[.32,1.2],[0,1.2]],top,g,0,0,0,36);this.curve([[-.3,.63,.04],[-.2,.58,.18],[0,.57,.21],[.2,.58,.18],[.3,.63,.04]],.012,0xf3dfe2,g,20);}
      else if(/skirt|pleated|long-skirt|culottes/.test(bottomType)){const length=/long-skirt/.test(bottomType)?.72:.44;this.lathe([[0,.14],[.18,.14],[.27,.24],[.37,.14+length],[.31,.14+length],[0,.14+length]],bottom,g,0,0,0,36);for(let i=0;i<12;i++){const a=i*Math.PI*2/12;this.curve([[Math.cos(a)*.24,.34,Math.sin(a)*.22],[Math.cos(a)*.31,.3+length*.45,Math.sin(a)*.28],[Math.cos(a)*.36,.14+length,Math.sin(a)*.31]],.008,0xffffff,g,12);}}
      else{for(const x of [-.13,.13]){const short=/shorts/.test(bottomType),bottomY=short?.18:.06,topY=short?.63:.67;this.limb([x,topY,0],[x*1.04,bottomY+.12,0],.125,.09,bottom,g,18);}}
      // upper garment is layered over the body and tailored by silhouette
      if(!isDress){if(/shirt|blouse|cardigan|sailor|polo/.test(String(o.top||''))){this.softBox(.49,.58,.35,top,g,0,.93,.006,.12,.035);this.curve([[-.11,1.18,.19],[0,1.08,.21],[.11,1.18,.19]],.012,0xfff3e8,g,16);}else if(/hoodie|sweater|knit|turtleneck/.test(String(o.top||''))){this.softBox(.55,.66,.39,top,g,0,.94,0,.18,.06);this.curve([[-.16,.68,.19],[0,.65,.22],[.16,.68,.19]],.018,0xe9dfe7,g,16);}else{this.softBox(.51,.6,.35,top,g,0,.94,.01,.14,.05);}
      }
      // shoulder and sleeve shape, articulated for idle/walking motion
      const leftArm=this.group(g),rightArm=this.group(g);leftArm.position.set(-.28,1.15,0);rightArm.position.set(.28,1.15,0);
      this.limb([0,0,0],[-.02,-.34,.01],.105,.078,top,leftArm,18);this.limb([-.02,-.34,.01],[.02,-.62,.03],.075,.062,skin,leftArm,16);
      this.limb([0,0,0],[.02,-.34,.01],.105,.078,top,rightArm,18);this.limb([.02,-.34,.01],[-.02,-.62,.03],.075,.062,skin,rightArm,16);
      // Outerwear, separate lapels and cuffs
      if(o.outer&&o.outer!=='outer-none'){this.softBox(.62,.72,.43,outer,g,0,.93,-.02,.17,.06);for(const x of [-.34,.34])this.curve([[x,.91,.16],[x*.9,.55,.16],[x*.85,.3,.1]],.078,outer,g,18);this.curve([[-.13,1.25,.23],[0,1.12,.26],[.13,1.25,.23]],.018,0xf3e9e3,g,18);for(const y of [.82,.98])this.sphere(.023,accent,g,.12,y,.25,1,1,1,10);}
      // Shoes are styled separately: sneaker, loafer, boots and sandals
      for(const x of [-.13,.13]){const boot=/boots/.test(String(o.shoes||'')),sandal=/sandal/.test(String(o.shoes||''));this.sphere(boot?.13:.12,shoe,g,x,.075,.11,1.25,.58,1.65,18);if(boot)this.limb([x,.16,.03],[x,.34,.02],.085,.07,shoe,g,14);if(sandal)this.curve([[x-.07,.12,.17],[x,.16,.2],[x+.07,.12,.17]],.018,acc,g,12);}
      // Clothing details: collar, buttons, seams, cuffs and bag straps
      const seam=mat(0xffffff,.94);this.curve([[-.17,1.18,.195],[0,1.12,.22],[.17,1.18,.195]],.012,seam,g,18);for(let i=0;i<3;i++)this.sphere(.018,0xf8eee3,g,0,.97-i*.12,.205,1,1,1,10);
      // Jewelry and accessories
      const accessory=String(o.accessory||'');
      if(accessory.includes('glasses')){const f=mat(acc,.4,.22);for(const x of [-.145,.145]){const ring=this.mesh(new THREE.TorusGeometry(.09,.012,8,28),f,g,x,1.7,.39);ring.scale.set(1.1,.82,1);}this.curve([[-.05,1.7,.39],[0,1.72,.405],[.05,1.7,.39]],.012,acc,g,12);}
      if(accessory.includes('hat')||accessory.includes('beret')||o.hat){this.sphere(.29,acc,g,0,2.11,-.02,1.2,.35,.95,24);this.sphere(.23,acc,g,.04,2.13,.02,1.05,.24,.9,20);}
      if(accessory.includes('ribbon')){for(const side of [-1,1]){const bow=this.mesh(new THREE.SphereGeometry(.1,16,12),mat(acc),g,side*.16,2.02,.25);bow.scale.set(1.3,.65,.35);bow.rotation.z=side*.3;}this.sphere(.045,0xffe7eb,g,0,2.02,.27,.9,1,.5,12);}
      if(accessory.includes('earrings'))for(const x of [-.34,.34]){const e=this.mesh(new THREE.TorusGeometry(.045,.012,7,16),accent,g,x,1.57,.08);e.rotation.x=Math.PI/2;this.sphere(.035,acc,g,x,1.49,.08,.85,1,.85,10);}
      if(accessory.includes('necklace')){this.curve([[-.18,1.29,.2],[-.12,1.15,.24],[0,1.1,.25],[.12,1.15,.24],[.18,1.29,.2]],.014,acc,g,28);this.sphere(.035,0xf0d19c,g,0,1.1,.27,1,1,1,12);}
      if(accessory.includes('bag')){const bag=this.group(g);this.softBox(.24,.32,.16,0xb98d83,bag,.42,.79,-.06,.075);this.curve([[.27,1.1,-.08],[.42,1.2,-.08],[.52,.98,-.08],[.48,.82,-.08]],.018,acc,bag,22);}
      // A subtle nameplate only in world views; wardrobe preview hides it via CSS.
      const nm=this.label(safeName(r.name||'居民'),'#fffaf4','#60555f',384,88);nm.scale.set(1.35,.28,1);nm.position.set(0,2.46,0);g.add(nm);g.userData.label=nm;
      g.userData.kind='resident-hit';g.userData.residentId=String(r.id||'');g.userData.parts={leftArm,rightArm};g.userData.phase=Math.random()*6;g.userData.appearanceKey=JSON.stringify({outfit:o,kind:r.kind,gender:r.gender});g.traverse(o2=>{if(o2.isMesh||o2.isSprite){o2.userData.kind='resident-hit';o2.userData.residentId=String(r.id||'');}});return g;
    }
    syncResidents(w,mode='city',interiorId=''){
      const used=new Set();for(const r of w?.residents||[]){if(mode==='interior'&&(r.buildingId||r.homeId||'home')!==interiorId)continue;const id=String(r.id),look=JSON.stringify({outfit:r.outfit||{},kind:r.kind,gender:r.gender});let g=this.residents.get(id);if(!g||g.userData.appearanceKey!==look){if(g){this.root.remove(g);disposeTree(g);}g=this.makeCharacter(r);this.root.add(g);this.residents.set(id,g);}used.add(id);g.userData.resident=r;const p=mode==='city'?(r.position||{x:50,y:60}):(r.roomPosition||{x:18,y:78});if(mode==='city')g.position.set(this.mapX(clamp(p.x,2,98)),.005,this.mapZ(clamp(p.y,2,98)));else g.position.set((clamp(p.x,5,95)-50)*.09,.005,(clamp(p.y,5,95)-50)*.065);g.scale.setScalar(mode==='city'?.78:.96);g.visible=true;if(g.userData.label)g.userData.label.visible=true;}
      for(const [id,g] of [...this.residents.entries()])if(!used.has(id)){this.root.remove(g);disposeTree(g);this.residents.delete(id);}
    }
    renderCity(w){if(!w)return null;const key=this.cityKey(w);if(this.mode!=='city'||this.worldKey!==key||!this.renderer){if(!this.mount($('scTownMap'),'city'))return null;this.buildCity(w);this.syncResidents(w,'city');this.resetView();}else{this.syncResidents(w,'city');this.updateLighting(w.worldNow,w.settings?.weather,w.settings?.season);}this.cityWorld=w;return this.layout(w);}
    layout(w){const out={};(w.map?.buildings||[]).filter(b=>!b.area||b.area===(w.map.activeArea||'中心城区')).forEach((b,i)=>{const f=[{x:15,y:24},{x:47,y:20},{x:78,y:24},{x:23,y:70},{x:53,y:69},{x:81,y:70}][i%6],x=Number.isFinite(Number(b.x))?Number(b.x):f.x,y=Number.isFinite(Number(b.y))?Number(b.y):f.y;out[b.id]={left:x-6,right:x+6,top:y-6,bottom:y+6,displayX:this.mapX(x),displayZ:this.mapZ(y)};});return out;}
    buildInteriorBase(b){
      const wall=mat(0xf4e8df),side=mat(0xe8d9d0),floor=mat(0xc99f7c),trim=mat(0xb88d70),glass=mat(0xa8cbd2,.24,.05);this.softBox(12,.22,9,floor,this.root,0,-.14,0,.08);
      this.softBox(12,4.8,.22,wall,this.root,0,2.28,-4.45,.09);this.softBox(.22,4.8,9,side,this.root,-5.9,2.28,0,.09);
      // soft oak floor planks, separated by fine shadow lines
      for(let z=-3.85;z<4;z+=.39)this.softBox(11.7,.014,.018,0xb88f70,this.root,0,.005,z,.006,.002);
      // wide Korean-apartment picture window and sheer curtains
      this.softBox(3.85,2.25,.14,trim,this.root,-1.8,2.83,-4.28,.08);this.softBox(3.53,1.96,.04,glass,this.root,-1.8,2.83,-4.18,.045);for(const x of [-3,-1.8,-.6])this.softBox(.045,1.95,.035,0xfff7ed,this.root,x,2.83,-4.12,.02,.008);
      for(const x of [-4,.35]){const curtain=this.group();this.softBox(.34,2.35,.11,0xd9c4b7,curtain,0,0,0,.1);for(let i=0;i<4;i++)this.curve([[x-.15+i*.09,4.0,-4.1],[x-.15+i*.09,2.8,-4.08],[x-.12+i*.09,1.65,-4.1]],.012,0xc9b3a9,curtain,18);curtain.position.set(x,0,0);this.root.add(curtain);}
      this.softBox(1.15,2.48,.15,0xa77e68,this.root,4.45,1.44,-4.28,.08);this.softBox(.9,2.2,.04,0xc7a48d,this.root,4.45,1.44,-4.17,.05);
      // warm rug and wall art
      const rug=this.mesh(new THREE.CircleGeometry(2.2,48),mat(0xe7d7ca),this.root,0,.01,.65,false,true);rug.scale.set(1.35,.7,1);rug.rotation.x=-Math.PI/2;
      this.softBox(1.05,1.22,.09,0xfff8ed,this.root,4.48,3.1,-4.25,.04);this.softBox(.83,.98,.035,0xa5c2bb,this.root,4.48,3.1,-4.18,.02);this.softBox(.12,.09,.04,0xd4b78c,this.root,4.2,3.4,-4.14,.02);
      const sign=this.label(b.name||'温馨小屋','#fff8ef','#66565c');sign.position.set(0,4.05,-4.2);sign.scale.set(2,.42,1);this.root.add(sign);
    }
    makeSofa(g){const fabric=0xc9a0a2,linen=0xf4e9de,wood=0xb98d6e;this.softBox(2.18,.32,.92,wood,g,0,.42,0,.15);this.softBox(2.12,.44,.82,fabric,g,0,.7,.05,.2);this.softBox(2.05,.7,.24,fabric,g,0,1.04,-.36,.16);for(const x of [-.97,.97]){this.softBox(.28,.64,.92,fabric,g,x,.78,.02,.13);this.softBox(.22,.18,.7,linen,g,x,.68,.05,.08);}for(const x of [-.67,0,.67]){const p=this.softBox(.58,.25,.56,linen,g,x,.99,.19,.12);p.rotation.z=x*.025;this.curve([[x-.2,1.02,.48],[x,1.1,.49],[x+.2,1.02,.48]],.008,0xd5c4b9,g,16);}for(const x of [-.83,.83])for(const z of [-.32,.32])this.lathe([[.055,0],[.065,.08],[.045,.34]],wood,g,x,.05,z,12);}
    makeBed(g){const wood=0xb68b6f,linen=0xf4e8dc,quilt=0xd9c2c8;this.softBox(2.3,.23,2.6,wood,g,0,.22,0,.12);this.softBox(2.23,.22,2.52,linen,g,0,.47,.03,.18);this.softBox(2.14,.25,1.52,quilt,g,0,.62,.43,.16);this.softBox(2.32,1.15,.18,wood,g,0,.83,-1.25,.09);for(const x of [-.61,.61]){this.softBox(.78,.18,.48,0xfff8ef,g,x,.87,-.79,.17);this.curve([[x-.2,.94,-.72],[x,.97,-.58],[x+.2,.94,-.72]],.008,0xd1c2b8,g,14);}for(const x of [-.95,.95])for(const z of [-1.08,1.08])this.lathe([[.05,0],[.07,.09],[.055,.22]],wood,g,x,.02,z,12);for(let i=0;i<4;i++){const x=-.75+i*.5;this.curve([[x,.75,1.06],[x+.12,.78,.8],[x+.15,.73,.57]],.009,0xece0d8,g,12);}}
    makeTable(g,round=false){const wood=0xc29a76,metal=0x927b70;if(round){this.cylinder(.93,.98,.14,wood,g,0,1.04,0,40);this.lathe([[.13,0],[.19,.12],[.16,.82],[.24,.92]],metal,g,0,.05,0,24);this.softBox(.62,.09,.22,0xf2e8da,g,0,1.16,.16,.08);}
      else{this.softBox(1.7,.14,.95,wood,g,0,1.03,0,.17);for(const x of [-.69,.69])for(const z of [-.34,.34])this.lathe([[.055,0],[.08,.12],[.07,.88]],metal,g,x,.05,z,14);this.softBox(.54,.08,.34,0xf4eadd,g,.28,1.15,.02,.09);}}
    makePlant(g){this.lathe([[.16,0],[.23,.08],[.25,.44],[.2,.48]],0xc58f83,g,0,0,0,24);this.lathe([[.02,.43],[.025,.73],[.018,1.15]],0x719775,g,0,.45,0,12);for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*.25,z=Math.sin(a)*.23;this.curve([[0,.52,0],[x*.45,.85,z*.45],[x,.95,z]],.025,0x739b78,g,16);this.sphere(.2,[0x9fbd91,0xa9c99b,0xd6aeb6][i%3],g,x,.94,z,.55,1.2,.42,16);}}
    makeShelf(g){const wood=0xb98b6c,frame=0x9c755d;this.softBox(1.23,2.15,.4,frame,g,0,1.08,0,.1);this.softBox(1.08,1.98,.08,wood,g,0,1.08,.22,.05);for(let y of [.42,.88,1.34,1.8]){this.softBox(1.08,.06,.38,wood,g,0,y,0,.025);for(let j=0;j<5;j++){const h=.22+(j%3)*.055,c=[0x8ea6b4,0xc99a9b,0xe4cfaa,0x96ae95,0xb6a6c9][j];const book=this.softBox(.12,h,.24,c,g,-.43+j*.205,y+.06+h/2,0,.018,.008);book.rotation.z=(j%2?-.08:.06);}}}
    makeChair(g){const wood=0xb38b6e,fabric=0xd6c2be;this.softBox(.66,.13,.62,fabric,g,0,.57,.05,.16);this.softBox(.68,.7,.13,wood,g,0,.92,-.24,.08);for(const x of [-.25,.25])for(const z of [-.2,.25])this.lathe([[.04,0],[.055,.1],[.045,.52]],wood,g,x,.04,z,12);this.softBox(.52,.12,.53,0xf5ede4,g,0,.66,.04,.12);}
    makeWardrobe(g){const wood=0xb99379,cream=0xf5eadf;this.softBox(1.45,2.25,.62,cream,g,0,1.13,0,.12);for(const x of [-.37,.37]){this.softBox(.67,2.06,.045,wood,g,x,1.13,.34,.06);this.softBox(.59,1.92,.025,0xf2e7da,g,x,1.13,.37,.045);this.sphere(.035,0xd6b884,g,x+(x<0?.21:-.21),1.15,.41,1,1,1,12);}this.softBox(1.5,.1,.7,wood,g,0,2.28,0,.05);}
    makeLamp(g){this.lathe([[.18,0],[.24,.07],[.11,.16],[.045,1.45],[.065,1.53]],0x9a826f,g,0,0,0,18);this.lathe([[.03,1.42],[.16,1.55],[.32,1.86],[.27,1.98],[0,1.98]],0xf0dfbf,g,0,0,0,24);const light=new THREE.PointLight(0xffe3af,.25,4);light.position.set(0,1.7,0);g.add(light);}
    makeBench(g){const wood=0xb88969,iron=0x8d9890;for(let i=0;i<4;i++)this.softBox(1.55,.095,.12,[0xc39b78,0xb98d6a][i%2],g,0,.48+i*.105,-.05+i*.025,.045,.012);for(const x of [-.62,.62]){this.softBox(.11,.72,.11,iron,g,x,.55,-.05,.045,.012);this.softBox(.11,.72,.11,iron,g,x,.78,-.28,.045,.012);}for(let i=0;i<3;i++)this.softBox(1.48,.1,.095,wood,g,0,.83+i*.12,-.31,.045,.012);}
    makeCoffeeMachine(g){const shell=0xe6e1dc,metal=0x8b9394,dark=0x4f5659;this.softBox(1.12,1.22,.76,shell,g,0,.85,-.04,.16,.045);this.softBox(.82,.2,.08,0x6d7477,g,0,1.28,.36,.06,.015);this.softBox(.24,.23,.12,0x91adb0,g,.25,1.3,.42,.045,.01);for(const x of [-.27,.0,.27])this.sphere(.035,0xd8c3a1,g,x,1.31,.435,1,1,1,12);this.cylinder(.045,.055,.28,metal,g,0,.48,.3,14);this.softBox(.44,.06,.38,dark,g,0,.24,.05,.035,.01);this.softBox(.34,.07,.27,0xf8f4eb,g,0,.39,.07,.05,.01);for(const x of [-.38,.38])this.curve([[x,1.12,.1],[x*.9,.75,.19],[x*.9,.58,.25]],.035,metal,g,14);}
    makeCashier(g){const wood=0xa9826f,cream=0xf1e9df,dark=0x596466;this.softBox(1.94,1.16,.82,cream,g,0,.62,0,.19,.065);this.softBox(2.05,.16,.94,wood,g,0,1.25,0,.1,.03);this.softBox(1.58,.55,.06,0xdccfc2,g,0,.65,.43,.06,.016);for(let i=0;i<4;i++)this.softBox(.23,.27,.08,[0xd4a2a0,0xc2b49d,0x9db1a3,0xb7a4c8][i],g,-.53+i*.35,.85,.48,.045,.012);this.softBox(.66,.52,.07,0x667679,g,.53,1.63,-.2,.075,.02);this.softBox(.58,.39,.035,0xbfd4d4,g,.53,1.64,-.15,.04,.012);this.softBox(.34,.16,.26,dark,g,-.51,1.34,.16,.055,.015);this.softBox(.23,.1,.1,0xd5bf9b,g,-.51,1.47,.16,.035,.01);this.curve([[-.18,1.26,.2],[-.12,1.4,.24],[.12,1.4,.24],[.18,1.26,.2]],.025,0xbda58a,g,18);this.sphere(.045,0xe4c990,g,-.52,1.51,.18,1,1,1,12);}
    makeBlackboard(g){const frame=0x986f58,board=0x435b57;this.softBox(2.05,1.42,.18,frame,g,0,1.25,0,.09,.025);this.softBox(1.82,1.19,.055,board,g,0,1.27,.115,.045,.012);this.curve([[-.7,1.56,.15],[-.35,1.5,.15],[.05,1.6,.15],[.52,1.48,.15]],.012,0xf3eee0,g,28);this.curve([[-.55,1.16,.15],[-.05,1.21,.15],[.52,1.13,.15]],.012,0xe6e1d4,g,20);this.softBox(2.1,.09,.3,frame,g,0,.48,.1,.035,.012);}
    makeEasel(g){const wood=0xb88968;this.limb([0,1.85,-.08],[-.68,.05,.18],.055,.045,wood,g,14);this.limb([0,1.85,-.08],[.68,.05,.18],.055,.045,wood,g,14);this.limb([0,1.85,-.08],[0,.05,-.48],.055,.045,wood,g,14);this.softBox(1.02,1.1,.09,0xf4ece0,g,0,1.12,.11,.045,.012);this.softBox(.88,.94,.035,0xd5c3bd,g,0,1.13,.17,.03,.008);this.curve([[-.31,1.31,.2],[-.1,1.48,.2],[.05,1.18,.2],[.3,1.33,.2]],.025,0x99b8ad,g,18);this.sphere(.08,0xd9a3a4,g,.25,1.35,.21,1,1,1,12);this.softBox(.55,.08,.15,wood,g,0,.53,.16,.035,.01);}
    makeClothingRack(g){const brass=0xb69a73,wood=0xb78b70,metal=0x8c8b87;this.softBox(1.82,.12,.64,wood,g,0,.09,0,.07,.02);for(const x of [-.76,.76]){this.lathe([[.045,0],[.05,.08],[.045,.22]],wood,g,x,.03,0,16);this.sphere(.065,0xc4a783,g,x,.2,0,1,1,1,14);}this.lathe([[.11,0],[.15,.08],[.13,.16],[.045,1.84],[.08,1.94]],brass,g,0,0,0,24);this.curve([[-.78,1.83,0],[-.5,1.9,0],[0,1.95,0],[.5,1.9,0],[.78,1.83,0]],.032,brass,g,32);const colors=[0xc69c9d,0x8ea8ac,0xb2a3c5,0xd5c5a9,0x91a590];for(let i=0;i<5;i++){const x=-.55+i*.275,c=colors[i];this.curve([[x-.085,1.82,.015],[x,1.68,.015],[x+.085,1.82,.015]],.013,brass,g,14);const body=this.shapeMesh([[-.13,.0],[-.19,.34],[-.12,.51],[-.045,.45],[0,.5],[.045,.45],[.12,.51],[.19,.34],[.13,0]],.085,c,g,x,1.04,.055,.025);body.material.side=THREE.DoubleSide;this.curve([[x-.13,1.34,.105],[x-.11,1.0,.105],[x-.08,.82,.105],[x+.08,.82,.105],[x+.11,1.0,.105],[x+.13,1.34,.105]],.009,0xf7eee7,g,18);this.curve([[x-.055,1.48,.11],[x,1.41,.12],[x+.055,1.48,.11]],.012,0xf5eee5,g,12);this.sphere(.018,0xd9c6a6,g,x,1.16,.13,1,1,1,10);}this.softBox(1.9,.1,.7,wood,g,0,.08,0,.06,.02);}
    makeFurniture(g,name){if(/沙发|sofa/.test(name))this.makeSofa(g);else if(/床|bed/.test(name))this.makeBed(g);else if(/桌|工作台|课桌|餐桌/.test(name))this.makeTable(g,/餐桌/.test(name));else if(/书架/.test(name))this.makeShelf(g);else if(/长椅/.test(name))this.makeBench(g);else if(/椅子/.test(name))this.makeChair(g);else if(/咖啡机/.test(name))this.makeCoffeeMachine(g);else if(/收银台/.test(name))this.makeCashier(g);else if(/黑板/.test(name))this.makeBlackboard(g);else if(/画架/.test(name))this.makeEasel(g);else if(/花坛|植物|盆栽/.test(name))this.makePlant(g);else if(/服装架/.test(name))this.makeClothingRack(g);else if(/衣柜/.test(name))this.makeWardrobe(g);else if(/落地灯|灯/.test(name))this.makeLamp(g);else if(/喷泉/.test(name)){this.cylinder(.85,.95,.2,0xb2c7c4,g,0,.12,0,38);this.cylinder(.62,.75,.22,0x8fc6d0,g,0,.35,0,38);this.lathe([[.08,.4],[.12,.62],[.05,1.02]],0xa7d4d6,g,0,0,0,18);this.sphere(.11,0xe4f6f1,g,0,1.04,0);}
      else if(/试衣镜/.test(name)){const frame=this.mesh(new THREE.TorusGeometry(.52,.075,12,42),mat(0xb88c76),g,0,1.28,0);this.softBox(.82,1.16,.035,0xb6d0d1,g,0,1.28,.03,.36,.012);this.softBox(.12,.14,.48,0xb88c76,g,0,.12,0,.05);}
      else{this.makeTable(g,false);this.softBox(.48,.28,.38,0xd1b59d,g,0,1.22,0,.08);}}
    buildInteriorFurniture(list){for(const [name,xp,yp] of list||[]){const x=(Number(xp)-50)*.09,z=(Number(yp)-50)*.065,g=this.group();g.position.set(x,0,z);g.userData={kind:'furniture',name,xp:Number(xp),yp:Number(yp)};this.makeFurniture(g,String(name));g.traverse(o=>{if(o.isMesh||o.isSprite){o.userData.kind='furniture-hit';o.userData.furnitureName=name;}});const tag=this.label(name,'#fffaf3','#65595d',384,88);tag.scale.set(1.16,.26,1);tag.position.set(0,2.28,0);g.add(tag);this.root.add(g);this.furniture.set(name,g);this.attachFurnitureAsset(g,String(name));}
      for(const x of [-5.1,5.1]){const g=this.group();g.position.set(x,0,3.55);this.makePlant(g);this.root.add(g);}const lamp=this.group();lamp.position.set(4.8,0,2.9);this.makeLamp(lamp);this.root.add(lamp);}
    renderInterior(w,b,list){if(!this.mount($('scRoom'),'interior'))return false;this.currentInteriorBuilding=b;const key='room:'+w.id+':'+b.id+':'+JSON.stringify(list||[]);if(this.worldKey!==key||this.mode!=='interior'){this.clearRoot();this.worldKey=key;this.buildInteriorBase(b);this.buildInteriorFurniture(list||[]);this.syncResidents(w,'interior',b.id);this.updateLighting(w.worldNow,w.settings?.weather,w.settings?.season);this.setCamera(18,.8,.86);this.externalInteriorLoaded=false;this.attachInteriorAsset(b);}else{this.syncResidents(w,'interior',b.id);this.attachInteriorAsset(b);}return true;}
    pick(e){if(!this.camera||!this.renderer)return;const r=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);const hits=[];this.root.traverse(o=>{if(o.isMesh||o.isSprite)if(o.userData.kind)hits.push(o);});const hit=this.raycaster.intersectObjects(hits,false)[0];if(hit){let o=hit.object;while(o&&!o.userData.kind)o=o.parent;if(o?.userData.kind==='building-hit'){this.callbacks.onBuilding?.(o.userData.buildingId);return;}if(o?.userData.kind==='furniture-hit'){let g=o;while(g&&!g.userData.furnitureName)g=g.parent;if(g)this.callbacks.onFurniture?.(g.userData.furnitureName,g.userData.xp,g.userData.yp);return;}if(o?.userData.kind==='resident-hit'){this.callbacks.onResident?.(o.userData.residentId);return;}}
      if(this.mode==='city'&&this.groundSurface){const h=this.raycaster.intersectObject(this.groundSurface,false)[0];if(h){const p=h.point;this.callbacks.onGround?.(this.unmapX(p.x),this.unmapZ(p.z));}}
    }
    disposeWardrobe(){if(!this.wardrobe)return;const w=this.wardrobe;if(w.raf)cancelAnimationFrame(w.raf);w.resizeObserver?.disconnect();w.renderer?.dispose();if(w.renderer?.domElement?.parentNode)w.renderer.domElement.remove();disposeTree(w.scene);this.wardrobe=null;if(this.renderer&&this.mode&&!this.disposed)this.setActive(worldViewVisible());}
    renderWardrobePreview(container,resident,outfit){if(!container||!resident)return;this.disposeWardrobe();this.setActive(false);container.innerHTML='';container.classList.add('sc3d-wardrobe-stage');const scene=new THREE.Scene();scene.background=new THREE.Color(0xf0e6f0);scene.fog=new THREE.Fog(0xf0e6f0,8,18);const camera=new THREE.PerspectiveCamera(29,1,.1,40);camera.position.set(0,2.0,7.6);camera.lookAt(0,1.15,0);let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});}catch(e){container.innerHTML='<div class="sc3d-wardrobe-fallback">3D 预览暂不可用</div>';this.setActive(worldViewVisible());return;}renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));renderer.setSize(Math.max(1,container.clientWidth),Math.max(1,container.clientHeight),false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;if('outputColorSpace'in renderer)renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.domElement.className='sc3d-wardrobe-canvas';container.appendChild(renderer.domElement);
      const hemi=new THREE.HemisphereLight(0xfff8f1,0xa79cab,1.5);scene.add(hemi);const key=new THREE.DirectionalLight(0xffe8d5,2.25);key.position.set(-4,7,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);const rim=new THREE.DirectionalLight(0xd9c9ed,.9);rim.position.set(4,3,-4);scene.add(rim);const floor=this.mesh(new THREE.CircleGeometry(2.1,48),mat(0xe1d3e3),scene,0,-.12,0,false,true);floor.rotation.x=-Math.PI/2;const plinth=this.mesh(new THREE.CylinderGeometry(.76,.82,.18,48),mat(0xf8f1e8),scene,0,-.02,0,true,true);plinth.material.roughness=.65;const ring=this.mesh(new THREE.TorusGeometry(.86,.025,10,54),mat(0xc4aacb,.45,.12),scene,0,.09,0,false,false);ring.rotation.x=Math.PI/2;
      const model=this.makeCharacter(resident,outfit,scene);model.position.y=.1;model.scale.setScalar(1.12);if(model.userData.label)model.userData.label.visible=false;
      const v={scene,camera,renderer,model,raf:0,resizeObserver:null,drag:false,lastX:0};const size=()=>{const w=Math.max(1,container.clientWidth),h=Math.max(1,container.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};if(typeof ResizeObserver!=='undefined'){v.resizeObserver=new ResizeObserver(size);v.resizeObserver.observe(container);}size();let down=false,last=0;renderer.domElement.addEventListener('pointerdown',e=>{down=true;last=e.clientX;renderer.domElement.setPointerCapture?.(e.pointerId)});renderer.domElement.addEventListener('pointermove',e=>{if(!down)return;model.rotation.y+=(e.clientX-last)*.012;last=e.clientX;});renderer.domElement.addEventListener('pointerup',()=>down=false);renderer.domElement.addEventListener('pointercancel',()=>down=false);renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();camera.position.z=clamp(camera.position.z+(e.deltaY>0?.35:-.35),5.8,9.2);camera.lookAt(0,1.15,0);},{passive:false});const tick=()=>{if(this.wardrobe!==v)return;v.raf=requestAnimationFrame(tick);if(!down)model.rotation.y+=.0018;const t=performance.now()/1000;model.position.y=.1+Math.sin(t*1.3)*.008;renderer.render(scene,camera);};this.wardrobe=v;tick();}
    disposeMain(){this.disposed=true;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.resizeObserver?.disconnect();if(this._resize)window.removeEventListener('resize',this._resize);if(this.renderer){this.renderer.dispose();this.renderer.domElement.remove();}if(this.wrap?.parentNode)this.wrap.remove();this.clearRoot();this.scene=null;this.camera=null;this.renderer=null;this.root=null;this.container=null;this.wrap=null;this.mode='';this.worldKey='';this.callbacks={};this.pointerMap.clear();}
    dispose(){this.disposeWardrobe();this.disposeMain();}
  }
  const engine=new DeluxeRenderer();
  window.addEventListener('lr-space-city-gltf-ready',()=>engine.installGLTFLoader());
  if(window.LRSpaceCityGLTFLoader)engine.installGLTFLoader();
  const host=()=>window.LRSpaceCity3DHost||{};
  window.LRSpaceCity3D={
    renderCity(w){const h=host();engine.callbacks={onBuilding:id=>h.enterBuilding?.(id),onResident:id=>h.openResident?.(id),onGround:(x,y)=>h.moveResident?.(x,y)};const out=engine.renderCity(w);engine.setActive(worldViewVisible());return out;},
    renderInterior(w,b,list){const h=host();engine.callbacks={onResident:id=>h.openResident?.(id),onFurniture:(n,x,y)=>h.useFurniture?.(n,x,y)};const out=engine.renderInterior(w,b,list);engine.setActive(worldViewVisible());return out;},
    syncCityResidents(w){if(engine.mode==='city')engine.syncResidents(w,'city');},syncInteriorResidents(w,id){if(engine.mode==='interior')engine.syncResidents(engine.cityWorld||w,'interior',id);},setLayout(w){return engine.layout(w);},setActive(v){engine.setActive(!!v);},renderWardrobePreview(c,r,o){engine.renderWardrobePreview(c,r,o);},refreshWardrobe(){watchSpace();enhanceWardrobe($('scModalBody'));},disposeWardrobePreview(){engine.disposeWardrobe();},dispose(){engine.dispose();}
  };

  // SPACE-only fashion artwork: replace pixel thumbnails while keeping the existing outfit data/actions.
  const miniSvg=(slot,item,colorValue='#c6a4d1')=>{
    const c=hex(colorValue,'#c6a4d1'),id=String(item||''),stroke='#786b7d',skin='#f0cbb5';let art='';
    if(slot==='hair'){art=`<path d="M24 42Q22 12 50 12Q78 12 76 42L71 54Q68 35 50 35Q32 35 29 54Z" fill="${c}"/><path d="M31 35Q38 28 43 38Q48 24 54 38Q62 27 69 37" fill="none" stroke="${stroke}" stroke-width="2"/>`;if(/long|wave|curl|braid|ponytail|twin|wolf|mullet/.test(id))art+=`<path d="M30 40Q23 61 33 91Q42 82 40 53M70 40Q77 61 67 91Q58 82 60 53" fill="${c}" stroke="${stroke}" stroke-width="1.5"/>`;}
    else if(slot==='face')art=`<ellipse cx="50" cy="47" rx="24" ry="29" fill="${c}" stroke="${stroke}" stroke-width="1.5"/><path d="M39 47h5m12 0h5M45 62q5 4 10 0" stroke="#725a62" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    else if(slot==='accessory'){if(/glasses/.test(id))art=`<circle cx="40" cy="47" r="12" fill="none" stroke="${c}" stroke-width="4"/><circle cx="62" cy="47" r="12" fill="none" stroke="${c}" stroke-width="4"/><path d="M52 47h-2" stroke="${c}" stroke-width="4"/>`;else if(/hat|beret/.test(id))art=`<path d="M22 45Q27 14 54 18Q78 21 79 44Q61 52 22 45Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M23 47Q50 55 78 45" fill="none" stroke="#fff" stroke-width="3"/>`;else if(/bag/.test(id))art=`<path d="M35 34Q50 15 65 34" fill="none" stroke="${stroke}" stroke-width="4"/><rect x="29" y="34" width="42" height="52" rx="9" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M38 48h24" stroke="#fff" stroke-width="3"/>`;else art=`<path d="M50 27L34 43L50 59L66 43Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M50 59v22" stroke="${c}" stroke-width="3"/>`}
    else if(slot==='shoes')art=`<path d="M19 62Q31 66 42 52L48 78Q38 87 20 82Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M53 62Q65 66 76 52L82 78Q72 87 54 82Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M20 82h27m7 0h28" stroke="#fff" stroke-width="3"/>`;
    else if(slot==='bottom')art=`<path d="M28 24Q50 30 72 24L69 89L54 89L50 51L46 89L31 89Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M29 31h42" stroke="#fff" stroke-width="3"/>`;
    else if(slot==='outer')art=`<path d="M37 21L50 29L63 21L77 36L68 50L64 45L69 91H31L36 45L32 50L23 36Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M50 29v62M42 34l8 12 8-12" stroke="#fff" stroke-width="2" fill="none"/>`;
    else if(slot==='dress')art=`<path d="M40 20L50 29L60 20L72 37L64 48L75 91H25L36 48L28 37Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M37 48h26M50 29v62" stroke="#fff" stroke-width="2" fill="none"/>`;
    else if(slot==='sleep')art=`<path d="M37 19L50 28L63 19L74 37L66 49L72 90H28L34 49L26 37Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><circle cx="50" cy="48" r="4" fill="#fff"/><path d="M37 62h26" stroke="#fff" stroke-width="3"/>`;
    else art=`<path d="M36 24L50 31L64 24L78 42L69 51L65 91H35L31 51L22 42Z" fill="${c}" stroke="${stroke}" stroke-width="2"/><path d="M50 31v60" stroke="#fff" stroke-width="2"/>`;
    return `<svg viewBox="0 0 100 110" aria-hidden="true"><defs><linearGradient id="g${slot}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#8d7897" stop-opacity=".1"/></linearGradient></defs><ellipse cx="50" cy="98" rx="29" ry="5" fill="#786b7d" opacity=".12"/>${art}<rect x="8" y="8" width="84" height="94" rx="16" fill="url(#g${slot})" pointer-events="none"/></svg>`;
  };
  function miniDollSvg(resident,slot,item,colorValue){
    const base={...(resident?.outfit||{})},tone=hex(colorValue,'#c6a4d1');
    if(slot==='sleep'){base.sleepwear=item;base.topColor=tone;base.isSleeping=true;base.dress='';base.outer='outer-none';}
    else if(slot==='face')base.skin=tone;
    else{base[slot]=item;const key={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor'}[slot];if(key)base[key]=tone;if(slot==='dress')base.top='';if(['top','bottom'].includes(slot))base.dress='';}
    const skin=hex(base.skin,'#f1c9ac'),hair=hex(base.hairColor,'#463843'),top=hex(base.topColor,'#c7a5d1'),bottom=hex(base.bottomColor,'#667d9b'),shoe=hex(base.shoeColor,'#f5eee4'),outer=hex(base.outerColor,'#b59ab9'),acc=hex(base.accessoryColor,'#d3ae76');
    const hairId=String(base.hair||'hair-wave'),bottomId=String(base.bottom||'bottom-pants'),dress=!!base.dress&&base.dress!=='none',long=/long|wave|curl|ponytail|twin|braid|wolf|mullet|curtain/.test(hairId),skirt=/skirt|pleated|culottes/.test(bottomId),hat=/hat|beret/.test(String(base.accessory||''));
    let lower=dress?`<path d="M40 67Q50 61 60 67L72 99Q50 108 28 99Z" fill="${top}" stroke="#887d80" stroke-width=".8"/>`:skirt?`<path d="M39 67H61L69 101H31Z" fill="${bottom}" stroke="#887d80" stroke-width=".8"/><path d="M39 70L34 98M45 70L43 100M55 70L57 100M61 70L66 98" stroke="#ffffff" stroke-opacity=".45" stroke-width="1"/>`:`<path d="M39 67H49L48 104H37Z M51 67H61L63 104H52Z" fill="${bottom}" stroke="#887d80" stroke-width=".8"/>`;
    let garment=dress?`<path d="M42 41L50 46L58 41L67 53L62 62L70 100Q50 108 30 100L38 62L33 53Z" fill="${top}" stroke="#887d80" stroke-width=".8"/>`:`<path d="M41 41L50 46L59 41L70 52L64 62L61 75H39L36 62L30 52Z" fill="${top}" stroke="#887d80" stroke-width=".8"/>`;
    const hairBack=long?`<path d="M33 25Q28 47 34 72L42 75L44 42H56L58 75L67 72Q73 47 67 25Z" fill="${hair}"/>`:'';
    const coat=base.outer&&base.outer!=='outer-none'?`<path d="M39 42L50 48L61 42L73 55L65 65L66 80H34L35 65L27 55Z" fill="${outer}" fill-opacity=".95" stroke="#867884" stroke-width=".8"/><path d="M50 49V80" stroke="#f7efe7" stroke-width="1.2"/>`:'';
    let accessories='';if(/glasses/.test(String(base.accessory||'')))accessories=`<g fill="none" stroke="${acc}" stroke-width="1.8"><circle cx="43" cy="28" r="5.2"/><circle cx="57" cy="28" r="5.2"/><path d="M48 28h4"/></g>`;else if(hat)accessories=`<path d="M29 21Q33 8 51 11Q67 13 71 23Q52 28 29 21Z" fill="${acc}" stroke="#766b70" stroke-width=".8"/>`;
    if(/ribbon/.test(String(base.accessory||'')))accessories+=`<path d="M62 12L70 7L72 17Z M62 12L67 20L72 17Z" fill="${acc}"/>`;
    if(/earrings/.test(String(base.accessory||'')))accessories+=`<circle cx="33" cy="39" r="1.8" fill="${acc}"/><circle cx="67" cy="39" r="1.8" fill="${acc}"/>`;
    if(/necklace/.test(String(base.accessory||'')))accessories+=`<path d="M42 48Q50 58 58 48" fill="none" stroke="${acc}" stroke-width="1.6"/><circle cx="50" cy="55" r="1.8" fill="${acc}"/>`;
    return `<svg viewBox="0 0 100 116" role="img" aria-label="试穿人物预览"><defs><linearGradient id="miniBg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffaf5"/><stop offset="1" stop-color="#e9e0ea"/></linearGradient><linearGradient id="miniSkin" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0df"/><stop offset="1" stop-color="${skin}"/></linearGradient></defs><rect x="1" y="1" width="98" height="114" rx="14" fill="url(#miniBg)"/><ellipse cx="50" cy="108" rx="17" ry="3" fill="#736879" opacity=".18"/><path d="M39 101L37 107Q42 111 48 108L48 101Z M52 101L52 108Q58 111 63 107L61 101Z" fill="${shoe}" stroke="#8a7e87" stroke-width=".7"/>${lower}<path d="M39 103L39 106M61 103L61 106" stroke="#f7f3ef" stroke-width="1.2"/>${hairBack}${garment}<path d="M34 47L27 60L33 70M66 47L73 60L67 70" fill="none" stroke="${skin}" stroke-width="5.2" stroke-linecap="round"/>${coat}<rect x="46" y="36" width="8" height="9" rx="3" fill="${skin}"/><ellipse cx="50" cy="27" rx="17" ry="20" fill="url(#miniSkin)" stroke="#8b7776" stroke-width=".65"/><path d="M34 27Q31 8 49 8Q69 8 67 29L64 20Q51 14 37 22Z" fill="${hair}"/><path d="M36 26Q42 19 47 27Q52 19 56 27Q61 20 65 27L63 36Q55 31 50 34Q43 31 37 36Z" fill="${hair}"/><path d="M42 28h3m10 0h3" stroke="#4c4049" stroke-width="1.8" stroke-linecap="round"/><circle cx="43.5" cy="28" r="1" fill="#fff"/><circle cx="56.5" cy="28" r="1" fill="#fff"/><path d="M48 37Q50 39 53 37" fill="none" stroke="#ad7476" stroke-width="1.2" stroke-linecap="round"/>${accessories}<path d="M40 48L50 53L60 48" fill="none" stroke="#fff8f0" stroke-width="1.2" opacity=".8"/></svg>`;
  }
  const dollSvg=(name='居民',outfit={})=>{const c=hex(outfit.topColor,'#c6a4d1'),h=hex(outfit.hairColor,'#463843'),s=hex(outfit.skin,'#f1c9ac'),b=hex(outfit.bottomColor,'#667d9b');return `<svg viewBox="0 0 100 126" aria-label="${safeName(name)}穿搭预览"><ellipse cx="50" cy="118" rx="22" ry="4" fill="#8b7d8e" opacity=".15"/><path d="M34 69Q27 84 31 108H46L50 83L54 108H69Q73 84 66 69Z" fill="${b}"/><path d="M36 46Q50 39 64 46L70 78Q50 88 30 78Z" fill="${c}" stroke="#8d7e8e" stroke-width="1.5"/><ellipse cx="50" cy="29" rx="17" ry="20" fill="${s}"/><path d="M32 31Q29 6 50 8Q73 7 68 35L64 22Q48 17 34 25Z" fill="${h}"/><path d="M39 31h5m12 0h5M46 42q4 3 8 0" stroke="#6d565f" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M31 50L20 78m49-28l11 28" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M39 108v6m22-6v6" stroke="#f4eee7" stroke-width="6" stroke-linecap="round"/></svg>`;};

  const css=document.createElement('style');css.id='sc-deluxe-v3-styles';css.textContent=`
#space.lr-space-city-shell{background:radial-gradient(ellipse at 20% 0%,#fbf8f4 0%,#f3eee8 48%,#f5f1ec 100%)!important;color:#4f5050!important;font-family:Inter,"Noto Sans SC",system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-root{max-width:960px;padding:22px 16px calc(110px + env(safe-area-inset-bottom));background:transparent!important;}
#space.lr-space-city-shell .sc-header{padding:12px 4px 24px;align-items:center;}
#space.lr-space-city-shell .sc-kicker{font:600 9px/1.4 system-ui,sans-serif;letter-spacing:2.5px;color:#9c8a98;}
#space.lr-space-city-shell .sc-header h1{font:700 clamp(30px,8vw,42px)/1.05 Inter,system-ui,sans-serif;letter-spacing:-1.8px;color:#48564e;margin:9px 0 8px;}
#space.lr-space-city-shell .sc-header p{font:13px/1.7 system-ui,sans-serif;color:#98978e;}
#space.lr-space-city-shell .sc-icon-btn{width:48px;height:48px;border:1px solid rgba(255,255,255,.9);border-radius:17px;background:linear-gradient(145deg,#f7eef8,#e6d9ec);color:#816c87;box-shadow:0 8px 18px rgba(105,86,111,.12);font-size:20px;}
#space.lr-space-city-shell .sc-panel{border:1px solid rgba(255,255,255,.95)!important;border-radius:26px!important;background:rgba(255,253,249,.78)!important;padding:20px!important;margin:0 0 17px!important;box-shadow:0 12px 34px rgba(94,82,73,.055)!important;backdrop-filter:blur(18px);}
#space.lr-space-city-shell #scLobby{padding:22px!important;}
#space.lr-space-city-shell #scLobby>.sc-panel-head{margin-bottom:12px;}
#space.lr-space-city-shell .lr-story-hub{position:relative!important;margin:0 0 17px!important;padding:19px!important;border:1px solid rgba(255,255,255,.95)!important;border-radius:25px!important;background:linear-gradient(145deg,rgba(255,253,249,.96),rgba(246,239,244,.94))!important;box-shadow:0 12px 32px rgba(91,75,91,.075)!important;backdrop-filter:blur(18px)!important;overflow:hidden!important;}
#space.lr-space-city-shell .lr-story-hub:before{opacity:.18!important;background-image:radial-gradient(rgba(173,151,174,.18) .7px,transparent .7px)!important;background-size:14px 14px!important;}
#space.lr-space-city-shell .lr-story-pixel-label{font-size:0!important;font-family:system-ui,sans-serif!important;letter-spacing:2px!important;}
#space.lr-space-city-shell .lr-story-pixel-label:after{content:"STORY ENGINE · SPACE";font:600 9px system-ui,sans-serif!important;letter-spacing:2px;color:#a18a9b;}
#space.lr-space-city-shell .lr-story-hub h2{font:650 21px/1.35 system-ui,sans-serif!important;color:#5a625c!important;letter-spacing:.02em!important;}
#space.lr-space-city-shell .lr-story-hub p{font:12px/1.8 system-ui,sans-serif!important;color:#938991!important;}
#space.lr-space-city-shell .lr-story-hub-mark{width:48px!important;height:48px!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:17px!important;background:linear-gradient(145deg,#eee4f0,#ded2e6)!important;box-shadow:0 5px 16px rgba(110,87,116,.12)!important;color:#806c88!important;image-rendering:auto!important;}
#space.lr-space-city-shell .lr-story-pixel-btn{min-height:42px!important;border:1px solid #e3d8e5!important;border-radius:14px!important;background:#fffdfa!important;color:#786c7e!important;font:600 11px system-ui,sans-serif!important;box-shadow:0 4px 12px rgba(89,77,91,.07)!important;}
#space.lr-space-city-shell .lr-story-pixel-btn.primary{background:linear-gradient(145deg,#91a892,#7c9581)!important;border-color:#9caa98!important;color:#fff!important;}
#space.lr-space-city-shell .lr-story-mini-card{border:1px solid #ece4e9!important;border-radius:15px!important;background:rgba(255,255,255,.85)!important;}
#space.lr-space-city-shell .lr-story-mini-cover{border:1px solid #e7dce8!important;border-radius:11px!important;background:linear-gradient(145deg,#f0e5f1,#e5dbe9)!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-panel-head small,#space.lr-space-city-shell .sc-view-head small{font:600 9px system-ui,sans-serif;letter-spacing:2px;color:#a28c9f;}
#space.lr-space-city-shell .sc-panel h2{font:600 21px/1.3 system-ui,sans-serif;color:#59645b;margin:4px 0;}
#space.lr-space-city-shell .sc-panel h3{font:600 15px system-ui,sans-serif;color:#776c78;}
#space.lr-space-city-shell .sc-panel-head{gap:12px;}
#space.lr-space-city-shell .sc-city-list{gap:11px;margin-top:16px;}
#space.lr-space-city-shell .sc-city-card{padding:15px 14px!important;border:1px solid #eee8e0!important;border-radius:21px!important;background:linear-gradient(145deg,#fffefa,#fdfaf5)!important;box-shadow:0 4px 14px rgba(85,79,71,.035)!important;}
#space.lr-space-city-shell .sc-city-card b{font:600 13px system-ui,sans-serif;color:#625966;}
#space.lr-space-city-shell .sc-city-card small{font:11px/1.7 system-ui,sans-serif;color:#a09a99;}
#space.lr-space-city-shell .sc-btn{border:1px solid rgba(255,255,255,.82)!important;border-radius:999px!important;padding:11px 17px!important;min-height:42px;font:600 12px system-ui,sans-serif!important;box-shadow:0 5px 0 rgba(157,137,157,.16),0 8px 17px rgba(98,86,94,.08)!important;}
#space.lr-space-city-shell .sc-primary{background:linear-gradient(145deg,#91a993,#7d9882)!important;border-color:#9eaf9d!important;color:white!important;}
#space.lr-space-city-shell .sc-soft{background:linear-gradient(145deg,#fffefa,#f1f0e9)!important;border-color:#e7e8df!important;color:#788276!important;}
#space.lr-space-city-shell .sc-danger{background:#fff0f0!important;border-color:#eccfd1!important;color:#9e6b72!important;}
#space.lr-space-city-shell .sc-tabs{padding:5px 0 13px;gap:7px;}
#space.lr-space-city-shell .sc-tabs button,#space.lr-space-city-shell .sc-record-tabs button{border:1px solid #e8e2e9!important;border-radius:999px!important;background:rgba(255,255,255,.82)!important;color:#847989!important;padding:10px 14px!important;font:500 11px system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-tabs button.active,#space.lr-space-city-shell .sc-record-tabs button.active{background:linear-gradient(145deg,#93aa95,#7f9885)!important;color:#fff!important;border-color:#93aa95!important;}
#space.lr-space-city-shell .sc-statusline{border:1px solid rgba(255,255,255,.9)!important;border-radius:17px!important;background:rgba(255,253,248,.88)!important;padding:12px 14px!important;font:11px system-ui,sans-serif!important;color:#829083!important;}
#space.lr-space-city-shell .sc-map-meta{font:11px system-ui,sans-serif;color:#88928a;}
#space.lr-space-city-shell .sc-small-select,#space.lr-space-city-shell .sc-input{border:1px solid #e5dedf!important;border-radius:13px!important;background:#fffdfa!important;color:#615b64!important;padding:11px 12px!important;font:12px system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-town-map{height:clamp(520px,76svh,760px)!important;min-height:520px!important;max-height:none!important;position:relative!important;border:1px solid rgba(255,255,255,.94)!important;border-radius:25px!important;overflow:hidden!important;background:linear-gradient(150deg,#e1ece4,#e9e4ec)!important;box-shadow:0 15px 34px rgba(86,95,83,.12),inset 0 0 0 1px rgba(255,255,255,.45)!important;image-rendering:auto!important;touch-action:none!important;}
#space.lr-space-city-shell .sc-town-map:before{display:none!important;}
#space.lr-space-city-shell .sc-town-map>.sc-map-river,#space.lr-space-city-shell .sc-town-map>.sc-road,#space.lr-space-city-shell .sc-town-map>#scBuildings,#space.lr-space-city-shell .sc-town-map>#scSprites{display:none!important;}
#space.lr-space-city-shell .sc3d-viewport{z-index:2!important;border-radius:24px!important;background:linear-gradient(150deg,#e8efe7,#f1e8e4)!important;}
#space.lr-space-city-shell .sc3d-canvas{width:100%;height:100%;display:block;touch-action:none!important;}
#space.lr-space-city-shell .sc3d-deluxe-v3-tools{top:12px;left:12px;right:12px;align-items:center;}
#space.lr-space-city-shell .sc3d-deluxe-v3-tools .sc3d-hint{display:flex;flex-direction:column;gap:3px;padding:9px 13px;border-radius:15px;background:rgba(255,253,249,.83);border:1px solid rgba(255,255,255,.94);color:#657266;box-shadow:0 5px 18px rgba(79,90,77,.1);}
#space.lr-space-city-shell .sc3d-deluxe-v3-tools .sc3d-hint b{font:700 9px system-ui,sans-serif;letter-spacing:1.5px;}
#space.lr-space-city-shell .sc3d-deluxe-v3-tools .sc3d-hint small{font:10px system-ui,sans-serif;}
#space.lr-space-city-shell .sc3d-deluxe-v3-tools .sc3d-toolset button{width:37px;height:37px;border:1px solid rgba(255,255,255,.95);background:rgba(255,253,249,.88);color:#68786b;font:19px/1 system-ui,sans-serif;box-shadow:0 4px 16px rgba(72,84,73,.12);}
#space.lr-space-city-shell .sc-map-help{font:10px/1.6 system-ui,sans-serif;color:#96938f;padding:10px 4px;}
#space.lr-space-city-shell .sc-control-panel{border:1px solid #e9e3dd!important;border-radius:20px!important;background:rgba(255,253,249,.92)!important;padding:13px!important;}
#space.lr-space-city-shell .sc-shortcuts{gap:8px;}
#space.lr-space-city-shell .sc-shortcuts button{border:1px solid #ece5e8!important;border-radius:15px!important;background:#fffdfa!important;color:#7c887d!important;padding:12px 6px!important;font:11px system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-control-panel .sc-dpad button{border-radius:10px;background:#f4eef4;border-color:#e5d8e8;color:#806b85;}
#space.lr-space-city-shell .sc-mini-panel{margin-top:13px!important;}
#space.lr-space-city-shell .sc-resident-card,#space.lr-space-city-shell .sc-family-card,#space.lr-space-city-shell .sc-rel-card{border:1px solid #eae4df!important;border-radius:18px!important;background:#fffefa!important;padding:13px!important;box-shadow:0 4px 14px rgba(85,79,71,.035)!important;}
#space.lr-space-city-shell .sc-resident-avatar{border:1px solid #e8dce8;border-radius:15px;background:#f4edf4;overflow:hidden;}
#space.lr-space-city-shell .sc-interior{padding-bottom:20px;}
#space.lr-space-city-shell .sc-room{height:clamp(500px,74svh,700px)!important;min-height:500px!important;max-height:none!important;position:relative;border:1px solid #fff!important;border-radius:25px!important;overflow:hidden;background:#eadbd1!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc3d-wardrobe-stage{width:100%!important;height:100%!important;min-height:230px;position:relative;overflow:hidden;border-radius:20px;background:radial-gradient(ellipse at 50% 44%,#fff8f3,#e7dce9 76%)!important;touch-action:pan-y;}
#space.lr-space-city-shell .sc3d-wardrobe-canvas{display:block;width:100%;height:100%;touch-action:pan-y;}
#space.lr-space-city-shell .sc3d-wardrobe-fallback{display:grid;place-items:center;height:100%;color:#8b7e8e;font:12px system-ui,sans-serif;}
#space.lr-space-city-shell .sc-closet-stage{padding:16px 14px 14px!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:23px!important;background:linear-gradient(145deg,#eee3f0,#e5d8e9)!important;box-shadow:0 8px 22px rgba(111,84,116,.09)!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:100%!important;height:270px!important;max-width:100%!important;border:1px solid rgba(255,255,255,.85)!important;border-radius:18px!important;background:transparent!important;box-shadow:none!important;overflow:hidden!important;position:relative!important;}
#space.lr-space-city-shell .sc-closet-mirror-glow,#space.lr-space-city-shell .sc-closet-plinth{display:none!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:100%!important;height:100%!important;display:block!important;position:absolute!important;inset:0!important;}
#space.lr-space-city-shell .sc-closet-avatar>.sc-pixel-animated,#space.lr-space-city-shell .sc-closet-avatar>.sc-pixel-character{display:none!important;}
#space.lr-space-city-shell .sc-closet-caption{border-top:1px solid rgba(255,255,255,.5)!important;margin-top:10px;padding-top:10px;}
#space.lr-space-city-shell .sc-closet-section{border:1px solid #ece4e8!important;border-radius:20px!important;background:#fffdfa!important;padding:14px!important;margin-top:12px;}
#space.lr-space-city-shell .sc-closet-categories{gap:7px!important;}
#space.lr-space-city-shell .sc-closet-categories button{border:1px solid #e8dfe8!important;border-radius:14px!important;background:#fff!important;color:#827689!important;}
#space.lr-space-city-shell .sc-closet-categories button.active{background:linear-gradient(145deg,#f1e7f3,#e8ddec)!important;border-color:#c5adca!important;color:#765e7c!important;}
#space.lr-space-city-shell .sc-clothes-item{border:1px solid #ebe3e9!important;border-radius:16px!important;background:#fff!important;padding:9px!important;min-height:92px;box-shadow:0 3px 10px rgba(95,82,96,.035);}
#space.lr-space-city-shell .sc-clothes-item.active{border:1.5px solid #b69cbd!important;background:#f7f0f7!important;box-shadow:0 4px 14px rgba(140,111,149,.1)!important;}
#space.lr-space-city-shell .sc-cloth-thumb{width:64px!important;height:78px!important;border:1px solid #ece3ea!important;border-radius:12px!important;background:linear-gradient(145deg,#f6f0f5,#fffdfa)!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-thumb svg{width:100%!important;height:100%!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-cloth-name{font:11px/1.5 system-ui,sans-serif!important;color:#675e6b!important;}
#space.lr-space-city-shell .sc-cloth-check{font:8px system-ui,sans-serif!important;color:#a18da5!important;}
#space.lr-space-city-shell .sc-lookbook-card{border:1px solid #ece3ea!important;border-radius:14px!important;background:#fff!important;}
#space.lr-space-city-shell .sc-lookbook-card>span{width:72px!important;height:82px!important;border-radius:11px!important;background:#f4edf4!important;}
#space.lr-space-city-shell .sc-lookbook-card svg{width:100%;height:100%;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sheet{border:1px solid rgba(255,255,255,.92)!important;border-radius:25px 25px 0 0!important;background:rgba(255,253,249,.97)!important;box-shadow:0 -15px 55px rgba(65,52,66,.2)!important;}
#space.lr-space-city-shell .sc-sheet-head{border-bottom:1px solid #eee6e9!important;}
#space.lr-space-city-shell .sc-closet-actions{gap:8px;}
#space.lr-space-city-shell .sc-face-feature{border:1px solid #ece3ea!important;border-radius:14px!important;background:#fff!important;}
#space.lr-space-city-shell .sc-face-feature button{border:1px solid #e7dfe7!important;border-radius:999px!important;background:#fff!important;padding:8px 12px!important;font:10px system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-face-feature button.active{background:#f0e6f1!important;border-color:#c2a9c8!important;color:#6b5472!important;}
#space.sc-city-fullscreen{padding:0!important;margin:0!important;position:fixed!important;inset:0!important;z-index:99990!important;width:100vw!important;height:100dvh!important;min-height:100dvh!important;background:#e8eee5!important;overflow:auto!important;}
#space.sc-city-fullscreen .sc-root{max-width:none!important;width:100%!important;height:100%!important;min-height:100%!important;padding:12px!important;overflow:auto!important;}
#space.sc-city-fullscreen #systemAppbar{display:none!important;}
#space.sc-city-fullscreen #scWorld{min-height:100%;}
#space.sc-city-fullscreen #scViewMap{min-height:100%;}
#space.sc-city-fullscreen .sc-town-map{height:calc(100dvh - 170px)!important;min-height:0!important;border-radius:22px!important;}
#space.sc-city-fullscreen .sc-world-head,#space.sc-city-fullscreen .sc-statusline,#space.sc-city-fullscreen .sc-tabs,#space.sc-city-fullscreen .sc-map-meta{margin-bottom:8px;}
#space.sc-city-fullscreen #scViewMap>.sc-control-panel,#space.sc-city-fullscreen #scViewMap>.sc-shortcuts,#space.sc-city-fullscreen #scViewMap>.sc-mini-panel,#space.sc-city-fullscreen #scViewMap>.sc-map-help{display:none!important;}
#space.lr-space-city-shell .sc-display-panel{border:1px solid rgba(255,255,255,.97)!important;background:linear-gradient(145deg,rgba(255,253,249,.97),rgba(242,237,241,.94))!important;}
#space.lr-space-city-shell .sc-display-panel .sc-panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}
#space.lr-space-city-shell .sc-display-glyph{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:#eee5ef;color:#907a94;font-size:22px;}
#space.lr-space-city-shell .sc-display-actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:12px;}
#space.lr-space-city-shell .sc-display-actions .sc-btn{padding-inline:10px!important;}
#space.lr-space-city-shell .sc-town-map{background:linear-gradient(145deg,#dce5dc,#cddbd1)!important;border:1px solid rgba(255,255,255,.95)!important;}
#space.lr-space-city-shell .sc-room{background:linear-gradient(145deg,#e9e2d9,#d9d5cf)!important;}
#space.sc-city-mode-landscape .sc-town-map{height:calc(100dvh - 125px)!important;min-height:0!important;}
#space.sc-city-mode-portrait .sc-town-map{height:calc(100dvh - 185px)!important;min-height:0!important;}
#space.sc-city-fullscreen .sc-root{padding:10px max(12px,env(safe-area-inset-left)) calc(10px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-right))!important;}
#space.sc-city-fullscreen.sc-city-mode-landscape .sc-town-map{height:calc(100dvh - 84px)!important;}
#space.sc-city-fullscreen.sc-city-mode-portrait .sc-town-map{height:calc(100dvh - 135px)!important;}
#space.lr-space-city-shell .sc-cloth-thumb svg{display:block;object-fit:contain;}
#space.lr-space-city-shell .sc-cloth-thumb{display:grid;place-items:center;background:linear-gradient(145deg,#fffaf5,#eee6ef)!important;border-radius:14px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-thumb svg{width:100%!important;height:100%!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-cloth-thumb svg>rect:first-of-type{fill:#f3eaf2!important;}
#space.lr-space-city-shell .sc-closet-avatar{background:radial-gradient(ellipse at 50% 28%,#fffaf5 0%,#eee2ef 68%,#e5d8e7 100%)!important;}
@media(max-width:600px){#space.lr-space-city-shell .sc-town-map{height:70svh!important;min-height:520px!important;}#space.lr-space-city-shell .sc-room{height:68svh!important;min-height:500px!important;}#space.lr-space-city-shell .sc-clothes-item{min-height:90px;}#space.lr-space-city-shell .sc-cloth-thumb{width:55px!important;height:70px!important;}}
@media(orientation:landscape) and (max-height:560px){#space.lr-space-city-shell .sc-town-map{height:calc(100dvh - 130px)!important;min-height:280px!important;}#space.lr-space-city-shell .sc-closet-mirror{height:220px!important;}}

#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:112px!important;display:flex!important;align-items:center!important;gap:10px!important;padding:10px!important;border-radius:17px!important;background:linear-gradient(145deg,#fffdfa,#f7f2f5)!important;border:1px solid #e6dfe6!important;}
#space.lr-space-city-shell .sc-cloth-name{font:500 11px/1.55 system-ui,sans-serif!important;color:#6e6670!important;}
#space.lr-space-city-shell .sc-closet-avatar{min-height:280px!important;}
#space.lr-space-city-shell .sc3d-wardrobe-canvas{max-width:100%;height:100%;display:block;}
#space.lr-space-city-shell .sc-closet-mirror{min-height:320px!important;}
#space.lr-space-city-shell .sc-closet-mirror{height:330px!important;min-height:330px!important;max-width:280px!important;width:min(100%,248px)!important;margin:14px auto 10px!important;}
#space.lr-space-city-shell .sc-closet-avatar{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc3d-wardrobe-canvas{width:100%!important;height:100%!important;display:block!important;}
#space.lr-space-city-shell .sc-cloth-thumb{width:72px!important;height:96px!important;flex:none!important;}
#space.lr-space-city-shell .sc-cloth-thumb svg{width:100%!important;height:100%!important;display:block!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-town-map:fullscreen{width:100vw!important;height:100dvh!important;max-height:none!important;border-radius:0!important;}
#space.lr-space-city-shell.sc-city-mode-portrait .sc-town-map{height:calc(100dvh - 36px)!important;max-height:none!important;min-height:calc(100dvh - 36px)!important;}
#space.lr-space-city-shell.sc-city-mode-landscape .sc-town-map{height:calc(100dvh - 24px)!important;max-height:none!important;min-height:calc(100dvh - 24px)!important;}
@media(max-width:390px){#space.lr-space-city-shell .sc-cloth-thumb{width:58px;height:84px}#space.lr-space-city-shell .sc-clothes-item{gap:7px!important;padding:8px!important}}
@media(max-width:340px){#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:1fr!important}}
`;
  document.head.appendChild(css);

  // Immersive display is a SPACE CITY preference configured in City Settings.
  // No chooser is opened automatically on map entry. Fullscreen itself still requires a user gesture.
  const immersive={mode:'normal',wasFullscreen:false,
    setLayout(mode){this.mode=['normal','portrait','landscape'].includes(mode)?mode:'normal';const root=$('space');root?.classList.remove('sc-city-mode-portrait','sc-city-mode-landscape');if(this.mode==='portrait')root?.classList.add('sc-city-mode-portrait');if(this.mode==='landscape')root?.classList.add('sc-city-mode-landscape');if(this.mode==='normal'&&!document.fullscreenElement)root?.classList.remove('sc-city-fullscreen');},
    async enter(mode){const root=$('space');const chosen=['portrait','landscape'].includes(mode)?mode:(window.LRSpaceCity3DHost?.getDisplayMode?.()||'portrait');this.setLayout(chosen);try{if(!document.fullscreenElement){const target=root?.requestFullscreen?root:document.documentElement;await target.requestFullscreen({navigationUI:'hide'});}root?.classList.add('sc-city-fullscreen');this.wasFullscreen=true;const appbar=$('systemAppbar');if(appbar)appbar.classList.remove('show');if(screen.orientation?.lock){try{await screen.orientation.lock(chosen==='landscape'?'landscape':'portrait');}catch(err){window.toast?.('已进入全屏；浏览器不允许自动旋转，请手动旋转手机。');}}else{window.toast?.('已进入全屏；请手动旋转手机以匹配所选方向。');}setTimeout(()=>window.LRSpaceCity3D?.setActive(true),100);}catch(err){root?.classList.remove('sc-city-fullscreen');window.toast?.('设备不支持浏览器全屏，已保留沉浸布局；可继续使用普通地图。');}},
    exit(){if(document.fullscreenElement)document.exitFullscreen?.().catch?.(()=>{});screen.orientation?.unlock?.();$('space')?.classList.remove('sc-city-fullscreen');const bar=$('systemAppbar');if(bar&&$('space')?.classList.contains('active'))bar.classList.add('show');this.wasFullscreen=false;},
  };
  window.LRSpaceCityImmersive=immersive;
  document.addEventListener('fullscreenchange',()=>{const root=$('space');if(document.fullscreenElement&&root?.classList.contains('lr-space-city-shell'))root.classList.add('sc-city-fullscreen');else{root?.classList.remove('sc-city-fullscreen');if(immersive.wasFullscreen){screen.orientation?.unlock?.();immersive.wasFullscreen=false;const bar=$('systemAppbar');if(bar&&root?.classList.contains('active'))bar.classList.add('show');}}setTimeout(()=>window.LRSpaceCity3D?.setActive(worldViewVisible()),100);});
  const watchSpace=()=>{const deluxeStyle=$('sc-deluxe-v3-styles');if(deluxeStyle)document.head.appendChild(deluxeStyle);const body=$('scModalBody'),modal=$('scModal');if(modal&&!modal.dataset.deluxeObserved){modal.dataset.deluxeObserved='1';new MutationObserver(()=>{if(modal.hidden){window.LRSpaceCity3D?.disposeWardrobePreview?.();}else{window.LRSpaceCity3D?.setActive(false);}}).observe(modal,{attributes:true,attributeFilter:['hidden']});}if(body&&!body.dataset.deluxeObserved){body.dataset.deluxeObserved='1';new MutationObserver(()=>enhanceWardrobe(body)).observe(body,{childList:true,subtree:true});}};
  function enhanceWardrobe(root){
    const body=$('scModalBody');if(!body)return;const residentId=body.dataset.closetResident||'';const host=window.LRSpaceCity3DHost;const resident=host?.getResident?.(residentId);
    const stage=body.querySelector('.sc-closet-avatar');if(stage&&resident&&!stage.dataset.deluxeMounted){stage.dataset.deluxeMounted='1';stage.innerHTML=dollSvg(resident.name,resident.outfit||{});const slot=body.dataset.closetSlot||'hair';const outfit=slot==='sleep'?{...(resident.wardrobe?.sleepOutfit||resident.outfit),isSleeping:true}:resident.outfit;window.LRSpaceCity3D?.renderWardrobePreview?.(stage,resident,outfit);}
    body.querySelectorAll('.sc-clothes-item[data-sc-cloth] .sc-cloth-thumb').forEach(thumb=>{if(thumb.dataset.deluxeArt)return;const btn=thumb.closest('[data-sc-cloth]');if(!btn)return;thumb.dataset.deluxeArt='1';thumb.innerHTML=miniDollSvg(resident,btn.dataset.slot,btn.dataset.scCloth,body.querySelector(`[data-sc-color][data-slot="${btn.dataset.slot}"]`)?.dataset.scColor||'#c6a4d1');});
    body.querySelectorAll('.sc-lookbook-card').forEach(card=>{const s=card.querySelector('span');if(!s||s.dataset.deluxeArt)return;s.dataset.deluxeArt='1';s.innerHTML=dollSvg(card.querySelector('b')?.textContent||'穿搭',resident?.outfit||{});});
  }
  // SPACE CITY's own host API exposes a safe, cloned resident snapshot below in the patched v1 file.
  const waitHost=setInterval(()=>{if(window.LRSpaceCity3DHost){clearInterval(waitHost);watchSpace();immersive.setLayout(window.LRSpaceCity3DHost.getDisplayMode?.()||'normal');}},100);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{watchSpace();});else watchSpace();
  window.addEventListener('lr-space-v2-ready',()=>{watchSpace();immersive.setLayout(window.LRSpaceCity3DHost?.getDisplayMode?.()||'normal');});
  const spaceDomWatcher=new MutationObserver(()=>watchSpace());
  if(document.body)spaceDomWatcher.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>window.LRSpaceCity3D?.setActive(worldViewVisible()));
})();
