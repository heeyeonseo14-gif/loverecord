/* LOVE RECORD · SPACE · MY CITY (Three.js GLB + @pixiv/three-vrm) */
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
  let avatarTab = 'face'; // 'face' | 'color' | 'outfit' | 'preset'
  let dirObserver = null;

  const tempObjectUrls = [];

  function defaultState() {
    return {
      layout: null,
      avatar: {
        presetId: 'alicia',
        expressions: { happy: 0.25, relaxed: 0, surprised: 0, sad: 0, aa: 0, ih: 0, ou: 0 },
        colors: { hair: '', eye: '', skin: '' },
        hiddenMeshes: []
      }
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return defaultState();
      return {
        layout: Array.isArray(raw.layout) ? raw.layout : null,
        avatar: {
          presetId: raw.avatar?.presetId || 'alicia',
          expressions: Object.assign(defaultState().avatar.expressions, raw.avatar?.expressions || {}),
          colors: Object.assign(defaultState().avatar.colors, raw.avatar?.colors || {}),
          hiddenMeshes: Array.isArray(raw.avatar?.hiddenMeshes) ? raw.avatar.hiddenMeshes : []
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
      catalog = {
        gridSize: 12,
        cellSize: 2.2,
        avatars: {
          playerDefault: './assets/city/avatars/player.vrm',
          playerFallbackUrl: 'https://cdn.jsdelivr.net/gh/vrm-c/UniVRM@master/Tests/Models/Alicia_vrm-0.51/AliciaSolid_vrm-0.51.vrm',
          charDefault: './assets/city/avatars/char_default.vrm',
          charFallbackUrl: 'https://cdn.jsdelivr.net/gh/vrm-c/vrm-specification@master/samples/Seed-san/vrm/Seed-san.vrm',
          presets: [],
          charOverrides: {}
        },
        townBackdrop: {
          name: '微缩东京街区',
          modelUrl: './assets/city/models/town_backdrop.glb',
          fallbackUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/LittlestTokyo.glb',
          targetSpan: 18
        },
        buildings: [],
        defaultLayout: []
      };
    }
    if (!Array.isArray(cityState.layout)) {
      cityState.layout = JSON.parse(JSON.stringify(catalog.defaultLayout || []));
    }
    if (!selectedCatalogId && catalog.buildings?.length) {
      selectedCatalogId = catalog.buildings[0].id;
    }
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
          <div class="lr-city-label">3D TOWN · VRM &amp; GLB</div>
          <h2>我的城市</h2>
          <p>在可交互的 3D 小城里自由建造街区、为 VRM 角色捏脸换装，并和主页 CHAR 偶遇互动。</p>
        </div>
        <div class="lr-city-hub-mark">🏙️</div>
      </div>
      <div class="lr-city-hub-meta">
        <span class="lr-city-pill">🧱 3D 微缩街区</span>
        <span class="lr-city-pill">✨ VRM 捏脸换装</span>
        <span class="lr-city-pill">🚶 ${contactsCount} 位 CHAR 已就绪</span>
      </div>
      <div class="lr-city-hub-actions">
        <button class="lr-city-btn primary" type="button" data-city-action="enter">进入我的城市</button>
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
          <button class="lr-city-hud-chip" type="button" data-city-action="import-vrm">导入本地 .vrm 角色</button>
          <button class="lr-city-hud-chip" type="button" data-city-action="import-glb">导入本地 .glb 建筑</button>
          <input id="lrCityVrmFile" type="file" accept=".vrm,.glb" hidden>
          <input id="lrCityGlbFile" type="file" accept=".glb,.gltf" hidden>
        </div>
      </div>
    `;
    root.appendChild(wrap);
    return wrap;
  }

  /* =========================================================
   * 3. Lazy-load Three.js ESM + @pixiv/three-vrm
   * ========================================================= */
  async function ensureThreeModules() {
    if (mods) return mods;
    const [THREE, orbitMod, gltfMod, dracoMod, vrmMod] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js'),
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/loaders/DRACOLoader.js'),
      import('@pixiv/three-vrm')
    ]);
    const dracoLoader = new dracoMod.DRACOLoader();
    dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
    mods = {
      THREE,
      OrbitControls: orbitMod.OrbitControls,
      GLTFLoader: gltfMod.GLTFLoader,
      DRACOLoader: dracoMod.DRACOLoader,
      dracoLoader,
      VRMLoaderPlugin: vrmMod.VRMLoaderPlugin,
      VRMUtils: vrmMod.VRMUtils
    };
    return mods;
  }

  function createGltfLoader(withVrm = false) {
    const loader = new mods.GLTFLoader();
    loader.setDRACOLoader(mods.dracoLoader);
    if (withVrm) {
      loader.register(parser => new mods.VRMLoaderPlugin(parser));
    }
    return loader;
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

  function autoGroundAndScale(obj, targetSpan) {
    const { THREE } = mods;
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.z, 0.001);
    const s = targetSpan / maxDim;
    obj.scale.multiplyScalar(s);
    obj.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(obj);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    obj.position.x -= center.x;
    obj.position.z -= center.z;
    obj.position.y -= scaledBox.min.y;
  }

  /* =========================================================
   * 5. 3D Engine Initialization & Scene Graph
   * ========================================================= */
  async function initEngine() {
    await loadCatalog();
    await ensureThreeModules();

    const container = $('lrSpaceCityCanvasWrap');
    if (!container) return;
    if (engine) {
      onResize();
      return;
    }

    const { THREE, OrbitControls } = mods;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6eff8);
    scene.fog = new THREE.Fog(0xe6eff8, 32, 80);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 180);
    camera.position.set(13, 10, 17);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 1.8;
    controls.maxDistance = 42;
    controls.target.set(0, 1.2, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight(0xfff8f2, 0xbfd0c2, 1.25);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4e2, 1.5);
    sun.position.set(14, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 65;
    const d = 20;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const totalSize = (catalog.gridSize || 12) * (catalog.cellSize || 2.2);
    const groundGeo = new THREE.PlaneGeometry(totalSize + 14, totalSize + 14);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xd9e4cf, roughness: 0.94 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.isGround = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(totalSize, catalog.gridSize || 12, 0x8b6e94, 0xb8a7be);
    gridHelper.position.y = 0.025;
    gridHelper.visible = false;
    scene.add(gridHelper);

    const backdropGroup = new THREE.Group();
    const buildingsGroup = new THREE.Group();
    const actorsGroup = new THREE.Group();
    scene.add(backdropGroup, buildingsGroup, actorsGroup);

    engine = {
      scene,
      camera,
      renderer,
      controls,
      ground,
      gridHelper,
      backdropGroup,
      buildingsGroup,
      actorsGroup,
      mixers: [],
      buildingInstances: new Map(),
      player: null,
      npcs: [],
      raycaster: new THREE.Raycaster(),
      clock: new THREE.Clock(),
      modelCache: new Map()
    };

    bindCanvasPointer(renderer.domElement);
    window.addEventListener('resize', onResize);

    setStatusBanner('正在加载 3D 街区与 VRM 角色模型…');
    await Promise.all([
      loadTownBackdrop(),
      rebuildBuildings(),
      spawnPlayer(resolvePlayerAvatarUrl()),
      syncContactsAsNpcs()
    ]);
    setStatusBanner('');
    startLoop();
  }

  function resolvePlayerAvatarUrl() {
    const presets = catalog?.avatars?.presets || [];
    const matched = presets.find(p => p.id === cityState.avatar?.presetId);
    if (matched?.url) return matched.url;
    return catalog?.avatars?.playerDefault || catalog?.avatars?.playerFallbackUrl;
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
  async function loadTownBackdrop() {
    if (!engine || !catalog?.townBackdrop) return;
    const { modelUrl, fallbackUrl, targetSpan } = catalog.townBackdrop;
    const loader = createGltfLoader(false);
    let gltf = null;
    for (const url of [modelUrl, fallbackUrl].filter(Boolean)) {
      try {
        gltf = await loader.loadAsync(url);
        break;
      } catch (_) {}
    }
    if (!gltf) return;

    const root = gltf.scene;
    root.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    autoGroundAndScale(root, targetSpan || 18);
    root.position.z -= 2.5;
    engine.backdropGroup.add(root);

    if (gltf.animations?.length) {
      const mixer = new mods.THREE.AnimationMixer(root);
      mixer.clipAction(gltf.animations[0]).play();
      engine.mixers.push(mixer);
    }
  }

  function createPlaceholderAnchor(labelText, colorHex = '#b79bc7', footprint = [1, 1]) {
    const { THREE } = mods;
    const g = new THREE.Group();
    const w = (footprint[0] || 1) * (catalog.cellSize || 2.2) * 0.72;
    const d = (footprint[1] || 1) * (catalog.cellSize || 2.2) * 0.72;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex), transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.03;
    g.add(pad);
    return g;
  }

  async function loadGlbTemplate(url) {
    if (!url) throw new Error('empty url');
    if (engine.modelCache.has(url)) return engine.modelCache.get(url);
    const loader = createGltfLoader(false);
    const gltf = await loader.loadAsync(url);
    gltf.scene.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    engine.modelCache.set(url, gltf.scene);
    return gltf.scene;
  }

  async function rebuildBuildings() {
    if (!engine) return;
    while (engine.buildingsGroup.children.length) {
      engine.buildingsGroup.remove(engine.buildingsGroup.children[0]);
    }
    engine.buildingInstances.clear();

    const defs = new Map((catalog.buildings || []).map(b => [b.id, b]));
    for (const item of cityState.layout || []) {
      const def = defs.get(item.typeId) || { id: item.typeId, name: item.typeId, footprint: [1, 1], accentColor: '#b79bc7' };
      const holder = new THREE.Group();
      const pos = gridToWorld(item.gx, item.gz);
      holder.position.set(pos.x, 0, pos.z);
      holder.rotation.y = ((item.rot || 0) * Math.PI) / 180;
      holder.userData.buildingUid = item.uid;

      let isPlaceholder = false;
      try {
        const tpl = await loadGlbTemplate(def.modelUrl);
        const clone = tpl.clone(true);
        autoGroundAndScale(clone, (def.footprint?.[0] || 1) * (catalog.cellSize || 2.2) * 0.9);
        holder.add(clone);
      } catch (_) {
        isPlaceholder = true;
        holder.add(createPlaceholderAnchor(def.name, def.accentColor, def.footprint));
      }

      engine.buildingsGroup.add(holder);
      engine.buildingInstances.set(item.uid, { placement: item, group: holder, meta: def, isPlaceholder });
    }
  }

  /* =========================================================
   * 7. VRM Avatar Loader, 捏脸 & 换装
   * ========================================================= */
  function createAvatarAnchor() {
    const { THREE } = mods;
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24),
      new THREE.MeshBasicMaterial({ color: 0x7b568a, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);
    return g;
  }

  async function loadVrmWithFallback(primaryUrl, fallbackUrl) {
    const loader = createGltfLoader(true);
    for (const url of [primaryUrl, fallbackUrl].filter(Boolean)) {
      try {
        const gltf = await loader.loadAsync(url);
        const vrm = gltf.userData.vrm;
        if (!vrm) continue;
        if (mods.VRMUtils?.removeUnnecessaryVertices) {
          try { mods.VRMUtils.removeUnnecessaryVertices(gltf.scene); } catch (_) {}
        }
        vrm.scene.traverse(obj => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
          }
        });
        vrm.scene.rotation.y = Math.PI;
        return vrm;
      } catch (_) {}
    }
    throw new Error('VRM 模型加载失败');
  }

  function applySavedAvatarCustomization(vrm) {
    if (!vrm) return;
    const expMgr = vrm.expressionManager;
    if (expMgr) {
      const exps = cityState.avatar?.expressions || {};
      Object.entries(exps).forEach(([name, val]) => {
        try { expMgr.setValue(name, Number(val) || 0); } catch (_) {}
      });
    }
    const colors = cityState.avatar?.colors || {};
    const hiddenSet = new Set(cityState.avatar?.hiddenMeshes || []);
    vrm.scene.traverse(obj => {
      if (!obj.isMesh) return;
      obj.visible = !(obj.name && hiddenSet.has(obj.name));

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(m => {
        if (!m || !m.color) return;
        const mName = String(m.name || obj.name || '').toLowerCase();
        if (colors.hair && (mName.includes('hair') || mName.includes('髪'))) {
          m.color.set(colors.hair);
        } else if (colors.eye && (mName.includes('eye') || mName.includes('iris') || mName.includes('瞳'))) {
          m.color.set(colors.eye);
        } else if (colors.skin && (mName.includes('skin') || mName.includes('body') || mName.includes('face') || mName.includes('肌'))) {
          m.color.set(colors.skin);
        }
      });
    });
  }

  async function spawnPlayer(url) {
    if (!engine) return;
    if (engine.player?.group) {
      engine.actorsGroup.remove(engine.player.group);
    }
    const start = gridToWorld(5, 8);
    const group = new mods.THREE.Group();
    group.position.set(start.x, 0, start.z);
    group.userData.actorType = 'player';

    let vrm = null;
    let isPlaceholder = false;
    const meshes = [];
    try {
      vrm = await loadVrmWithFallback(url, catalog?.avatars?.playerFallbackUrl);
      group.add(vrm.scene);
      applySavedAvatarCustomization(vrm);
      vrm.scene.traverse(obj => {
        if (obj.isMesh && obj.name) meshes.push(obj.name);
      });
    } catch (_) {
      isPlaceholder = true;
      group.add(createAvatarAnchor());
    }

    engine.actorsGroup.add(group);
    engine.player = {
      group,
      vrm,
      targetPos: null,
      isPlaceholder,
      meshes: [...new Set(meshes)]
    };
  }

  async function syncContactsAsNpcs() {
    if (!engine) return;
    engine.npcs.forEach(npc => engine.actorsGroup.remove(npc.group));
    engine.npcs = [];

    const contacts = (window.LRSpaceStoryBridge?.getContacts?.() || []).slice(0, 6);
    for (let i = 0; i < contacts.length; i++) {
      const person = contacts[i];
      const gx = 2 + ((i * 3) % 8);
      const gz = 7 + (i % 3);
      const pos = gridToWorld(gx, gz);
      const group = new mods.THREE.Group();
      group.position.set(pos.x, 0, pos.z);
      group.userData.npcId = person.id;

      const customUrl = catalog.avatars?.charOverrides?.[person.id] || catalog.avatars?.charDefault;
      let vrm = null;
      let isPlaceholder = false;
      try {
        vrm = await loadVrmWithFallback(customUrl, catalog.avatars?.charFallbackUrl);
        group.add(vrm.scene);
      } catch (_) {
        isPlaceholder = true;
        group.add(createAvatarAnchor());
      }

      engine.actorsGroup.add(group);
      engine.npcs.push({
        id: person.id,
        name: person.name,
        person,
        group,
        vrm,
        isPlaceholder,
        targetPos: new mods.THREE.Vector3(pos.x, 0, pos.z),
        waitTimer: 1 + Math.random() * 3
      });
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
        if (p.vrm) p.vrm.update(dt);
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
        if (npc.vrm) npc.vrm.update(dt);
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
      pPos.y += engine.player.isPlaceholder ? 1.15 : 1.72;
      project(pPos, '我', 'is-player');
    }

    for (const npc of engine.npcs) {
      const nPos = npc.group.position.clone();
      nPos.y += npc.isPlaceholder ? 1.15 : 1.72;
      project(nPos, npc.name, '');
    }

    for (const inst of engine.buildingInstances.values()) {
      if (!inst.isPlaceholder && !buildMode) continue;
      const bPos = inst.group.position.clone();
      bPos.y += 1.0;
      project(bPos, inst.meta.name, 'is-placeholder');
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
    const inst = engine?.buildingInstances.get(uid);
    if (!inst) return;
    const panel = $('lrCityPanelInspect');
    if (!panel) return;
    const meta = inst.meta;
    panel.innerHTML = `
      <div class="lr-city-panel-head">
        <h3>${escapeHtml(meta.name)}</h3>
        <button class="lr-city-tab" type="button" data-city-action="close-drawer">关闭</button>
      </div>
      <p class="lr-city-muted">${escapeHtml(meta.description || '点击探索城市设施')}</p>
      <div class="lr-city-row-actions">
        ${meta.interactType === 'wardrobe' ? '<button class="lr-city-btn primary" type="button" data-city-action="toggle-avatar">打开捏脸与换装</button>' : ''}
        ${meta.interactType === 'chat' ? '<button class="lr-city-btn primary" type="button" data-city-action="goto-chat">去和 CHAR 聊天</button>' : ''}
        <button class="lr-city-btn" type="button" data-city-action="toggle-build">移动或调整建筑</button>
      </div>
    `;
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
      <p class="lr-city-muted">${movingUid ? '请点击地图上的任意网格，把选中建筑移过去。' : '点选下方建筑后再点击地面即可放置；点击已有建筑可移动或旋转。'}</p>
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
    const panel = $('lrCityPanelAvatar');
    if (!panel) return;
    const vrm = engine?.player?.vrm;

    let bodyHtml = '';
    if (avatarTab === 'face') {
      const defaultKeys = [
        ['happy', '微笑'], ['relaxed', '放松'], ['surprised', '惊讶'],
        ['sad', '委屈'], ['aa', '张嘴 A'], ['ih', '嘴型 I'], ['ou', '嘴型 O']
      ];
      const exps = cityState.avatar.expressions || {};
      bodyHtml = defaultKeys.map(([k, label]) => `
        <div class="lr-city-slider-row">
          <span>${label}</span>
          <input type="range" min="0" max="1" step="0.05" value="${exps[k] ?? 0}" data-city-exp="${k}">
          <span>${Math.round((exps[k] ?? 0) * 100)}%</span>
        </div>
      `).join('') + (vrm ? '' : '<p class="lr-city-muted">模型加载中，请稍候…</p>');
    } else if (avatarTab === 'color') {
      const hairColors = ['#2b262d', '#6e473b', '#d9b382', '#f2d4df', '#9fb8d8', '#b89ed4'];
      const eyeColors = ['#3b2e3c', '#5b7ea6', '#8a6aa8', '#7d9b6f', '#c98863', '#d67c95'];
      const skinColors = ['#fff0e6', '#fce0cf', '#f3cbb3', '#dca98d'];
      const renderSwatches = (role, list) => list.map(hex =>
        `<button type="button" class="lr-city-swatch" style="background:${hex}" data-city-color-role="${role}" data-city-color="${hex}" aria-label="${hex}"></button>`
      ).join('');
      bodyHtml = `
        <div class="lr-city-color-row"><span>发色</span><div class="lr-city-swatches">${renderSwatches('hair', hairColors)}</div></div>
        <div class="lr-city-color-row"><span>瞳色</span><div class="lr-city-swatches">${renderSwatches('eye', eyeColors)}</div></div>
        <div class="lr-city-color-row"><span>肤色</span><div class="lr-city-swatches">${renderSwatches('skin', skinColors)}</div></div>
      `;
    } else if (avatarTab === 'outfit') {
      const meshes = engine?.player?.meshes || [];
      const hidden = new Set(cityState.avatar.hiddenMeshes || []);
      if (!meshes.length) {
        bodyHtml = '<p class="lr-city-muted">当前模型没有可拆分的部件网格，或正在加载中。</p>';
      } else {
        bodyHtml = `<div class="lr-city-grid-list">` + meshes.map(name => `
          <button type="button" class="lr-city-item-card ${hidden.has(name) ? '' : 'is-active'}" data-city-toggle-mesh="${escapeHtml(name)}">
            <b>${escapeHtml(name)}</b>
            <small>${hidden.has(name) ? '已隐藏' : '穿戴中'}</small>
          </button>
        `).join('') + `</div>`;
      }
    } else if (avatarTab === 'preset') {
      const presets = catalog?.avatars?.presets || [];
      bodyHtml = `<div class="lr-city-grid-list">` + presets.map(p => `
        <button type="button" class="lr-city-item-card ${cityState.avatar.presetId === p.id ? 'is-active' : ''}" data-city-pick-preset="${escapeHtml(p.id)}">
          <b>${escapeHtml(p.name)}</b>
          <small>${cityState.avatar.presetId === p.id ? '当前使用' : '点击切换'}</small>
        </button>
      `).join('') + `</div>`;
    }

    panel.innerHTML = `
      <div class="lr-city-panel-head">
        <h3>VRM 捏脸与换装</h3>
        <button class="lr-city-tab" type="button" data-city-action="close-drawer">完成</button>
      </div>
      <div class="lr-city-tabs">
        <button type="button" class="lr-city-tab ${avatarTab === 'face' ? 'is-active' : ''}" data-city-avatar-tab="face">五官表情</button>
        <button type="button" class="lr-city-tab ${avatarTab === 'color' ? 'is-active' : ''}" data-city-avatar-tab="color">发色/瞳色/肤色</button>
        <button type="button" class="lr-city-tab ${avatarTab === 'outfit' ? 'is-active' : ''}" data-city-avatar-tab="outfit">服装部件</button>
        <button type="button" class="lr-city-tab ${avatarTab === 'preset' ? 'is-active' : ''}" data-city-avatar-tab="preset">切换角色</button>
      </div>
      ${bodyHtml}
    `;
  }

  /* =========================================================
   * 11. Open / Exit Workspace & Global Click Delegation
   * ========================================================= */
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
      setStatusBanner('3D 引擎加载失败，请检查网络连接（需加载 Three.js 与 three-vrm 模块）');
    }
  }

  function exitCityWorkspace() {
    const dir = $('lrSpaceV2Directory');
    const ws = $('lrSpaceCityWorkspace');
    if (ws) ws.hidden = true;
    if (dir) dir.style.display = '';
    setDrawer(null);
  }

  document.addEventListener('click', async e => {
    const target = e.target.closest('[data-city-action],[data-city-pick-cat],[data-city-avatar-tab],[data-city-color-role],[data-city-toggle-mesh],[data-city-pick-preset]');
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
        case 'import-vrm':
          $('lrCityVrmFile')?.click();
          break;
        case 'import-glb':
          $('lrCityGlbFile')?.click();
          break;
      }
      return;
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

    if (target.dataset.cityColorRole) {
      const role = target.dataset.cityColorRole;
      const hex = target.dataset.cityColor;
      cityState.avatar.colors[role] = hex;
      saveState();
      if (engine?.player?.vrm) applySavedAvatarCustomization(engine.player.vrm);
      notify('已更新配色');
      return;
    }

    if (target.dataset.cityToggleMesh) {
      const meshName = target.dataset.cityToggleMesh;
      const set = new Set(cityState.avatar.hiddenMeshes || []);
      if (set.has(meshName)) set.delete(meshName);
      else set.add(meshName);
      cityState.avatar.hiddenMeshes = [...set];
      saveState();
      if (engine?.player?.vrm) applySavedAvatarCustomization(engine.player.vrm);
      renderAvatarPanel();
      return;
    }

    if (target.dataset.cityPickPreset) {
      const presetId = target.dataset.cityPickPreset;
      cityState.avatar.presetId = presetId;
      cityState.avatar.hiddenMeshes = [];
      saveState();
      setStatusBanner('正在切换 VRM 角色模型…');
      await spawnPlayer(resolvePlayerAvatarUrl());
      setStatusBanner('');
      renderAvatarPanel();
    }
  });

  document.addEventListener('input', e => {
    const expKey = e.target?.dataset?.cityExp;
    if (!expKey) return;
    const val = parseFloat(e.target.value) || 0;
    cityState.avatar.expressions[expKey] = val;
    saveState();
    if (engine?.player?.vrm) applySavedAvatarCustomization(engine.player.vrm);
    const labelSpan = e.target.nextElementSibling;
    if (labelSpan) labelSpan.textContent = Math.round(val * 100) + '%';
  });

  document.addEventListener('change', async e => {
    if (e.target?.id === 'lrCityVrmFile') {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      tempObjectUrls.push(url);
      await spawnPlayer(url);
      setStatusBanner('');
      if (activeDrawer === 'avatar') renderAvatarPanel();
      notify('已导入本地 VRM 角色：' + file.name);
      e.target.value = '';
    } else if (e.target?.id === 'lrCityGlbFile') {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      tempObjectUrls.push(url);
      const customId = 'custom_' + Date.now().toString(36);
      const cleanName = file.name.replace(/\.(glb|gltf)$/i, '');
      catalog.buildings.push({
        id: customId,
        name: cleanName,
        category: 'building',
        modelUrl: url,
        scale: 1,
        footprint: [2, 2],
        interactType: 'decor',
        description: '本地导入的 3D 建筑模型',
        accentColor: '#b79bc7'
      });
      selectedCatalogId = customId;
      setDrawer('build');
      notify('已导入本地建筑：' + cleanName + '，点击地面即可放置');
      e.target.value = '';
    }
  });

  window.addEventListener('lr-space-v2-ready', () => {
    observeStoryHubMount();
  });

  window.addEventListener('beforeunload', () => {
    tempObjectUrls.forEach(u => URL.revokeObjectURL(u));
  });

  if (document.readyState !== 'loading' && $('lrSpaceV2Directory')) {
    observeStoryHubMount();
  }
})();
