/* LOVE RECORD · SPACE CITY v1 · LIVING PIXEL 2.0
 * Offline-first pixel life simulation. No AI API is required for everyday city behavior.
 * Contacts/personas are read from the existing LOVE RECORD homepage as source snapshots.
 */
(()=>{
  'use strict';
  if(window.__LR_SPACE_CITY_V1__)return;
  window.__LR_SPACE_CITY_V1__=true;
  const $=id=>document.getElementById(id);
  const ROOT_ID='lrSpaceV2Directory';
  const DB_NAME='love-record-space-city-sim-v1';
  const STORE='worlds';
  const REGISTRY_ID='__registry__';
  const LEGACY_KEY='love-record-space-city-sim-fallback-v1';
  const now=()=>Date.now();
  const uid=(p='x')=>p+'-'+now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone=x=>JSON.parse(JSON.stringify(x));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number(v)||0));
  const BUILDINGS=[
    {id:'home',name:'居民公寓',icon:'🏠',type:'home',x:15,y:24,desc:'城市居民的日常居所',open:'全天'},
    {id:'cafe',name:'像素咖啡馆',icon:'☕',type:'cafe',x:47,y:20,desc:'喝咖啡、聊天和偶遇',open:'07:00–23:00'},
    {id:'park',name:'中央公园',icon:'🌳',type:'park',x:78,y:24,desc:'散步、运动与休闲',open:'全天'},
    {id:'school',name:'城市校园',icon:'🏫',type:'school',x:23,y:70,desc:'学习与社团活动',open:'07:00–18:00'},
    {id:'shop',name:'生活商店',icon:'🛍️',type:'shop',x:53,y:69,desc:'服装与日常用品',open:'09:00–22:00'},
    {id:'studio',name:'兴趣工作室',icon:'🎨',type:'studio',x:81,y:70,desc:'音乐、阅读和创作',open:'08:00–22:00'}
  ];
  // Hybrid expansion: original central district is preserved; new districts are additive.
  const EXPANSION_AREAS=['生活街区','河畔公园','文创街区'];
  const EXPANSION_BUILDINGS=[
    {id:'bakery',name:'晨光面包房',icon:'🥐',type:'bakery',x:23,y:27,area:'生活街区',desc:'新鲜面包、甜点与早餐',open:'07:00–21:00'},
    {id:'library',name:'城市图书馆',icon:'📚',type:'library',x:76,y:28,area:'生活街区',desc:'阅读、学习与安静时光',open:'08:00–21:00'},
    {id:'flower',name:'花间花店',icon:'🌷',type:'flower',x:50,y:73,area:'生活街区',desc:'鲜花、绿植与小礼物',open:'09:00–20:00'},
    {id:'teahouse',name:'河畔茶屋',icon:'🍵',type:'teahouse',x:23,y:27,area:'河畔公园',desc:'临水休憩与下午茶',open:'09:00–22:00'},
    {id:'pier',name:'星光码头',icon:'⚓',type:'pier',x:76,y:28,area:'河畔公园',desc:'沿河散步、看日落',open:'全天'},
    {id:'plaza',name:'喷泉广场',icon:'⛲',type:'plaza',x:50,y:73,area:'河畔公园',desc:'城市活动与居民聚会',open:'全天'},
    {id:'boutique',name:'衣橱精品店',icon:'👗',type:'boutique',x:23,y:27,area:'文创街区',desc:'服装、鞋履与配饰',open:'10:00–22:00'},
    {id:'gallery',name:'像素画廊',icon:'🖼️',type:'gallery',x:76,y:28,area:'文创街区',desc:'展览、手作与艺术创作',open:'10:00–20:00'},
    {id:'cinema',name:'星幕影院',icon:'🎬',type:'cinema',x:50,y:73,area:'文创街区',desc:'电影与夜间娱乐',open:'12:00–24:00'}
  ];
  function inferLegacyBuildingArea(building){
    if(!building)return '中心城区';
    const id=String(building.id||'');
    const name=String(building.name||'');
    const desc=String(building.desc||'');
    const raw=String(building.type||'');
    const text=(id+' '+name+' '+desc+' '+raw).toLowerCase();
    // Expansion IDs are authoritative, even when an older save stored the wrong area.
    const byId={
      bakery:'生活街区',library:'生活街区',flower:'生活街区',
      teahouse:'河畔公园',pier:'河畔公园',plaza:'河畔公园',
      boutique:'文创街区',gallery:'文创街区',cinema:'文创街区'
    };
    if(byId[id])return byId[id];
    // Repair the older custom-store labels that were incorrectly defaulted to the centre.
    if(/图书馆|阅览|书店|面包房|烘焙|花店|花房|花艺|公寓|住宅|宿舍|生活街区/.test(text))return '生活街区';
    if(/夜市|广场|海岸|海景|码头|喷泉|茶屋|茶馆|公园|滨海|河畔|海边/.test(text))return '河畔公园';
    if(/文创|画廊|影院|电影院|精品店|服装店|艺术馆|展览|创意街区/.test(text))return '文创街区';
    return '中心城区';
  }
  function ensureHybridMap(target){
    if(!target)return;
    target.map=target.map||{};
    target.map.buildings=Array.isArray(target.map.buildings)?target.map.buildings:clone(BUILDINGS);
    const knownAreas=new Set(['中心城区',...EXPANSION_AREAS,...(Array.isArray(target.map.unlockedAreas)?target.map.unlockedAreas:[])]);
    const defaultAreaById=new Map([
      ...BUILDINGS.map(b=>[b.id,'中心城区']),
      ...EXPANSION_BUILDINGS.map(b=>[b.id,b.area])
    ]);
    const uniqueBuildings=[];
    const seenIds=new Set();
    target.map.buildings.forEach(b=>{
      if(!b||typeof b!=='object')return;
      const id=String(b.id||'');
      if(id&&seenIds.has(id))return;
      if(id)seenIds.add(id);
      const canonical=defaultAreaById.get(id);
      if(canonical){b.area=canonical;uniqueBuildings.push(b);return}
      const inferred=inferLegacyBuildingArea(b);
      const oldArea=String(b.area||'');
      // A distinctive place name is authoritative. This repairs old saves whose
      // expansion buildings were stored in the centre or in the wrong district.
      if(inferred!=='中心城区')b.area=inferred;
      else if(!knownAreas.has(oldArea))b.area='中心城区';
      else b.area=oldArea;
      if(!Number.isFinite(Number(b.x)))b.x=50;
      if(!Number.isFinite(Number(b.y)))b.y=50;
      uniqueBuildings.push(b);
    });
    target.map.buildings=uniqueBuildings;
    const seen=new Set(target.map.buildings.map(b=>String(b.id)));
    EXPANSION_BUILDINGS.forEach(b=>{
      if(!seen.has(b.id))target.map.buildings.push(clone(b));
    });
    target.map.unlockedAreas=[...new Set([...(target.map.unlockedAreas||['中心城区']),'中心城区',...EXPANSION_AREAS])];
    if(!target.map.activeArea||!target.map.unlockedAreas.includes(target.map.activeArea))target.map.activeArea='中心城区';
    target.map.areaMigrationVersion=4;
  }

  const CLOTHES={
    hair:[['hair-short','清爽短发'],['hair-pixie','精灵短发'],['hair-bob','齐肩短发'],['hair-long','顺直长发'],['hair-wave','柔软波浪长发'],['hair-curl','蓬松卷发'],['hair-tie','低束发'],['hair-sidepart','侧分短发'],['hair-middle','中分长发'],['hair-ponytail','高马尾'],['hair-highponytail','活力高马尾'],['hair-lowponytail','低马尾'],['hair-twin','双马尾'],['hair-bun','丸子头'],['hair-halfup','半扎发'],['hair-braid','双侧编发'],['hair-frenchbraid','法式编发'],['hair-wolf','层次狼尾'],['hair-mullet','短狼尾'],['hair-curtain','八字刘海'],['hair-hime','姬发式'],['hair-highbun','高丸子头'],['hair-lowbun','低丸子头'],['hair-fishtail','鱼骨辫'],['hair-messy','慵懒碎发'],['hair-longcurl','大卷长发'],['hair-shortlayer','层次短发'],['hair-layered','日系层次长发'],['hair-slickback','清爽背头'],['hair-butterfly','蝴蝶层次剪'],['hair-sidebraid','侧边编发'],['hair-bubble','泡泡马尾'],['hair-spacebun','双丸子头'],['hair-lowtwintail','低双马尾'],['hair-frenchcrop','法式短碎发']],
    top:[['top-tee','基础 T 恤'],['top-shirt','日常衬衫'],['top-knit','柔软针织衫'],['top-hoodie','连帽卫衣'],['top-cardigan','开衫'],['top-sweater','宽松毛衣'],['top-blouse','荷叶边衬衫'],['top-turtleneck','高领针织'],['top-offshoulder','露肩上衣'],['top-sailor','水手领上衣'],['top-polo','POLO 衫'],['top-vest','针织背心'],['top-camisole','细肩带背心'],['top-lace','蕾丝上衣'],['top-crop','短款上衣'],['top-sports','运动上衣'],['top-sweatshirt','圆领卫衣'],['top-denim','牛仔衬衫'],['top-corset','复古束腰上衣'],['top-blazer','合身西装上衣'],['top-ziphoodie','拉链连帽卫衣'],['top-knitvest','学院针织马甲'],['top-wrap','交叠系带上衣']],
    bottom:[['bottom-pants','直筒长裤'],['bottom-jeans','牛仔裤'],['bottom-skirt','A 字半身裙'],['bottom-shorts','休闲短裤'],['bottom-wide','阔腿裤'],['bottom-cargo','工装裤'],['bottom-pleated','百褶短裙'],['bottom-long-skirt','飘逸长裙'],['bottom-leggings','贴身长裤'],['bottom-culottes','西装阔腿短裤'],['bottom-flare','微喇牛仔裤'],['bottom-micro','迷你短裙'],['bottom-tailored','西装长裤'],['bottom-jogger','束脚运动裤'],['bottom-bermuda','中长西装短裤'],['bottom-parachute','轻量降落伞裤'],['bottom-maxiskirt','高腰长裙']],
    dress:[['dress-simple','简约连衣裙'],['dress-knit','针织连衣裙'],['dress-shirt','衬衫裙'],['dress-floral','碎花连衣裙'],['dress-summer','夏日吊带裙'],['dress-pinafore','背带裙'],['dress-party','派对裙'],['dress-long','长款连衣裙'],['dress-satin','缎面吊带裙'],['dress-collar','娃娃领连衣裙'],['dress-knitmaxi','针织长裙'],['dress-ribbon','蝴蝶结连衣裙'],['dress-qipao','改良旗袍裙'],['dress-milkmaid','田园泡泡袖裙'],['dress-pleated','学院百褶连衣裙'],['dress-sweater','宽松毛衣裙']],
    outer:[['outer-none','不穿外套'],['outer-jacket','短夹克'],['outer-coat','长风衣'],['outer-cardigan','薄开衫'],['outer-denim','牛仔外套'],['outer-puffer','轻羽绒服'],['outer-blazer','西装外套'],['outer-hooded','连帽外套'],['outer-varsity','棒球夹克'],['outer-trench','长款风衣'],['outer-fleece','绒感外套'],['outer-leather','复古皮衣'],['outer-parka','机能派克服'],['outer-cape','短斗篷'],['outer-long-cardigan','长款针织开衫']],
    shoes:[['shoes-sneaker','休闲运动鞋'],['shoes-leather','复古皮鞋'],['shoes-boots','短靴'],['shoes-sandal','凉鞋'],['shoes-loafer','乐福鞋'],['shoes-canvas','帆布鞋'],['shoes-maryjane','玛丽珍鞋'],['shoes-platform','厚底鞋'],['shoes-heels','低跟鞋'],['shoes-ribbon-flat','蝴蝶结平底鞋'],['shoes-chunky','复古厚底运动鞋']],
    accessory:[['acc-none','清除全部配饰'],['acc-glasses','细框眼镜'],['acc-roundglasses','圆框眼镜'],['acc-sunglasses','复古墨镜'],['acc-hat','帽子'],['acc-beret','贝雷帽'],['acc-beanie','针织冷帽'],['acc-cap','棒球帽'],['acc-bag','斜挎包'],['acc-necklace','项链'],['acc-earrings','耳饰'],['acc-hoops','金属耳圈'],['acc-pearl','珍珠耳钉'],['acc-ribbon','发带蝴蝶结'],['acc-flower','花朵发饰'],['acc-hairclip','珍珠发夹'],['acc-scarf','围巾'],['acc-choker','丝绒颈链'],['acc-watch','手表'],['acc-bracelet','细链手链'],['acc-backpack','双肩包'],['acc-purse','小手提包'],['acc-tote','帆布托特包'],['acc-bowtie','领结'],['acc-brooch','胸针']],
    sleep:[['sleep-set','睡衣套装'],['sleep-nightgown','柔软睡裙'],['sleep-tee','宽松家居服'],['sleep-pajama','棉质睡衣'],['sleep-robe','轻柔浴袍'],['sleep-shorts','短袖短裤套装'],['sleep-cloud','云朵睡衣'],['sleep-floral','碎花睡衣']],
    face:[]
  };
  const REL_LABELS={friend:'朋友',lover:'恋人',spouse:'夫妻',family:'家人',parent:'父母 → 子女',child:'子女 → 父母',sibling:'兄弟姐妹',grandparent:'祖父母 / 外祖父母 → 孙辈',grandchild:'孙辈 → 祖父母 / 外祖父母',relative:'其他亲属'};
  const COLORS=['#d9b6c9','#a9c1d8','#b5c6a7','#e5c58d','#b9a4ce','#e6a9a9','#8b8797','#f1e4d0','#596a86','#a46e64','#f5f0e8','#33313a'];
  const DEFAULT_OUTFIT={hair:'hair-wave',hairColor:'#493d4c',skin:'#f1c9ac',top:'top-knit',topColor:'#c4a4d3',bottom:'bottom-pants',bottomColor:'#667b9a',dress:'',outer:'outer-none',outerColor:'#ad91bc',shoes:'shoes-sneaker',shoeColor:'#f2eee8',accessory:'acc-none',accessories:{},accessoryColor:'#d5b77e',sleepwear:'sleep-set'};
  const ACCESSORY_LAYER_BY_ID={
    'acc-glasses':'eyewear','acc-roundglasses':'eyewear','acc-sunglasses':'eyewear',
    'acc-hat':'headwear','acc-beret':'headwear','acc-beanie':'headwear','acc-cap':'headwear',
    'acc-earrings':'earrings','acc-hoops':'earrings','acc-pearl':'earrings',
    'acc-necklace':'neckwear','acc-scarf':'neckwear','acc-choker':'neckwear',
    'acc-bag':'bag','acc-backpack':'bag','acc-purse':'bag','acc-tote':'bag',
    'acc-watch':'wrist','acc-bracelet':'wrist',
    'acc-ribbon':'hairpin','acc-flower':'hairpin','acc-hairclip':'hairpin',
    'acc-bowtie':'accent','acc-brooch':'accent'
  };
  const ACCESSORY_LAYER_KEYS=['headwear','eyewear','earrings','neckwear','bag','wrist','hairpin','accent'];
  function normalizeAccessoryLayers(look){
    if(!look||typeof look!=='object')return look;
    const layers=look.accessories&&typeof look.accessories==='object'?{...look.accessories}:{};
    const legacy=String(look.accessory||'');
    const layer=ACCESSORY_LAYER_BY_ID[legacy];
    if(layer&&!layers[layer])layers[layer]=legacy;
    ACCESSORY_LAYER_KEYS.forEach(k=>{if(typeof layers[k]!=='string')layers[k]='';});
    look.accessories=layers;
    return look;
  }
  function accessoryItemActive(r,item){
    if(item==='acc-none')return !ACCESSORY_LAYER_KEYS.some(k=>r?.outfit?.accessories?.[k])&&(!r?.outfit?.accessory||r.outfit.accessory==='acc-none');
    const key=ACCESSORY_LAYER_BY_ID[item];
    return !!key&&(r?.outfit?.accessories?.[key]===item||r?.outfit?.accessory===item);
  }
  function toggleAccessory(r,item){
    if(!r)return;
    r.outfit=r.outfit||clone(DEFAULT_OUTFIT);
    normalizeAccessoryLayers(r.outfit);
    if(item==='acc-none'){
      ACCESSORY_LAYER_KEYS.forEach(k=>r.outfit.accessories[k]='');
      r.outfit.accessory='acc-none';
      return;
    }
    const layer=ACCESSORY_LAYER_BY_ID[item];
    if(!layer)return;
    r.outfit.accessories[layer]=r.outfit.accessories[layer]===item?'':item;
    r.outfit.accessory='acc-none';
  }
  const legacySpaceBridge=window.LRSpaceStoryBridge||{};
  let worlds=[],activeId='',world=null,dbPromise=null,tickTimer=null,openModal='',selectedResidentId='',controlResidentId='',currentScreen='map',interiorBuildingId='',toastTimer=null;
  let livingMapLayout={area:'',boxes:{}};
  const DEFAULT_SETTINGS={speed:'standard',customSpeed:20,paused:false,residentLimit:24,weather:'sunny',season:'spring',lastRealAt:now(),realMultiplier:20};
  const pixelPngCache=new Map();
  function pixelCanvasUrl(cacheKey,width,height,draw){
    if(pixelPngCache.has(cacheKey))return pixelPngCache.get(cacheKey);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)throw new Error('当前浏览器无法创建像素画布');
    ctx.imageSmoothingEnabled=false;
    draw(ctx,(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));});
    const url=canvas.toDataURL('image/png');
    if(pixelPngCache.size>360)pixelPngCache.delete(pixelPngCache.keys().next().value);
    pixelPngCache.set(cacheKey,url);return url;
  }
  function pixelImg(className,url,alt=''){
    return `<img class="${className}" src="${url}" alt="${esc(alt)}" draggable="false" decoding="async">`;
  }
  function people(){
    try{if(window.LRSpaceStoryBridge?.getContacts)return window.LRSpaceStoryBridge.getContacts().filter(p=>p&&p.id&&p.name)}catch(e){}
    try{const s=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');return Array.isArray(s.people)?s.people.filter(p=>p&&p.id&&p.name&&String(p.id)!=='p-'+'yanyan'):[]}catch(e){return []}
  }
  function personas(){
    try{if(window.LRSpaceStoryBridge?.getSelfPersonas)return window.LRSpaceStoryBridge.getSelfPersonas()}catch(e){}
    try{const s=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');return Array.isArray(s.selfPersonas)?s.selfPersonas:[]}catch(e){return []}
  }
  function userName(){try{return String(state.name||'我')}catch(e){try{return JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}').name||'我'}catch(_){return '我'}}}
  function openDB(){
    if(dbPromise)return dbPromise;
    dbPromise=new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){reject(new Error('当前浏览器不支持 IndexedDB'));return}
      const req=indexedDB.open(DB_NAME,1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('数据库打开失败'));
    }).catch(e=>{dbPromise=null;throw e});
    return dbPromise;
  }
  async function idbAll(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)})}
  async function idbPut(v){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(v);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
  async function idbDelete(id){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
  function notify(msg){const el=$('scToast');if(!el){if(window.toast)window.toast(msg);return}el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
  function stamp(d=world?.worldNow||now()){return new Date(d)}
  function dateLabel(d=world?.worldNow||now()){return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short'}).format(new Date(d))}
  function timeLabel(d=world?.worldNow||now()){return new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit'}).format(new Date(d))}
  function currentResident(id){return (world?.residents||[]).find(r=>r.id===id)}
  function displayResident(r){return r?.name||'未命名居民'}
  function log(title,detail,kind='life',residentId=''){
    if(!world)return;
    world.logs=Array.isArray(world.logs)?world.logs:[];
    world.logs.unshift({id:uid('log'),at:world.worldNow||now(),title,detail,kind,residentId});
    if(world.logs.length>500)world.logs.length=500;
  }
  function addRelationship(a,b,type='friend',source='user',affinity=20){
    if(!world||a===b)return null;
    world.relationships=world.relationships||[];
    let rel=world.relationships.find(x=>(x.a===a&&x.b===b)||(x.a===b&&x.b===a));
    if(!rel){rel={id:uid('rel'),a,b,type,source,affinity,since:world.worldNow||now(),locked:type==='lover'||type==='spouse'};world.relationships.push(rel)}
    else {if(['parent','child','grandparent','grandchild'].includes(type)){rel.a=a;rel.b=b}rel.type=type;rel.source=source;rel.affinity=Math.max(rel.affinity||0,affinity);rel.locked=type==='lover'||type==='spouse';rel.updatedAt=world.worldNow||now()}
    return rel;
  }
  function relationship(a,b){return (world?.relationships||[]).find(x=>(x.a===a&&x.b===b)||(x.a===b&&x.b===a))}
  function relationAllowed(a,b,manual=false){
    if(!a||!b||a.id===b.id)return false;
    if(a.kind==='npc'&&b.kind==='npc')return true;
    if(a.kind==='user'&&(b.kind==='char'||b.kind==='npc'))return manual&&b.kind==='char';
    if(b.kind==='user'&&(a.kind==='char'||a.kind==='npc'))return manual&&a.kind==='char';
    if(a.kind==='char'&&b.kind==='char')return manual;
    return false;
  }
  function makeResident({kind='npc',sourceId='',name='新居民',age=24,role='',personality='',avatar='',gender='',outfit={},id}={}){
    const base=clone(DEFAULT_OUTFIT),input=outfit||{},merged={...base,...input};
    const seedText=String(name||'resident')+'|'+String(sourceId||id||kind),seed=[...seedText].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,17);
    const pick=(arr,offset=0)=>arr[(seed+offset)%arr.length];
    const hairStyles=['hair-short','hair-pixie','hair-bob','hair-long','hair-wave','hair-curl','hair-sidepart','hair-middle','hair-ponytail','hair-lowponytail','hair-twin','hair-bun','hair-halfup','hair-braid','hair-frenchbraid','hair-wolf','hair-mullet','hair-curtain'];
    const hairColors=['#493d4c','#5b473b','#3a4652','#80624e','#6b4a5a','#a16e48','#34323e','#9a7560'];
    const outfitColors=['#c4a4d3','#9eb9cf','#c5a58f','#b4c49f','#d5a5b0','#d0b776','#8c9daf','#c7b7a0'];
    const genderText=String(gender||'');
    if(!Object.prototype.hasOwnProperty.call(input,'hair'))merged.hair=pick(hairStyles,1);
    if(!Object.prototype.hasOwnProperty.call(input,'hairColor'))merged.hairColor=pick(hairColors,2);
    if(!Object.prototype.hasOwnProperty.call(input,'topColor'))merged.topColor=pick(outfitColors,3);
    if(!Object.prototype.hasOwnProperty.call(input,'skin'))merged.skin=pick(SKIN_TONES,4);
    if(!Object.prototype.hasOwnProperty.call(input,'faceShape'))merged.faceShape=pick(['oval','round','soft-square'],5);
    if(!Object.prototype.hasOwnProperty.call(input,'eyeShape'))merged.eyeShape=pick(['almond','round','narrow','down'],6);
    if(!Object.prototype.hasOwnProperty.call(input,'browShape'))merged.browShape=pick(['soft','straight','arched'],7);
    if(!Object.prototype.hasOwnProperty.call(input,'bodyShape'))merged.bodyShape=/女|female|woman/i.test(genderText)?'feminine':/男|male|man/i.test(genderText)?'masculine':'balanced';
    const sleep={...clone(merged),top:'top-tee',topColor:'#d9c9d8',bottom:'bottom-shorts',bottomColor:'#b9a6bd',sleepwear:'sleep-set'};
    return {id:id||uid('resident'),kind,sourceId:String(sourceId||''),name:String(name||'新居民').slice(0,40),age:clamp(age,1,100)||24,role:String(role||''),personality:String(personality||''),gender:String(gender||''),avatar:avatar||'',outfit:merged,wardrobe:{presets:[],auto:true,dayOutfit:clone(merged),sleepOutfit:sleep},expression:'neutral',pose:'idle',homeId:'home',jobId:'cafe',position:{x:48+Math.floor(Math.random()*7),y:51+Math.floor(Math.random()*5)},buildingId:'home',status:'居家',controlled:false,createdAt:now(),birthdayMonth:1+Math.floor(Math.random()*12),birthdayDay:1+Math.floor(Math.random()*28),familyId:''};
  }
  function worldTemplate(name,selectedIds=[],personaId=''){
    const contacts=people(),selected=contacts.filter(p=>selectedIds.includes(String(p.id)));
    const residents=[];
    let linkedWorldBooks=[];try{linkedWorldBooks=(window.LRSpaceStoryBridge?.getWorldBooks?.()||[]).map(b=>({id:String(b.id||uid('book')),name:String(b.name||'未命名世界书'),description:String(b.description||''),rules:String(b.rules||''),locations:clone(b.locations||[]),entries:clone(b.entries||[]),sourceUpdatedAt:Number(b.updatedAt||b.updated_at||0)}))}catch(e){linkedWorldBooks=[]}
    const persona=personas().find(p=>String(p.id)===String(personaId));
    // A player character must come from a self-persona explicitly created on the homepage.
    // Never synthesize one from the account/display name.
    if(persona){
      const user=makeResident({kind:'user',sourceId:persona.id,name:persona.name,gender:persona.gender||persona.sex||'',age:Number(persona.age)||24,role:persona.role||'用户自设',personality:persona.personality||persona.description||'',avatar:persona.avatar||''});
      user.personaSnapshot=clone(persona);user.role=persona.role||'用户自设';residents.push(user);
    }
    selected.forEach((p,i)=>residents.push(makeResident({kind:'char',sourceId:p.id,name:p.name,gender:p.gender||p.sex||'',role:p.role||'CHAR',personality:p.personality||p.description||'',avatar:p.avatar||'',age:Number(p.age)||24,outfit:{topColor:COLORS[(i+1)%COLORS.length],hairColor:['#453845','#5b473b','#3a4652','#80624e'][i%4]}})));
    residents.forEach((r,i)=>{r.position={x:18+(i%4)*20,y:50+Math.floor(i/4)*8};});
    const perf=Number(navigator.deviceMemory||4),cores=Number(navigator.hardwareConcurrency||4);
    const suggested=clamp(Math.round(Math.min(48,Math.max(12,perf*5+cores*1.5))),8,48);
    return {id:uid('city'),name:String(name||'我的像素城市').slice(0,50),createdAt:now(),updatedAt:now(),worldNow:now(),lastRealAt:now(),personaRef:persona?{id:persona.id,snapshot:clone(persona)}:null,settings:{...clone(DEFAULT_SETTINGS),residentLimit:suggested},map:{width:100,height:100,unlockedAreas:['中心城区',...EXPANSION_AREAS],activeArea:'中心城区',buildings:[...BUILDINGS.map(b=>({...b,area:'中心城区'})),...clone(EXPANSION_BUILDINGS)],weather:'sunny',season:'spring',roads:[]},residents,relationships:[],families:[],logs:[{id:uid('log'),at:now(),title:'城市正式启用',detail:'第一批居民入住了这座城市。',kind:'system'}],events:[],photos:[],calendar:[],currentLocation:'home',currentController:residents[0]?.id||'',worldBooks:linkedWorldBooks,storyLinks:[],createdVia:'SPACE CITY'};
  }
  async function persist(){
    if(!world)return;
    world.updatedAt=now();world.lastRealAt=now();
    try{await idbPut(clone(world));await writeRegistry();try{window.dispatchEvent(new CustomEvent('lr-space-city-activity-updated'))}catch(_){}return true}
    catch(e){console.error('[SPACE CITY] save failed',e);try{const list=JSON.parse(localStorage.getItem(LEGACY_KEY)||'[]');const next=list.filter(x=>x.id!==world.id);next.push(clone(world));localStorage.setItem(LEGACY_KEY,JSON.stringify(next));notify('本机数据库暂不可用，已尝试使用兼容存档保存。');try{window.dispatchEvent(new CustomEvent('lr-space-city-activity-updated'))}catch(_){}}catch(_){notify('城市保存失败，请勿关闭页面。')}return false}
  }
  async function writeRegistry(){
    const registry={id:REGISTRY_ID,kind:'registry',activeId,worlds:worlds.map(w=>({id:w.id,name:w.name,updatedAt:w.updatedAt||w.createdAt||0,createdAt:w.createdAt||0}))};
    await idbPut(registry);
  }
  async function loadWorlds(){
    try{
      const rows=await idbAll();worlds=rows.filter(x=>x&&x.id!==REGISTRY_ID&&x.residents&&Array.isArray(x.residents));
      const reg=rows.find(x=>x?.id===REGISTRY_ID);if(reg?.worlds?.length){const ordered=reg.worlds.map(m=>worlds.find(w=>w.id===m.id)).filter(x=>x&&x.id&&Array.isArray(x.residents));const seen=new Set(ordered.map(w=>w.id));worlds=[...ordered,...worlds.filter(w=>!seen.has(w.id))]}
    }catch(e){console.warn('[SPACE CITY] IndexedDB unavailable, use fallback',e);try{worlds=JSON.parse(localStorage.getItem(LEGACY_KEY)||'[]')}catch(_){worlds=[]}}
    activeId=worlds.some(w=>w.id===activeId)?activeId:(worlds[0]?.id||'');
  }
  function migrateOldCities(){
    if(worlds.length||!legacySpaceBridge?.getCities)return;
    try{
      const old=legacySpaceBridge.getCities()||[];
      old.forEach(meta=>{
        const snap=legacySpaceBridge.getCitySnapshot?.(meta.id)?.snapshot||{};
        const w=worldTemplate(meta.name||'迁移城市',[], '');
        w.id='city-migrated-'+meta.id;w.name=(meta.name||'旧版城市')+' · 迁移';
        const ids=Array.isArray(snap.selectedPeople)?snap.selectedPeople:meta.peopleIds||[];
        const selected=people().filter(p=>ids.includes(p.id));
        selected.forEach(p=>w.residents.push(makeResident({kind:'char',sourceId:p.id,name:p.name,gender:p.gender||p.sex||'',role:p.role,personality:p.personality,avatar:p.avatar})));
        (snap.locations||[]).forEach((loc,i)=>{if(i<10)w.map.buildings.push({id:'legacy-'+loc.id,name:loc.name||'旧地点',icon:'📍',type:'legacy',x:20+(i%4)*20,y:25+Math.floor(i/4)*28,desc:loc.description||''})});
        (snap.activityLog||[]).slice(0,30).forEach(a=>w.logs.push({id:uid('migrated'),at:a.at||now(),title:a.title||'旧版动态',detail:a.detail||a.description||'',kind:'migrated'}));
        w.logs.unshift({id:uid('migration'),at:now(),title:'旧版 SPACE 城市已保留',detail:'原有地点和生活记录已迁入独立城市档案；旧剧情与记忆资料仍保留在原模块。',kind:'system'});
        worlds.push(w);
      });
    }catch(e){console.warn('[SPACE CITY] legacy import skipped',e)}
  }
  function buildMarkup(){
    const root=$('space');if(!root)return;
    root.className='page active lr-space-v2 lr-space-city-shell';
    root.innerHTML=`
      <div id="${ROOT_ID}" class="lr-space-v2-screen sc-root">
        <header class="sc-header lr-space-v2-head"><div><div class="sc-kicker">LOVE RECORD · PIXEL LIFE</div><h1>SPACE CITY</h1><p>让居民在自己的城市里，自主生活。</p></div><button class="sc-icon-btn" data-sc-action="story" title="长文剧情">▤</button></header>
        <section id="scLobby" class="sc-panel"><div class="sc-panel-head"><div><small>YOUR LITTLE WORLD</small><h2>我的城市</h2></div><button class="sc-btn sc-primary" data-sc-action="new-city">＋ 新城市</button></div><div id="scCityList" class="sc-city-list"></div></section>
        <section id="scCreatePanel" class="sc-panel" hidden><div class="sc-panel-head"><div><small>CREATE A CITY</small><h2>建立新城市</h2></div><button class="sc-text-btn" data-sc-action="cancel-create">取消</button></div><label class="sc-label">城市名称</label><input id="scNewCityName" class="sc-input" maxlength="50" placeholder="例如：云朵小镇"><label class="sc-label">选择要加入城市的主页 CHAR</label><div id="scContactChoices" class="sc-choice-grid"></div><label class="sc-label">选择你的用户自设（必选）</label><select id="scPersonaSelect" class="sc-input" required></select><p class="sc-note">用户角色只会引用你在主页【自设】中亲自创建的资料，不会自动创建默认用户角色或指定姓名。CHAR 与自设只读取资料快照，不会修改主页资料。</p><button class="sc-btn sc-primary sc-full" data-sc-action="create-city">创建城市</button></section>
        <section id="scWorld" hidden>
          <header class="sc-world-head"><button class="sc-back" data-sc-action="back-lobby">‹ 城市</button><div class="sc-world-title"><b id="scWorldName">我的城市</b><small id="scWorldDate">--</small></div><button class="sc-icon-btn" data-sc-action="world-settings">⚙</button></header>
          <div class="sc-statusline"><span id="scClock">08:00</span><span id="scWeather">☀ 晴天</span><span id="scSeason">春季</span><span id="scResidentCount">1 位居民</span></div>
          <nav class="sc-tabs"><button class="active" data-sc-tab="map">城市</button><button data-sc-tab="residents">居民</button><button data-sc-tab="relations">关系与家庭</button><button data-sc-tab="records">生活档案</button><button data-sc-tab="settings">设置</button></nav>
          <div id="scViewMap" class="sc-view">
            <div class="sc-map-meta"><span id="scAreaName">中心城区</span><span><select id="scAreaSelect" class="sc-small-select" aria-label="选择城市区域"></select><button class="sc-text-btn" data-sc-action="add-building">＋ 新建筑</button><button class="sc-text-btn" data-sc-action="expand-area">＋ 解锁新区</button></span></div>
            <div id="scTownMap" class="sc-town-map"><div class="sc-map-river"></div><div class="sc-road sc-road-a"></div><div class="sc-road sc-road-b"></div><div id="scMapDecor" class="sc-map-decor" aria-hidden="true"></div><div id="scMapFx" class="sc-map-fx" aria-hidden="true"></div><div id="scBuildings" class="sc-building-grid"></div><div id="scSprites"></div></div>
            <div class="sc-map-help">点击建筑进入室内 · 点击空地移动当前角色</div>
            <section class="sc-control-panel"><div class="sc-control-info"><b>手动控制</b><select id="scControllerSelect" class="sc-small-select"></select></div><div class="sc-dpad"><button data-sc-move="up">▲</button><button data-sc-move="left">◀</button><button data-sc-move="down">▼</button><button data-sc-move="right">▶</button></div><button class="sc-btn sc-soft" data-sc-action="stop-control">暂停控制角色</button></section>
            <div class="sc-shortcuts"><button data-sc-action="open-closet">👕 换装</button><button data-sc-action="add-resident">＋ 添加居民</button><button data-sc-action="random-event">✦ 生活事件</button><button data-sc-action="calendar">▦ 家庭日历</button></div>
            <section class="sc-panel sc-mini-panel"><div class="sc-panel-head"><div><small>LIVE IN THE CITY</small><h2>正在发生</h2></div><button class="sc-text-btn" data-sc-tab="records">全部记录 ›</button></div><div id="scLatestLogs" class="sc-latest-logs"></div></section>
          </div>
          <div id="scViewResidents" class="sc-view" hidden><div class="sc-view-head"><div><small>PEOPLE OF THE CITY</small><h2>居民中心</h2><p>每位居民都有自己的住所、日程、性格和衣柜。</p></div><button class="sc-btn sc-primary" data-sc-action="add-resident">＋ 添加</button></div><div id="scResidentList" class="sc-resident-list"></div></div>
          <div id="scViewRelations" class="sc-view" hidden><div class="sc-view-head"><div><small>RELATIONSHIPS</small><h2>关系与家庭</h2><p>已有 CHAR 恋爱关系会受到保护；NPC 可以自主发展关系。</p></div></div><section class="sc-panel"><h3>关系设置</h3><p class="sc-note">A、B 按选择顺序区分：建立父母/子女或祖孙关系时，按选项说明选择方向。</p><div class="sc-form-grid"><select id="scRelA" class="sc-input"></select><select id="scRelB" class="sc-input"></select><select id="scRelType" class="sc-input"><option value="friend">朋友</option><option value="lover">恋人</option><option value="spouse">夫妻</option><option value="family">家人（未细分）</option><option value="parent">父母 → 子女（A 为父母）</option><option value="child">子女 → 父母（A 为子女）</option><option value="sibling">兄弟姐妹</option><option value="grandparent">祖父母 / 外祖父母 → 孙辈（A 为长辈）</option><option value="grandchild">孙辈 → 祖父母 / 外祖父母（A 为晚辈）</option><option value="relative">其他亲属</option></select></div><button class="sc-btn sc-primary sc-full" data-sc-action="save-relation">保存关系</button><p class="sc-note">恋爱关系的手动设置由用户决定；系统只会让 NPC × NPC 自主发展恋爱。没有预先设定关系的 CHAR 不会被自动配对，CHAR × NPC 不会自主发展恋爱。</p></section><section class="sc-panel"><div class="sc-panel-head"><h3>家庭档案</h3><button class="sc-btn sc-soft" data-sc-action="create-family">＋ 建立家庭</button></div><div id="scFamilyList" class="sc-family-list"></div></section><section class="sc-panel"><h3>居民关系网</h3><div id="scRelationshipList" class="sc-relationship-list"></div></section></div>
          <div id="scViewRecords" class="sc-view" hidden><div class="sc-view-head"><div><small>CITY ARCHIVE</small><h2>生活档案</h2><p>居民日常、重要事件、城市相册与家庭日历。</p></div></div><div class="sc-record-tabs"><button class="active" data-sc-record="logs">生活日志</button><button data-sc-record="events">人生事件</button><button data-sc-record="photos">生活相册</button><button data-sc-record="calendar">家庭日历</button></div><div id="scRecordContent"></div></div>
          <div id="scViewSettings" class="sc-view" hidden><div class="sc-view-head"><div><small>CITY SETTINGS</small><h2>城市设置</h2><p>本地模拟运行，不需要 API。</p></div></div><section class="sc-panel"><label class="sc-label">城市时间速度</label><select id="scSpeed" class="sc-input"><option value="realtime">现实同步 · 1×</option><option value="slow">慢速 · 5×</option><option value="standard">标准 · 20×</option><option value="fast">快速 · 60×</option><option value="custom">自定义</option></select><div id="scCustomSpeedWrap" hidden><label class="sc-label">自定义倍速 <span id="scCustomSpeedValue">20×</span></label><input id="scCustomSpeed" type="range" min="1" max="120" value="20"></div><label class="sc-switch"><input id="scPaused" type="checkbox"><span>暂停城市时间</span></label><label class="sc-label">居民数量上限</label><input id="scResidentLimit" class="sc-input" type="number" min="1" max="150"><p class="sc-note" id="scCapacityNote"></p><div class="sc-form-grid"><div><label class="sc-label">天气</label><select id="scWeatherSelect" class="sc-input"><option value="sunny">晴天</option><option value="cloudy">多云</option><option value="rain">下雨</option><option value="snow">下雪</option><option value="wind">微风</option></select></div><div><label class="sc-label">季节</label><select id="scSeasonSelect" class="sc-input"><option value="spring">春季</option><option value="summer">夏季</option><option value="autumn">秋季</option><option value="winter">冬季</option></select></div></div><button class="sc-btn sc-primary sc-full" data-sc-action="save-settings">保存城市设置</button></section><section class="sc-panel"><h3>数据管理</h3><div class="sc-short-actions"><button class="sc-btn sc-soft" data-sc-action="export-backup">导出城市备份</button><button class="sc-btn sc-soft" data-sc-action="import-backup">导入城市备份</button><input id="scBackupFile" type="file" accept="application/json,.json" hidden></div><button class="sc-btn sc-danger sc-full" data-sc-action="delete-world">删除当前城市</button></section></div>
        </section>
        <div id="scInterior" class="sc-interior" hidden><header class="sc-world-head"><button class="sc-back" data-sc-action="leave-interior">‹ 返回城市</button><div class="sc-world-title"><b id="scInteriorName">室内</b><small>INDOOR SCENE</small></div><button class="sc-icon-btn" data-sc-action="open-closet">👕</button></header><div id="scRoom" class="sc-room"><div class="sc-room-window"></div><div class="sc-room-door"></div><div id="scRoomFurniture" class="sc-room-furniture"></div><div id="scRoomResidents" class="sc-room-residents"></div></div><div class="sc-map-help">点击家具进行互动 · 点击居民查看资料</div></div>
        </section>
        <div id="scModal" class="sc-modal" hidden><div class="sc-backdrop" data-sc-action="close-modal"></div><section class="sc-sheet"><div class="sc-sheet-head"><div><small id="scModalKicker">SPACE CITY</small><h2 id="scModalTitle">详情</h2></div><button class="sc-close" data-sc-action="close-modal">×</button></div><div id="scModalBody"></div></section></div>
        <div id="scToast" class="sc-toast" role="status" aria-live="polite"></div>
        <input id="scPhotoFile" type="file" accept="image/*" hidden>
      </div>`;
    installStyles();
  }
  function installStyles(){
    if($('scCityStyles'))return;
    const st=document.createElement('style');st.id='scCityStyles';st.textContent=`
#space.lr-space-city-shell{background:#f4f0e7!important;color:#4e4650!important;min-height:100dvh!important;padding:0 0 calc(92px + env(safe-area-inset-bottom))!important;overflow-x:hidden!important;font-family:ui-monospace,'SFMono-Regular',Consolas,monospace!important}
#space.lr-space-city-shell *{box-sizing:border-box}#space.lr-space-city-shell button,#space.lr-space-city-shell input,#space.lr-space-city-shell select,#space.lr-space-city-shell textarea{font:inherit}#space.lr-space-city-shell .sc-root{max-width:900px;margin:0 auto;padding:18px 14px 110px;min-height:100dvh;background:#f4f0e7}
#space.lr-space-city-shell .sc-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 3px 17px}.sc-kicker{font-size:9px;letter-spacing:2px;color:#9a849c}.sc-header h1{font-size:27px;letter-spacing:1px;margin:5px 0;color:#55465c}.sc-header p{font:11px/1.6 sans-serif;color:#958795;margin:0}.sc-icon-btn{width:40px;height:40px;border:2px solid #8e788e;background:#e7d9e8;color:#624f67;box-shadow:3px 3px 0 #d1c0d2;border-radius:3px;font-size:18px}
#space.lr-space-city-shell .sc-panel{border:2px solid #8d788d;border-radius:4px;background:#fffaf0;padding:14px;margin:0 0 13px;box-shadow:4px 4px 0 #d8cbd4}#space.lr-space-city-shell .sc-panel h2{font-size:17px;margin:4px 0;color:#5c4b60}#space.lr-space-city-shell .sc-panel h3{font-size:13px;margin:0 0 11px;color:#725c76}#space.lr-space-city-shell .sc-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.sc-panel-head small,.sc-view-head small{font-size:8px;letter-spacing:1.7px;color:#a186a3}.sc-btn{border:2px solid #89758b;background:#f3eaf1;color:#624f67;border-radius:3px;padding:9px 11px;font-size:10px;box-shadow:2px 2px 0 #d2c3d4;min-height:37px}.sc-primary{background:#a987ae;color:#fff;border-color:#735c7b}.sc-soft{background:#eef0e4;border-color:#8c987f;color:#5c6a54}.sc-danger{border-color:#b98d96;color:#915d68;background:#fff1f1}.sc-full{width:100%;margin-top:10px}.sc-text-btn{border:0;background:transparent;color:#9879a0;font-size:10px;padding:8px}
.sc-city-list,.sc-resident-list,.sc-family-list,.sc-relationship-list{display:grid;gap:9px;margin-top:12px}.sc-city-card,.sc-resident-card,.sc-family-card,.sc-rel-card{border:1px solid #dfd1df;background:#fffdf7;padding:11px;border-radius:3px;display:flex;align-items:center;gap:10px}.sc-city-card>div:first-child,.sc-resident-info{flex:1;min-width:0}.sc-city-card b,.sc-resident-info b{font-size:12px;color:#5c4b60;display:block;overflow-wrap:anywhere}.sc-city-card small,.sc-resident-info small{display:block;font:10px/1.5 sans-serif;color:#998b99;margin-top:4px}.sc-choice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:7px 0}.sc-choice{display:flex;align-items:center;gap:7px;padding:9px;border:1px solid #dfd1df;background:#fffdf8;font:11px sans-serif;border-radius:3px}.sc-choice input{width:16px;height:16px;accent-color:#a987ae}.sc-label{display:block;font:10px sans-serif;color:#8c788f;margin:13px 0 6px}.sc-input{width:100%;min-width:0;border:1px solid #d9cbd9;border-radius:3px;background:#fffefa;color:#55485a;padding:10px;font:12px sans-serif!important}.sc-note{font:10px/1.7 sans-serif;color:#9b8c9b;margin:8px 0}.sc-world-head{display:flex;align-items:center;gap:8px;margin:0 0 9px}.sc-back{border:1px solid #d7c7d9;background:#fffaf2;color:#806b84;padding:8px 10px;font-size:10px;border-radius:3px;white-space:nowrap}.sc-world-title{min-width:0;flex:1;text-align:center}.sc-world-title b,.sc-world-title small{display:block}.sc-world-title b{font-size:13px;color:#5a495e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sc-world-title small{font:9px sans-serif;color:#9b8b9b;margin-top:4px}.sc-statusline{display:flex;gap:7px;justify-content:space-between;flex-wrap:wrap;font:9px sans-serif;color:#8f7c91;padding:7px 9px;background:#fffaf0;border:1px solid #e0d4df;margin-bottom:9px}.sc-tabs{display:flex;gap:5px;overflow-x:auto;padding:0 0 9px;scrollbar-width:none}.sc-tabs button,.sc-record-tabs button{flex:none;border:1px solid #d8cbd9;background:#fffaf3;color:#88768b;padding:8px 10px;font-size:9px;border-radius:3px}.sc-tabs button.active,.sc-record-tabs button.active{background:#8f7794;color:#fff;border-color:#725d78}.sc-view[hidden],#scWorld[hidden],#scInterior[hidden],#scCreatePanel[hidden]{display:none!important}.sc-view-head{display:flex;align-items:center;justify-content:space-between;gap:9px;margin:7px 0 13px}.sc-view-head h2{font-size:19px;margin:4px 0;color:#5b4a60}.sc-view-head p{font:10px/1.6 sans-serif;color:#998b9a;margin:0}
.sc-map-meta{display:flex;align-items:center;justify-content:space-between;margin:6px 2px;font-size:10px;color:#947d98}.sc-town-map{position:relative;width:100%;height:clamp(360px,68vw,560px);max-height:65vh;overflow:hidden;border:3px solid #657a6b;background-color:#dce6c9;background-image:linear-gradient(90deg,rgba(255,255,255,.18) 1px,transparent 1px),linear-gradient(rgba(255,255,255,.18) 1px,transparent 1px);background-size:20px 20px;image-rendering:pixelated;touch-action:manipulation}.sc-town-map:before{content:"";position:absolute;inset:6% 4%;border:2px solid rgba(113,137,111,.5);pointer-events:none}.sc-map-river{position:absolute;right:-7%;top:-10%;width:17%;height:125%;background:#9ccbd4;transform:rotate(12deg);border-left:5px solid #83b8c5;border-right:5px solid #83b8c5}.sc-road{position:absolute;background:#e4d6ba;border:2px solid #c7b89d;z-index:1}.sc-road-a{left:0;right:0;top:48%;height:9%;border-left:0;border-right:0}.sc-road-b{left:43%;top:0;bottom:0;width:9%;border-top:0;border-bottom:0}.sc-building{position:absolute;z-index:3;transform:translate(-50%,-50%);width:24%;max-width:118px;min-width:72px;border:2px solid #806d82;background:#fff7e9;box-shadow:3px 3px 0 rgba(101,80,105,.28);padding:5px 3px;text-align:center;color:#65546a;border-radius:2px}.sc-building:active{transform:translate(-50%,-50%) scale(.96)}.sc-building i{font-style:normal;font-size:20px;display:block}.sc-building b{font:9px/1.4 sans-serif;display:block;overflow-wrap:anywhere}.sc-building small{font:8px sans-serif;color:#9d899e}.sc-sprite{position:absolute;z-index:5;width:36px;height:50px;transition:left .32s ease,top .32s ease;transform:translate(-50%,-50%);border:0;background:transparent;padding:0;filter:drop-shadow(2px 2px 0 rgba(61,49,62,.24));image-rendering:pixelated}.sc-sprite svg{width:100%;height:100%;overflow:visible;image-rendering:pixelated}.sc-sprite-label{position:absolute;top:100%;left:50%;transform:translateX(-50%);white-space:nowrap;font:7px sans-serif;color:#514753;background:#fffaf0d9;padding:2px 4px;border:1px solid #d8cad8}.sc-map-help{text-align:center;font:9px sans-serif;color:#9c8c9d;padding:8px}.sc-control-panel{border:1px solid #ded0df;background:#fffaf0;padding:10px;display:flex;align-items:center;gap:12px;justify-content:space-between;margin-bottom:11px}.sc-control-info{min-width:0;flex:1}.sc-control-info b{display:block;font-size:10px;color:#725d77;margin-bottom:5px}.sc-small-select{max-width:100%;border:1px solid #ddd0de;background:#fffefa;color:#69566d;padding:6px;font:9px sans-serif}.sc-dpad{width:112px;display:grid;grid-template-columns:repeat(3,32px);grid-template-rows:repeat(2,30px);gap:3px;justify-content:center}.sc-dpad button{border:1px solid #a18da5;background:#eee5ef;color:#725c77;font-size:11px;border-radius:3px}.sc-dpad button[data-sc-move=up]{grid-column:2}.sc-dpad button[data-sc-move=left]{grid-column:1;grid-row:2}.sc-dpad button[data-sc-move=down]{grid-column:2;grid-row:2}.sc-dpad button[data-sc-move=right]{grid-column:3;grid-row:2}.sc-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:13px}.sc-shortcuts button{border:1px solid #d7cbd9;background:#fffaf2;padding:10px 4px;font-size:9px;color:#7b687e;border-radius:3px}.sc-latest-logs{display:grid;gap:7px;margin-top:10px}.sc-log{border-left:3px solid #b99cbe;padding:5px 8px;background:#fffdf8}.sc-log b{display:block;font-size:10px;color:#6a596e}.sc-log small{font:9px sans-serif;color:#9f909f}.sc-log p{font:10px/1.5 sans-serif;color:#897c8b;margin:3px 0 0}
.sc-resident-avatar{width:54px;height:60px;display:grid;place-items:center;background:#f1e8ef;border:1px solid #d8c9dc;flex:none}.sc-resident-avatar svg{width:100%;height:100%;image-rendering:pixelated}.sc-resident-actions{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.sc-resident-actions button{border:1px solid #d8c9db;background:#f5edf5;color:#806c84;padding:6px 7px;font-size:8px;border-radius:3px}.sc-tag{display:inline-block;padding:2px 4px;background:#ece2ed;color:#876d8c;font:8px sans-serif;margin:3px 3px 0 0}.sc-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.sc-family-card{display:block}.sc-family-card b{font-size:11px;color:#66546b}.sc-family-card p{font:9px/1.5 sans-serif;color:#9a8c9d;margin:5px 0}.sc-rel-card{justify-content:space-between}.sc-rel-card span{font:10px sans-serif;color:#77667a}.sc-record-tabs{display:flex;gap:5px;overflow:auto;padding:5px 0 11px}.sc-record-item{padding:11px 4px;border-bottom:1px solid #e8dce7}.sc-record-item b{font-size:11px;color:#6d5c70}.sc-record-item small{display:block;font:9px sans-serif;color:#a08f9f;margin:4px 0}.sc-record-item p{font:10px/1.6 sans-serif;color:#887b89;margin:0}.sc-photo-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.sc-photo-grid img{width:100%;aspect-ratio:1;object-fit:cover;border:2px solid #bba8bb}.sc-switch{display:flex;align-items:center;gap:9px;margin:13px 0;font:10px sans-serif;color:#77677b}.sc-short-actions{display:flex;gap:7px;flex-wrap:wrap}
.sc-interior{padding-bottom:20px}.sc-room{height:clamp(360px,70vw,520px);position:relative;overflow:hidden;border:3px solid #786981;background:linear-gradient(#d9c9d5 0 58%,#bca18f 58%);image-rendering:pixelated}.sc-room:after{content:"";position:absolute;left:0;right:0;bottom:0;height:12%;background:repeating-linear-gradient(90deg,#9e827b 0 25px,#b49587 25px 27px);border-top:4px solid #876e6b}.sc-room-window{position:absolute;top:9%;left:9%;width:31%;height:24%;border:7px solid #f6e7d5;background:linear-gradient(#a9d4e0 0 55%,#95b78e 56%);box-shadow:inset 0 0 0 2px #839ca2}.sc-room-door{position:absolute;right:8%;bottom:12%;width:16%;height:45%;background:#b78c70;border:5px solid #815f55}.sc-room-furniture,.sc-room-residents{position:absolute;inset:0;z-index:2}.sc-furniture{position:absolute;transform:translate(-50%,-50%);border:2px solid #886d7d;background:#eee1ec;padding:10px 5px;color:#69556e;font:9px sans-serif;min-width:60px;min-height:50px;box-shadow:3px 3px 0 #967d8f}.sc-room-residents{z-index:4}.sc-room-person{position:absolute;transform:translate(-50%,-50%);width:42px;height:55px;border:0;background:transparent;padding:0}.sc-room-person svg{width:100%;height:100%}
.sc-modal{position:fixed;z-index:10080;inset:0;display:flex;align-items:flex-end;justify-content:center;background:rgba(47,37,51,.4);backdrop-filter:blur(4px)}.sc-modal[hidden]{display:none!important}.sc-backdrop{position:absolute;inset:0}.sc-sheet{position:relative;width:100%;max-width:650px;max-height:88dvh;overflow:auto;background:#fffaf0;border:3px solid #806b83;border-bottom:0;padding:15px 14px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -10px 35px #44384c44}.sc-sheet-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-bottom:1px solid #e7dce6;padding-bottom:11px;margin-bottom:12px}.sc-sheet-head small{font-size:8px;letter-spacing:1.6px;color:#a084a5}.sc-sheet-head h2{font-size:17px;color:#59495e;margin:4px 0}.sc-close{width:32px;height:32px;border:1px solid #d9cbd9;background:#fff;color:#806b84;font-size:19px}.sc-modal-content{font:11px/1.65 sans-serif;color:#756879}.sc-form-row{margin:10px 0}.sc-form-row label{display:block;font-size:10px;color:#927d94;margin-bottom:5px}.sc-form-row input,.sc-form-row select,.sc-form-row textarea{width:100%;padding:10px;border:1px solid #dacdda;background:#fffefa;color:#5f5362;font:12px sans-serif}.sc-form-row textarea{min-height:70px}.sc-outfit-preview{width:95px;height:118px;margin:0 auto 10px;background:#eee4ed;border:2px solid #907993;display:grid;place-items:center}.sc-outfit-preview svg{width:100%;height:100%}.sc-clothes-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:7px 0}.sc-clothes-item{border:1px solid #dbcedb;background:#fffdf8;padding:8px;text-align:left;font:10px sans-serif;color:#76647b}.sc-clothes-item.active{border:2px solid #a37aa8;background:#f0e5f2}.sc-color-row{display:flex;gap:6px;flex-wrap:wrap}.sc-color-swatch{width:26px;height:26px;border:2px solid #d7cbd7}.sc-color-swatch.active{outline:2px solid #8e6d97;outline-offset:2px}.sc-tabs-inline{display:flex;gap:5px;overflow:auto;padding:3px 0 9px}.sc-tabs-inline button{flex:none;border:1px solid #d9ced9;background:#fff;padding:7px 9px;font-size:9px;color:#846f88}.sc-tabs-inline button.active{background:#8d7692;color:#fff}.sc-toast{position:fixed;z-index:10090;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translate(-50%,10px);opacity:0;pointer-events:none;background:#55465e;color:#fff;padding:9px 13px;font:10px sans-serif;transition:.2s;max-width:90vw;text-align:center}.sc-toast.show{opacity:1;transform:translate(-50%,0)}.sc-view[hidden]{display:none!important}
@media(max-width:420px){#space.lr-space-city-shell .sc-root{padding-left:11px;padding-right:11px}.sc-town-map{height:390px}.sc-control-panel{gap:6px;padding:8px}.sc-control-info{width:35%}.sc-dpad{width:104px;grid-template-columns:repeat(3,29px)}.sc-shortcuts{grid-template-columns:repeat(2,minmax(0,1fr))}.sc-choice-grid{grid-template-columns:1fr}.sc-resident-card{align-items:flex-start;flex-wrap:wrap}.sc-resident-actions{width:100%;justify-content:flex-end}}
`;
    st.textContent += `
/* SPACE CITY visual revision: full-screen city, true pixel buildings and furniture */
#space.lr-space-city-shell.sc-city-immersive .sc-header{display:none!important}
#space.lr-space-city-shell.sc-city-immersive #lrSpaceStoryHub{display:none!important}
#space.lr-space-city-shell.sc-city-immersive .sc-root{padding-top:10px}
#space.lr-space-city-shell .sc-building-grid{position:relative;z-index:3;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 9px;padding:30px 12px 34px;align-content:start}
#space.lr-space-city-shell .sc-town-map{height:auto;min-height:455px;max-height:none;overflow:hidden;background-color:#b9d09e;background-image:linear-gradient(90deg,rgba(88,119,81,.12) 1px,transparent 1px),linear-gradient(rgba(88,119,81,.12) 1px,transparent 1px),repeating-linear-gradient(0deg,transparent 0 142px,#dfd0ae 142px 170px),repeating-linear-gradient(90deg,transparent 0 104px,rgba(224,210,181,.88) 104px 128px);background-size:16px 16px,16px 16px,100% 170px,128px 100%;border:4px solid #607b5e;box-shadow:inset 0 0 0 5px #d1dfb7}
#space.lr-space-city-shell .sc-town-map:before{inset:9px;border:3px solid rgba(80,112,76,.38);box-shadow:inset 0 0 0 4px rgba(239,235,194,.18)}
#space.lr-space-city-shell .sc-map-river{right:-5%;top:-5%;width:11%;height:112%;background:#83bfd0;border-left:5px solid #5c9eae;border-right:5px solid #5c9eae;transform:none;clip-path:polygon(18% 0,100% 0,78% 100%,0 100%)}
#space.lr-space-city-shell .sc-road-a{top:48%;height:34px;background:#e7d5ad;border-color:#c3ae87;box-shadow:inset 0 5px #f4e7c9,inset 0 -5px #d6c39c}
#space.lr-space-city-shell .sc-road-b{left:48%;width:34px;background:#e7d5ad;border-color:#c3ae87;box-shadow:inset 5px 0 #f4e7c9,inset -5px 0 #d6c39c}
#space.lr-space-city-shell .sc-building{position:relative;left:auto!important;top:auto!important;transform:none!important;width:100%;min-width:0;max-width:none;height:138px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;padding:5px 3px 7px;border:0;background:transparent;box-shadow:none;border-radius:0;z-index:3;color:#594b5e}
#space.lr-space-city-shell .sc-building:active{transform:translateY(2px)!important}
#space.lr-space-city-shell .sc-building-art{width:100%;height:88px;display:grid;place-items:center;filter:drop-shadow(3px 4px 0 rgba(58,73,53,.24));image-rendering:pixelated}
#space.lr-space-city-shell .sc-building-art svg{width:min(100%,112px);height:88px;overflow:visible;shape-rendering:crispEdges;image-rendering:pixelated}
#space.lr-space-city-shell .sc-building b{display:block;max-width:100%;font:700 9px/1.25 ui-monospace,monospace;text-align:center;overflow-wrap:anywhere;background:#f7efd8;border:2px solid #7b6c74;padding:3px 4px;box-shadow:2px 2px 0 #b4a18a}
#space.lr-space-city-shell .sc-building small{font:8px ui-monospace,monospace;color:#6c7b61;text-shadow:0 1px #edf1d7}
#space.lr-space-city-shell #scSprites{position:absolute;inset:0;z-index:6;pointer-events:none}
#space.lr-space-city-shell .sc-sprite{pointer-events:auto;width:32px;height:48px}
#space.lr-space-city-shell .sc-sprite-label{font:7px ui-monospace,monospace;background:#fff5d8;border:2px solid #7b6c74;box-shadow:2px 2px 0 #b4a18a}
#space.lr-space-city-shell .sc-room{height:clamp(390px,105vw,560px);background:#d9c6d4;box-shadow:inset 0 -10px #8f716d}
#space.lr-space-city-shell .sc-room:before{content:"";position:absolute;inset:0 0 16% 0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.09) 0 18px,transparent 18px 36px);pointer-events:none}
#space.lr-space-city-shell .sc-room:after{height:16%;background:repeating-linear-gradient(90deg,#987b73 0 30px,#b39283 30px 34px);border-top:5px solid #755e61}
#space.lr-space-city-shell .sc-room-furniture{z-index:3;pointer-events:none}
#space.lr-space-city-shell .sc-room-furniture .sc-furniture{pointer-events:auto!important;cursor:pointer;touch-action:manipulation}
#space.lr-space-city-shell .sc-room-residents{z-index:4;pointer-events:none!important}
#space.lr-space-city-shell .sc-room-residents .sc-room-person{pointer-events:auto!important;touch-action:manipulation}
#space.lr-space-city-shell .sc-furniture{position:absolute;transform:translate(-50%,-50%);width:29%;max-width:112px;min-width:76px;height:104px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;pointer-events:auto;border:0;background:transparent;padding:3px;box-shadow:none;color:#5f4e61;font:700 8px ui-monospace,monospace}
#space.lr-space-city-shell .sc-furniture-art{width:100%;height:74px;display:grid;place-items:center;filter:drop-shadow(2px 3px 0 rgba(62,50,61,.22));}
#space.lr-space-city-shell .sc-furniture-art svg{width:100%;height:100%;max-width:100px;shape-rendering:crispEdges;image-rendering:pixelated}
#space.lr-space-city-shell .sc-furniture-label{display:block;padding:2px 4px;background:#f6ecd8;border:2px solid #826d7e;box-shadow:2px 2px 0 #baa4b1;white-space:nowrap}
#space.lr-space-city-shell .sc-room-person{z-index:5;filter:drop-shadow(2px 2px 0 rgba(55,45,55,.22))}
#space.lr-space-city-shell .sc-expression-panel{margin:12px 0;padding:10px;border:1px solid #ded0df;background:#fffaf0}
#space.lr-space-city-shell .sc-expression-panel label{display:block;font:10px sans-serif;color:#8c788f;margin:7px 0 4px}
#space.lr-space-city-shell .sc-expression-panel select{width:100%;padding:9px;border:1px solid #d9cbd9;background:#fffefa;color:#55485a;border-radius:3px}

/* Boutique wardrobe studio */
#space.lr-space-city-shell .sc-closet-content{padding-bottom:3px}
#space.lr-space-city-shell .sc-closet-stage{position:relative;overflow:hidden;padding:13px 14px 11px;margin:2px 0 16px;border:1px solid #d9c5dc;border-radius:15px;background:radial-gradient(ellipse at 50% 35%,#fffaf7 0,#eee0ee 47%,#d9c8dc 100%);box-shadow:inset 0 1px #fff,0 6px 18px rgba(104,79,111,.11)}
#space.lr-space-city-shell .sc-closet-stage:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 0 12%,rgba(255,255,255,.26) 12% 13%,transparent 13% 87%,rgba(255,255,255,.26) 87% 88%,transparent 88%);pointer-events:none}
#space.lr-space-city-shell .sc-closet-stage-top{position:relative;display:flex;justify-content:space-between;align-items:center;font:8px/1.4 ui-monospace,monospace;letter-spacing:1.5px;color:#8f7895}
#space.lr-space-city-shell .sc-closet-live{font-size:7px;letter-spacing:.8px;color:#81977c}
#space.lr-space-city-shell .sc-closet-mirror{position:relative;width:154px;height:190px;margin:12px auto 8px;border:8px solid #f7eee5;border-radius:78px 78px 10px 10px;background:linear-gradient(145deg,#f9f1f8,#e6d8e9 58%,#cdbbd1);box-shadow:inset 0 0 0 2px #a78fab,0 5px 0 #b49bb6,0 10px 18px rgba(79,58,84,.14);display:flex;align-items:center;justify-content:center}
#space.lr-space-city-shell .sc-closet-mirror-glow{position:absolute;inset:9px;border-radius:70px 70px 4px 4px;background:linear-gradient(135deg,rgba(255,255,255,.7),rgba(255,255,255,.05) 43%,transparent 70%);pointer-events:none}
#space.lr-space-city-shell .sc-closet-avatar{position:relative;z-index:1;width:104px;height:156px;display:grid;place-items:center;filter:drop-shadow(0 5px 2px rgba(68,53,72,.15))}
#space.lr-space-city-shell .sc-closet-avatar svg{width:100%;height:100%;image-rendering:pixelated}
#space.lr-space-city-shell .sc-closet-plinth{position:absolute;bottom:-5px;width:112px;height:8px;border-radius:50%;background:rgba(93,72,100,.18);filter:blur(3px)}
#space.lr-space-city-shell .sc-closet-caption{position:relative;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(139,112,145,.2);padding-top:9px;color:#69576f}
#space.lr-space-city-shell .sc-closet-caption small{display:block;font-size:8px;color:#9b899e;letter-spacing:1px}
#space.lr-space-city-shell .sc-closet-caption b{font-size:12px}
#space.lr-space-city-shell .sc-closet-star{color:#b28ab4;font-size:18px}
#space.lr-space-city-shell .sc-closet-section{margin:14px 0;padding:13px 11px;border:1px solid #e2d5e3;border-radius:12px;background:linear-gradient(145deg,#fffdf8,#faf4f0);box-shadow:0 3px 10px rgba(94,72,100,.045)}
#space.lr-space-city-shell .sc-closet-section-head{display:flex;justify-content:space-between;align-items:end;gap:8px;margin-bottom:10px}
#space.lr-space-city-shell .sc-closet-section-head small{display:block;font:7px ui-monospace,monospace;letter-spacing:1.5px;color:#ad96af}
#space.lr-space-city-shell .sc-closet-section-head h3{margin:2px 0 0;font:600 15px sans-serif;color:#655269}
#space.lr-space-city-shell .sc-closet-section-head>span{font:8px sans-serif;color:#a18fa2}
#space.lr-space-city-shell .sc-closet-categories{display:flex;gap:6px;overflow-x:auto;padding:2px 1px 8px;scrollbar-width:none}
#space.lr-space-city-shell .sc-closet-categories button{flex:none;min-width:54px;padding:7px 8px;border:1px solid #e2d5e2;border-radius:9px;background:#fff;color:#8c7a90;display:flex;flex-direction:column;align-items:center;gap:3px}
#space.lr-space-city-shell .sc-closet-categories button i{font-style:normal;font-size:15px;color:#a18aa5}
#space.lr-space-city-shell .sc-closet-categories button span{font:9px sans-serif}
#space.lr-space-city-shell .sc-closet-categories button.active{border-color:#a987ae;background:linear-gradient(150deg,#f2e6f3,#e5d6e9);color:#684f70;box-shadow:0 2px 0 #c7b0ca}
#space.lr-space-city-shell .sc-closet-categories button.active i{color:#795d82}
#space.lr-space-city-shell .sc-closet-picked{display:flex;justify-content:space-between;align-items:center;margin:2px 0 8px}
#space.lr-space-city-shell .sc-closet-picked b{font:600 11px sans-serif;color:#77617b}
#space.lr-space-city-shell .sc-closet-picked span{font:8px sans-serif;color:#aa9baa}
#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0}
#space.lr-space-city-shell .sc-clothes-item{position:relative;min-height:92px;display:flex;align-items:center;gap:9px;padding:8px;border:1px solid #e2d7e3;border-radius:10px;background:linear-gradient(150deg,#fff,#fbf7f5);box-shadow:0 2px 4px rgba(83,66,89,.035);transition:border-color .15s,transform .15s}
#space.lr-space-city-shell .sc-clothes-item:active{transform:scale(.98)}
#space.lr-space-city-shell .sc-clothes-item.active{border:2px solid #a987ae;background:linear-gradient(145deg,#f7edf7,#eee2f0);box-shadow:0 3px 0 #d4c2d6}
#space.lr-space-city-shell .sc-cloth-thumb{flex:none;width:45px;height:58px;display:grid;place-items:center;border-radius:8px;background:linear-gradient(145deg,#f0e8f1,#fffaf5);border:1px solid #e5dbe6}
#space.lr-space-city-shell .sc-cloth-thumb svg{width:100%;height:100%;shape-rendering:crispEdges;image-rendering:pixelated}
#space.lr-space-city-shell .sc-cloth-thumb .sc-pixel-item{width:100%;height:100%;}
#space.lr-space-city-shell .sc-cloth-name{font:10px/1.4 sans-serif;color:#6e5e73;flex:1;text-align:left}
#space.lr-space-city-shell .sc-cloth-check{position:absolute;right:6px;top:5px;font:7px sans-serif;color:#a28ba5}
#space.lr-space-city-shell .sc-clothes-item.active .sc-cloth-check{color:#785d81;font-weight:700}
#space.lr-space-city-shell .sc-color-section{padding-bottom:16px}
#space.lr-space-city-shell .sc-color-row{gap:10px}
#space.lr-space-city-shell .sc-color-swatch{width:29px;height:29px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #ded1df;outline:none;flex:none}
#space.lr-space-city-shell .sc-color-swatch.active{outline:2px solid #8e6d97;outline-offset:3px;box-shadow:0 0 0 1px #fff}
#space.lr-space-city-shell .sc-closet-presets{display:flex;gap:8px;overflow-x:auto;padding:2px 0 5px}
#space.lr-space-city-shell .sc-lookbook-card{flex:none;width:94px;padding:7px;border:1px solid #e2d6e3;border-radius:9px;background:#fffaf8;display:flex;flex-direction:column;align-items:center;gap:3px;color:#77667a}
#space.lr-space-city-shell .sc-lookbook-card>span{width:62px;height:66px;display:grid;place-items:center;background:#eee5ef;border-radius:7px}
#space.lr-space-city-shell .sc-lookbook-card svg{width:100%;height:100%}
#space.lr-space-city-shell .sc-lookbook-card b{font:9px sans-serif;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#space.lr-space-city-shell .sc-lookbook-card small{font:7px sans-serif;color:#a293a3}
#space.lr-space-city-shell .sc-closet-empty{padding:15px;border:1px dashed #dfd0e0;border-radius:9px;font:9px/1.6 sans-serif;color:#a292a4;background:#fffdfa}
#space.lr-space-city-shell .sc-closet-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:14px}
#space.lr-space-city-shell .sc-closet-actions button{font-size:9px;padding:10px 6px}
#space.lr-space-city-shell .sc-closet-actions button:last-child{grid-column:1/-1}
#space.lr-space-city-shell .sc-closet-done{margin-top:9px;padding:13px;font-size:11px}
#space.lr-space-city-shell .sc-profile-preview{width:120px;height:148px;margin:4px auto 12px;border-radius:13px;background:linear-gradient(145deg,#f5ebf4,#e4d5e8);box-shadow:inset 0 0 0 1px #fff,0 4px 12px rgba(97,73,104,.1)}
#space.lr-space-city-shell .sc-profile-preview svg{width:100%;height:100%}
#space.lr-space-city-shell .sc-profile-pick-head{display:flex;justify-content:space-between;align-items:center;margin:11px 0 7px}
#space.lr-space-city-shell .sc-profile-pick-head b{font:600 11px sans-serif;color:#705b76}
#space.lr-space-city-shell .sc-profile-pick-head small{font:8px sans-serif;color:#a18fa2}
#space.lr-space-city-shell .sc-profile-expression-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#space.lr-space-city-shell .sc-profile-pose-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#space.lr-space-city-shell .sc-profile-option{display:flex;align-items:center;gap:7px;padding:8px 7px;border:1px solid #e0d3e0;border-radius:8px;background:#fffdf8;color:#796a7c;text-align:left}
#space.lr-space-city-shell .sc-profile-option span{font-size:17px}
#space.lr-space-city-shell .sc-profile-option b{font:9px sans-serif}
#space.lr-space-city-shell .sc-profile-option.active{border:2px solid #a987ae;background:#f1e6f2;color:#644b6b;box-shadow:0 2px 0 #d5c1d7}
#space.lr-space-city-shell .sc-family-home{display:block;font:9px sans-serif;color:#8c7a90;margin-top:6px}
@media(max-width:390px){#space.lr-space-city-shell .sc-closet-stage{padding-left:9px;padding-right:9px}#space.lr-space-city-shell .sc-closet-mirror{width:142px;height:178px}#space.lr-space-city-shell .sc-clothes-item{gap:6px;padding:6px;min-height:84px}#space.lr-space-city-shell .sc-cloth-thumb{width:39px;height:52px}#space.lr-space-city-shell .sc-profile-expression-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}

@media(max-width:430px){#space.lr-space-city-shell .sc-building-grid{gap:13px 5px;padding:23px 7px}#space.lr-space-city-shell .sc-building{height:130px}#space.lr-space-city-shell .sc-building-art{height:78px}#space.lr-space-city-shell .sc-furniture{height:96px;width:31%;min-width:72px}}
/* TRUE PIXEL character system: grid-aligned rectangular color clusters only. */
#space.lr-space-city-shell .sc-pixel-character{display:block;width:100%;height:100%;overflow:visible;shape-rendering:crispEdges;image-rendering:pixelated;}
#space.lr-space-city-shell .sc-closet-avatar{width:120px;height:168px;}
#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-sprite{width:40px!important;height:56px!important;}
#space.lr-space-city-shell .sc-sprite .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-room-person{width:40px;height:56px;}
#space.lr-space-city-shell .sc-room-person .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-profile-preview{height:168px;}
#space.lr-space-city-shell .sc-profile-preview .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-clothes-item{min-height:100px;}
#space.lr-space-city-shell .sc-cloth-thumb{width:54px;height:76px;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-pixel-character{width:145%;height:145%;max-width:none;image-rendering:pixelated;}
#space.lr-space-city-shell .sc-face-editor{display:grid;gap:9px;grid-column:1/-1;}
#space.lr-space-city-shell .sc-face-feature{padding:9px;border:1px solid #e6d9e6;border-radius:9px;background:#fffdf9;}
#space.lr-space-city-shell .sc-face-feature>b{display:block;margin-bottom:7px;font:600 10px sans-serif;color:#705b76;}
#space.lr-space-city-shell .sc-face-feature>div{display:flex;flex-wrap:wrap;gap:6px;}
#space.lr-space-city-shell .sc-face-feature button{padding:7px 9px;border:1px solid #e0d4e0;border-radius:7px;background:#fff;color:#88768b;font:9px sans-serif;}
#space.lr-space-city-shell .sc-face-feature button.active{border-color:#9674a0;background:#eee3f0;color:#624b6b;box-shadow:0 2px 0 #d4c1d7;}
#space.lr-space-city-shell .sc-face-grid{display:block;}
`;
    st.textContent += `
/* TRUE PIXEL PNG pipeline: all game sprites are raster PNGs, never SVG artwork. */
#space.lr-space-city-shell .sc-pixel-character{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;}
#space.lr-space-city-shell .sc-sprite .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-room-person .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-profile-preview .sc-pixel-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-cloth-thumb{overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-pixel-character{width:100%;height:100%;max-width:none;object-fit:contain;image-rendering:pixelated;}
#space.lr-space-city-shell .sc-furniture-art img,
#space.lr-space-city-shell .sc-pixel-furniture-asset{width:100%;height:100%;max-width:132px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 3px 1px rgba(58,48,54,.12));}
#space.lr-space-city-shell .sc-building-art img,
#space.lr-space-city-shell .sc-building-pixel-asset{width:min(100%,144px);height:92px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 3px 1px rgba(50,42,48,.16));}
/* LIVING PIXEL 2.0 · 4-frame raster sprite animation */
#space.lr-space-city-shell .sc-pixel-animated{position:relative;display:block;width:100%;height:100%;overflow:visible;isolation:isolate;}
#space.lr-space-city-shell .sc-pixel-animated .sc-pixel-frame{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;animation-duration:var(--sc-frame-duration,1.05s);animation-iteration-count:infinite;animation-timing-function:steps(1,end);animation-fill-mode:both;}
#space.lr-space-city-shell .sc-pixel-frame-0{animation-name:scPixelFrame0;}
#space.lr-space-city-shell .sc-pixel-frame-1{animation-name:scPixelFrame1;}
#space.lr-space-city-shell .sc-pixel-frame-2{animation-name:scPixelFrame2;}
#space.lr-space-city-shell .sc-pixel-frame-3{animation-name:scPixelFrame3;}
@keyframes scPixelFrame0{0%,24.99%{opacity:1}25%,100%{opacity:0}}
@keyframes scPixelFrame1{0%,24.99%{opacity:0}25%,49.99%{opacity:1}50%,100%{opacity:0}}
@keyframes scPixelFrame2{0%,49.99%{opacity:0}50%,74.99%{opacity:1}75%,100%{opacity:0}}
@keyframes scPixelFrame3{0%,74.99%{opacity:0}75%,100%{opacity:1}}
#space.lr-space-city-shell .sc-sprite .sc-pixel-animated,#space.lr-space-city-shell .sc-room-person .sc-pixel-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-animated,#space.lr-space-city-shell .sc-profile-preview .sc-pixel-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-pixel-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-sprite{will-change:left,top;}
#space.lr-space-city-shell .sc-room-person{will-change:left,top;}
@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-pixel-animated .sc-pixel-frame{animation:none!important;opacity:0!important}#space.lr-space-city-shell .sc-pixel-animated .sc-pixel-frame-0{opacity:1!important}}
`;
    st.textContent += '\n/* SPACE CITY 2.0 · HIGH DETAIL B-PROPORTION PIXEL WORLD */\n#space.lr-space-city-shell .sc-town-map{\n  position:relative;isolation:isolate;min-height:540px;\n  background-color:#9fbe86!important;\n  background-image:\n    repeating-linear-gradient(0deg,rgba(255,255,255,.045) 0 2px,transparent 2px 16px),\n    repeating-linear-gradient(90deg,rgba(61,100,67,.055) 0 2px,transparent 2px 16px),\n    linear-gradient(90deg,transparent 0 47%,#d9c69a 47% 54%,transparent 54%),\n    linear-gradient(0deg,transparent 0 45%,#d9c69a 45% 53%,transparent 53%),\n    linear-gradient(135deg,#b8d39a,#94b982 55%,#b7cf91);\n  background-size:16px 16px,16px 16px,100% 100%,100% 100%,100% 100%;\n  border:5px solid #607b5e!important;box-shadow:inset 0 0 0 5px #d6e1b9,0 8px 22px rgba(61,84,55,.18)!important;\n}\n#space.lr-space-city-shell .sc-town-map:before{z-index:1;border:3px solid rgba(78,113,75,.36);box-shadow:inset 0 0 0 4px rgba(244,244,208,.24)}\n#space.lr-space-city-shell .sc-map-river{z-index:0;background:repeating-linear-gradient(0deg,#83bfce 0 9px,#8bc9d4 9px 18px)!important;border-left:5px solid #5c9eae!important;border-right:5px solid #5c9eae!important;box-shadow:inset 5px 0 rgba(255,255,255,.22),inset -5px 0 rgba(255,255,255,.22)}\n#space.lr-space-city-shell .sc-road{z-index:1;background:repeating-linear-gradient(90deg,#e9d9b6 0 18px,#e4d0a7 18px 20px)!important;border-color:#b9a47e!important;box-shadow:inset 0 4px #f5e9cb,inset 0 -4px #d1bd96}\n#space.lr-space-city-shell .sc-road-b{background:repeating-linear-gradient(0deg,#e9d9b6 0 18px,#e4d0a7 18px 20px)!important}\n#space.lr-space-city-shell .sc-map-decor{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden}\n#space.lr-space-city-shell .sc-map-decoration{position:absolute;display:block;width:42px;height:50px;transform:translate(-50%,-50%);animation:scDecorFloat 4.8s ease-in-out infinite;animation-delay:var(--sc-decor-delay,0s);filter:drop-shadow(2px 3px 0 rgba(63,75,55,.20))}\n#space.lr-space-city-shell .sc-map-decoration img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}\n#space.lr-space-city-shell .sc-decor-tree{width:45px;height:54px}\n#space.lr-space-city-shell .sc-decor-bench{width:40px;height:46px}\n#space.lr-space-city-shell .sc-decor-flower{width:38px;height:45px}\n#space.lr-space-city-shell .sc-decor-lamp{width:31px;height:48px}\n#space.lr-space-city-shell .sc-map-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;opacity:.7}\n#space.lr-space-city-shell .sc-map-fx:before{content:"";position:absolute;inset:-20%;background-image:radial-gradient(circle,rgba(255,255,255,.55) 0 1px,transparent 2px),radial-gradient(circle,rgba(255,255,255,.32) 0 1px,transparent 2px);background-size:43px 51px,71px 67px;background-position:4px 6px,25px 21px;animation:scAmbientDrift 18s linear infinite}\n#space.lr-space-city-shell .sc-map-fx[data-weather="rain"]:before{background-image:repeating-linear-gradient(105deg,transparent 0 13px,rgba(224,245,249,.48) 14px 15px,transparent 16px 27px);background-size:100% 100%;animation:scRainDrift .8s linear infinite;opacity:.55}\n#space.lr-space-city-shell .sc-map-fx[data-weather="snow"]:before{background-image:radial-gradient(circle,rgba(255,255,255,.9) 0 2px,transparent 3px),radial-gradient(circle,rgba(255,255,255,.7) 0 1px,transparent 2px);background-size:53px 61px,83px 79px;animation:scSnowDrift 8s linear infinite}\n#space.lr-space-city-shell .sc-town-map[data-area="生活街区"]{background-color:#b0c98e!important;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 2px,transparent 2px 16px),linear-gradient(90deg,transparent 0 15%,#ddcba9 15% 22%,transparent 22% 75%,#ddcba9 75% 82%,transparent 82%),linear-gradient(0deg,transparent 0 44%,#ddcba9 44% 51%,transparent 51%),linear-gradient(145deg,#c0d69c,#9cbd88)!important}\n#space.lr-space-city-shell .sc-town-map[data-area="河畔公园"]{background-color:#98c6a0!important;background-image:linear-gradient(90deg,transparent 0 68%,#79b5c4 68% 100%),repeating-linear-gradient(0deg,rgba(255,255,255,.08) 0 2px,transparent 2px 17px),linear-gradient(0deg,transparent 0 38%,#e7d5ad 38% 47%,transparent 47%),linear-gradient(145deg,#b6d39a,#83b78b)!important}\n#space.lr-space-city-shell .sc-town-map[data-area="文创街区"]{background-color:#b6b0c8!important;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 2px,transparent 2px 16px),linear-gradient(90deg,transparent 0 18%,#d9c8b3 18% 25%,transparent 25% 75%,#d9c8b3 75% 82%,transparent 82%),linear-gradient(0deg,transparent 0 46%,#d9c8b3 46% 54%,transparent 54%),linear-gradient(145deg,#c7bfd2,#a2b9b7)!important}\n#space.lr-space-city-shell .sc-building-art{height:100px!important;filter:drop-shadow(3px 5px 0 rgba(58,73,53,.22))!important}\n#space.lr-space-city-shell .sc-building-art img{width:min(100%,128px)!important;height:100px!important;image-rendering:pixelated;object-fit:contain}\n#space.lr-space-city-shell .sc-building b{background:#fff3d9;border:2px solid #786c68;box-shadow:3px 3px 0 #ad9a82;border-radius:2px;padding:4px 6px;font-size:9px}\n#space.lr-space-city-shell .sc-building small{color:#617b5c!important;font-size:8px}\n#space.lr-space-city-shell .sc-sprite{width:52px!important;height:84px!important;transform:translate(-50%,-88%)!important;filter:drop-shadow(2px 3px 0 rgba(55,45,55,.24));}\n#space.lr-space-city-shell .sc-room-person{width:54px!important;height:86px!important;transform:translate(-50%,-88%)!important;}\n#space.lr-space-city-shell .sc-sprite-label{top:calc(100% - 2px);font-size:8px;padding:3px 5px;border:2px solid #7b6c74;background:#fff5d8;box-shadow:2px 2px 0 #b4a18a;z-index:2}\n#space.lr-space-city-shell .sc-pixel-character-high{image-rendering:pixelated;image-rendering:crisp-edges;object-fit:contain}\n#space.lr-space-city-shell .sc-pixel-animated{transform-origin:50% 92%}\n#space.lr-space-city-shell .sc-motion-idle{animation:scCharacterBreathe 2.8s ease-in-out infinite}\n#space.lr-space-city-shell .sc-motion-walk{animation:scCharacterWalk .46s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-run{animation:scCharacterRun .32s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-dance{animation:scCharacterDance .58s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-talk{animation:scCharacterTalk .76s ease-in-out infinite}\n#space.lr-space-city-shell .sc-closet-stage{background:radial-gradient(ellipse at 50% 28%,#fffdf6 0,#f0e3e8 49%,#d9cbdc 100%)!important;border:2px solid #e6d7e7!important}\n#space.lr-space-city-shell .sc-closet-mirror{width:190px!important;height:250px!important;border-radius:96px 96px 14px 14px!important;background:linear-gradient(145deg,#fff8ed,#e9dce8 58%,#c5b2cf)!important}\n#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:218px!important}\n#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-character{width:100%!important;height:100%!important;object-fit:contain}\n#space.lr-space-city-shell .sc-clothes-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}\n#space.lr-space-city-shell .sc-clothes-item{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;min-height:0!important;padding:9px!important;border-radius:13px!important;background:linear-gradient(145deg,#fffdf9,#f7f0f5)!important;gap:6px!important}\n#space.lr-space-city-shell .sc-cloth-thumb{display:grid!important;width:100%!important;height:100px!important;flex:none!important;place-items:center!important;border-radius:10px!important;background:linear-gradient(145deg,#f2eaf2,#fff9f0)!important}\n#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%!important;height:100%!important;display:grid!important;place-items:center!important;overflow:hidden!important}\n#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:pixelated!important;padding:5px;box-sizing:border-box}\n#space.lr-space-city-shell .sc-cloth-name{font:600 11px/1.4 sans-serif!important;text-align:center!important;color:#65566b!important;min-height:30px;display:flex;align-items:center;justify-content:center}\n#space.lr-space-city-shell .sc-cloth-check{position:static!important;display:block;text-align:center;font:9px sans-serif!important;color:#a28ba5!important}\n#space.lr-space-city-shell .sc-clothes-item.active .sc-cloth-check{color:#73537f!important;font-weight:700}\n#space.lr-space-city-shell .sc-lookbook-card>span{width:78px!important;height:96px!important;overflow:hidden!important;background:linear-gradient(145deg,#efe4ef,#fff8ed)!important}\n#space.lr-space-city-shell .sc-lookbook-card .sc-pixel-animated{width:100%;height:100%}\n#space.lr-space-city-shell .sc-lookbook-card .sc-pixel-character{width:100%;height:100%;object-fit:contain}\n@keyframes scDecorFloat{0%,100%{transform:translate(-50%,-50%) translateY(0)}50%{transform:translate(-50%,-50%) translateY(-2px)}}\n@keyframes scAmbientDrift{from{transform:translateY(-2%)}to{transform:translateY(2%)}}\n@keyframes scRainDrift{from{transform:translateY(-12%)}to{transform:translateY(12%)}}\n@keyframes scSnowDrift{from{transform:translate(-1%,-3%)}to{transform:translate(2%,5%)}}\n@keyframes scCharacterBreathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}\n@keyframes scCharacterWalk{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}\n@keyframes scCharacterRun{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2px) rotate(-1deg)}}\n@keyframes scCharacterDance{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-2px) rotate(1deg)}}\n@keyframes scCharacterTalk{0%,100%{transform:translateY(0)}50%{transform:translateY(-.5px)}}\n@media(max-width:430px){#space.lr-space-city-shell .sc-town-map{min-height:560px}#space.lr-space-city-shell .sc-sprite{width:48px!important;height:78px!important}#space.lr-space-city-shell .sc-room-person{width:50px!important;height:82px!important}#space.lr-space-city-shell .sc-closet-mirror{width:172px!important;height:230px!important}#space.lr-space-city-shell .sc-closet-avatar{width:136px!important;height:202px!important}#space.lr-space-city-shell .sc-cloth-thumb{height:92px!important}}\n@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-map-decoration,#space.lr-space-city-shell .sc-map-fx:before,#space.lr-space-city-shell .sc-pixel-animated,#space.lr-space-city-shell .sc-motion-idle,#space.lr-space-city-shell .sc-motion-walk,#space.lr-space-city-shell .sc-motion-run,#space.lr-space-city-shell .sc-motion-dance,#space.lr-space-city-shell .sc-motion-talk{animation:none!important}}\n';
    // The complete SPACE CITY stylesheet is already assembled above.

    st.textContent += `
/* SPACE CITY 2.3 · MAP GRID REPAIR / HIGH DETAIL AVATAR / WARDROBE / FURNITURE */
#space.lr-space-city-shell .sc-town-map{height:auto!important;max-height:none!important;min-height:560px!important;overflow:hidden!important;isolation:isolate}
#space.lr-space-city-shell .sc-map-fx{z-index:2!important;opacity:.42!important}
#space.lr-space-city-shell .sc-map-decor{z-index:2!important}
#space.lr-space-city-shell .sc-building-grid{position:absolute!important;inset:0!important;display:block!important;overflow:visible!important;z-index:3!important;pointer-events:none}
#space.lr-space-city-shell .sc-building-wrap{position:absolute!important;width:27%!important;max-width:142px!important;min-width:70px!important;height:128px!important;min-height:128px!important;transform:translate(-50%,-50%)!important;z-index:3!important;pointer-events:none}
#space.lr-space-city-shell .sc-building-wrap .sc-building{width:100%!important;height:128px!important;min-height:128px!important;padding:3px 3px 6px!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;flex-direction:column!important;gap:3px!important;pointer-events:auto!important}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art{height:91px!important;width:100%!important;display:grid!important;place-items:center!important}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:100%!important;height:91px!important;object-fit:contain!important;image-rendering:pixelated!important}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{max-width:100%!important;min-height:21px;display:flex;align-items:center;justify-content:center;line-height:1.25;padding:3px 4px!important;font-size:8px!important;white-space:normal}
#space.lr-space-city-shell .sc-building-wrap .sc-building small{font-size:7px!important;line-height:1.1}
#space.lr-space-city-shell .sc-building-delete{z-index:15!important;pointer-events:auto!important}
#space.lr-space-city-shell .sc-sprite{z-index:6!important;width:56px!important;height:84px!important;overflow:visible!important;transform:translate(-50%,-88%)!important}
#space.lr-space-city-shell .sc-room-person{z-index:6!important;width:56px!important;height:84px!important;overflow:visible!important;transform:translate(-50%,-88%)!important}
#space.lr-space-city-shell .sc-pixel-animated{position:relative!important;display:block!important;width:100%!important;height:100%!important;overflow:visible!important;isolation:isolate}
#space.lr-space-city-shell .sc-pixel-frame{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:pixelated!important;max-width:none!important;max-height:none!important}
#space.lr-space-city-shell .sc-closet-mirror{width:178px!important;height:258px!important}
#space.lr-space-city-shell .sc-closet-avatar{width:142px!important;height:216px!important;overflow:visible!important}
#space.lr-space-city-shell .sc-profile-preview{height:190px!important;overflow:visible!important}
#space.lr-space-city-shell .sc-cloth-thumb{height:112px!important;width:100%!important;overflow:hidden!important}
#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:pixelated!important;padding:2px!important}
#space.lr-space-city-shell .sc-furniture{width:28%!important;min-width:76px!important;max-width:138px!important;height:126px!important;min-height:126px!important;padding:2px!important;border:0!important;background:transparent!important;box-shadow:none!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-end!important;gap:2px!important}
#space.lr-space-city-shell .sc-furniture-art{display:grid!important;place-items:center!important;width:100%!important;height:102px!important;background:transparent!important}
#space.lr-space-city-shell .sc-furniture-art img{width:100%!important;height:102px!important;max-width:none!important;object-fit:contain!important;image-rendering:pixelated!important;filter:drop-shadow(2px 3px 0 rgba(65,50,58,.20))}
#space.lr-space-city-shell .sc-furniture-label{display:inline-block!important;background:#fff4dd!important;border:2px solid #806d79!important;box-shadow:2px 2px 0 #b19b91!important;color:#625260!important;font:8px/1.25 sans-serif!important;padding:2px 5px!important;white-space:nowrap}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-building-wrap{width:28%!important;min-width:70px!important;height:120px!important;min-height:120px!important}
 #space.lr-space-city-shell .sc-building-wrap .sc-building{height:120px!important;min-height:120px!important}
 #space.lr-space-city-shell .sc-building-wrap .sc-building-art{height:83px!important}
 #space.lr-space-city-shell .sc-building-wrap .sc-building-art img{height:83px!important}
 #space.lr-space-city-shell .sc-sprite{width:52px!important;height:78px!important}
 #space.lr-space-city-shell .sc-room-person{width:52px!important;height:78px!important}
 #space.lr-space-city-shell .sc-closet-mirror{width:164px!important;height:242px!important}
 #space.lr-space-city-shell .sc-closet-avatar{width:132px!important;height:198px!important}
 #space.lr-space-city-shell .sc-furniture{width:29%!important;min-width:72px!important;height:112px!important;min-height:112px!important}
 #space.lr-space-city-shell .sc-furniture-art,#space.lr-space-city-shell .sc-furniture-art img{height:88px!important}
}

`;
    st.textContent += `
/* SPACE CITY 2.2 · PIXEL ROOM BACKDROPS / SPRITE GAP FIX / STORE MANAGEMENT */
#space.lr-space-city-shell .sc-building-grid{display:block!important;position:absolute!important;inset:0!important;padding:0!important;z-index:3!important;overflow:visible!important;pointer-events:none;}
#space.lr-space-city-shell .sc-building-wrap{position:absolute!important;z-index:3;transform:translate(-50%,-50%);width:25%;max-width:142px;min-width:78px;min-height:132px;pointer-events:none;}
#space.lr-space-city-shell .sc-building-wrap .sc-building{position:relative!important;left:auto!important;top:auto!important;transform:none!important;width:100%!important;max-width:none!important;min-width:0!important;height:132px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-end!important;gap:4px;padding:4px 3px 7px!important;pointer-events:auto!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building:active{transform:translateY(2px)!important}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art{height:94px!important;width:100%!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:min(100%,132px)!important;height:94px!important;object-fit:contain!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;z-index:12!important;top:-4px!important;right:-3px!important;width:26px!important;height:26px!important;min-width:26px!important;min-height:26px!important;padding:0!important;border:2px solid #fff8e9!important;border-radius:50%!important;background:#ba6c78!important;color:#fff!important;font:700 17px/20px sans-serif!important;box-shadow:2px 2px 0 rgba(79,55,62,.26)!important;pointer-events:auto!important;touch-action:manipulation!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{max-width:100%;}
#space.lr-space-city-shell .sc-sprite{width:60px!important;height:90px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-room-person{width:60px!important;height:90px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-pixel-animated{overflow:visible!important;line-height:0!important;}
#space.lr-space-city-shell .sc-pixel-frame{display:block!important;max-width:none!important;max-height:none!important;object-fit:fill!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-sprite .sc-pixel-animated,#space.lr-space-city-shell .sc-room-person .sc-pixel-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:158px!important;height:237px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-animated{width:100%!important;height:100%!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview{height:190px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-pixel-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-resident-avatar .sc-pixel-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:112px!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{image-rendering:pixelated!important;}
/* Individual room architecture: distinct walls, windows and floors per store type. */
#space.lr-space-city-shell .sc-room{background:#d9c6d4!important;}
#space.lr-space-city-shell .sc-room:before{background:repeating-linear-gradient(90deg,rgba(255,255,255,.09) 0 18px,transparent 18px 36px)!important;}
#space.lr-space-city-shell .sc-room:after{height:16%!important;background:repeating-linear-gradient(90deg,#987b73 0 30px,#b39283 30px 34px)!important;border-top:5px solid #755e61!important;}
#space.lr-space-city-shell .sc-room[data-building-type="bakery"]{background:linear-gradient(#f4dfcd 0 58%,#b77d66 58%)!important;border-color:#98634e!important;}
#space.lr-space-city-shell .sc-room[data-building-type="bakery"]:before{background:repeating-linear-gradient(90deg,rgba(255,249,224,.24) 0 22px,transparent 22px 44px)!important;}
#space.lr-space-city-shell .sc-room[data-building-type="bakery"]:after{background:repeating-linear-gradient(90deg,#a86d57 0 28px,#c28c72 28px 32px)!important;border-color:#855441!important;}
#space.lr-space-city-shell .sc-room[data-building-type="bakery"] .sc-room-window{background:linear-gradient(#f7d6a5 0 55%,#d89b72 56%)!important;border-color:#fff0d9!important;}
#space.lr-space-city-shell .sc-room[data-building-type="library"]{background:linear-gradient(#c9d4c2 0 58%,#8b9b80 58%)!important;border-color:#637b67!important;}
#space.lr-space-city-shell .sc-room[data-building-type="library"]:before{background:repeating-linear-gradient(90deg,rgba(255,255,255,.10) 0 30px,transparent 30px 60px)!important;}
#space.lr-space-city-shell .sc-room[data-building-type="library"]:after{background:repeating-linear-gradient(90deg,#7f806d 0 29px,#a6a58b 29px 33px)!important;border-color:#596953!important;}
#space.lr-space-city-shell .sc-room[data-building-type="library"] .sc-room-window{background:linear-gradient(#9cc8d2 0 54%,#a7bd91 55%)!important;border-color:#eee6ce!important;}
#space.lr-space-city-shell .sc-room[data-building-type="flower"]{background:linear-gradient(#f4e0e5 0 58%,#9eaa7d 58%)!important;border-color:#bd8ea2!important;}
#space.lr-space-city-shell .sc-room[data-building-type="flower"]:before{background:radial-gradient(circle,#f5b6c9 0 2px,transparent 3px),radial-gradient(circle,#f4d98b 0 2px,transparent 3px)!important;background-size:43px 39px,61px 53px!important;}
#space.lr-space-city-shell .sc-room[data-building-type="flower"]:after{background:repeating-linear-gradient(90deg,#8f9d70 0 28px,#b3bd8b 28px 32px)!important;border-color:#7b8a64!important;}
#space.lr-space-city-shell .sc-room[data-building-type="flower"] .sc-room-window{background:linear-gradient(#d9e6e5 0 55%,#a6c89d 56%)!important;border-color:#fff0e7!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cafe"]{background:linear-gradient(#e8d9c7 0 58%,#967b69 58%)!important;border-color:#76584e!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cafe"]:after{background:repeating-linear-gradient(90deg,#896d5f 0 28px,#b18e76 28px 32px)!important;border-color:#694f48!important;}
#space.lr-space-city-shell .sc-room[data-building-type="teahouse"]{background:linear-gradient(#d9ddc4 0 58%,#9e886d 58%)!important;border-color:#84735d!important;}
#space.lr-space-city-shell .sc-room[data-building-type="teahouse"]:after{background:repeating-linear-gradient(90deg,#a58b6a 0 28px,#c6ac87 28px 32px)!important;border-color:#7f6a55!important;}
#space.lr-space-city-shell .sc-room[data-building-type="pier"]{background:linear-gradient(#b9d4d8 0 58%,#8b9da0 58%)!important;border-color:#64858b!important;}
#space.lr-space-city-shell .sc-room[data-building-type="pier"]:after{background:repeating-linear-gradient(90deg,#78959a 0 28px,#a8bdba 28px 32px)!important;border-color:#5c7b82!important;}
#space.lr-space-city-shell .sc-room[data-building-type="plaza"]{background:linear-gradient(#e6e0ca 0 58%,#b6a47e 58%)!important;border-color:#96815f!important;}
#space.lr-space-city-shell .sc-room[data-building-type="plaza"]:after{background:repeating-linear-gradient(90deg,#b39c73 0 28px,#d3bd8d 28px 32px)!important;border-color:#927c5b!important;}
#space.lr-space-city-shell .sc-room[data-building-type="boutique"]{background:linear-gradient(#ead6e3 0 58%,#aa8299 58%)!important;border-color:#9c7792!important;}
#space.lr-space-city-shell .sc-room[data-building-type="boutique"]:after{background:repeating-linear-gradient(90deg,#967187 0 28px,#c49ab0 28px 32px)!important;border-color:#805d7a!important;}
#space.lr-space-city-shell .sc-room[data-building-type="gallery"]{background:linear-gradient(#ece6dc 0 58%,#a99a85 58%)!important;border-color:#82766f!important;}
#space.lr-space-city-shell .sc-room[data-building-type="gallery"]:after{background:repeating-linear-gradient(90deg,#9b8a77 0 28px,#c1b39d 28px 32px)!important;border-color:#756961!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cinema"]{background:linear-gradient(#657085 0 58%,#473d54 58%)!important;border-color:#4f485f!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cinema"]:before{background:repeating-linear-gradient(90deg,rgba(255,255,255,.045) 0 28px,transparent 28px 56px)!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cinema"]:after{background:repeating-linear-gradient(90deg,#493e55 0 28px,#65516a 28px 32px)!important;border-color:#3c3449!important;}
#space.lr-space-city-shell .sc-room[data-building-type="cinema"] .sc-room-window{background:linear-gradient(#8b9cb4 0 55%,#657d8d 56%)!important;}
#space.lr-space-city-shell .sc-room[data-building-type="school"]{background:linear-gradient(#d5e2df 0 58%,#8d9d8d 58%)!important;border-color:#6f8d8a!important;}
#space.lr-space-city-shell .sc-room[data-building-type="school"]:after{background:repeating-linear-gradient(90deg,#7e938b 0 28px,#a9b8a7 28px 32px)!important;border-color:#607d77!important;}
#space.lr-space-city-shell .sc-room[data-building-type="shop"]{background:linear-gradient(#d9e5e0 0 58%,#9a9b83 58%)!important;border-color:#718b82!important;}
#space.lr-space-city-shell .sc-room[data-building-type="shop"]:after{background:repeating-linear-gradient(90deg,#8e8d76 0 28px,#b3aa8d 28px 32px)!important;border-color:#6e796f!important;}
#space.lr-space-city-shell .sc-room[data-building-type="park"]{background:linear-gradient(#c4d9b1 0 58%,#8ba978 58%)!important;border-color:#688866!important;}
#space.lr-space-city-shell .sc-room[data-building-type="park"]:after{background:repeating-linear-gradient(90deg,#7c9a6c 0 28px,#a9c18b 28px 32px)!important;border-color:#607d59!important;}
#space.lr-space-city-shell .sc-room[data-building-type="studio"]{background:linear-gradient(#d9c6d4 0 58%,#9a8278 58%)!important;border-color:#786981!important;}
/* Furniture cards now read as individual pixel props rather than identical buttons. */
#space.lr-space-city-shell .sc-furniture{width:30%;min-width:78px;max-width:150px;height:105px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;border:0;background:transparent!important;padding:2px;box-shadow:none!important;}
#space.lr-space-city-shell .sc-furniture-art{display:grid;place-items:center;width:100%;height:78px;filter:drop-shadow(2px 3px 0 rgba(64,52,54,.25));}
#space.lr-space-city-shell .sc-furniture-art img{width:100%!important;height:100%!important;max-width:100px!important;object-fit:contain!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-furniture-label{display:block;background:#fff4dc;border:2px solid #786b70;padding:2px 4px;box-shadow:2px 2px 0 rgba(89,69,65,.25);font:8px ui-monospace,monospace;color:#5e4e59;white-space:nowrap;}
/* Store interiors use unique pixel-art backdrops generated per shop; hide legacy shared room layers. */
#space.lr-space-city-shell .sc-room{background-repeat:no-repeat!important;background-size:100% 100%!important;background-position:center!important;image-rendering:pixelated!important;border:4px solid #5d5363!important;box-shadow:inset 0 0 0 4px rgba(255,245,220,.48),0 8px 22px rgba(63,53,64,.14)!important;}
#space.lr-space-city-shell .sc-room:before,#space.lr-space-city-shell .sc-room:after,#space.lr-space-city-shell .sc-room-window,#space.lr-space-city-shell .sc-room-door{display:none!important;}
#space.lr-space-city-shell .sc-room-furniture{z-index:3!important;}
#space.lr-space-city-shell .sc-furniture{min-width:0!important;min-height:0!important;}
#space.lr-space-city-shell .sc-furniture:focus-visible{outline:3px solid #e3b778;outline-offset:2px;}
#space.lr-space-city-shell .sc-building-delete{font-size:0!important;}
#space.lr-space-city-shell .sc-building-delete:before{content:'×';font:700 20px/22px sans-serif;color:#fff;}
#space.lr-space-city-shell .sc-building-delete{width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;top:0!important;right:0!important;}
@media(max-width:430px){#space.lr-space-city-shell .sc-building-wrap{width:28%;min-width:70px;min-height:120px}#space.lr-space-city-shell .sc-building-wrap .sc-building{height:120px!important}#space.lr-space-city-shell .sc-building-wrap .sc-building-art{height:83px!important}#space.lr-space-city-shell .sc-building-delete{top:-2px!important;right:-2px!important}#space.lr-space-city-shell .sc-sprite{width:54px!important;height:81px!important}#space.lr-space-city-shell .sc-room-person{width:54px!important;height:81px!important}#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:222px!important}}
@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-map-decoration,#space.lr-space-city-shell .sc-map-fx:before,#space.lr-space-city-shell .sc-pixel-animated .sc-pixel-frame{animation:none!important}}
`;
    st.textContent += `
/* SPACE CITY 2.3 · NO-OVERLAP MAP + PROPORTION SAFE LAYERS */
#space.lr-space-city-shell #scBuildings.sc-building-grid{
  position:absolute!important;inset:10px 8px!important;display:grid!important;
  grid-template-columns:repeat(3,minmax(0,1fr))!important;
  grid-auto-rows:148px!important;align-content:space-evenly!important;
  justify-items:center!important;align-items:center!important;
  gap:12px 7px!important;padding:8px 4px!important;box-sizing:border-box!important;
  overflow:visible!important;z-index:3!important;pointer-events:none!important;
}
#space.lr-space-city-shell .sc-building-wrap{
  position:relative!important;left:auto!important;top:auto!important;transform:none!important;
  width:100%!important;min-width:0!important;max-width:180px!important;
  height:140px!important;min-height:140px!important;margin:0!important;
  justify-self:center!important;pointer-events:none!important;z-index:3!important;
}
#space.lr-space-city-shell .sc-building-wrap .sc-building{
  position:relative!important;inset:auto!important;transform:none!important;
  display:flex!important;flex-direction:column!important;align-items:center!important;
  justify-content:flex-end!important;gap:3px!important;width:100%!important;
  height:140px!important;min-height:140px!important;max-width:180px!important;
  padding:3px 3px 5px!important;box-sizing:border-box!important;
  pointer-events:auto!important;background:transparent!important;
}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art{width:100%!important;height:100px!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:100%!important;height:100px!important;max-width:144px!important;object-fit:contain!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{display:flex!important;align-items:center!important;justify-content:center!important;max-width:100%!important;min-height:24px!important;padding:3px 5px!important;font-size:9px!important;line-height:1.2!important;white-space:normal!important;text-align:center!important;overflow-wrap:anywhere!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building small{font-size:8px!important;line-height:1.1!important;}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;top:0!important;right:2px!important;z-index:20!important;}
#space.lr-space-city-shell .sc-pixel-character-high{display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:222px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview{height:222px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:112px!important;object-fit:contain!important;image-rendering:pixelated!important;}
#space.lr-space-city-shell .sc-furniture-art img{image-rendering:pixelated!important;object-fit:contain!important;}
@media(max-width:430px){
 #space.lr-space-city-shell #scBuildings.sc-building-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-auto-rows:136px!important;gap:10px 3px!important;inset:8px 4px!important;padding:5px 2px!important;}
 #space.lr-space-city-shell .sc-building-wrap,#space.lr-space-city-shell .sc-building-wrap .sc-building{height:132px!important;min-height:132px!important;}
 #space.lr-space-city-shell .sc-building-wrap .sc-building-art,#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{height:92px!important;}
 #space.lr-space-city-shell .sc-building-wrap .sc-building b{font-size:8px!important;padding:2px 3px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:140px!important;height:210px!important;}
 #space.lr-space-city-shell .sc-profile-preview{height:210px!important;}
}
@media(max-width:430px){
 #space.lr-space-city-shell #scBuildings.sc-building-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-auto-rows:136px!important;gap:10px 3px!important;inset:8px 4px 98px!important;padding:5px 2px!important;}
 #space.lr-space-city-shell .sc-building-wrap,#space.lr-space-city-shell .sc-building-wrap .sc-building{height:132px!important;min-height:132px!important;}
 #space.lr-space-city-shell .sc-building-wrap .sc-building-art,#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{height:92px!important;}
 #space.lr-space-city-shell .sc-building-wrap .sc-building b{font-size:8px!important;padding:2px 3px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:140px!important;height:210px!important;}
 #space.lr-space-city-shell .sc-profile-preview{height:210px!important;}
}
/* SPACE CITY 2.3: hard override of legacy scattered building positions */
#space.lr-space-city-shell #scBuildings.sc-building-grid{display:grid!important;position:absolute!important;inset:10px 8px 98px!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;align-content:start!important;justify-items:center!important;align-items:center!important;overflow:visible!important;pointer-events:none!important;}
#space.lr-space-city-shell .sc-building-wrap{position:relative!important;left:auto!important;top:auto!important;transform:none!important;width:100%!important;max-width:180px!important;min-width:0!important;height:136px!important;min-height:136px!important;margin:0!important;pointer-events:none!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building{position:relative!important;left:auto!important;top:auto!important;transform:none!important;width:100%!important;height:136px!important;min-height:136px!important;max-width:none!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-end!important;pointer-events:auto!important;}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;right:0!important;top:0!important;z-index:40!important;pointer-events:auto!important;}
#space.lr-space-city-shell .sc-sprite{z-index:9!important;}
#space.lr-space-city-shell .sc-pixel-character-high{image-rendering:pixelated!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{image-rendering:pixelated!important;object-fit:contain!important;}
`;
    st.textContent += `
/* CHARACTER ATELIER V4 — richer try-on cards and larger full-body fitting mirror */
#space.lr-space-city-shell .sc-closet-stage{
  padding:16px 15px 13px!important;
  margin:3px 0 18px!important;
  border:1px solid rgba(170,139,176,.58)!important;
  border-radius:20px!important;
  background:
    radial-gradient(ellipse at 50% 24%,rgba(255,255,255,.98) 0,rgba(255,250,247,.86) 27%,transparent 58%),
    radial-gradient(ellipse at 50% 100%,rgba(184,157,194,.28),transparent 58%),
    linear-gradient(145deg,#f8f1f7,#e8ddec 53%,#d9c9df)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 12px 28px rgba(91,68,99,.13)!important;
}
#space.lr-space-city-shell .sc-closet-stage:after{
  content:"";position:absolute;left:12%;right:12%;top:42px;height:1px;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent);
  pointer-events:none;
}
#space.lr-space-city-shell .sc-closet-stage-top{font-size:8px!important;letter-spacing:1.6px!important;color:#806b88!important}
#space.lr-space-city-shell .sc-closet-live{padding:4px 7px;border:1px solid rgba(129,151,124,.35);border-radius:20px;background:rgba(242,249,237,.72);font-size:7px!important}
#space.lr-space-city-shell .sc-closet-mirror{
  width:min(214px,72vw)!important;height:274px!important;margin:13px auto 12px!important;
  border:9px solid #fbf5f0!important;border-radius:108px 108px 16px 16px!important;
  background:
    radial-gradient(ellipse at 50% 28%,rgba(255,255,255,.95),rgba(242,231,245,.84) 44%,rgba(218,202,224,.94) 100%)!important;
  box-shadow:inset 0 0 0 2px #b59bb9,inset 0 8px 16px rgba(255,255,255,.7),0 6px 0 #b49bb6,0 14px 24px rgba(79,58,84,.16)!important;
}
#space.lr-space-city-shell .sc-closet-mirror-glow{
  inset:10px!important;border-radius:90px 90px 7px 7px!important;
  background:linear-gradient(125deg,rgba(255,255,255,.78),rgba(255,255,255,.14) 37%,transparent 66%)!important;
}
#space.lr-space-city-shell .sc-closet-avatar{
  width:154px!important;height:232px!important;
  filter:drop-shadow(0 8px 4px rgba(68,53,72,.20))!important;
}
#space.lr-space-city-shell .sc-closet-avatar .sc-pixel-animated,
#space.lr-space-city-shell .sc-closet-avatar img{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:pixelated!important}
#space.lr-space-city-shell .sc-closet-plinth{bottom:-7px!important;width:142px!important;height:11px!important;background:rgba(93,72,100,.22)!important}
#space.lr-space-city-shell .sc-closet-caption{padding-top:11px!important;border-color:rgba(139,112,145,.25)!important}
#space.lr-space-city-shell .sc-closet-caption b{font-size:13px!important;color:#5f4b67!important}
#space.lr-space-city-shell .sc-closet-section{
  border:1px solid rgba(215,198,219,.82)!important;border-radius:16px!important;
  background:linear-gradient(155deg,rgba(255,255,255,.96),rgba(250,245,247,.96))!important;
  box-shadow:0 5px 16px rgba(89,68,96,.055)!important;
}
#space.lr-space-city-shell .sc-clothes-grid{gap:9px!important}
#space.lr-space-city-shell .sc-clothes-item{
  min-height:144px!important;display:grid!important;
  grid-template-columns:76px minmax(0,1fr)!important;
  grid-template-rows:1fr auto!important;column-gap:9px!important;row-gap:4px!important;
  align-items:center!important;padding:8px!important;border-radius:13px!important;
  background:linear-gradient(150deg,#fff,#fbf7f5)!important;
  box-shadow:0 3px 9px rgba(89,68,96,.055)!important;overflow:hidden!important;
}
#space.lr-space-city-shell .sc-clothes-item.active{
  border:1.5px solid #a987ae!important;
  background:linear-gradient(145deg,#fbf2fb,#f0e5f2)!important;
  box-shadow:inset 0 0 0 1px rgba(169,135,174,.15),0 4px 10px rgba(120,91,130,.11)!important;
}
#space.lr-space-city-shell .sc-cloth-thumb{
  grid-column:1;grid-row:1 / span 2!important;
  width:76px!important;height:116px!important;display:grid!important;place-items:center!important;
  border:1px solid #e6dce8!important;border-radius:11px!important;overflow:hidden!important;
  background:
    radial-gradient(ellipse at 50% 38%,rgba(255,255,255,.98),rgba(243,235,246,.9) 68%,rgba(229,218,233,.78))!important;
}
#space.lr-space-city-shell .sc-cloth-fit-preview{width:100%;height:100%;display:grid;place-items:center;overflow:hidden}
#space.lr-space-city-shell .sc-cloth-fit-preview img{
  display:block;width:100%!important;height:100%!important;object-fit:contain!important;
  image-rendering:pixelated!important;filter:drop-shadow(0 2px 2px rgba(73,57,78,.13));
}
#space.lr-space-city-shell .sc-cloth-name{
  grid-column:2;grid-row:1;align-self:end;padding:0 1px 5px!important;
  font:600 10px/1.45 sans-serif!important;color:#68556f!important;min-width:0!important;
  overflow-wrap:anywhere!important;
}
#space.lr-space-city-shell .sc-cloth-check{
  grid-column:2;grid-row:2;position:static!important;justify-self:start;
  min-width:48px;padding:4px 7px!important;border:1px solid #eadfea;border-radius:20px;
  background:rgba(255,255,255,.8);font:8px/1.2 sans-serif!important;color:#927b98!important;
}
#space.lr-space-city-shell .sc-clothes-item.active .sc-cloth-check{
  border-color:#d8c2dc;background:#eadced;color:#76567e!important;
}
#space.lr-space-city-shell .sc-closet-picked{
  border-radius:10px!important;background:linear-gradient(90deg,#f7f0f7,#fffaf7)!important;
  padding:8px 10px!important;
}
#space.lr-space-city-shell .sc-closet-categories button{border-radius:11px!important;min-height:55px!important}
#space.lr-space-city-shell .sc-closet-categories button.active{
  background:linear-gradient(145deg,#9c81a5,#7f698a)!important;border-color:#7b6286!important;
  box-shadow:0 3px 0 #cbb7d0!important;color:#fff!important;
}
#space.lr-space-city-shell .sc-closet-categories button.active i{color:#fff!important}
#space.lr-space-city-shell .sc-face-feature{
  border:1px solid #ece2ed!important;border-radius:12px!important;background:#fff!important;
  padding:10px!important;margin-bottom:8px!important;
}
#space.lr-space-city-shell .sc-face-feature b{font:600 11px sans-serif!important;color:#69546f!important}
#space.lr-space-city-shell .sc-face-feature button{
  border-radius:18px!important;border:1px solid #e5d9e7!important;background:#fbf8fb!important;
  padding:6px 10px!important;min-height:31px!important;
}
#space.lr-space-city-shell .sc-face-feature button.active{
  background:#eadced!important;border-color:#b99cbe!important;color:#705579!important;
}
@media(max-width:380px){
  #space.lr-space-city-shell .sc-closet-mirror{width:190px!important;height:248px!important}
  #space.lr-space-city-shell .sc-closet-avatar{width:138px!important;height:210px!important}
  #space.lr-space-city-shell .sc-clothes-item{grid-template-columns:66px minmax(0,1fr)!important;min-height:132px!important;padding:6px!important;column-gap:7px!important}
  #space.lr-space-city-shell .sc-cloth-thumb{width:66px!important;height:104px!important}
  #space.lr-space-city-shell .sc-cloth-name{font-size:9px!important}
}
`;
    document.head.appendChild(st);
  }
  function normalizeLivingData(){
    if(!world)return;
    world.settings=world.settings||{};
    world.settings.livingEngineVersion=2;
    (world.residents||[]).forEach(r=>{
      if(!r.motion||typeof r.motion!=='object')r.motion={};
      const m=r.motion;
      m.action=ANIMATED_POSES.has(m.action)?m.action:(ANIMATED_POSES.has(r.pose)?r.pose:'idle');
      m.facing=['down','up','left','right'].includes(m.facing)?m.facing:'down';
      m.path=Array.isArray(m.path)?m.path.filter(p=>Number.isFinite(Number(p?.x))&&Number.isFinite(Number(p?.y))).slice(0,80):[];
      m.pathIndex=clamp(m.pathIndex||0,0,m.path.length);
      m.targetBuildingId=typeof m.targetBuildingId==='string'?m.targetBuildingId:'';
      m.targetStatus=typeof m.targetStatus==='string'?m.targetStatus:'';
      m.targetAction=ANIMATED_POSES.has(m.targetAction)?m.targetAction:'';
      m.scheduleKey=typeof m.scheduleKey==='string'?m.scheduleKey:'';
      m.targetExpression=typeof m.targetExpression==='string'?m.targetExpression:'';
      m.activityUntil=Number(m.activityUntil)||0;
      m.nextAmbientAt=Number(m.nextAmbientAt)||0;
      m.socialCooldownUntil=Number(m.socialCooldownUntil)||0;
      m.partnerId=typeof m.partnerId==='string'?m.partnerId:'';
      m.roomPath=Array.isArray(m.roomPath)?m.roomPath.filter(p=>Number.isFinite(Number(p?.x))&&Number.isFinite(Number(p?.y))).slice(0,80):[];
      m.roomPathIndex=clamp(m.roomPathIndex||0,0,m.roomPath.length);
      m.roomTargetAction=ANIMATED_POSES.has(m.roomTargetAction)?m.roomTargetAction:'';
      m.roomTargetStatus=typeof m.roomTargetStatus==='string'?m.roomTargetStatus:'';
      m.roomTargetFurniture=typeof m.roomTargetFurniture==='string'?m.roomTargetFurniture:'';
      m.occupiedFurniture=typeof m.occupiedFurniture==='string'?m.occupiedFurniture:'';
      const oldNeeds=m.needs&&typeof m.needs==='object'?m.needs:{};
      m.needs={energy:clamp(oldNeeds.energy??58,0,100),social:clamp(oldNeeds.social??42,0,100),fun:clamp(oldNeeds.fun??38,0,100),comfort:clamp(oldNeeds.comfort??46,0,100)};
      m.needsUpdatedAt=Number(m.needsUpdatedAt)||Number(world.worldNow)||now();
      if(m.roomPath.length&&m.roomPathIndex>=m.roomPath.length){m.roomPath=[];m.roomPathIndex=0;m.roomTargetAction='';m.roomTargetFurniture=''}
      if(m.path.length&&m.pathIndex>=m.path.length){m.path=[];m.pathIndex=0;m.targetBuildingId=''}
      if(!r.position||!Number.isFinite(Number(r.position.x))||!Number.isFinite(Number(r.position.y)))r.position={x:50,y:60};
      r.position={x:clamp(r.position.x,5,95),y:clamp(r.position.y,8,90)};
    });
  }
  function normalizePixelLooks(){
    if(!world)return;
    const hairStyles=['hair-short','hair-pixie','hair-bob','hair-long','hair-wave','hair-curl','hair-sidepart','hair-middle','hair-ponytail','hair-lowponytail','hair-twin','hair-bun','hair-halfup','hair-braid','hair-frenchbraid','hair-wolf','hair-mullet','hair-curtain','hair-layered','hair-butterfly','hair-sidebraid','hair-bubble','hair-spacebun','hair-lowtwintail','hair-frenchcrop'];
    const hairColors=['#493d4c','#5b473b','#3a4652','#80624e','#6b4a5a','#a16e48','#34323e','#9a7560'];
    const tops=['#c4a4d3','#9eb9cf','#c5a58f','#b4c49f','#d5a5b0','#d0b776','#8c9daf','#c7b7a0'];
    const normalizeWearMode=(look)=>{
      if(!look||typeof look!=='object')return look;
      const hasDress=/^dress-/.test(String(look.dress||''));
      const bottomId=String(look.bottom||'');
      if(look.lowerWearMode!=='dress'&&look.lowerWearMode!=='bottom'){
        look.lowerWearMode=hasDress&&(!bottomId||bottomId==='bottom-pants')?'dress':'bottom';
      }
      if(look.lowerWearMode==='dress'&&!hasDress)look.lowerWearMode='bottom';
      if(look.lowerWearMode==='dress')look.top='';
      else if(hasDress)look.dress='';
      return look;
    };
    (world.residents||[]).forEach(r=>{
      r.outfit={...clone(DEFAULT_OUTFIT),...(r.outfit||{})};
      normalizeAccessoryLayers(r.outfit);
      if(r.wardrobe){
        if(r.wardrobe.dayOutfit){r.wardrobe.dayOutfit={...clone(r.outfit),...r.wardrobe.dayOutfit};normalizeAccessoryLayers(r.wardrobe.dayOutfit);normalizeWearMode(r.wardrobe.dayOutfit);}
        if(r.wardrobe.sleepOutfit){r.wardrobe.sleepOutfit={...clone(r.outfit),...r.wardrobe.sleepOutfit};normalizeAccessoryLayers(r.wardrobe.sleepOutfit);normalizeWearMode(r.wardrobe.sleepOutfit);}
        if(Array.isArray(r.wardrobe.presets))r.wardrobe.presets.forEach(p=>{if(p?.outfit){normalizeAccessoryLayers(p.outfit);normalizeWearMode(p.outfit);}});
      }
      if(r._pixelLookVersion>=4)return;
      const seed=[...(String(r.name||'')+'|'+String(r.id||''))].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,17);
      const isDefaultHair=r.outfit.hair==='hair-wave'&&r.outfit.hairColor==='#493d4c';
      const isDefaultTop=r.outfit.topColor==='#c4a4d3';
      if(isDefaultHair){r.outfit.hair=hairStyles[seed%hairStyles.length];r.outfit.hairColor=hairColors[(seed+2)%hairColors.length];}
      if(isDefaultTop)r.outfit.topColor=tops[(seed+3)%tops.length];
      if(!r.outfit.faceShape)r.outfit.faceShape=['oval','round','soft-square'][seed%3];
      if(!r.outfit.eyeShape)r.outfit.eyeShape=['almond','round','narrow','down'][seed%4];
      if(!r.outfit.browShape)r.outfit.browShape=['soft','straight','arched'][seed%3];
      if(!r.outfit.bodyShape)r.outfit.bodyShape=/女|female|woman/i.test(String(r.gender||r.personaSnapshot?.gender||''))?'feminine':/男|male|man/i.test(String(r.gender||r.personaSnapshot?.gender||''))?'masculine':'balanced';
      normalizeWearMode(r.outfit);
      if(r.wardrobe?.dayOutfit){
        normalizeWearMode(r.wardrobe.dayOutfit);
        if(isDefaultHair){r.wardrobe.dayOutfit.hair=r.outfit.hair;r.wardrobe.dayOutfit.hairColor=r.outfit.hairColor;}
        if(isDefaultTop)r.wardrobe.dayOutfit.topColor=r.outfit.topColor;
      }
      if(r.wardrobe?.sleepOutfit){
        ['hair','hairColor','faceShape','eyeShape','browShape','bodyShape'].forEach(k=>{if(r.wardrobe.sleepOutfit[k]===undefined||isDefaultHair&&['hair','hairColor'].includes(k))r.wardrobe.sleepOutfit[k]=r.outfit[k];});
        normalizeWearMode(r.wardrobe.sleepOutfit);
      }
      r._pixelLookVersion=4;
    });
  }
  function spriteFrame(r,frameOverride=0,renderScale=3){
    const frame=((Number(frameOverride)||0)%4+4)%4;
    const motion=r?.motion||{};
    const facing=motion.facing||r?.facing||'down';
    const o={...DEFAULT_OUTFIT,...(r?.outfit||{})};
    // 72x108 logical pixels: original proportions are mapped onto a finer grid.
    // This keeps legacy pose coordinates stable while adding finer pixel detail.
    const PIXEL_SCALE=2;
    const W=128,H=192;
    renderScale=clamp(renderScale,1,3);
    const grid=Array.from({length:H},()=>Array(W).fill(''));
    const safeHex=(v,f)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):f;
    const skin=safeHex(o.skin,'#edc5a8'),hair=safeHex(o.hairColor,'#493d4c');
    const top=safeHex(o.topColor,'#c4a4d3'),bottom=safeHex(o.bottomColor,'#667b9a');
    const shoe=safeHex(o.shoeColor,'#f2eee8'),outerColor=safeHex(o.outerColor,'#ad91bc');
    const accColor=safeHex(o.accessoryColor,'#d5b77e');
    const shade=(hex,amt)=>{
      const n=parseInt(hex.slice(1),16);
      const rr=clamp((n>>16)+amt,0,255),gg=clamp(((n>>8)&255)+amt,0,255),bb=clamp((n&255)+amt,0,255);
      return '#'+[rr,gg,bb].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
    };
    const skinLight=shade(skin,18),skinShadow=shade(skin,-27);
    const hairLight=shade(hair,28),hairShadow=shade(hair,-26);
    const clothLight=shade(top,22),clothShadow=shade(top,-25);
    const bottomLight=shade(bottom,22),bottomShadow=shade(bottom,-28);
    const outline='#4c414d',ink='#3f3645';
    const P=(x,y,w,h,c)=>{
      // Refine the head-to-body balance while preserving the existing pose coordinate system;
      // the higher-resolution grid adds room for cleaner facial and garment detail.
      if(y<29){
        const headScale=.88,headStart=5,headEnd=29,rawBottom=y+h;
        const ny=headStart+(y-headStart)*headScale;
        const compressedEnd=headStart+(Math.min(rawBottom,headEnd)-headStart)*headScale;
        y=ny;h=Math.max(.65,compressedEnd-ny)+Math.max(0,rawBottom-headEnd);
      }
      x*=PIXEL_SCALE;y*=PIXEL_SCALE;w*=PIXEL_SCALE;h*=PIXEL_SCALE;
      const x0=Math.max(0,Math.floor(x)),y0=Math.max(0,Math.floor(y));
      const x1=Math.min(W,Math.ceil(x+w)),y1=Math.min(H,Math.ceil(y+h));
      for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++)grid[yy][xx]=c;
    };
    const px=(x,y,c)=>P(x,y,1,1,c);
    const row=(cx,y,widths,c)=>widths.forEach((w,i)=>{if(w>0)P(Math.round(cx-w/2),y+i,w,1,Array.isArray(c)?c[i%c.length]:c)});
    const action=motion.action||r?.pose||'idle';
    const expression=r?.expression||'neutral';
    const sleepwearId=String(o.sleepwear||'sleep-set');
    const isSleepLook=!!o.isSleeping||action==='sleep';
    const sleepTopMap={'sleep-set':'top-sweater','sleep-nightgown':'top-camisole','sleep-tee':'top-tee','sleep-pajama':'top-sweater','sleep-robe':'top-camisole','sleep-shorts':'top-tee','sleep-cloud':'top-hoodie','sleep-floral':'top-blouse'};
    const sleepBottomMap={'sleep-set':'bottom-pants','sleep-nightgown':'bottom-pants','sleep-tee':'bottom-shorts','sleep-pajama':'bottom-pants','sleep-robe':'bottom-pants','sleep-shorts':'bottom-shorts','sleep-cloud':'bottom-shorts','sleep-floral':'bottom-pants'};
    const hairId=String(o.hair||'hair-wave');
    const topId=isSleepLook?(sleepTopMap[sleepwearId]||'top-sweater'):String(o.top||'top-knit');
    const bottomId=isSleepLook?(sleepBottomMap[sleepwearId]||'bottom-pants'):String(o.bottom||'bottom-pants');
    const outerId=isSleepLook&&sleepwearId==='sleep-robe'?'outer-cardigan':String(o.outer||'outer-none');
    const shoesId=String(o.shoes||'shoes-sneaker');
    const dressId=isSleepLook&&sleepwearId==='sleep-nightgown'?'dress-long':(/^dress-/.test(String(o.dress||''))?String(o.dress):'');
    const hairType=hairId.replace('hair-','');
    const longHair=['long','wave','curl','ponytail','highponytail','lowponytail','lowtwintail','twin','halfup','braid','frenchbraid','sidebraid','bubble','wolf','mullet','curtain','hime','lowbun','fishtail','longcurl','messy','layered','butterfly'].includes(hairType);
    const bodyChoice=o.bodyShape||'auto';
    const bodyShape=bodyChoice!=='auto'?bodyChoice:
      (/女|female|woman/i.test(String(r?.gender||r?.personaSnapshot?.gender||r?.personaSnapshot?.sex||''))?'feminine':
      /男|male|man/i.test(String(r?.gender||r?.personaSnapshot?.gender||r?.personaSnapshot?.sex||''))?'masculine':'balanced');
    const isWalk=action==='walk'||action==='run';
    const gait=[-2,0,2,0][frame];
    const shoulder=bodyShape==='feminine'?25:bodyShape==='masculine'?28:26;
    const waist=bodyShape==='feminine'?19:bodyShape==='masculine'?23:21;
    const hip=bodyShape==='feminine'?27:bodyShape==='masculine'?25:26;
    const lowerWearMode=isSleepLook&&sleepwearId==='sleep-nightgown'?'dress':(o.lowerWearMode||((dressId&&(!o.bottom||o.bottom==='bottom-pants'))?'dress':'bottom'));
    const isSkirt=lowerWearMode==='bottom'&&['bottom-skirt','bottom-pleated','bottom-long-skirt','bottom-culottes','bottom-micro','bottom-maxiskirt'].includes(bottomId);
    const isDress=lowerWearMode==='dress'&&!!dressId;
    const isShorts=['bottom-shorts','bottom-bermuda'].includes(bottomId);
    const accessoryLayers={...(o.accessories||{})};
    const legacyAccessory=String(o.accessory||'');
    const accessoryFor=(layer,legacyIds=[])=>String(accessoryLayers[layer]|| (legacyIds.includes(legacyAccessory)?legacyAccessory:''));
    const headwear=accessoryFor('headwear',['acc-hat','acc-beret','acc-beanie','acc-cap']);
    const eyewear=accessoryFor('eyewear',['acc-glasses','acc-roundglasses','acc-sunglasses']);
    const earrings=accessoryFor('earrings',['acc-earrings','acc-hoops','acc-pearl']);
    const neckwear=accessoryFor('neckwear',['acc-necklace','acc-scarf','acc-choker']);
    const bag=accessoryFor('bag',['acc-bag','acc-backpack','acc-purse','acc-tote']);
    const wristwear=accessoryFor('wrist',['acc-watch','acc-bracelet']);
    const hairpin=accessoryFor('hairpin',['acc-ribbon','acc-flower','acc-hairclip']);
    const accentWear=accessoryFor('accent',['acc-bowtie','acc-brooch']);

    // Back hair: a separate silhouette behind the head and shoulders.
    const crown=[10,18,24,28,30,32,32,32,32,32,30,28,26,24,22,20,18];
    row(32,3,crown,hair);
    P(17,12,5,longHair?27:15,hairShadow);
    P(42,12,5,longHair?27:15,hairShadow);
    if(longHair){
      P(15,19,5,22,hair);P(44,19,5,22,hair);
      P(16,34,4,10,hairShadow);P(44,33,4,12,hairShadow);
    }
    if(['ponytail','highponytail'].includes(hairType)){
      P(43,hairType==='highponytail'?6:17,9,9,hair);
      P(49,hairType==='highponytail'?13:24,6,23,hair);
      P(51,hairType==='highponytail'?19:30,4,12,hairShadow);
    }
    if(hairType==='lowponytail'){P(43,21,7,9,hair);P(47,28,8,22,hair);P(51,43,4,8,hairShadow)}
    if(hairType==='twin'){P(10,13,8,12,hair);P(8,24,6,18,hair);P(46,13,8,12,hair);P(50,24,6,18,hair)}
    if(['bun','highbun','lowbun'].includes(hairType)){P(25,hairType==='lowbun'?10:0,15,10,hair);P(28,hairType==='lowbun'?9:1,9,5,hairLight)}
    if(['braid','frenchbraid','fishtail'].includes(hairType)){
      for(let i=0;i<8;i++){P(13+(i%2),25+i*3,4,3,i%2?hairLight:hairShadow);P(47-(i%2),25+i*3,4,3,i%2?hairShadow:hairLight)}
    }
    if(hairType==='hime'){P(15,23,6,20,hair);P(43,23,6,20,hair);P(16,27,3,8,hairLight)}
    if(hairType==='wolf'||hairType==='mullet'){P(15,20,5,18,hairShadow);P(44,20,5,20,hairShadow);P(18,31,3,8,hairLight)}
    if(hairType==='messy'){for(let i=0;i<7;i++)P(14+i*5,4+(i%3),3,7,i%2?hairLight:hairShadow)}
    if(hairType==='longcurl'){for(let i=0;i<5;i++){P(14+i%2,31+i*3,5,5,i%2?hairLight:hairShadow);P(43-i%2,32+i*3,5,5,i%2?hairShadow:hairLight)}}
    if(hairType==='layered'||hairType==='butterfly'){P(14,29,6,19,hair);P(44,28,6,22,hair);P(15,43,5,8,hairLight);P(44,42,5,9,hairShadow);P(18,51,4,5,hairLight);P(43,51,4,5,hairShadow)}
    if(hairType==='sidebraid'){P(43,20,7,10,hair);for(let i=0;i<7;i++){P(46-(i%2),29+i*3,6,3,i%2?hairLight:hairShadow)}}
    if(hairType==='bubble'){P(43,18,8,8,hair);P(49,26,6,6,hairShadow);for(let i=0;i<4;i++){P(49,34+i*9,6,6,i%2?hairLight:hairShadow);P(48,39+i*9,8,2,hair)}}
    if(hairType==='spacebun'){P(10,2,12,12,hair);P(42,2,12,12,hair);P(12,4,8,4,hairLight);P(44,4,8,4,hairLight)}
    if(hairType==='lowtwintail'){P(10,22,8,8,hair);P(8,30,6,25,hair);P(46,22,8,8,hair);P(50,30,6,25,hair)}
    if(hairType==='slickback'){P(18,4,27,5,hairLight);P(39,8,8,7,hairShadow)}
    if(hairType==='frenchcrop'){P(18,16,5,8,hair);P(42,16,5,8,hairShadow);P(25,9,13,3,hairLight)}

    // Bags are split into rear straps and front body so they sit behind the torso instead of clipping through the shirt.
    if(bag==='acc-backpack'){P(18,39,4,24,outline);P(19,41,2,20,shade(accColor,-18));P(42,39,4,24,outline);P(43,41,2,20,accColor)}
    if(bag==='acc-bag'||bag==='acc-purse'||bag==='acc-tote'){P(43,39,3,12,outline);P(44,40,1,10,shade(accColor,-14))}
    // Lower body: each garment has a closed silhouette; no transparent skirt interiors.
    if(action==='sit'){
      if(isDress||isSkirt){
        const seatColor=isDress?top:bottom,seatLight=isDress?clothLight:bottomLight;
        P(18,66,30,17,outline);P(20,67,26,13,seatColor);P(22,69,20,2,seatLight);
        P(24,76,11,9,skinShadow);P(25,77,9,7,skin);
        P(38,76,11,9,skinShadow);P(39,77,9,7,skin);
      }else{
        P(20,64,15,10,outline);P(22,65,12,8,bottom);P(31,69,18,9,outline);P(33,70,14,7,bottom);
        P(21,76,14,8,skinShadow);P(23,77,11,6,skin);P(39,76,14,8,skinShadow);P(41,77,11,6,skin);
      }
      P(16,82,17,7,outline);P(18,83,13,5,shoe);P(37,82,17,7,outline);P(39,83,13,5,shoe);
    }else if(isDress||isSkirt){
      const garmentColor=isDress?top:bottom;
      const garmentLight=isDress?clothLight:bottomLight;
      const garmentShadow=isDress?clothShadow:bottomShadow;
      const hemY=isDress?55:59;
      const endY=isDress&&/long|knitmaxi/.test(dressId)?84:
        (['bottom-long-skirt','bottom-maxiskirt'].includes(bottomId)?84:bottomId==='bottom-micro'?69:bottomId==='bottom-pleated'?74:78);
      // legs are behind the skirt and remain visible below shorter hems
      P(24,74,7,14,skinShadow);P(25,74,5,12,skinLight);
      P(35,74,7,14,skinShadow);P(36,74,5,12,skinLight);
      for(let y=hemY;y<endY;y++){
        const t=(y-hemY)/Math.max(1,endY-hemY);
        const half=Math.round((isDress?11:10)+(isDress?8:7)*t+(hip-26)*.22);
        const left=Math.round(32-half),width=half*2;
        P(left-1,y,1,1,outline);
        P(left,y,width,1,garmentColor);
        P(left+1,y,Math.max(1,Math.floor(width*.20)),1,garmentLight);
        P(32-1,y,2,1,garmentShadow);
        P(left+width-1,y,1,1,outline);
        if((bottomId==='bottom-pleated'||bottomId==='bottom-maxiskirt'||/floral|party|ribbon/.test(dressId))&&y%4===0){
          P(left+Math.round(width*.28),y,1,1,garmentLight);
          P(left+Math.round(width*.68),y,1,1,garmentLight);
        }
        if(bottomId==='bottom-maxiskirt'&&y%7===0){
          P(left+Math.round(width*.12),y,1,2,garmentShadow);
          P(left+Math.round(width*.84),y,1,2,garmentLight);
        }
      }
      // hem and small seam details close the silhouette
      P(32-Math.round((isDress?19:17)),endY,Math.round((isDress?19:17)*2),2,outline);
      P(32-Math.round((isDress?18:16)),endY,Math.round((isDress?18:16)*2),1,garmentShadow);
      if(endY<82){P(22,76,10,13,skin);P(34,76,10,13,skin);}
      P(20,86,11,8,outline);P(21,86,9,6,shoe);P(34,86,11,8,outline);P(35,86,9,6,shoe);
    }else{
      const legOffset=Math.round((hip-26)*.22),leftX=22-legOffset+(isWalk?gait:0),rightX=35+legOffset-(isWalk?gait:0);
      if(isShorts){
        const bermuda=bottomId==='bottom-bermuda';
        const hem=bermuda?77:73;
        P(21,59,11,hem-59,outline);P(34,59,11,hem-59,outline);
        P(22,60,9,hem-61,bottom);P(35,60,9,hem-61,bottom);
        P(23,62,2,hem-64,bottomLight);P(36,62,2,hem-64,bottomLight);
        P(22,hem-1,9,1,bottomShadow);P(35,hem-1,9,1,bottomShadow);
        P(24,hem,6,87-hem,skin);P(35,hem,6,87-hem,skin);
      }else{
        // Two clearly separated trouser legs with waist, seams, pockets and hems.
        P(leftX-1,58,11,29,outline);P(rightX-1,58,11,29,outline);
        P(leftX,59,9,26,bottom);P(rightX,59,9,26,bottom);
        P(leftX+1,61,2,22,bottomLight);P(rightX+1,61,2,22,bottomLight);
        P(leftX+7,61,1,23,bottomShadow);P(rightX+7,61,1,23,bottomShadow);
        P(leftX+1,84,7,2,bottomShadow);P(rightX+1,84,7,2,bottomShadow);
        if(bottomId==='bottom-jeans'||bottomId==='bottom-flare'){
          P(leftX+2,63,5,1,shade(bottom,32));P(rightX+2,63,5,1,shade(bottom,32));
          P(leftX+3,66,1,16,'#e8d7bd');P(rightX+3,66,1,16,'#e8d7bd');
          P(leftX+2,68,4,1,bottomLight);P(rightX+2,68,4,1,bottomLight);
          P(leftX+1,73,7,1,bottomShadow);P(rightX+1,73,7,1,bottomShadow);
        }
        if(bottomId==='bottom-cargo'){
          P(leftX-1,70,3,6,bottomLight);P(rightX+7,70,3,6,bottomLight);
          P(leftX,75,3,1,bottomShadow);P(rightX+6,75,3,1,bottomShadow);
        }
        if(bottomId==='bottom-flare'){
          P(leftX-2,79,13,9,bottom);P(rightX-2,79,13,9,bottom);
        }
        if(bottomId==='bottom-jogger'){
          P(leftX-1,83,11,4,bottomShadow);P(rightX-1,83,11,4,bottomShadow);
        }
      }
      // distinct waistband and belt loop details
      P(22,57,20,3,outline);P(23,58,18,1,bottomLight);
      P(25,57,2,3,bottomShadow);P(37,57,2,3,bottomShadow);
      // Shoes are drawn after trouser cuffs so they remain visible.
      const shoes=[{x:20+(isWalk?gait:0),y:86},{x:34-(isWalk?gait:0),y:86}];
      shoes.forEach(f=>{
        const sx=f.x,sy=f.y;
        P(sx,sy+2,11,6,outline);P(sx+1,sy,9,6,shoe);
        P(sx+2,sy+1,5,2,shade(shoe,24));P(sx+1,sy+6,10,2,shoesId==='shoes-platform'?outline:shade(shoe,-18));
        if(shoesId==='shoes-boots'){P(sx+1,sy-5,8,7,shade(shoe,-12));P(sx+2,sy-3,6,4,shoe)}
        if(shoesId==='shoes-sandal'){P(sx+1,sy+1,9,2,skin);P(sx+2,sy+3,7,2,accColor)}
        if(shoesId==='shoes-heels'){P(sx+8,sy+4,3,5,outline);P(sx+1,sy+1,8,3,shade(shoe,20))}
        if(shoesId==='shoes-maryjane')P(sx+2,sy+2,7,1,accColor);
        if(shoesId==='shoes-loafer')P(sx+2,sy+1,7,2,shade(shoe,-12));
        if(shoesId==='shoes-canvas')P(sx+2,sy+3,6,1,'#fff8ee');
        if(shoesId==='shoes-ribbon-flat'){P(sx+3,sy+1,5,2,'#fff0e4');P(sx+5,sy,2,3,accColor);P(sx+4,sy+2,4,1,shade(accColor,-18));}
        if(shoesId==='shoes-chunky'){P(sx-1,sy+5,13,4,outline);P(sx,sy+6,12,2,'#fdf8f0');P(sx+2,sy,7,2,shade(shoe,28));}
      });
    }

    // Arms behind the torso, with motion-specific poses.
    const armSwing=isWalk?[0,2,0,-2][frame]:0;
    P(12,37+armSwing,8,20,outline);P(13,38+armSwing,6,17,skinShadow);P(14,39+armSwing,4,15,skin);
    P(44,37-armSwing,8,20,outline);P(45,38-armSwing,6,17,skinShadow);P(46,39-armSwing,4,15,skin);

    // Body silhouette and neck.
    P(28,28,8,8,skinShadow);P(29,29,6,7,skin);
    const torsoRows=[shoulder-2,shoulder+1,shoulder+3,shoulder+1,shoulder-1,waist+4,waist+2,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist,waist];
    row(32,33,torsoRows,outline);
    const innerRows=torsoRows.map(v=>Math.max(0,v-4));
    row(32,34,innerRows,skinShadow);
    row(32,34,innerRows.map(v=>Math.max(0,v-2)),skin);
    // Top garment base with item-specific silhouette and tailoring.
    if(isDress){
      row(32,33,[shoulder,shoulder+4,shoulder+3,waist+7,waist+5,waist+4,waist+4,waist+4,waist+4,waist+4,waist+4,waist+4],top);
      P(24,42,16,18,top);P(26,44,12,2,clothLight);P(30,53,4,2,clothShadow);P(25,58,14,2,clothShadow);P(27,58,10,1,clothLight);
      P(27,35,10,3,clothLight);
      if(dressId==='dress-shirt'||dressId==='dress-collar'){P(27,36,4,3,'#fff5e8');P(33,36,4,3,'#fff5e8')}
      if(dressId==='dress-satin'){P(30,40,2,17,clothLight);P(34,40,2,17,clothShadow)}
      if(dressId==='dress-pinafore'){P(25,39,3,13,clothShadow);P(36,39,3,13,clothShadow)}
      if(dressId==='dress-floral'||dressId==='dress-summer'||dressId==='dress-party'){
        [[24,61],[38,65],[30,70],[41,73],[22,72]].forEach(([x,y],i)=>{P(x,y,3,2,i%2?clothLight:shade(top,34));P(x+1,y-1,1,1,'#fff1e4')});
      }
      if(dressId==='dress-ribbon'){P(25,38,5,2,'#fff1e5');P(34,38,5,2,'#fff1e5');P(31,40,3,3,shade(top,-24))}
      if(dressId==='dress-qipao'){P(31,38,2,18,clothLight);P(33,42,4,2,'#fff0e0');P(26,46,3,2,clothShadow);P(36,46,3,2,clothShadow)}
      if(dressId==='dress-milkmaid'){P(24,38,5,5,clothLight);P(35,38,5,5,clothLight);P(25,43,14,2,'#fff0e5')}
      if(dressId==='dress-pleated'){for(let x=25;x<41;x+=4)P(x,61,2,9,clothLight)}
      if(dressId==='dress-sweater'){for(let y=43;y<57;y+=4){P(25,y,2,1,clothLight);P(38,y,2,1,clothShadow)}}
    }else{
      const sleeveLeft=top,sleeveRight=shade(top,-16);
      P(16,38,9,17,outline);P(17,39,7,14,sleeveLeft);P(39,38,9,17,outline);P(40,39,7,14,sleeveRight);
      const shirtShape=[Math.round(shoulder*.46),Math.round(shoulder*.56),Math.round(shoulder*.63),Math.round(shoulder*.67),Math.round(shoulder*.67),Math.round(shoulder*.65),Math.round(shoulder*.61),Math.round(waist*.78),Math.round(waist*.74),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.72),Math.round(waist*.70),Math.round(waist*.70),Math.round(waist*.68),Math.round(waist*.68),Math.round(waist*.66),Math.round(waist*.66),Math.round(waist*.64)];
      row(32,36,shirtShape.map(v=>v+2),outline);
      row(32,37,shirtShape,top);
      row(32,38,[8,10,10,8,6],clothLight);
      P(27,58,10,2,shade(top,-18));P(29,35,6,3,skin);P(28,37,8,2,clothLight);
      if(topId==='top-shirt'||topId==='top-blouse'||topId==='top-denim'||topId==='top-cardigan'||topId==='top-polo'||topId==='top-blazer'||topId==='top-wrap'){
        P(31,39,2,18,'#fff2e4');for(let y=42;y<55;y+=4)P(32,y,1,2,shade(top,-15));
        P(24,39,5,4,clothLight);P(35,39,5,4,clothLight);
        P(25,45,5,5,shade(top,-12));P(26,46,3,3,clothLight);
        P(25,57,14,2,shade(top,-18));
      }
      if(topId==='top-knit'||topId==='top-sweater'||topId==='top-turtleneck'){
        for(let y=42;y<57;y+=4){P(25,y,2,1,clothLight);P(37,y,2,1,clothShadow)}
      }
      if(topId==='top-hoodie'||topId==='top-sweatshirt'){
        P(27,33,10,7,clothShadow);P(29,35,6,3,clothLight);
        P(28,51,8,5,clothShadow);P(29,52,6,3,shade(top,12));
      }
      if(topId==='top-lace'||topId==='top-blouse'){
        for(let x=25;x<40;x+=4)P(x,57,2,2,'#fff3ec');
        P(25,40,3,4,'#fff5ea');P(36,40,3,4,'#fff5ea');
      }
      if(topId==='top-offshoulder'){P(24,38,16,2,shade(top,-18));P(27,37,10,2,skin)}
      if(topId==='top-camisole'){P(25,34,3,7,outline);P(37,34,3,7,outline);P(26,36,1,4,clothLight);P(38,36,1,4,clothLight)}
      if(topId==='top-crop'){P(25,56,14,3,skin);P(25,54,14,2,clothLight)}
      if(topId==='top-sports'){P(25,43,3,11,clothShadow);P(38,43,3,11,clothShadow);P(29,45,6,2,clothLight)}
      if(topId==='top-vest'){P(25,39,4,15,clothShadow);P(35,39,4,15,clothShadow)}
      if(topId==='top-sailor'){P(24,38,16,5,'#fff4e9');P(30,42,4,5,'#8396b0')}
      if(topId==='top-cardigan'){P(31,39,2,18,clothShadow);P(32,42,1,2,'#fff2dd');P(32,47,1,2,'#fff2dd')}
      if(topId==='top-corset'){P(25,42,3,13,clothShadow);P(38,42,3,13,clothShadow);P(29,45,6,2,clothLight);P(30,52,4,2,clothLight)}
      if(topId==='top-blazer'){P(25,39,5,16,clothShadow);P(36,39,5,16,clothShadow);P(29,40,3,5,'#fff2e4');P(34,40,3,5,'#fff2e4')}
      if(topId==='top-ziphoodie'){P(31,38,2,21,'#e9e2e8');P(27,33,10,7,clothShadow);P(29,35,6,3,clothLight)}
      if(topId==='top-knitvest'){P(25,39,4,17,clothShadow);P(35,39,4,17,clothShadow);P(31,43,2,12,clothLight)}
      if(topId==='top-wrap'){P(26,39,13,4,clothLight);P(32,42,7,12,clothShadow);P(29,52,10,2,clothLight)}
    }
    // Outerwear is an independent over-layer, not a full torso block.
    if(outerId&&outerId!=='outer-none'){
      const oc=outerColor,ol=shade(oc,20),os=shade(oc,-24);
      P(14,37,9,19,outline);P(15,38,7,16,oc);
      P(41,37,9,19,outline);P(42,38,7,16,os);
      P(22,36,20,24,outline);P(23,37,18,22,oc);
      P(31,38,2,20,ol);
      if(outerId==='outer-coat'||outerId==='outer-trench'){P(23,56,18,7,oc);P(29,38,2,22,ol);P(25,59,14,2,os)}
      if(outerId==='outer-denim'||outerId==='outer-blazer'){P(24,41,5,4,ol);P(35,41,5,4,ol);P(31,38,2,18,'#fff2df')}
      if(outerId==='outer-puffer'){for(let y=42;y<57;y+=5){P(24,y,16,1,ol);P(24,y+2,16,1,os)}}
      if(outerId==='outer-varsity'){P(31,37,2,23,'#fff0dc');P(24,48,4,4,'#fff0dc');P(36,48,4,4,'#fff0dc')}
      if(outerId==='outer-hooded'){P(27,32,10,8,os);P(29,34,6,4,ol)}
      if(outerId==='outer-fleece'){for(let y=42;y<57;y+=4)P(24,y,2,1,ol)}
      if(outerId==='outer-leather'){P(24,39,4,13,os);P(36,39,4,13,os);P(31,38,2,18,'#e8dfd2');P(25,49,4,2,ol)}
      if(outerId==='outer-parka'){P(25,55,14,5,os);P(27,32,10,8,os);P(29,34,6,4,ol);P(25,45,3,8,ol);P(36,45,3,8,ol)}
      if(outerId==='outer-cape'){P(19,36,26,30,outline);P(21,38,22,26,oc);P(26,41,12,2,ol);P(31,38,2,24,os)}
      if(outerId==='outer-long-cardigan'){P(23,56,18,9,oc);P(25,59,3,8,ol);P(36,59,3,8,os)}
    }
    if(isSleepLook){
      if(['sleep-set','sleep-pajama','sleep-floral'].includes(sleepwearId)){
        for(let y=43;y<57;y+=5){P(25,y,3,1,clothLight);P(36,y+2,3,1,clothShadow);}
      }
      if(sleepwearId==='sleep-cloud'){
        P(28,45,5,2,'#fff8ef');P(32,43,5,3,'#fff8ef');P(36,45,4,2,'#fff8ef');
      }
      if(sleepwearId==='sleep-floral'){
        [[26,48],[36,52],[30,57]].forEach(([x,y],i)=>{P(x,y,2,2,i%2?'#f2c4ce':'#f7e2c4');P(x+1,y-1,1,1,'#fff7e9')});
      }
    }

    // Hands begin exactly below the garment cuff; this removes the old skin-over-sleeve overlap.
    const shortSleeve=['top-camisole','top-vest','top-sports','top-crop','top-offshoulder'].includes(topId);
    const cuffY=(outerId&&outerId!=='outer-none')?56:(shortSleeve?46:54);
    const handY=cuffY+1,handH=Math.max(4,66-handY);
    P(15,handY,6,handH,skinShadow);P(16,handY+1,4,Math.max(3,handH-3),skin);
    P(43,handY,6,handH,skinShadow);P(44,handY+1,4,Math.max(3,handH-3),skin);
    P(16,64,4,3,skinLight);P(44,64,4,3,skinLight);

    // Face, ears and hairline.
    const faceShape=String(o.faceShape||'oval');
    const faceBase=[11,16,19,21,22,22,22,21,20,19,17,13,9];
    const faceWidths=faceBase.map((v,i)=>{
      if(faceShape==='round')return Math.min(24,v+([0,0,1,1,2,2,2,2,2,2,2,1,0][i]||0));
      if(faceShape==='soft-square')return Math.min(24,v+([0,0,0,0,0,0,0,0,1,2,3,3,2][i]||0));
      return v;
    });
    row(32,7,faceWidths.map(v=>v+4),outline);
    row(32,8,faceWidths,skin);
    P(19,12,3,7,skinShadow);P(42,12,3,7,skinShadow);
    P(23,11,17,1,skinLight);P(22,22,20,3,skin);P(28,25,8,7,skinShadow);P(29,26,6,6,skin);P(31,20,2,2,skinShadow);P(30,21,1,1,skinLight);
    P(22,19,2,2,skinLight);P(40,19,2,2,skinLight);P(25,24,4,1,shade(skin,-8));P(35,24,4,1,shade(skin,-8));
    if(faceShape==='soft-square'){P(22,22,2,3,skinShadow);P(40,22,2,3,skinShadow);}
    if(faceShape==='round'){P(21,20,2,3,skinLight);P(41,20,2,3,skinLight);}
    if(facing==='down'){
      // Eye shapes, brows and expression are built from square pixels.
      const eye=String(o.eyeShape||'almond'),brow=String(o.browShape||'soft');
      if(expression==='angry'){P(23,16,6,2,ink);P(36,16,6,2,ink);P(24,15,3,1,ink);P(38,15,3,1,ink)}
      else if(expression==='sleepy'||expression==='sleep'||expression==='laugh'){P(23,18,6,1,ink);P(36,18,6,1,ink)}
      else if(expression==='wink'){P(23,17,6,2,ink);P(36,17,6,1,ink)}
      else if(eye==='round'){P(24,16,4,5,ink);P(37,16,4,5,ink);P(25,16,2,2,'#fff9ed');P(38,16,2,2,'#fff9ed')}
      else if(eye==='narrow'){P(23,17,6,2,ink);P(36,17,6,2,ink)}
      else if(eye==='down'){P(23,16,5,2,ink);P(37,16,5,2,ink);P(27,18,2,2,ink);P(37,18,2,2,ink)}
      else{P(23,17,6,2,ink);P(36,17,6,2,ink);P(24,16,2,1,'#fff9ed');P(37,16,2,1,'#fff9ed')}
      if(expression==='happy'||expression==='blush'||expression==='shy'||expression==='laugh'){
        P(19,21,4,2,'#e99ba4');P(41,21,4,2,'#e99ba4');
      }
      if(expression==='sad'||expression==='cry'){P(24,23,5,1,'#a96371');P(35,23,5,1,'#a96371');P(43,22,1,4,'#9bc7d8')}
      else if(expression==='surprised'){P(29,22,6,4,'#a96371')}
      else{P(29,23,6,2,'#a96371')}
      if(brow==='arched'){P(22,14,6,1,ink);P(36,14,6,1,ink)}
      else{P(23,14,6,1,ink);P(36,14,6,1,ink)}
    }else if(facing==='up'){
      // Back view: no facial pixels; hair occupies the full nape.
      for(let y=Math.floor(7*PIXEL_SCALE);y<Math.ceil(29*PIXEL_SCALE);y++)for(let x=Math.floor(17*PIXEL_SCALE);x<Math.ceil(47*PIXEL_SCALE);x++)grid[y][x]='';
      row(32,6,[12,20,26,30,32,32,32,32,32,32,30,28,26,24,22],hair);
      P(17,17,6,longHair?23:12,hairShadow);P(42,17,6,longHair?23:12,hairShadow);
      if(longHair){P(19,30,5,12,hair);P(40,30,5,12,hair)}
      P(23,9,7,2,hairLight);P(35,8,7,2,hairLight);
    }else{
      // Profile: one visible eye, a small nose and a stepped cheek.
      P(37,17,5,2,ink);P(41,20,2,2,skinShadow);P(39,22,4,1,'#a96371');
      for(let y=Math.floor(13*PIXEL_SCALE);y<Math.ceil(22*PIXEL_SCALE);y++)for(let x=Math.floor(22*PIXEL_SCALE);x<Math.ceil(31*PIXEL_SCALE);x++)grid[y][x]='';
    }
    // Front fringe / hairstyle details.
    if(facing!=='up'){
      const fringe=hairType==='sidepart'||hairType==='curtain'?[13,17,15,11,7]:hairType==='slickback'?[7,9,7,5,3]:hairType==='middle'?[9,13,9,7,5]:hairType==='pixie'||hairType==='frenchcrop'?[15,12,8]:hairType==='layered'||hairType==='butterfly'?[17,18,17,13,8]:[17,18,16,12,7];
      row(32,4,fringe,hair);
      P(17,8,5,9,hair);P(44,8,5,9,hair);
      if(hairType==='curtain'||hairType==='middle'){P(30,7,3,10,hairLight);P(33,7,3,10,hairShadow)}
      if(hairType==='sidepart'){P(25,5,8,10,hairLight);P(36,8,7,10,hairShadow)}
      if(hairType==='hime'){P(17,16,5,18,hair);P(44,16,5,18,hair)}
      if(hairType==='halfup'){P(26,2,12,5,hairLight);P(28,1,8,3,hair)}
      if(hairType==='layered'||hairType==='butterfly'){P(20,13,5,5,hairLight);P(39,14,5,5,hairShadow)}
      P(24,5,6,1,hairLight);P(34,4,5,1,hairLight);P(42,8,3,2,hairShadow);
    }
    // Independent accessory layers: a character can wear glasses, earrings, a necklace and a bag together.
    if(eyewear==='acc-glasses'||eyewear==='acc-roundglasses'||eyewear==='acc-sunglasses'){
      const lens=eyewear==='acc-sunglasses'?'#566273':eyewear==='acc-roundglasses'?'#b4d1d9':'#a8d4dd';
      if(eyewear==='acc-roundglasses'){
        P(21,15,9,2,outline);P(21,15,2,9,outline);P(28,22,2,2,outline);P(21,22,9,2,outline);
        P(35,15,9,2,outline);P(42,15,2,9,outline);P(35,22,9,2,outline);P(35,22,2,2,outline);
      }else{
        P(21,17,8,2,outline);P(35,17,8,2,outline);P(28,18,8,1,outline);
        P(21,18,1,4,outline);P(28,18,1,4,outline);P(35,18,1,4,outline);P(42,18,1,4,outline);
      }
      P(22,18,6,3,lens);P(36,18,6,3,lens);
      if(eyewear!=='acc-sunglasses'){P(23,18,2,1,'#fff9ed');P(37,18,2,1,'#fff9ed');}
    }
    if(headwear){
      if(headwear==='acc-beret'){P(16,5,32,5,outline);P(20,1,24,7,accColor);P(24,1,14,3,shade(accColor,25));P(43,4,3,3,shade(accColor,-18));}
      else if(headwear==='acc-beanie'){P(17,5,30,7,outline);P(20,0,24,10,accColor);P(22,1,20,3,shade(accColor,20));P(18,10,28,3,shade(accColor,-18));}
      else if(headwear==='acc-cap'){P(17,5,29,5,outline);P(20,1,24,7,accColor);P(38,7,15,3,shade(accColor,-18));P(23,1,15,2,shade(accColor,24));}
      else{P(16,4,32,6,outline);P(21,0,23,7,accColor);P(25,1,14,3,shade(accColor,25));}
    }
    if(hairpin){
      if(hairpin==='acc-flower'){P(15,7,5,5,'#efb1c4');P(20,5,5,5,'#fff0d3');P(24,8,5,5,shade(accColor,-14));P(20,9,4,4,accColor);}
      else if(hairpin==='acc-hairclip'){P(17,9,10,2,accColor);P(19,7,6,2,shade(accColor,28));P(20,11,5,1,'#fff7ed');}
      else{P(15,7,7,5,accColor);P(21,5,5,5,'#fff0d3');P(25,8,6,5,shade(accColor,-14));}
    }
    if(earrings){
      const ear=earrings==='acc-pearl'?'#fff2dd':accColor;
      if(earrings==='acc-hoops'){P(18,21,2,5,ear);P(17,25,4,2,ear);P(44,21,2,5,ear);P(43,25,4,2,ear);}
      else{P(18,22,2,4,ear);P(44,22,2,4,ear);if(earrings==='acc-earrings'){P(18,25,2,3,shade(ear,-15));P(44,25,2,3,shade(ear,-15));}}
    }
    if(neckwear==='acc-necklace'||neckwear==='acc-choker'){
      P(27,39,2,7,accColor);P(35,39,2,7,accColor);P(31,44,4,3,shade(accColor,18));
      if(neckwear==='acc-choker'){P(25,38,14,3,outline);P(26,38,12,1,accColor);}
    }else if(neckwear==='acc-scarf'){P(23,36,18,5,accColor);P(37,39,5,17,shade(accColor,-18));P(39,52,3,5,shade(accColor,18));}
    if(bag==='acc-bag'||bag==='acc-backpack'||bag==='acc-purse'||bag==='acc-tote'){
      const bagX=bag==='acc-backpack'?43:42,bagY=bag==='acc-tote'?50:47;
      P(bagX,bagY,10,18,outline);P(bagX+2,bagY+2,6,14,accColor);P(bagX+2,bagY+3,5,2,shade(accColor,25));
      if(bag==='acc-purse'){P(bagX+2,bagY+6,6,2,shade(accColor,-18));P(bagX+4,bagY+1,2,2,'#f5e2ba');}
      if(bag==='acc-tote'){P(bagX+1,bagY-4,2,6,outline);P(bagX+7,bagY-4,2,6,outline);}
    }
    if(wristwear==='acc-watch'||wristwear==='acc-bracelet'){
      const wc=wristwear==='acc-watch'?accColor:'#e8c7a5';
      P(14,62,3,3,outline);P(15,63,2,2,wc);P(45,62,3,3,outline);P(46,63,2,2,wc);
      if(wristwear==='acc-watch'){P(15,59,2,4,wc);P(46,59,2,4,wc);}
    }
    if(accentWear==='acc-bowtie'){P(27,38,5,3,accColor);P(35,38,5,3,accColor);P(32,38,3,4,shade(accColor,-18));}
    if(accentWear==='acc-brooch'){P(38,42,3,3,accColor);P(39,43,1,1,'#fff1d4');}
    // Fine tailoring details: cuffs, waist seams and garment-specific highlights.
    if(!isDress){
      if(outerId&&outerId!=='outer-none'){P(15,53,7,2,os);P(42,53,7,2,os);}
      else if(!shortSleeve){P(16,52,7,2,clothShadow);P(41,52,7,2,clothShadow);}
      P(27,57,10,1,shade(top,-28));
    }

    // Direction and pose cleanup.
    if(action==='sleep'){
      grid.forEach(row=>row.fill(''));
      P(8,67,17,17,outline);P(10,69,13,13,skin);P(10,66,16,5,hair);P(18,69,4,2,hairLight);
      P(23,68,34,17,outline);P(25,70,30,13,top);P(28,72,19,3,clothLight);
      P(51,72,10,10,outline);P(52,74,8,7,bottom);P(57,78,6,6,shoe);
      P(23,81,8,4,skin);
    }
    if(action==='read'){P(20,53,10,4,'#f4e7d2');P(28,51,11,4,'#9caebe');}
    if(action==='work'){P(19,53,8,5,'#b68a68');P(35,52,8,5,'#e4cda6');}
    if(action==='eat'){P(29,28,6,3,'#f2d8a8');}
    if(action==='hug'){P(16,48,13,4,skin);P(35,48,13,4,skin);}
    if(action==='wave'){P(45,29,5,10,skin);P(48,24,5,7,skinLight);}
    if(action==='dance'){P(11,35,8,5,skin);P(45,35,8,5,skin);}
    // Controlled frame changes are small and safe; no limb is ever cleared during a walk cycle.
    if(isWalk&&frame%2===1){P(22,86,10,2,shade(shoe,-10));P(34,86,10,2,shade(shoe,-10))}
    if(action==='idle'&&frame===3){P(24,18,5,1,'#fff9ef');}
    // Mirror side-facing right only after all layers have been assembled.
    if(facing==='right'){
      for(let y=0;y<H;y++)grid[y].reverse();
    }
    const OUT_W=W*renderScale,OUT_H=H*renderScale;
    const cacheKey='character-atelier-v4:'+renderScale+':'+JSON.stringify([o,expression,action,frame,facing,r?.gender||r?.personaSnapshot?.gender||'']);
    const png=pixelCanvasUrl(cacheKey,OUT_W,OUT_H,(ctx)=>{
      const image=ctx.createImageData(OUT_W,OUT_H);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const color=grid[y][x];if(!color)continue;
        const n=parseInt(color.slice(1),16),i=((y*renderScale)*OUT_W+x*renderScale)*4;
        for(let dy=0;dy<renderScale;dy++)for(let dx=0;dx<renderScale;dx++){
          const j=i+(dy*OUT_W+dx)*4;
          image.data[j]=(n>>16)&255;image.data[j+1]=(n>>8)&255;image.data[j+2]=n&255;image.data[j+3]=255;
        }
      }
      ctx.putImageData(image,0,0);
      // Fine pixel pass: eyes, hair shine, fabric seams and denim stitching.
      const px=(x,y,w,h,c)=>{if(y<29)y=5+(y-5)*.88;const k=PIXEL_SCALE*renderScale;ctx.fillStyle=c;ctx.fillRect(Math.round(x*k),Math.round(y*k),Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))};
      if(facing==='down'){
        px(23,16,1.2,.7,'#fff7e9');px(37,16,1.2,.7,'#fff7e9');
        px(20,21,1.5,.7,'#eea0a8');px(42,21,1.5,.7,'#eea0a8');
      }
      px(22,7,5,.45,hairLight);px(35,6,4,.45,hairLight);
      if(!isDress&&!isSkirt&&/jeans|denim/.test(bottomId)){
        px(24,64,1,.8,'#f1dfc8');px(38,64,1,.8,'#f1dfc8');
        px(25,79,1.5,.55,bottomLight);px(38,79,1.5,.55,bottomLight);
      }
    });
    return pixelImg('sc-pixel-character sc-pixel-character-high',png,r?.name||'像素居民');
  }

  const ANIMATED_POSES=new Set(['idle','walk','run','wave','hug','sit','read','dance','sleep','work','eat','talk','shop']);
  function spriteSignature(r){
    const m=r?.motion||{};
    return [r?.pose||'idle',r?.expression||'neutral',m.action||'',m.facing||'down',JSON.stringify(r?.outfit||{})].join('|');
  }
  function sprite(r){
    const motion=r?.motion||{},action=ANIMATED_POSES.has(motion.action)?motion.action:(r?.pose||'idle');
    const frameDuration=({walk:.46,run:.32,dance:.58,idle:2.4,sleep:2.8,talk:.76,wave:.64,hug:.92,sit:2.2,read:1.5,work:1.1,eat:.9,shop:.8})[action]||1.05;
    const framed={...r,motion:{...motion,action}};
    const frames=[0,1,2,3].map(i=>spriteFrame(framed,i).replace('class="sc-pixel-character sc-pixel-character-high"','class="sc-pixel-character sc-pixel-character-high sc-pixel-frame sc-pixel-frame-'+i+'"'));
    return `<span class="sc-pixel-animated sc-motion-${esc(action)}" style="--sc-frame-duration:${frameDuration}s" aria-label="${esc(r?.name||'像素居民')}">${frames.join('')}</span>`;
  }
  function mapDecorPng(type='tree',season='spring'){
    const palettes={spring:['#56865c','#78ad70','#9dce84','#f4c7d0'],summer:['#397a50','#5a9a60','#82b96b','#f0d67e'],autumn:['#916342','#bd8a4c','#dfaa5f','#d98c72'],winter:['#647e8b','#8fa6b2','#c6d7d9','#f4f2e9']};
    const [dark,mid,light,accent]=palettes[season]||palettes.spring;
    const url=pixelCanvasUrl('map-decor:'+type+':'+season,48,56,(ctx,R)=>{
      const edge='#4f5e4d';
      if(type==='tree'){
        R(20,38,8,15,'#785844');R(17,47,14,4,'#5f493b');
        R(11,20,26,20,edge);R(7,15,34,23,dark);R(12,8,25,20,mid);R(18,4,15,15,light);
        R(12,18,7,7,light);R(28,12,7,8,light);R(22,24,8,5,accent);R(8,31,8,5,mid);
      }else if(type==='flower'){
        R(22,25,4,23,'#5e925b');R(9,42,30,8,'#8c6f53');R(6,46,36,5,'#6e5948');
        for(const [x,y,c] of [[10,12,'#e7a6bb'],[27,8,'#f2d17a'],[17,26,'#c4a9df'],[34,23,'#efb3a0']]){R(x+4,y+5,4,13,'#5e925b');R(x,y+2,12,7,c);R(x+3,y,6,4,'#fff0bd');R(x+3,y+7,6,4,c)}
      }else if(type==='lamp'){
        R(22,12,4,38,'#586575');R(15,7,18,5,'#59606e');R(17,2,14,9,'#fff0b4');R(19,4,10,5,'#ffe39a');R(14,49,20,4,'#5a5962');R(17,11,14,2,'#d7d0b6');
      }else if(type==='bench'){
        R(8,26,32,6,'#765647');R(10,19,28,6,'#b77e58');R(10,31,4,15,'#70503f');R(34,31,4,15,'#70503f');R(12,22,24,2,'#d6a47c');
      }else if(type==='bush'){
        R(7,29,34,15,edge);R(10,23,28,17,dark);R(14,16,20,16,mid);R(18,12,12,12,light);R(12,28,7,5,accent);R(29,23,6,5,light);
      }else if(type==='fountain'){
        R(5,37,38,9,'#607f88');R(9,31,30,8,'#8dc5cf');R(14,26,20,7,'#a8dce0');R(21,10,6,18,'#6ca6b3');R(17,7,14,5,'#a9dce0');R(22,2,4,7,'#d7f2e9');
      }else if(type==='sign'){
        R(22,16,4,35,'#765846');R(8,8,32,14,'#f1dfb9');R(11,11,26,8,accent);R(15,13,18,3,'#fff4dd');
      }
    });
    return url;
  }
  const MAP_DECOR={
    '中心城区':[['tree',5,16],['tree',91,18],['flower',7,79],['lamp',92,76],['bench',15,91],['bush',84,91]],
    '生活街区':[['tree',6,15],['flower',91,18],['bench',8,88],['lamp',92,83],['bush',13,46],['tree',88,53]],
    '河畔公园':[['tree',5,13],['fountain',90,20],['bench',8,86],['flower',91,84],['bush',17,18],['lamp',80,91]],
    '文创街区':[['tree',6,16],['sign',91,18],['lamp',8,88],['flower',91,86],['bench',18,14],['bush',82,50]]
  };
  function mapDecorationMarkup(area,season){
    return (MAP_DECOR[area]||MAP_DECOR['中心城区']).map(([type,x,y],i)=>`<span class="sc-map-decoration sc-decor-${type}" style="left:${x}%;top:${y}%;--sc-decor-delay:${(i*.23).toFixed(2)}s"><img src="${mapDecorPng(type,season)}" alt=""></span>`).join('');
  }

  function resolveBuildingType(building){
    const raw=typeof building==='string'?building:String(building?.type||'');
    const id=typeof building==='string'?'':String(building?.id||'');
    const name=typeof building==='string'?'':String(building?.name||'')+' '+String(building?.desc||'');
    const text=(id+' '+name+' '+raw).toLowerCase();
    const byName=[
      [/花店|花房|鲜花|花艺|绿植|植物园|苗圃/,'flower'],
      [/夜市|夜市摊|市集|集市|小吃街|烟火市集/,'market'],
      [/喷泉|广场|舞台|活动中心/,'plaza'],
      [/图书馆|书店|阅读|阅览|借阅/,'library'],
      [/面包|烘焙|甜品|蛋糕|糕点/,'bakery'],
      [/茶屋|茶馆|茶室|茶坊|茶舍/,'teahouse'],
      [/码头|海滨|海岸|船坞|港口/,'pier'],
      [/精品店|服装|衣帽|鞋店|饰品/,'boutique'],
      [/画廊|画室|展览|艺术馆|美术|文创|创意街区|设计馆/,'gallery'],
      [/影院|电影院|电影/,'cinema'],
      [/公园|花园|绿地/,'park'],
      [/校园|学校|教室/,'school'],
      [/咖啡|咖啡馆|咖啡厅/,'cafe'],
      [/商店|便利店|超市|杂货/,'shop'],
      [/公寓|住宅|家园|宿舍/,'apartment'],
      [/工作室|工作坊|工坊/,'studio']
    ];
    for(const [re,type] of byName)if(re.test(text))return type;
    const allowed=new Set(['home','apartment','cafe','shop','market','park','school','studio','bakery','library','flower','teahouse','pier','plaza','boutique','gallery','cinema']);
    return allowed.has(raw)?raw:(allowed.has(id)?id:'studio');
  }
  function buildingPng(type='home'){
    const assetAlias={park:'plaza',garden:'plaza',residence:'apartment'};
    const assetType=assetAlias[type]||type;
    const assetTypes=new Set(['home','cafe','shop','flower','bakery','library','school','gallery','boutique','cinema','teahouse','pier','plaza','market','studio','apartment']);
    if(assetTypes.has(assetType)){
      return pixelImg('sc-building-pixel-asset',`assets/space-city/buildings/${assetType}.png`,assetType+' detailed pixel building');
    }
    const palette={home:['#9b83b5','#f1dfc5','#705d79','#a9d5dc'],cafe:['#c98972','#f4dfc0','#78534e','#f4cd8a'],shop:['#79aaa9','#f5e5c4','#557475','#a7d4d3'],park:['#78a96f','#cce1a7','#4f774d','#9bc98b'],school:['#8797c0','#f3e4c4','#586985','#a8d1dc'],studio:['#b59a78','#f1dfc4','#765f4c','#b3c6ac'],bakery:['#d99380','#fff0d4','#8a5c60','#f4c98a'],library:['#9685b8','#f4e8d0','#64597c','#a9d1d7'],flower:['#d887a8','#fff1db','#865b78','#a9d19d'],teahouse:['#a98569','#f3dfc1','#6f5648','#9ec8ca'],pier:['#849fb3','#ead9bb','#5d7486','#8ecbd3'],plaza:['#83ad84','#f5e6c3','#5d805e','#9bced1'],boutique:['#cb88a8','#fff0dc','#80566f','#b5d5d9'],gallery:['#9e8ab6','#f5e8d4','#685c7b','#a6c9d2'],cinema:['#66748e','#f1d6ad','#4d536e','#90b8ce'],market:['#d98b75','#f6dfbb','#79574e','#f2c879'],apartment:['#8c83ad','#f1e5d2','#655a78','#a8d4dc'],legacy:['#9d8caf','#f0dfb7','#6e5c7a','#a9c6d1']};
    const [roof,wall,trim,glass]=palette[type]||palette.home;
    const src=pixelCanvasUrl('building-detailed-v3:'+type,112,92,(ctx,R)=>{
      const dark='#554b59',wood='#9a725a',light='#fff5df';
      R(5,83,102,5,'#6f805d');R(10,79,92,4,'#d7c7a4');
      if(type==='park'||type==='plaza'){
        R(51,40,12,34,'#77533c');R(35,35,42,22,'#649b58');R(27,29,58,20,'#78ae67');R(39,19,34,20,'#91bf73');R(46,11,20,14,'#add18b');
        R(10,68,28,5,trim);R(73,68,28,5,trim);R(14,64,4,7,wood);R(91,64,4,7,wood);
        if(type==='plaza'){R(42,62,28,12,'#83bfcc');R(46,56,20,7,'#9dd5d8');R(53,44,6,14,'#79b6c2');R(49,40,14,5,'#b6dfe0');R(54,34,4,8,'#d8f0e6');}
        return;
      }
      if(type==='pier'){
        R(9,49,94,9,'#805d49');R(13,58,8,23,'#664d43');R(90,58,8,23,'#664d43');
        for(let x=20;x<99;x+=17){R(x,45,10,5,'#d7b78d');R(x+3,61,4,7,'#a27c5b')}
        R(25,27,60,8,'#8e735c');R(31,33,48,17,'#b7d5d1');R(37,38,35,7,'#709ca5');R(46,22,18,5,'#f1e4c9');R(53,16,5,8,'#6f8790');R(48,13,16,3,'#f4e7cc');
        return;
      }
      if(type==='teahouse'){
        R(8,31,96,8,trim);R(17,22,78,9,roof);R(25,15,62,8,roof);R(34,10,44,7,roof);R(18,39,76,39,trim);R(23,43,66,34,wall);
        R(29,48,22,28,'#a77b5d');R(61,48,22,28,'#a77b5d');R(33,52,14,23,'#e9d7b7');R(65,52,14,23,'#e9d7b7');
        R(46,46,20,17,'#9dc9c9');R(49,49,14,11,'#d9eee5');R(12,42,7,17,'#f2d79c');R(93,42,7,17,'#f2d79c');
        R(47,2,18,7,'#f8e4b7');R(52,0,8,5,'#d78d76');
        return;
      }
      if(type==='bakery'){
        R(15,24,23,22,'#9a6b59');R(19,9,15,19,'#c58b70');R(22,4,9,9,'#e4b38d');R(9,39,94,8,trim);R(15,31,82,8,roof);R(20,47,72,32,wall);R(25,52,25,24,glass);R(61,52,24,24,glass);
        R(10,41,92,7,'#fff2d8');for(let x=13;x<102;x+=12)R(x,41,6,7,x%24?'#efa9a0':'#f5cf86');
        R(46,58,19,21,wood);R(50,61,11,17,'#bd896e');R(27,57,18,12,'#fff2db');R(30,59,12,7,'#e6a77d');R(67,57,16,12,'#fff2db');R(70,59,10,7,'#d98f8e');
        R(48,17,18,9,'#f6e6c9');R(51,19,12,5,'#b27b61');
        return;
      }
      if(type==='library'){
        R(11,30,90,7,trim);R(19,23,74,8,roof);R(24,17,64,7,roof);R(18,38,76,40,wall);
        for(let x=25;x<=78;x+=18){R(x,41,7,31,trim);R(x+2,43,3,27,'#fff0d8')}
        R(42,49,28,28,'#8b7693');R(46,53,20,23,'#b5d3d5');R(48,56,16,17,'#e3eee0');
        R(44,7,24,10,'#f5e6c9');R(49,9,14,6,'#8f7eab');R(54,10,4,4,'#f8efda');
        R(6,41,8,25,'#9b7c5e');R(98,41,8,25,'#9b7c5e');
        return;
      }
      if(type==='flower'){
        R(8,36,96,8,trim);R(17,28,78,8,roof);R(24,21,64,7,roof);R(17,44,78,34,wall);
        R(24,50,26,21,'#98c9c9');R(61,50,25,21,'#98c9c9');R(45,58,21,20,wood);
        for(let x=18;x<96;x+=13){R(x,36,8,4,'#fff2d6');R(x+2,30,4,6,['#e9a4bf','#f0d27f','#b9a9d4'][Math.floor(x/13)%3]);}
        for(let x of [17,30,43,56,69,82,95]){R(x,73,5,5,'#8b6a54');R(x-2,66,9,7,['#e8a0b8','#f3d17d','#9ec79b'][Math.floor(x/13)%3]);}
        R(48,16,16,8,'#fff0dc');R(52,18,8,4,'#d88eaa');
        return;
      }
      if(type==='cinema'){
        R(8,34,96,9,trim);R(16,26,80,9,roof);R(17,44,78,34,wall);R(22,49,68,20,'#414b68');
        R(27,53,58,12,'#91a8c6');R(31,55,50,8,'#d4a6ad');
        for(let x=14;x<100;x+=9)R(x,35,4,5,'#f8dd8e');
        R(40,13,32,11,'#f4d89d');R(43,16,26,5,'#fff0c9');R(48,17,16,3,'#c57e8b');
        R(46,72,20,7,wood);R(51,51,10,15,'#e9d1af');
        return;
      }
      if(type==='gallery'){
        R(8,35,96,8,trim);R(18,26,76,9,roof);R(20,44,72,34,wall);
        R(27,49,58,22,'#e8d9c6');R(30,52,15,16,'#c88e9a');R(47,51,16,17,'#9dbfc2');R(65,53,16,14,'#b6a3c8');
        R(30,13,18,15,trim);R(33,16,12,9,'#e8bfd0');R(64,12,18,16,trim);R(67,15,12,10,'#f2d68e');
        R(49,60,13,19,wood);R(53,63,5,15,'#b68a72');
        return;
      }
      if(type==='boutique'){
        R(8,36,96,8,trim);R(16,28,80,8,roof);R(19,44,74,34,wall);
        R(11,38,90,8,'#fff0dc');for(let x=13;x<102;x+=12)R(x,38,6,8,x%24?'#e6a3b5':'#f2d58b');
        R(24,50,24,24,'#8b768c');R(27,53,18,18,'#dca9bd');R(64,50,25,24,'#8b768c');R(67,53,19,18,'#a9bfca');
        R(50,59,17,20,wood);R(53,62,11,16,'#c28d78');R(43,17,26,9,'#f8e6cf');R(48,19,16,5,'#d58ca7');
        return;
      }
      if(type==='market'){
        // Night market with lantern canopy, individual stalls and warm counters.
        R(7,38,98,7,trim);R(12,25,88,14,roof);for(let x=14;x<102;x+=14){R(x,25,7,14,x%28?'#f1bd76':'#e58e83')}
        R(15,45,82,34,wall);R(20,49,24,23,'#6d5651');R(23,52,18,17,'#f4d79f');R(49,49,20,24,'#6f5651');R(52,52,14,18,'#eab77d');R(73,49,18,24,'#6f5651');R(76,52,12,18,'#edcb91');
        R(18,43,76,4,wood);R(22,16,7,9,'#f4d78f');R(51,12,8,12,'#f4d78f');R(83,16,7,9,'#f4d78f');R(24,5,4,11,trim);R(54,4,4,10,trim);R(86,5,4,11,trim);R(9,81,94,3,'#71815e');return;
      }
      if(type==='apartment'){
        // Residential mid-rise facade with balconies, windows and entrance canopy.
        R(12,80,88,4,'#71815e');R(17,17,78,63,trim);R(21,21,70,55,wall);R(25,26,13,14,glass);R(43,26,13,14,glass);R(62,26,13,14,glass);R(80,26,10,14,glass);
        R(25,46,13,14,glass);R(43,46,13,14,glass);R(62,46,13,14,glass);R(80,46,10,14,glass);
        for(let x of [23,41,60,78]){R(x,41,15,3,wood);R(x+2,60,12,3,wood)}
        R(45,63,24,17,wood);R(49,66,16,13,'#b98772');R(36,10,40,7,roof);R(42,4,28,6,roof);R(8,43,8,23,'#83ad83');R(96,43,8,23,'#83ad83');return;
      }
      if(type==='school'){
        R(8,31,96,8,trim);R(16,23,80,8,roof);R(23,40,66,38,wall);
        R(41,8,30,19,trim);R(45,11,22,14,'#f6e9d1');R(51,13,10,10,'#a9cbd5');R(52,4,8,5,'#e8d39a');
        for(let x=27;x<85;x+=18){R(x,47,11,13,trim);R(x+2,49,7,9,glass)}
        R(48,61,17,17,wood);R(53,64,7,13,'#cf9a76');
        return;
      }
      if(type==='cafe'){
        // Two-storey corner cafe: striped awning, wide glass frontage and outdoor patio.
        R(5,35,102,8,trim);R(12,40,88,39,wall);R(16,45,36,29,'#7f6967');R(20,49,28,22,glass);R(58,46,34,30,'#795d58');R(62,50,26,22,'#b9d7d4');
        R(8,31,96,8,'#fff0d6');for(let x=10;x<104;x+=12)R(x,31,7,8,Math.floor(x/12)%2?'#d78d80':'#f1c879');
        R(26,20,60,10,trim);R(31,23,50,4,'#f7e4c7');R(41,24,30,3,'#b9786c');
        R(42,12,28,8,wood);R(46,15,20,3,'#f4e0bd');R(14,76,82,5,'#667c5b');
        R(7,56,8,22,'#795d49');R(1,52,18,5,'#9abf91');R(4,47,12,7,'#7ea76e');
      }else if(type==='shop'){
        // Modern convenience store: flat canopy, long windows and merchandise shelves.
        R(7,28,98,11,trim);R(12,39,88,40,wall);R(8,31,96,8,'#f8e7ca');
        for(let x=11;x<102;x+=13)R(x,31,7,8,Math.floor(x/13)%2?'#8eb9b7':'#df9ca9');
        R(16,44,65,29,'#657d7d');R(20,48,57,21,'#b7d5d0');
        for(let x=23;x<75;x+=14){R(x,51,8,3,'#f3d18d');R(x,57,8,3,'#df9eaa');R(x,63,8,3,'#a6b88b');}
        R(84,44,12,35,wood);R(87,48,6,25,'#8f6a5a');R(24,17,64,8,trim);R(30,19,52,4,'#fff0d8');
        R(41,7,30,10,'#e4c58c');R(46,10,20,4,'#fff4d8');R(12,78,88,4,'#6d8e76');
      }else if(type==='studio'){
        // Artist loft: asymmetrical sawtooth roof, tall industrial windows and studio sign.
        R(8,32,96,8,trim);R(15,40,82,39,wall);R(19,45,43,29,'#625b68');R(23,49,35,21,'#a7c6c8');
        R(27,49,3,21,trim);R(41,49,3,21,trim);R(23,59,35,3,trim);
        R(70,49,25,29,wood);R(74,53,17,21,'#d6c4b4');R(12,27,20,9,roof);R(28,19,22,9,roof);R(50,11,26,8,roof);R(76,18,25,9,roof);
        R(39,3,34,7,trim);R(43,5,26,3,'#f3e7d4');R(11,77,91,4,'#687c64');
        R(4,51,9,24,wood);R(2,46,14,7,'#e8d7bc');R(5,48,8,3,'#b993b1');
      }else{
        // Home: compact gabled cottage with chimney, porch and warm lit windows.
        const baseRoof='#aa86b5';
        R(7,35,98,8,trim);R(15,28,82,8,baseRoof);R(23,21,68,8,baseRoof);R(31,14,52,8,baseRoof);R(41,8,32,7,baseRoof);
        R(16,42,80,36,trim);R(21,46,70,31,wall);
        R(27,51,17,15,trim);R(30,54,11,9,glass);R(68,51,17,15,trim);R(71,54,11,9,glass);
        R(49,60,15,18,wood);R(53,63,7,14,'#d39a76');R(58,70,2,2,'#f1d28b');
        R(78,12,8,19,'#a36d59');R(80,8,10,5,'#7f5e57');R(8,77,96,4,'#71845e');
      }
    });
    return pixelImg('sc-pixel-building',src,type+' 建筑像素图');
  }
  function roomBackdropPng(type='studio'){
    const roomTypes=new Set(['home','cafe','shop','park','school','studio','bakery','library','flower','teahouse','pier','plaza','boutique','gallery','cinema','market','apartment']);
    if(roomTypes.has(type))return `assets/space-city/rooms/${type}.png`;
    const palettes={
      home:['#e8d9e7','#b18fa6','#8d746d','#f7e5c7'],cafe:['#ead8c2','#98735f','#78584d','#f7dfab'],shop:['#dce9e4','#9aa28a','#728b84','#f4e7c9'],
      park:['#cfe1ba','#89a979','#6d8f61','#e3d39a'],school:['#dce8e5','#9aac9a','#6f8d86','#d9c48e'],studio:['#ddd0e3','#a18aa5','#786b84','#d5c8b0'],
      bakery:['#f0d8c3','#bd866a','#8d5f52','#f6cf91'],library:['#d3ddc9','#927d65','#65775e','#ddc28f'],flower:['#f3dce5','#b7869b','#7f9a70','#f7d78b'],
      teahouse:['#dbe0c8','#a58b68','#75634f','#e7d2aa'],pier:['#c8e0e3','#88aeb1','#637f85','#f2d8a5'],plaza:['#e9e1c9','#b8a77e','#8d805f','#a6d4d3'],
      market:['#f3dfc4','#b88b65','#77584d','#f2c879'],apartment:['#e3dcec','#ad9ab4','#766a82','#a9d5d8'],boutique:['#f0dce8','#bb91a9','#8b6d83','#f7dfb6'],gallery:['#e9e3d8','#b8a995','#817468','#d9c1d2'],cinema:['#69758c','#4e5068','#393d55','#dfb978']
    };
    const [wall,floor,trim,accent]=palettes[type]||palettes.studio;
    return pixelCanvasUrl('room-backdrop-pixel-v2:'+type,384,288,(ctx,R)=>{
      const ink='#574e59',cream='#fff0d7',wood='#9a7056';
      R(0,0,384,288,wall);
      // upper wall panels and pixel trim
      R(0,0,384,10,trim);R(0,10,384,4,accent);R(0,190,384,9,trim);
      for(let x=12;x<384;x+=48){R(x,18,2,168,shadeRoom(wall,-8));R(x+3,18,1,168,'rgba(255,255,255,.18)');}
      // floor boards / tiles
      R(0,199,384,89,floor);R(0,199,384,5,ink);
      if(['library','gallery','cinema','boutique','studio','home'].includes(type)){
        for(let y=208;y<288;y+=20){R(0,y,384,2,shadeRoom(floor,-10));for(let x=(y%40?0:24);x<384;x+=48)R(x,y,2,20,shadeRoom(floor,-12));}
      }else{
        for(let y=208;y<288;y+=24){R(0,y,384,2,shadeRoom(floor,-9));for(let x=(y%48?0:24);x<384;x+=48)R(x,y,2,24,shadeRoom(floor,-10));}
      }
      // shared window frame; the landscape varies by shop type
      R(28,34,116,91,trim);R(34,40,104,79,ink);R(39,45,94,69,'#b9d2d1');
      const sky=type==='cinema'?'#69758c':type==='flower'?'#c4dfd0':type==='bakery'?'#f3d5a0':type==='pier'?'#91c8d4':type==='gallery'?'#c8d4df':'#a9d3df';
      R(42,48,88,35,sky);R(42,83,88,27,type==='pier'?'#78b6c4':type==='flower'?'#8ebc89':type==='bakery'?'#d5a16f':'#a6c18f');
      R(42,82,88,3,trim);R(90,45,4,69,ink);R(39,80,94,4,ink);
      R(22,128,128,5,trim);
      // door / entry frame on right
      R(300,91,60,108,ink);R(306,97,48,102,wood);R(311,104,38,76,shadeRoom(wood,18));R(338,148,5,5,accent);R(306,190,48,9,trim);
      // shop-specific wall fixtures / signs, all made from pixel rectangles
      if(type==='bakery'){
        R(178,30,116,56,ink);R(184,36,104,44,'#f6e4c9');R(192,43,88,5,'#bd8067');R(196,56,22,17,'#d99a72');R(224,53,25,20,'#f1c77f');R(255,56,23,17,'#d78d87');
        R(164,104,128,10,wood);for(let x=174;x<289;x+=28){R(x,82,18,21,cream);R(x+3,87,12,12,accent)}
      }else if(type==='library'){
        for(let x of [170,215,260,305]){R(x,26,35,145,ink);R(x+4,31,27,135,wood);for(let y=39;y<158;y+=37){R(x+5,y,25,3,trim);for(let k=0;k<4;k++)R(x+6+k*6,y-22,4,21,['#8ba8b8','#d49c79','#9aaf87','#b69bc1'][k]);}}
      }else if(type==='flower'){
        R(170,28,176,12,trim);for(let x=182;x<342;x+=31){R(x+10,38,4,34,'#688d62');R(x,32,24,12,['#e7a7bc','#f1d37d','#b8a7d1'][Math.floor(x/31)%3]);R(x+7,27,10,7,'#fff1d0');}
        for(let x=170;x<344;x+=42){R(x,140,27,43,ink);R(x+4,145,19,33,'#9dbe91');R(x+8,135,12,10,accent)}
      }else if(type==='cafe'){
        R(170,39,175,55,ink);R(176,45,163,43,'#d8b58b');R(191,54,45,24,'#9ec5c4');R(246,52,42,29,'#f6e7d1');R(300,53,27,28,'#d99b7c');
        R(170,103,178,8,wood);for(let x=182;x<340;x+=42){R(x,113,8,52,trim)}
      }else if(type==='teahouse'){
        R(169,36,178,13,wood);R(176,55,164,61,'#e7d4b5');for(let x=189;x<335;x+=36){R(x,57,4,57,trim);R(x+6,65,22,39,'#bfd5cf');}
        R(183,132,160,8,wood);R(196,141,18,20,'#f4dfb1');R(245,141,22,18,'#9bbec2');R(295,139,21,22,'#d6a7a8');
      }else if(type==='pier'){
        R(166,28,180,85,'#9bced7');R(166,100,180,13,'#719eaa');for(let x=175;x<350;x+=36){R(x,35,2,70,'#f1e1bc');R(x+2,35,2,70,'#7b9da2')}
        R(168,133,177,8,wood);R(176,145,162,31,'#b38a65');R(183,151,148,3,'#e1c08c');
      }else if(type==='plaza'||type==='park'){
        R(175,40,162,75,'#b4c996');for(let x=183;x<330;x+=48){R(x+9,22,5,45,'#78945f');R(x,20,23,18,'#83ab70');R(x+12,11,22,17,'#9cc487')}
        R(177,128,157,43,'#c7b58c');R(194,135,122,30,'#88c2c6');R(205,141,100,18,'#acd9d5');
      }else if(type==='boutique'){
        R(171,29,173,11,trim);for(let x=179;x<342;x+=41){R(x,49,7,110,ink);R(x+6,52,28,6,wood);R(x+7,59,25,68,['#e5b3c4','#b5cbd0','#d9c0e4'][Math.floor(x/41)%3]);R(x+10,65,19,55,cream)}
        R(175,163,166,7,wood);R(188,170,140,22,'#e6d5df');
      }else if(type==='gallery'){
        R(174,29,168,10,trim);for(let i=0;i<3;i++){let x=180+i*55;R(x,53,43,58,ink);R(x+5,58,33,48,['#e7c6d0','#b8cdd0','#d9c89a'][i]);R(x+10,64,23,35,['#bd879c','#87abb0','#a996bd'][i]);}
        R(176,135,163,7,wood);R(197,145,120,32,'#d6c9b8');R(242,139,27,6,trim);
      }else if(type==='cinema'){
        R(173,28,172,102,ink);R(181,36,156,85,'#3d465d');R(190,46,138,64,'#90a8c2');R(194,50,130,56,'#d9c5c1');
        for(let x=182;x<342;x+=32){R(x,138,20,36,'#755567');R(x+3,142,14,28,'#b57782');}
      }else if(type==='market'){
        R(168,28,180,12,'#76574c');for(let x=174;x<342;x+=42){R(x,45,35,94,'#6e5148');R(x+4,50,27,74,['#e2ad78','#d98f82','#d6bd87','#a5b98d'][Math.floor(x/42)%4]);R(x+7,58,21,28,'#fff0d2');R(x+7,93,21,4,'#89634e');R(x+8,106,19,14,'#f2d18f');}
        R(170,31,176,9,'#e7b56d');for(let x=179;x<343;x+=30)R(x,21,5,17,'#f4d991');
        R(176,151,164,9,'#8c6450');R(192,160,132,18,'#d7b48a');
      }else if(type==='apartment'){
        R(168,28,178,142,'#bcaebe');for(let x=176;x<343;x+=42){R(x,36,33,42,'#6b6276');R(x+4,41,25,32,'#a9c8d0');R(x,90,33,42,'#6b6276');R(x+4,95,25,32,'#a9c8d0');R(x,82,33,5,'#957a72');}
        R(170,142,175,9,'#8b746d');R(224,146,65,39,'#9b765f');R(233,151,47,34,'#d5bba0');R(246,166,18,19,'#876b62');
      }else if(type==='school'){
        R(171,31,174,10,trim);R(180,52,150,13,'#547562');R(186,75,24,23,'#e7d7ab');R(225,75,24,23,'#93b8c5');R(264,75,24,23,'#d99f82');
      }else if(type==='shop'){
        R(172,43,170,8,wood);for(let x=179;x<343;x+=40){R(x,57,31,91,ink);R(x+4,61,23,83,'#e9ddc4');R(x+7,69,16,12,accent);R(x+7,91,16,12,'#a6c4c0');R(x+7,114,16,12,'#d8a4b1');}
      }else if(type==='studio'){
        R(174,29,169,9,trim);R(179,49,63,82,ink);R(184,54,53,72,'#f0e5d5');R(191,61,20,17,'#d28fa6');R(213,85,18,23,'#8db8c0');R(251,43,83,11,wood);R(263,54,59,56,'#d2c3b1');
      }else{
        R(178,40,152,12,trim);R(184,62,140,48,accent);R(190,68,128,36,cream);
      }
      // ambient pixel lights and a visible store name plaque
      R(18,18,7,7,accent);R(154,18,7,7,accent);R(359,18,7,7,accent);
      R(154,178,74,12,ink);R(158,181,66,6,cream);
    });
  }
  function shadeRoom(hex,delta){
    const n=parseInt(String(hex).replace('#',''),16);if(!Number.isFinite(n))return hex;
    const r=clamp((n>>16)+delta,0,255),g=clamp(((n>>8)&255)+delta,0,255),b=clamp((n&255)+delta,0,255);
    return '#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
  }
  const FURNITURE_ASSET_MAP=Object.freeze({"书架":"0b6c0832f2","借阅书架":"2073dda1de","公告牌":"b93a4eb1b3","包花工作台":"6fb50f0033","厨房料理台":"dcc34dfae1","双人床":"abc13b3183","咖啡机":"778f3d1636","售票亭":"5fc4313e10","喷泉":"2352f2ee9e","图书墙":"e9c16d4431","夜市摊位":"4e0e19b34c","小吃车":"897a29609d","工作台":"1bb3393452","床":"1696a59602","床头柜":"8e5eb4c58d","影院座椅":"13f14f5d37","收银台":"5cbddd0ea2","救生圈架":"c951e2ac6a","服装架":"937dcc4bc9","服装模特":"4993171831","沙发":"9ffb45209e","浇水壶":"f8e865fe9d","灯笼架":"eca1921ba9","爆米花机":"afec353179","甜点展示柜":"b9c1d462d0","电影屏幕":"ca1a964d38","画作墙":"eb13976dfe","画架":"8883b50c26","盆栽架":"476a87408c","码头长椅":"4120c3c9ad","舞台":"479aa686eb","船桨柜":"ec3d1013c7","花坛":"823f7f4009","花桶架":"b1c48c4874","茶具展示柜":"9155e9b00d","茶席坐垫":"3bd02f7218","茶桌":"d82f44d199","茶炉":"8e838e772f","菜单招牌":"70df693351","落地灯":"de4ea37336","衣柜":"c6691d2ef9","观景座":"8cd24c67e9","试衣镜":"e233c6e250","课桌":"df4abd4519","长椅":"f81c8fc92b","阅读单椅":"648b0296ab","阅读桌":"f875f6b5a9","雕塑台":"f3f007964e","面包烤炉":"49f6a6f943","面包陈列架":"b0b9af90e5","鞋架":"83260ced35","餐桌":"3b4e34ad0b","饰品柜":"1afc6c1f77","鲜花展示台":"68f0b63a4b","黑板":"bdd8f7bb0d"});
  function furniturePng(name){
    const assetKey=FURNITURE_ASSET_MAP[String(name||'')];
    if(assetKey)return pixelImg('sc-pixel-furniture-asset',`assets/space-city/furniture/${assetKey}.png`,String(name)+' detailed pixel furniture');
    const src=pixelCanvasUrl('furniture-detail-v3:'+name,144,120,(ctx,baseRect)=>{
      const R=(x,y,w,h,c)=>baseRect(x*1.5,y*1.5,w*1.5,h*1.5,c);
      R(7,72,82,4,'#584b55');R(11,69,74,3,'#9e8b83');
      const outline='#66505c',wood='#b98763',woodLight='#d5a27a',woodDark='#805a48',cream='#f2e3cb',fabric='#b88eae',fabricLight='#d8b7d1',fabricDark='#8d6c91',metal='#7b858a',metalLight='#c2ccca';
      if(name==='床'){
        R(10,39,76,27,outline);R(14,36,68,28,wood);R(17,31,24,17,cream);R(19,33,20,10,'#fff7e8');R(42,39,36,21,fabric);R(45,42,29,4,fabricLight);R(48,51,24,2,fabricDark);R(8,64,10,8,woodDark);R(78,64,10,8,woodDark);R(14,37,4,24,woodLight);R(81,39,3,21,woodDark);R(17,58,60,3,'#a9789b');R(25,69,8,3,outline);R(65,69,8,3,outline);
      }else if(name==='沙发'){
        R(9,39,78,29,outline);R(14,43,68,21,fabric);R(17,29,62,20,fabricDark);R(21,33,25,14,fabricLight);R(50,33,25,14,'#cba9ca');R(5,38,13,30,outline);R(8,42,8,21,fabric);R(78,38,13,30,outline);R(81,42,8,21,fabric);R(18,64,9,7,woodDark);R(69,64,9,7,woodDark);R(25,37,12,2,'#f1dbe9');R(56,37,12,2,'#f1dbe9');
      }else if(name==='餐桌'||name==='课桌'||name==='书桌'||name==='工作台'){
        R(17,43,9,28,woodDark);R(70,43,9,28,woodDark);R(12,31,72,15,outline);R(15,32,66,9,woodLight);R(19,34,55,2,'#e7bd91');R(22,43,4,24,wood);R(70,43,4,24,wood);R(38,23,22,7,cream);R(41,25,16,2,'#fff7e6');
        if(name!=='餐桌'){R(36,17,27,7,metal);R(38,19,23,3,metalLight);R(43,48,10,3,woodDark);}
        if(name==='工作台'){R(31,13,34,12,'#93b5ae');R(34,16,28,6,'#d2e5d8');R(45,17,6,3,'#586d6c');}
      }else if(name==='书架'){
        R(16,7,64,68,outline);R(20,11,56,60,wood);R(23,31,50,5,woodDark);R(23,51,50,5,woodDark);R(24,14,10,15,'#9fb8cb');R(36,12,9,17,'#d9a27d');R(47,16,10,13,'#88a77e');R(60,13,10,16,'#b7a0c6');R(25,35,12,14,'#e0c68f');R(40,34,10,15,'#9584ae');R(54,36,17,13,'#9fc0c5');R(25,55,12,13,'#ce9b85');R(41,55,10,13,'#e6d8b6');R(56,55,14,13,'#96ad88');R(18,8,4,66,woodLight);
      }else if(name==='咖啡机'){
        R(22,13,52,57,outline);R(26,17,44,49,metal);R(31,22,34,19,'#d5e5df');R(34,25,28,12,'#829d9a');R(38,28,18,6,'#e9f0df');R(33,45,30,6,metal);R(41,52,14,5,metalLight);R(40,58,20,11,cream);R(43,61,14,3,'#b98577');R(46,42,4,8,woodDark);R(65,47,5,5,'#d9b56f');R(17,68,62,4,outline);
      }else if(name==='服装架'){
        R(15,13,66,5,outline);R(19,18,5,48,metal);R(72,18,5,48,metal);R(12,65,17,5,outline);R(68,65,17,5,outline);R(22,21,51,3,metalLight);
        const clothes=[['#d9a8bd',25],['#9ebbd0',41],['#c9b1d8',57]];
        for(const [c,x] of clothes){R(x,21,3,7,woodDark);R(x-4,27,11,4,outline);R(x-3,30,9,25,outline);R(x-2,32,7,21,c);R(x-4,52,3,7,c);R(x+5,52,3,7,c);R(x-2,31,2,12,'#f7e7e7');}
      }else if(name==='试衣镜'){
        R(24,5,48,67,outline);R(28,9,40,58,'#b5ced0');R(31,12,34,52,'#dce9df');R(33,15,13,20,'#f6f4e7');R(49,18,12,27,'#c3d8d7');R(34,44,8,17,'#a8c4c0');R(18,72,60,4,woodDark);R(31,67,34,5,wood);
      }else if(name==='收银台'){
        R(10,36,77,34,outline);R(14,40,69,27,wood);R(18,44,58,5,woodLight);R(18,53,58,10,woodDark);R(27,55,17,5,'#f0d8be');R(22,28,33,12,metal);R(26,31,25,6,'#b8d5d1');R(57,25,23,12,outline);R(60,28,17,6,'#f3e4bd');R(63,48,4,5,'#d5a46e');
      }else if(name==='长椅'){
        R(17,35,62,9,outline);R(20,37,56,5,woodLight);R(17,49,62,9,outline);R(20,51,56,5,wood);R(24,58,7,14,woodDark);R(65,58,7,14,woodDark);R(12,43,5,14,outline);R(79,43,5,14,outline);R(22,33,52,2,'#e2c49c');
      }else if(name==='喷泉'){
        R(11,56,74,17,outline);R(15,59,66,10,'#8ab9c4');R(20,56,55,3,'#b7dce0');R(27,45,42,11,outline);R(31,47,34,6,'#a8d3d8');R(42,24,12,22,'#76aebc');R(38,18,20,7,'#8fc6d0');R(44,10,8,9,'#b9e0df');R(46,4,4,7,'#d5ece3');R(21,54,7,3,'#d7edf0');R(68,54,7,3,'#d7edf0');
      }else if(name==='花坛'){
        R(9,49,78,23,outline);R(13,53,70,15,'#9b765c');R(15,50,66,4,'#c08c69');
        const flowers=[['#d8a6bd',18,30],['#edc977',43,19],['#c9b5db',66,29],['#e0a6a1',36,34],['#f3dfb4',58,38]];
        for(const [c,x,y] of flowers){R(x+5,y+7,4,15,'#689264');R(x,y,14,8,c);R(x+4,y-3,6,5,'#f3d986');R(x+3,y+3,8,5,c);}
      }else if(name==='黑板'){
        R(8,7,80,61,outline);R(14,13,68,48,'#496f5d');R(18,18,30,3,'#dfe7ce');R(18,30,44,3,'#e8e6d2');R(18,42,36,3,'#dfe7ce');R(40,69,16,5,woodDark);R(18,62,60,4,wood);R(61,19,12,4,'#dce6d0');
      }else if(name==='画架'){
        R(44,13,8,58,woodDark);R(23,68,8,7,woodDark);R(65,68,8,7,woodDark);R(28,60,19,4,wood);R(49,60,19,4,wood);R(47,8,4,8,woodLight);
        R(24,17,48,42,outline);R(28,21,40,34,cream);R(33,42,8,7,'#c28dac');R(42,33,8,10,'#86aab6');R(52,27,10,10,'#d99c82');R(32,23,15,4,'#b3c6a0');
      }else if(name==='面包烤炉'){
        R(11,19,74,54,outline);R(16,24,64,44,'#b87861');R(21,30,54,30,'#e7b98c');R(26,35,44,20,'#4e414a');R(30,39,36,13,'#d78d69');R(32,41,30,8,'#f3c98c');R(37,12,24,8,metal);R(42,15,14,4,metalLight);R(16,70,64,4,woodDark);R(75,30,6,16,'#e8c18f');
      }else if(name==='甜点展示柜'){
        R(10,43,78,29,outline);R(14,47,70,21,'#a8c9c8');R(17,50,64,15,'#f9ead5');R(18,35,62,9,wood);R(20,25,58,11,metalLight);R(22,29,54,6,'#fff7e7');R(23,52,13,9,'#eaa3ae');R(43,51,13,10,'#e8c782');R(64,51,12,9,'#c6a5d5');R(14,69,70,5,woodDark);
      }else if(name==='面包陈列架'){
        R(13,13,70,62,outline);R(18,18,60,54,wood);R(22,32,52,5,woodDark);R(22,49,52,5,woodDark);R(24,24,12,7,'#d8a36f');R(39,23,12,8,'#e5bd80');R(56,24,13,7,'#c98975');R(25,39,13,8,'#d9a16f');R(43,39,12,8,'#edc78f');R(59,39,11,8,'#d18b74');R(23,57,50,10,'#e9c795');
      }else if(name==='阅读桌'||name==='茶桌'){
        R(18,42,10,29,woodDark);R(68,42,10,29,woodDark);R(10,31,76,15,outline);R(14,34,68,8,woodLight);R(22,30,16,5,'#f3e3c6');R(26,25,8,6,'#d7a06e');R(52,23,15,8,'#9ac2c6');R(56,25,7,4,'#f5e5c8');R(14,47,68,3,wood);
      }else if(name==='阅读单椅'||name==='茶席坐垫'){
        R(20,31,56,38,outline);R(24,35,48,29,fabricDark);R(27,38,42,22,fabricLight);R(15,43,12,24,woodDark);R(69,43,12,24,woodDark);R(25,65,8,8,woodDark);R(65,65,8,8,woodDark);R(37,42,22,12,'#f4e7d9');
      }else if(name==='图书墙'||name==='借阅书架'){
        R(12,6,72,69,outline);R(17,11,62,59,wood);for(let y of [29,48,64])R(19,y,58,4,woodDark);const bookColors=['#8eacc0','#d8a17e','#92ae8a','#b69ac8','#e4c77f'];for(let row=0;row<3;row++)for(let i=0;i<5;i++){R(21+i*11,13+row*19+(i%2),8,13,bookColors[(i+row)%bookColors.length]);R(22+i*11,14+row*19+(i%2),2,10,'#fff0da')}
      }else if(name==='鲜花展示台'||name==='花桶架'){
        R(12,52,76,20,outline);R(17,56,66,12,wood);R(18,48,64,5,woodLight);for(let i=0;i<5;i++){const x=20+i*13,c=['#e5a5ba','#f0d184','#b7a6d2','#d88f83','#a8c99b'][i];R(x+3,30,3,20,'#688b63');R(x,24+(i%2)*4,10,9,c);R(x+3,21+(i%2)*4,5,5,'#fff0d0')}
      }else if(name==='包花工作台'){
        R(14,44,68,29,outline);R(18,48,60,20,woodLight);R(25,34,20,11,'#f4e9dc');R(28,36,14,7,'#e6a6bc');R(50,33,22,13,'#e4cf9f');R(55,36,12,7,'#fff0d3');R(18,69,60,4,woodDark);R(43,28,3,16,'#8c9e79');R(41,23,7,7,'#d88fa7');
      }else if(name==='盆栽架'){
        R(16,18,64,6,woodDark);R(20,24,7,44,wood);R(69,24,7,44,wood);R(13,42,70,5,woodDark);R(23,11,15,9,'#9bbf91');R(42,9,15,11,'#b7a5c9');R(60,12,15,8,'#e8c98d');R(24,20,13,10,'#bd8d78');R(43,19,13,11,'#a3bf96');R(61,21,12,9,'#d4a2b4');
      }else if(name==='浇水壶'){
        R(23,29,42,34,outline);R(28,34,32,24,'#8db8c0');R(57,35,22,7,metal);R(70,37,12,5,metalLight);R(18,37,11,5,outline);R(16,33,5,13,metal);R(33,23,22,7,metal);R(37,25,14,3,metalLight);R(28,61,32,5,woodDark);
      }else if(name==='茶炉'||name==='咖啡烘焙机'){
        R(17,25,62,48,outline);R(22,30,52,38,metal);R(27,37,42,20,'#d7e5dc');R(31,42,34,10,'#8d6d66');R(34,57,28,5,metalLight);R(40,15,18,10,woodDark);R(44,18,10,4,'#f2d7a2');R(12,69,72,4,woodDark);
      }else if(name==='茶具展示柜'){
        R(15,40,66,32,outline);R(19,44,58,24,wood);R(23,26,50,12,metal);R(26,29,44,7,'#f4e9d4');R(30,49,13,13,'#e6d0b1');R(48,49,13,13,'#b5d0d1');R(64,50,9,12,'#d9a0a7');R(18,68,62,4,woodDark);
      }else if(name==='码头长椅'||name==='观景座'){
        R(17,37,62,10,outline);R(21,40,54,5,woodLight);R(17,51,62,9,outline);R(21,53,54,5,wood);R(24,59,7,13,woodDark);R(65,59,7,13,woodDark);R(12,44,5,13,outline);R(79,44,5,13,outline);R(40,31,16,4,'#8fbfc9');
      }else if(name==='救生圈架'||name==='船桨柜'){
        R(17,13,62,62,outline);R(22,18,52,52,wood);R(32,25,32,32,'#f4eee1');R(36,29,24,24,'#d77e77');R(43,29,10,24,'#f4eee1');R(32,38,32,7,'#f4eee1');R(24,65,48,5,woodDark);
      }else if(name==='公告牌'||name==='画作墙'){
        R(11,8,74,58,outline);R(16,13,64,48,'#f3e6cf');R(20,18,23,17,'#d69caf');R(47,18,27,17,'#9ec4c7');R(20,40,22,14,'#b4a0c7');R(47,40,27,14,'#e4c77e');R(36,67,22,7,woodDark);
      }else if(name==='服装模特'){
        R(42,8,12,10,outline);R(45,11,6,5,'#e7c1a9');R(31,19,34,7,outline);R(25,26,46,5,outline);R(29,31,38,30,'#d99fb8');R(32,34,32,22,'#f4dbe5');R(43,61,6,10,woodDark);R(27,71,44,4,outline);
      }else if(name==='鞋架'){
        R(14,10,68,6,woodDark);R(18,16,6,53,wood);R(72,16,6,53,wood);R(16,34,64,5,woodDark);R(16,53,64,5,woodDark);for(let i=0;i<3;i++){R(25+i*17,24,12,8,['#d6a8bb','#a6becd','#d8bd8a'][i]);R(25+i*17,43,12,8,['#9aaec2','#c9a0aa','#d3b98c'][i])}
      }else if(name==='饰品柜'){
        R(12,20,76,54,outline);R(17,25,66,42,'#bdd3d3');R(21,30,58,32,'#f5e9d8');for(let i=0;i<4;i++){R(25+i*14,38,7,9,['#df9eb5','#d9be77','#a7a1cf','#92b8b3'][i]);R(27+i*14,31,3,6,'#e9d6a8')}
      }else if(name==='雕塑台'){
        R(20,56,56,17,outline);R(24,60,48,9,'#d9c4a9');R(38,21,22,35,outline);R(42,25,14,27,'#c5a7b9');R(39,14,20,13,'#ddc4aa');R(44,5,10,12,'#b4a1bd');R(30,72,36,3,woodDark);
      }else if(name==='电影屏幕'){
        R(9,11,78,50,outline);R(14,16,68,40,'#4b5570');R(18,20,60,32,'#9bb8c5');R(24,24,48,24,'#e4cad0');R(36,28,24,15,'#f5e6c7');R(43,61,10,12,woodDark);R(22,72,48,4,outline);
      }else if(name==='影院座椅'){
        for(let i=0;i<3;i++){const x=13+i*27;R(x,32,22,30,outline);R(x+3,35,16,22,['#a96e7e','#8c7fa7','#7189a2'][i]);R(x,58,22,7,woodDark);R(x+2,64,5,9,woodDark);R(x+15,64,5,9,woodDark)}
      }else if(name==='爆米花机'){
        R(22,16,52,57,outline);R(26,20,44,42,'#c67f79');R(30,24,36,32,'#f7e8d0');R(33,28,6,19,'#d87f78');R(44,28,6,19,'#fff1db');R(55,28,6,19,'#d87f78');R(29,8,38,9,'#e7c17a');R(35,4,26,7,'#fff0cf');R(16,70,64,4,woodDark);
      }else if(name==='售票亭'){
        R(13,29,72,44,outline);R(18,34,62,34,'#d5a27c');R(23,39,52,17,'#a6c9c8');R(28,43,42,9,'#f4e8cf');R(36,58,24,8,woodDark);R(17,22,64,8,'#d98b9f');R(23,13,52,9,'#f2e4c6');R(44,14,10,6,'#9d829f');
      }else if(name==='夜市摊位'){
        R(8,29,84,7,outline);R(12,36,76,6,woodLight);for(let x=14;x<88;x+=12)R(x,36,7,7,x%24?'#edaaa0':'#f3d184');
        R(16,44,72,26,woodDark);R(20,48,64,18,'#f7e8cf');R(23,51,20,12,'#d88673');R(49,50,27,13,'#e6bb72');
        R(18,69,8,9,woodDark);R(74,69,8,9,woodDark);R(43,22,14,7,'#f6d9aa');R(47,15,6,8,'#8c6c5c');
      }else if(name==='小吃车'){
        R(9,36,82,33,outline);R(14,41,72,22,'#f4d5a2');R(18,45,64,14,'#fff1d4');R(20,69,11,11,outline);R(69,69,11,11,outline);R(22,72,7,7,metalLight);R(72,72,7,7,metalLight);
        R(13,27,76,8,'#d98d87');R(19,20,64,8,'#f4d28b');R(42,10,16,9,metal);R(45,12,10,4,metalLight);R(16,32,68,2,cream);
      }else if(name==='灯笼架'){
        R(45,7,7,70,woodDark);R(17,15,62,5,wood);for(const x of [20,43,66]){R(x,23,14,19,outline);R(x+2,25,10,14,'#eaa16f');R(x+4,28,6,8,'#ffdfa2');R(x+5,42,4,6,woodDark)}
        R(21,77,58,4,outline);R(30,10,35,3,woodLight);
      }else if(name==='菜单招牌'){
        R(14,9,72,64,outline);R(19,14,62,54,'#f6e7cc');R(24,20,52,5,'#d98e7e');R(26,32,47,3,'#9a806e');R(26,43,47,3,'#9a806e');R(26,54,36,3,'#9a806e');R(43,73,14,8,woodDark);
      }else if(name==='床头柜'){
        R(22,31,56,44,outline);R(27,36,46,34,wood);R(27,52,46,4,woodDark);R(43,56,13,9,woodLight);R(44,38,12,8,'#c8a4b4');R(45,74,10,5,woodDark);
      }else if(name==='落地灯'){
        R(45,21,7,52,woodDark);R(25,11,48,13,outline);R(29,14,40,8,'#f5dfa0');R(37,5,24,9,'#fff2c9');R(35,73,28,5,outline);R(42,68,13,5,wood);
      }else if(name==='厨房料理台'){
        R(9,36,82,38,outline);R(14,40,72,28,'#a9c7c4');R(18,45,31,10,'#eee7d8');R(55,45,25,10,'#f0d9ad');R(19,70,10,8,woodDark);R(74,70,10,8,woodDark);R(18,35,65,3,'#fff2dc');R(24,49,18,2,'#d5c6bb');
      }else if(name==='双人床'){
        R(8,31,84,47,outline);R(13,36,74,37,'#b997ae');R(17,40,28,15,'#fff0df');R(49,40,28,15,'#fff0df');R(16,59,70,10,'#d8bdcd');R(13,76,9,6,woodDark);R(78,76,9,6,woodDark);R(17,57,65,2,'#f4e6e8');
      }else if(name==='衣柜'){
        R(18,7,64,72,outline);R(23,12,54,63,wood);R(49,12,3,63,woodDark);R(28,22,16,30,'#d8b9c9');R(56,22,16,30,'#b9cfd3');R(32,27,8,18,'#f0e4d9');R(60,27,8,18,'#f0e4d9');R(44,42,4,5,'#f2d38a');R(23,14,54,3,woodLight);
      }else{
        R(15,33,66,15,outline);R(19,36,58,8,woodLight);R(22,48,7,23,woodDark);R(67,48,7,23,woodDark);R(35,18,26,12,metal);R(39,22,18,4,metalLight);
      }
      // Fine pixel material pass: grain, bevels, fabric seams, glass reflections and metal glints.
      if(/桌|台|架|柜|床|椅|沙发|长椅|书架/.test(name)){
        R(15,32,64,1,'#f0d4ad');R(16,35,1,8,'#fff0d9');R(78,36,1,9,'#805f50');
      }
      if(/沙发|单椅|座椅|床|坐垫/.test(name)){
        R(25,36,1,16,'#f0d9e8');R(69,36,1,16,'#866987');R(31,58,25,1,'#f3dfea');
      }
      if(/书架|图书墙|借阅/.test(name)){
        for(let y of [28,47,63])R(21,y,53,1,'#f0d7b4');
        for(let x of [30,44,58,70])R(x,13,1,46,'#fff0dc');
      }
      if(/咖啡|烤炉|茶炉|展示柜|爆米花/.test(name)){
        R(28,24,36,2,'#fff2d7');R(31,28,3,18,'#ffffff');R(63,31,2,17,'#fff2d7');
      }
      if(/花|盆栽/.test(name)){
        for(let x of [24,42,60]){R(x,24,2,14,'#6b9b69');R(x-3,22,8,3,'#fff1d0');}
      }
    });
    return pixelImg('sc-pixel-furniture',src,name+' 像素家具');
  }
  function furnitureList(type){
    const lists={
      home:[['床',22,72],['沙发',52,73],['餐桌',79,54],['书架',23,33],['服装架',74,32]],
      apartment:[['双人床',22,72],['衣柜',78,38],['床头柜',24,35],['落地灯',79,73],['厨房料理台',52,34]],
      market:[['夜市摊位',22,40],['小吃车',76,40],['灯笼架',22,75],['菜单招牌',76,75],['收银台',50,28]],
      cafe:[['咖啡机',77,34],['甜点展示柜',27,36],['茶桌',27,72],['阅读单椅',58,73],['公告牌',78,25]],
      shop:[['服装架',27,37],['试衣镜',70,37],['收银台',50,72],['鞋架',77,65],['饰品柜',22,67]],
      park:[['长椅',28,67],['喷泉',70,45],['花坛',50,78],['观景座',22,35],['花桶架',78,27]],
      school:[['课桌',26,63],['黑板',50,32],['图书墙',77,62],['阅读桌',25,31],['公告牌',78,27]],
      studio:[['画架',30,43],['沙发',70,72],['工作台',71,34],['画作墙',24,72],['雕塑台',49,26]],
      bakery:[['面包烤炉',23,45],['甜点展示柜',72,45],['面包陈列架',25,73],['收银台',73,75],['茶桌',48,27]],
      library:[['图书墙',22,40],['借阅书架',78,40],['阅读桌',49,72],['阅读单椅',23,75],['公告牌',78,75]],
      flower:[['鲜花展示台',23,48],['花桶架',73,48],['包花工作台',49,76],['盆栽架',75,25],['浇水壶',22,25]],
      teahouse:[['茶炉',23,42],['茶桌',70,55],['茶具展示柜',25,76],['茶席坐垫',69,78],['观景座',50,27]],
      pier:[['码头长椅',24,70],['救生圈架',75,42],['船桨柜',24,35],['观景座',73,76],['公告牌',48,25]],
      plaza:[['喷泉',50,48],['长椅',20,76],['花坛',80,76],['舞台',50,23],['公告牌',18,28]],
      boutique:[['服装架',22,41],['服装模特',70,40],['试衣镜',22,74],['鞋架',72,74],['饰品柜',50,25]],
      gallery:[['画作墙',22,28],['画架',70,45],['雕塑台',50,75],['阅读单椅',22,77],['工作台',76,76]],
      cinema:[['电影屏幕',50,26],['影院座椅',50,61],['售票亭',21,78],['爆米花机',79,78],['公告牌',20,30]]
    };
    return lists[type]||lists.studio;
  }
  function renderCityList(){const box=$('scCityList');if(!box)return;box.innerHTML=worlds.length?worlds.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(w=>`<article class="sc-city-card"><div><b>${esc(w.name)}</b><small>${(w.residents||[]).length} 位居民 · ${esc(dateLabel(w.worldNow||w.createdAt))} · 更新 ${esc(new Date(w.updatedAt||w.createdAt).toLocaleDateString())}</small></div><button class="sc-btn sc-primary" data-sc-action="enter-city" data-id="${esc(w.id)}">进入</button><button class="sc-btn sc-soft" data-sc-action="export-one" data-id="${esc(w.id)}">备份</button></article>`).join(''):'<div class="sc-note">还没有城市。创建一座城市，选择主页 CHAR 加入，居民会从第一天开始自主生活。</div>'}
  function renderContactChoices(){const box=$('scContactChoices');if(!box)return;const list=people();box.innerHTML=list.length?list.map(p=>`<label class="sc-choice"><input type="checkbox" value="${esc(p.id)}"><span><b>${esc(p.name)}</b><br><small>${esc(p.role||'主页 CHAR')}</small></span></label>`).join(''):'<div class="sc-note">主页还没有 CHAR，可以稍后再添加。</div>';const sel=$('scPersonaSelect');const ps=personas();document.querySelector('#scCreatePanel .sc-persona-warning')?.remove();sel.innerHTML='<option value="">请选择你创建的自设</option>'+ps.map(p=>`<option value="${esc(p.id)}">${esc(p.name||'未命名自设')}</option>`).join('');if(!ps.length){sel.disabled=true;sel.insertAdjacentHTML('afterend','<p class="sc-note sc-persona-warning">当前主页没有可用自设。请先到主页【自设】创建一个角色，再回来建立城市。</p>')}else{sel.disabled=false;document.querySelector('#scCreatePanel .sc-persona-warning')?.remove()}}
  function setTab(tab){currentScreen=tab;['map','residents','relations','records','settings'].forEach(k=>{$('scView'+k[0].toUpperCase()+k.slice(1)).hidden=k!==tab});document.querySelectorAll('#scWorld .sc-tabs [data-sc-tab]').forEach(b=>b.classList.toggle('active',b.dataset.scTab===tab));if(tab==='residents')renderResidents();if(tab==='relations')renderRelations();if(tab==='records')renderRecords('logs');if(tab==='settings')fillSettings()}
  function normalizePlayerResident(){
    if(!world)return;
    const old=world.residents.find(r=>r.kind==='user');if(!old)return;
    const linked=personas().find(p=>String(p.id)===String(old.sourceId||world.personaRef?.id||''));
    if(linked){old.sourceId=linked.id;old.name=linked.name;old.age=Number(linked.age)||old.age||24;old.role=linked.role||'用户自设';old.personality=linked.personality||linked.description||'';old.avatar=linked.avatar||'';old.personaSnapshot=clone(linked);world.personaRef={id:linked.id,snapshot:clone(linked)};return}
    if(!old.sourceId||!old.personaSnapshot){
      const exact=personas().find(p=>String(p.name||'').trim()===String(old.name||'').trim());
      if(exact){old.sourceId=exact.id;old.name=exact.name;old.age=Number(exact.age)||old.age||24;old.role=exact.role||'用户自设';old.personality=exact.personality||exact.description||'';old.avatar=exact.avatar||'';old.personaSnapshot=clone(exact);world.personaRef={id:exact.id,snapshot:clone(exact)};return}
      world.residents=world.residents.filter(r=>r.id!==old.id);
      world.relationships=(world.relationships||[]).filter(r=>r.a!==old.id&&r.b!==old.id);
      (world.families||[]).forEach(f=>f.memberIds=(f.memberIds||[]).filter(x=>x!==old.id));
      world.currentController=world.residents[0]?.id||'';
      log('移除未关联的默认用户角色','旧版本自动生成的「'+old.name+'」不是主页自设，已从城市居民中移除。请通过【添加居民 → 添加用户自设】选择你自己创建的角色。','system');
      world._needsPersonaNotice=true;
    }
  }
  function openWorld(id){const found=worlds.find(w=>w.id===id);if(!found)return;world=found;activeId=id;world.settings={...clone(DEFAULT_SETTINGS),...(world.settings||{})};if(!world.map)world.map={buildings:clone(BUILDINGS),unlockedAreas:['中心城区']};if(!Array.isArray(world.map.buildings))world.map.buildings=clone(BUILDINGS);ensureHybridMap(world);if(!Array.isArray(world.residents))world.residents=[];if(!Array.isArray(world.relationships))world.relationships=[];if(!Array.isArray(world.families))world.families=[];if(!Array.isArray(world.logs))world.logs=[];if(!world.worldNow)world.worldNow=now();if(!world.lastRealAt)world.lastRealAt=now();normalizePlayerResident();normalizeLivingData();normalizePixelLooks();normalizeExistingCoupleHomes();const needsPersonaNotice=!!world._needsPersonaNotice;delete world._needsPersonaNotice;$('space').classList.add('sc-city-immersive');$('scLobby').hidden=true;$('scCreatePanel').hidden=true;$('lrSpaceV2Directory').hidden=false;$('scWorld').hidden=false;$('scInterior').hidden=true;$('scWorldName').textContent=world.name;$('scWorldDate').textContent=dateLabel(world.worldNow);setTab('map');renderMap();advanceTime();renderMap();renderLatestLogs();fillController();persist();startTicker();if(needsPersonaNotice)notify('旧版自动生成的用户角色已移除，请添加你在主页创建的自设。')}
  function createCity(){const personaId=$('scPersonaSelect').value;const persona=personas().find(p=>String(p.id)===String(personaId));if(!persona){notify('请先在主页创建并选择一个自设，SPACE CITY 不会自动生成用户角色。');return}const name=$('scNewCityName').value.trim()||'我的像素城市';const ids=[...document.querySelectorAll('#scContactChoices input:checked')].map(x=>x.value);const w=worldTemplate(name,ids,personaId);worlds.push(w);activeId=w.id;world=w;persist().then(ok=>{if(ok){renderCityList();openWorld(w.id);notify('城市创建成功！已使用你选择的主页自设。')}else notify('城市创建失败，请检查浏览器存储。')})}
  const SYSTEM_BUILDING_IDS=new Set([...BUILDINGS,...EXPANSION_BUILDINGS].map(b=>String(b.id)));
  function isUserCreatedBuilding(b){
    if(!b)return false;
    const id=String(b.id||'');
    return b.createdByUser===true||b.isCustom===true||b.custom===true||b.userCreated===true||
      /^(building|custom|user-store|store-user|user-building)[-_]/i.test(id)||
      (!!b.createdAt&&!SYSTEM_BUILDING_IDS.has(id)&&b.system!==true);
  }
  function renderMap(){
    if(!world)return;
    ensureHybridMap(world);
    $('scWorldName').textContent=world.name;
    $('scWorldDate').textContent=dateLabel(world.worldNow);
    $('scClock').textContent=timeLabel(world.worldNow);
    $('scWeather').textContent=({sunny:'☀ 晴天',cloudy:'☁ 多云',rain:'☂ 下雨',snow:'❄ 下雪',wind:'༄ 微风'}[world.settings.weather]||'☀ 晴天');
    $('scSeason').textContent=({spring:'春季',summer:'夏季',autumn:'秋季',winter:'冬季'}[world.settings.season]||'春季');
    $('scResidentCount').textContent=world.residents.length+' 位居民';
    $('scAreaName').textContent=world.map.activeArea||'中心城区';
    const areaSelect=$('scAreaSelect');
    if(areaSelect){
      areaSelect.innerHTML=(world.map.unlockedAreas||['中心城区']).map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('');
      areaSelect.value=world.map.activeArea||'中心城区';
    }
    const activeArea=world.map.activeArea||'中心城区';
    // Re-resolve distinctive legacy names at render time as a final safety net.
    (world.map.buildings||[]).forEach(b=>{
      const inferred=inferLegacyBuildingArea(b);
      if(inferred!=='中心城区')b.area=inferred;
      else if(!b.area)b.area='中心城区';
    });
    // Explicitly bucket older custom stores by their visible names; never leave
    // expansion venues in the central district just because an old save lacks area.
    const forcedArea=(b)=>{
      const n=String(b?.name||'')+' '+String(b?.desc||'');
      if(/碧波海景公寓|公寓|住宅|宿舍/.test(n))return '生活街区';
      if(/盛夏烟火夜市|夜市|小吃市集/.test(n))return '河畔公园';
      if(/跃动青春广场|广场|喷泉|海岸|海景|码头|河畔|海滨/.test(n))return '河畔公园';
      if(/晚风郁林海岸/.test(n))return '河畔公园';
      if(/潮汐文创街区|文创街区|文创|画廊|影院|精品店/.test(n))return '文创街区';
      if(/听海回音图书馆|图书馆|阅览|书店|花店|花艺|面包房/.test(n))return '生活街区';
      return inferLegacyBuildingArea(b);
    };
    (world.map.buildings||[]).forEach(b=>{const a=forcedArea(b);if(a!=='中心城区')b.area=a;else if(!b.area)b.area='中心城区';});
    const buildings=(world.map.buildings||[]).filter(x=>(x.area||'中心城区')===activeArea);
    const town=$('scTownMap');
    const rows=Math.max(1,Math.ceil(buildings.length/3));
    const mapHeight=Math.max(590,145+rows*154+Math.max(0,rows-1)*12);
    if(town){
      town.dataset.area=activeArea;
      town.dataset.season=world.settings.season||world.map.season||'spring';
      town.dataset.weather=world.settings.weather||world.map.weather||'sunny';
      town.style.setProperty('height',mapHeight+'px','important');
      town.style.setProperty('min-height',mapHeight+'px','important');
      town.style.setProperty('max-height','none','important');
      town.style.setProperty('overflow','hidden','important');
    }
    const decor=$('scMapDecor');
    if(decor)decor.innerHTML=mapDecorationMarkup(activeArea,world.settings.season||'spring');
    const fx=$('scMapFx');
    if(fx){fx.dataset.weather=world.settings.weather||'sunny';fx.dataset.season=world.settings.season||'spring';}
    const b=$('scBuildings');
    if(b){
      b.innerHTML=buildings.map((item,index)=>{
        return `<div class="sc-building-wrap" data-sc-building-wrap="${esc(item.id)}">
          <button class="sc-building" data-sc-building="${esc(item.id)}" aria-label="进入${esc(item.name)}">
            <span class="sc-building-art">${buildingPng(resolveBuildingType(item))}</span>
            <b>${esc(item.name)}</b><small>${esc(item.open||'全天')}</small>
          </button>
          ${isUserCreatedBuilding(item)?`<button class="sc-building-delete" data-sc-action="delete-building" data-id="${esc(item.id)}" aria-label="删除${esc(item.name)}" title="删除自建店面">×</button>`:''}
        </div>`;
      }).join('');
      // Inline important styles beat older absolute-position layout rules in legacy CSS.
      const set=(k,v)=>b.style.setProperty(k,v,'important');
      // Let the building grid participate in normal layout flow. The old absolute
      // overlay was vulnerable to inherited transforms and stacked every custom venue.
      set('position','relative');set('inset','auto');set('left','auto');set('top','auto');
      set('width','100%');set('height','auto');set('min-height','0');set('display','grid');
      set('grid-template-columns','repeat(3,minmax(0,1fr))');set('grid-template-rows','none');
      set('grid-auto-rows','144px');set('grid-auto-flow','row');set('align-content','start');set('justify-items','stretch');set('align-items','stretch');
      set('gap','12px 8px');set('padding','8px 6px 118px');set('margin','0');set('box-sizing','border-box');set('overflow','visible');set('z-index','4');set('pointer-events','none');
      b.querySelectorAll('.sc-building-wrap').forEach(w=>{w.style.setProperty('position','relative','important');w.style.setProperty('inset','auto','important');w.style.setProperty('left','auto','important');w.style.setProperty('top','auto','important');w.style.setProperty('transform','none','important');w.style.setProperty('width','100%','important');w.style.setProperty('height','144px','important');w.style.setProperty('min-height','144px','important');w.style.setProperty('max-width','none','important');w.style.setProperty('min-width','0','important');w.style.setProperty('pointer-events','none','important');});
      b.querySelectorAll('.sc-building').forEach(btn=>{btn.style.setProperty('position','relative','important');btn.style.setProperty('display','grid','important');btn.style.setProperty('grid-template-rows','92px auto auto','important');btn.style.setProperty('align-content','end','important');btn.style.setProperty('justify-items','center','important');btn.style.setProperty('width','100%','important');btn.style.setProperty('height','144px','important');btn.style.setProperty('min-height','144px','important');btn.style.setProperty('max-width','none','important');btn.style.setProperty('transform','none','important');btn.style.setProperty('padding','5px 3px 7px','important');btn.style.setProperty('overflow','visible','important');btn.style.setProperty('pointer-events','auto','important');});
      b.querySelectorAll('.sc-building-art').forEach(art=>{art.style.setProperty('display','grid','important');art.style.setProperty('width','100%','important');art.style.setProperty('height','92px','important');art.style.setProperty('align-items','end','important');art.style.setProperty('justify-items','center','important');});
      b.querySelectorAll('.sc-building-art img,.sc-building-pixel-asset').forEach(img=>{img.style.setProperty('width','100%','important');img.style.setProperty('height','90px','important');img.style.setProperty('object-fit','contain','important');img.style.setProperty('image-rendering','pixelated','important');});
      b.querySelectorAll('.sc-building b').forEach(label=>{label.style.setProperty('display','block','important');label.style.setProperty('max-width','100%','important');label.style.setProperty('min-height','22px','important');label.style.setProperty('white-space','normal','important');label.style.setProperty('overflow-wrap','anywhere','important');});
      b.querySelectorAll('.sc-building-delete').forEach(btn=>{btn.style.setProperty('position','absolute','important');btn.style.setProperty('right','2px','important');btn.style.setProperty('top','2px','important');btn.style.setProperty('pointer-events','auto','important');});
    }
    cacheLivingMapLayout();
    const sprites=$('scSprites');
    sprites.innerHTML=world.residents.map((r,i)=>{
      const saved=r.position||{x:50,y:92};
      // Keep residents in the dedicated pedestrian lane rather than on building artwork.
      const p={x:clamp(saved.y<84?18+(i%4)*20:saved.x,7,93),y:saved.y<84?92:clamp(saved.y,88,95)};
      if(saved.y<80)r.position={...p};
      return `<button class="sc-sprite" style="left:${p.x}%;top:${p.y}%" data-sc-resident="${esc(r.id)}" data-sc-render-key="${esc(spriteSignature(r))}" aria-label="${esc(r.name)}">${sprite(r)}<span class="sc-sprite-label">${esc(r.name)}</span></button>`;
    }).join('');
    fillController();
  }
  function renderLatestLogs(){const box=$('scLatestLogs');if(!box||!world)return;box.innerHTML=(world.logs||[]).slice(0,3).map(l=>`<div class="sc-log"><b>${esc(l.title)}</b><small>${esc(timeLabel(l.at))} · ${esc(l.kind||'生活')}</small><p>${esc(l.detail)}</p></div>`).join('')||'<div class="sc-note">居民正在熟悉这座城市。</div>'}
  function fillController(){const s=$('scControllerSelect');if(!s||!world)return;s.innerHTML=world.residents.map(r=>`<option value="${esc(r.id)}">${esc(r.name)} · ${r.kind==='user'?'用户':r.kind==='char'?'CHAR':'NPC'}</option>`).join('');controlResidentId=world.currentController||world.residents.find(r=>r.kind==='user')?.id||world.residents[0]?.id||'';s.value=controlResidentId}
  function enterInterior(id){const b=world.map.buildings.find(x=>x.id===id);if(!b)return;interiorBuildingId=id;world.currentLocation=id;const moving=currentResident(controlResidentId);if(moving){moving.buildingId=id;moving.status='在 '+b.name+' 活动';moveResident(moving,50,83);moving.roomPosition={x:50,y:91};livingMotion(moving).occupiedFurniture='';setResidentAction(moving,'idle','neutral',moving.status)}persist();$('space').classList.add('sc-city-immersive');$('scWorld').hidden=true;$('scInterior').hidden=false;$('scInteriorName').textContent=b.name;const roomType=resolveBuildingType(b);const room=$('scRoom');room.dataset.buildingType=roomType;room.dataset.buildingId=b.id;room.style.setProperty('background-image',`url("${roomBackdropPng(roomType)}")`,'important');room.style.setProperty('background-size','100% 100%','important');room.style.setProperty('background-position','center','important');room.style.setProperty('background-repeat','no-repeat','important');const furnitureSlots=[[18,37],[50,37],[82,37],[24,66],[76,66],[50,68]];$('scRoomFurniture').innerHTML=furnitureList(roomType).map((f,i)=>{const slot=furnitureSlots[i]||[50,76];return `<button class="sc-furniture" style="left:${slot[0]}%;top:${slot[1]}%" data-sc-furniture="${esc(f[0])}" aria-label="${esc(f[0])}"><span class="sc-furniture-art">${furniturePng(f[0])}</span><span class="sc-furniture-label">${esc(f[0])}</span></button>`}).join('');renderInteriorResidents();} 
  function renderInteriorResidents(){const box=$('scRoomResidents');if(!box||!world)return;const here=world.residents.filter(r=>(r.buildingId||r.homeId||'home')===interiorBuildingId);box.innerHTML=here.map((r,i)=>{const p=r.roomPosition||{x:18+(i%4)*20,y:86-Math.floor(i/4)*20};return `<button class="sc-room-person" style="left:${p.x}%;top:${p.y}%" data-sc-resident="${esc(r.id)}" data-sc-render-key="${esc(spriteSignature(r))}" aria-label="查看 ${esc(r.name)} 档案">${sprite(r)}</button>`}).join('')}
  function renderResidents(){const box=$('scResidentList');if(!box||!world)return;box.innerHTML=world.residents.map(r=>`<article class="sc-resident-card"><div class="sc-resident-avatar">${sprite(r)}</div><div class="sc-resident-info"><b>${esc(r.name)}</b><small>${r.kind==='user'?'用户角色':r.kind==='char'?'主页 CHAR':'NPC'} · ${r.age} 岁 · ${esc(r.role||'居民')}<br>${esc(r.status||'自由活动')} · ${esc(world.map.buildings.find(b=>b.id===r.buildingId)?.name||'城市')}</small><span class="sc-tag">${r.wardrobe?.auto===false?'手动穿搭':'自动换装'}</span></div><div class="sc-resident-actions"><button data-sc-action="profile" data-id="${esc(r.id)}">档案</button><button data-sc-action="closet-one" data-id="${esc(r.id)}">换装</button><button data-sc-action="control-one" data-id="${esc(r.id)}">控制</button><button data-sc-action="interact" data-id="${esc(r.id)}">互动</button></div></article>`).join('')}
  function renderRelations(){const a=$('scRelA'),b=$('scRelB');if(!world)return;const opts=world.residents.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');a.innerHTML=opts;b.innerHTML=opts;if(world.residents[1])b.value=world.residents[1].id;const fam=$('scFamilyList');fam.innerHTML=(world.families||[]).map(f=>`<article class="sc-family-card"><b>${esc(f.name)}</b><p>${(f.memberIds||[]).map(id=>displayResident(currentResident(id))).join('、')}</p><small class="sc-family-home">⌂ 共同住所：${esc(world.map.buildings.find(x=>x.id===f.sharedHomeId)?.name||'居民公寓')}</small></article>`).join('')||'<div class="sc-note">还没有家庭档案。</div>';const rel=$('scRelationshipList');rel.innerHTML=world.relationships.length?world.relationships.map(r=>`<div class="sc-rel-card"><span>${esc(displayResident(currentResident(r.a)))} ⇄ ${esc(displayResident(currentResident(r.b)))}</span><b>${(REL_LABELS[r.type]||r.type)} · ${clamp(r.affinity,0,100)}%</b></div>`).join(''):'<div class="sc-note">目前还没有明确的关系。</div>'}
  function renderRecords(tab='logs'){
    const box=$('scRecordContent');if(!box||!world)return;document.querySelectorAll('[data-sc-record]').forEach(b=>b.classList.toggle('active',b.dataset.scRecord===tab));
    if(tab==='logs')box.innerHTML=(world.logs||[]).map(l=>`<article class="sc-record-item"><b>${esc(l.title)}</b><small>${esc(dateLabel(l.at))} ${esc(timeLabel(l.at))} · ${esc(l.kind)}</small><p>${esc(l.detail)}</p></article>`).join('')||'<div class="sc-note">暂时还没有生活日志。</div>';
    else if(tab==='events')box.innerHTML=(world.events||[]).map(e=>`<article class="sc-record-item"><b>${esc(e.title)} ${e.status==='pending'?'· 待确认':''}</b><small>${esc(dateLabel(e.at))}</small><p>${esc(e.detail)}</p>${e.status==='pending'?`<div class="sc-short-actions"><button class="sc-btn sc-primary" data-sc-action="approve-event" data-id="${esc(e.id)}">确认</button><button class="sc-btn sc-soft" data-sc-action="reject-event" data-id="${esc(e.id)}">暂不执行</button></div>`:''}</article>`).join('')||'<div class="sc-note">还没有人生事件。</div>';
    else if(tab==='photos')box.innerHTML=`<button class="sc-btn sc-primary" data-sc-action="add-photo">＋ 添加生活照片</button><div class="sc-photo-grid">${(world.photos||[]).map(p=>`<img src="${esc(p.data)}" alt="${esc(p.caption||'城市生活照片')}">`).join('')}</div>`;
    else box.innerHTML=`<button class="sc-btn sc-primary" data-sc-action="add-calendar">＋ 添加纪念日 / 活动</button>`+(world.calendar||[]).map(c=>`<article class="sc-record-item"><b>${esc(c.title)}</b><small>${esc(c.date||'未设定日期')} · ${esc(c.kind||'纪念日')}</small><p>${esc(c.note||'')}</p></article>`).join('');
  }
  function fillSettings(){if(!world)return;const s=world.settings;$('scSpeed').value=s.speed||'standard';$('scCustomSpeed').value=s.customSpeed||20;$('scCustomSpeedValue').textContent=(s.customSpeed||20)+'×';$('scCustomSpeedWrap').hidden=s.speed!=='custom';$('scPaused').checked=!!s.paused;$('scResidentLimit').value=s.residentLimit||24;$('scWeatherSelect').value=s.weather||'sunny';$('scSeasonSelect').value=s.season||'spring';const device=Number(navigator.deviceMemory||4),suggest=Math.min(48,Math.round(device*5+(Number(navigator.hardwareConcurrency)||4)*1.5));$('scCapacityNote').textContent='当前设备建议容量约 '+suggest+' 位；可自行调整，最高 150 位。超过建议容量时，系统会减少非可见居民的更新频率。离线补算最多处理 180 个城市日，以避免长时间离线后手机运算过重。'}
  function speedMultiplier(){const s=world.settings;return ({realtime:1,slow:5,standard:20,fast:60,custom:clamp(s.customSpeed,1,120)})[s.speed]||20}
  const PATH_STEP=2;
  const GRID_MAX=Math.floor(100/PATH_STEP);
  function livingMotion(r){
    if(!r.motion||typeof r.motion!=='object')r.motion={action:'idle',facing:'down',path:[],pathIndex:0};
    if(!Array.isArray(r.motion.path))r.motion.path=[];
    return r.motion;
  }
  function setResidentAction(r,action='idle',expression='',status='',duration=0){
    if(!r)return;
    const m=livingMotion(r);
    m.action=ANIMATED_POSES.has(action)?action:'idle';
    m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';
    m.roomPath=[];m.roomPathIndex=0;m.roomTargetAction='';m.roomTargetStatus='';m.roomTargetFurniture='';
    m.activityUntil=duration>0?now()+duration:0;
    r.pose=m.action;
    if(expression)r.expression=expression;
    if(status)r.status=status;
  }
  function mapRect(){const el=$('scTownMap');return el?.getBoundingClientRect?.()||null}
  function cacheLivingMapLayout(){
    if(!world)return;
    const rect=mapRect();if(!rect?.width||!rect?.height)return;
    const boxes={};
    Array.from($('scBuildings')?.querySelectorAll('[data-sc-building]')||[]).forEach(btn=>{
      const art=btn.querySelector('.sc-building-art')||btn,rr=art.getBoundingClientRect();
      boxes[btn.dataset.scBuilding]={left:(rr.left-rect.left)/rect.width*100,right:(rr.right-rect.left)/rect.width*100,top:(rr.top-rect.top)/rect.height*100,bottom:(rr.bottom-rect.top)/rect.height*100};
    });
    livingMapLayout={area:world.map.activeArea||'中心城区',boxes};
  }
  function buildingWaypoint(buildingId,r){
    const area=world.map.activeArea||'中心城区',box=livingMapLayout.area===area?livingMapLayout.boxes[String(buildingId)]:null;
    if(!box)return null;
    const residents=world.residents.filter(x=>x.id!==r?.id&&(x.buildingId===buildingId||x.motion?.targetBuildingId===buildingId));
    const slot=residents.length%5,offset=[-5,5,-10,10,0][slot];
    return {x:clamp((box.left+box.right)/2+offset,6,94),y:clamp(box.bottom+9,10,88)};
  }
  function mapObstacles(rect){
    const area=world?.map?.activeArea||'中心城区';
    if(livingMapLayout.area===area&&Object.keys(livingMapLayout.boxes).length){
      return Object.values(livingMapLayout.boxes).map(b=>({left:b.left-3.0,right:b.right+3.0,top:b.top-2.0,bottom:b.bottom+2.6}));
    }
    if(!rect?.width||!rect?.height)return [];
    return Array.from($('scBuildings')?.querySelectorAll('[data-sc-building]')||[]).map(btn=>{
      const art=btn.querySelector('.sc-building-art')||btn,rr=art.getBoundingClientRect();
      return {left:(rr.left-rect.left)/rect.width*100-3.0,right:(rr.right-rect.left)/rect.width*100+3.0,top:(rr.top-rect.top)/rect.height*100-2.0,bottom:(rr.bottom-rect.top)/rect.height*100+2.6};
    });
  }
  function roomRect(){const el=$('scRoom');return el?.getBoundingClientRect?.()||null}
  function roomFurnitureObstacles(rect,exceptName=''){
    if(!rect?.width||!rect?.height)return [];
    return Array.from($('scRoomFurniture')?.querySelectorAll('[data-sc-furniture]')||[]).filter(btn=>btn.dataset.scFurniture!==String(exceptName)).map(btn=>{
      const rr=btn.getBoundingClientRect();
      return {left:(rr.left-rect.left)/rect.width*100-1.2,right:(rr.right-rect.left)/rect.width*100+1.2,top:(rr.top-rect.top)/rect.height*100-1.5,bottom:(rr.bottom-rect.top)/rect.height*100+1.5};
    });
  }
  function queueResidentToRoomPoint(r,x,y,options={}){
    if(!world||!r)return false;
    const m=livingMotion(r),target={x:clamp(x,5,95),y:clamp(y,9,91)};
    if(!r.roomPosition||!Number.isFinite(Number(r.roomPosition.x))||!Number.isFinite(Number(r.roomPosition.y)))r.roomPosition={x:50,y:83};
    const start=r.roomPosition;
    if(Math.hypot(target.x-start.x,target.y-start.y)<1.2){
      r.roomPosition=target;m.roomPath=[];m.roomPathIndex=0;m.roomTargetFurniture='';m.occupiedFurniture=options.furnitureName||m.occupiedFurniture||'';
      setResidentAction(r,options.targetAction||'idle',options.expression||'',options.targetStatus||r.status,options.actionDuration||0);
      return true;
    }
    const obstacles=roomFurnitureObstacles(roomRect(),options.furnitureName||'');
    const path=findLivingPath(start,target,obstacles);
    if(!path.length){m.roomPath=[];m.roomPathIndex=0;m.roomTargetAction='';m.roomTargetStatus='';m.roomTargetFurniture='';if(m.action==='walk'){m.action='idle';r.pose='idle';}if(options.manual)notify('这个家具附近暂时没有可用路线。');return false;}
    m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';m.manual=false;
    m.occupiedFurniture='';m.roomPath=path;m.roomPathIndex=0;m.roomTargetAction=ANIMATED_POSES.has(options.targetAction)?options.targetAction:'idle';
    m.roomTargetStatus=options.targetStatus||'';m.roomTargetFurniture=options.furnitureName||'';
    m.action='walk';m.activityUntil=0;r.pose='walk';if(options.targetStatus)r.status='正在前往'+options.targetStatus;
    return true;
  }
  function queueResidentToRoomFurniture(r,furnitureName,action='idle',expression='neutral',status='正在活动',button=null){
    const targetButton=button||Array.from($('scRoomFurniture')?.querySelectorAll('[data-sc-furniture]')||[]).find(x=>x.dataset.scFurniture===String(furnitureName));
    if(!targetButton)return false;
    const left=Number.parseFloat(targetButton.style.left),top=Number.parseFloat(targetButton.style.top);
    if(!Number.isFinite(left)||!Number.isFinite(top))return false;
    const sameSpot=(world.residents||[]).filter(x=>x.id!==r.id&&x.buildingId===interiorBuildingId&&(x.motion?.roomTargetFurniture===furnitureName||x.motion?.occupiedFurniture===furnitureName)).length;
    const offset=[-5,5,0,-8,8][sameSpot%5];
    return queueResidentToRoomPoint(r,left+offset,top+16,{furnitureName,targetAction:action,expression,targetStatus:status,actionDuration:22000});
  }
  function pointBlocked(x,y,obstacles){return obstacles.some(o=>x>=o.left&&x<=o.right&&y>=o.top&&y<=o.bottom)}
  function nearestWalkableCell(x,y,obstacles){
    const sx=Math.round(x/PATH_STEP),sy=Math.round(y/PATH_STEP);
    let best=null,bestScore=Infinity;
    for(let gy=1;gy<GRID_MAX;gy++)for(let gx=1;gx<GRID_MAX;gx++){
      const px=gx*PATH_STEP,py=gy*PATH_STEP;if(pointBlocked(px,py,obstacles))continue;
      const score=(gx-sx)**2+(gy-sy)**2;
      if(score<bestScore){bestScore=score;best={x:gx,y:gy};}
    }
    return best;
  }
  function findLivingPath(start,target,obstacles){
    const sx=clamp(start.x,3,97),sy=clamp(start.y,5,95),tx=clamp(target.x,3,97),ty=clamp(target.y,5,95);
    const s=nearestWalkableCell(sx,sy,obstacles),goal=nearestWalkableCell(tx,ty,obstacles);
    if(!s||!goal)return [];
    const key=(x,y)=>x+','+y,heuristic=(x,y)=>Math.hypot(goal.x-x,goal.y-y);
    const open=[],came=new Map(),gScore=new Map([[key(s.x,s.y),0]]),closed=new Set();
    const push=node=>{open.push(node);let i=open.length-1;while(i>0){const p=(i-1)>>1;if(open[p].f<=node.f)break;open[i]=open[p];i=p;}open[i]=node;};
    const pop=()=>{const first=open[0],last=open.pop();if(open.length){let i=0;while(true){let c=i*2+1;if(c>=open.length)break;if(c+1<open.length&&open[c+1].f<open[c].f)c++;if(open[c].f>=last.f)break;open[i]=open[c];i=c;}open[i]=last;}return first;};
    push({x:s.x,y:s.y,g:0,f:heuristic(s.x,s.y)});
    const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
    let found=false,iterations=0;
    while(open.length&&iterations++<5000){
      const cur=pop(),ck=key(cur.x,cur.y);
      if(closed.has(ck))continue;
      if(cur.x===goal.x&&cur.y===goal.y){found=true;break;}
      closed.add(ck);
      for(const [dx,dy] of dirs){
        const nx=cur.x+dx,ny=cur.y+dy;if(nx<1||ny<1||nx>=GRID_MAX||ny>=GRID_MAX)continue;
        const px=nx*PATH_STEP,py=ny*PATH_STEP;if(pointBlocked(px,py,obstacles))continue;
        if(dx&&dy&&(pointBlocked((cur.x+dx)*PATH_STEP,cur.y*PATH_STEP,obstacles)||pointBlocked(cur.x*PATH_STEP,(cur.y+dy)*PATH_STEP,obstacles)))continue;
        const nk=key(nx,ny);if(closed.has(nk))continue;
        const ng=cur.g+(dx&&dy?1.4142:1);if(ng>=(gScore.get(nk)??Infinity))continue;
        came.set(nk,ck);gScore.set(nk,ng);push({x:nx,y:ny,g:ng,f:ng+heuristic(nx,ny)});
      }
    }
    if(!found)return [];
    const cells=[];let k=key(goal.x,goal.y),guard=0;
    while(k&&guard++<700){const [x,y]=k.split(',').map(Number);cells.push({x:x*PATH_STEP,y:y*PATH_STEP});if(k===key(s.x,s.y))break;k=came.get(k);}
    cells.reverse();
    // Keep corner points only; motion interpolation still travels along the exact grid path.
    const compact=[];
    for(let i=0;i<cells.length;i++){
      if(i===0||i===cells.length-1){compact.push(cells[i]);continue;}
      const a=cells[i-1],b=cells[i],c=cells[i+1];
      if((b.x-a.x)*(c.y-b.y)!==(b.y-a.y)*(c.x-b.x))compact.push(b);
    }
    compact.push({x:tx,y:ty});
    return compact.slice(0,81);
  }
  function queueResidentToPoint(r,x,y,options={}){
    if(!world||!r)return false;
    const m=livingMotion(r),target={x:clamp(x,5,95),y:clamp(y,8,89)};
    const start=r.position||{x:50,y:60};
    if(Math.hypot(target.x-start.x,target.y-start.y)<1.2){
      r.position=target;
      if(options.destinationBuildingId)r.buildingId=options.destinationBuildingId;
      setResidentAction(r,options.targetAction||'idle',options.expression||'',options.targetStatus||r.status,options.actionDuration||0);
      return true;
    }
    const rect=mapRect(),obstacles=mapObstacles(rect);
    const path=findLivingPath(start,target,obstacles);
    if(!path.length){m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';if(m.action==='walk'){m.action='idle';r.pose='idle';}if(options.manual)notify('这个位置暂时无法规划路线，请选择建筑外的空地。');return false;}
    m.roomPath=[];m.roomPathIndex=0;m.roomTargetAction='';m.roomTargetStatus='';m.roomTargetFurniture='';m.occupiedFurniture='';
    m.path=path;m.pathIndex=0;m.targetBuildingId=options.destinationBuildingId||'';m.targetStatus=options.targetStatus||'正在前往目的地';m.targetAction=ANIMATED_POSES.has(options.targetAction)?options.targetAction:'idle';m.targetExpression=options.expression||'';m.manual=!!options.manual;m.action='walk';m.activityUntil=0;
    r.pose='walk';r.status=m.targetStatus;
    return true;
  }
  function queueResidentToBuilding(r,buildingId,activity={}){
    const target=buildingWaypoint(buildingId,r);
    if(!target){const m=livingMotion(r);m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';if(m.action==='walk'){m.action='idle';r.pose='idle';}return false;}
    return queueResidentToPoint(r,target.x,target.y,{destinationBuildingId:buildingId,targetStatus:activity.status||'正在前往目的地',targetAction:activity.action||'idle',expression:activity.expression||''});
  }
  function roomSlotForActivity(buildingId,action,r){
    const b=world.map.buildings.find(x=>x.id===buildingId),items=furnitureList(b?.type||'home');
    const preferred={sleep:'床',sit:'沙发',read:'书架',work:'工作台',eat:'餐桌',shop:'服装架',dance:'沙发',talk:'餐桌',hug:'沙发'}[action];
    const item=items.find(x=>x[0]===preferred)||items[0];
    if(item)return {x:clamp(item[1]+(r.id.charCodeAt(0)%3-1)*3,10,90),y:clamp(item[2]+14,18,88),furniture:item[0]};
    return {x:50,y:78};
  }
  function finishResidentRoute(r){
    const m=livingMotion(r),destination=m.targetBuildingId,targetStatus=m.targetStatus,targetAction=m.targetAction||'idle',expression=m.targetExpression;
    if(destination){r.buildingId=destination;const slot=roomSlotForActivity(destination,targetAction,r);r.roomPosition={x:slot.x,y:slot.y};m.occupiedFurniture=slot.furniture||'';}
    m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';m.manual=false;
    if(targetStatus)r.status=targetStatus;
    m.action=targetAction;r.pose=targetAction;
    if(expression)r.expression=expression;
    m.activityUntil=now()+12000;m.nextAmbientAt=now()+16000+Math.random()*12000;
    if(destination)log(r.name+' · 抵达目的地',(world.map.buildings.find(b=>b.id===destination)?.name||'城市')+'，开始'+(targetStatus||'新的活动')+'。','routine',r.id);
  }
  function updateResidentMovement(r,dt){
    const m=livingMotion(r);
    if(m.roomPath?.length&&m.roomPathIndex<m.roomPath.length){
      let roomRemaining=Math.max(0,Math.min(.12,dt))*((m.action==='run')?15:8.5),roomMoved=false;
      while(roomRemaining>0&&m.roomPathIndex<m.roomPath.length){
        const target=m.roomPath[m.roomPathIndex],p=r.roomPosition||(r.roomPosition={x:50,y:83}),dx=target.x-p.x,dy=target.y-p.y,dist=Math.hypot(dx,dy);
        if(dist<.05){p.x=target.x;p.y=target.y;m.roomPathIndex++;continue;}
        if(Math.abs(dx)>Math.abs(dy))m.facing=dx<0?'left':'right';else m.facing=dy<0?'up':'down';
        const travel=Math.min(dist,roomRemaining),ratio=travel/dist;p.x=clamp(p.x+dx*ratio,5,95);p.y=clamp(p.y+dy*ratio,9,91);roomRemaining-=travel;roomMoved=true;
        if(travel>=dist-.01){p.x=target.x;p.y=target.y;m.roomPathIndex++;}
      }
      if(m.roomPathIndex>=m.roomPath.length){
        const action=m.roomTargetAction||'idle',status=m.roomTargetStatus,furniture=m.roomTargetFurniture;
        m.roomPath=[];m.roomPathIndex=0;m.roomTargetAction='';m.roomTargetStatus='';m.roomTargetFurniture='';
        m.action=action;r.pose=action;if(status)r.status=status;m.occupiedFurniture=furniture||m.occupiedFurniture||'';m.activityUntil=now()+22000;m.nextAmbientAt=m.activityUntil+4000;
        if(furniture)log('家具互动',r.name+' 到达 '+furniture+' 附近，'+(status||'开始活动')+'。','interaction',r.id);
      }
      return roomMoved;
    }
    if(!m.path.length||m.pathIndex>=m.path.length)return false;
    let remaining=Math.max(0,Math.min(.12,dt))*((m.action==='run')?15:8.5),moved=false;
    while(remaining>0&&m.pathIndex<m.path.length){
      const target=m.path[m.pathIndex],p=r.position||(r.position={x:50,y:60}),dx=target.x-p.x,dy=target.y-p.y,dist=Math.hypot(dx,dy);
      if(dist<.05){p.x=target.x;p.y=target.y;m.pathIndex++;continue;}
      if(Math.abs(dx)>Math.abs(dy))m.facing=dx<0?'left':'right';else m.facing=dy<0?'up':'down';
      const travel=Math.min(dist,remaining),ratio=travel/dist;p.x=clamp(p.x+dx*ratio,3,97);p.y=clamp(p.y+dy*ratio,5,95);remaining-=travel;moved=true;
      if(travel>=dist-.01){p.x=target.x;p.y=target.y;m.pathIndex++;}
    }
    if(m.pathIndex>=m.path.length)finishResidentRoute(r);
    return moved;
  }
  function livingNeeds(r){
    const m=livingMotion(r),n=m.needs&&typeof m.needs==='object'?m.needs:(m.needs={});
    for(const [key,value] of Object.entries({energy:58,social:42,fun:38,comfort:46}))n[key]=clamp(Number.isFinite(Number(n[key]))?Number(n[key]):value,0,100);
    return n;
  }
  function updateResidentNeeds(r){
    if(!world||!r)return;
    const m=livingMotion(r),needs=livingNeeds(r),simNow=Number(world.worldNow)||now();
    const last=Number(m.needsUpdatedAt)||simNow,elapsedHours=clamp((simNow-last)/3600000,0,6);
    if(elapsedHours<=0){m.needsUpdatedAt=simNow;return;}
    const action=m.action||'idle';
    needs.energy=clamp(needs.energy-3.2*elapsedHours+(action==='sleep'?19:action==='sit'?2:0)*elapsedHours,0,100);
    needs.social=clamp(needs.social+3.5*elapsedHours-(['talk','hug'].includes(action)?22:0)*elapsedHours,0,100);
    needs.fun=clamp(needs.fun+3*elapsedHours-(action==='dance'?24:['read','work'].includes(action)?2:0)*elapsedHours,0,100);
    needs.comfort=clamp(needs.comfort+2.5*elapsedHours-(['sleep','sit'].includes(action)?8:0)*elapsedHours,0,100);
    m.needsUpdatedAt=simNow;
  }
  function ambientActionFor(r){
    const building=world.map.buildings.find(b=>b.id===r.buildingId),type=building?.type||'home',hour=new Date(world.worldNow||now()).getHours();
    const pools={home:hour<7?['sleep','idle']:hour<10?['eat','sit']:['sit','read','work'],cafe:['sit','eat','talk'],park:['idle','wave','dance','sit'],shop:['shop','idle','talk'],school:['read','work','sit'],studio:['work','read','dance','sit'],bakery:['work','eat','shop'],library:['read','sit','work'],flower:['shop','work','sit'],teahouse:['sit','eat','talk'],pier:['sit','wave','talk'],plaza:['dance','talk','sit'],boutique:['shop','talk','sit'],gallery:['read','work','sit'],cinema:['sit','talk','eat']};
    const pool=pools[type]||['idle','sit'];
    const personality=String(r.personality||'').toLowerCase(),needs=livingNeeds(r);
    if(needs.energy<=18)return type==='home'?'sleep':'sit';
    if(needs.social>=82&&!/内向|安静|introvert/.test(personality))return 'talk';
    if(needs.fun>=84&&(pool.includes('dance')||type==='park'))return 'dance';
    if(needs.comfort>=84&&pool.includes('sit'))return 'sit';
    if(/内向|安静|introvert/.test(personality)&&pool.includes('talk'))return Math.random()<.8?'read':'sit';
    if(/外向|活泼|社交|extrovert/.test(personality)&&pool.includes('talk'))return 'talk';
    return pool[Math.floor(Math.random()*pool.length)];
  }
  function startAutonomousSocialPairs(){
    const time=now(),npcs=world.residents.filter(r=>r.kind==='npc'&&!r.controlled&&!livingMotion(r).path.length&&!livingMotion(r).roomPath.length&&livingMotion(r).activityUntil<=time);
    for(let i=0;i<npcs.length;i++){
      const a=npcs[i],ma=livingMotion(a);if(ma.socialCooldownUntil>time||ma.partnerId||ma.activityUntil>time)continue;
      for(let j=i+1;j<npcs.length;j++){
        const b=npcs[j],mb=livingMotion(b);if(mb.socialCooldownUntil>time||mb.partnerId||mb.roomPath.length||mb.activityUntil>time||a.buildingId!==b.buildingId)continue;
        const pa=a.position||{x:50,y:60},pb=b.position||{x:50,y:60};if(Math.hypot(pa.x-pb.x,pa.y-pb.y)>18)continue;
        const rel=relationship(a.id,b.id),affection=rel&&['lover','spouse'].includes(rel.type),action=affection?'hug':'talk';
        ma.partnerId=b.id;mb.partnerId=a.id;ma.socialCooldownUntil=time+30000;mb.socialCooldownUntil=time+30000;ma.activityUntil=time+8500;mb.activityUntil=time+8500;
        ma.action=action;mb.action=action;a.pose=action;b.pose=action;a.expression='happy';b.expression='happy';a.status=affection?'与 '+b.name+' 共度时光':'与 '+b.name+' 交谈';b.status=affection?'与 '+a.name+' 共度时光':'与 '+a.name+' 交谈';
        ma.facing=pa.x<=pb.x?'right':'left';mb.facing=pa.x<=pb.x?'left':'right';
        livingNeeds(a).social=clamp(livingNeeds(a).social-24,0,100);livingNeeds(b).social=clamp(livingNeeds(b).social-24,0,100);
        if(rel)rel.affinity=clamp((rel.affinity||0)+1,0,100);
        else if(Math.random()<.28&&relationAllowed(a,b,false))addRelationship(a.id,b.id,'friend','auto',22);
        log(affection?'居民亲密互动':'居民偶遇交谈',a.name+' 和 '+b.name+' 在 '+(world.map.buildings.find(x=>x.id===a.buildingId)?.name||'城市')+' '+(affection?'亲密相处。':'聊了一会儿。'),'social',a.id);
        break;
      }
    }
  }
  function runAutonomousPulse(){
    if(!world||world.settings.paused)return;
    const time=now();
    world.residents.forEach(r=>{
      const m=livingMotion(r);updateResidentNeeds(r);if(r.controlled||m.path.length||m.roomPath?.length)return;
      if(m.partnerId&&m.activityUntil<=time){const partner=currentResident(m.partnerId);m.partnerId='';if(partner&&partner.motion)partner.motion.partnerId='';m.action='idle';r.pose='idle';r.expression='neutral';m.nextAmbientAt=time+7000;return;}
      if(m.activityUntil>time)return;
      if(m.nextAmbientAt<=time){
        const action=ambientActionFor(r),expression=action==='talk'||action==='dance'?'happy':'neutral',status=({sleep:'正在休息',sit:'正在放松',read:'正在阅读',work:'正在工作',eat:'正在用餐',shop:'正在浏览商品',talk:'正在交谈',dance:'正在娱乐',wave:'正在打招呼'})[action]||'正在活动';
        if(!$('scInterior')?.hidden&&r.buildingId===interiorBuildingId){
          const type=world.map.buildings.find(b=>b.id===r.buildingId)?.type||'home';
          const choices={sleep:['床'],sit:['沙发','长椅','阅读单椅','茶席坐垫','码头长椅'],read:['书架','图书墙','借阅书架','课桌','阅读桌','画作墙'],work:['工作台','书桌','画架','黑板','包花工作台','面包烤炉'],eat:['餐桌','咖啡机','甜点展示柜','茶炉','茶桌'],shop:['服装架','服装模特','收银台','鲜花展示台','花桶架','饰品柜','售票亭'],talk:['餐桌','沙发','茶桌','观景座'],dance:['沙发','舞台']};
          const available=choices[action]||[];const target=available.find(name=>Array.from($('scRoomFurniture')?.querySelectorAll('[data-sc-furniture]')||[]).some(btn=>btn.dataset.scFurniture===name));
          if(target&&queueResidentToRoomFurniture(r,target,action,expression,status)){r.expression=expression;return;}
        }
        m.action=action;r.pose=action;r.expression=expression;m.activityUntil=time+9000+Math.random()*10000;m.nextAmbientAt=m.activityUntil+2500;
      }
    });
    startAutonomousSocialPairs();
  }
  function scheduleFor(r,hour){
    const home=r.homeId||'home',student=r.kind==='npc'&&/学生|student/i.test(String(r.role||'')),personality=String(r.personality||'').toLowerCase();
    if(hour<7)return {dest:home,status:'睡眠中',action:'sleep'};
    if(hour<9)return {dest:home,status:'早餐与准备',action:hour<8?'eat':'idle'};
    if(hour<12)return {dest:student?'school':(r.jobId||'cafe'),status:student?'学习中':'工作中',action:student?'read':'work'};
    if(hour<14)return {dest:'cafe',status:'午餐与休息',action:'eat'};
    if(hour<17)return {dest:student?'school':(r.jobId||'studio'),status:student?'继续学习':'下午工作',action:student?'read':'work'};
    if(hour<20){const dest=/内向|安静|introvert/.test(personality)?'studio':(/运动|活泼|outgoing|extrovert/.test(personality)?'park':['cafe','park','studio'][Math.abs((r.name||'').length)%3]);return {dest,status:'下班后的自由活动',action:dest==='cafe'?'sit':dest==='park'?'idle':'read'};}
    if(hour<22)return {dest:home,status:'回家放松',action:'sit'};
    return {dest:home,status:'睡眠中',action:'sleep'};
  }
  function moveResident(r,x,y){
    r.position={x:clamp(x,5,95),y:clamp(y,8,89)};
    if(r.motion){r.motion.path=[];r.motion.pathIndex=0;r.motion.targetBuildingId='';r.motion.targetStatus='';r.motion.targetAction='';r.motion.action=r.pose||'idle';}
  }
  function dailyRoutine(){
    if(!world)return;const hour=new Date(world.worldNow||now()).getHours();
    world.residents.forEach(r=>{
      if(r.controlled)return;
      const m=livingMotion(r),target=scheduleFor(r,hour),pending=m.targetBuildingId===target.dest;
      const scheduleKey=[target.dest,target.status,target.action].join('|');
      if(!pending&&r.buildingId!==target.dest){
        const previous=r.buildingId,b=world.map.buildings.find(x=>x.id===target.dest);
        const ok=queueResidentToBuilding(r,target.dest,{status:target.status,action:target.action,expression:target.action==='sleep'?'sleepy':'neutral'});
        if(ok){m.scheduleKey=scheduleKey;if(previous!==target.dest)log(r.name+' · '+target.status,(b?.name||'城市')+'，开始前往新的日常地点。','routine',r.id);}
      }else if(pending){m.scheduleKey=scheduleKey;}
      else if(r.buildingId===target.dest&&!m.path.length&&m.scheduleKey!==scheduleKey){
        r.status=target.status;m.action=target.action;r.pose=target.action;m.activityUntil=now()+12000;m.nextAmbientAt=now()+15000;m.scheduleKey=scheduleKey;
      }
      if(r.wardrobe?.auto!==false){
        r.wardrobe.dayOutfit=r.wardrobe.dayOutfit||clone(r.outfit);
        r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||{...clone(r.outfit),top:'top-tee',topColor:'#d9c9d8',bottom:'bottom-shorts',bottomColor:'#b9a6bd',sleepwear:'sleep-set'};
        const isSleep=hour>=22||hour<7,targetOutfit=isSleep?r.wardrobe.sleepOutfit:r.wardrobe.dayOutfit;
        if(targetOutfit){const changed=JSON.stringify(r.outfit)!==JSON.stringify({...clone(targetOutfit),isSleeping:isSleep});r.outfit=clone(targetOutfit);r.outfit.isSleeping=isSleep;if(changed)m.outfitRefreshAt=now();}
      }
    });
  }
  function autoNpcRelationships(){
    const npcs=world.residents.filter(r=>r.kind==='npc'&&r.age>=18);
    for(let i=0;i<npcs.length;i++)for(let j=i+1;j<npcs.length;j++){
      const a=npcs[i],b=npcs[j],rel=relationship(a.id,b.id);
      if(!rel){const affinity=Math.random()<.22?Math.floor(Math.random()*9):0;if(affinity>0)addRelationship(a.id,b.id,'friend','auto',affinity);continue}
      if(rel.type==='friend')rel.affinity=clamp((rel.affinity||0)+(Math.random()<.42?2:0),0,100);
      if(rel.type==='friend'&&rel.affinity>=65&&Math.random()<.08){rel.type='lover';rel.locked=true;rel.since=world.worldNow;const family=makeCoupleFamily(a,b);log('新的恋爱关系',a.name+' 与 '+b.name+' 开始交往，并安排共同住所：'+(world.map.buildings.find(x=>x.id===family?.sharedHomeId)?.name||'居民公寓')+'。','relationship');}
      else if(rel.type==='lover'&&rel.since&&world.worldNow-rel.since>5*86400000&&Math.random()<.025){rel.type='spouse';log('NPC 结婚了',a.name+' 与 '+b.name+' 决定成为家人，并开始共同生活。','family');makeCoupleFamily(a,b);}
    }
  }
  function makeCoupleFamily(a,b,homeId,moveNow=true){
    if(!world||!a||!b)return null;
    const linkedFamilies=(world.families||[]).filter(f=>(f.memberIds||[]).some(id=>id===a.id||id===b.id));
    let fam=linkedFamilies[0];
    if(!fam){fam={id:uid('family'),name:a.name+'与'+b.name+'的家庭',memberIds:[],createdAt:world.worldNow,sharedHomeId:'home'};world.families.push(fam)}
    const mergedMembers=new Set([a.id,b.id,...linkedFamilies.flatMap(f=>f.memberIds||[])]);
    fam.memberIds=Array.from(mergedMembers);
    world.families=world.families.filter(f=>f===fam||!linkedFamilies.includes(f));
    const homes=(world.map.buildings||[]).filter(x=>x.type==='home');
    const valid=id=>homes.some(x=>x.id===id);
    const residence=valid(homeId)?homeId:(valid(fam.sharedHomeId)?fam.sharedHomeId:(valid(a.homeId)&&a.homeId===b.homeId?a.homeId:(valid(a.homeId)?a.homeId:(valid(b.homeId)?b.homeId:(homes[0]?.id||'home')))));
    fam.sharedHomeId=residence;
    fam.memberIds.forEach((id,i)=>{const member=currentResident(id);if(member){member.familyId=fam.id;member.householdId=fam.id;member.homeId=residence;if(moveNow){member.buildingId=residence;member.status='共同居住中';member.roomPosition={x:34+(i%3)*16,y:73};}}});
    return fam;
  }
  function normalizeExistingCoupleHomes(){
    if(!world)return;
    (world.relationships||[]).filter(rel=>['lover','spouse'].includes(rel.type)).forEach(rel=>{
      const a=currentResident(rel.a),b=currentResident(rel.b);if(!a||!b)return;
      const existing=(world.families||[]).some(f=>(f.memberIds||[]).includes(a.id)&&(f.memberIds||[]).includes(b.id));
      if(!existing||!a.homeId||a.homeId!==b.homeId)makeCoupleFamily(a,b,undefined,true);
    });
  }
  function socialPulse(){
    const established=(world.relationships||[]).filter(rel=>['lover','spouse'].includes(rel.type)).filter(rel=>currentResident(rel.a)&&currentResident(rel.b));
    if(established.length&&Math.random()<.35){const rel=established[Math.floor(Math.random()*established.length)],a=currentResident(rel.a),b=currentResident(rel.b);log(rel.type==='spouse'?'家庭日常':'恋人约会',a.name+' 和 '+b.name+' 一起度过了一段温馨时光。','relationship');}
    const npcs=world.residents.filter(r=>r.kind==='npc');if(npcs.length<2)return;
    const a=npcs[Math.floor(Math.random()*npcs.length)],near=npcs.filter(r=>r.id!==a.id&&r.buildingId===a.buildingId);if(!near.length)return;
    const b=near[Math.floor(Math.random()*near.length)],rel=relationship(a.id,b.id);
    if(!rel){addRelationship(a.id,b.id,'friend','auto',20);log('居民结识新朋友',a.name+' 在 '+(world.map.buildings.find(x=>x.id===a.buildingId)?.name||'城市')+' 认识了 '+b.name+'。','social');}
    else if(rel.type==='friend'){rel.affinity=clamp((rel.affinity||0)+5,0,100);log('居民日常交流',a.name+' 和 '+b.name+' 一起聊天，友谊更近了一些。','social');}
    else if(['lover','spouse'].includes(rel.type))log('居民亲密时光',a.name+' 和 '+b.name+' 一起度过了温馨时光。','social');
  }
  function randomLifeEvent(silent=false){
    const npcs=world.residents.filter(r=>r.kind==='npc');if(!npcs.length){if(!silent)notify('城市里还没有 NPC，添加 NPC 后就会出现更多自主事件。');return}
    const r=npcs[Math.floor(Math.random()*npcs.length)],type=['friend','trip','job','move'][Math.floor(Math.random()*4)];let event;
    if(type==='friend'){const other=npcs.find(x=>x.id!==r.id&&!relationship(x.id,r.id));if(!other){if(!silent)notify('NPC 之间已经有不少关系了。');return}event={title:'结识新朋友',detail:r.name+' 在日常活动中认识了 '+other.name+'。',apply:()=>addRelationship(r.id,other.id,'friend','auto',30)}}
    else if(type==='trip')event={title:'短途旅行',detail:r.name+' 想在周末去附近走走，暂时离开日常路线。',apply:()=>{r.status='短途旅行';queueResidentToBuilding(r,'park',{status:'短途旅行',action:'idle',expression:'happy'})}};
    else if(type==='job')event={title:'工作安排变化',detail:r.name+' 收到新的工作机会，想把工作地点调整到兴趣工作室。',apply:()=>{r.jobId='studio';r.role=r.role||'自由职业者'}};
    else event={title:'考虑搬家',detail:r.name+' 想换一个居住环境，计划搬到居民公寓。',apply:()=>{r.homeId='home';r.buildingId='home'}};
    event.id=uid('event');event.at=world.worldNow;event.residentId=r.id;event.status='approved';event.apply();world.events.unshift(event);log(event.title,event.detail,'event',r.id);if(!silent)persist().then(()=>{renderRecords('events');renderMap();notify('发生了一个 NPC 人生事件。')});
  }
  function approveEvent(id,yes){const e=world.events.find(x=>x.id===id);if(!e||e.status!=='pending')return;e.status=yes?'approved':'rejected';if(yes){const r=currentResident(e.residentId);if(r){if(e.kind==='move'){r.homeId='home';r.buildingId='home';r.status='已搬入新住所'}if(e.kind==='job'){r.jobId='studio';r.status='工作安排已更新'};if(e.kind==='trip'){r.status='短途旅行';queueResidentToBuilding(r,'park',{status:'短途旅行',action:'idle',expression:'happy'})}}log('已确认人生事件',e.title,'event',r?.id||'')}else log('人生事件暂缓',e.title,'event');persist().then(()=>renderRecords('events'))}
  function proposeCharEvent(){
    const chars=world.residents.filter(r=>r.kind==='char');if(!chars.length)return;
    const r=chars[Math.floor(Math.random()*chars.length)],kind=['move','job','trip'][Math.floor(Math.random()*3)];
    const title=kind==='move'?'搬家提议':kind==='job'?'工作安排提议':'旅行提议';
    const detail=kind==='move'?r.name+' 想更换居住环境。是否同意调整住所？':kind==='job'?r.name+' 想调整工作或学习地点。是否同意更新日程？':r.name+' 想安排一次短途旅行。是否同意加入日程？';
    if(world.events.some(e=>e.residentId===r.id&&e.status==='pending'&&e.kind===kind))return;
    world.events.unshift({id:uid('event'),at:world.worldNow,residentId:r.id,title,detail,kind,status:'pending'});
    log('等待用户确认',detail,'event',r.id);
  }
  function ambientMovement(){if(!world||world.settings.paused)return;runAutonomousPulse();}
  function advanceTime(){
    if(!world)return;
    const realNow=now(),last=Number(world.lastRealAt)||realNow;
    const elapsed=clamp(realNow-last,0,180*86400000);world.lastRealAt=realNow;
    if(world.settings.paused||elapsed<=0)return;
    const DAY=86400000,HOUR=3600000,MAX_CATCHUP_DAYS=180;
    let remaining=Math.min(elapsed*speedMultiplier(),MAX_CATCHUP_DAYS*DAY);
    const compactCatchup=remaining>6*HOUR;
    let currentDay=new Date(world.worldNow||realNow).toDateString();
    let guard=0;
    while(remaining>0&&guard++<MAX_CATCHUP_DAYS*24+24){
      const d=new Date(world.worldNow||realNow);
      const nextHour=new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()+1,0,0,0).getTime();
      const step=Math.max(1,Math.min(remaining,nextHour-(Number(world.worldNow)||realNow)));
      world.worldNow=(Number(world.worldNow)||realNow)+step;remaining-=step;
      if(!compactCatchup)dailyRoutine();
      const dayNow=new Date(world.worldNow).toDateString();
      if(dayNow!==currentDay){
        currentDay=dayNow;autoNpcRelationships();socialPulse();
        if(Math.random()<.25)randomLifeEvent(true);
        if(Math.random()<.12)proposeCharEvent();
        if(Math.random()<.3)world.settings.weather=['sunny','cloudy','rain','wind'][Math.floor(Math.random()*4)];
        const month=new Date(world.worldNow).getMonth()+1;
        world.settings.season=month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
      }
    }
    if(compactCatchup)dailyRoutine();
    ambientMovement();
  }
  let livingRaf=0,livingLastFrame=0,livingLastPulse=0,livingLastSave=0;
  function visibleSpriteNodes(){
    const mapNodes=!$('scViewMap')?.hidden?Array.from($('scSprites')?.querySelectorAll('.sc-sprite[data-sc-resident]')||[]):[];
    const roomNodes=!$('scInterior')?.hidden?Array.from($('scRoomResidents')?.querySelectorAll('.sc-room-person[data-sc-resident]')||[]):[];
    return [...mapNodes,...roomNodes];
  }
  function refreshLivingDom(){
    if(!world)return;const lookup=new Map(world.residents.map(r=>[String(r.id),r]));
    visibleSpriteNodes().forEach(el=>{
      const r=lookup.get(String(el.dataset.scResident));if(!r)return;
      const key=spriteSignature(r);
      if(el.dataset.scRenderKey!==key){
        const label=el.classList.contains('sc-sprite')?`<span class="sc-sprite-label">${esc(r.name)}</span>`:'';
        el.innerHTML=sprite(r)+label;el.dataset.scRenderKey=key;
      }
      if(el.classList.contains('sc-sprite')){
        const p=r.position||{x:50,y:60};el.style.transition='none';el.style.left=clamp(p.x,2,97)+'%';el.style.top=clamp(p.y,5,95)+'%';
      }else if(el.classList.contains('sc-room-person')&&r.roomPosition){el.style.left=clamp(r.roomPosition.x,5,95)+'%';el.style.top=clamp(r.roomPosition.y,10,92)+'%';}
    });
  }
  function livingFrame(timestamp){
    if(!world||!$('space')?.classList.contains('active')){livingRaf=0;return;}
    const dt=livingLastFrame?Math.min(.12,(timestamp-livingLastFrame)/1000):0;livingLastFrame=timestamp;
    if(!document.hidden&&!world.settings.paused){
      let moved=false;world.residents.forEach(r=>{if(updateResidentMovement(r,dt))moved=true;});
      if(timestamp-livingLastPulse>2200){runAutonomousPulse();livingLastPulse=timestamp;}
      if(timestamp-livingLastSave>14000&&moved){persist();livingLastSave=timestamp;}
      if(moved||timestamp%250<32)refreshLivingDom();
    }
    livingRaf=requestAnimationFrame(livingFrame);
  }
  function startLivingLoop(){
    if(livingRaf)cancelAnimationFrame(livingRaf);
    livingLastFrame=0;livingLastPulse=0;livingLastSave=0;
    if(typeof requestAnimationFrame==='function')livingRaf=requestAnimationFrame(livingFrame);
  }
  function stopLivingLoop(){if(livingRaf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(livingRaf);livingRaf=0;livingLastFrame=0;}
  function startTicker(){
    clearInterval(tickTimer);
    tickTimer=setInterval(()=>{if(!world||!$('space')?.classList.contains('active'))return;advanceTime();renderMap();renderLatestLogs();if($('scInterior')&&!$('scInterior').hidden)renderInteriorResidents();persist()},10000);
    startLivingLoop();
  }
  function moveControlled(dx,dy){const r=currentResident(controlResidentId);if(!r||!world)return;r.controlled=true;world.currentController=r.id;const p=r.position||{x:50,y:60};queueResidentToPoint(r,p.x+dx*1.8,p.y+dy*1.8,{manual:true,targetStatus:'手动移动中',targetAction:'idle'});refreshLivingDom();persist()}
  function moveToPoint(e){const rect=$('scTownMap').getBoundingClientRect();const x=(e.clientX-rect.left)/rect.width*100,y=(e.clientY-rect.top)/rect.height*100;if(e.target.closest('.sc-building-wrap,.sc-building,.sc-sprite,.sc-building-delete'))return;const r=currentResident(controlResidentId);if(!r)return;r.controlled=true;queueResidentToPoint(r,x,y,{manual:true,targetStatus:'手动移动中',targetAction:'idle'});refreshLivingDom();persist()}
  function modal(title,body,kicker='SPACE CITY'){ $('scModalTitle').textContent=title;$('scModalKicker').textContent=kicker;$('scModalBody').innerHTML='<div class="sc-modal-content">'+body+'</div>';$('scModal').hidden=false;openModal=title; }
  function closeModal(){$('scModal').hidden=true;openModal=''}
  let closetSlot='hair';
  const SKIN_TONES=['#f9dfc8','#edc5a8','#d9a782','#bd8968','#91634d','#704b3d'];
  function clothingThumbPng(slot,item,color){
    const hex=/^#[0-9a-f]{6}$/i.test(String(color||''))?String(color):'#c4a4d3';
    const n=[...String(item||slot)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,11);
    const accent=['#f0d18d','#e6a7b7','#9ec7c1','#b9a6d7','#d69b79','#91a8c7'][n%6];
    const shade=(v,k)=>{const x=parseInt(v.slice(1),16),r=clamp((x>>16)+k,0,255),g=clamp(((x>>8)&255)+k,0,255),b=clamp((x&255)+k,0,255);return '#'+[r,g,b].map(z=>Math.round(z).toString(16).padStart(2,'0')).join('')};
    const dark=shade(hex,-42),light=shade(hex,32),edge='#514652';
    return pixelCanvasUrl('garment-product-v7:'+slot+':'+item+':'+hex,144,162,(ctx,baseRect)=>{
      const R=(x,y,w,h,c)=>baseRect(x*1.5,y*1.5,w*1.5,h*1.5,c);
      const hanger=()=>{
        R(46,5,3,7,'#9b8a91');R(39,11,17,2,'#b6a5aa');
        R(24,14,46,2,'#cfc0c1');R(28,14,2,5,'#cfc0c1');R(64,14,2,5,'#cfc0c1');
      };
      const sparkle=(x,y,c='#fff3dc')=>{R(x,y,2,2,c);R(x-1,y+1,4,1,c);};
      if(slot==='hair'){
        // Displayed as a standalone wig silhouette, never a whole head/body.
        R(18,34,60,42,edge);R(22,29,52,43,hex);R(25,21,46,20,dark);R(30,16,36,13,hex);
        R(32,18,26,5,light);R(23,37,10,31,dark);R(65,37,10,31,dark);
        if(/long|wave|curl|braid|ponytail|twin|fishtail|hime|curtain|mullet|wolf/.test(item)){
          R(15,40,10,43,hex);R(71,40,10,43,dark);R(18,63,7,14,light);R(72,59,6,17,light);
        }
        if(/ponytail|tie/.test(item)){R(67,33,11,12,edge);R(72,43,10,31,hex);R(75,61,5,14,dark)}
        if(/twin/.test(item)){R(9,37,9,29,hex);R(82,37,9,29,hex)}
        if(/bun/.test(item)){R(35,8,28,16,edge);R(39,5,20,17,hex);R(43,8,12,5,light)}
        if(/braid|fishtail/.test(item)){for(let y=42;y<78;y+=6){R(20,y,7,3,light);R(69,y+2,7,3,dark)}}
        if(/hime/.test(item)){R(16,47,11,29,hex);R(69,47,11,29,hex)}
        for(let x of [31,43,55])R(x,31,2,17,light);
        R(22,82,52,3,'#d8cbd4');sparkle(76,24,accent);
      }else if(slot==='top'){
        hanger();
        // Garment cut-out: sloped shoulders, sleeves and a shaped hem.
        R(32,18,32,3,edge);R(36,20,24,4,hex);R(26,24,44,4,edge);
        R(15,28,24,31,edge);R(57,28,24,31,edge);
        R(18,31,18,24,hex);R(60,31,18,24,dark);
        R(30,26,36,39,edge);R(33,29,30,33,hex);
        R(36,31,7,27,light);R(55,31,4,27,dark);
        R(34,62,28,4,edge);R(37,63,22,2,shade(hex,-12));
        if(/hoodie|sweatshirt/.test(item)){R(34,18,28,15,dark);R(39,21,18,8,light);R(36,51,24,8,dark);R(43,52,10,5,hex)}
        if(/shirt|blouse|denim|cardigan|blazer|polo/.test(item)){
          R(46,30,3,31,'#fff1df');for(let y=35;y<59;y+=6){R(47,y,2,2,accent)}
          R(29,31,7,8,light);R(60,31,7,8,light);
        }
        if(/knit|sweater|turtleneck/.test(item)){for(let y=37;y<59;y+=5){R(35,y,3,1,light);R(58,y,3,1,dark)}}
        if(/lace|blouse/.test(item)){for(let x=35;x<62;x+=6)R(x,58,3,3,'#fff5ee');R(32,31,7,5,'#fff5e9');R(57,31,7,5,'#fff5e9')}
        if(/offshoulder/.test(item)){R(34,25,28,4,edge);R(38,25,20,3,'#eec2c9')}
        if(/camisole/.test(item)){R(35,22,4,12,edge);R(59,22,4,12,edge);R(38,29,22,29,hex)}
        if(/crop/.test(item)){R(34,58,28,6,edge);R(36,59,24,3,light)}
        if(/sports/.test(item)){R(35,36,5,18,dark);R(57,36,5,18,dark);R(43,41,12,3,light)}
        if(/sailor/.test(item)){R(30,27,36,11,'#fff5e8');R(42,34,12,16,'#8a9db8')}
        if(/vest/.test(item)){R(34,31,8,27,dark);R(54,31,8,27,dark)}
        if(/tee/.test(item)){R(38,34,18,2,light)}
        R(18,53,4,4,accent);R(74,53,4,4,accent);sparkle(76,19,accent);
      }else if(slot==='bottom'){
        // Two fully closed trouser legs / skirt silhouettes; no hollow cut-outs.
        if(/skirt|pleated|micro|culottes|long/.test(item)){
          R(25,22,46,10,edge);R(29,24,38,6,hex);
          const end=/long/.test(item)?83:/micro/.test(item)?65:/culottes/.test(item)?69:76;
          for(let y=31;y<end;y++){
            const w=Math.round(26+(y-31)/(end-31)*18);
            R(48-w, y, w*2, 1, edge);
            R(49-w, y+1, w*2-2, 1, hex);
            if(y%5===0){R(48-w+5,y+1,2,1,light);R(48+w-8,y+1,2,1,dark)}
          }
          R(48-(/long/.test(item)?19:17),end,(/long/.test(item)?38:34),3,edge);
          if(/pleated/.test(item)){for(let x=31;x<68;x+=8)R(x,37,2,end-39,light)}
          if(/culottes/.test(item)){R(31,47,14,19,dark);R(51,47,14,19,dark)}
          if(/micro/.test(item)){R(30,48,36,4,accent)}
        }else if(/shorts/.test(item)){
          R(25,22,46,10,edge);R(29,24,38,6,hex);R(26,31,44,29,edge);R(29,33,38,25,hex);
          R(47,34,3,23,dark);R(31,57,13,4,edge);R(52,57,13,4,edge);
          R(34,62,9,7,'#edc3a7');R(54,62,9,7,'#edc3a7');
        }else{
          R(25,22,46,10,edge);R(29,24,38,6,hex);
          R(26,31,18,47,edge);R(52,31,18,47,edge);
          R(29,34,12,39,hex);R(55,34,12,39,hex);
          R(31,37,3,31,light);R(58,37,3,31,dark);
          R(47,31,3,8,edge);R(43,26,10,3,accent);
          if(/jeans|denim/.test(item)){
            R(31,36,8,3,light);R(58,36,8,3,light);R(33,41,3,22,'#e8d7bd');R(60,41,3,22,'#e8d7bd');
            R(30,50,12,2,accent);R(57,50,12,2,accent);
          }
          if(/cargo/.test(item)){R(26,47,17,13,dark);R(53,47,17,13,dark);R(29,50,11,7,light);R(56,50,11,7,light)}
          if(/flare|wide/.test(item)){R(24,67,22,12,hex);R(50,67,22,12,hex)}
          if(/jogger/.test(item)){R(26,72,18,5,dark);R(52,72,18,5,dark)}
          R(29,77,17,3,dark);R(55,77,17,3,dark);
        }
        R(29,20,38,2,light);sparkle(77,23,accent);
      }else if(slot==='dress'){
        hanger();
        R(34,17,28,9,edge);R(38,19,20,5,'#fff0e6');
        R(28,26,40,12,edge);R(31,28,34,8,hex);
        R(31,36,34,27,edge);R(34,38,28,23,hex);
        for(let y=62;y<84;y++){
          const w=Math.round(15+(y-62)*1.25);
          R(48-w,y,w*2,1,edge);R(49-w,y+1,w*2-2,1,hex);
          if(y%6===0){R(48-w+5,y+1,3,1,light);R(48+w-8,y+1,3,1,dark)}
        }
        R(26,82,44,3,edge);R(29,81,38,1,light);
        if(/floral|summer|party/.test(item)){for(const [x,y] of [[36,49],[54,57],[43,69],[61,75],[33,77]]){R(x,y,4,3,accent);R(x+1,y-1,2,2,'#fff4dc')}}
        if(/satin/.test(item)){R(36,39,3,38,light);R(60,39,3,38,dark)}
        if(/collar|shirt|pinafore/.test(item)){R(31,27,11,6,'#fff4e8');R(54,27,11,6,'#fff4e8');R(47,39,3,17,accent)}
        if(/ribbon/.test(item)){R(36,38,9,3,'#fff3df');R(52,38,9,3,'#fff3df');R(46,40,6,6,accent)}
        sparkle(77,25,accent);
      }else if(slot==='outer'){
        hanger();
        R(32,19,32,5,edge);R(36,21,24,3,hex);
        R(14,28,27,39,edge);R(55,28,27,39,edge);
        R(18,31,19,32,hex);R(59,31,19,32,dark);
        R(29,27,38,39,edge);R(33,30,30,34,hex);
        R(47,30,3,31,light);R(42,31,3,26,dark);
        R(30,46,12,9,light);R(57,46,12,9,light);
        if(/trench|coat/.test(item)){R(40,34,16,39,dark);R(44,36,8,32,hex);R(28,64,40,4,accent)}
        if(/puffer|fleece/.test(item)){for(let y=37;y<63;y+=6){R(18,y,60,2,light)}}
        if(/varsity/.test(item)){R(47,31,3,35,'#fff1dc');R(21,43,8,5,accent);R(67,43,8,5,accent)}
        if(/hooded/.test(item)){R(37,16,22,14,dark);R(41,18,14,8,hex)}
        R(20,66,56,3,dark);sparkle(77,19,accent);
      }else if(slot==='shoes'){
        // A pair of shoes shown separately, with distinct silhouettes by style.
        const shoe=(x,y,w,h,c)=>{R(x+2,y+h-3,w-4,3,edge);R(x,y+3,w,h-4,edge);R(x+3,y+5,w-7,h-8,c);R(x+4,y+6,Math.max(3,w-13),2,light)};
        shoe(10,45,34,21,hex);shoe(52,45,34,21,shade(hex,-12));
        if(/boots/.test(item)){R(15,22,21,28,edge);R(18,25,15,23,hex);R(57,22,21,28,edge);R(60,25,15,23,shade(hex,-12))}
        if(/heels/.test(item)){R(37,58,5,13,edge);R(79,58,5,13,edge)}
        if(/sandal/.test(item)){R(13,53,27,6,light);R(55,53,27,6,light);R(22,47,3,9,accent);R(64,47,3,9,accent)}
        if(/maryjane/.test(item)){R(17,50,20,3,accent);R(59,50,20,3,accent)}
        if(/platform/.test(item)){R(9,64,36,5,edge);R(51,64,36,5,edge)}
        if(/loafer|leather/.test(item)){R(13,49,26,7,dark);R(55,49,26,7,dark)}
        R(23,73,50,3,'#d8cbd4');
      }else if(slot==='accessory'){
        if(item==='acc-glasses'){R(13,35,30,4,edge);R(53,35,30,4,edge);R(13,39,4,14,edge);R(39,39,4,14,edge);R(53,39,4,14,edge);R(79,39,4,14,edge);R(42,40,12,3,accent);R(18,40,21,8,'#a9d4dc');R(57,40,21,8,'#a9d4dc')}
        else if(/hat|beret/.test(item)){R(13,47,72,7,edge);R(20,28,58,20,hex);R(30,20,38,13,light);R(18,48,62,4,dark);sparkle(73,22,accent)}
        else if(/bag|backpack|purse/.test(item)){R(23,20,50,56,edge);R(27,24,42,47,hex);R(31,29,34,7,light);R(34,56,28,8,dark);R(17,31,8,36,accent);R(40,42,17,7,accent)}
        else if(/necklace|earrings/.test(item)){R(22,27,52,9,edge);R(26,31,44,4,hex);R(46,37,8,27,accent);R(41,63,18,8,light);sparkle(48,68,'#fff1c8')}
        else if(/scarf/.test(item)){R(14,25,68,20,edge);R(18,29,60,12,hex);R(56,43,18,34,edge);R(60,47,10,26,light)}
        else if(/watch/.test(item)){R(40,13,17,70,edge);R(44,20,9,20,hex);R(35,40,27,25,edge);R(39,44,19,17,light);R(46,49,5,6,accent)}
        else if(/flower/.test(item)){for(const [x,y,c] of [[25,29,'#e9a8bf'],[39,19,'#fff0d2'],[53,29,'#e9a8bf'],[39,40,accent]])R(x,y,13,12,c);R(42,31,8,8,'#fff5df')}
        else if(/bowtie/.test(item)){R(15,37,31,24,hex);R(50,37,31,24,hex);R(43,42,12,14,edge);R(19,40,20,9,light);R(57,40,20,9,light)}
        else{R(20,28,20,24,hex);R(56,28,20,24,hex);R(38,35,20,18,accent);sparkle(48,69,light)}
      }else if(slot==='sleep'){
        // Folded pajama set: top and bottoms displayed as two garments.
        if(/nightgown|robe|cloud/.test(item)){
          R(31,18,34,9,edge);R(35,21,26,5,hex);R(27,27,42,49,edge);R(31,30,34,42,hex);
          for(let y=42;y<70;y+=7){R(35,y,26,2,light)}
        }else{
          R(16,20,29,39,edge);R(19,23,23,33,hex);R(23,29,15,3,light);
          R(52,20,29,39,edge);R(55,23,23,33,hex);R(59,29,15,3,light);
          R(19,61,23,18,edge);R(23,64,15,12,hex);R(55,61,23,18,edge);R(59,64,15,12,hex);
        }
      }else{
        // Empty/default categories get a neutral wardrobe hanger, never an undefined name.
        hanger();R(25,27,46,42,edge);R(29,31,38,33,hex);R(34,36,27,2,light);
      }
      // Product-card plinth and small studio highlights.
      R(22,88,52,3,'#d8cbd4');R(29,92,38,2,'#eee5e9');
    });
  }
  function previewResidentForItem(baseResident,slot,item,color){
    const preview=clone(baseResident||{});
    preview.outfit={...clone(DEFAULT_OUTFIT),...(preview.outfit||{})};
    if(slot==='accessory'){
      normalizeAccessoryLayers(preview.outfit);
      if(item==='acc-none'){
        ACCESSORY_LAYER_KEYS.forEach(k=>preview.outfit.accessories[k]='');
        preview.outfit.accessory='acc-none';
      }else{
        const layer=ACCESSORY_LAYER_BY_ID[item];
        if(layer)preview.outfit.accessories[layer]=item;
        preview.outfit.accessory='acc-none';
      }
    }
    else if(slot==='sleep'){
      preview.outfit={...preview.outfit,...(preview.wardrobe?.sleepOutfit||{}),sleepwear:item};
      preview.outfit.top=preview.outfit.top||'top-tee';
      preview.outfit.lowerWearMode=item==='sleep-nightgown'?'dress':'bottom';
      preview.outfit.isSleeping=true;
    }else{
      preview.outfit[slot]=item;
      if(slot==='hair')preview.outfit.hairColor=color||preview.outfit.hairColor;
      if(slot==='top')preview.outfit.topColor=color||preview.outfit.topColor;
      if(slot==='bottom')preview.outfit.bottomColor=color||preview.outfit.bottomColor;
      if(slot==='dress'){preview.outfit.top='';preview.outfit.lowerWearMode='dress';preview.outfit.topColor=color||preview.outfit.topColor;}
      if(slot==='top'||slot==='bottom'){preview.outfit.dress='';preview.outfit.lowerWearMode='bottom';}
      if(slot==='outer')preview.outfit.outerColor=color||preview.outfit.outerColor;
      if(slot==='shoes')preview.outfit.shoeColor=color||preview.outfit.shoeColor;
    }
    preview.motion={...(preview.motion||{}),action:'idle',facing:'down'};
    preview.pose='idle';
    return preview;
  }
  function clothingArt(slot,item,color,baseResident){
    const preview=previewResidentForItem(baseResident,slot,item,color);
    return `<span class="sc-cloth-fit-preview">${spriteFrame(preview,0,1)}</span>`;
  }
  function isClothingSelected(r,slot,item,selectedItem){
    return slot==='accessory'?accessoryItemActive(r,item):selectedItem===item;
  }
  function closetModal(id,slot='hair'){
    const r=currentResident(id||selectedResidentId);if(!r)return;selectedResidentId=r.id;closetSlot=slot;
    const cats=[['hair','发型','✦'],['top','上衣','▱'],['bottom','下装','▤'],['dress','连衣裙','♧'],['outer','外套','◇'],['shoes','鞋子','⌑'],['accessory','配饰','✧'],['sleep','睡衣','☾'],['face','面容','☻']];
    const activeCat=cats.find(c=>c[0]===closetSlot)||cats[0];
    normalizeAccessoryLayers(r.outfit);
    const selectedItem=closetSlot==='sleep'?(r.wardrobe.sleepOutfit?.sleepwear||'sleep-set'):(r.outfit[closetSlot]||'');
    const colorKey={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[closetSlot];
    const currentColor=closetSlot==='face'?(r.outfit.skin||SKIN_TONES[1]):((closetSlot==='sleep'?r.wardrobe.sleepOutfit?.[colorKey]:r.outfit[colorKey])||COLORS[0]);
    const choices=(CLOTHES[closetSlot]||[]).map(([item,label])=>{
      const active=isClothingSelected(r,closetSlot,item,selectedItem);
      return `<button class="sc-clothes-item ${active?'active':''}" data-sc-cloth="${item}" data-slot="${closetSlot}"><span class="sc-cloth-thumb">${clothingArt(closetSlot,item,currentColor,r)}</span><span class="sc-cloth-name">${esc(label)}</span><span class="sc-cloth-check">${active?'✓ 已选':'试穿'}</span></button>`;
    }).join('');
    const previewSprite=closetSlot==='sleep'?sprite({...r,outfit:{...(r.wardrobe.sleepOutfit||r.outfit),isSleeping:true}}):sprite(r);
    const faceGroups=[['faceShape','脸型',[['oval','鹅蛋脸'],['round','圆脸'],['soft-square','柔和方脸'],['auto','自动']]],['eyeShape','眼型',[['almond','杏眼'],['round','圆眼'],['narrow','细长眼'],['down','下垂眼'],['auto','默认']]],['browShape','眉形',[['soft','自然眉'],['straight','平眉'],['arched','弯眉'],['auto','默认']]],['bodyShape','身形轮廓',[['auto','根据角色资料'],['feminine','偏女性轮廓'],['masculine','偏男性轮廓'],['balanced','中性匀称']]]];
    const faceEditor=faceGroups.map(([key,label,opts])=>`<div class="sc-face-feature"><b>${label}</b><div>${opts.map(([v,n])=>`<button class="${(r.outfit[key]||'auto')===v?'active':''}" data-sc-face-feature="${key}" data-sc-face-value="${v}">${n}</button>`).join('')}</div></div>`).join('');
    const itemChoices=closetSlot==='face'?`<div class="sc-face-editor">${faceEditor}<p class="sc-note">面容由真实像素色块组合，调整后会同步到衣柜、地图、室内和居民档案。</p></div>`:choices;
    const outfitLabel=closetSlot==='accessory'?(ACCESSORY_LAYER_KEYS.filter(k=>r.outfit.accessories?.[k]).length+' 件配饰搭配'):(Object.values(CLOTHES).flat().find(([key])=>key===selectedItem)?.[1]||'自定义搭配');
    $('scModalTitle').textContent=r.name+' · 专属衣帽间';$('scModalKicker').textContent='THE LITTLE WARDROBE · STYLE STUDIO';$('scModal').hidden=false;openModal='衣柜';
    $('scModalBody').dataset.closetResident=r.id;
    $('scModalBody').innerHTML=`<div class="sc-modal-content sc-closet-content">
      <section class="sc-closet-stage"><div class="sc-closet-stage-top"><span>CHARACTER ATELIER · REFINED PIXEL PROPORTION</span><span class="sc-closet-live">● LIVE PREVIEW</span></div><div class="sc-closet-mirror"><div class="sc-closet-mirror-glow"></div><div class="sc-closet-avatar">${previewSprite}</div><div class="sc-closet-plinth"></div></div><div class="sc-closet-caption"><div><small>正在试穿</small><b>${esc(outfitLabel)}</b></div><span class="sc-closet-star">✦</span></div></section>
      <section class="sc-closet-section"><div class="sc-closet-section-head"><div><small>COLLECTION</small><h3>挑选单品</h3></div><span>${closetSlot==='face'?'4 项面容设置':(CLOTHES[closetSlot]||[]).length+' 件可选'}</span></div><div class="sc-closet-categories">${cats.map(([k,n,ico])=>`<button class="${closetSlot===k?'active':''}" data-sc-slot="${k}"><i>${ico}</i><span>${n}</span></button>`).join('')}</div><div class="sc-closet-picked"><b>${activeCat[1]}</b><span>${closetSlot==='accessory'?'支持多件叠搭':'选择单品 · 大图即时试穿'}</span></div><div class="sc-clothes-grid ${closetSlot==='face'?'sc-face-grid':''}">${itemChoices}</div></section>
      <section class="sc-closet-section sc-color-section"><div class="sc-closet-section-head"><div><small>COLOR PALETTE</small><h3>${closetSlot==='face'?'肤色选择':'专属配色'}</h3></div><span>${closetSlot==='face'?SKIN_TONES.length+' 种肤色':COLORS.length+' 种颜色'}</span></div><div class="sc-color-row">${(closetSlot==='face'?SKIN_TONES:COLORS).map(c=>`<button class="sc-color-swatch ${currentColor===c?'active':''}" style="--swatch:${c};background:${c}" data-sc-color="${c}" data-slot="${closetSlot}" aria-label="选择颜色 ${c}"></button>`).join('')}</div></section>
      <section class="sc-closet-section"><div class="sc-closet-section-head"><div><small>MY LOOKBOOK</small><h3>我的穿搭收藏</h3></div><span>${(r.wardrobe.presets||[]).length} 套</span></div><div class="sc-closet-presets">${(r.wardrobe.presets||[]).map((p,i)=>`<button class="sc-lookbook-card" data-sc-outfit-preset="${i}"><span>${sprite({...r,outfit:p.outfit})}</span><b>${esc(p.name)}</b><small>点击套用</small></button>`).join('')||'<div class="sc-closet-empty">还没有收藏穿搭。完成搭配后，可以保存到这里。</div>'}</div></section>
      <div class="sc-closet-actions"><button class="sc-btn sc-soft" data-sc-action="save-outfit">＋ 保存搭配</button><button class="sc-btn sc-soft" data-sc-action="share-outfit">分享穿搭</button><button class="sc-btn ${r.wardrobe.auto===false?'sc-soft':'sc-primary'}" data-sc-action="toggle-auto-outfit">${r.wardrobe.auto===false?'开启自动换装':'自动换装：开启'}</button></div><button class="sc-btn sc-primary sc-full sc-closet-done" data-sc-action="close-modal">完成搭配</button></div>`;
  }
  function applyClothing(slot,id){const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;if(slot==='accessory')toggleAccessory(r,id);else r.outfit[slot]=id;if(slot==='dress'&&id){r.outfit.top='';r.outfit.lowerWearMode='dress';}if(slot==='bottom'&&id){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='top'&&id){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}drawClosetRefresh();persist();}
  function drawClosetRefresh(){const id=$('scModalBody').dataset.closetResident;closetModal(id,closetSlot)}
  function saveOutfit(){const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;const n=prompt('给这套穿搭取个名字：','我的搭配');if(!n)return;r.wardrobe.presets=r.wardrobe.presets||[];r.wardrobe.presets.push({name:n.slice(0,30),outfit:clone(r.outfit),createdAt:now()});persist();closetModal(r.id,closetSlot);notify('穿搭已保存。')}
  function shareOutfit(){const source=currentResident($('scModalBody').dataset.closetResident);if(!source)return;const others=world.residents.filter(r=>r.id!==source.id);if(!others.length){notify('城市里暂时没有其他居民。');return}modal('分享穿搭',`<p class="sc-note">把 ${esc(source.name)} 当前的像素穿搭复制给另一位居民。</p><select id="scOutfitTarget" class="sc-input">${others.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select><button class="sc-btn sc-primary sc-full" data-sc-action="apply-shared-outfit">应用这套穿搭</button>`)}
  function applySharedOutfit(){const source=selectedResidentId,target=currentResident($('scOutfitTarget')?.value);const from=currentResident(source);if(!from||!target)return;target.outfit=clone(from.outfit);target.wardrobe.dayOutfit=clone(from.wardrobe?.dayOutfit||from.outfit);target.wardrobe.sleepOutfit=clone(from.wardrobe?.sleepOutfit||from.outfit);target.wardrobe.auto=from.wardrobe?.auto!==false;target.wardrobe.presets=target.wardrobe.presets||[];target.wardrobe.presets.push({name:'来自 '+from.name+' 的穿搭',outfit:clone(from.outfit),createdAt:now()});log('分享穿搭',from.name+' 把一套穿搭分享给 '+target.name+'。','wardrobe',target.id);persist();closetModal(from.id,closetSlot);notify('穿搭已分享给 '+target.name+'。')}
  function renderProfile(id){
    const r=currentResident(id);if(!r)return;
    const expressions=[['neutral','自然','😐'],['happy','开心','😊'],['laugh','大笑','😆'],['shy','害羞','☺️'],['wink','眨眼','😉'],['sad','难过','🥺'],['cry','哭泣','😭'],['angry','生气','😠'],['surprised','惊讶','😲'],['sleepy','困倦','😴']];
    const poses=[['idle','站立','🧍'],['walk','行走','🚶'],['run','小跑','🏃'],['wave','挥手','👋'],['hug','拥抱','🫂'],['sit','坐下','🪑'],['read','阅读','📖'],['dance','跳舞','💃'],['sleep','睡觉','💤'],['work','工作','🧰'],['eat','用餐','🍽️'],['talk','聊天','💬'],['shop','购物','🛍️']];
    modal(r.name+' · 居民档案',`<div class="sc-outfit-preview sc-profile-preview" id="scProfilePreview">${sprite(r)}</div><p><b>${esc(r.name)}</b> · ${r.age} 岁</p><p>${esc(r.kind==='user'?'用户自设':r.kind==='char'?'主页 CHAR':'NPC')} · ${esc(r.role||'居民')}</p><p>${esc(r.personality||'还没有填写性格资料。')}</p><p>当前状态：<strong id="scProfileStatus">${esc(r.status||'自由活动')}</strong></p><section class="sc-expression-panel"><div class="sc-profile-pick-head"><b>人物表情</b><small>点击立即应用</small></div><div class="sc-profile-expression-grid">${expressions.map(([v,n,ico])=>`<button class="sc-profile-option ${r.expression===v?'active':''}" data-sc-expression="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div><div class="sc-profile-pick-head"><b>人物动作</b><small>点击立即应用</small></div><div class="sc-profile-pose-grid">${poses.map(([v,n,ico])=>`<button class="sc-profile-option ${r.pose===v?'active':''}" data-sc-pose="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div></section><div class="sc-short-actions"><button class="sc-btn sc-primary" data-sc-action="closet-one" data-id="${esc(id)}">换装</button><button class="sc-btn sc-soft" data-sc-action="control-one" data-id="${esc(id)}">手动控制</button><button class="sc-btn sc-soft" data-sc-action="edit-resident" data-id="${esc(id)}">编辑资料</button></div>`);
  }
  function applyProfileVisual(id,kind,value){
    const r=currentResident(id);if(!r)return;
    if(kind==='expression')r.expression=value;else if(kind==='pose'){const m=livingMotion(r);m.path=[];m.pathIndex=0;m.targetBuildingId='';m.action=ANIMATED_POSES.has(value)?value:'idle';m.activityUntil=now()+12000;r.pose=m.action;}
    const preview=$('scProfilePreview');if(preview)preview.innerHTML=sprite(r);const editPreview=$('scEditPreview');if(editPreview)editPreview.innerHTML=sprite(r);
    const status=$('scProfileStatus')||$('scEditStatus');if(status&&kind==='pose'){const labels={idle:'站立中',walk:'正在行走',run:'正在小跑',wave:'正在挥手',hug:'正在拥抱',sit:'坐下休息',read:'正在阅读',dance:'正在跳舞',sleep:'正在睡觉',work:'正在工作',eat:'正在用餐',talk:'正在交谈',shop:'正在购物'};r.status=labels[value]||r.status;status.textContent=r.status;}
    document.querySelectorAll('[data-sc-expression]').forEach(el=>el.classList.toggle('active',el.dataset.scExpression===r.expression));
    document.querySelectorAll('[data-sc-pose]').forEach(el=>el.classList.toggle('active',el.dataset.scPose===r.pose));
    log('角色状态更新',r.name+' 的'+(kind==='expression'?'表情':'动作')+'已调整。','appearance',r.id);
    renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents();persist();notify(kind==='expression'?'表情已即时更换。':'动作已即时切换。');
  }
  function addResidentModal(){const contacts=people().filter(p=>!world.residents.some(r=>r.kind==='char'&&r.sourceId===p.id));const ps=personas().filter(p=>!world.residents.some(r=>r.kind==='user'&&r.sourceId===p.id));modal('添加居民',`<div class="sc-tabs-inline"><button class="active" data-sc-add-tab="npc">创建 NPC</button><button data-sc-add-tab="char">添加主页 CHAR</button><button data-sc-add-tab="persona">添加用户自设</button></div><div id="scAddResidentForm"><div class="sc-form-row"><label>居民姓名</label><input id="scNpcName" placeholder="输入姓名"></div><div class="sc-form-row"><label>年龄（固定）</label><input id="scNpcAge" type="number" min="1" max="100" value="24"></div><div class="sc-form-row"><label>人物身形倾向</label><select id="scNpcGender" class="sc-input"><option value="">中性 / 不指定</option><option value="女性">偏女性轮廓</option><option value="男性">偏男性轮廓</option></select></div><div class="sc-form-row"><label>职业 / 身份</label><input id="scNpcRole" placeholder="例如：咖啡师、学生、插画师"></div><div class="sc-form-row"><label>性格与兴趣</label><textarea id="scNpcPersonality" placeholder="例如：慢热、喜欢音乐和散步"></textarea></div><button class="sc-btn sc-primary sc-full" data-sc-action="create-npc">创建 NPC</button></div><div id="scAddCharList" hidden>${contacts.map(p=>`<button class="sc-clothes-item sc-full" data-sc-add-char="${esc(p.id)}">${esc(p.name)} · 添加为 CHAR</button>`).join('')||'<p>没有尚未加入城市的主页 CHAR。</p>'}</div><div id="scAddPersonaList" hidden>${ps.map(p=>`<button class="sc-clothes-item sc-full" data-sc-add-persona="${esc(p.id)}">${esc(p.name)} · 添加为用户角色</button>`).join('')||'<p class="sc-note">没有尚未加入城市的自设。请先在主页【自设】创建。</p>'}</div>`)}
  function addPersona(id){const p=personas().find(x=>String(x.id)===String(id));if(!p)return;if(world.residents.some(r=>r.kind==='user')){notify('这座城市已经有一个用户自设。请先移除现有用户角色，再添加其他自设。');return}if(world.residents.length>=world.settings.residentLimit){notify('已达到居民数量上限。');return}const r=makeResident({kind:'user',sourceId:p.id,name:p.name,gender:p.gender||p.sex||'',age:p.age||24,role:p.role||'用户自设',personality:p.personality||p.description||'',avatar:p.avatar||''});r.personaSnapshot=clone(p);world.personaRef={id:p.id,snapshot:clone(p)};r.position={x:48,y:52};world.residents.unshift(r);world.currentController=r.id;controlResidentId=r.id;log('用户自设加入城市',p.name+' 已作为用户角色加入城市。','resident',r.id);closeModal();renderResidents();renderMap();persist();notify('已添加你创建的自设。')}
  function createNpc(){const name=$('scNpcName')?.value.trim();if(!name){notify('请先填写 NPC 姓名。');return}if(world.residents.length>=world.settings.residentLimit){notify('已经达到当前居民数量上限。');return}const r=makeResident({kind:'npc',name,gender:$('scNpcGender')?.value||'',age:$('scNpcAge').value,role:$('scNpcRole').value,personality:$('scNpcPersonality').value});const n=world.residents.length;r.position={x:18+(n%4)*20,y:50+Math.floor(n/4)*8};world.residents.push(r);log('新居民入住',r.name+' 加入了这座城市。','resident',r.id);closeModal();renderResidents();renderMap();persist();notify('NPC 已加入城市。')}
  function addChar(id){const p=people().find(x=>x.id===id);if(!p)return;if(world.residents.length>=world.settings.residentLimit){notify('已达到居民数量上限。');return}const r=makeResident({kind:'char',sourceId:p.id,name:p.name,gender:p.gender||p.sex||'',role:p.role,personality:p.personality||p.description,avatar:p.avatar,age:p.age||24});const n=world.residents.length;r.position={x:18+(n%4)*20,y:50+Math.floor(n/4)*8};world.residents.push(r);log('CHAR 加入城市',p.name+' 加入了城市生活。','resident');closeModal();renderResidents();renderMap();persist()}
  function interactResident(id){const r=currentResident(id);if(!r)return;world.residents.forEach(x=>{if(x.id!==id&&x.kind==='npc'&&r.kind==='npc'){const rel=relationship(id,x.id);if(rel)rel.affinity=clamp(rel.affinity+8,0,100);else if(Math.random()<.5)addRelationship(id,x.id,'friend','auto',28)}});setResidentAction(r,'talk','happy','正在社交',10000);log('居民互动',r.name+' 与其他居民进行了一次日常交流。','social',id);persist();renderResidents();renderRelations();notify('互动已记录，关系亲密度可能有所变化。')}
  function saveRelation(){const a=currentResident($('scRelA').value),b=currentResident($('scRelB').value),type=$('scRelType').value;if(!a||!b||a.id===b.id){notify('请选择两位不同居民。');return}if(['lover','spouse'].includes(type)&&!relationAllowed(a,b,true)){notify('这组角色不能由用户设定为恋爱关系：只允许用户与 CHAR、CHAR 与 CHAR（手动确认），以及 NPC 与 NPC。');return}addRelationship(a.id,b.id,type,'user',type==='friend'?25:100);if(type==='lover'||type==='spouse'){const fam=makeCoupleFamily(a,b);log('共同住所已安排',a.name+' 与 '+b.name+' 已成为'+(type==='spouse'?'夫妻':'恋人')+'，共同居住于 '+(world.map.buildings.find(x=>x.id===fam?.sharedHomeId)?.name||'居民公寓')+'。','family');}renderRelations();renderResidents();renderMap();persist();notify(['lover','spouse'].includes(type)?'关系已保存，双方已安排共同居住。':'关系设置已保存。')}
  function createFamily(){const opts=world.residents.map(r=>`<label class="sc-choice"><input type="checkbox" value="${esc(r.id)}"><span>${esc(r.name)}</span></label>`).join('');const homes=(world.map.buildings||[]).filter(b=>b.type==='home');const homeOpts=homes.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');modal('建立家庭',`<div class="sc-form-row"><label>家庭名称</label><input id="scFamilyName" placeholder="例如：云朵公寓"></div><div class="sc-form-row"><label>选择共同住所</label><select id="scFamilyHome" class="sc-input">${homeOpts||'<option value="home">居民公寓</option>'}</select></div><div class="sc-form-row"><label>选择家庭成员</label><div class="sc-choice-grid">${opts}</div></div><p class="sc-note">创建后，所有家庭成员会共享这处住所，并在居家时间回到这里。</p><button class="sc-btn sc-primary sc-full" data-sc-action="save-family">建立家庭并安排共同居住</button>`)}
  function saveFamily(){const ids=[...document.querySelectorAll('#scModalBody input[type=checkbox]:checked')].map(x=>x.value);if(ids.length<2){notify('至少选择两位家庭成员。');return}const name=$('scFamilyName').value.trim()||'我们的家庭';const homeId=$('scFamilyHome')?.value||'home';const linked=(world.families||[]).filter(f=>(f.memberIds||[]).some(id=>ids.includes(id)));const f=linked[0]||{id:uid('family'),createdAt:world.worldNow};f.name=name;f.memberIds=Array.from(new Set([...ids,...linked.flatMap(x=>x.memberIds||[])]));f.sharedHomeId=homeId;world.families=world.families.filter(x=>x===f||!linked.includes(x));if(!linked.length)world.families.push(f);f.memberIds.forEach((id,i)=>{const r=currentResident(id);if(r){r.familyId=f.id;r.householdId=f.id;r.homeId=homeId;if(ids.includes(id)){r.buildingId=homeId;r.status='家庭共同居住';r.roomPosition={x:28+(i%4)*15,y:73};}}});for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)if(!relationship(ids[i],ids[j]))addRelationship(ids[i],ids[j],'family','user',50);log('建立家庭',name+' 已建立，共同住所：'+(world.map.buildings.find(x=>x.id===homeId)?.name||'居民公寓')+'；成员：'+f.memberIds.map(id=>displayResident(currentResident(id))).join('、'),'family');closeModal();renderRelations();renderResidents();renderMap();persist();notify('家庭已建立，所有成员已经搬入共同住所。')}
  function openCalendar(){setTab('records');renderRecords('calendar')}
  function addCalendar(){const title=prompt('纪念日或活动名称：');if(!title)return;const date=prompt('日期（YYYY-MM-DD）：',new Date(world.worldNow).toISOString().slice(0,10))||'';world.calendar.push({id:uid('cal'),title:title.slice(0,60),date,kind:'纪念日',note:''});persist();renderRecords('calendar')}
  function exportBackup(id=''){const w=id?worlds.find(x=>x.id===id):world;if(!w)return;const blob=new Blob([JSON.stringify({format:'LOVE_RECORD_SPACE_CITY',version:1,exportedAt:now(),world:clone(w)},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(w.name||'SPACE_CITY').replace(/[\\/:*?"<>|]/g,'_')+'.space-city.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
  async function importBackup(file){try{const obj=JSON.parse(await file.text());const w=obj.world||obj;if(!w||!Array.isArray(w.residents)||!w.id)throw new Error('备份格式不正确');const copy=clone(w);copy.id=uid('import-city');copy.name=(copy.name||'导入城市')+'（导入）';copy.createdAt=now();copy.updatedAt=now();worlds.push(copy);await idbPut(copy);await writeRegistry();renderCityList();notify('城市备份已作为新城市导入，原有城市未覆盖。')}catch(e){notify('导入失败：'+e.message)}}
  function saveSettings(){advanceTime();const oldLimit=world.settings.residentLimit;world.settings.speed=$('scSpeed').value;world.settings.customSpeed=clamp($('scCustomSpeed').value,1,120);world.settings.realMultiplier=speedMultiplier();world.settings.paused=$('scPaused').checked;world.settings.residentLimit=clamp($('scResidentLimit').value,1,150);world.settings.weather=$('scWeatherSelect').value;world.settings.season=$('scSeasonSelect').value;world.map.weather=world.settings.weather;world.map.season=world.settings.season;if(world.residents.length>world.settings.residentLimit)notify('当前居民人数高于新上限。已有居民不会被删除，只是暂时不能新增。');persist();renderMap();notify('城市设置已保存。')}
  function expandArea(){const options=['海滨街区','城市中心','郊外住宅区','娱乐街区','高级住宅区'];const next=options.find(x=>!world.map.unlockedAreas.includes(x));if(!next){notify('所有预设新区都已解锁。');return}world.map.unlockedAreas.push(next);world.map.activeArea=next;const base=BUILDINGS.map((b,i)=>({...b,id:next+'-'+b.id,x:12+(i%3)*34,y:22+Math.floor(i/3)*47,area:next}));world.map.buildings.push(...base.slice(0,3));log('新区开放',next+' 已加入城市地图。','city');renderMap();persist();notify(next+' 已解锁。')}
  function addBuildingModal(){modal('新增城市店面',`<div class="sc-form-row"><label>店面名称</label><input id="scBuildingName" placeholder="例如：月光花房、海盐面包屋" maxlength="24"></div><div class="sc-form-row"><label>店面类型 · 决定建筑与室内风格</label><select id="scBuildingType" class="sc-input"><option value="cafe">咖啡馆 / 餐饮</option><option value="market">夜市 / 小吃街</option><option value="apartment">公寓 / 居民住宅</option><option value="bakery">面包房 / 甜品店</option><option value="flower">花店 / 植物店</option><option value="shop">生活商店</option><option value="boutique">服装精品店</option><option value="library">图书馆 / 阅读空间</option><option value="gallery">画廊 / 艺术工作室</option><option value="cinema">影院 / 娱乐</option><option value="teahouse">茶屋</option><option value="pier">码头 / 海滨设施</option><option value="plaza">广场 / 公共空间</option><option value="home">住宅</option><option value="school">学校</option><option value="studio">兴趣工作室</option><option value="park">公园</option></select></div><div class="sc-form-row"><label>店面简介</label><textarea id="scBuildingDesc" placeholder="描述这家店的特色、服务和氛围……"></textarea></div><p class="sc-note">每种类型都有独立的像素建筑、室内配色与家具组合。自建店面之后可以在地图卡片右上角删除。</p><button class="sc-btn sc-primary sc-full" data-sc-action="save-building">创建专属店面</button>`)}
  function saveBuilding(){const name=$('scBuildingName')?.value.trim();if(!name){notify('请填写店面名称。');return}const type=$('scBuildingType').value;const places=[[15,20],[48,17],[80,22],[20,69],[52,70],[83,69],[33,42],[67,43],[15,43],[84,44],[48,88],[88,88]];const used=new Set(world.map.buildings.filter(b=>(b.area||'中心城区')===(world.map.activeArea||'中心城区')).map(b=>Math.round(b.x)+','+Math.round(b.y)));const pos=places.find(p=>!used.has(p[0]+','+p[1]))||[10+Math.random()*80,15+Math.random()*70];const icons={home:'⌂',apartment:'▥',market:'♨',cafe:'☕',shop:'▣',park:'♣',school:'▤',studio:'✎',bakery:'♨',library:'▤',flower:'✿',teahouse:'茶',pier:'⚓',plaza:'✦',boutique:'◇',gallery:'▧',cinema:'▣'};const building={id:uid('building'),createdByUser:true,name,icon:icons[type]||'⌂',type,x:pos[0],y:pos[1],area:world.map.activeArea||'中心城区',desc:$('scBuildingDesc').value.trim(),open:'全天',createdAt:now()};world.map.buildings.push(building);log('新建筑落成',name+' 已加入 '+(world.map.activeArea||'中心城区')+'。','city');closeModal();renderMap();persist();notify('「'+name+'」已创建，专属室内已准备好。')}
  function deleteBuilding(id){const b=world?.map?.buildings?.find(x=>String(x.id)===String(id));if(!b)return;if(!isUserCreatedBuilding(b)){notify('系统预设地点不能直接删除。');return}if(!confirm('确定删除自建店面「'+b.name+'」吗？店面家具布局会一起移除，居民会回到原住所。'))return;const home=world.map.buildings.find(x=>x.id==='home'&&x.id!==b.id)||world.map.buildings.find(x=>x.type==='home'&&x.id!==b.id);const homeId=home?.id||'home';world.residents.forEach(r=>{if(r.buildingId===b.id){r.buildingId=homeId;r.status='回到住所';r.roomPosition={x:50,y:78};const m=livingMotion(r);m.roomPath=[];m.roomPathIndex=0;m.roomTargetFurniture='';m.occupiedFurniture='';m.action='idle';r.pose='idle'}if(r.homeId===b.id)r.homeId=homeId;if(r.jobId===b.id)r.jobId='cafe'});(world.families||[]).forEach(f=>{if(f.sharedHomeId===b.id)f.sharedHomeId=homeId});if(world.currentLocation===b.id)world.currentLocation=homeId;world.map.buildings=world.map.buildings.filter(x=>x.id!==b.id);if(interiorBuildingId===b.id){$('scInterior').hidden=true;$('scWorld').hidden=false;interiorBuildingId=''}log('删除自建店面',b.name+' 已从 '+(b.area||'城市地图')+' 移除。','city');renderMap();renderInteriorResidents();persist();notify('店面「'+b.name+'」已删除。')}
  function editResidentModal(id){
    const r=currentResident(id);if(!r)return;
    const expressions=[['neutral','自然','😐'],['happy','开心','😊'],['laugh','大笑','😆'],['shy','害羞','☺️'],['wink','眨眼','😉'],['sad','难过','🥺'],['cry','哭泣','😭'],['angry','生气','😠'],['surprised','惊讶','😲'],['sleepy','困倦','😴']];
    const poses=[['idle','站立','🧍'],['walk','行走','🚶'],['run','小跑','🏃'],['wave','挥手','👋'],['hug','拥抱','🫂'],['sit','坐下','🪑'],['read','阅读','📖'],['dance','跳舞','💃'],['sleep','睡觉','💤'],['work','工作','🧰'],['eat','用餐','🍽️'],['talk','聊天','💬'],['shop','购物','🛍️']];
    modal('编辑居民资料',`<div class="sc-outfit-preview sc-profile-preview" id="scEditPreview">${sprite(r)}</div><div class="sc-form-row"><label>姓名</label><input id="scEditName" value="${esc(r.name)}"></div><div class="sc-form-row"><label>固定年龄</label><input id="scEditAge" type="number" min="1" max="100" value="${r.age}"></div><div class="sc-form-row"><label>职业 / 身份</label><input id="scEditRole" value="${esc(r.role||'')}"></div><div class="sc-form-row"><label>性格与兴趣</label><textarea id="scEditPersonality">${esc(r.personality||'')}</textarea></div><section class="sc-expression-panel"><div class="sc-profile-pick-head"><b>人物表情</b><small>点击即时预览并保存</small></div><div class="sc-profile-expression-grid">${expressions.map(([v,n,ico])=>`<button class="sc-profile-option ${r.expression===v?'active':''}" data-sc-expression="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div><div class="sc-profile-pick-head"><b>人物动作</b><small>点击即时预览并保存</small></div><div class="sc-profile-pose-grid">${poses.map(([v,n,ico])=>`<button class="sc-profile-option ${r.pose===v?'active':''}" data-sc-pose="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div></section><button class="sc-btn sc-primary sc-full" data-sc-action="save-resident" data-id="${esc(id)}">保存资料</button>`);
  }
  function saveResident(id){const r=currentResident(id);if(!r)return;r.name=$('scEditName').value.trim()||r.name;r.age=clamp($('scEditAge').value,1,100)||r.age;r.role=$('scEditRole').value.trim();r.personality=$('scEditPersonality').value.trim();log('居民资料更新',r.name+' 的资料已由用户更新。','resident',r.id);closeModal();renderResidents();renderMap();persist()}
  function useFurniture(name,button){
    const here=world.residents.filter(x=>(x.buildingId||x.homeId||'home')===interiorBuildingId);
    let r=here.find(x=>x.id===controlResidentId)||here[0]||currentResident(controlResidentId)||world.residents[0];if(!r)return;
    const poses={'床':['sleep','sleepy','休息中'],'沙发':['sit','happy','坐在沙发上休息'],'餐桌':['eat','happy','正在用餐'],'咖啡机':['eat','happy','正在喝咖啡'],'书架':['read','neutral','正在阅读'],'图书墙':['read','neutral','正在挑选书籍'],'借阅书架':['read','neutral','正在整理书籍'],'课桌':['read','neutral','正在学习'],'阅读桌':['read','happy','正在阅读'],'阅读单椅':['sit','happy','坐下来阅读'],'黑板':['work','neutral','正在上课'],'书桌':['work','neutral','正在工作'],'工作台':['work','happy','正在创作'],'包花工作台':['work','happy','正在制作花束'],'画架':['work','happy','正在绘画'],'长椅':['sit','happy','坐在长椅上休息'],'码头长椅':['sit','happy','坐在码头看海'],'观景座':['sit','happy','正在欣赏风景'],'喷泉':['idle','happy','在喷泉旁放松'],'花坛':['idle','happy','在花坛旁欣赏花朵'],'鲜花展示台':['shop','happy','正在挑选鲜花'],'花桶架':['shop','happy','正在挑选花束'],'盆栽架':['shop','happy','正在查看绿植'],'浇水壶':['work','happy','正在照料植物'],'茶炉':['work','happy','正在煮茶'],'茶具展示柜':['shop','happy','正在挑选茶具'],'茶桌':['eat','happy','正在享用下午茶'],'茶席坐垫':['sit','happy','坐在茶席上'],'面包烤炉':['work','happy','正在烘焙面包'],'甜点展示柜':['shop','happy','正在挑选甜点'],'面包陈列架':['shop','happy','正在挑选面包'],'服装模特':['shop','happy','正在查看新品'],'鞋架':['shop','happy','正在挑选鞋子'],'饰品柜':['shop','happy','正在挑选配饰'],'画作墙':['read','happy','正在欣赏画作'],'雕塑台':['idle','happy','正在欣赏雕塑'],'电影屏幕':['sit','happy','正在看电影'],'影院座椅':['sit','happy','正在观看电影'],'爆米花机':['shop','happy','正在买爆米花'],'售票亭':['shop','happy','正在购买电影票'],'救生圈架':['idle','neutral','正在查看安全设施'],'船桨柜':['work','neutral','正在整理船桨'],'公告牌':['read','neutral','正在查看公告'],'舞台':['dance','happy','正在舞台上活动']};
    const [pose,expression,status]=poses[name]||['idle','neutral','正在活动'];
    if(!r.roomPosition)r.roomPosition={x:50,y:83};
    const queued=queueResidentToRoomFurniture(r,name,pose,expression,status,button);
    if(!queued){notify('这个家具附近暂时没有可用路线，请换一个位置试试。');return;}
    r.buildingId=interiorBuildingId;
    log('家具互动',r.name+' 开始前往'+name+'。','interaction',r.id);renderInteriorResidents();refreshLivingDom();renderMap();renderLatestLogs();persist();notify(r.name+' 正在前往'+name+'。');
  }
  function action(action,el){const id=el.dataset.id;switch(action){
    case 'new-city':$('scCreatePanel').hidden=false;renderContactChoices();break;case 'cancel-create':$('scCreatePanel').hidden=true;break;case 'create-city':createCity();break;case 'enter-city':openWorld(id);break;case 'export-one':exportBackup(id);break;case 'back-lobby':clearInterval(tickTimer);stopLivingLoop();persist();world=null;$('space').classList.remove('sc-city-immersive');$('scWorld').hidden=true;$('scInterior').hidden=true;$('scLobby').hidden=false;renderCityList();break;
    case 'world-settings':setTab('settings');break;case 'expand-area':expandArea();break;case 'add-building':addBuildingModal();break;case 'save-building':saveBuilding();break;case 'delete-building':deleteBuilding(id);break;case 'open-closet':closetModal(controlResidentId||world.residents[0]?.id);break;case 'add-resident':addResidentModal();break;case 'random-event':randomLifeEvent();break;case 'calendar':openCalendar();break;case 'stop-control':{const r=currentResident(controlResidentId);if(r){r.controlled=false;const m=livingMotion(r);m.path=[];m.pathIndex=0;m.targetBuildingId='';m.action='idle';r.pose='idle';r.status='自主生活';renderMap();persist();notify(r.name+' 已恢复自主行动。')}break}
    case 'story':document.querySelector('#lrSpaceStoryHub [data-story-action="library"]')?.click();break;
    case 'profile':renderProfile(id);break;case 'save-expression-pose':{const r=currentResident(id);if(r){r.expression=$('scExpressionSelect')?.value||'neutral';const m=livingMotion(r);m.path=[];m.pathIndex=0;m.targetBuildingId='';m.action=ANIMATED_POSES.has($('scPoseSelect')?.value)?$('scPoseSelect').value:'idle';m.activityUntil=now()+12000;r.pose=m.action;log('角色状态更新',r.name+' 切换了表情与动作。','appearance',r.id);closeModal();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents();persist();notify('表情与动作已应用。')}break}case 'edit-resident':editResidentModal(id);break;case 'save-resident':saveResident(id);break;case 'closet-one':closetModal(id);break;case 'control-one':world.residents.forEach(x=>{x.controlled=false});controlResidentId=id;world.currentController=id;const rr=currentResident(id);if(rr){rr.controlled=true;rr.status='手动控制中'}fillController();setTab('map');renderMap();persist();closeModal();notify('已切换手动控制角色。');break;case 'interact':interactResident(id);break;case 'create-npc':createNpc();break;case 'create-family':createFamily();break;case 'save-family':saveFamily();break;case 'save-relation':saveRelation();break;case 'save-settings':saveSettings();break;case 'export-backup':exportBackup();break;case 'import-backup':$('scBackupFile').click();break;case 'delete-world':if(confirm('确定删除这座城市及其所有居民、关系、日志和照片吗？此操作不可撤销。')){stopLivingLoop();clearInterval(tickTimer);worlds=worlds.filter(x=>x.id!==world.id);idbDelete(world.id).then(writeRegistry);world=null;$('space').classList.remove('sc-city-immersive');$('scWorld').hidden=true;$('scLobby').hidden=false;renderCityList()}break;
    case 'leave-interior':$('scInterior').hidden=true;$('scWorld').hidden=false;$('space').classList.add('sc-city-immersive');renderMap();break;case 'close-modal':closeModal();break;case 'toggle-auto-outfit':{const r=currentResident($('scModalBody').dataset.closetResident);if(r){r.wardrobe.auto=r.wardrobe.auto===false;persist();closetModal(r.id,closetSlot)}break}case 'save-outfit':saveOutfit();break;case 'share-outfit':shareOutfit();break;case 'apply-shared-outfit':applySharedOutfit();break;case 'add-photo':$('scPhotoFile').click();break;case 'add-calendar':addCalendar();break;case 'approve-event':approveEvent(id,true);break;case 'reject-event':approveEvent(id,false);break;
    case 'save-outfit':saveOutfit();break;
  }}
  function bind(){
    if(!window.__LR_SPACE_CITY_DELEGATED__){window.__LR_SPACE_CITY_DELEGATED__=true;
    document.addEventListener('click',e=>{
      const expression=e.target.closest?.('[data-sc-expression]');if(expression){e.preventDefault();applyProfileVisual(expression.dataset.scId,'expression',expression.dataset.scExpression);return}
      const pose=e.target.closest?.('[data-sc-pose]');if(pose){e.preventDefault();applyProfileVisual(pose.dataset.scId,'pose',pose.dataset.scPose);return}
      const move=e.target.closest?.('[data-sc-move]');if(move){const v=move.dataset.scMove;moveControlled(v==='left'?-3:v==='right'?3:0,v==='up'?-3:v==='down'?3:0);return}
      const act=e.target.closest?.('[data-sc-action]');if(act){e.preventDefault();const a=act.dataset.scAction;if(a==='save-relation'&&act.id!==''){}try{action(a,act)}catch(err){console.error('[SPACE CITY action]',err);notify('操作失败：'+(err.message||'请重试'))}return}
      const tab=e.target.closest?.('[data-sc-tab]');if(tab){if(tab.dataset.scTab==='records')setTab('records');else setTab(tab.dataset.scTab);return}
      const rec=e.target.closest?.('[data-sc-record]');if(rec){renderRecords(rec.dataset.scRecord);return}
      const building=e.target.closest?.('[data-sc-building]');if(building){enterInterior(building.dataset.scBuilding);return}
      const resident=e.target.closest?.('[data-sc-resident]');if(resident){renderProfile(resident.dataset.scResident);return}
      const furniture=e.target.closest?.('[data-sc-furniture]');if(furniture){const name=furniture.dataset.scFurniture;if(['服装架','试衣镜'].includes(name)){closetModal(controlResidentId||world.residents[0]?.id);notify('打开衣柜，可以为当前角色试穿搭配。')}else useFurniture(name,furniture);return}
      const cloth=e.target.closest?.('[data-sc-cloth]');if(cloth){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const slot=cloth.dataset.slot,item=cloth.dataset.scCloth;if(slot==='sleep'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.sleepwear=item;if(r.outfit.isSleeping)r.outfit.sleepwear=item}else if(slot==='accessory'){toggleAccessory(r,item);}else{r.outfit[slot]=item;if(slot==='dress'&&item){r.outfit.top='';r.outfit.lowerWearMode='dress';}if(slot==='bottom'&&item){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='top'&&item){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='hair'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.hair=item;}if(slot==='outer'&&item==='outer-none')r.outfit.outer='outer-none';}if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe.sleepOutfit)r.wardrobe.sleepOutfit.lowerWearMode=r.outfit.lowerWearMode||'bottom';closetModal(r.id,closetSlot);persist();renderMap();renderResidents();refreshLivingDom()}return}
      const faceFeature=e.target.closest?.('[data-sc-face-feature]');if(faceFeature){const r=currentResident($('scModalBody').dataset.closetResident);if(r){r.outfit[faceFeature.dataset.scFaceFeature]=faceFeature.dataset.scFaceValue;if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe?.sleepOutfit){['faceShape','eyeShape','browShape','bodyShape'].forEach(k=>r.wardrobe.sleepOutfit[k]=r.outfit[k])}closetModal(r.id,'face');persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const color=e.target.closest?.('[data-sc-color]');if(color){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const key={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor',face:'skin'}[color.dataset.slot];if(color.dataset.slot==='sleep'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit[key]=color.dataset.scColor;if(r.outfit.isSleeping)r.outfit[key]=color.dataset.scColor}else{r.outfit[key]=color.dataset.scColor;if(color.dataset.slot==='hair'||color.dataset.slot==='face'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit[key]=color.dataset.scColor;}if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit)}closetModal(r.id,closetSlot);persist()}return}
      const slot=e.target.closest?.('[data-sc-slot]');if(slot){const id=$('scModalBody').dataset.closetResident;closetModal(id,slot.dataset.scSlot);return}
      const preset=e.target.closest?.('[data-sc-outfit-preset]');if(preset){const r=currentResident($('scModalBody').dataset.closetResident);const p=r?.wardrobe?.presets?.[Number(preset.dataset.scOutfitPreset)];if(r&&p){r.outfit=clone(p.outfit);if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);closetModal(r.id,closetSlot);persist()}return}
      const addtab=e.target.closest?.('[data-sc-add-tab]');if(addtab){const tab=addtab.dataset.scAddTab;$('scAddResidentForm').hidden=tab!=='npc';$('scAddCharList').hidden=tab!=='char';$('scAddPersonaList').hidden=tab!=='persona';document.querySelectorAll('[data-sc-add-tab]').forEach(x=>x.classList.toggle('active',x===addtab));return}
      const addchar=e.target.closest?.('[data-sc-add-char]');if(addchar){addChar(addchar.dataset.scAddChar);return}const addpersona=e.target.closest?.('[data-sc-add-persona]');if(addpersona){addPersona(addpersona.dataset.scAddPersona);return}
    });
    window.addEventListener('lr-contacts-updated',()=>{if(world){renderResidents();renderContactChoices?.()}});
    }
    $('scTownMap')?.addEventListener('click',moveToPoint);
    $('scAreaSelect')?.addEventListener('change',e=>{world.map.activeArea=e.target.value;world.residents.forEach(r=>{const m=livingMotion(r);if(m.path.length){m.path=[];m.pathIndex=0;m.targetBuildingId='';m.targetStatus='';m.targetAction='';m.action='idle';r.pose='idle';}});renderMap();persist()});
    $('scControllerSelect')?.addEventListener('change',e=>{world.residents.forEach(x=>{x.controlled=false});controlResidentId=e.target.value;world.currentController=controlResidentId;const r=currentResident(controlResidentId);if(r){r.controlled=true;r.status='手动控制中'}renderMap();persist()});
    $('scSpeed')?.addEventListener('change',e=>{$('scCustomSpeedWrap').hidden=e.target.value!=='custom'});
    $('scCustomSpeed')?.addEventListener('input',e=>$('scCustomSpeedValue').textContent=e.target.value+'×');
    $('scBackupFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)importBackup(f);e.target.value=''});
    $('scPhotoFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>3*1024*1024){notify('照片请控制在 3MB 以内。');e.target.value='';return}const reader=new FileReader();reader.onload=()=>{world.photos.unshift({id:uid('photo'),data:String(reader.result),caption:f.name,at:now()});persist();renderRecords('photos');notify('照片已加入生活相册。')};reader.readAsDataURL(f);e.target.value=''});
  }
  async function open(){
    try{await loadWorlds();migrateOldCities();if(worlds.length&&!activeId)activeId=worlds[0].id;buildMarkup();bind();renderCityList();$('scLobby').hidden=false;$('scCreatePanel').hidden=true;$('scWorld').hidden=true;$('scInterior').hidden=true;document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));$('space').classList.add('active');document.body.classList.remove('launcher-open');document.body.classList.add('lr-space-standalone');const nav=document.querySelector('.nav');if(nav)nav.style.setProperty('display','none','important');$('systemAppbar')?.classList.add('show');$('systemAppTitle').textContent='SPACE CITY';window.scrollTo(0,0);try{window.dispatchEvent(new CustomEvent('lr-space-v2-ready'))}catch(_){}if(worlds.length&&!worlds.some(w=>w.id===REGISTRY_ID)){for(const w of worlds)try{await idbPut(w)}catch(_){}try{await writeRegistry()}catch(_){}}}
    catch(e){console.error('[SPACE CITY open]',e);notify('SPACE CITY 启动失败：'+(e.message||'存储不可用'))}
  }
  function bridgeSnapshot(w){const buildings=clone(w.map?.buildings||[]),locationId=w.currentLocation||'home',location=buildings.find(b=>b.id===locationId);return {id:w.id,name:w.name,worldNow:w.worldNow,weather:w.settings?.weather||'sunny',season:w.settings?.season||'spring',residents:clone(w.residents||[]),relationships:clone(w.relationships||[]),families:clone(w.families||[]),buildings,currentLocation:locationId,currentLocationName:location?.name||'城市',worldBooks:clone(w.worldBooks||[]),logs:clone((w.logs||[]).slice(0,30))}}
  window.LRSpaceCityBridge={getCities:()=>worlds.map(w=>({id:w.id,name:w.name,peopleIds:(w.residents||[]).filter(r=>r.kind==='char').map(r=>r.sourceId),updatedAt:w.updatedAt})),getCitySnapshot:id=>{const w=worlds.find(x=>x.id===id);return w?{id:w.id,name:w.name,updatedAt:w.updatedAt,snapshot:bridgeSnapshot(w)}:null},getActiveCityId:()=>activeId,
    getRecentActivities:async(limit=2)=>{
      if(!worlds.length)await loadWorlds();
      const target=worlds.find(w=>String(w.id)===String(activeId))||worlds.slice().sort((a,b)=>(Number(b.updatedAt)||Number(b.createdAt)||0)-(Number(a.updatedAt)||Number(a.createdAt)||0))[0];
      if(!target)return {cityName:'',activities:[]};
      const accepted=new Set(['routine','interaction','social','relationship','family','event','wardrobe']);
      const residents=new Map((target.residents||[]).map(r=>[String(r.id),r]));
      const activities=(Array.isArray(target.logs)?target.logs:[]).filter(item=>item&&item.residentId&&accepted.has(String(item.kind||''))&&residents.has(String(item.residentId))).sort((a,b)=>(Number(b.at)||0)-(Number(a.at)||0)).slice(0,Math.max(1,Math.min(2,Number(limit)||2))).map(item=>{
        const resident=residents.get(String(item.residentId));let avatar=String(resident.avatar||'');
        if(!avatar){try{const markup=spriteFrame(resident,0);avatar=markup.match(/\bsrc=\"([^\"]+)\"/)?.[1]||''}catch(e){}}
        let title=String(item.title||'日常活动');const prefix=String(resident.name||'')+' · ';if(title.startsWith(prefix))title=title.slice(prefix.length);
        return {id:String(item.id||''),residentName:String(resident.name||'居民'),avatar,title,detail:String(item.detail||''),at:Number(item.at)||0,kind:String(item.kind||'life')};
      });
      return {cityName:String(target.name||'SPACE CITY'),activities};
    },
    appendStoryEvent:async(id,event)=>{const w=worlds.find(x=>x.id===id);if(!w)return {ok:false};w.storyLinks=w.storyLinks||[];const proposal={id:uid('story-sync'),...event,at:w.worldNow||now(),status:'pending'};w.storyLinks.push(proposal);w.events.unshift({...proposal,kind:'story-sync',detail:event.detail||'剧情提出了一项城市状态变更，等待用户确认。',status:'pending'});w.logs.unshift({id:uid('log'),at:w.worldNow||now(),title:'收到剧情同步提案',detail:event.title||'剧情事件需要确认',kind:'story-sync'});await idbPut(w);return {ok:true,needsConfirmation:true}},setCityCurrentLocation:async(id,buildingId)=>{const w=worlds.find(x=>x.id===id),b=w?.map?.buildings?.find(x=>x.id===buildingId);if(!w||!b)return {ok:false,message:'找不到城市或地点'};if(!confirm('剧情希望把城市当前地点同步为「'+b.name+'」，要更新城市状态吗？'))return {ok:false,message:'用户取消同步'};w.currentLocation=b.id;const user=w.residents.find(r=>r.kind==='user');if(user){user.buildingId=b.id;user.position={x:b.x,y:b.y+10};user.status='已同步到剧情地点'}w.logs.unshift({id:uid('log'),at:w.worldNow||now(),title:'剧情地点同步',detail:'当前地点更新为 '+b.name,'kind':'story-sync'});await idbPut(w);if(w.id===activeId&&world){world=w;renderMap()}return {ok:true,cityName:w.name,locationName:b.name}}};
  // Keep the homepage contact/persona/world-book bridge, but route city data to the
  // new autonomous simulation rather than the legacy story-place map.
  window.LRSpaceStoryBridge={...legacySpaceBridge,getCities:()=>window.LRSpaceCityBridge.getCities(),getCitySnapshot:id=>window.LRSpaceCityBridge.getCitySnapshot(id),getActiveCityId:()=>window.LRSpaceCityBridge.getActiveCityId(),setCityCurrentLocation:(id,locationId)=>window.LRSpaceCityBridge.setCityCurrentLocation(id,locationId),appendStoryEvent:(id,event)=>window.LRSpaceCityBridge.appendStoryEvent(id,event)};
  window.openLoveRecordSpaceV2=()=>open();
  // Story UI is registered by SPACE STORY when this readiness event is dispatched.
  // Provide a safe home callback so the story module can return to the city shell.
  window.LRSpaceCityHome=()=>{if($('space')?.classList.contains('active')){$('lrSpaceV2Directory').hidden=false;$('lrSpaceWorld')?.removeAttribute('hidden');}};
})();
