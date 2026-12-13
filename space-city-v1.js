/* LOVE RECORD · SPACE CITY · bundled cozy town + live-drawn avatar */
(() => {
  'use strict';

  const STORAGE_KEY = 'lr_space_city_state_v1';
  const CATALOG_URL = './assets/city/catalog.json';
  const $ = id => document.getElementById(id);

  let catalog = null;
  let cityState = loadState();
  let engine = null;
  let mods = null;
  let rafId = 0;
  let activeDrawer = null; // 'build' | 'avatar' | 'inspect' | null
  let buildMode = false;
  let selectedCatalogId = null;
  let selectedPlacementUid = null;
  let movingUid = null;
  let avatarTab = 'face'; // 'face' | 'hair' | 'outfit'
  let dirObserver = null;


  function defaultState() {
    return {
      catalogVersion: 3,
      layout: null,
      life: { coins: 120, energy: 82, mood: 76 },
      avatar: {
        presetId: 'starter-girl',
        expressions: { happy: 0.25, relaxed: 0, surprised: 0, sad: 0, aa: 0, ih: 0, ou: 0 },
        colors: { hair: '', eye: '', skin: '' },
        hiddenMeshes: [],
        look: {
          gender: 'girl', faceWidth: 1, jaw: 0.48, eyeSize: 1, eyeGap: 1,
          eyeTilt: 0.12, nose: 0.48, mouth: 0.72,
          hair: 'long', hairColor: '#49323a', eyeColor: '#70506f', skinColor: '#f6d6c7',
          outfit: 'lavender', outfitColor: '#b99acb'
        }
      }
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return defaultState();
      const base = defaultState();
      return {
        catalogVersion: Number(raw.catalogVersion) || 0,
        layout: Array.isArray(raw.layout) ? raw.layout : null,
        life: Object.assign({}, base.life, raw.life || {}),
        avatar: {
          ...base.avatar,
          ...(raw.avatar || {}),
          expressions: Object.assign({}, base.avatar.expressions, raw.avatar?.expressions || {}),
          colors: Object.assign({}, base.avatar.colors, raw.avatar?.colors || {}),
          hiddenMeshes: Array.isArray(raw.avatar?.hiddenMeshes) ? raw.avatar.hiddenMeshes : [],
          look: Object.assign({}, base.avatar.look, raw.avatar?.look || {})
        }
      };
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cityState));
    } catch (e) {
      console.warn('[SPACE City] 保存状态失败:', e);
    }
  }

  function notify(msg) {
    if (window.LRSpaceStoryBridge?.toast) window.LRSpaceStoryBridge.toast(msg);
    else if (typeof window.toast === 'function') window.toast(msg);
    else console.info('[SPACE City]', msg);
  }

  async function loadCatalog() {
    if (catalog) return catalog;
    try {
      const res = await fetch(CATALOG_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      catalog = await res.json();
    } catch (err) {
      console.warn('[SPACE City] catalog.json 读取失败，使用内置默认配置:', err);
      catalog = { gridSize: 12, cellSize: 2.2, avatars: { presets: [], charOverrides: {} }, buildings: [], defaultLayout: [] };
    }
    if (!Array.isArray(cityState.layout)) {
      cityState.layout = JSON.parse(JSON.stringify(catalog.defaultLayout || []));
    } else if ((cityState.catalogVersion || 0) < (catalog.version || 3)) {
      const present = new Set(cityState.layout.map(x => x.typeId));
      for (const item of (catalog.defaultLayout || [])) {
        if (!present.has(item.typeId)) cityState.layout.push(JSON.parse(JSON.stringify(item)));
      }
    }
    cityState.catalogVersion = catalog.version || 3;
    saveState();
    if (!selectedCatalogId && catalog.buildings?.length) selectedCatalogId = catalog.buildings[0].id;
    return catalog;
  }

  /* =========================================================
   * 1. Mount 【我的城市】 Hub Card right below 剧情工作台
   * ========================================================= */
  function ensureCityHub() {
    const dir = $('lrSpaceV2Directory');
    if (!dir) return;
    if ($('lrSpaceCityHub')) return;

    const storyHub = $('lrSpaceStoryHub');
    const head = dir.querySelector('.lr-space-v2-head');
    const contactsCount = window.LRSpaceStoryBridge?.getContacts?.()?.length || 0;

    const hub = document.createElement('section');
    hub.id = 'lrSpaceCityHub';
    hub.className = 'lr-city-hub';
    hub.innerHTML = `
      <div class="lr-city-hub-head">
        <div>
          <div class="lr-city-label">SPACE CITY · LITTLE LIFE</div>
          <h2>我的城市</h2>
          <p>一进入就有完整街区和初始居民。可以实时捏脸换装、走进小屋和店铺，和城市里的 CHAR 偶遇。</p>
        </div>
        <div class="lr-city-hub-mark">🏙️</div>
      </div>
      <div class="lr-city-hub-meta">
        <span class="lr-city-pill">🏡 自带完整小镇</span>
        <span class="lr-city-pill">✨ 实时捏脸换装</span>
        <span class="lr-city-pill">🚶 ${contactsCount} 位 CHAR 已就绪</span>
      </div>
      <div class="lr-city-hub-actions">
        <button class="lr-city-btn primary" type="button" data-city-action="enter">进入 SPACE CITY</button>
        <button class="lr-city-btn" type="button" data-city-action="enter-avatar">捏脸与换装</button>
      </div>
    `;

    if (storyHub) {
      storyHub.insertAdjacentElement('afterend', hub);
    } else if (head) {
      head.insertAdjacentElement('afterend', hub);
    } else {
      dir.appendChild(hub);
    }
  }

  function observeStoryHubMount() {
    const dir = $('lrSpaceV2Directory');
    if (!dir) return;
    ensureCityHub();
    if (dirObserver) dirObserver.disconnect();
    dirObserver = new MutationObserver(() => {
      const storyHub = $('lrSpaceStoryHub');
      const cityHub = $('lrSpaceCityHub');
      if (!cityHub) {
        ensureCityHub();
      } else if (storyHub && storyHub.nextElementSibling !== cityHub) {
        storyHub.insertAdjacentElement('afterend', cityHub);
      }
    });
    dirObserver.observe(dir, { childList: true });
  }

  /* =========================================================
   * 2. Workspace DOM Shell
   * ========================================================= */
  function ensureWorkspace() {
    const root = $('space');
    if (!root) return null;
    if ($('lrSpaceCityWorkspace')) return $('lrSpaceCityWorkspace');

    const wrap = document.createElement('section');
    wrap.id = 'lrSpaceCityWorkspace';
    wrap.hidden = true;
    wrap.innerHTML = `
      <div id="lrSpaceCityCanvasWrap"></div>
      <div id="lrSpaceCityLabels"></div>
      <section id="lrCityInterior" class="lr-city-interior" hidden></section>

      <header class="lr-city-hud-top">
        <div class="lr-city-hud-group">
          <button class="lr-city-hud-chip" type="button" data-city-action="exit">‹ 返回 SPACE</button>
        </div>
        <div class="lr-city-hud-group">
          <button class="lr-city-hud-chip" id="lrCityResetCamBtn" type="button" data-city-action="reset-camera">视角复位</button>
          <button class="lr-city-hud-chip" id="lrCityBuildToggle" type="button" data-city-action="toggle-build">建造</button>
          <button class="lr-city-hud-chip" id="lrCityAvatarToggle" type="button" data-city-action="toggle-avatar">捏脸/换装</button>
        </div>
      </header>

      <div id="lrCityStatusBanner" class="lr-city-status-banner" hidden></div>

      <div class="lr-city-bottom-stack">
        <section id="lrCityPanelInspect" class="lr-city-panel" hidden></section>
        <section id="lrCityPanelBuild" class="lr-city-panel" hidden></section>
        <section id="lrCityPanelAvatar" class="lr-city-panel" hidden></section>

        <div class="lr-city-dock" id="lrCityQuickDock">
          <span class="lr-city-hint-chip">点击建筑进入室内 · 点击地面让角色散步</span>
        </div>
      </div>
    `;
    root.appendChild(wrap);
    return wrap;
  }

  /* =========================================================
   * 3. Lazy-load Three.js ESM for the bundled procedural town
   * ========================================================= */
  async function ensureThreeModules() {
    if (mods) return mods;
    const [THREE, orbitMod] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js')
    ]);
    mods = { THREE, OrbitControls: orbitMod.OrbitControls };
    return mods;
  }



  /* =========================================================
   * 4. Coordinate & Grid Helpers
   * ========================================================= */
  function gridToWorld(gx, gz) {
    const size = catalog?.gridSize || 12;
    const cell = catalog?.cellSize || 2.2;
    const half = (size - 1) * 0.5;
    return {
      x: (gx - half) * cell,
      z: (gz - half) * cell
    };
  }

  function worldToGrid(wx, wz) {
    const size = catalog?.gridSize || 12;
    const cell = catalog?.cellSize || 2.2;
    const half = (size - 1) * 0.5;
    const gx = Math.max(0, Math.min(size - 1, Math.round(wx / cell + half)));
    const gz = Math.max(0, Math.min(size - 1, Math.round(wz / cell + half)));
    return { gx, gz };
  }

  function setStatusBanner(text) {
    const banner = $('lrCityStatusBanner');
    if (!banner) return;
    if (!text) {
      banner.hidden = true;
      banner.textContent = '';
    } else {
      banner.textContent = text;
      banner.hidden = false;
    }
  }



  /* =========================================================
   * 5. 3D Engine Initialization & Scene Graph
   * ========================================================= */
  async function initEngine() {
    await loadCatalog();
    await ensureThreeModules();

    const container = $('lrSpaceCityCanvasWrap');
    if (!container) return;
    if (engine) { onResize(); return; }

    const { THREE, OrbitControls } = mods;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdde9e6);
    scene.fog = new THREE.Fog(0xdde9e6, 36, 88);

    const camera = new THREE.PerspectiveCamera(43, width / height, 0.1, 180);
    camera.position.set(15, 15, 21);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 9;
    controls.maxDistance = 39;
    controls.target.set(0, 1.0, 0);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xfff8f1, 0x9db49e, 1.55));
    const sun = new THREE.DirectionalLight(0xfff1da, 2.0);
    sun.position.set(-12, 24, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 70;
    sun.shadow.camera.left = -23;
    sun.shadow.camera.right = 23;
    sun.shadow.camera.top = 23;
    sun.shadow.camera.bottom = -23;
    sun.shadow.bias = -0.00035;
    scene.add(sun);

    const totalSize = (catalog.gridSize || 12) * (catalog.cellSize || 2.2);
    const groundGeo = new THREE.PlaneGeometry(totalSize + 18, totalSize + 18);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xaec49f, roughness: 1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.isGround = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(totalSize, catalog.gridSize || 12, 0x9d8ba4, 0xc1b8c6);
    gridHelper.position.y = 0.03;
    gridHelper.visible = false;
    scene.add(gridHelper);

    const backdropGroup = new THREE.Group();
    const buildingsGroup = new THREE.Group();
    const actorsGroup = new THREE.Group();
    const sceneryGroup = new THREE.Group();
    scene.add(backdropGroup, buildingsGroup, actorsGroup, sceneryGroup);
    engine = {
      scene, camera, renderer, controls, ground, gridHelper,
      backdropGroup, buildingsGroup, actorsGroup, sceneryGroup,
      mixers: [], buildingInstances: new Map(), player: null, npcs: [],
      raycaster: new THREE.Raycaster(), clock: new THREE.Clock(), modelCache: new Map(),
      interiorUid: null
    };
    bindCanvasPointer(renderer.domElement);
    window.addEventListener('resize', onResize);
    setStatusBanner('正在布置你的第一座小镇…');
    await Promise.all([loadTownBackdrop(), rebuildBuildings(), spawnPlayer(), syncContactsAsNpcs()]);
    setStatusBanner('');
    startLoop();
  }



  function onResize() {
    if (!engine) return;
    const container = $('lrSpaceCityCanvasWrap');
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    engine.camera.aspect = w / h;
    engine.camera.updateProjectionMatrix();
    engine.renderer.setSize(w, h);
  }

  /* =========================================================
   * 6. Town Backdrop & Building Loader
   * ========================================================= */
  function standardMat(color, roughness = 0.86, metalness = 0) {
    return new mods.THREE.MeshStandardMaterial({ color, roughness, metalness });
  }

  function addMesh(group, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new mods.THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function addBox(group, w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) {
    return addMesh(group, new mods.THREE.BoxGeometry(w, h, d), material, x, y, z, rx, ry, rz);
  }

  function makeSignTexture(title, subtitle, bg = '#fff8ed', ink = '#614b58') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.beginPath(); x.roundRect(8, 8, 496, 176, 42); x.fill();
    x.strokeStyle = 'rgba(105,75,88,.26)'; x.lineWidth = 5; x.stroke();
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '600 54px Georgia, serif'; x.fillText(title, 256, 78);
    x.font = '500 22px sans-serif'; x.fillStyle = '#927b83'; x.fillText(subtitle, 256, 137);
    const texture = new mods.THREE.CanvasTexture(c); texture.colorSpace = mods.THREE.SRGBColorSpace;
    return texture;
  }

  function addSign(group, title, subtitle, x, y, z, bg, ink, width = 2.05) {
    const tex = makeSignTexture(title, subtitle, bg, ink);
    const mat = new mods.THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9 });
    const board = addMesh(group, new mods.THREE.PlaneGeometry(width, width * 0.375), mat, x, y, z);
    board.userData.signTexture = tex;
    return board;
  }

  function roundedWallGeometry(width, height, depth) {
    const T = mods.THREE;
    const r = 0.22;
    const sh = new T.Shape();
    sh.moveTo(-width/2+r, 0); sh.lineTo(width/2-r, 0); sh.quadraticCurveTo(width/2,0,width/2,r);
    sh.lineTo(width/2,height-r); sh.quadraticCurveTo(width/2,height,width/2-r,height);
    sh.lineTo(-width/2+r,height); sh.quadraticCurveTo(-width/2,height,-width/2,height-r);
    sh.lineTo(-width/2,r); sh.quadraticCurveTo(-width/2,0,-width/2+r,0);
    const g = new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:0.055,bevelThickness:0.045});
    g.translate(0,0,-depth/2);
    return g;
  }

  function addArchedWindow(group, x, y, z, scale = 1, frameColor = '#f8eee0') {
    const T = mods.THREE;
    const frame = standardMat(frameColor,0.7);
    const glass = new T.MeshStandardMaterial({color:0x9dbdc0,roughness:0.28,metalness:0.08,emissive:0x45636a,emissiveIntensity:0.12});
    const w=.86*scale,h=1.08*scale;
    addBox(group,w+.17*scale,h+.16*scale,.10*scale,frame,x,y,z);
    addBox(group,w,h,.115*scale,glass,x,y,z+.067*scale);
    addBox(group,.045*scale,h,.03*scale,frame,x,y,z+.135*scale);
    addBox(group,w,.045*scale,.03*scale,frame,x,y+h*.13*scale,z+.135*scale);
    // arched crown made from a thick curved line, not a flat sticker
    const curve = new T.QuadraticBezierCurve3(new T.Vector3(x-w/2,y+h/2,z+.14*scale),new T.Vector3(x,y+h*.95,z+.14*scale),new T.Vector3(x+w/2,y+h/2,z+.14*scale));
    const arch= new T.Mesh(new T.TubeGeometry(curve,18,.055*scale,7,false),frame); arch.castShadow=true; group.add(arch);
    // a soft sill and flower box
    addBox(group,w+.18*scale,.09*scale,.19*scale,frame,x,y-h/2-.09*scale,z+.10*scale);
    return {w,h};
  }

  function addDoor(group, x, y, z, color = '#76576a', trim = '#f5e9d9') {
    const T = mods.THREE;
    const doorMat=standardMat(color,.78), trimMat=standardMat(trim,.72), glassMat=new T.MeshStandardMaterial({color:0xc4d7d3,roughness:.25,metalness:.06});
    const shape=new T.Shape(); shape.moveTo(-.47,0); shape.lineTo(.47,0); shape.lineTo(.47,1.45); shape.quadraticCurveTo(.47,2.08,0,2.08); shape.quadraticCurveTo(-.47,2.08,-.47,1.45); shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:true,bevelThickness:.04,bevelSize:.035,bevelSegments:2});
    geo.translate(x,y,z);
    const panel=new T.Mesh(geo,doorMat); panel.castShadow=true; panel.receiveShadow=true; group.add(panel);
    // decorative inset glass panes
    addBox(group,.49,.68,.025,glassMat,x,y+1.19,z+.12);
    addBox(group,.055,.70,.035,trimMat,x,y+1.19,z+.145);
    addBox(group,.50,.045,.035,trimMat,x,y+1.19,z+.145);
    addMesh(group,new T.SphereGeometry(.055,12,10),standardMat('#d7b778',.34,.45),x+.31,y+.91,z+.19);
    return panel;
  }

  function addFlowerBox(group,x,y,z,color='#e9a9bd'){
    addBox(group,.9,.22,.28,standardMat('#a87965'),x,y,z);
    const leaf=standardMat('#729579'); const bloom=standardMat(color,.62);
    for(let i=0;i<5;i++){
      const dx=(i-2)*.16;
      addMesh(group,new mods.THREE.SphereGeometry(.14,10,8),leaf,x+dx,y+.16,z);
      addMesh(group,new mods.THREE.SphereGeometry(.10,10,8),bloom,x+dx,y+.28,z+.02);
    }
  }

  function createShopBuilding(def) {
    const T=mods.THREE, g=new T.Group();
    const isCafe=def.id==='cafe_shop', isBoutique=def.id==='boutique_shop';
    const wallColor=isCafe?'#e9d2b8':isBoutique?'#ead2db':'#d9e1c9';
    const roofColor=isCafe?'#b96f61':isBoutique?'#8e789b':'#7f687e';
    const trimColor=isCafe?'#fff0d9':isBoutique?'#fff1f3':'#f8f0df';
    const wall=standardMat(wallColor), roof=standardMat(roofColor,.78), trim=standardMat(trimColor,.7);
    const w=4.05,d=3.35,h=2.75;
    addMesh(g,new T.BoxGeometry(w+.36,.22,d+.36),standardMat('#b9a88f'),0,.12,0);
    addMesh(g,roundedWallGeometry(w,h,d),wall,0,.23,0);
    // gabled roof with generous overhang and a warm underside
    const sh=new T.Shape(); sh.moveTo(-w/2-.34,h+.13); sh.lineTo(0,h+1.42); sh.lineTo(w/2+.34,h+.13); sh.closePath();
    const roofGeo=new T.ExtrudeGeometry(sh,{depth:d+.56,bevelEnabled:true,bevelSegments:2,bevelSize:.07,bevelThickness:.06}); roofGeo.translate(0,0,-(d+.56)/2);
    addMesh(g,roofGeo,roof,0,.23,0);
    addBox(g,w+.58,.12,d+.58,trim,0,h+.24,0);
    // front porch and door
    addMesh(g,new T.BoxGeometry(1.35,.18,.76),standardMat('#b89e88'),0,.39,d/2+.37);
    for(const x of [-.63,.63]) addBox(g,.11,1.7,.11,trim,x,1.15,d/2+.60);
    addDoor(g,0,.25,d/2+.12,isCafe?'#855b4f':isBoutique?'#a16f89':'#806977',trimColor);
    if(isCafe){
      addArchedWindow(g,-1.27,1.55,d/2+.11,.94,trimColor);
      addArchedWindow(g,1.27,1.55,d/2+.11,.94,trimColor);
      // striped shop awning with scalloped front valance
      const awningY=2.43, awningZ=d/2+.43;
      addBox(g,2.62,.13,.92,standardMat('#f7ead7'),0,awningY,awningZ,-.12,0,0);
      const stripeColors=['#c97b71','#f7e7d1','#c97b71','#f7e7d1','#c97b71','#f7e7d1'];
      stripeColors.forEach((c,i)=>addBox(g,.43,.10,.88,standardMat(c),-1.08+i*.43,awningY+.005,awningZ+.02,-.12,0,0));
      addSign(g,'CAFÉ','COFFEE  ·  BAKES',0,3.12,d/2+.24,'#fff1df','#775b51',2.15);
      addFlowerBox(g,-1.28,.65,d/2+.55,'#e9a4b3'); addFlowerBox(g,1.28,.65,d/2+.55,'#e4b66f');
      // outside tiny bistro table
      addMesh(g,new T.CylinderGeometry(.35,.37,.10,24),standardMat('#f1dfc9'),-1.55,.63,d/2+1.05);
      addMesh(g,new T.CylinderGeometry(.055,.07,.62,12),standardMat('#866d64'),-1.55,.31,d/2+1.05);
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3;addMesh(g,new T.CylinderGeometry(.045,.06,.38,10),standardMat('#866d64'),-1.55+Math.cos(a)*.25,.19,d/2+1.05+Math.sin(a)*.25);}
    } else if(isBoutique){
      addArchedWindow(g,-1.25,1.55,d/2+.11,1.18,'#fff5f4');
      addArchedWindow(g,1.25,1.55,d/2+.11,1.18,'#fff5f4');
      addSign(g,'ATELIER','CLOTHING  ·  LITTLE FINDS',0,3.13,d/2+.24,'#fff0f3','#795e79',2.35);
      // display window garments on hangers
      for(let i=0;i<3;i++){
        const x=-1.55+i*.22;
        addMesh(g,new T.ConeGeometry(.12,.40,5),standardMat(['#c4a6d5','#e4a8b4','#9eb9b0'][i]),x,1.65,d/2+.30,0,0,Math.PI);
      }
      addFlowerBox(g,-1.30,.65,d/2+.58,'#e7a4be'); addFlowerBox(g,1.30,.65,d/2+.58,'#d4a2cf');
    } else {
      addArchedWindow(g,-1.23,1.55,d/2+.11,.98,trimColor);
      addArchedWindow(g,1.23,1.55,d/2+.11,.98,trimColor);
      addSign(g,'SWEET HOME','A LITTLE PLACE TO REST',0,3.12,d/2+.24,'#fff8eb','#756078',2.28);
      addFlowerBox(g,-1.30,.65,d/2+.56,'#df9fae'); addFlowerBox(g,1.30,.65,d/2+.56,'#e3b76e');
      // chimney and tiny roof dormer
      addBox(g,.62,1.05,.62,standardMat('#b98d7e'),1.30,3.38,-.78);
      addBox(g,.78,.14,.78,trim,1.30,3.93,-.78);
    }
    // side wall pilasters and roof ridge details
    for(const x of [-w/2+.12,w/2-.12]) addBox(g,.10,h-.24,.12,trim,x,h/2+.23,d/2+.02);
    addMesh(g,new T.CylinderGeometry(.055,.055,d+.42,10),standardMat('#e2c6a7'),0,h+1.43,0,Math.PI/2,0,0);
    return g;
  }

  function createTreeModel(pink=false){
    const T=mods.THREE,g=new T.Group();
    const trunk=standardMat('#916b55'), leaf=standardMat(pink?'#d99caf':'#7fa17c'), leaf2=standardMat(pink?'#efc4cc':'#9bb48b');
    addMesh(g,new T.CylinderGeometry(.18,.32,1.85,9),trunk,0,.95,0,0,0,.08);
    const clusters=pink?[[0,2.0,0,.92],[-.48,2.25,.12,.64],[.48,2.30,-.12,.68],[0,2.68,-.06,.66],[-.18,1.95,.48,.48]]:[[0,2.15,0,1.0],[-.55,2.35,.12,.66],[.53,2.38,-.12,.69],[0,2.82,-.05,.72],[-.20,1.98,.46,.55]];
    clusters.forEach((p,i)=>addMesh(g,new T.IcosahedronGeometry(p[3],2),i%2?leaf2:leaf,p[0],p[1],p[2]));
    if(pink){
      const bloom=standardMat('#f6d7dc');
      for(let i=0;i<21;i++){
        const a=i*2.399, r=.48+(i%4)*.11, y=2.1+(i%5)*.16;
        addMesh(g,new T.SphereGeometry(.075,8,7),bloom,Math.cos(a)*r,y,Math.sin(a)*r);
      }
    }
    return g;
  }

  function createBuiltinBuilding(def){
    const T=mods.THREE, g=new T.Group();
    if(['home_villa','cafe_shop','boutique_shop'].includes(def.id)) return createShopBuilding(def);
    if(def.id==='sakura_tree') return createTreeModel(true);
    if(def.id==='street_lamp'){
      const metal=standardMat('#6e6672',.35,.62), gold=standardMat('#d5b679',.38,.35);
      addMesh(g,new T.CylinderGeometry(.055,.085,2.65,12),metal,0,1.32,0);
      addMesh(g,new T.CylinderGeometry(.22,.15,.16,12),gold,0,2.57,0);
      addMesh(g,new T.CylinderGeometry(.10,.16,.30,8),new T.MeshStandardMaterial({color:0xffe6a9,emissive:0xffd27b,emissiveIntensity:.55,roughness:.32}),0,2.84,0);
      addMesh(g,new T.ConeGeometry(.22,.18,8),metal,0,3.08,0);
      addMesh(g,new T.SphereGeometry(.06,9,8),gold,0,3.22,0);
      return g;
    }
    if(def.id==='park_fountain'){
      const stone=standardMat('#d8d0c5'), edge=standardMat('#f1e6d9'), water=new T.MeshStandardMaterial({color:0x91c9ca,roughness:.22,metalness:.12,transparent:true,opacity:.9});
      addMesh(g,new T.CylinderGeometry(1.42,1.54,.28,48),stone,0,.18,0);
      addMesh(g,new T.CylinderGeometry(1.28,1.38,.16,48),edge,0,.37,0);
      addMesh(g,new T.CylinderGeometry(1.17,1.17,.055,48),water,0,.40,0);
      addMesh(g,new T.CylinderGeometry(.40,.54,.38,24),stone,0,.60,0);
      addMesh(g,new T.CylinderGeometry(.15,.27,.55,20),edge,0,.99,0);
      addMesh(g,new T.SphereGeometry(.22,18,14),water,0,1.35,0);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;addMesh(g,new T.SphereGeometry(.07,8,8),standardMat('#d4e7e3'),Math.cos(a)*.83,.47,Math.sin(a)*.83);}
      return g;
    }
    return createTreeModel(false);
  }

  function createTownScenery(){
    if(!engine || engine.sceneryGroup.children.length) return;
    const T=mods.THREE, g=engine.sceneryGroup;
    const pathMat=standardMat('#d9ceb9'), edgeMat=standardMat('#c4b49e'), grassMat=standardMat('#9dbb91');
    const groundStrip=(w,d,mat,x,z,y=.045)=>{const m=addMesh(g,new T.PlaneGeometry(w,d),mat,x,y,z,-Math.PI/2);m.receiveShadow=true;return m;};
    // softly layered paths, with separate heights to avoid surface flicker
    groundStrip(3.8,31,edgeMat,0,0,.046); groundStrip(31,3.8,edgeMat,0,0,.046);
    groundStrip(3.15,31,pathMat,0,0,.052); groundStrip(31,3.15,pathMat,0,0,.052);
    groundStrip(1.25,28,pathMat,0,10.25,.054); groundStrip(1.15,28,pathMat,0,-5.15,.054);
    // small plaza in the middle
    addMesh(g,new T.CylinderGeometry(3.25,3.4,.14,64),edgeMat,-1.1,.07,-1.1);
    addMesh(g,new T.CylinderGeometry(3.05,3.12,.10,64),pathMat,-1.1,.15,-1.1);
    // pale paving dots and flower beds around the plaza
    const bedMat=standardMat('#789b78');
    [[-5,-4],[3,-5],[-5,3],[4,4],[-10,-1],[10,0]].forEach(([x,z],i)=>{
      addMesh(g,new T.CylinderGeometry(.72,.83,.18,24),bedMat,x,.10,z);
      const fmat=standardMat(['#e5a8b8','#f0d18c','#c6acd8'][i%3]);
      for(let k=0;k<5;k++){const a=k*1.256;addMesh(g,new T.SphereGeometry(.13,9,8),fmat,x+Math.cos(a)*.42,.34,z+Math.sin(a)*.42);}
    });
    // trees and shaped hedges at the town edges
    [[-10,-9],[-10,8],[10,-9],[10,8],[-4,-10],[5,-10]].forEach(([x,z],i)=>{
      const tree=createTreeModel(i%3===0); tree.position.set(x,0,z); tree.scale.setScalar(i%2?.86:1); g.add(tree);
    });
    for(const [x,z] of [[-9,1],[9,1],[-4,10],[4,10]]){
      addMesh(g,new T.SphereGeometry(.48,12,10),standardMat('#759675'),x,.45,z);
    }
    // small paving stones guide the walk to the shops
    for(let i=0;i<7;i++){
      const z=5.2-i*1.55;
      addMesh(g,new T.BoxGeometry(.72,.08,.50),standardMat('#e6d9c8'),0,.10,z,0,.06*(i%2),0);
    }
  }

  async function loadTownBackdrop() {
    // The town is generated from bundled scene code: no external GLB download is required.
    createTownScenery();
  }





  async function rebuildBuildings() {
    if (!engine) return;
    while (engine.buildingsGroup.children.length) engine.buildingsGroup.remove(engine.buildingsGroup.children[0]);
    engine.buildingInstances.clear();
    const defs = new Map((catalog.buildings || []).map(b => [b.id, b]));
    for (const item of (cityState.layout || [])) {
      const def = defs.get(item.typeId) || { id:item.typeId, name:item.typeId, footprint:[1,1], accentColor:'#b79bc7' };
      const holder = new mods.THREE.Group();
      const pos = gridToWorld(item.gx,item.gz);
      holder.position.set(pos.x,0,pos.z);
      holder.rotation.y=((item.rot||0)*Math.PI)/180;
      holder.userData.buildingUid=item.uid;
      const model=createBuiltinBuilding(def);
      holder.add(model);
      // Keep the whole building comfortably inside its reserved grid footprint.
      if(def.category==='decor' && def.id!=='park_fountain') model.scale.setScalar(def.id === 'sakura_tree' ? 0.88 : 0.92);
      engine.buildingsGroup.add(holder);
      engine.buildingInstances.set(item.uid,{placement:item,group:holder,meta:def,isPlaceholder:false});
    }
  }

  /* =========================================================
   * 7. Live-drawn Avatar, 实时捏脸 & 换装
   * ========================================================= */
  function defaultAvatarLook(overrides={}) {
    return Object.assign({gender:'girl',faceWidth:1,jaw:.48,eyeSize:1,eyeGap:1,eyeTilt:.12,nose:.48,mouth:.72,hair:'long',hairColor:'#49323a',eyeColor:'#70506f',skinColor:'#f6d6c7',outfit:'lavender',outfitColor:'#b99acb'},overrides||{});
  }

  function avatarGradient(ctx,x1,y1,x2,y2,stops){
    const g=ctx.createLinearGradient(x1,y1,x2,y2); stops.forEach(([p,c])=>g.addColorStop(p,c)); return g;
  }

  function drawAvatarArtwork(canvas, rawLook={}) {
    const look=defaultAvatarLook(rawLook), c=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    c.clearRect(0,0,W,H); c.save(); c.lineJoin='round'; c.lineCap='round';
    const girl=look.gender!=='boy';
    const hair=look.hairColor, skin=look.skinColor, eye=look.eyeColor;
    const hairFill=avatarGradient(c,150,100,355,500,[[0,'#251c29'],[.32,hair],[.72,hair],[1,'#241e2b']]);
    const skinFill=avatarGradient(c,170,185,342,410,[[0,'#ffe8dc'],[.45,skin],[1,'#dba99a']]);
    const cloth=look.outfitColor||'#b99acb';
    const clothFill=avatarGradient(c,160,390,355,665,[[0,'#fff8ed'],[.38,cloth],[1,'#78658e']]);
    const outline='#735a62';
    // Hair behind the shoulders: sculpted silhouette with individual curved locks.
    c.fillStyle=hairFill; c.strokeStyle=outline; c.lineWidth=5;
    c.beginPath();
    if(look.hair==='long'){
      c.moveTo(165,213); c.bezierCurveTo(118,285,142,405,126,535); c.bezierCurveTo(126,594,168,615,197,554);
      c.bezierCurveTo(226,505,219,404,226,345); c.lineTo(292,345); c.bezierCurveTo(305,432,303,536,340,580);
      c.bezierCurveTo(382,626,404,567,379,481); c.bezierCurveTo(365,395,397,276,347,205); c.closePath();
    } else if(look.hair==='ponytail'){
      c.moveTo(164,205); c.bezierCurveTo(108,268,143,370,161,430); c.bezierCurveTo(175,464,215,424,218,370);
      c.lineTo(300,370); c.bezierCurveTo(318,433,363,459,390,421); c.bezierCurveTo(415,334,390,236,347,198); c.closePath();
      c.moveTo(348,270); c.bezierCurveTo(430,303,425,440,370,502); c.bezierCurveTo(398,420,364,382,342,359); c.closePath();
    } else {
      c.moveTo(163,211); c.bezierCurveTo(123,273,139,383,185,438); c.bezierCurveTo(212,462,221,401,226,353);
      c.lineTo(290,353); c.bezierCurveTo(306,416,335,456,369,431); c.bezierCurveTo(402,361,391,258,347,205); c.closePath();
    }
    c.fill(); c.stroke();
    // Neck, legs and shoes.
    c.fillStyle=skinFill; c.strokeStyle='#a87976'; c.lineWidth=3;
    c.beginPath(); c.moveTo(221,365); c.lineTo(290,365); c.lineTo(294,430); c.quadraticCurveTo(258,457,218,430); c.closePath(); c.fill(); c.stroke();
    const legGrad=avatarGradient(c,190,500,330,690,[[0,'#ffe9df'],[.5,skin],[1,'#c99589']]);
    c.fillStyle=legGrad; c.beginPath();
    c.moveTo(215,545); c.quadraticCurveTo(204,594,207,652); c.quadraticCurveTo(208,678,235,679); c.lineTo(253,679); c.quadraticCurveTo(260,666,250,645); c.lineTo(256,555);
    c.moveTo(270,552); c.lineTo(280,646); c.quadraticCurveTo(273,666,288,679); c.lineTo(321,679); c.quadraticCurveTo(337,673,324,650); c.quadraticCurveTo(310,591,307,540); c.closePath(); c.fill();
    // soft socks and shoes
    c.fillStyle='#fff4ec'; c.beginPath(); c.moveTo(207,632); c.quadraticCurveTo(229,642,253,634); c.lineTo(254,671); c.quadraticCurveTo(229,682,208,671); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(279,634); c.quadraticCurveTo(302,640,322,630); c.lineTo(331,670); c.quadraticCurveTo(303,684,286,672); c.closePath(); c.fill();
    const shoe=avatarGradient(c,205,665,330,718,[[0,'#8b6574'],[1,'#473c4b']]);
    c.fillStyle=shoe; c.strokeStyle='#554451'; c.lineWidth=4;
    c.beginPath(); c.moveTo(208,668); c.quadraticCurveTo(229,677,250,666); c.quadraticCurveTo(263,690,251,710); c.quadraticCurveTo(227,728,190,711); c.quadraticCurveTo(185,687,208,668); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(286,668); c.quadraticCurveTo(308,674,329,664); c.quadraticCurveTo(350,684,342,707); c.quadraticCurveTo(316,727,282,710); c.quadraticCurveTo(274,686,286,668); c.fill(); c.stroke();
    c.strokeStyle='rgba(255,255,255,.55)'; c.lineWidth=4; c.beginPath(); c.moveTo(211,694); c.quadraticCurveTo(228,701,244,692); c.moveTo(293,694); c.quadraticCurveTo(312,700,330,690); c.stroke();
    // Outfit silhouette, with real curves and seams rather than blocky parts.
    c.fillStyle=clothFill; c.strokeStyle=outline; c.lineWidth=5;
    c.beginPath();
    c.moveTo(218,411); c.quadraticCurveTo(256,430,294,410); c.quadraticCurveTo(334,423,352,484);
    c.lineTo(338,553); c.quadraticCurveTo(255,574,173,551); c.lineTo(160,484); c.quadraticCurveTo(179,425,218,411); c.closePath(); c.fill(); c.stroke();
    // sleeves and arms
    c.fillStyle=avatarGradient(c,145,420,360,600,[[0,'#fff8ef'],[.55,cloth],[1,'#8a7696']]);
    c.beginPath(); c.moveTo(190,431); c.quadraticCurveTo(157,435,143,479); c.lineTo(116,565); c.quadraticCurveTo(119,588,143,588); c.quadraticCurveTo(164,574,174,541); c.lineTo(214,478); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(321,431); c.quadraticCurveTo(355,435,370,479); c.lineTo(397,562); c.quadraticCurveTo(393,587,370,588); c.quadraticCurveTo(350,574,340,541); c.lineTo(299,478); c.closePath(); c.fill(); c.stroke();
    // hands
    c.fillStyle=skinFill; c.beginPath(); c.moveTo(120,568); c.quadraticCurveTo(105,579,111,602); c.quadraticCurveTo(122,620,139,602); c.lineTo(145,581); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(374,568); c.quadraticCurveTo(360,580,366,602); c.quadraticCurveTo(378,620,394,602); c.lineTo(401,581); c.closePath(); c.fill(); c.stroke();
    // collar, buttons, cuffs and fine tailoring
    c.fillStyle='#fff8ef'; c.beginPath(); c.moveTo(218,411); c.lineTo(256,446); c.lineTo(291,411); c.quadraticCurveTo(285,461,256,474); c.quadraticCurveTo(227,461,218,411); c.fill(); c.stroke();
    c.strokeStyle='rgba(255,255,255,.78)'; c.lineWidth=3; c.beginPath(); c.moveTo(256,473); c.lineTo(256,545); c.stroke();
    for(let yy=485;yy<538;yy+=19){c.fillStyle=look.outfit==='denim'?'#e6d6bb':'#f4d9bb';c.beginPath();c.arc(256,yy,3.2,0,Math.PI*2);c.fill();}
    c.strokeStyle='rgba(255,255,255,.65)'; c.lineWidth=4; c.beginPath(); c.moveTo(172,526); c.quadraticCurveTo(255,543,341,526); c.stroke();
    if(look.outfit==='denim'){
      c.fillStyle='rgba(232,241,245,.72)'; c.strokeStyle='rgba(67,91,112,.48)'; c.lineWidth=2.5;
      for(const x of [205,277]){c.beginPath();c.roundRect(x,478,25,31,5);c.fill();c.stroke();c.beginPath();c.moveTo(x+5,478);c.lineTo(x+5,490);c.stroke();}
      c.strokeStyle='rgba(244,246,242,.58)';c.lineWidth=3;c.beginPath();c.moveTo(183,449);c.quadraticCurveTo(255,477,329,449);c.stroke();
    }else if(look.outfit==='sage'){
      c.fillStyle='rgba(242,235,216,.65)';c.strokeStyle='rgba(91,122,101,.48)';c.lineWidth=2;
      c.beginPath();c.roundRect(188,492,31,28,5);c.fill();c.stroke();c.beginPath();c.roundRect(293,492,31,28,5);c.fill();c.stroke();
      c.fillStyle='#e5c68f';for(let yy=485;yy<535;yy+=17){c.beginPath();c.arc(256,yy,3.8,0,Math.PI*2);c.fill();}
    }else if(look.outfit==='cream'){
      c.strokeStyle='rgba(255,255,255,.48)';c.lineWidth=2;c.beginPath();for(let yy=488;yy<539;yy+=12){c.moveTo(194,yy);c.quadraticCurveTo(256,yy+6,318,yy);}c.stroke();
      c.fillStyle='#e5d4c1';c.beginPath();c.roundRect(236,450,40,9,4);c.fill();
    }
    // skirt / trousers finish
    if(girl && look.outfit!=='denim'){
      const skirtBase=look.outfit==='cream'?'#d8c7b6':look.outfit==='sage'?'#d7c9b7':cloth;
      const skirt=avatarGradient(c,160,530,350,660,[[0,skirtBase],[.55,look.outfit==='cream'?'#b99f96':look.outfit==='sage'?'#b2a18e':'#9c82ad'],[1,'#6e647c']]);
      c.fillStyle=skirt; c.strokeStyle=outline; c.lineWidth=4;
      c.beginPath(); c.moveTo(174,535); c.quadraticCurveTo(257,557,340,535); c.lineTo(358,638); c.quadraticCurveTo(256,673,157,638); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle='rgba(255,255,255,.32)'; c.lineWidth=3;
      for(let i=0;i<7;i++){const x=178+i*27;c.beginPath();c.moveTo(256+(x-256)*.48,558);c.lineTo(x,636);c.stroke();}
      c.fillStyle='rgba(255,255,255,.36)'; c.beginPath(); c.moveTo(175,635); c.quadraticCurveTo(256,654,340,635); c.lineTo(344,645); c.quadraticCurveTo(256,666,171,645); c.closePath(); c.fill();
    }else{
      const pants=avatarGradient(c,190,525,328,670,[[0,'#8295a2'],[1,'#4c6070']]); c.fillStyle=pants; c.strokeStyle=outline; c.lineWidth=4;
      c.beginPath();c.moveTo(178,538);c.quadraticCurveTo(255,558,339,538);c.lineTo(326,663);c.quadraticCurveTo(307,676,283,665);c.lineTo(255,579);c.lineTo(238,665);c.quadraticCurveTo(212,676,194,661);c.closePath();c.fill();c.stroke();
      c.strokeStyle='rgba(255,255,255,.30)';c.lineWidth=3;c.beginPath();c.moveTo(238,564);c.lineTo(223,650);c.moveTo(279,564);c.lineTo(298,651);c.stroke();
    }
    // Head shape: sliders directly change the live face silhouette.
    const fw=Math.max(.78,Math.min(1.2,Number(look.faceWidth)||1));
    const jaw=Math.max(0,Math.min(1,look.jaw == null ? 0.48 : Number(look.jaw)));
    c.save(); c.translate(256,0); c.scale(fw,1); c.translate(-256,0);
    c.fillStyle=skinFill; c.strokeStyle='#946c6b'; c.lineWidth=4.5;
    c.beginPath(); c.moveTo(164,240); c.bezierCurveTo(163,173,201,126,256,126); c.bezierCurveTo(318,126,350,176,348,243);
    const jawInset=22*(1-jaw); c.bezierCurveTo(347,313,315-jawInset,370,256,382); c.bezierCurveTo(201+jawInset,371,167,316,164,240); c.closePath(); c.fill(); c.stroke();
    // ear edges and warm cheek shading
    c.fillStyle=skinFill; c.beginPath(); c.ellipse(161,265,17,29,-.12,0,Math.PI*2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(351,265,17,29,.12,0,Math.PI*2); c.fill(); c.stroke();
    const blush=avatarGradient(c,0,0,0,60,[[0,'rgba(236,137,145,.0)'],[1,'rgba(236,137,145,.38)']]);
    c.fillStyle=blush; c.beginPath(); c.ellipse(200,291,28,13,0,0,Math.PI*2); c.fill(); c.beginPath(); c.ellipse(312,291,28,13,0,0,Math.PI*2); c.fill();
    // eyes with adjustable scale, spacing and tilt
    const eyeScale=Math.max(.7,Math.min(1.35,Number(look.eyeSize)||1));
    const gap=Math.max(.72,Math.min(1.3,Number(look.eyeGap)||1));
    const tilt=(Number(look.eyeTilt)||0)*.48;
    function eyeAt(cx,cy,flip){
      c.save();c.translate(cx,cy);c.rotate((flip?-1:1)*tilt);c.scale(eyeScale,eyeScale);
      c.fillStyle='#fffaf4';c.beginPath();c.moveTo(-27,0);c.quadraticCurveTo(0,-23,27,0);c.quadraticCurveTo(1,25,-27,0);c.fill();
      c.fillStyle=eye;const iris=avatarGradient(c,-8,-12,9,18,[[0,'#aa91b3'],[.45,eye],[1,'#342d49']]);c.fillStyle=iris;c.beginPath();c.ellipse(0,1,12,16,0,0,Math.PI*2);c.fill();
      c.fillStyle='#211d2c';c.beginPath();c.ellipse(0,2,6.8,11,0,0,Math.PI*2);c.fill();
      c.fillStyle='#fff';c.beginPath();c.arc(-4,-6,4.2,0,Math.PI*2);c.fill();c.beginPath();c.arc(6,7,2,0,Math.PI*2);c.fill();
      c.strokeStyle='#57424c';c.lineWidth=5;c.beginPath();c.moveTo(-28,0);c.quadraticCurveTo(-4,-23,28,-1);c.stroke();
      c.strokeStyle='#5a4651';c.lineWidth=3;c.beginPath();c.moveTo(-20,-11);c.lineTo(-28,-18);c.moveTo(-10,-17);c.lineTo(-13,-24);c.moveTo(16,-13);c.lineTo(22,-19);c.stroke();
      c.restore();
    }
    const eyeOffset=55*gap; eyeAt(256-eyeOffset,263,false); eyeAt(256+eyeOffset,263,true);
    // brows, nose and mouth shape
    c.strokeStyle=hairFill;c.lineWidth=6;c.beginPath();c.moveTo(256-eyeOffset-25,226);c.quadraticCurveTo(256-eyeOffset,215,256-eyeOffset+20,224);c.moveTo(256+eyeOffset-20,224);c.quadraticCurveTo(256+eyeOffset,215,256+eyeOffset+25,226);c.stroke();
    const noseH=Number(look.nose)||.48;c.strokeStyle='rgba(151,100,94,.62)';c.lineWidth=3;c.beginPath();c.moveTo(256,274);c.quadraticCurveTo(251,294,256,298+7*noseH);c.stroke();
    c.fillStyle='rgba(179,110,107,.55)';c.beginPath();c.ellipse(248,303+7*noseH,4,2.2,0,0,Math.PI*2);c.fill();c.beginPath();c.ellipse(264,303+7*noseH,4,2.2,0,0,Math.PI*2);c.fill();
    const mouthW=18+10*(Number(look.mouth)||.72);
    c.strokeStyle='#a65e70';c.lineWidth=4;c.beginPath();c.moveTo(256-mouthW,329);c.quadraticCurveTo(256,342+6*(Number(look.mouth)||.72),256+mouthW,329);c.stroke();
    c.strokeStyle='rgba(255,239,230,.85)';c.lineWidth=2;c.beginPath();c.moveTo(248,337);c.quadraticCurveTo(256,340,264,337);c.stroke();
    c.restore();
    // Front fringe and sculpted hair strands. Each style is drawn into the same editable surface.
    c.fillStyle=hairFill;c.strokeStyle=outline;c.lineWidth=5;c.beginPath();
    if(look.hair==='bob'){
      c.moveTo(157,240);c.bezierCurveTo(139,135,190,88,259,92);c.bezierCurveTo(332,88,376,139,354,248);
      c.quadraticCurveTo(337,212,313,205);c.bezierCurveTo(285,248,261,252,245,205);c.bezierCurveTo(222,247,187,246,170,207);c.closePath();
    }else if(look.hair==='short'){
      c.moveTo(159,243);c.bezierCurveTo(135,139,191,88,260,94);c.bezierCurveTo(336,86,376,149,349,250);
      c.quadraticCurveTo(323,211,305,196);c.bezierCurveTo(280,226,252,236,229,199);c.bezierCurveTo(213,225,184,231,169,205);c.closePath();
    }else{
      c.moveTo(158,243);c.bezierCurveTo(134,137,188,84,259,90);c.bezierCurveTo(334,84,379,144,352,249);
      c.bezierCurveTo(327,213,316,180,303,161);c.bezierCurveTo(284,210,268,225,251,185);c.bezierCurveTo(230,222,205,221,188,180);c.bezierCurveTo(181,209,170,230,158,243);c.closePath();
    }
    c.fill();c.stroke();
    // highlights and loose strands
    c.strokeStyle='rgba(255,231,219,.24)';c.lineWidth=7;c.beginPath();c.moveTo(190,139);c.quadraticCurveTo(217,99,258,109);c.moveTo(296,111);c.quadraticCurveTo(344,137,338,191);c.stroke();
    c.strokeStyle='rgba(35,25,38,.30)';c.lineWidth=4;c.beginPath();c.moveTo(175,245);c.quadraticCurveTo(159,336,177,422);c.moveTo(337,246);c.quadraticCurveTo(359,338,342,429);c.stroke();
    // ponytail tie / hair accessory
    if(look.hair==='ponytail'){
      c.fillStyle='#d8b1c5';c.beginPath();c.arc(348,254,12,0,Math.PI*2);c.fill();
      c.strokeStyle='#fff0f5';c.lineWidth=3;c.beginPath();c.arc(348,254,7,0,Math.PI*2);c.stroke();
    }
    // little earrings and a hair pin
    c.fillStyle='#e3c58e';c.beginPath();c.arc(161,291,5,0,Math.PI*2);c.arc(351,291,5,0,Math.PI*2);c.fill();
    c.strokeStyle='#e8cba1';c.lineWidth=4;c.beginPath();c.moveTo(311,153);c.lineTo(335,146);c.stroke();
    // gentle ambient highlights on clothes
    c.strokeStyle='rgba(255,255,255,.32)';c.lineWidth=4;c.beginPath();c.moveTo(189,462);c.quadraticCurveTo(200,440,218,442);c.moveTo(325,470);c.quadraticCurveTo(312,447,299,445);c.stroke();
    c.restore();
  }

  function makeAvatarSprite(look, scale=1){
    const T=mods.THREE, canvas=document.createElement('canvas'); canvas.width=512; canvas.height=768;
    drawAvatarArtwork(canvas,look);
    const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace; texture.needsUpdate=true;
    const material=new T.SpriteMaterial({map:texture,transparent:true,alphaTest:.025,depthWrite:false});
    const sprite=new T.Sprite(material); sprite.center.set(.5,0); sprite.scale.set(1.70*scale,2.55*scale,1);
    return {canvas,texture,material,sprite};
  }

  function refreshAvatarPreview(){
    const avatar=engine?.player;
    if(!avatar?.avatarCanvas) return;
    drawAvatarArtwork(avatar.avatarCanvas,cityState.avatar.look);
    avatar.avatarTexture.needsUpdate=true;
    const preview=$('lrCityAvatarPreview');
    if(preview){const c=preview.getContext('2d');c.clearRect(0,0,preview.width,preview.height);c.drawImage(avatar.avatarCanvas,0,0,preview.width,preview.height);}
  }






  function applySavedAvatarCustomization(){ refreshAvatarPreview(); }

  async function spawnPlayer(){
    if(!engine) return;
    if(engine.player?.group) engine.actorsGroup.remove(engine.player.group);
    const start=gridToWorld(5,8), group=new mods.THREE.Group();
    group.position.set(start.x,0,start.z); group.userData.actorType='player';
    const avatar=makeAvatarSprite(cityState.avatar.look,1); avatar.sprite.position.y=.04; group.add(avatar.sprite);
    const shadow=new mods.THREE.Mesh(new mods.THREE.CircleGeometry(.43,32),new mods.THREE.MeshBasicMaterial({color:0x5c6656,transparent:true,opacity:.18,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;group.add(shadow);
    engine.actorsGroup.add(group);
    engine.player={group,vrm:null,targetPos:null,isPlaceholder:false,meshes:[],avatarCanvas:avatar.canvas,avatarTexture:avatar.texture,avatarSprite:avatar.sprite,avatarMaterial:avatar.material};
  }

  async function syncContactsAsNpcs(){
    if(!engine) return;
    engine.npcs.forEach(npc=>engine.actorsGroup.remove(npc.group));engine.npcs=[];
    const contacts=(window.LRSpaceStoryBridge?.getContacts?.()||[]).slice(0,6);
    for(let i=0;i<contacts.length;i++){
      const person=contacts[i], gx=2+((i*3)%8), gz=7+(i%3), pos=gridToWorld(gx,gz);
      const group=new mods.THREE.Group(); group.position.set(pos.x,0,pos.z); group.userData.npcId=person.id;
      const isBoy=(i%2===0); const look=defaultAvatarLook({gender:isBoy?'boy':'girl',hair:['bob','short','long','ponytail'][i%4],hairColor:['#302b37','#805c4c','#4b3a50','#c3a17e'][i%4],eyeColor:['#526c77','#78608b','#5f755d'][i%3],outfit:['sage','cream','lavender'][i%3],outfitColor:['#9ab5a1','#d5c4b1','#b49ac7'][i%3]});
      const avatar=makeAvatarSprite(look,.9); avatar.sprite.position.y=.04; group.add(avatar.sprite);
      const shadow=new mods.THREE.Mesh(new mods.THREE.CircleGeometry(.38,24),new mods.THREE.MeshBasicMaterial({color:0x5c6656,transparent:true,opacity:.16,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.025;group.add(shadow);
      engine.actorsGroup.add(group);
      engine.npcs.push({id:person.id,name:person.name,person,group,vrm:null,isPlaceholder:false,targetPos:new mods.THREE.Vector3(pos.x,0,pos.z),waitTimer:1+Math.random()*3});
    }
  }

  /* =========================================================
   * 8. Pointer / Raycaster Interactions
   * ========================================================= */
  function bindCanvasPointer(dom) {
    let downX = 0, downY = 0, downTime = 0;
    dom.addEventListener('pointerdown', e => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    });
    dom.addEventListener('pointerup', e => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8 || performance.now() - downTime > 380) return;
      handleTap(e.clientX, e.clientY);
    });
  }

  function handleTap(clientX, clientY) {
    if (!engine) return;
    const { THREE } = mods;
    const rect = engine.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    engine.raycaster.setFromCamera(ndc, engine.camera);

    const npcHits = engine.raycaster.intersectObjects(engine.npcs.map(n => n.group), true);
    if (npcHits.length && !buildMode) {
      let obj = npcHits[0].object;
      while (obj && !obj.userData.npcId) obj = obj.parent;
      const npc = engine.npcs.find(n => n.id === obj?.userData?.npcId);
      if (npc) {
        openInspectNpc(npc);
        return;
      }
    }

    const bHits = engine.raycaster.intersectObjects(engine.buildingsGroup.children, true);
    if (bHits.length) {
      let obj = bHits[0].object;
      while (obj && !obj.userData.buildingUid) obj = obj.parent;
      const uid = obj?.userData?.buildingUid;
      if (uid) {
        if (buildMode) {
          selectedPlacementUid = uid;
          movingUid = null;
          renderBuildPanel();
        } else {
          openInspectBuilding(uid);
        }
        return;
      }
    }

    const groundHits = engine.raycaster.intersectObject(engine.ground, false);
    if (groundHits.length) {
      const pt = groundHits[0].point;
      if (buildMode) {
        const { gx, gz } = worldToGrid(pt.x, pt.z);
        if (movingUid) {
          const item = (cityState.layout || []).find(x => x.uid === movingUid);
          if (item) {
            item.gx = gx;
            item.gz = gz;
            movingUid = null;
            saveState();
            rebuildBuildings().then(renderBuildPanel);
            notify('已移动到新位置');
          }
        } else if (selectedCatalogId) {
          const newItem = {
            uid: 'b_' + Date.now().toString(36),
            typeId: selectedCatalogId,
            gx,
            gz,
            rot: 0
          };
          cityState.layout.push(newItem);
          selectedPlacementUid = newItem.uid;
          saveState();
          rebuildBuildings().then(renderBuildPanel);
        }
      } else if (engine.player) {
        engine.player.targetPos = new THREE.Vector3(pt.x, 0, pt.z);
        closeInspectPanel();
      }
    }
  }

  /* =========================================================
   * 9. Animation Loop & Projected HTML Labels
   * ========================================================= */
  function startLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    const { THREE } = mods;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!engine || $('lrSpaceCityWorkspace')?.hidden) return;
      const dt = Math.min(engine.clock.getDelta(), 0.05);
      const elapsed = engine.clock.elapsedTime;

      for (const m of engine.mixers) m.update(dt);

      if (engine.player) {
        const p = engine.player;
        if (p.targetPos) {
          const dir = new THREE.Vector3().subVectors(p.targetPos, p.group.position);
          dir.y = 0;
          const dist = dir.length();
          if (dist < 0.08) {
            p.targetPos = null;
          } else {
            dir.normalize();
            p.group.position.addScaledVector(dir, Math.min(dist, dt * 3.4));
            p.group.rotation.y = Math.atan2(dir.x, dir.z);
            p.group.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.05;
          }
        } else {
          p.group.position.y = 0;
        }
        p.group.children[0] && (p.group.children[0].position.y = .04 + Math.sin(elapsed * 2.4) * .025);
      }

      for (const npc of engine.npcs) {
        if (npc.waitTimer > 0) {
          npc.waitTimer -= dt;
          npc.group.position.y = 0;
          if (npc.waitTimer <= 0) {
            const gx = 1 + Math.floor(Math.random() * ((catalog.gridSize || 12) - 2));
            const gz = 6 + Math.floor(Math.random() * 5);
            const next = gridToWorld(gx, gz);
            npc.targetPos.set(next.x, 0, next.z);
          }
        } else {
          const dir = new THREE.Vector3().subVectors(npc.targetPos, npc.group.position);
          dir.y = 0;
          const dist = dir.length();
          if (dist < 0.1) {
            npc.waitTimer = 2 + Math.random() * 4;
          } else {
            dir.normalize();
            npc.group.position.addScaledVector(dir, Math.min(dist, dt * 1.65));
            npc.group.rotation.y = Math.atan2(dir.x, dir.z);
            npc.group.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.035;
          }
        }
        if (npc.group.children[0]) npc.group.children[0].position.y = .04 + Math.sin(elapsed * 2.1 + npc.group.position.x) * .018;
      }

      engine.controls.update();
      engine.renderer.render(engine.scene, engine.camera);
      updateProjectedLabels();
    };
    tick();
  }

  function updateProjectedLabels() {
    const layer = $('lrSpaceCityLabels');
    if (!layer || !engine) return;
    const w = layer.clientWidth;
    const h = layer.clientHeight;
    const tags = [];

    const project = (worldVec, text, cls) => {
      const v = worldVec.clone().project(engine.camera);
      if (v.z > 1) return;
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      if (x < -60 || x > w + 60 || y < -40 || y > h + 40) return;
      tags.push(`<div class="lr-city-tag ${cls}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${escapeHtml(text)}</div>`);
    };

    if (engine.player) {
      const pPos = engine.player.group.position.clone();
      pPos.y += 2.58;
      project(pPos, '我', 'is-player');
    }

    for (const npc of engine.npcs) {
      const nPos = npc.group.position.clone();
      nPos.y += 2.48;
      project(nPos, npc.name, '');
    }

    for (const inst of engine.buildingInstances.values()) {
      const bPos = inst.group.position.clone();
      bPos.y += inst.meta.category === 'decor' ? 3.1 : 4.45;
      project(bPos, inst.meta.name, 'is-building');
    }

    layer.innerHTML = tags.join('');
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* =========================================================
   * 10. UI Panels: Inspect, Build Mode, Avatar (捏脸 + 换装)
   * ========================================================= */
  function setDrawer(name) {
    activeDrawer = activeDrawer === name ? null : name;
    buildMode = activeDrawer === 'build';
    if (engine) engine.gridHelper.visible = buildMode;

    $('lrCityBuildToggle')?.classList.toggle('is-active', activeDrawer === 'build');
    $('lrCityAvatarToggle')?.classList.toggle('is-active', activeDrawer === 'avatar');

    $('lrCityPanelInspect').hidden = activeDrawer !== 'inspect';
    $('lrCityPanelBuild').hidden = activeDrawer !== 'build';
    $('lrCityPanelAvatar').hidden = activeDrawer !== 'avatar';

    if (activeDrawer === 'build') renderBuildPanel();
    if (activeDrawer === 'avatar') {
      focusCameraOnPlayer(true);
      renderAvatarPanel();
    } else if (activeDrawer === null) {
      focusCameraOnPlayer(false);
    }
  }

  function closeInspectPanel() {
    if (activeDrawer === 'inspect') setDrawer(null);
  }

  function focusCameraOnPlayer(closeUp) {
    if (!engine || !engine.player) return;
    const p = engine.player.group.position;
    if (closeUp) {
      engine.controls.target.set(p.x, 1.18, p.z);
      engine.camera.position.set(p.x, 1.38, p.z + 2.15);
    } else {
      engine.controls.target.set(0, 1.2, 0);
      engine.camera.position.set(13, 10, 17);
    }
    engine.controls.update();
  }

  function openInspectBuilding(uid) {
    const inst=engine?.buildingInstances.get(uid); if(!inst) return;
    const panel=$('lrCityPanelInspect'); if(!panel) return;
    const meta=inst.meta;
    const actions=meta.id==='cafe_shop'?'<button class="lr-city-btn primary" type="button" data-city-enter-building="'+escapeHtml(uid)+'">进去喝杯咖啡</button>':
      meta.id==='boutique_shop'?'<button class="lr-city-btn primary" type="button" data-city-enter-building="'+escapeHtml(uid)+'">进去试穿衣服</button>':
      meta.id==='home_villa'?'<button class="lr-city-btn primary" type="button" data-city-enter-building="'+escapeHtml(uid)+'">回家看看</button>':
      '<button class="lr-city-btn primary" type="button" data-city-enter-building="'+escapeHtml(uid)+'">靠近看看</button>';
    panel.innerHTML=`
      <div class="lr-city-panel-head"><h3>${escapeHtml(meta.name)}</h3><button class="lr-city-tab" type="button" data-city-action="close-drawer">关闭</button></div>
      <p class="lr-city-muted">${escapeHtml(meta.description||'点击进入这里，看看会发生什么。')}</p>
      <div class="lr-city-row-actions">${actions}<button class="lr-city-btn" type="button" data-city-action="toggle-build">调整建筑</button></div>`;
    setDrawer('inspect');
  }

  function openInspectNpc(npc) {
    const panel = $('lrCityPanelInspect');
    if (!panel) return;
    panel.innerHTML = `
      <div class="lr-city-panel-head">
        <h3>${escapeHtml(npc.name)}</h3>
        <button class="lr-city-tab" type="button" data-city-action="close-drawer">关闭</button>
      </div>
      <p class="lr-city-muted">${escapeHtml(npc.person?.bio || npc.person?.persona || '正在城市里散步中…')}</p>
      <div class="lr-city-row-actions">
        <button class="lr-city-btn primary" type="button" data-city-action="goto-chat">返回主页聊天</button>
      </div>
    `;
    setDrawer('inspect');
  }

  function renderBuildPanel() {
    const panel = $('lrCityPanelBuild');
    if (!panel) return;
    const selectedInst = selectedPlacementUid ? engine?.buildingInstances.get(selectedPlacementUid) : null;
    const itemsHtml = (catalog?.buildings || []).map(b => `
      <button type="button" class="lr-city-item-card ${selectedCatalogId === b.id ? 'is-active' : ''}" data-city-pick-cat="${escapeHtml(b.id)}">
        <b>${escapeHtml(b.name)}</b>
        <small>${b.category === 'decor' ? '装饰' : '建筑'} · ${b.footprint?.join('×') || '1×1'}</small>
      </button>
    `).join('');

    panel.innerHTML = `
      <div class="lr-city-panel-head">
        <h3>城市建造模式</h3>
        <button class="lr-city-tab" type="button" data-city-action="close-drawer">完成</button>
      </div>
      <p class="lr-city-muted">${movingUid ? '请点击地图上的任意网格，把选中建筑移过去。' : '点选下方建筑后再点击地面即可放置；点击已有建筑可移动或旋转。默认街区已经替你布置好了。'}</p>
      ${selectedInst ? `
        <div class="lr-city-row-actions" style="margin-bottom:10px;padding:8px;border-radius:10px;background:#f5eef8;">
          <span style="font-size:12px;font-weight:700;align-self:center;">已选中：${escapeHtml(selectedInst.meta.name)}</span>
          <button class="lr-city-tab" type="button" data-city-action="move-selected">移动位置</button>
          <button class="lr-city-tab" type="button" data-city-action="rotate-selected">旋转 90°</button>
          <button class="lr-city-tab" type="button" data-city-action="delete-selected">拆除</button>
        </div>
      ` : ''}
      <div class="lr-city-grid-list">${itemsHtml}</div>
      <div class="lr-city-row-actions">
        <button class="lr-city-btn" type="button" data-city-action="reset-layout">恢复默认街区</button>
      </div>
    `;
  }

  function renderAvatarPanel() {
    const panel=$('lrCityPanelAvatar'); if(!panel) return;
    const look=defaultAvatarLook(cityState.avatar.look||{});
    const range=(key,label,min,max,step)=>`<label class="lr-city-face-control"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${look[key]}" data-city-look="${key}"><b data-city-look-value="${key}">${Number(look[key]).toFixed(2)}</b></label>`;
    let body='';
    if(avatarTab==='face'){
      body=`<div class="lr-city-look-grid">${range('faceWidth','脸颊宽度',.78,1.2,.01)}${range('jaw','下颌圆润度',0,1,.01)}${range('eyeSize','眼睛大小',.7,1.35,.01)}${range('eyeGap','眼距',.72,1.3,.01)}${range('eyeTilt','眼尾弧度',-.45,.45,.01)}${range('nose','鼻型',.1,1,.01)}${range('mouth','嘴型',.2,1.2,.01)}</div>`;
    }else if(avatarTab==='hair'){
      const styles=[['long','柔顺长发'],['bob','韩系短波波'],['ponytail','高马尾'],['short','清爽短发']];
      const colors=['#302631','#49323a','#805744','#c3a17e','#d7b7a5','#d4a6c5','#9eafbf'];
      body=`<div class="lr-city-choice-grid">${styles.map(([v,t])=>`<button class="lr-city-look-choice ${look.hair===v?'is-active':''}" data-city-look-pick="hair" data-city-look-value="${v}">${t}</button>`).join('')}</div>
        <div class="lr-city-color-row"><span>发色</span><div class="lr-city-swatches">${colors.map(v=>`<button class="lr-city-swatch ${look.hairColor===v?'is-selected':''}" style="background:${v}" data-city-look-pick="hairColor" data-city-look-value="${v}" aria-label="发色"></button>`).join('')}</div></div>`;
    }else{
      const outfits=[['lavender','雾紫针织'],['cream','奶油温柔'],['sage','鼠尾草绿'],['denim','休闲牛仔']];
      const skin=['#f6d6c7','#f0c2ab','#dba98e','#bd866e']; const eyes=['#70506f','#526c77','#6f866b','#8c644a','#4e4659'];
      body=`<div class="lr-city-look-subtitle">性别</div><div class="lr-city-choice-grid"><button class="lr-city-look-choice ${look.gender==='girl'?'is-active':''}" data-city-look-pick="gender" data-city-look-value="girl">女生</button><button class="lr-city-look-choice ${look.gender==='boy'?'is-active':''}" data-city-look-pick="gender" data-city-look-value="boy">男生</button></div>
        <div class="lr-city-look-subtitle">穿搭</div><div class="lr-city-choice-grid">${outfits.map(([v,t])=>`<button class="lr-city-look-choice ${look.outfit===v?'is-active':''}" data-city-look-pick="outfit" data-city-look-value="${v}">${t}</button>`).join('')}</div>
        <div class="lr-city-color-row"><span>肤色</span><div class="lr-city-swatches">${skin.map(v=>`<button class="lr-city-swatch ${look.skinColor===v?'is-selected':''}" style="background:${v}" data-city-look-pick="skinColor" data-city-look-value="${v}"></button>`).join('')}</div></div>
        <div class="lr-city-color-row"><span>瞳色</span><div class="lr-city-swatches">${eyes.map(v=>`<button class="lr-city-swatch ${look.eyeColor===v?'is-selected':''}" style="background:${v}" data-city-look-pick="eyeColor" data-city-look-value="${v}"></button>`).join('')}</div></div>`;
    }
    panel.innerHTML=`
      <div class="lr-city-panel-head"><h3>角色工坊 · 实时捏脸</h3><div class="lr-city-row-actions"><button class="lr-city-tab" type="button" data-city-action="reset-avatar">重置</button><button class="lr-city-tab" type="button" data-city-action="close-drawer">完成</button></div></div>
      <div class="lr-city-avatar-preview"><div><span>YOUR CHARACTER</span><b>${look.gender==='girl'?'初始居民 · 女生':'初始居民 · 男生'}</b><small>调整时，城市里的小人也会同步变化</small></div><canvas id="lrCityAvatarPreview" width="180" height="270"></canvas></div>
      <div class="lr-city-tabs"><button class="lr-city-tab ${avatarTab==='face'?'is-active':''}" data-city-avatar-tab="face">五官脸型</button><button class="lr-city-tab ${avatarTab==='hair'?'is-active':''}" data-city-avatar-tab="hair">发型发色</button><button class="lr-city-tab ${avatarTab==='outfit'?'is-active':''}" data-city-avatar-tab="outfit">肤色穿搭</button></div>
      ${body}<p class="lr-city-muted">造型会自动保存在这台设备上，下次进入仍是你调整后的样子。</p>`;
    const preview=$('lrCityAvatarPreview');
    if(preview && engine?.player?.avatarCanvas){const ctx=preview.getContext('2d');ctx.clearRect(0,0,preview.width,preview.height);ctx.drawImage(engine.player.avatarCanvas,0,0,preview.width,preview.height);}
  }

  /* =========================================================
   * 11. Open / Exit Workspace & Global Click Delegation
   * ========================================================= */
  function openBuildingInterior(uid){
    const inst=engine?.buildingInstances.get(uid); if(!inst) return;
    const meta=inst.meta, room=$('lrCityInterior'); if(!room) return;
    engine.interiorUid=uid; setDrawer(null);
    const id=meta.id;
    const rooms={
      home_villa:{kicker:'MY LITTLE HOME',title:'回到温暖的小屋',desc:'忙了一天，先把自己照顾好。',room:'home',decor:'<div class="lr-room-window"><i></i><i></i></div><div class="lr-room-sofa"><i></i></div><div class="lr-room-rug"></div><div class="lr-room-plant"></div><div class="lr-room-shelf"></div>',actions:[['rest','☁️','躺一会儿','恢复精力'],['wardrobe','✿','打开衣柜','换个新造型'],['journal','📖','写下今天','留一点生活记录']]},
      cafe_shop:{kicker:'CLOUD CORNER CAFÉ',title:'街角咖啡馆',desc:'烘焙香气和轻轻的音乐，让时间慢下来。',room:'cafe',decor:'<div class="lr-room-cafe-window"></div><div class="lr-room-counter"></div><div class="lr-room-menu-board">TODAY<br>LATTE · CAKE</div><div class="lr-room-table"><i></i></div><div class="lr-room-chair"></div><div class="lr-room-plant"></div>',actions:[['coffee','☕','点一杯拿铁','花费 12 星币 · 精力 +12'],['cake','🍰','来块草莓蛋糕','花费 16 星币 · 心情 +14'],['talk','♡','和店员聊聊天','心情 +8']]},
      boutique_shop:{kicker:'LITTLE ATELIER',title:'云朵衣橱店',desc:'挑一套喜欢的穿搭，让今天变得有点不一样。',room:'boutique',decor:'<div class="lr-room-clothing-rack"><i></i><i></i><i></i></div><div class="lr-room-mirror"></div><div class="lr-room-stool"></div><div class="lr-room-plant"></div>',actions:[['wardrobe','✧','试穿新造型','打开角色衣橱'],['outfit','♡','换一套日常穿搭','在衣橱里挑选'],['talk','☼','和店主聊聊','心情 +8']]},
      park_fountain:{kicker:'TOWN SQUARE',title:'中央喷泉广场',desc:'水声很轻，阳光刚好，适合停下来许个愿。',room:'park',decor:'<div class="lr-room-fountain"></div><div class="lr-room-tree"></div><div class="lr-room-bench"></div>',actions:[['wish','✨','投下一枚星愿','心情 +12'],['rest','☁️','坐在长椅上','精力 +8']]},
      sakura_tree:{kicker:'SAKURA CORNER',title:'樱花树下',desc:'风吹过的时候，花瓣会落在肩头。',room:'sakura',decor:'<div class="lr-room-sakura"></div><div class="lr-room-bench"></div>',actions:[['wish','🌸','收下一片花瓣','心情 +10'],['journal','📖','在这里写日记','留一点生活记录']]},
      street_lamp:{kicker:'QUIET STREET',title:'路灯下的小街',desc:'天色渐晚，街道也变得柔软起来。',room:'street',decor:'<div class="lr-room-lamp"></div><div class="lr-room-bench"></div>',actions:[['wish','🌙','看一会儿夜色','心情 +8']]}
    };
    const data=rooms[id]||rooms.park_fountain;
    room.innerHTML=`<div class="lr-city-interior-top"><button type="button" data-city-action="exit-interior">‹ 回到小镇</button><div><small>${data.kicker}</small><h2>${data.title}</h2><p>${data.desc}</p></div><div class="lr-city-life-pills"><span>✦ <b id="lrCityCoins">${cityState.life.coins}</b></span><span>☁ <b id="lrCityEnergy">${cityState.life.energy}</b></span><span>♡ <b id="lrCityMood">${cityState.life.mood}</b></span></div></div>
      <div class="lr-city-room-scene" data-room="${data.room}"><div class="lr-room-wall"></div><div class="lr-room-floor"></div><div class="lr-room-window-glow"></div><div class="lr-room-decor">${data.decor}</div><div class="lr-city-room-caption">${id==='home_villa'?'SLOW DOWN, FEEL AT HOME':id==='cafe_shop'?'A LITTLE BREAK, A LITTLE JOY':id==='boutique_shop'?'FIND YOUR LITTLE STYLE':'TAKE A BREATH, MAKE A WISH'}</div></div>
      <div class="lr-city-room-actions">${data.actions.map(([act,ico,title,sub])=>`<button type="button" data-city-life-action="${act}"><span>${ico}</span><b>${title}</b><small>${sub}</small></button>`).join('')}</div>
      <div class="lr-city-room-footer">每一次互动都会保存在你的 SPACE CITY 生活记录里。</div>`;
    room.hidden=false;
    $('lrSpaceCityLabels').style.display='none';
  }

  function handleLifeAction(action){
    const life=cityState.life||(cityState.life={coins:120,energy:82,mood:76});
    const closeRoom=()=>{const box=$('lrCityInterior');if(box)box.hidden=true;engine.interiorUid=null;$('lrSpaceCityLabels').style.display='';};
    if(action==='wardrobe'||action==='outfit'){
      closeRoom(); avatarTab=action==='outfit'?'outfit':'face'; setDrawer('avatar'); return;
    }
    const currentBuilding=engine?.buildingInstances.get(engine?.interiorUid)?.meta?.id || '';
    if(action==='rest'){
      const recovery=currentBuilding==='park_fountain'?8:18;
      life.energy=Math.min(100,life.energy+recovery); life.mood=Math.min(100,life.mood+4); notify(`休息了一会儿，精力 +${recovery}。`);
    }else if(action==='coffee'){
      if(life.coins<12){notify('星币不够啦，先去小镇散散步吧。');return;}
      life.coins-=12;life.energy=Math.min(100,life.energy+12);notify('拿铁做好啦，精力 +12。');
    }else if(action==='cake'){
      if(life.coins<16){notify('星币不够啦。');return;}
      life.coins-=16;life.mood=Math.min(100,life.mood+14);notify('草莓蛋糕甜甜的，心情变好了。');
    }else if(action==='talk'){
      life.mood=Math.min(100,life.mood+8);notify('聊了一会儿天，心情 +8。');
    }else if(action==='wish'){
      const gain=currentBuilding==='sakura_tree'?10:currentBuilding==='street_lamp'?8:12;
      life.mood=Math.min(100,life.mood+gain);notify(`把愿望交给微风吧。心情 +${gain}。`);
    }else if(action==='journal'){
      life.mood=Math.min(100,life.mood+6);notify('今天的这一刻，已经被好好收藏。');
    }
    saveState();
    const coins=$('lrCityCoins'),energy=$('lrCityEnergy'),mood=$('lrCityMood');if(coins)coins.textContent=life.coins;if(energy)energy.textContent=life.energy;if(mood)mood.textContent=life.mood;
  }

  async function openCityWorkspace(initialDrawer = null) {
    ensureWorkspace();
    const dir = $('lrSpaceV2Directory');
    const ws = $('lrSpaceCityWorkspace');
    if (dir) dir.style.display = 'none';
    if (ws) ws.hidden = false;

    try {
      await initEngine();
      if (initialDrawer) setDrawer(initialDrawer);
    } catch (err) {
      console.error('[SPACE City] 初始化 3D 引擎失败:', err);
      setStatusBanner('小镇暂时没有加载成功，请检查 Three.js 模块网络连接。');
    }
  }

  function exitCityWorkspace() {
    const dir = $('lrSpaceV2Directory');
    const ws = $('lrSpaceCityWorkspace');
    if (ws) ws.hidden = true;
    if (dir) dir.style.display = '';
    const room=$('lrCityInterior'); if(room) room.hidden=true;
    if(engine) engine.interiorUid=null;
    setDrawer(null);
  }

  document.addEventListener('click', async e => {
    const target = e.target.closest('[data-city-action],[data-city-pick-cat],[data-city-avatar-tab],[data-city-enter-building],[data-city-life-action],[data-city-look-pick]');
    if (!target) return;

    const action = target.dataset.cityAction;
    if (action) {
      switch (action) {
        case 'enter':
          await openCityWorkspace(null);
          break;
        case 'enter-avatar':
          await openCityWorkspace('avatar');
          break;
        case 'exit':
          exitCityWorkspace();
          break;
        case 'exit-interior': { const room=$('lrCityInterior'); if(room) room.hidden=true; if(engine) engine.interiorUid=null; $('lrSpaceCityLabels').style.display=''; break; }
        case 'reset-avatar': cityState.avatar.look=defaultAvatarLook(); saveState(); applySavedAvatarCustomization(); renderAvatarPanel(); notify('已恢复初始造型'); break;
        case 'reset-camera':
          focusCameraOnPlayer(false);
          break;
        case 'toggle-build':
          setDrawer('build');
          break;
        case 'toggle-avatar':
          setDrawer('avatar');
          break;
        case 'close-drawer':
          setDrawer(null);
          break;
        case 'goto-chat':
          exitCityWorkspace();
          if (typeof window.showPage === 'function') window.showPage('chat');
          else document.querySelector('.nav button[data-page="chat"]')?.click();
          break;
        case 'move-selected':
          if (selectedPlacementUid) {
            movingUid = selectedPlacementUid;
            renderBuildPanel();
          }
          break;
        case 'rotate-selected': {
          const item = (cityState.layout || []).find(x => x.uid === selectedPlacementUid);
          if (item) {
            item.rot = ((item.rot || 0) + 90) % 360;
            saveState();
            await rebuildBuildings();
          }
          break;
        }
        case 'delete-selected':
          if (selectedPlacementUid) {
            cityState.layout = (cityState.layout || []).filter(x => x.uid !== selectedPlacementUid);
            selectedPlacementUid = null;
            movingUid = null;
            saveState();
            await rebuildBuildings();
            renderBuildPanel();
          }
          break;
        case 'reset-layout':
          if (catalog?.defaultLayout) {
            cityState.layout = JSON.parse(JSON.stringify(catalog.defaultLayout));
            selectedPlacementUid = null;
            movingUid = null;
            saveState();
            await rebuildBuildings();
            renderBuildPanel();
            notify('已恢复默认城市街区');
          }
          break;
      }
      return;
    }

    if (target.dataset.cityEnterBuilding) { openBuildingInterior(target.dataset.cityEnterBuilding); return; }
    if (target.dataset.cityLifeAction) { handleLifeAction(target.dataset.cityLifeAction); return; }
    if (target.dataset.cityLookPick) {
      const key=target.dataset.cityLookPick, value=target.dataset.cityLookValue;
      cityState.avatar.look=defaultAvatarLook(cityState.avatar.look);
      cityState.avatar.look[key]=value;
      if(key==='outfit'){const palette={lavender:'#b99acb',cream:'#cdbbaa',sage:'#98b3a1',denim:'#8299ae'};cityState.avatar.look.outfitColor=palette[value]||'#b99acb';}
      if(key==='gender' && value==='boy' && cityState.avatar.look.hair==='long') cityState.avatar.look.hair='short';
      if(key==='gender' && value==='girl' && cityState.avatar.look.hair==='short') cityState.avatar.look.hair='long';
      saveState(); applySavedAvatarCustomization(); renderAvatarPanel(); return;
    }

    if (target.dataset.cityPickCat) {
      selectedCatalogId = target.dataset.cityPickCat;
      movingUid = null;
      renderBuildPanel();
      return;
    }

    if (target.dataset.cityAvatarTab) {
      avatarTab = target.dataset.cityAvatarTab;
      renderAvatarPanel();
      return;
    }


  });

  document.addEventListener('input', e => {
    const key=e.target?.dataset?.cityLook;
    if(!key) return;
    cityState.avatar.look=defaultAvatarLook(cityState.avatar.look);
    cityState.avatar.look[key]=parseFloat(e.target.value);
    saveState(); applySavedAvatarCustomization();
    const value=document.querySelector(`[data-city-look-value="${key}"]`); if(value) value.textContent=Number(e.target.value).toFixed(2);
  });

  window.addEventListener('lr-space-v2-ready', () => {
    observeStoryHubMount();
  });

  if (document.readyState !== 'loading' && $('lrSpaceV2Directory')) {
    observeStoryHubMount();
  }
})();
