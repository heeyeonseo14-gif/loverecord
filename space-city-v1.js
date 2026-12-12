/* LOVE RECORD · SPACE CITY · COZY ISLAND LIFE
 * Offline-first cozy town life simulation. Everyday town behavior does not require an AI API.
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
    {id:'home',name:'居民小屋',icon:'🏠',type:'home',x:15,y:24,desc:'城市居民的日常居所',open:'全天'},
    {id:'cafe',name:'海盐咖啡馆',icon:'☕',type:'cafe',x:47,y:20,desc:'喝咖啡、聊天和偶遇',open:'07:00–23:00'},
    {id:'park',name:'花园公园',icon:'🌳',type:'park',x:78,y:24,desc:'散步、运动与休闲',open:'全天'},
    {id:'school',name:'橡果学园',icon:'🏫',type:'school',x:23,y:70,desc:'学习与社团活动',open:'07:00–18:00'},
    {id:'shop',name:'日常杂货铺',icon:'🛍️',type:'shop',x:53,y:69,desc:'服装与日常用品',open:'09:00–22:00'},
    {id:'studio',name:'手作工作室',icon:'🎨',type:'studio',x:81,y:70,desc:'音乐、阅读和创作',open:'08:00–22:00'}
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
    {id:'gallery',name:'星光画廊',icon:'🖼️',type:'gallery',x:76,y:28,area:'文创街区',desc:'展览、手作与艺术创作',open:'10:00–20:00'},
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
    hair:[['hair-short','清爽短发'],['hair-pixie','精灵短发'],['hair-bob','齐肩短发'],['hair-long','顺直长发'],['hair-wave','柔软波浪长发'],['hair-curl','蓬松卷发'],['hair-tie','低束发'],['hair-sidepart','侧分短发'],['hair-middle','中分长发'],['hair-ponytail','高马尾'],['hair-highponytail','活力高马尾'],['hair-lowponytail','低马尾'],['hair-twin','双马尾'],['hair-bun','丸子头'],['hair-halfup','半扎发'],['hair-braid','双侧编发'],['hair-frenchbraid','法式编发'],['hair-wolf','层次狼尾'],['hair-mullet','短狼尾'],['hair-curtain','八字刘海'],['hair-hime','姬发式'],['hair-highbun','高丸子头'],['hair-lowbun','低丸子头'],['hair-fishtail','鱼骨辫'],['hair-messy','慵懒碎发'],['hair-longcurl','大卷长发'],['hair-shortlayer','层次短发']],
    top:[['top-tee','基础 T 恤'],['top-shirt','日常衬衫'],['top-knit','柔软针织衫'],['top-hoodie','连帽卫衣'],['top-cardigan','开衫'],['top-sweater','宽松毛衣'],['top-blouse','荷叶边衬衫'],['top-turtleneck','高领针织'],['top-offshoulder','露肩上衣'],['top-sailor','水手领上衣'],['top-polo','POLO 衫'],['top-vest','针织背心'],['top-camisole','细肩带背心'],['top-lace','蕾丝上衣'],['top-crop','短款上衣'],['top-sports','运动上衣'],['top-sweatshirt','圆领卫衣'],['top-denim','牛仔衬衫']],
    bottom:[['bottom-pants','直筒长裤'],['bottom-jeans','牛仔裤'],['bottom-skirt','A 字半身裙'],['bottom-shorts','休闲短裤'],['bottom-wide','阔腿裤'],['bottom-cargo','工装裤'],['bottom-pleated','百褶短裙'],['bottom-long-skirt','飘逸长裙'],['bottom-leggings','贴身长裤'],['bottom-culottes','西装阔腿短裤'],['bottom-flare','微喇牛仔裤'],['bottom-micro','迷你短裙'],['bottom-tailored','西装长裤'],['bottom-jogger','束脚运动裤']],
    dress:[['dress-simple','简约连衣裙'],['dress-knit','针织连衣裙'],['dress-shirt','衬衫裙'],['dress-floral','碎花连衣裙'],['dress-summer','夏日吊带裙'],['dress-pinafore','背带裙'],['dress-party','派对裙'],['dress-long','长款连衣裙'],['dress-satin','缎面吊带裙'],['dress-collar','娃娃领连衣裙'],['dress-knitmaxi','针织长裙'],['dress-ribbon','蝴蝶结连衣裙']],
    outer:[['outer-none','不穿外套'],['outer-jacket','短夹克'],['outer-coat','长风衣'],['outer-cardigan','薄开衫'],['outer-denim','牛仔外套'],['outer-puffer','轻羽绒服'],['outer-blazer','西装外套'],['outer-hooded','连帽外套'],['outer-varsity','棒球夹克'],['outer-trench','长款风衣'],['outer-fleece','绒感外套']],
    shoes:[['shoes-sneaker','休闲运动鞋'],['shoes-leather','复古皮鞋'],['shoes-boots','短靴'],['shoes-sandal','凉鞋'],['shoes-loafer','乐福鞋'],['shoes-canvas','帆布鞋'],['shoes-maryjane','玛丽珍鞋'],['shoes-platform','厚底鞋'],['shoes-heels','低跟鞋']],
    accessory:[['acc-none','不佩戴配饰'],['acc-glasses','眼镜'],['acc-hat','帽子'],['acc-bag','斜挎包'],['acc-necklace','项链'],['acc-earrings','耳饰'],['acc-ribbon','发带蝴蝶结'],['acc-beret','贝雷帽'],['acc-scarf','围巾'],['acc-watch','手表'],['acc-flower','花朵发饰'],['acc-backpack','双肩包'],['acc-purse','小手提包'],['acc-bowtie','领结']],
    sleep:[['sleep-set','睡衣套装'],['sleep-nightgown','柔软睡裙'],['sleep-tee','宽松家居服'],['sleep-pajama','棉质睡衣'],['sleep-robe','轻柔浴袍'],['sleep-shorts','短袖短裤套装'],['sleep-cloud','云朵睡衣'],['sleep-floral','碎花睡衣']],
    face:[]
  };
  const HAIR_STYLES_FEMALE=[
    ['hair-airy','空气刘海短发'],['hair-bob','韩系齐肩短发'],['hair-koreanc','韩系C卷短发'],['hair-short','清爽短发'],
    ['hair-long','自然直长发'],['hair-layered','层次长发'],['hair-wave','柔软大波浪'],['hair-longcurl','蓬松长卷发'],
    ['hair-curl','羊毛卷'],['hair-frenchcurl','法式慵懒卷'],['hair-curtain','八字刘海'],['hair-middle','中分长发'],
    ['hair-sidepart','侧分短发'],['hair-ponytail','高马尾'],['hair-highponytail','高束马尾'],['hair-lowponytail','低马尾'],
    ['hair-twin','双马尾'],['hair-halfup','半扎发'],['hair-bun','丸子头'],['hair-highbun','高丸子头'],
    ['hair-lowbun','低盘发'],['hair-braid','双侧编发'],['hair-frenchbraid','法式编发'],['hair-fishtail','鱼骨辫'],
    ['hair-hime','姬发式'],['hair-wolf','层次狼尾'],['hair-messy','慵懒碎发']
  ];
  const HAIR_STYLES_MALE=[
    ['hair-textured','韩系短碎发'],['hair-two-block','韩系两段式'],['hair-comma','逗号刘海'],['hair-parted','三七侧分'],
    ['hair-sidepart','自然侧分'],['hair-crew','清爽短寸'],['hair-buzz','利落寸头'],['hair-undercut','渐层侧削'],
    ['hair-slick','复古背头'],['hair-fringe','微分碎盖'],['hair-permshort','自然短卷'],['hair-short','经典短发'],
    ['hair-medium-messy','凌乱中短发'],['hair-mullet','韩系短狼尾'],['hair-wolf','层次狼尾'],['hair-curtain','中分逗号刘海']
  ];
  function residentGenderKey(resident){
    const g=String(resident?.gender||'').trim();
    if(/男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&resident?.outfit?.bodyShape==='masculine'))return 'male';
    if(/女/.test(g)||/^(female|woman|girl|f)$/i.test(g)||(!g&&resident?.outfit?.bodyShape==='feminine'))return 'female';
    return 'all';
  }
  const FEMALE_WARDROBE={
    hair:HAIR_STYLES_FEMALE,
    top:[['top-tee','修身基础 T 恤'],['top-shirt','法式日常衬衫'],['top-knit','柔软针织衫'],['top-cardigan','短款针织开衫'],['top-sweater','宽松毛衣'],['top-blouse','荷叶边衬衫'],['top-turtleneck','高领针织'],['top-offshoulder','一字肩上衣'],['top-sailor','水手领上衣'],['top-vest','针织背心'],['top-camisole','细肩带背心'],['top-lace','蕾丝上衣'],['top-crop','短款上衣'],['top-sports','运动上衣'],['top-sweatshirt','圆领卫衣'],['top-denim','牛仔衬衫'],['top-wrap','法式交叠系带衫'],['top-tweed','短款粗花呢外套'],['top-puff','泡泡袖方领衫']],
    bottom:[['bottom-jeans','高腰牛仔裤'],['bottom-wide','垂坠阔腿裤'],['bottom-skirt','A 字半身裙'],['bottom-shorts','休闲短裤'],['bottom-pleated','学院百褶裙'],['bottom-long-skirt','飘逸长裙'],['bottom-leggings','贴身长裤'],['bottom-culottes','西装阔腿短裤'],['bottom-flare','微喇牛仔裤'],['bottom-micro','短款迷你裙'],['bottom-tailored','西装长裤'],['bottom-tiered-skirt','多层荷叶长裙'],['bottom-ribbon-shorts','蝴蝶结短裤']],
    dress:[...CLOTHES.dress,['dress-corset','收腰 corset 连衣裙']],
    outer:[['outer-none','不穿外套'],['outer-cardigan','轻柔针织外搭'],['outer-jacket','短款夹克'],['outer-coat','长款大衣'],['outer-trench','经典风衣'],['outer-denim','牛仔外套'],['outer-puffer','轻羽绒服'],['outer-blazer','修身西装外套'],['outer-hooded','连帽外套'],['outer-varsity','学院棒球夹克'],['outer-fleece','绒感外套']],
    shoes:[['shoes-sneaker','复古运动鞋'],['shoes-canvas','帆布鞋'],['shoes-boots','短靴'],['shoes-sandal','细带凉鞋'],['shoes-loafer','乐福鞋'],['shoes-maryjane','玛丽珍鞋'],['shoes-platform','厚底鞋'],['shoes-heels','低跟鞋'],['shoes-leather','皮鞋']],
    accessory:[['acc-none','不佩戴配饰'],['acc-star','星星发夹'],['acc-ribbon','发带蝴蝶结'],['acc-flower','花朵发饰'],['acc-earrings','精致耳饰'],['acc-necklace','细链项链'],['acc-purse','小手提包'],['acc-bag','斜挎包'],['acc-backpack','双肩包'],['acc-beret','贝雷帽'],['acc-hat','休闲帽'],['acc-glasses','眼镜'],['acc-scarf','围巾'],['acc-watch','手表']],
    sleep:CLOTHES.sleep
  };
  const MALE_WARDROBE={
    hair:HAIR_STYLES_MALE,
    top:[['top-tee','基础短袖 T 恤'],['top-shirt','休闲衬衫'],['top-knit','质感针织衫'],['top-hoodie','连帽卫衣'],['top-sweater','宽松毛衣'],['top-turtleneck','半高领针织'],['top-polo','POLO 衫'],['top-vest','针织背心'],['top-denim','牛仔衬衫'],['top-sweatshirt','圆领卫衣'],['top-varsity','学院棒球夹克'],['top-overshirt','宽松工装衬衫'],['top-halfzip','半拉链针织衫']],
    bottom:[['bottom-pants','直筒长裤'],['bottom-jeans','经典牛仔裤'],['bottom-cargo','多口袋工装裤'],['bottom-shorts','休闲短裤'],['bottom-wide','宽松阔腿裤'],['bottom-jogger','束脚运动裤'],['bottom-tailored','西装长裤'],['bottom-flare','微喇长裤'],['bottom-leggings','修身长裤'],['bottom-pleated-trousers','复古打褶西裤']],
    outer:[['outer-none','不穿外套'],['outer-jacket','短款夹克'],['outer-coat','长款大衣'],['outer-trench','经典风衣'],['outer-denim','牛仔外套'],['outer-puffer','轻羽绒服'],['outer-blazer','西装外套'],['outer-hooded','连帽外套'],['outer-varsity','棒球夹克'],['outer-fleece','绒感外套']],
    shoes:[['shoes-sneaker','运动鞋'],['shoes-canvas','帆布鞋'],['shoes-boots','工装短靴'],['shoes-loafer','乐福鞋'],['shoes-leather','牛津皮鞋'],['shoes-sandal','凉拖鞋'],['shoes-platform','厚底鞋']],
    accessory:[['acc-none','不佩戴配饰'],['acc-glasses','眼镜'],['acc-hat','棒球帽'],['acc-beret','贝雷帽'],['acc-necklace','项链'],['acc-scarf','围巾'],['acc-watch','腕表'],['acc-bag','斜挎包'],['acc-backpack','双肩包'],['acc-bowtie','领结']],
    sleep:CLOTHES.sleep
  };
  function residentHairCatalog(resident){
    const g=residentGenderKey(resident);
    return g==='male'?HAIR_STYLES_MALE:g==='female'?HAIR_STYLES_FEMALE:[...HAIR_STYLES_FEMALE,...HAIR_STYLES_MALE.filter(x=>!HAIR_STYLES_FEMALE.some(y=>y[0]===x[0]))];
  }
  function wardrobeCatalog(slot,resident){
    const gender=residentGenderKey(resident);
    const catalog=gender==='male'?MALE_WARDROBE:gender==='female'?FEMALE_WARDROBE:null;
    if(slot==='hair')return residentHairCatalog(resident);
    if(catalog)return catalog[slot]||[];
    if(slot==='dress')return CLOTHES.dress;
    if(slot==='accessory')return [...new Map([...(FEMALE_WARDROBE.accessory||[]),...(MALE_WARDROBE.accessory||[])].map(x=>[x[0],x])).values()];
    return CLOTHES[slot]||[];
  }
  function wardrobeLabel(item){
    for(const group of [FEMALE_WARDROBE,MALE_WARDROBE])for(const list of Object.values(group))for(const pair of (list||[]))if(pair[0]===item)return pair[1];
    for(const list of Object.values(CLOTHES))for(const pair of (list||[]))if(pair[0]===item)return pair[1];
    return '';
  }
  function normalizeOutfitForGender(resident){
    if(!resident?.outfit)return;
    const gender=residentGenderKey(resident);if(gender==='all')return;
    const normalizeLook=(look)=>{
      if(!look||typeof look!=='object')return look;
      const allowed=slot=>new Set(wardrobeCatalog(slot,resident).map(x=>x[0]));
      if(!allowed('hair').has(look.hair))look.hair=wardrobeCatalog('hair',resident)[0]?.[0]||'hair-short';
      if(gender==='male'&&look.dress){
        look.dress='';look.lowerWearMode='bottom';
        if(!look.top)look.top='top-shirt';
        if(!look.bottom)look.bottom='bottom-pants';
      } else if(gender==='female'&&/^dress-/.test(String(look.dress||''))){
        // A concrete dress item always wins over a stale lowerWearMode field.
        // Older saves could keep 'bottom' here, causing the closet label and
        // the actual city sprite to show different outfits.
        look.lowerWearMode='dress';
        look.top='';
      }
      ['top','bottom','outer','shoes'].forEach(slot=>{
        const items=allowed(slot);if(!items.size||!look[slot]||items.has(look[slot]))return;
        const preferred={top:'top-tee',bottom:'bottom-pants',outer:'outer-none',shoes:'shoes-sneaker'}[slot];
        look[slot]=items.has(preferred)?preferred:items.values().next().value;
      });
      const accessorySet=allowed('accessory');
      look.accessoryLayers=(Array.isArray(look.accessoryLayers)?look.accessoryLayers:[]).filter(x=>accessorySet.has(x));
      if(look.accessory&&!accessorySet.has(look.accessory))look.accessory='acc-none';
      if(look.lowerWearMode==='dress'&&!/^dress-/.test(String(look.dress||'')))look.lowerWearMode='bottom';
      if(look.lowerWearMode==='dress')look.top='';
      else if(/^dress-/.test(String(look.dress||''))){look.lowerWearMode='dress';look.top='';}
      return look;
    };
    resident.outfit=normalizeLook(resident.outfit);
    if(resident.wardrobe){
      ['dayOutfit','sleepOutfit'].forEach(key=>{if(resident.wardrobe[key])resident.wardrobe[key]=normalizeLook(resident.wardrobe[key]);});
      if(Array.isArray(resident.wardrobe.presets))resident.wardrobe.presets.forEach(p=>{if(p?.outfit)p.outfit=normalizeLook(p.outfit);});
    }
  }

  const REL_LABELS={friend:'朋友',lover:'恋人',spouse:'夫妻',family:'家人',parent:'父母 → 子女',child:'子女 → 父母',sibling:'兄弟姐妹',grandparent:'祖父母 / 外祖父母 → 孙辈',grandchild:'孙辈 → 祖父母 / 外祖父母',relative:'其他亲属'};
  const COLORS=['#d9b6c9','#a9c1d8','#b5c6a7','#e5c58d','#b9a4ce','#e6a9a9','#8b8797','#f1e4d0','#596a86','#a46e64','#f5f0e8','#33313a'];
  const DEFAULT_OUTFIT={hair:'hair-wave',hairColor:'#493d4c',skin:'#f1c9ac',eyeColor:'#51404d',eyeSize:1.22,eyeSpacing:1,eyeHeight:0,eyeTilt:0,eyeRoundness:1,browAngle:0,browHeight:0,browThickness:1,noseWidth:1,noseLength:1,noseBridge:1,lipFullness:1,noseStyle:'soft',mouthStyle:'natural',faceShape:'oval',eyeShape:'almond',browShape:'soft',bodyShape:'balanced',faceWidth:1,jawWidth:1,cheekFullness:1,chinLength:1,bodyWidth:1,bodyHeight:1,mouthWidth:1,shoulderWidth:1,chestWidth:1,waistWidth:1,hipWidth:1,armWidth:1,thighWidth:1,legLength:1,top:'top-knit',topColor:'#c4a4d3',bottom:'bottom-pants',bottomColor:'#667b9a',dress:'',outer:'outer-none',outerColor:'#ad91bc',shoes:'shoes-sneaker',shoeColor:'#f2eee8',accessory:'acc-none',accessoryColor:'#d5b77e',customColors:{},sleepwear:'sleep-set'};
  const legacySpaceBridge=window.LRSpaceStoryBridge||{};
  let worlds=[],activeId='',world=null,dbPromise=null,tickTimer=null,openModal='',selectedResidentId='',controlResidentId='',currentScreen='map',interiorBuildingId='',toastTimer=null;
  let livingMapLayout={area:'',boxes:{}};
  const DEFAULT_SETTINGS={speed:'standard',customSpeed:20,paused:false,residentLimit:24,weather:'sunny',season:'spring',lastRealAt:now(),realMultiplier:20};
  // SPACE CITY ART PIPELINE V11: every environmental asset is a path-drawn SVG.
  // No PNG files, canvas rasterization, CSS tile grids, or primitive sprite assembly.
  const vectorArtCache=new Map();
  function vectorData(svg,key=''){
    if(key&&vectorArtCache.has(key))return vectorArtCache.get(key);
    const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace(/>\s+</g,'><').trim());
    if(key){if(vectorArtCache.size>480)vectorArtCache.delete(vectorArtCache.keys().next().value);vectorArtCache.set(key,url)}
    return url;
  }
  function vectorSvg(viewBox,body,defs=''){
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" shape-rendering="geometricPrecision">${defs}${body}</svg>`;
  }
  const artPath=(d,fill,stroke='#594653',width=5,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const artLine=(d,stroke='#80686a',width=3,extra='')=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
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
    const hairStyles=residentHairCatalog({gender,outfit:merged}).map(([id])=>id);
    const hairColors=['#493d4c','#5b473b','#3a4652','#80624e','#6b4a5a','#a16e48','#34323e','#9a7560'];
    const genderText=String(gender||'');
    if(!Object.prototype.hasOwnProperty.call(input,'hair'))merged.hair=pick(hairStyles,1);
    if(!Object.prototype.hasOwnProperty.call(input,'hairColor'))merged.hairColor=pick(hairColors,2);
    const female=/女|female|woman/i.test(genderText);
    const topStyles=female?['top-blouse','top-cardigan','top-lace','top-knit','top-shirt','top-hoodie','top-offshoulder','top-sweater','top-denim','top-turtleneck','top-camisole','top-sailor']:['top-shirt','top-tee','top-knit','top-hoodie','top-sweater','top-turtleneck','top-polo','top-vest','top-denim','top-sweatshirt'];
    const bottomStyles=female?['bottom-pleated','bottom-jeans','bottom-wide','bottom-skirt','bottom-shorts','bottom-flare','bottom-tailored','bottom-long-skirt','bottom-culottes']:['bottom-pants','bottom-jeans','bottom-wide','bottom-cargo','bottom-shorts','bottom-tailored','bottom-jogger','bottom-flare'];
    const dressStyles=['dress-simple','dress-knit','dress-shirt','dress-floral','dress-summer','dress-pinafore','dress-party','dress-long','dress-satin','dress-collar','dress-knitmaxi','dress-ribbon'];
    const outerStyles=['outer-none','outer-cardigan','outer-denim','outer-jacket','outer-coat','outer-trench','outer-blazer','outer-puffer','outer-fleece','outer-leather'];
    const shoeStyles=['shoes-sneaker','shoes-canvas','shoes-boots','shoes-sandal','shoes-loafer','shoes-maryjane','shoes-heels','shoes-leather','shoes-platform'];
    if(!Object.prototype.hasOwnProperty.call(input,'top'))merged.top=pick(topStyles,5);
    if(!Object.prototype.hasOwnProperty.call(input,'bottom'))merged.bottom=pick(bottomStyles,9);
    if(!Object.prototype.hasOwnProperty.call(input,'outer'))merged.outer=pick(outerStyles,13);
    if(!Object.prototype.hasOwnProperty.call(input,'shoes'))merged.shoes=pick(shoeStyles,17);
    if(female&&!Object.prototype.hasOwnProperty.call(input,'dress')&&seed%5===0){merged.dress=pick(dressStyles,21);merged.top='';merged.lowerWearMode='dress'}
    if(!Array.isArray(input.accessoryLayers)&&!Object.prototype.hasOwnProperty.call(input,'accessoryLayers')){const accessoryPool=female?['acc-none','acc-earrings','acc-ribbon','acc-flower','acc-bag','acc-glasses','acc-necklace']:['acc-none','acc-glasses','acc-watch','acc-backpack','acc-necklace','acc-belt'];const chosen=pick(accessoryPool,23);merged.accessoryLayers=chosen==='acc-none'?[]:[chosen];merged.accessory='acc-none'}
    merged.customColors={...(merged.customColors||{})};
    if(!Object.prototype.hasOwnProperty.call(input,'skin'))merged.skin=pick(SKIN_TONES,4);
    if(!Object.prototype.hasOwnProperty.call(input,'faceShape'))merged.faceShape=pick(['oval','round','soft-square'],5);
    if(!Object.prototype.hasOwnProperty.call(input,'eyeShape'))merged.eyeShape=pick(['almond','round','narrow','down'],6);
    if(!Object.prototype.hasOwnProperty.call(input,'browShape'))merged.browShape=pick(['soft','straight','arched'],7);
    if(!Object.prototype.hasOwnProperty.call(input,'bodyShape'))merged.bodyShape=/女|female|woman/i.test(genderText)?'feminine':/男|male|man/i.test(genderText)?'masculine':'balanced';
    const sleep={...clone(merged),top:'top-tee',topColor:'#d9c9d8',bottom:'bottom-shorts',bottomColor:'#b9a6bd',sleepwear:'sleep-set'};
    return {id:id||uid('resident'),kind,sourceId:String(sourceId||''),name:String(name||'新居民').slice(0,40),age:clamp(age,1,100)||24,role:String(role||''),personality:String(personality||''),gender:String(gender||''),avatar:avatar||'',outfit:merged,wardrobe:{presets:[],auto:true,dayOutfit:clone(merged),sleepOutfit:sleep},expression:'neutral',pose:'idle',homeId:'home',jobId:'cafe',position:{x:48+Math.floor(Math.random()*7),y:51+Math.floor(Math.random()*5)},buildingId:'home',status:'居家',controlled:false,createdAt:now(),birthdayMonth:1+Math.floor(Math.random()*12),birthdayDay:1+Math.floor(Math.random()*28),familyId:''};
  }
  function worldTemplate(name,selectedIds=[],personaId='',playerSetup=null){
    const contacts=people(),selected=contacts.filter(p=>selectedIds.includes(String(p.id)));
    const residents=[];
    let linkedWorldBooks=[];try{linkedWorldBooks=(window.LRSpaceStoryBridge?.getWorldBooks?.()||[]).map(b=>({id:String(b.id||uid('book')),name:String(b.name||'未命名世界书'),description:String(b.description||''),rules:String(b.rules||''),locations:clone(b.locations||[]),entries:clone(b.entries||[]),sourceUpdatedAt:Number(b.updatedAt||b.updated_at||0)}))}catch(e){linkedWorldBooks=[]}
    const persona=personas().find(p=>String(p.id)===String(personaId));
    // A player character must come from a self-persona explicitly created on the homepage.
    // Never synthesize one from the account/display name.
    if(playerSetup&&typeof playerSetup==='object'){
      const playerName=String(playerSetup.name||userName()||'我').trim().slice(0,24)||'我';
      const user=makeResident({kind:'user',sourceId:'spacecity-player-'+uid('self'),name:playerName,gender:playerSetup.gender||'female',age:clamp(playerSetup.age||24,1,100),role:'玩家居民',personality:'正在开始自己的小镇生活',outfit:clone(playerSetup.outfit||DEFAULT_OUTFIT)});
      user.personaSnapshot={id:user.sourceId,name:playerName,gender:user.gender,age:user.age,role:'玩家居民',outfit:clone(user.outfit),createdInSpaceCity:true};
      user.outfit=clone(playerSetup.outfit||user.outfit);user.wardrobe.dayOutfit=clone(user.outfit);user.kind='user';user.createdInSpaceCity=true;user._spaceCityStyleMigratedV10=true;user._pixelLookMigratedV8=true;user._pixelLookVersion=8;residents.push(user);
    }else if(persona){
      const user=makeResident({kind:'user',sourceId:persona.id,name:persona.name,gender:persona.gender||persona.sex||'',age:Number(persona.age)||24,role:persona.role||'用户自设',personality:persona.personality||persona.description||'',avatar:persona.avatar||''});
      user.personaSnapshot=clone(persona);user.role=persona.role||'用户自设';residents.push(user);
    }
    selected.forEach((p,i)=>residents.push(makeResident({kind:'char',sourceId:p.id,name:p.name,gender:p.gender||p.sex||'',role:p.role||'CHAR',personality:p.personality||p.description||'',avatar:p.avatar||'',age:Number(p.age)||24,outfit:{topColor:COLORS[(i+1)%COLORS.length],hairColor:['#453845','#5b473b','#3a4652','#80624e'][i%4]}})));
    residents.forEach((r,i)=>{r.position={x:18+(i%4)*20,y:50+Math.floor(i/4)*8};});
    const perf=Number(navigator.deviceMemory||4),cores=Number(navigator.hardwareConcurrency||4);
    const suggested=clamp(Math.round(Math.min(48,Math.max(12,perf*5+cores*1.5))),8,48);
    return {id:uid('city'),name:String(name||'云朵岛').slice(0,50),createdAt:now(),updatedAt:now(),worldNow:now(),lastRealAt:now(),personaRef:persona?{id:persona.id,snapshot:clone(persona)}:null,settings:{...clone(DEFAULT_SETTINGS),residentLimit:suggested},map:{width:100,height:100,unlockedAreas:['中心城区',...EXPANSION_AREAS],activeArea:'中心城区',buildings:[...BUILDINGS.map(b=>({...b,area:'中心城区'})),...clone(EXPANSION_BUILDINGS)],weather:'sunny',season:'spring',roads:[]},residents,relationships:[],families:[],logs:[{id:uid('log'),at:now(),title:'城市正式启用',detail:'第一批居民入住了这座城市。',kind:'system'}],events:[],photos:[],calendar:[],currentLocation:'home',currentController:residents[0]?.id||'',worldBooks:linkedWorldBooks,storyLinks:[],createdVia:'SPACE CITY'};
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
  let creatorDraft=null;
  let creatorTab='face';
  let creatorSlot='top';
  const CREATOR_COLORS={hair:['#493d4c','#7a5360','#c5a77e','#e1cda7','#80624e','#5b7184','#b88bb1','#34323e','#d98c91','#b7c3bd'],skin:['#f7dfd0','#f0c9ae','#dba98f','#bd836c','#8e5e50'],eye:['#77618f','#526e86','#6e927e','#947055','#725062','#384a68'],top:['#f1d8dc','#c9b4d8','#9fb8ce','#a8bca6','#e7bd91','#e7e2d5','#9d7892','#748b8e','#bd8790'],bottom:['#71819b','#9aa8a0','#c7a58b','#d8baca','#746c83','#a6b7c8','#cfbd9b','#635d6d'],dress:['#ead2dd','#b9a4ca','#a7c2ba','#e7c39c','#d6a1a8','#e4e1d8','#879bb6','#a98d82'],outer:['#d7c3d2','#8797ad','#c29b83','#a3b6a0','#776d81','#cfb995','#e4ded5','#8a6875'],shoes:['#eee8e0','#a18a83','#6e6571','#899bb0','#b98792','#b79e79','#596274'],accessory:['#d8b36e','#b9879d','#899ca9','#8d9e78','#c8a3c4','#e6d4b8']};
  function createCreatorDraft(gender='female'){
    const outfit={...clone(DEFAULT_OUTFIT)};
    outfit.gender=gender;outfit.bodyShape=gender==='male'?'masculine':'feminine';
    outfit.hair=gender==='male'?'hair-textured':'hair-airy';outfit.hairColor=gender==='male'?'#5a4b50':'#59465b';
    outfit.eyeColor=gender==='male'?'#596b83':'#80618d';outfit.eyeSize=1.12;outfit.eyeRoundness=1.08;outfit.eyeShape='round';outfit.faceShape='round';outfit.cheekFullness=1.08;
    outfit.top=gender==='male'?'top-shirt':'top-knit';outfit.bottom=gender==='male'?'bottom-pants':'bottom-pleated';outfit.dress='';outfit.lowerWearMode='bottom';outfit.outer='outer-none';outfit.shoes=gender==='male'?'shoes-sneaker':'shoes-maryjane';outfit.accessory='acc-none';outfit.accessoryLayers=[];
    outfit.topColor=gender==='male'?'#9bb3c8':'#d9b8d4';outfit.bottomColor=gender==='male'?'#6c788a':'#c9a3bd';outfit.customColors={};
    return {name:userName(),gender,age:24,outfit};
  }
  function resetCreator(){creatorDraft=createCreatorDraft('female');creatorTab='face';creatorSlot='top';renderCreator();}
  function creatorResident(){return {id:'creator-preview',kind:'user',name:creatorDraft?.name||'新居民',gender:creatorDraft?.gender||'female',age:creatorDraft?.age||24,outfit:creatorDraft?.outfit||clone(DEFAULT_OUTFIT),motion:{action:'idle',facing:'down'},pose:'idle'};}
  function creatorRenderPreview(){const box=$('scCreatorPreview');if(!box||!creatorDraft)return;const art=window.LRSpaceCityAvatarArt;box.innerHTML=art?.render?art.render(creatorResident()):'<div class="sc-creator-fallback">♡</div>';const name=$('scPlayerName')?.value||creatorDraft.name||'新居民';$('scCreatorPreviewName').textContent=name;$('scCreatorPreviewMeta').textContent=`${creatorDraft.age||24} 岁 · ${creatorDraft.gender==='male'?'男生':'女生'}`;}
  function creatorColorDots(slot){const key={hair:'hairColor',skin:'skin',eye:'eyeColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor'}[slot];const active=slot==='skin'?creatorDraft.outfit.skin:slot==='hair'?creatorDraft.outfit.hairColor:slot==='eye'?creatorDraft.outfit.eyeColor:(creatorDraft.outfit.customColors?.[slot]||creatorDraft.outfit[key]);const colors=CREATOR_COLORS[slot]||[];return `<div class="sc-creator-color-row">${colors.map(c=>`<button type="button" class="sc-creator-swatch ${active===c?'active':''}" style="--swatch:${c}" data-creator-color="${slot}" data-color="${c}" aria-label="选择颜色 ${c}"></button>`).join('')}</div>`;}
  function creatorSlider(label,key,min,max,step='0.02') {const value=Number(creatorDraft.outfit[key]??1);return `<label class="sc-creator-slider"><span>${label}<b>${value.toFixed(2)}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-creator-range="${key}"></label>`;}
  function creatorFacePanel(){return `<div class="sc-creator-section-title"><small>FACE DESIGN</small><h3>捏出喜欢的模样</h3><p>保持角色完整可见，调整五官时即时预览。</p></div><div class="sc-creator-feature-grid"><label>脸型<select data-creator-face="faceShape"><option value="round">软糯圆脸</option><option value="oval">柔和鹅蛋脸</option><option value="heart">心形脸</option><option value="soft-square">清晰轮廓</option></select></label><label>眼型<select data-creator-face="eyeShape"><option value="round">圆润大眼</option><option value="almond">自然杏眼</option><option value="down">柔和下垂眼</option><option value="narrow">细长眼</option></select></label><label>眉形<select data-creator-face="browShape"><option value="soft">柔和弯眉</option><option value="straight">自然平眉</option><option value="arched">微挑眉</option></select></label><label>鼻型<select data-creator-face="noseStyle"><option value="tiny">小巧鼻尖</option><option value="soft">柔和鼻型</option><option value="straight">清晰鼻梁</option></select></label><label>嘴型<select data-creator-face="mouthStyle"><option value="natural">自然小嘴</option><option value="smile">微笑嘴</option><option value="full">饱满唇形</option></select></label></div>${creatorSlider('眼睛大小','eyeSize',.82,1.32)}${creatorSlider('眼距','eyeSpacing',.84,1.18)}${creatorSlider('眼睛高度','eyeHeight',-8,8,'1')}${creatorSlider('眼尾角度','eyeTilt',-8,8,'1')}${creatorSlider('眉毛角度','browAngle',-10,10,'1')}${creatorSlider('眉毛粗细','browThickness',.65,1.55)}${creatorSlider('眼睛圆润度','eyeRoundness',.72,1.35)}${creatorSlider('脸颊饱满度','cheekFullness',.86,1.2)}${creatorSlider('脸部宽度','faceWidth',.88,1.16)}${creatorSlider('下颌宽度','jawWidth',.86,1.16)}${creatorSlider('下巴长度','chinLength',.82,1.2)}${creatorSlider('鼻子宽度','noseWidth',.72,1.3)}${creatorSlider('鼻子长度','noseLength',.72,1.35)}${creatorSlider('嘴巴宽度','mouthWidth',.75,1.28)}${creatorSlider('嘴唇饱满度','lipFullness',.72,1.35)}<div class="sc-creator-color-block"><span>肤色</span>${creatorColorDots('skin')}</div><div class="sc-creator-color-block"><span>瞳孔颜色</span>${creatorColorDots('eye')}</div>`;}
  function creatorCatalog(slot){const r=creatorResident();return wardrobeCatalog(slot,r)||[];}
  function creatorCard(slot,item,label){const r=creatorResident(),api=window.LRSpaceCityAvatarArt;let preview='';try{preview=api?.thumbnail?api.thumbnail(r,slot,item):''}catch(e){}const active=slot==='hair'?creatorDraft.outfit.hair===item:slot==='accessory'?((creatorDraft.outfit.accessoryLayers||[]).includes(item)||(creatorDraft.outfit.accessory===item)):creatorDraft.outfit[slot]===item;return `<button type="button" class="sc-creator-item ${active?'active':''}" data-creator-slot="${slot}" data-creator-item="${item}"><span class="sc-creator-item-art">${preview||'♡'}</span><b>${esc(label)}</b>${active?'<small>正在穿着</small>':'<small>试穿</small>'}</button>`;}
  function creatorCards(slot){return creatorCatalog(slot).map(([id,label])=>creatorCard(slot,id,label)).join('');}
  function creatorHairPanel(){return `<div class="sc-creator-section-title"><small>HAIR SALON</small><h3>挑一款适合你的发型</h3><p>每款发型都可以改变发束轮廓。</p></div>${creatorColorDots('hair')}<div class="sc-creator-items">${creatorCards('hair')}</div>`;}
  function creatorOutfitPanel(){return `<div class="sc-creator-section-title"><small>WARDROBE</small><h3>今天想穿什么？</h3><p>先选择版型，再搭配颜色与外套。</p></div><div class="sc-creator-slot-tabs">${[['top','上衣'],['bottom','下装'],...(creatorDraft.gender==='female'?[['dress','连衣裙']]:[]),['outer','外套'],['shoes','鞋履']].map(([id,label])=>`<button type="button" class="${creatorSlot===id?'active':''}" data-creator-slot-tab="${id}">${label}</button>`).join('')}</div><div class="sc-creator-items">${creatorCards(creatorSlot)}</div><div class="sc-creator-color-block"><span>单品配色</span>${creatorColorDots(creatorSlot)}</div>`;}
  function creatorAccessoryPanel(){return `<div class="sc-creator-section-title"><small>ACCESSORIES</small><h3>最后一点小心思</h3><p>配饰会叠加在角色的正确位置。</p></div><div class="sc-creator-items">${creatorCards('accessory')}</div><div class="sc-creator-color-block"><span>配饰颜色</span>${creatorColorDots('accessory')}</div>`;}
  function renderCreator(){if(!creatorDraft)creatorDraft=createCreatorDraft();const controls=$('scCreatorControls');if(!controls)return;document.querySelectorAll('[data-creator-gender]').forEach(b=>b.classList.toggle('active',b.dataset.creatorGender===creatorDraft.gender));document.querySelectorAll('[data-creator-tab]').forEach(b=>b.classList.toggle('active',b.dataset.creatorTab===creatorTab));controls.innerHTML=creatorTab==='face'?creatorFacePanel():creatorTab==='hair'?creatorHairPanel():creatorTab==='outfit'?creatorOutfitPanel():creatorAccessoryPanel();controls.querySelectorAll('[data-creator-face]').forEach(sel=>{const v=creatorDraft.outfit[sel.dataset.creatorFace];if(v!=null)sel.value=String(v)});if($('scPlayerName'))$('scPlayerName').value=creatorDraft.name||userName();if($('scPlayerAge'))$('scPlayerAge').value=creatorDraft.age||24;creatorRenderPreview();}
  function bindCreator(){
    const root=$('scCreatePanel');if(!root||root.dataset.creatorBound==='1')return;root.dataset.creatorBound='1';
    root.addEventListener('click',e=>{
      const gender=e.target.closest('[data-creator-gender]');if(gender){creatorDraft.gender=gender.dataset.creatorGender;const o=creatorDraft.outfit;o.bodyShape=creatorDraft.gender==='male'?'masculine':'feminine';if(creatorDraft.gender==='male'){o.dress='';o.top='top-shirt';o.bottom='bottom-pants';o.lowerWearMode='bottom';o.hair=o.hair||'hair-textured';o.eyeShape='almond';o.faceShape='soft-square';o.eyeSize=1.08;o.cheekFullness=.98;}else{o.top='top-knit';o.bottom='bottom-pleated';o.dress='';o.lowerWearMode='bottom';o.hair=o.hair||'hair-airy';o.eyeShape='round';o.faceShape='round';o.eyeSize=1.16;o.cheekFullness=1.1;}creatorSlot='top';renderCreator();return}
      const tab=e.target.closest('[data-creator-tab]');if(tab){creatorTab=tab.dataset.creatorTab;if(creatorTab==='outfit'&&creatorDraft.outfit.dress)creatorSlot='dress';renderCreator();return}
      const slotTab=e.target.closest('[data-creator-slot-tab]');if(slotTab){creatorSlot=slotTab.dataset.creatorSlotTab;renderCreator();return}
      const item=e.target.closest('[data-creator-slot][data-creator-item]');if(item){const slot=item.dataset.creatorSlot,id=item.dataset.creatorItem,o=creatorDraft.outfit;if(slot==='hair')o.hair=id;else if(slot==='accessory'){let layers=[...(o.accessoryLayers||[])];if(id==='acc-none')layers=[];else if(layers.includes(id))layers=layers.filter(v=>v!==id);else{if(['acc-bag','acc-purse','acc-backpack'].includes(id))layers=layers.filter(v=>!['acc-bag','acc-purse','acc-backpack'].includes(v));layers.push(id);}o.accessoryLayers=layers.slice(-4);o.accessory='acc-none';}else if(slot==='dress'){o.dress=id;o.top='';o.lowerWearMode='dress';}else if(slot==='top'||slot==='bottom'){o[slot]=id;o.dress='';o.lowerWearMode='bottom';}else o[slot]=id;renderCreator();return}
      const color=e.target.closest('[data-creator-color]');if(color){const slot=color.dataset.creatorColor,c=color.dataset.color;if(slot==='hair')creatorDraft.outfit.hairColor=c;else if(slot==='skin')creatorDraft.outfit.skin=c;else if(slot==='eye')creatorDraft.outfit.eyeColor=c;else{creatorDraft.outfit.customColors={...(creatorDraft.outfit.customColors||{}),[slot]:c};const key={top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor'}[slot];if(key)creatorDraft.outfit[key]=c;}renderCreator();return}
      const next=e.target.closest('[data-creator-next]');if(next){if(next.dataset.creatorNext==='contacts'){$('scCreatorContacts').hidden=false;next.closest('.sc-create-footer').hidden=true;$('scCreatePanel').scrollIntoView({behavior:'smooth',block:'start'});}else{$('scCreatorContacts').hidden=true;const footer=$('scCreatePanel').querySelector('.sc-create-footer');if(footer)footer.hidden=false;$('scCreatorControls').scrollIntoView({behavior:'smooth',block:'nearest'});}return}
    });
    root.addEventListener('input',e=>{
      if(e.target.id==='scPlayerName'){creatorDraft.name=e.target.value;creatorRenderPreview();return}
      if(e.target.id==='scPlayerAge'){creatorDraft.age=clamp(e.target.value,1,100);creatorRenderPreview();return}
      const range=e.target.closest('[data-creator-range]');if(range){creatorDraft.outfit[range.dataset.creatorRange]=Number(range.value);const label=range.parentElement?.querySelector('b');if(label)label.textContent=Number(range.value).toFixed(2);creatorRenderPreview();return}
    });
    root.addEventListener('change',e=>{const face=e.target.closest('[data-creator-face]');if(face){creatorDraft.outfit[face.dataset.creatorFace]=face.value;creatorRenderPreview();}});
  }

  function buildMarkup(){
    const root=$('space');if(!root)return;
    root.className='page active lr-space-v2 lr-space-city-shell';
    root.innerHTML=`
      <div id="${ROOT_ID}" class="lr-space-v2-screen sc-root">
        <header class="sc-header lr-space-v2-head sc-new-header"><div><div class="sc-kicker">A LITTLE WORLD TO CALL YOURS</div><h1>SPACE CITY</h1><p>把日子过成一座温柔的小岛。</p></div><button class="sc-icon-btn" data-sc-action="story" title="城市故事">✦</button></header>
        <section id="scLobby" class="sc-panel sc-lobby-new"><div class="sc-lobby-hero"><div class="sc-lobby-hero-art" aria-hidden="true"><span class="sc-hero-sun"></span><span class="sc-hero-hill hill-a"></span><span class="sc-hero-hill hill-b"></span><span class="sc-hero-house"></span><span class="sc-hero-tree tree-a"></span><span class="sc-hero-tree tree-b"></span><span class="sc-hero-flower flower-a">✿</span><span class="sc-hero-flower flower-b">✿</span></div><div class="sc-lobby-hero-copy"><small>YOUR OWN LITTLE ISLAND</small><h2>慢慢生活，<br>好好相遇。</h2><p>建造一座属于你的城镇，让居民在这里相识、生活，写下自己的故事。</p><button class="sc-btn sc-primary" data-sc-action="new-city">开始新的生活 <span>↗</span></button></div></div><div class="sc-lobby-section-head"><div><small>MY WORLDS</small><h2>我的小镇</h2></div><span>每一座城市，都是新的故事</span></div><div id="scCityList" class="sc-city-list"></div></section>
        <section id="scCreatePanel" class="sc-panel sc-create-new" hidden>
          <div class="sc-create-head"><button class="sc-back" data-sc-action="cancel-create">‹ 返回</button><div><small>MEET YOUR LITTLE SELF</small><h2>创建你的居民</h2><p>先成为这座小镇的一员，再出发去认识世界。</p></div><span class="sc-step-pill">01 / 03</span></div>
          <div class="sc-create-layout">
            <aside class="sc-creator-preview-card"><div class="sc-creator-preview-top"><span>CHARACTER STUDIO</span><i>✦</i></div><div class="sc-creator-preview" id="scCreatorPreview"></div><div class="sc-creator-preview-name"><small>YOUR LITTLE SELF</small><b id="scCreatorPreviewName">新居民</b><span id="scCreatorPreviewMeta">24 岁 · 女生</span></div><div class="sc-creator-stage-shadow"></div></aside>
            <div class="sc-creator-editor">
              <div class="sc-creator-basic"><label>给自己取个名字<input id="scPlayerName" maxlength="24" placeholder="例如：林欣"></label><label>年龄<input id="scPlayerAge" type="number" min="1" max="100" value="24"></label></div>
              <div class="sc-gender-switch" role="group" aria-label="角色形象"><button type="button" data-creator-gender="female" class="active">♡ 女生</button><button type="button" data-creator-gender="male">♡ 男生</button></div>
              <div class="sc-creator-tabs"><button class="active" type="button" data-creator-tab="face">五官</button><button type="button" data-creator-tab="hair">发型</button><button type="button" data-creator-tab="outfit">穿搭</button><button type="button" data-creator-tab="accessory">配饰</button></div>
              <div id="scCreatorControls" class="sc-creator-controls"></div>
            </div>
          </div>
          <div class="sc-create-footer"><div><small>YOUR TOWN</small><label>小镇名字<input id="scNewCityName" maxlength="50" placeholder="例如：云朵岛"></label></div><button class="sc-btn sc-primary" data-creator-next="contacts">下一步：邀请居民 <span>→</span></button></div>
          <section id="scCreatorContacts" class="sc-creator-contacts" hidden><div class="sc-lobby-section-head"><div><small>WHO WILL JOIN YOU?</small><h2>邀请熟悉的人</h2></div><span>你也可以之后再邀请</span></div><div id="scContactChoices" class="sc-choice-grid"></div><div class="sc-create-contact-actions"><button class="sc-btn sc-soft" data-creator-next="back">返回编辑</button><button class="sc-btn sc-primary" data-sc-action="create-city">创建小镇，开始生活 <span>✦</span></button></div></section>
          <select id="scPersonaSelect" class="sc-input" hidden aria-hidden="true"></select>
        </section>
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
#space.lr-space-city-shell{background:#f4f0e7!important;color:#4e4650!important;min-height:100dvh!important;padding:0 0 calc(92px + env(safe-area-inset-bottom))!important;overflow-x:hidden!important;font-family:'Avenir Next','Segoe UI',system-ui,sans-serif!important}
#space.lr-space-city-shell *{box-sizing:border-box}#space.lr-space-city-shell button,#space.lr-space-city-shell input,#space.lr-space-city-shell select,#space.lr-space-city-shell textarea{font:inherit}#space.lr-space-city-shell .sc-root{max-width:900px;margin:0 auto;padding:18px 14px 110px;min-height:100dvh;background:#f4f0e7}
#space.lr-space-city-shell .sc-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 3px 17px}.sc-kicker{font-size:9px;letter-spacing:2px;color:#9a849c}.sc-header h1{font-size:27px;letter-spacing:1px;margin:5px 0;color:#55465c}.sc-header p{font:11px/1.6 sans-serif;color:#958795;margin:0}.sc-icon-btn{width:40px;height:40px;border:2px solid #8e788e;background:#e7d9e8;color:#624f67;box-shadow:3px 3px 0 #d1c0d2;border-radius:3px;font-size:18px}
#space.lr-space-city-shell .sc-panel{border:2px solid #8d788d;border-radius:4px;background:#fffaf0;padding:14px;margin:0 0 13px;box-shadow:4px 4px 0 #d8cbd4}#space.lr-space-city-shell .sc-panel h2{font-size:17px;margin:4px 0;color:#5c4b60}#space.lr-space-city-shell .sc-panel h3{font-size:13px;margin:0 0 11px;color:#725c76}#space.lr-space-city-shell .sc-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.sc-panel-head small,.sc-view-head small{font-size:8px;letter-spacing:1.7px;color:#a186a3}.sc-btn{border:2px solid #89758b;background:#f3eaf1;color:#624f67;border-radius:3px;padding:9px 11px;font-size:10px;box-shadow:2px 2px 0 #d2c3d4;min-height:37px}.sc-primary{background:#a987ae;color:#fff;border-color:#735c7b}.sc-soft{background:#eef0e4;border-color:#8c987f;color:#5c6a54}.sc-danger{border-color:#b98d96;color:#915d68;background:#fff1f1}.sc-full{width:100%;margin-top:10px}.sc-text-btn{border:0;background:transparent;color:#9879a0;font-size:10px;padding:8px}
.sc-city-list,.sc-resident-list,.sc-family-list,.sc-relationship-list{display:grid;gap:9px;margin-top:12px}.sc-city-card,.sc-resident-card,.sc-family-card,.sc-rel-card{border:1px solid #dfd1df;background:#fffdf7;padding:11px;border-radius:3px;display:flex;align-items:center;gap:10px}.sc-city-card>div:first-child,.sc-resident-info{flex:1;min-width:0}.sc-city-card b,.sc-resident-info b{font-size:12px;color:#5c4b60;display:block;overflow-wrap:anywhere}.sc-city-card small,.sc-resident-info small{display:block;font:10px/1.5 sans-serif;color:#998b99;margin-top:4px}.sc-choice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:7px 0}.sc-choice{display:flex;align-items:center;gap:7px;padding:9px;border:1px solid #dfd1df;background:#fffdf8;font:11px sans-serif;border-radius:3px}.sc-choice input{width:16px;height:16px;accent-color:#a987ae}.sc-label{display:block;font:10px sans-serif;color:#8c788f;margin:13px 0 6px}.sc-input{width:100%;min-width:0;border:1px solid #d9cbd9;border-radius:3px;background:#fffefa;color:#55485a;padding:10px;font:12px sans-serif!important}.sc-note{font:10px/1.7 sans-serif;color:#9b8c9b;margin:8px 0}.sc-world-head{display:flex;align-items:center;gap:8px;margin:0 0 9px}.sc-back{border:1px solid #d7c7d9;background:#fffaf2;color:#806b84;padding:8px 10px;font-size:10px;border-radius:3px;white-space:nowrap}.sc-world-title{min-width:0;flex:1;text-align:center}.sc-world-title b,.sc-world-title small{display:block}.sc-world-title b{font-size:13px;color:#5a495e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sc-world-title small{font:9px sans-serif;color:#9b8b9b;margin-top:4px}.sc-statusline{display:flex;gap:7px;justify-content:space-between;flex-wrap:wrap;font:9px sans-serif;color:#8f7c91;padding:7px 9px;background:#fffaf0;border:1px solid #e0d4df;margin-bottom:9px}.sc-tabs{display:flex;gap:5px;overflow-x:auto;padding:0 0 9px;scrollbar-width:none}.sc-tabs button,.sc-record-tabs button{flex:none;border:1px solid #d8cbd9;background:#fffaf3;color:#88768b;padding:8px 10px;font-size:9px;border-radius:3px}.sc-tabs button.active,.sc-record-tabs button.active{background:#8f7794;color:#fff;border-color:#725d78}.sc-view[hidden],#scWorld[hidden],#scInterior[hidden],#scCreatePanel[hidden]{display:none!important}.sc-view-head{display:flex;align-items:center;justify-content:space-between;gap:9px;margin:7px 0 13px}.sc-view-head h2{font-size:19px;margin:4px 0;color:#5b4a60}.sc-view-head p{font:10px/1.6 sans-serif;color:#998b9a;margin:0}
.sc-map-meta{display:flex;align-items:center;justify-content:space-between;margin:6px 2px;font-size:10px;color:#947d98}.sc-town-map{position:relative;width:100%;height:clamp(360px,68vw,560px);max-height:65vh;overflow:hidden;border:3px solid #657a6b;background-color:#dce6c9;background-image:linear-gradient(90deg,rgba(255,255,255,.18) 1px,transparent 1px),linear-gradient(rgba(255,255,255,.18) 1px,transparent 1px);background-size:20px 20px;image-rendering:auto;touch-action:manipulation}.sc-town-map:before{content:"";position:absolute;inset:6% 4%;border:2px solid rgba(113,137,111,.5);pointer-events:none}.sc-map-river{position:absolute;right:-7%;top:-10%;width:17%;height:125%;background:#9ccbd4;transform:rotate(12deg);border-left:5px solid #83b8c5;border-right:5px solid #83b8c5}.sc-road{position:absolute;background:#e4d6ba;border:2px solid #c7b89d;z-index:1}.sc-road-a{left:0;right:0;top:48%;height:9%;border-left:0;border-right:0}.sc-road-b{left:43%;top:0;bottom:0;width:9%;border-top:0;border-bottom:0}.sc-building{position:absolute;z-index:3;transform:translate(-50%,-50%);width:24%;max-width:118px;min-width:72px;border:2px solid #806d82;background:#fff7e9;box-shadow:3px 3px 0 rgba(101,80,105,.28);padding:5px 3px;text-align:center;color:#65546a;border-radius:2px}.sc-building:active{transform:translate(-50%,-50%) scale(.96)}.sc-building i{font-style:normal;font-size:20px;display:block}.sc-building b{font:9px/1.4 sans-serif;display:block;overflow-wrap:anywhere}.sc-building small{font:8px sans-serif;color:#9d899e}.sc-sprite{position:absolute;z-index:5;width:36px;height:50px;transition:left .32s ease,top .32s ease;transform:translate(-50%,-50%);border:0;background:transparent;padding:0;filter:drop-shadow(2px 2px 0 rgba(61,49,62,.24));image-rendering:auto}.sc-sprite svg{width:100%;height:100%;overflow:visible;image-rendering:auto}.sc-sprite-label{position:absolute;top:100%;left:50%;transform:translateX(-50%);white-space:nowrap;font:7px sans-serif;color:#514753;background:#fffaf0d9;padding:2px 4px;border:1px solid #d8cad8}.sc-map-help{text-align:center;font:9px sans-serif;color:#9c8c9d;padding:8px}.sc-control-panel{border:1px solid #ded0df;background:#fffaf0;padding:10px;display:flex;align-items:center;gap:12px;justify-content:space-between;margin-bottom:11px}.sc-control-info{min-width:0;flex:1}.sc-control-info b{display:block;font-size:10px;color:#725d77;margin-bottom:5px}.sc-small-select{max-width:100%;border:1px solid #ddd0de;background:#fffefa;color:#69566d;padding:6px;font:9px sans-serif}.sc-dpad{width:112px;display:grid;grid-template-columns:repeat(3,32px);grid-template-rows:repeat(2,30px);gap:3px;justify-content:center}.sc-dpad button{border:1px solid #a18da5;background:#eee5ef;color:#725c77;font-size:11px;border-radius:3px}.sc-dpad button[data-sc-move=up]{grid-column:2}.sc-dpad button[data-sc-move=left]{grid-column:1;grid-row:2}.sc-dpad button[data-sc-move=down]{grid-column:2;grid-row:2}.sc-dpad button[data-sc-move=right]{grid-column:3;grid-row:2}.sc-shortcuts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:13px}.sc-shortcuts button{border:1px solid #d7cbd9;background:#fffaf2;padding:10px 4px;font-size:9px;color:#7b687e;border-radius:3px}.sc-latest-logs{display:grid;gap:7px;margin-top:10px}.sc-log{border-left:3px solid #b99cbe;padding:5px 8px;background:#fffdf8}.sc-log b{display:block;font-size:10px;color:#6a596e}.sc-log small{font:9px sans-serif;color:#9f909f}.sc-log p{font:10px/1.5 sans-serif;color:#897c8b;margin:3px 0 0}
.sc-resident-avatar{width:54px;height:60px;display:grid;place-items:center;background:#f1e8ef;border:1px solid #d8c9dc;flex:none}.sc-resident-avatar svg{width:100%;height:100%;image-rendering:auto}.sc-resident-actions{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}.sc-resident-actions button{border:1px solid #d8c9db;background:#f5edf5;color:#806c84;padding:6px 7px;font-size:8px;border-radius:3px}.sc-tag{display:inline-block;padding:2px 4px;background:#ece2ed;color:#876d8c;font:8px sans-serif;margin:3px 3px 0 0}.sc-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.sc-family-card{display:block}.sc-family-card b{font-size:11px;color:#66546b}.sc-family-card p{font:9px/1.5 sans-serif;color:#9a8c9d;margin:5px 0}.sc-rel-card{justify-content:space-between}.sc-rel-card span{font:10px sans-serif;color:#77667a}.sc-record-tabs{display:flex;gap:5px;overflow:auto;padding:5px 0 11px}.sc-record-item{padding:11px 4px;border-bottom:1px solid #e8dce7}.sc-record-item b{font-size:11px;color:#6d5c70}.sc-record-item small{display:block;font:9px sans-serif;color:#a08f9f;margin:4px 0}.sc-record-item p{font:10px/1.6 sans-serif;color:#887b89;margin:0}.sc-photo-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.sc-photo-grid img{width:100%;aspect-ratio:1;object-fit:cover;border:2px solid #bba8bb}.sc-switch{display:flex;align-items:center;gap:9px;margin:13px 0;font:10px sans-serif;color:#77677b}.sc-short-actions{display:flex;gap:7px;flex-wrap:wrap}
.sc-interior{padding-bottom:20px}.sc-room{height:clamp(360px,70vw,520px);position:relative;overflow:hidden;border:3px solid #786981;background:linear-gradient(#d9c9d5 0 58%,#bca18f 58%);image-rendering:auto}.sc-room:after{content:"";position:absolute;left:0;right:0;bottom:0;height:12%;background:repeating-linear-gradient(90deg,#9e827b 0 25px,#b49587 25px 27px);border-top:4px solid #876e6b}.sc-room-window{position:absolute;top:9%;left:9%;width:31%;height:24%;border:7px solid #f6e7d5;background:linear-gradient(#a9d4e0 0 55%,#95b78e 56%);box-shadow:inset 0 0 0 2px #839ca2}.sc-room-door{position:absolute;right:8%;bottom:12%;width:16%;height:45%;background:#b78c70;border:5px solid #815f55}.sc-room-furniture,.sc-room-residents{position:absolute;inset:0;z-index:2}.sc-furniture{position:absolute;transform:translate(-50%,-50%);border:2px solid #886d7d;background:#eee1ec;padding:10px 5px;color:#69556e;font:9px sans-serif;min-width:60px;min-height:50px;box-shadow:3px 3px 0 #967d8f}.sc-room-residents{z-index:4}.sc-room-person{position:absolute;transform:translate(-50%,-50%);width:42px;height:55px;border:0;background:transparent;padding:0}.sc-room-person svg{width:100%;height:100%}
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
#space.lr-space-city-shell .sc-building-art{width:100%;height:88px;display:grid;place-items:center;filter:drop-shadow(3px 4px 0 rgba(58,73,53,.24));image-rendering:auto}
#space.lr-space-city-shell .sc-building-art svg{width:min(100%,112px);height:88px;overflow:visible;shape-rendering:geometricPrecision;image-rendering:auto}
#space.lr-space-city-shell .sc-building b{display:block;max-width:100%;font:700 9px/1.25 ui-monospace,monospace;text-align:center;overflow-wrap:anywhere;background:#f7efd8;border:2px solid #7b6c74;padding:3px 4px;box-shadow:2px 2px 0 #b4a18a}
#space.lr-space-city-shell .sc-building small{font:9px 'Avenir Next','Segoe UI',sans-serif;color:#6c7b61;text-shadow:0 1px #edf1d7}
#space.lr-space-city-shell #scSprites{position:absolute;inset:0;z-index:6;pointer-events:none}
#space.lr-space-city-shell .sc-sprite{pointer-events:auto;width:32px;height:48px}
#space.lr-space-city-shell .sc-sprite-label{font:8px 'Avenir Next','Segoe UI',sans-serif;background:#fff5d8;border:2px solid #7b6c74;box-shadow:2px 2px 0 #b4a18a}
#space.lr-space-city-shell .sc-room{height:clamp(390px,105vw,560px);background:#d9c6d4;box-shadow:inset 0 -10px #8f716d}
#space.lr-space-city-shell .sc-room:before{content:"";position:absolute;inset:0 0 16% 0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.09) 0 18px,transparent 18px 36px);pointer-events:none}
#space.lr-space-city-shell .sc-room:after{height:16%;background:repeating-linear-gradient(90deg,#987b73 0 30px,#b39283 30px 34px);border-top:5px solid #755e61}
#space.lr-space-city-shell .sc-room-furniture{z-index:3;pointer-events:none}
#space.lr-space-city-shell .sc-room-furniture .sc-furniture{pointer-events:auto!important;cursor:pointer;touch-action:manipulation}
#space.lr-space-city-shell .sc-room-residents{z-index:4;pointer-events:none!important}
#space.lr-space-city-shell .sc-room-residents .sc-room-person{pointer-events:auto!important;touch-action:manipulation}
#space.lr-space-city-shell .sc-furniture{position:absolute;transform:translate(-50%,-50%);width:29%;max-width:112px;min-width:76px;height:104px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;pointer-events:auto;border:0;background:transparent;padding:3px;box-shadow:none;color:#5f4e61;font:700 8px ui-monospace,monospace}
#space.lr-space-city-shell .sc-furniture-art{width:100%;height:74px;display:grid;place-items:center;filter:drop-shadow(2px 3px 0 rgba(62,50,61,.22));}
#space.lr-space-city-shell .sc-furniture-art svg{width:100%;height:100%;max-width:100px;shape-rendering:geometricPrecision;image-rendering:auto}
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
#space.lr-space-city-shell .sc-closet-avatar svg{width:100%;height:100%;image-rendering:auto}
#space.lr-space-city-shell .sc-closet-plinth{position:absolute;bottom:-5px;width:112px;height:8px;border-radius:50%;background:rgba(93,72,100,.18);filter:blur(3px)}
#space.lr-space-city-shell .sc-closet-caption{position:relative;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(139,112,145,.2);padding-top:9px;color:#69576f}
#space.lr-space-city-shell .sc-closet-caption small{display:block;font-size:8px;color:#9b899e;letter-spacing:1px}
#space.lr-space-city-shell .sc-closet-caption b{font-size:12px}
#space.lr-space-city-shell .sc-closet-star{color:#b28ab4;font-size:18px}
#space.lr-space-city-shell .sc-closet-section{margin:14px 0;padding:13px 11px;border:1px solid #e2d5e3;border-radius:12px;background:linear-gradient(145deg,#fffdf8,#faf4f0);box-shadow:0 3px 10px rgba(94,72,100,.045)}
#space.lr-space-city-shell .sc-closet-section-head{display:flex;justify-content:space-between;align-items:end;gap:8px;margin-bottom:10px}
#space.lr-space-city-shell .sc-closet-section-head small{display:block;font:8px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:1.5px;color:#ad96af}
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
#space.lr-space-city-shell .sc-cloth-thumb svg{width:100%;height:100%;shape-rendering:geometricPrecision;image-rendering:auto}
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
/* SVG character system: layered anatomical paths, fabric details and expressive features. */
#space.lr-space-city-shell .sc-legacy-character{display:block;width:100%;height:100%;overflow:visible;shape-rendering:geometricPrecision;image-rendering:auto;}
#space.lr-space-city-shell .sc-closet-avatar{width:120px;height:168px;}
#space.lr-space-city-shell .sc-closet-avatar .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-sprite{width:40px!important;height:56px!important;}
#space.lr-space-city-shell .sc-sprite .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-room-person{width:40px;height:56px;}
#space.lr-space-city-shell .sc-room-person .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-profile-preview{height:168px;}
#space.lr-space-city-shell .sc-profile-preview .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-clothes-item{min-height:100px;}
#space.lr-space-city-shell .sc-cloth-thumb{width:54px;height:76px;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-legacy-character{width:145%;height:145%;max-width:none;image-rendering:auto;}
#space.lr-space-city-shell .sc-face-editor{display:grid;gap:9px;grid-column:1/-1;}
#space.lr-space-city-shell .sc-face-feature{padding:9px;border:1px solid #e6d9e6;border-radius:9px;background:#fffdf9;}
#space.lr-space-city-shell .sc-face-feature>b{display:block;margin-bottom:7px;font:600 10px sans-serif;color:#705b76;}
#space.lr-space-city-shell .sc-face-feature>div{display:flex;flex-wrap:wrap;gap:6px;}
#space.lr-space-city-shell .sc-face-feature button{padding:7px 9px;border:1px solid #e0d4e0;border-radius:7px;background:#fff;color:#88768b;font:9px sans-serif;}
#space.lr-space-city-shell .sc-face-feature button.active{border-color:#9674a0;background:#eee3f0;color:#624b6b;box-shadow:0 2px 0 #d4c1d7;}
#space.lr-space-city-shell .sc-face-grid{display:block;}
`;
    st.textContent += `
/* SVG character pipeline: characters and motion poses are composed from inline vector artwork. */
#space.lr-space-city-shell .sc-legacy-character{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto;image-rendering:auto;}
#space.lr-space-city-shell .sc-sprite .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-room-person .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-closet-avatar .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-profile-preview .sc-legacy-character{width:100%;height:100%;}
#space.lr-space-city-shell .sc-cloth-thumb{overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%;height:100%;display:grid;place-items:center;overflow:hidden;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-legacy-character{width:100%;height:100%;max-width:none;object-fit:contain;image-rendering:auto;}
#space.lr-space-city-shell .sc-furniture-art img,
#space.lr-space-city-shell .sc-pixel-furniture-asset{width:100%;height:100%;max-width:132px;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 3px 1px rgba(58,48,54,.12));}
#space.lr-space-city-shell .sc-building-art img,
#space.lr-space-city-shell .sc-building-pixel-asset{width:min(100%,144px);height:92px;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 3px 1px rgba(50,42,48,.16));}
/* LIVING MOTION 2.0 · inline vector character pose animation */
#space.lr-space-city-shell .sc-character-animated{position:relative;display:block;width:100%;height:100%;overflow:visible;isolation:isolate;}
#space.lr-space-city-shell .sc-character-animated .sc-legacy-character-frame{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;animation-duration:var(--sc-frame-duration,1.05s);animation-iteration-count:infinite;animation-timing-function:steps(1,end);animation-fill-mode:both;}
#space.lr-space-city-shell .sc-legacy-character-frame-0{animation-name:scPixelFrame0;}
#space.lr-space-city-shell .sc-legacy-character-frame-1{animation-name:scPixelFrame1;}
#space.lr-space-city-shell .sc-legacy-character-frame-2{animation-name:scPixelFrame2;}
#space.lr-space-city-shell .sc-legacy-character-frame-3{animation-name:scPixelFrame3;}
@keyframes scPixelFrame0{0%,24.99%{opacity:1}25%,100%{opacity:0}}
@keyframes scPixelFrame1{0%,24.99%{opacity:0}25%,49.99%{opacity:1}50%,100%{opacity:0}}
@keyframes scPixelFrame2{0%,49.99%{opacity:0}50%,74.99%{opacity:1}75%,100%{opacity:0}}
@keyframes scPixelFrame3{0%,74.99%{opacity:0}75%,100%{opacity:1}}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,#space.lr-space-city-shell .sc-room-person .sc-character-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,#space.lr-space-city-shell .sc-profile-preview .sc-character-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-cloth-pixel-preview .sc-character-animated{width:100%;height:100%;}
#space.lr-space-city-shell .sc-sprite{will-change:left,top;}
#space.lr-space-city-shell .sc-room-person{will-change:left,top;}
@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-character-animated .sc-legacy-character-frame{animation:none!important;opacity:0!important}#space.lr-space-city-shell .sc-character-animated .sc-legacy-character-frame-0{opacity:1!important}}
`;
    st.textContent += '\n/* SPACE CITY · COZY ISLAND ILLUSTRATION */\n#space.lr-space-city-shell .sc-town-map{\n  position:relative;isolation:isolate;min-height:540px;\n  background-color:#9fbe86!important;\n  background-image:\n    repeating-linear-gradient(0deg,rgba(255,255,255,.045) 0 2px,transparent 2px 16px),\n    repeating-linear-gradient(90deg,rgba(61,100,67,.055) 0 2px,transparent 2px 16px),\n    linear-gradient(90deg,transparent 0 47%,#d9c69a 47% 54%,transparent 54%),\n    linear-gradient(0deg,transparent 0 45%,#d9c69a 45% 53%,transparent 53%),\n    linear-gradient(135deg,#b8d39a,#94b982 55%,#b7cf91);\n  background-size:16px 16px,16px 16px,100% 100%,100% 100%,100% 100%;\n  border:5px solid #607b5e!important;box-shadow:inset 0 0 0 5px #d6e1b9,0 8px 22px rgba(61,84,55,.18)!important;\n}\n#space.lr-space-city-shell .sc-town-map:before{z-index:1;border:3px solid rgba(78,113,75,.36);box-shadow:inset 0 0 0 4px rgba(244,244,208,.24)}\n#space.lr-space-city-shell .sc-map-river{z-index:0;background:repeating-linear-gradient(0deg,#83bfce 0 9px,#8bc9d4 9px 18px)!important;border-left:5px solid #5c9eae!important;border-right:5px solid #5c9eae!important;box-shadow:inset 5px 0 rgba(255,255,255,.22),inset -5px 0 rgba(255,255,255,.22)}\n#space.lr-space-city-shell .sc-road{z-index:1;background:repeating-linear-gradient(90deg,#e9d9b6 0 18px,#e4d0a7 18px 20px)!important;border-color:#b9a47e!important;box-shadow:inset 0 4px #f5e9cb,inset 0 -4px #d1bd96}\n#space.lr-space-city-shell .sc-road-b{background:repeating-linear-gradient(0deg,#e9d9b6 0 18px,#e4d0a7 18px 20px)!important}\n#space.lr-space-city-shell .sc-map-decor{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden}\n#space.lr-space-city-shell .sc-map-decoration{position:absolute;display:block;width:42px;height:50px;transform:translate(-50%,-50%);animation:scDecorFloat 4.8s ease-in-out infinite;animation-delay:var(--sc-decor-delay,0s);filter:drop-shadow(2px 3px 0 rgba(63,75,55,.20))}\n#space.lr-space-city-shell .sc-map-decoration img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto}\n#space.lr-space-city-shell .sc-decor-tree{width:45px;height:54px}\n#space.lr-space-city-shell .sc-decor-bench{width:40px;height:46px}\n#space.lr-space-city-shell .sc-decor-flower{width:38px;height:45px}\n#space.lr-space-city-shell .sc-decor-lamp{width:31px;height:48px}\n#space.lr-space-city-shell .sc-map-fx{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;opacity:.7}\n#space.lr-space-city-shell .sc-map-fx:before{content:"";position:absolute;inset:-20%;background-image:radial-gradient(circle,rgba(255,255,255,.55) 0 1px,transparent 2px),radial-gradient(circle,rgba(255,255,255,.32) 0 1px,transparent 2px);background-size:43px 51px,71px 67px;background-position:4px 6px,25px 21px;animation:scAmbientDrift 18s linear infinite}\n#space.lr-space-city-shell .sc-map-fx[data-weather="rain"]:before{background-image:repeating-linear-gradient(105deg,transparent 0 13px,rgba(224,245,249,.48) 14px 15px,transparent 16px 27px);background-size:100% 100%;animation:scRainDrift .8s linear infinite;opacity:.55}\n#space.lr-space-city-shell .sc-map-fx[data-weather="snow"]:before{background-image:radial-gradient(circle,rgba(255,255,255,.9) 0 2px,transparent 3px),radial-gradient(circle,rgba(255,255,255,.7) 0 1px,transparent 2px);background-size:53px 61px,83px 79px;animation:scSnowDrift 8s linear infinite}\n#space.lr-space-city-shell .sc-town-map[data-area="生活街区"]{background-color:#b0c98e!important;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 2px,transparent 2px 16px),linear-gradient(90deg,transparent 0 15%,#ddcba9 15% 22%,transparent 22% 75%,#ddcba9 75% 82%,transparent 82%),linear-gradient(0deg,transparent 0 44%,#ddcba9 44% 51%,transparent 51%),linear-gradient(145deg,#c0d69c,#9cbd88)!important}\n#space.lr-space-city-shell .sc-town-map[data-area="河畔公园"]{background-color:#98c6a0!important;background-image:linear-gradient(90deg,transparent 0 68%,#79b5c4 68% 100%),repeating-linear-gradient(0deg,rgba(255,255,255,.08) 0 2px,transparent 2px 17px),linear-gradient(0deg,transparent 0 38%,#e7d5ad 38% 47%,transparent 47%),linear-gradient(145deg,#b6d39a,#83b78b)!important}\n#space.lr-space-city-shell .sc-town-map[data-area="文创街区"]{background-color:#b6b0c8!important;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 2px,transparent 2px 16px),linear-gradient(90deg,transparent 0 18%,#d9c8b3 18% 25%,transparent 25% 75%,#d9c8b3 75% 82%,transparent 82%),linear-gradient(0deg,transparent 0 46%,#d9c8b3 46% 54%,transparent 54%),linear-gradient(145deg,#c7bfd2,#a2b9b7)!important}\n#space.lr-space-city-shell .sc-building-art{height:100px!important;filter:drop-shadow(3px 5px 0 rgba(58,73,53,.22))!important}\n#space.lr-space-city-shell .sc-building-art img{width:min(100%,128px)!important;height:100px!important;image-rendering:auto;object-fit:contain}\n#space.lr-space-city-shell .sc-building b{background:#fff3d9;border:2px solid #786c68;box-shadow:3px 3px 0 #ad9a82;border-radius:2px;padding:4px 6px;font-size:9px}\n#space.lr-space-city-shell .sc-building small{color:#617b5c!important;font-size:8px}\n#space.lr-space-city-shell .sc-sprite{width:52px!important;height:84px!important;transform:translate(-50%,-88%)!important;filter:drop-shadow(2px 3px 0 rgba(55,45,55,.24));}\n#space.lr-space-city-shell .sc-room-person{width:54px!important;height:86px!important;transform:translate(-50%,-88%)!important;}\n#space.lr-space-city-shell .sc-sprite-label{top:calc(100% - 2px);font-size:8px;padding:3px 5px;border:2px solid #7b6c74;background:#fff5d8;box-shadow:2px 2px 0 #b4a18a;z-index:2}\n#space.lr-space-city-shell .sc-legacy-character-high{image-rendering:auto;image-rendering:auto;object-fit:contain}\n#space.lr-space-city-shell .sc-character-animated{transform-origin:50% 92%}\n#space.lr-space-city-shell .sc-motion-idle{animation:scCharacterBreathe 2.8s ease-in-out infinite}\n#space.lr-space-city-shell .sc-motion-walk{animation:scCharacterWalk .46s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-run{animation:scCharacterRun .32s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-dance{animation:scCharacterDance .58s steps(2,end) infinite}\n#space.lr-space-city-shell .sc-motion-talk{animation:scCharacterTalk .76s ease-in-out infinite}\n#space.lr-space-city-shell .sc-closet-stage{background:radial-gradient(ellipse at 50% 28%,#fffdf6 0,#f0e3e8 49%,#d9cbdc 100%)!important;border:2px solid #e6d7e7!important}\n#space.lr-space-city-shell .sc-closet-mirror{width:190px!important;height:250px!important;border-radius:96px 96px 14px 14px!important;background:linear-gradient(145deg,#fff8ed,#e9dce8 58%,#c5b2cf)!important}\n#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:218px!important}\n#space.lr-space-city-shell .sc-closet-avatar .sc-legacy-character{width:100%!important;height:100%!important;object-fit:contain}\n#space.lr-space-city-shell .sc-clothes-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}\n#space.lr-space-city-shell .sc-clothes-item{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;min-height:0!important;padding:9px!important;border-radius:13px!important;background:linear-gradient(145deg,#fffdf9,#f7f0f5)!important;gap:6px!important}\n#space.lr-space-city-shell .sc-cloth-thumb{display:grid!important;width:100%!important;height:100px!important;flex:none!important;place-items:center!important;border-radius:10px!important;background:linear-gradient(145deg,#f2eaf2,#fff9f0)!important}\n#space.lr-space-city-shell .sc-cloth-pixel-preview{width:100%!important;height:100%!important;display:grid!important;place-items:center!important;overflow:hidden!important}\n#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;padding:5px;box-sizing:border-box}\n#space.lr-space-city-shell .sc-cloth-name{font:600 11px/1.4 sans-serif!important;text-align:center!important;color:#65566b!important;min-height:30px;display:flex;align-items:center;justify-content:center}\n#space.lr-space-city-shell .sc-cloth-check{position:static!important;display:block;text-align:center;font:9px sans-serif!important;color:#a28ba5!important}\n#space.lr-space-city-shell .sc-clothes-item.active .sc-cloth-check{color:#73537f!important;font-weight:700}\n#space.lr-space-city-shell .sc-lookbook-card>span{width:78px!important;height:96px!important;overflow:hidden!important;background:linear-gradient(145deg,#efe4ef,#fff8ed)!important}\n#space.lr-space-city-shell .sc-lookbook-card .sc-character-animated{width:100%;height:100%}\n#space.lr-space-city-shell .sc-lookbook-card .sc-legacy-character{width:100%;height:100%;object-fit:contain}\n@keyframes scDecorFloat{0%,100%{transform:translate(-50%,-50%) translateY(0)}50%{transform:translate(-50%,-50%) translateY(-2px)}}\n@keyframes scAmbientDrift{from{transform:translateY(-2%)}to{transform:translateY(2%)}}\n@keyframes scRainDrift{from{transform:translateY(-12%)}to{transform:translateY(12%)}}\n@keyframes scSnowDrift{from{transform:translate(-1%,-3%)}to{transform:translate(2%,5%)}}\n@keyframes scCharacterBreathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}\n@keyframes scCharacterWalk{0%,100%{transform:translateY(0)}50%{transform:translateY(-1px)}}\n@keyframes scCharacterRun{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-2px) rotate(-1deg)}}\n@keyframes scCharacterDance{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-2px) rotate(1deg)}}\n@keyframes scCharacterTalk{0%,100%{transform:translateY(0)}50%{transform:translateY(-.5px)}}\n@media(max-width:430px){#space.lr-space-city-shell .sc-town-map{min-height:560px}#space.lr-space-city-shell .sc-sprite{width:48px!important;height:78px!important}#space.lr-space-city-shell .sc-room-person{width:50px!important;height:82px!important}#space.lr-space-city-shell .sc-closet-mirror{width:172px!important;height:230px!important}#space.lr-space-city-shell .sc-closet-avatar{width:136px!important;height:202px!important}#space.lr-space-city-shell .sc-cloth-thumb{height:92px!important}}\n@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-map-decoration,#space.lr-space-city-shell .sc-map-fx:before,#space.lr-space-city-shell .sc-character-animated,#space.lr-space-city-shell .sc-motion-idle,#space.lr-space-city-shell .sc-motion-walk,#space.lr-space-city-shell .sc-motion-run,#space.lr-space-city-shell .sc-motion-dance,#space.lr-space-city-shell .sc-motion-talk{animation:none!important}}\n';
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
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:100%!important;height:91px!important;object-fit:contain!important;image-rendering:auto!important}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{max-width:100%!important;min-height:21px;display:flex;align-items:center;justify-content:center;line-height:1.25;padding:3px 4px!important;font-size:8px!important;white-space:normal}
#space.lr-space-city-shell .sc-building-wrap .sc-building small{font-size:7px!important;line-height:1.1}
#space.lr-space-city-shell .sc-building-delete{z-index:15!important;pointer-events:auto!important}
#space.lr-space-city-shell .sc-sprite{z-index:6!important;width:56px!important;height:84px!important;overflow:visible!important;transform:translate(-50%,-88%)!important}
#space.lr-space-city-shell .sc-room-person{z-index:6!important;width:56px!important;height:84px!important;overflow:visible!important;transform:translate(-50%,-88%)!important}
#space.lr-space-city-shell .sc-character-animated{position:relative!important;display:block!important;width:100%!important;height:100%!important;overflow:visible!important;isolation:isolate}
#space.lr-space-city-shell .sc-legacy-character-frame{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;max-width:none!important;max-height:none!important}
#space.lr-space-city-shell .sc-closet-mirror{width:178px!important;height:258px!important}
#space.lr-space-city-shell .sc-closet-avatar{width:142px!important;height:216px!important;overflow:visible!important}
#space.lr-space-city-shell .sc-profile-preview{height:190px!important;overflow:visible!important}
#space.lr-space-city-shell .sc-cloth-thumb{height:112px!important;width:100%!important;overflow:hidden!important}
#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;padding:2px!important}
#space.lr-space-city-shell .sc-furniture{width:28%!important;min-width:76px!important;max-width:138px!important;height:126px!important;min-height:126px!important;padding:2px!important;border:0!important;background:transparent!important;box-shadow:none!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-end!important;gap:2px!important}
#space.lr-space-city-shell .sc-furniture-art{display:grid!important;place-items:center!important;width:100%!important;height:102px!important;background:transparent!important}
#space.lr-space-city-shell .sc-furniture-art img{width:100%!important;height:102px!important;max-width:none!important;object-fit:contain!important;image-rendering:auto!important;filter:drop-shadow(2px 3px 0 rgba(65,50,58,.20))}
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
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:min(100%,132px)!important;height:94px!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;z-index:12!important;top:-4px!important;right:-3px!important;width:26px!important;height:26px!important;min-width:26px!important;min-height:26px!important;padding:0!important;border:2px solid #fff8e9!important;border-radius:50%!important;background:#ba6c78!important;color:#fff!important;font:700 17px/20px sans-serif!important;box-shadow:2px 2px 0 rgba(79,55,62,.26)!important;pointer-events:auto!important;touch-action:manipulation!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{max-width:100%;}
#space.lr-space-city-shell .sc-sprite{width:60px!important;height:90px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-room-person{width:60px!important;height:90px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-character-animated{overflow:visible!important;line-height:0!important;}
#space.lr-space-city-shell .sc-legacy-character-frame{display:block!important;max-width:none!important;max-height:none!important;object-fit:fill!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,#space.lr-space-city-shell .sc-room-person .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:158px!important;height:237px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated{width:100%!important;height:100%!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview{height:190px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-resident-avatar .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:112px!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{image-rendering:auto!important;}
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
#space.lr-space-city-shell .sc-furniture-art img{width:100%!important;height:100%!important;max-width:100px!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-furniture-label{display:block;background:#fff4dc;border:2px solid #786b70;padding:2px 4px;box-shadow:2px 2px 0 rgba(89,69,65,.25);font:9px 'Avenir Next','Segoe UI',sans-serif;color:#5e4e59;white-space:nowrap;}
/* Store interiors use unique pixel-art backdrops generated per shop; hide legacy shared room layers. */
#space.lr-space-city-shell .sc-room{background-repeat:no-repeat!important;background-size:100% 100%!important;background-position:center!important;image-rendering:auto!important;border:4px solid #5d5363!important;box-shadow:inset 0 0 0 4px rgba(255,245,220,.48),0 8px 22px rgba(63,53,64,.14)!important;}
#space.lr-space-city-shell .sc-room:before,#space.lr-space-city-shell .sc-room:after,#space.lr-space-city-shell .sc-room-window,#space.lr-space-city-shell .sc-room-door{display:none!important;}
#space.lr-space-city-shell .sc-room-furniture{z-index:3!important;}
#space.lr-space-city-shell .sc-furniture{min-width:0!important;min-height:0!important;}
#space.lr-space-city-shell .sc-furniture:focus-visible{outline:3px solid #e3b778;outline-offset:2px;}
#space.lr-space-city-shell .sc-building-delete{font-size:0!important;}
#space.lr-space-city-shell .sc-building-delete:before{content:'×';font:700 20px/22px sans-serif;color:#fff;}
#space.lr-space-city-shell .sc-building-delete{width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important;top:0!important;right:0!important;}
@media(max-width:430px){#space.lr-space-city-shell .sc-building-wrap{width:28%;min-width:70px;min-height:120px}#space.lr-space-city-shell .sc-building-wrap .sc-building{height:120px!important}#space.lr-space-city-shell .sc-building-wrap .sc-building-art{height:83px!important}#space.lr-space-city-shell .sc-building-delete{top:-2px!important;right:-2px!important}#space.lr-space-city-shell .sc-sprite{width:54px!important;height:81px!important}#space.lr-space-city-shell .sc-room-person{width:54px!important;height:81px!important}#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:222px!important}}
@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-map-decoration,#space.lr-space-city-shell .sc-map-fx:before,#space.lr-space-city-shell .sc-character-animated .sc-legacy-character-frame{animation:none!important}}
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
#space.lr-space-city-shell .sc-building-wrap .sc-building-art img{width:100%!important;height:100px!important;max-width:144px!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building b{display:flex!important;align-items:center!important;justify-content:center!important;max-width:100%!important;min-height:24px!important;padding:3px 5px!important;font-size:9px!important;line-height:1.2!important;white-space:normal!important;text-align:center!important;overflow-wrap:anywhere!important;}
#space.lr-space-city-shell .sc-building-wrap .sc-building small{font-size:8px!important;line-height:1.1!important;}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;top:0!important;right:2px!important;z-index:20!important;}
#space.lr-space-city-shell .sc-legacy-character-high{display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:148px!important;height:222px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview{height:222px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{width:100%!important;height:112px!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-furniture-art img{image-rendering:auto!important;object-fit:contain!important;}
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
#space.lr-space-city-shell .sc-legacy-character-high{image-rendering:auto!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-clothing-thumb-image{image-rendering:auto!important;object-fit:contain!important;}
`;
    st.textContent += `
/* SPACE CITY CHARACTER CREATOR V6 · DEMOGRAPHIC BASES / FACIAL VECTOR CUSTOMIZATION / LAYERED WARDROBE */
#space.lr-space-city-shell .sc-character-art{position:relative!important;display:block!important;width:100%!important;height:100%!important;aspect-ratio:420/630;overflow:visible!important;isolation:isolate;transform:rotate(var(--sc-doll-tilt,0deg)) scaleX(var(--sc-body-scale,1));transform-origin:50% 94%;line-height:0!important;}
#space.lr-space-city-shell .sc-avatar-layer{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;image-rendering:auto!important;pointer-events:none!important;user-select:none!important;}
#space.lr-space-city-shell .sc-avatar-hair-back{z-index:0!important;}
#space.lr-space-city-shell .sc-avatar-body{z-index:1!important;}
#space.lr-space-city-shell .sc-avatar-bottom,#space.lr-space-city-shell .sc-avatar-dress{z-index:2!important;}
#space.lr-space-city-shell .sc-avatar-top{z-index:3!important;}
#space.lr-space-city-shell .sc-avatar-outer{z-index:4!important;}
#space.lr-space-city-shell .sc-avatar-shoes{z-index:5!important;}
#space.lr-space-city-shell .sc-avatar-hair-front{z-index:5!important;}
#space.lr-space-city-shell .sc-avatar-accessory{z-index:7!important;}
#space.lr-space-city-shell .sc-avatar-face{z-index:6!important;}
#space.lr-space-city-shell .sc-avatar-bottom,#space.lr-space-city-shell .sc-avatar-top,#space.lr-space-city-shell .sc-avatar-outer,#space.lr-space-city-shell .sc-avatar-shoes,#space.lr-space-city-shell .sc-avatar-accessory{transform:scale(var(--sc-clothes-scale-x,1),var(--sc-clothes-scale-y,1))!important;transform-origin:50% 0!important;}
#space.lr-space-city-shell .sc-character-art{transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;}
#space.lr-space-city-shell .sc-face-range{width:100%!important;accent-color:#a78bb0!important;margin:7px 0 2px!important;}
#space.lr-space-city-shell .sc-face-range-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;}
#space.lr-space-city-shell .sc-face-range-grid .sc-face-feature{min-width:0;padding:8px;border:1px solid #e5d8e7;border-radius:9px;background:#fffdfa;}
@media(max-width:370px){#space.lr-space-city-shell .sc-face-range-grid{grid-template-columns:1fr;}}
#space.lr-space-city-shell .sc-face-body-summary p{margin:5px 0 2px!important;color:#725c7b!important;font-weight:700!important;}
#space.lr-space-city-shell .sc-face-body-summary small{display:block;color:#9a899e!important;line-height:1.6!important;}
#space.lr-space-city-shell .sc-character-animated{position:relative!important;display:block!important;width:100%!important;height:100%!important;overflow:visible!important;line-height:0!important;isolation:isolate;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{width:48px!important;height:122px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-art,#space.lr-space-city-shell .sc-room-person .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:210px!important;height:388px!important;max-width:90%!important;border-radius:118px 118px 16px 16px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:154px!important;height:374px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-profile-preview{width:132px!important;height:340px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:138px!important;min-height:138px!important;width:100%!important;display:grid!important;place-items:center!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{display:block!important;position:relative!important;width:58px!important;height:132px!important;margin:0 auto!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:176px!important;}
#space.lr-space-city-shell .sc-cloth-name{font-size:11px!important;line-height:1.45!important;}
#space.lr-space-city-shell .sc-closet-stage{padding-bottom:18px!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-avatar-layer,#space.lr-space-city-shell .sc-profile-preview .sc-avatar-layer{image-rendering:auto!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-mirror{width:194px!important;height:350px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:140px!important;height:338px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:124px!important;min-height:124px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{height:118px!important;width:52px!important;}
 #space.lr-space-city-shell .sc-clothes-item{min-height:160px!important;}
 #space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{width:44px!important;height:112px!important;}
}
`;
    st.textContent += `\n
/* LOVE RECORD · wardrobe atelier V10: keep the live face preview beside the controls */
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{
  position:sticky!important;top:0!important;z-index:55!important;
  display:grid!important;grid-template-columns:116px minmax(0,1fr)!important;
  grid-template-rows:auto 1fr!important;column-gap:12px!important;align-items:center!important;
  padding:8px 10px!important;margin:0 0 11px!important;
  border-radius:14px!important;border:1px solid rgba(202,181,207,.9)!important;
  background:rgba(250,246,250,.97)!important;
  box-shadow:0 8px 24px rgba(75,55,82,.12)!important;
  backdrop-filter:blur(18px)!important;-webkit-backdrop-filter:blur(18px)!important;
}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage-top{grid-column:1/-1!important;margin-bottom:6px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{
  grid-column:1!important;grid-row:2!important;width:104px!important;height:146px!important;
  max-width:none!important;margin:0!important;border-width:5px!important;border-radius:56px 56px 9px 9px!important;
  overflow:hidden!important;box-shadow:inset 0 0 0 1px #a78fab,0 3px 0 #b49bb6!important;
}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{
  width:88px!important;height:138px!important;overflow:hidden!important;filter:none!important;
}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption{
  grid-column:2!important;grid-row:2!important;align-self:center!important;
  display:flex!important;flex-direction:column!important;align-items:flex-start!important;
  justify-content:center!important;gap:4px!important;border:0!important;padding:0!important;
}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption small{font-size:9px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption b{font-size:13px!important;line-height:1.45!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-star{font-size:16px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-section:first-of-type{scroll-margin-top:180px;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid{scroll-margin-top:190px;}
#space.lr-space-city-shell .sc-sheet{scroll-padding-top:8px;overscroll-behavior:contain;}

/* Item cards show a larger, smooth, complete try-on preview rather than tiny pixelated dolls. */
#space.lr-space-city-shell .sc-cloth-thumb{height:148px!important;min-height:148px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:76px!important;height:142px!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-avatar-layer{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{transform:scale(.98,1)!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:190px!important;}
#space.lr-space-city-shell .sc-cloth-thumb .sc-cloth-model-preview img{image-rendering:auto!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{grid-template-columns:100px minmax(0,1fr)!important;column-gap:9px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{width:94px!important;height:138px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:80px!important;height:130px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:136px!important;min-height:136px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:68px!important;height:132px!important;}
 #space.lr-space-city-shell .sc-clothes-item{min-height:178px!important;}
}
\n`;
    st.textContent += `\n

#space.lr-space-city-shell .sc-color-reset{margin-left:6px;padding:3px 7px;border:1px solid #d7c7d9;border-radius:999px;background:#fbf5fb;color:#836f88;font-size:10px;white-space:nowrap;}
/* SPACE CITY V10 · close-up, live face preview stays visible while editing */
#space.lr-space-city-shell .sc-face-range-groups{display:grid;gap:13px;}
#space.lr-space-city-shell .sc-face-range-section{min-width:0;}
#space.lr-space-city-shell .sc-face-range-section h4{margin:2px 1px 7px;color:#8b7192;font-family:Georgia,serif;font-size:11px;font-weight:600;letter-spacing:.12em;}
#space.lr-space-city-shell .sc-face-range-section+.sc-face-range-section{padding-top:10px;border-top:1px solid #e7dce7;}

#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{background:radial-gradient(ellipse at 50% 38%,#fffaf5 0,#eadce9 78%)!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{overflow:hidden!important;position:relative!important;}
/* V17 removes the old 3.65x face-only zoom: the face editor now shows the complete mini character. */
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar .sc-avatar-layer{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid{gap:8px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid .sc-face-feature{padding:8px 9px!important;background:linear-gradient(145deg,#fffdfa,#f7eff7)!important;border:1px solid #e4d6e5!important;border-radius:10px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid .sc-face-feature b{font-size:10px!important;color:#715d78!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range{accent-color:#a783b2!important;}
#space.lr-space-city-shell .sc-clothes-item.active .sc-cloth-name{color:#654e70!important;font-weight:700!important;}


/* V10 polish: the character atelier is a smooth fashion illustration, not pixel art. */
#space.lr-space-city-shell .sc-character-art,
#space.lr-space-city-shell .sc-avatar-layer,
#space.lr-space-city-shell .sc-cloth-model-preview,
#space.lr-space-city-shell .sc-cloth-model-preview img,
#space.lr-space-city-shell .sc-closet-avatar img,
#space.lr-space-city-shell .sc-profile-preview img{
  image-rendering:auto!important;shape-rendering:geometricPrecision!important;
  -webkit-font-smoothing:antialiased!important;
}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated{
  width:100%!important;height:100%!important;overflow:visible!important;
}
#space.lr-space-city-shell .sc-cloth-model-preview{overflow:visible!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{transform:none!important;}
\n`;

    st.textContent += `
/* SPACE CITY V12 · REFERENCE ROOM ILLUSTRATION / SVG PATH-ONLY ENVIRONMENT */
#space.lr-space-city-shell{background:#f9f0df!important;color:#5c4c4e!important;font-family:Georgia,'Noto Serif SC',serif!important;}
#space.lr-space-city-shell .sc-root{max-width:980px!important;background:transparent!important;padding:12px 12px 108px!important;}
#space.lr-space-city-shell .sc-town-map{border:0!important;border-radius:15px!important;background-color:#d9e3c6!important;background-repeat:no-repeat!important;background-position:center!important;background-size:100% 100%!important;image-rendering:auto!important;box-shadow:0 12px 28px rgba(76,83,58,.16)!important;}
#space.lr-space-city-shell .sc-town-map:before{display:none!important;}
#space.lr-space-city-shell .sc-map-river,#space.lr-space-city-shell .sc-road{display:none!important;}
#space.lr-space-city-shell .sc-map-decoration img{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building-wrap{filter:drop-shadow(0 4px 2px rgba(76,58,52,.15))!important;}
#space.lr-space-city-shell .sc-building{border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;}
#space.lr-space-city-shell .sc-building-art{height:102px!important;display:grid!important;place-items:end center!important;background:transparent!important;}
#space.lr-space-city-shell .sc-building-vector-art{width:min(100%,148px)!important;height:100px!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building b{border:0!important;background:rgba(255,249,235,.82)!important;border-radius:12px!important;padding:4px 8px!important;color:#5b4b4b!important;font:600 10px/1.3 Georgia,'Noto Serif SC',serif!important;box-shadow:0 2px 8px rgba(70,57,48,.08)!important;}
#space.lr-space-city-shell .sc-building small{color:#8e7a70!important;font:9px/1.3 Georgia,serif!important;}
#space.lr-space-city-shell .sc-sprite{image-rendering:auto!important;filter:drop-shadow(0 3px 3px rgba(53,43,45,.2))!important;}
#space.lr-space-city-shell .sc-sprite-label{border:0!important;border-radius:10px!important;background:rgba(255,250,240,.9)!important;color:#5a4c4c!important;font:9px/1.3 Georgia,serif!important;padding:3px 7px!important;}
#space.lr-space-city-shell .sc-room{position:relative!important;width:100%!important;height:auto!important;min-height:0!important;aspect-ratio:800/560!important;max-height:none!important;border:0!important;border-radius:12px!important;overflow:hidden!important;background-color:#f8ead1!important;background-size:100% 100%!important;background-position:center!important;background-repeat:no-repeat!important;image-rendering:auto!important;box-shadow:0 13px 34px rgba(83,62,54,.18)!important;}
#space.lr-space-city-shell .sc-room:before,#space.lr-space-city-shell .sc-room:after,#space.lr-space-city-shell .sc-room-window,#space.lr-space-city-shell .sc-room-door{display:none!important;}
#space.lr-space-city-shell .sc-room-furniture,#space.lr-space-city-shell .sc-room-residents{position:absolute!important;inset:0!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-furniture{position:absolute!important;transform:translate(-50%,-50%)!important;width:28%!important;max-width:190px!important;min-width:72px!important;height:22%!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;display:flex!important;align-items:center!important;justify-content:center!important;pointer-events:auto!important;}
#space.lr-space-city-shell .sc-furniture-art{display:block!important;width:100%!important;height:100%!important;filter:drop-shadow(0 3px 2px rgba(65,48,43,.18))!important;}
#space.lr-space-city-shell .sc-furniture-vector-art{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-furniture-label{position:absolute!important;left:50%!important;bottom:-3px!important;transform:translateX(-50%)!important;display:block!important;max-width:100%!important;overflow:hidden!important;text-overflow:ellipsis!important;background:rgba(255,247,230,.88)!important;border:1px solid rgba(147,115,99,.3)!important;border-radius:10px!important;box-shadow:none!important;color:#6f5551!important;padding:2px 6px!important;font:8px/1.25 Georgia,'Noto Serif SC',serif!important;white-space:nowrap!important;opacity:.86!important;}
#space.lr-space-city-shell .sc-furniture:active .sc-furniture-label{opacity:1!important;background:#fff1ce!important;}
#space.lr-space-city-shell .sc-room-person{width:8%!important;height:28%!important;filter:drop-shadow(0 3px 2px rgba(60,45,45,.2))!important;}
#space.lr-space-city-shell .sc-map-help{font:11px/1.5 Georgia,'Noto Serif SC',serif!important;color:#907d70!important;}
#space.lr-space-city-shell .sc-panel,#space.lr-space-city-shell .sc-control-panel{border:1px solid rgba(169,139,117,.35)!important;border-radius:14px!important;background:rgba(255,250,240,.86)!important;box-shadow:0 7px 22px rgba(87,65,54,.08)!important;}
#space.lr-space-city-shell .sc-btn,#space.lr-space-city-shell .sc-tabs button,#space.lr-space-city-shell .sc-back{border:1px solid rgba(153,122,108,.38)!important;border-radius:999px!important;box-shadow:none!important;background:#fff8ec!important;color:#735b55!important;}
#space.lr-space-city-shell .sc-primary,#space.lr-space-city-shell .sc-tabs button.active{background:#9b706d!important;color:#fff8ef!important;border-color:#805a58!important;}
#space.lr-space-city-shell .sc-header h1,#space.lr-space-city-shell .sc-world-title b,#space.lr-space-city-shell .sc-view-head h2{color:#604c4d!important;font-family:Georgia,'Noto Serif SC',serif!important;}
#space.lr-space-city-shell .sc-kicker,.sc-panel-head small,.sc-view-head small{color:#a78d7e!important;letter-spacing:.22em!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-root{padding-left:8px!important;padding-right:8px!important;}
 #space.lr-space-city-shell .sc-town-map{border-radius:10px!important;}
 #space.lr-space-city-shell .sc-building-vector-art{height:88px!important;}
 #space.lr-space-city-shell .sc-furniture{width:30%!important;height:21%!important;}
 #space.lr-space-city-shell .sc-furniture-label{font-size:7px!important;padding:2px 5px!important;}
 #space.lr-space-city-shell .sc-room{aspect-ratio:800/560!important;}
}
`;
    st.textContent += `
/* SPACE CITY V13.1 · GENDER-SPECIFIC ATELIER / COMPACT FULL-BODY FITTING */
#space.lr-space-city-shell .sc-closet-stage{padding:9px 10px 8px!important;margin:2px 0 10px!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:132px!important;height:210px!important;max-width:72%!important;margin:8px auto 6px!important;border-radius:72px 72px 12px 12px!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:76px!important;height:192px!important;max-width:100%!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-live{font-size:7px!important;letter-spacing:.65px!important;white-space:nowrap!important;}
#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:148px!important;padding:7px!important;gap:4px!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:108px!important;min-height:108px!important;width:100%!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:46px!important;height:106px!important;max-width:100%!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-name{font-size:10px!important;min-height:24px!important;}
#space.lr-space-city-shell .sc-cloth-check{font-size:8px!important;}
#space.lr-space-city-shell .sc-closet-stage-top{gap:5px!important;}
#space.lr-space-city-shell .sc-closet-content:not([data-active-slot="face"]) .sc-closet-mirror{box-shadow:inset 0 0 0 2px #a78fab,0 3px 0 #b49bb6,0 7px 12px rgba(79,58,84,.10)!important;}
#space.lr-space-city-shell .sc-closet-content:not([data-active-slot="face"]) .sc-closet-plinth{height:5px!important;bottom:2px!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-mirror{width:122px!important;height:196px!important;max-width:72%!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:70px!important;height:178px!important;}
 #space.lr-space-city-shell .sc-clothes-item{min-height:140px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:98px!important;min-height:98px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:42px!important;height:96px!important;}
}

`;
    st.textContent += `
/* SPACE CITY V15 · MINI CHIBI ATELIER — vector-only, no raster sprite sheets */
#space.lr-space-city-shell .sc-character-art{
  width:100%!important;height:100%!important;aspect-ratio:420/630!important;
  display:block!important;position:relative!important;overflow:visible!important;
  transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;
  transform-origin:50% 94%!important;line-height:0!important;
}
#space.lr-space-city-shell .sc-avatar-layer{
  position:absolute!important;inset:0!important;width:100%!important;height:100%!important;
  max-width:none!important;max-height:none!important;object-fit:contain!important;
  image-rendering:auto!important;pointer-events:none!important;
}
#space.lr-space-city-shell .sc-closet-stage{padding:10px 12px 9px!important;min-height:0!important;}
#space.lr-space-city-shell .sc-closet-mirror{
  width:150px!important;height:176px!important;max-width:70%!important;
  margin:8px auto 7px!important;border-radius:78px 78px 18px 18px!important;
  display:grid!important;place-items:center!important;overflow:visible!important;
}
#space.lr-space-city-shell .sc-closet-avatar{
  width:86px!important;height:106px!important;max-width:100%!important;
  display:grid!important;place-items:center!important;overflow:visible!important;
}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-avatar-layer{object-fit:contain!important;}
#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important;}
#space.lr-space-city-shell .sc-clothes-item{min-width:0!important;min-height:132px!important;padding:8px!important;gap:5px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:92px!important;min-height:92px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:60px!important;height:74px!important;max-width:100%!important;display:block!important;margin:auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-avatar-layer{object-fit:contain!important;}
#space.lr-space-city-shell .sc-cloth-name{font-size:10px!important;line-height:1.35!important;min-height:24px!important;}
#space.lr-space-city-shell .sc-cloth-check{font-size:8px!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-art,
#space.lr-space-city-shell .sc-room-person .sc-character-art{aspect-ratio:420/630!important;}
#space.lr-space-city-shell .sc-sprite .sc-avatar-layer,
#space.lr-space-city-shell .sc-room-person .sc-avatar-layer{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{width:46px!important;height:57px!important;filter:drop-shadow(0 2px 2px rgba(55,42,48,.16))!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-mirror{width:142px!important;height:164px!important;max-width:68%!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:70px!important;height:118px!important;}
 #space.lr-space-city-shell .sc-clothes-grid{gap:8px!important;}
 #space.lr-space-city-shell .sc-clothes-item{min-height:126px!important;padding:7px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:86px!important;min-height:86px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:56px!important;height:69px!important;}
}
`;

    st.textContent += `
/* SPACE CITY V17 · compact face editor + consistent full-body chibi preview */
#space.lr-space-city-shell .sc-character-art{aspect-ratio:420/630!important;width:100%!important;height:100%!important;transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;transform-origin:50% 94%!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-avatar-layer{width:100%!important;height:100%!important;inset:0!important;object-fit:contain!important;max-width:none!important;max-height:none!important;}
#space.lr-space-city-shell .sc-profile-preview{width:108px!important;height:162px!important;max-width:100%!important;margin:4px auto 12px!important;overflow:hidden!important;display:grid!important;place-items:center!important;border-radius:14px!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-animated,#space.lr-space-city-shell .sc-profile-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-stage{padding:8px 10px 8px!important;min-height:0!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:136px!important;height:190px!important;max-width:76%!important;margin:7px auto!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:90px!important;height:135px!important;max-width:100%!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:100px!important;min-height:100px!important;overflow:hidden!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:60px!important;height:90px!important;max-width:100%!important;overflow:hidden!important;margin:0 auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:126px!important;padding:7px!important;gap:5px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{width:42px!important;height:63px!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-art,#space.lr-space-city-shell .sc-room-person .sc-character-art{aspect-ratio:420/630!important;}
/* Face editor: a small full-body doll stays beside the controls; no zoomed crop. */
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{display:grid!important;grid-template-columns:76px minmax(0,1fr)!important;grid-template-rows:auto 1fr!important;column-gap:9px!important;align-items:center!important;padding:7px 9px!important;margin:0 0 9px!important;position:sticky!important;top:0!important;z-index:55!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage-top{grid-column:1/-1!important;margin-bottom:5px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{grid-column:1!important;grid-row:2!important;width:70px!important;height:105px!important;max-width:none!important;margin:0!important;overflow:hidden!important;border-radius:36px 36px 8px 8px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:64px!important;height:96px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar .sc-character-art{transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;transform-origin:50% 94%!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption{grid-column:2!important;grid-row:2!important;align-self:center!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:4px!important;padding:0!important;border:0!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-feature{min-width:0!important;padding:7px 8px!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-mirror{width:128px!important;height:178px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:84px!important;height:126px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:56px!important;height:84px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:94px!important;min-height:94px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{grid-template-columns:70px minmax(0,1fr)!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{width:64px!important;height:98px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:58px!important;height:88px!important;}
}

`;

    st.textContent += `
/* SPACE CITY V18 legacy sizing; superseded by CHIBI ATELIER V31. */
#space.lr-space-city-shell .sc-character-art{width:100%!important;height:100%!important;aspect-ratio:420/630!important;overflow:hidden!important;transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;transform-origin:50% 94%!important;}
#space.lr-space-city-shell .sc-avatar-layer{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;object-position:center bottom!important;transform:none!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-character-animated{display:block!important;width:100%!important;height:100%!important;line-height:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-sprite{width:29px!important;height:44px!important;overflow:hidden!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-room-person{width:31px!important;height:47px!important;overflow:hidden!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-closet-stage{padding:9px 10px!important;min-height:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:126px!important;height:176px!important;max-width:74%!important;margin:7px auto 6px!important;overflow:hidden!important;border-radius:64px 64px 10px 10px!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:82px!important;height:123px!important;max-width:100%!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-profile-preview{width:74px!important;height:111px!important;max-width:100%!important;overflow:hidden!important;margin:4px auto 10px!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-animated,#space.lr-space-city-shell .sc-profile-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-clothes-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
#space.lr-space-city-shell .sc-clothes-item{min-height:0!important;padding:7px!important;gap:4px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:88px!important;min-height:88px!important;overflow:hidden!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:42px!important;height:63px!important;max-width:100%!important;overflow:hidden!important;margin:0 auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-name{min-height:26px!important;font-size:10px!important;line-height:1.35!important;}
#space.lr-space-city-shell .sc-cloth-check{font-size:8px!important;}
#space.lr-space-city-shell .sc-town-map{background-repeat:no-repeat!important;background-position:center!important;background-size:100% 100%!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building-vector-art,#space.lr-space-city-shell .sc-furniture-vector-art,#space.lr-space-city-shell .sc-map-decoration img{image-rendering:auto!important;shape-rendering:geometricPrecision!important;}
#space.lr-space-city-shell .sc-building-vector-art{width:min(100%,148px)!important;height:100px!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-furniture-vector-art{width:100%!important;height:100%!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-furniture{background:transparent!important;border:0!important;box-shadow:none!important;}
#space.lr-space-city-shell .sc-furniture-label{border:0!important;box-shadow:none!important;border-radius:2px!important;background:rgba(255,247,226,.88)!important;}
#space.lr-space-city-shell .sc-room{background-size:100% 100%!important;background-repeat:no-repeat!important;background-position:center!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{display:grid!important;grid-template-columns:64px minmax(0,1fr)!important;grid-template-rows:auto 1fr!important;align-items:center!important;gap:7px!important;position:sticky!important;top:0!important;z-index:55!important;padding:6px 8px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage-top{grid-column:1/-1!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{grid-column:1!important;grid-row:2!important;width:58px!important;height:88px!important;max-width:none!important;margin:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:52px!important;height:78px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption{grid-column:2!important;grid-row:2!important;align-self:center!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:3px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-feature{min-width:0!important;padding:6px 7px!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-closet-mirror{width:116px!important;height:164px!important;max-width:72%!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:76px!important;height:114px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:82px!important;min-height:82px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:38px!important;height:57px!important;}
 #space.lr-space-city-shell .sc-sprite{width:27px!important;height:41px!important;}
 #space.lr-space-city-shell .sc-room-person{width:28px!important;height:43px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{width:54px!important;height:82px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:48px!important;height:72px!important;}
}
`;


    st.textContent += `
/* SPACE CITY V19 legacy style; superseded by CHIBI ATELIER V31. */
#space.lr-space-city-shell .sc-character-art{display:block!important;width:100%!important;height:100%!important;aspect-ratio:420/630!important;overflow:hidden!important;transform:rotate(var(--sc-doll-tilt,0deg)) scale(var(--sc-body-scale,1),var(--sc-body-scale-y,1))!important;transform-origin:50% 96%!important;}
#space.lr-space-city-shell .sc-avatar-layer{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;object-position:center center!important;transform:none!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-character-animated{position:relative!important;display:block!important;width:100%!important;height:100%!important;line-height:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-sprite{width:30px!important;height:45px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-room-person{width:31px!important;height:47px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-resident-avatar{width:42px!important;height:63px!important;overflow:hidden!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-resident-avatar .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-profile-preview{width:76px!important;height:114px!important;max-width:76px!important;overflow:hidden!important;display:grid!important;place-items:center!important;margin:5px auto 10px!important;background:#f5edf3!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-animated{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-stage{padding:9px 10px!important;min-height:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:128px!important;height:178px!important;max-width:76%!important;margin:7px auto 6px!important;overflow:hidden!important;border-radius:60px 60px 10px 10px!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:84px!important;height:126px!important;max-width:100%!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage{display:grid!important;grid-template-columns:68px minmax(0,1fr)!important;grid-template-rows:auto 1fr!important;align-items:center!important;gap:7px!important;position:sticky!important;top:0!important;z-index:55!important;padding:6px 8px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-stage-top{grid-column:1/-1!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{grid-column:1!important;grid-row:2!important;width:64px!important;height:96px!important;max-width:none!important;margin:0!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:56px!important;height:84px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-caption{grid-column:2!important;grid-row:2!important;align-self:center!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:3px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-range-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;}
#space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-face-feature{min-width:0!important;padding:6px 7px!important;}
#space.lr-space-city-shell .sc-clothes-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
#space.lr-space-city-shell .sc-clothes-item{display:flex!important;flex-direction:column!important;align-items:stretch!important;min-height:0!important;padding:7px!important;gap:4px!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-thumb{width:100%!important;height:88px!important;min-height:88px!important;overflow:hidden!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:42px!important;height:63px!important;max-width:100%!important;overflow:hidden!important;margin:0 auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-name{min-height:26px!important;font-size:10px!important;line-height:1.35!important;}
/* The city, weather, paths, rooms, buildings and furniture are one cohesive SVG path illustration. */
#space.lr-space-city-shell .sc-town-map{background-repeat:no-repeat!important;background-position:center!important;background-size:100% 100%!important;background-color:#d9e2c5!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-town-map .sc-map-river,#space.lr-space-city-shell .sc-town-map .sc-road{display:none!important;}
#space.lr-space-city-shell .sc-map-fx{display:none!important;}
#space.lr-space-city-shell .sc-map-decoration{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-building-art img,#space.lr-space-city-shell .sc-building-vector-art,#space.lr-space-city-shell .sc-furniture-art img,#space.lr-space-city-shell .sc-furniture-vector-art{image-rendering:auto!important;shape-rendering:geometricPrecision!important;}
#space.lr-space-city-shell .sc-furniture{background:transparent!important;border:0!important;box-shadow:none!important;}
#space.lr-space-city-shell .sc-furniture-art{background:transparent!important;border:0!important;box-shadow:none!important;}
#space.lr-space-city-shell .sc-furniture-label{border:0!important;box-shadow:none!important;border-radius:2px!important;}
#space.lr-space-city-shell .sc-room{background-repeat:no-repeat!important;background-position:center!important;background-size:100% 100%!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-room:before,#space.lr-space-city-shell .sc-room:after{display:none!important;content:none!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-sprite{width:28px!important;height:42px!important;}
 #space.lr-space-city-shell .sc-room-person{width:29px!important;height:44px!important;}
 #space.lr-space-city-shell .sc-profile-preview{width:70px!important;height:105px!important;max-width:70px!important;}
 #space.lr-space-city-shell .sc-closet-mirror{width:120px!important;height:168px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:78px!important;height:117px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:82px!important;min-height:82px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:38px!important;height:57px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-mirror{width:60px!important;height:90px!important;}
 #space.lr-space-city-shell .sc-closet-content[data-active-slot="face"] .sc-closet-avatar{width:52px!important;height:78px!important;}
}
@media(prefers-reduced-motion:reduce){#space.lr-space-city-shell .sc-character-animated{animation:none!important;}}

/* SPACE CITY · CHIBI PEOPLE / FASHION ATELIER RESET 3.1 */
#space.lr-space-city-shell .sc-character-atelier{padding:0 0 14px!important;color:#504858!important;font-family:'Avenir Next','Segoe UI',system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage{position:sticky!important;top:0!important;z-index:30!important;display:grid!important;grid-template-columns:126px minmax(0,1fr)!important;grid-template-rows:auto 1fr!important;gap:7px 14px!important;align-items:center!important;min-height:160px!important;margin:0 -1px 12px!important;padding:10px 12px!important;overflow:visible!important;border:2px solid #8b788a!important;border-radius:3px!important;background:#e6dfcf!important;box-shadow:0 4px 0 #c9c0ae!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage:before{content:""!important;position:absolute!important;inset:0!important;pointer-events:none!important;background:linear-gradient(90deg,transparent 0 49%,rgba(255,255,255,.2) 49% 51%,transparent 51%)!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage-top{grid-column:1/-1!important;position:relative!important;z-index:2!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:0 2px 6px!important;border-bottom:1px solid #c8bdad!important;font-size:8px!important;letter-spacing:1.25px!important;color:#706377!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-live{font-size:7px!important;letter-spacing:.55px!important;color:#647b6a!important;white-space:nowrap!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-mirror{grid-column:1!important;grid-row:2!important;position:relative!important;width:112px!important;height:126px!important;max-width:none!important;margin:0 auto!important;display:flex!important;align-items:center!important;justify-content:center!important;overflow:hidden!important;border:2px solid #8d7889!important;border-radius:2px!important;background:#f4eedf!important;box-shadow:inset 0 0 0 4px #ded4c8,3px 3px 0 #c8b9b2!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-mirror-glow{display:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-avatar{position:relative!important;z-index:2!important;width:80px!important;height:120px!important;max-width:none!important;display:grid!important;place-items:center!important;overflow:visible!important;filter:drop-shadow(2px 2px 0 rgba(73,62,67,.2))!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-plinth{position:absolute!important;bottom:3px!important;left:50%!important;transform:translateX(-50%)!important;width:55px!important;height:4px!important;border-radius:0!important;background:#c3b49d!important;filter:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption{grid-column:2!important;grid-row:2!important;align-self:center!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:8px 0!important;border:0!important;border-left:1px solid #c9bdab!important;padding-left:13px!important;color:#605567!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption small{font:9px 'Avenir Next','Segoe UI',sans-serif!important;letter-spacing:1px!important;color:#8c7d8b!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption b{display:block!important;margin-top:7px!important;font:700 13px/1.4 ui-monospace,monospace!important;color:#55485c!important;overflow-wrap:anywhere!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-star{font-size:20px!important;color:#9b8299!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section{margin:11px 0!important;padding:11px 10px!important;border:1px solid #d7cbbc!important;border-radius:3px!important;background:#faf6eb!important;box-shadow:2px 2px 0 #e5dccd!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head{align-items:center!important;margin-bottom:9px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head small{font-size:8px!important;letter-spacing:1.4px!important;color:#9b8794!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head h3{font:700 15px ui-monospace,monospace!important;color:#5d4f63!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head>span{font:9px 'Avenir Next','Segoe UI',sans-serif!important;color:#93858d!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories{display:flex!important;gap:5px!important;overflow-x:auto!important;padding:2px 1px 9px!important;scrollbar-width:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button{min-width:59px!important;height:62px!important;padding:6px 7px!important;gap:4px!important;border:1px solid #d9cfc0!important;border-radius:2px!important;background:#f5f0e5!important;color:#807383!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button i{font-style:normal!important;font-size:17px!important;color:#9a8798!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button span{font:9px ui-monospace,monospace!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button.active{border:2px solid #8c738b!important;background:#e9dfeb!important;color:#5e4c67!important;box-shadow:2px 2px 0 #cbbcca!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-picked{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin:4px 1px 9px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-picked b{font:700 10px ui-monospace,monospace!important;color:#695a6d!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-picked span{font:9px 'Avenir Next','Segoe UI',sans-serif!important;color:#a09397!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-item{position:relative!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:5px!important;min-width:0!important;min-height:0!important;padding:7px!important;overflow:hidden!important;border:1px solid #d9cfc4!important;border-radius:2px!important;background:#fffdf5!important;box-shadow:2px 2px 0 #e4dbd0!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-item.active{border:2px solid #8b748d!important;padding:6px!important;background:#f0e7f0!important;box-shadow:2px 2px 0 #c7b8c9!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-thumb{width:100%!important;height:104px!important;min-height:104px!important;display:grid!important;place-items:center!important;overflow:hidden!important;border:1px solid #e1d9cf!important;border-radius:1px!important;background:#f2eee3!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview{display:block!important;position:relative!important;width:66px!important;height:99px!important;max-width:100%!important;margin:0 auto!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview .sc-character-animated,#space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview .sc-character-art{display:block!important;position:relative!important;width:100%!important;height:100%!important;overflow:visible!important;aspect-ratio:2/3!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-name{display:block!important;min-height:26px!important;padding:3px 2px 0!important;font:700 10px/1.45 ui-monospace,monospace!important;color:#625568!important;text-align:center!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-check{position:static!important;display:block!important;min-height:16px!important;margin-top:1px!important;font:9px 'Avenir Next','Segoe UI',sans-serif!important;color:#988995!important;text-align:center!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-item.active .sc-cloth-check{color:#715a7a!important;font-weight:700!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-color-section{padding-bottom:14px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-color-row{display:flex!important;flex-wrap:wrap!important;gap:9px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-color-swatch{width:27px!important;height:27px!important;border:2px solid #faf6eb!important;border-radius:1px!important;box-shadow:0 0 0 1px #cfc5bd!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-color-swatch.active{outline:2px solid #8d718f!important;outline-offset:2px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-editor{display:grid!important;gap:10px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature{padding:9px!important;border:1px solid #ded4c8!important;border-radius:2px!important;background:#fffdf6!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature>b{font:700 10px ui-monospace,monospace!important;color:#695970!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature button{border:1px solid #d9cfc4!important;border-radius:2px!important;background:#f6f1e7!important;color:#766878!important;padding:6px 8px!important;font:9px ui-monospace,monospace!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature button.active{border-color:#8b748d!important;background:#e9dfea!important;color:#5d4b64!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-range-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-range-grid .sc-face-feature{min-width:0!important;padding:8px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-range{width:100%!important;margin:7px 0 0!important;accent-color:#8c738e!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-actions button,#space.lr-space-city-shell .sc-character-atelier .sc-closet-done{border-radius:2px!important;font:10px ui-monospace,monospace!important;box-shadow:2px 2px 0 #d2c8bb!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-actions .sc-primary,#space.lr-space-city-shell .sc-character-atelier .sc-closet-done{background:#8b758d!important;border-color:#66566d!important;color:#fff!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-character-art{position:relative!important;display:block!important;width:100%!important;height:100%!important;aspect-ratio:2/3!important;overflow:visible!important;isolation:isolate!important;image-rendering:auto!important;shape-rendering:geometricPrecision!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-layer{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;image-rendering:auto!important;pointer-events:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-hair-back{z-index:0!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-body{z-index:1!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-face{z-index:2!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-bottom,#space.lr-space-city-shell .sc-character-atelier .sc-avatar-dress{z-index:3!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-top{z-index:4!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-outer{z-index:5!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-shoes{z-index:6!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-hair-front{z-index:7!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-accessory{z-index:8!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-lookbook-card{border:1px solid #d9cfc4!important;border-radius:2px!important;background:#fffdf5!important;color:#6c5d70!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-lookbook-card>span{border-radius:1px!important;background:#eee8dc!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-empty{border-radius:2px!important;background:#fffdf5!important;}
#space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-stage{grid-template-columns:88px minmax(0,1fr)!important;min-height:120px!important;padding:7px 9px!important;}
#space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-mirror{width:77px!important;height:92px!important;}
#space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-avatar{width:58px!important;height:87px!important;}
#space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-caption{padding-left:9px!important;}
#space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-section{scroll-margin-top:130px!important;}
@media(max-width:390px){
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-stage{grid-template-columns:105px minmax(0,1fr)!important;gap:6px 9px!important;min-height:150px!important;padding:8px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-mirror{width:96px!important;height:118px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-avatar{width:73px!important;height:109px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-caption{padding-left:9px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-cloth-thumb{height:96px!important;min-height:96px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview{width:62px!important;height:93px!important;}
 #space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-stage{grid-template-columns:78px minmax(0,1fr)!important;min-height:113px!important;}
 #space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-mirror{width:68px!important;height:82px!important;}
 #space.lr-space-city-shell .sc-character-atelier[data-active-slot="face"] .sc-closet-avatar{width:54px!important;height:81px!important;}
}
`;

    st.textContent += `
/* SPACE CITY V21 · shared hair order + clearer map-scale faces */
#space.lr-space-city-shell .sc-character-art{overflow:visible!important;}
#space.lr-space-city-shell .sc-avatar-layer{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;object-position:center center!important;max-width:none!important;max-height:none!important;transform:none!important;}
#space.lr-space-city-shell .sc-avatar-hair-back{z-index:0!important;}
#space.lr-space-city-shell .sc-avatar-body{z-index:1!important;}
#space.lr-space-city-shell .sc-avatar-face{z-index:2!important;}
#space.lr-space-city-shell .sc-avatar-bottom,#space.lr-space-city-shell .sc-avatar-dress{z-index:3!important;}
#space.lr-space-city-shell .sc-avatar-top{z-index:4!important;}
#space.lr-space-city-shell .sc-avatar-outer{z-index:5!important;}
#space.lr-space-city-shell .sc-avatar-shoes{z-index:6!important;}
#space.lr-space-city-shell .sc-avatar-hair-front{z-index:7!important;}
#space.lr-space-city-shell .sc-avatar-accessory{z-index:8!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{
  width:38px!important;height:57px!important;overflow:visible!important;
  image-rendering:auto!important;
}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,
#space.lr-space-city-shell .sc-room-person .sc-character-animated,
#space.lr-space-city-shell .sc-sprite .sc-character-art,
#space.lr-space-city-shell .sc-room-person .sc-character-art{
  display:block!important;width:100%!important;height:100%!important;overflow:visible!important;
}
#space.lr-space-city-shell .sc-sprite .sc-avatar-hair-front,
#space.lr-space-city-shell .sc-room-person .sc-avatar-hair-front{z-index:7!important;}
#space.lr-space-city-shell .sc-sprite .sc-avatar-face,
#space.lr-space-city-shell .sc-room-person .sc-avatar-face{z-index:2!important;}
#space.lr-space-city-shell .sc-sprite .sc-avatar-layer,
#space.lr-space-city-shell .sc-room-person .sc-avatar-layer{image-rendering:auto!important;}
@media(max-width:430px){
  #space.lr-space-city-shell .sc-sprite{width:38px!important;height:57px!important;overflow:visible!important;}
  #space.lr-space-city-shell .sc-room-person{width:36px!important;height:54px!important;overflow:visible!important;}
}
`;

    st.textContent += `
/* CHIBI ATELIER 3.1 · smooth layered vector illustration overrides */
#space.lr-space-city-shell .sc-character-art{aspect-ratio:2/3!important;image-rendering:auto!important;shape-rendering:geometricPrecision!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-avatar-layer{image-rendering:auto!important;shape-rendering:geometricPrecision!important;object-fit:contain!important;object-position:center center!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-character-art{image-rendering:auto!important;shape-rendering:geometricPrecision!important;aspect-ratio:2/3!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-avatar-layer{image-rendering:auto!important;shape-rendering:geometricPrecision!important;object-fit:contain!important;}
#space.lr-space-city-shell .sc-avatar-hair-back{z-index:0!important;}
#space.lr-space-city-shell .sc-avatar-body{z-index:1!important;}
#space.lr-space-city-shell .sc-avatar-bottom,#space.lr-space-city-shell .sc-avatar-dress{z-index:2!important;}
#space.lr-space-city-shell .sc-avatar-top{z-index:3!important;}
#space.lr-space-city-shell .sc-avatar-outer{z-index:4!important;}
#space.lr-space-city-shell .sc-avatar-shoes{z-index:5!important;}
#space.lr-space-city-shell .sc-avatar-face{z-index:6!important;}
#space.lr-space-city-shell .sc-avatar-hair-front{z-index:7!important;}
#space.lr-space-city-shell .sc-avatar-accessory{z-index:8!important;}
#space.lr-space-city-shell .sc-sprite,#space.lr-space-city-shell .sc-room-person{width:56px!important;height:84px!important;overflow:visible!important;image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,#space.lr-space-city-shell .sc-room-person .sc-character-animated,
#space.lr-space-city-shell .sc-sprite .sc-character-art,#space.lr-space-city-shell .sc-room-person .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:176px!important;height:264px!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-profile-preview{width:150px!important;height:205px!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:142px!important;min-height:142px!important;display:grid!important;place-items:center!important;overflow:hidden!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:84px!important;height:126px!important;max-width:100%!important;overflow:visible!important;margin:0 auto!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-avatar-layer{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-closet-mirror{width:210px!important;height:292px!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-sprite{width:48px!important;height:65px!important;}
 #space.lr-space-city-shell .sc-room-person{width:46px!important;height:63px!important;}
 #space.lr-space-city-shell .sc-closet-mirror{width:172px!important;height:258px!important;}
 #space.lr-space-city-shell .sc-closet-avatar{width:150px!important;height:205px!important;}
 #space.lr-space-city-shell .sc-cloth-thumb{height:126px!important;min-height:126px!important;}
 #space.lr-space-city-shell .sc-cloth-model-preview{width:78px!important;height:106px!important;}
}
`;

    st.textContent += `
/* CHIBI FASHION ATELIER V40 · responsive layered vector wardrobe */
#space.lr-space-city-shell .sc-character-art,
#space.lr-space-city-shell .sc-sprite .sc-character-art,
#space.lr-space-city-shell .sc-room-person .sc-character-art,
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art,
#space.lr-space-city-shell .sc-lookbook-card .sc-character-art,
#space.lr-space-city-shell .sc-profile-preview .sc-character-art{
  image-rendering:auto!important;shape-rendering:geometricPrecision!important;overflow:visible!important;
}
#space.lr-space-city-shell .sc-avatar-layer,
#space.lr-space-city-shell .sc-sprite .sc-avatar-layer,
#space.lr-space-city-shell .sc-room-person .sc-avatar-layer,
#space.lr-space-city-shell .sc-closet-avatar .sc-avatar-layer,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-avatar-layer,
#space.lr-space-city-shell .sc-lookbook-card .sc-avatar-layer,
#space.lr-space-city-shell .sc-profile-preview .sc-avatar-layer{
  image-rendering:auto!important;shape-rendering:geometricPrecision!important;object-fit:contain!important;
}
#space.lr-space-city-shell .sc-character-atelier{font-family:Inter,'Noto Sans SC',system-ui,sans-serif!important;color:#53475e!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage{
  grid-template-columns:126px minmax(0,1fr)!important;min-height:196px!important;padding:12px!important;
  border:1px solid #e1d4e8!important;border-radius:25px!important;
  background:linear-gradient(135deg,#fcf8ff 0%,#eee3f5 100%)!important;
  box-shadow:0 7px 24px rgba(124,91,142,.10)!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage:before{display:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-stage-top{border-color:#ded1e5!important;color:#8a7a91!important;font:600 9px/1.5 Inter,'Noto Sans SC',sans-serif!important;letter-spacing:1.1px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-live{color:#87978d!important;font-size:8px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-mirror{
  width:112px!important;height:154px!important;border:1px solid #d7c5e1!important;border-radius:28px!important;
  background:linear-gradient(180deg,#fffaff,#f4eefa)!important;
  box-shadow:inset 0 0 0 5px rgba(255,255,255,.7),0 5px 12px rgba(104,82,116,.10)!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-avatar{width:96px!important;height:144px!important;filter:drop-shadow(0 4px 3px rgba(70,54,82,.16))!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-plinth{height:4px!important;width:54px!important;border-radius:99px!important;background:#c9b5d1!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption{border-color:#d8c8e0!important;color:#594c63!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption small{font:500 10px Inter,'Noto Sans SC',sans-serif!important;letter-spacing:.4px!important;color:#92849a!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-caption b{font:750 15px/1.45 Inter,'Noto Sans SC',sans-serif!important;color:#4d4059!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-star{color:#b89bc8!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section{
  border:1px solid #e8deeb!important;border-radius:22px!important;background:#fffdfd!important;
  box-shadow:0 5px 20px rgba(94,73,107,.055)!important;padding:15px 12px!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head h3{font:750 16px Inter,'Noto Sans SC',sans-serif!important;color:#54465e!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-section-head small{font:600 9px Inter,sans-serif!important;letter-spacing:1.6px!important;color:#a091a7!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button{
  min-width:68px!important;height:72px!important;border:1px solid #e7dfea!important;border-radius:18px!important;
  background:linear-gradient(180deg,#fff,#fbf7fc)!important;color:#84768b!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button.active{
  border:1.5px solid #b99dc7!important;background:#f5ebf8!important;box-shadow:0 3px 10px rgba(133,100,148,.12)!important;color:#665270!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-categories button i{font-size:19px!important;color:#a48bab!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-grid{gap:10px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-item{
  border:1px solid #e9e1eb!important;border-radius:18px!important;padding:8px!important;
  background:linear-gradient(180deg,#fff,#fcf9fd)!important;box-shadow:0 4px 13px rgba(82,65,94,.06)!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-clothes-item.active{
  border:1.5px solid #b79bc6!important;padding:7px!important;background:#faf3fc!important;
  box-shadow:0 4px 14px rgba(124,88,143,.12)!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-thumb{
  min-height:138px!important;height:138px!important;border:1px solid #f0e8f2!important;border-radius:14px!important;
  background:radial-gradient(ellipse at 50% 38%,#fff 0%,#f7f0f8 75%)!important;
}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview{width:88px!important;height:120px!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-name{font:700 11px/1.45 Inter,'Noto Sans SC',sans-serif!important;color:#55485f!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-cloth-check{font:500 9px Inter,'Noto Sans SC',sans-serif!important;color:#a096a8!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature{border:1px solid #eadfed!important;border-radius:14px!important;background:#fff!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature>b{font:700 11px Inter,'Noto Sans SC',sans-serif!important;color:#5c4c66!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-face-feature button{border:1px solid #e3d8e8!important;border-radius:10px!important;background:#fbf7fc!important;font:10px Inter,'Noto Sans SC',sans-serif!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-color-swatch{border-radius:50%!important;box-shadow:0 0 0 1px #e5dbe8!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-actions button,
#space.lr-space-city-shell .sc-character-atelier .sc-closet-done{border-radius:14px!important;font:650 11px Inter,'Noto Sans SC',sans-serif!important;box-shadow:none!important;}
#space.lr-space-city-shell .sc-character-atelier .sc-closet-actions .sc-primary,
#space.lr-space-city-shell .sc-character-atelier .sc-closet-done{background:linear-gradient(135deg,#a68ab7,#8d719f)!important;border-color:#8d719f!important;color:#fff!important;}
@media(max-width:430px){
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-stage{grid-template-columns:106px minmax(0,1fr)!important;min-height:184px!important;gap:7px 10px!important;padding:10px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-mirror{width:98px!important;height:142px!important;border-radius:24px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-closet-avatar{width:88px!important;height:132px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-cloth-thumb{height:126px!important;min-height:126px!important;}
 #space.lr-space-city-shell .sc-character-atelier .sc-cloth-model-preview{width:78px!important;height:117px!important;}
}
`;


    st.textContent += `
/* CHIBI FASHION ATELIER V42 · final wardrobe / shared preview alignment */
#space.lr-space-city-shell .sc-character-art,
#space.lr-space-city-shell .sc-character-animated,
#space.lr-space-city-shell .sc-avatar-layer,
#space.lr-space-city-shell .sc-avatar-layer img{
  image-rendering:auto!important;shape-rendering:geometricPrecision!important;
}
#space.lr-space-city-shell .sc-character-art{
  position:relative!important;display:block!important;width:100%!important;height:100%!important;
  aspect-ratio:11/15!important;overflow:visible!important;isolation:isolate!important;
}
#space.lr-space-city-shell .sc-avatar-layer{
  position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;
  max-width:none!important;max-height:none!important;object-fit:contain!important;object-position:center center!important;
  transform:none!important;overflow:visible!important;pointer-events:none!important;
}
#space.lr-space-city-shell .sc-avatar-hair-back{z-index:0!important;}
#space.lr-space-city-shell .sc-avatar-accessory-back{z-index:1!important;}
#space.lr-space-city-shell .sc-avatar-body{z-index:2!important;}
#space.lr-space-city-shell .sc-avatar-bottom,#space.lr-space-city-shell .sc-avatar-pinafore-under{z-index:3!important;}
#space.lr-space-city-shell .sc-avatar-dress,#space.lr-space-city-shell .sc-avatar-top{z-index:4!important;}
#space.lr-space-city-shell .sc-avatar-outer{z-index:5!important;}
#space.lr-space-city-shell .sc-avatar-shoes{z-index:6!important;}
#space.lr-space-city-shell .sc-avatar-accessory-body{z-index:7!important;}
#space.lr-space-city-shell .sc-avatar-face{z-index:8!important;}
#space.lr-space-city-shell .sc-avatar-hair-front{z-index:9!important;}
#space.lr-space-city-shell .sc-avatar-accessory{z-index:10!important;}
#space.lr-space-city-shell .sc-sprite,
#space.lr-space-city-shell .sc-room-person{
  overflow:visible!important;image-rendering:auto!important;contain:layout style!important;
}
#space.lr-space-city-shell .sc-sprite{width:58.67px!important;height:80px!important;}
#space.lr-space-city-shell .sc-room-person{width:56px!important;height:76.36px!important;}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,
#space.lr-space-city-shell .sc-room-person .sc-character-animated,
#space.lr-space-city-shell .sc-sprite .sc-character-art,
#space.lr-space-city-shell .sc-room-person .sc-character-art{
  display:block!important;width:100%!important;height:100%!important;overflow:visible!important;aspect-ratio:11/15!important;
}
#space.lr-space-city-shell .sc-closet-stage,
#space.lr-space-city-shell .sc-closet-mirror,
#space.lr-space-city-shell .sc-closet-avatar,
#space.lr-space-city-shell .sc-cloth-thumb,
#space.lr-space-city-shell .sc-cloth-model-preview,
#space.lr-space-city-shell .sc-clothes-item{overflow:visible!important;}
#space.lr-space-city-shell .sc-closet-avatar{width:105px!important;height:143px!important;}
#space.lr-space-city-shell .sc-closet-avatar .sc-character-animated,
#space.lr-space-city-shell .sc-closet-avatar .sc-character-art{width:100%!important;height:100%!important;aspect-ratio:11/15!important;}
#space.lr-space-city-shell .sc-cloth-thumb{height:138px!important;min-height:138px!important;display:grid!important;place-items:center!important;}
#space.lr-space-city-shell .sc-cloth-model-preview{width:82px!important;height:112px!important;max-width:100%!important;margin:0 auto!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-animated,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-character-art{width:100%!important;height:100%!important;aspect-ratio:11/15!important;overflow:visible!important;}
#space.lr-space-city-shell .sc-clothes-item{overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview{overflow:visible!important;}
#space.lr-space-city-shell .sc-profile-preview .sc-character-art{aspect-ratio:11/15!important;}
#space.lr-space-city-shell .sc-town-map{image-rendering:auto!important;}
#space.lr-space-city-shell .sc-sprite .sc-avatar-layer,
#space.lr-space-city-shell .sc-room-person .sc-avatar-layer,
#space.lr-space-city-shell .sc-closet-avatar .sc-avatar-layer,
#space.lr-space-city-shell .sc-cloth-model-preview .sc-avatar-layer,
#space.lr-space-city-shell .sc-profile-preview .sc-avatar-layer{image-rendering:auto!important;}
@media(max-width:430px){
  #space.lr-space-city-shell .sc-sprite{width:52px!important;height:70.91px!important;}
  #space.lr-space-city-shell .sc-room-person{width:48px!important;height:65.45px!important;}
  #space.lr-space-city-shell .sc-closet-avatar{width:88px!important;height:120px!important;}
  #space.lr-space-city-shell .sc-cloth-thumb{height:126px!important;min-height:126px!important;}
  #space.lr-space-city-shell .sc-cloth-model-preview{width:76px!important;height:103.64px!important;}
}
`;

    st.textContent += `
/* SPACE CITY · COZY ISLAND REDESIGN — illustrated town, warm editorial UI */
#space.lr-space-city-shell{--island-ink:#5d514e;--island-muted:#9b8c81;--island-cream:#fbf7ed;--island-rose:#d9a6ae;--island-green:#8fa77b;--island-shadow:0 14px 36px rgba(88,75,64,.11);background:linear-gradient(180deg,#f8f4e8 0%,#f2ecdd 100%)!important;color:var(--island-ink)!important;font-family:'Avenir Next','Segoe UI',system-ui,sans-serif!important;}
#space.lr-space-city-shell .sc-root{max-width:980px;padding:18px 16px calc(110px + env(safe-area-inset-bottom));background:transparent!important;}
#space.lr-space-city-shell .sc-new-header{display:flex;align-items:center;justify-content:space-between;margin:2px 2px 18px;padding:8px 2px 16px;border-bottom:1px solid rgba(125,107,91,.15)}
#space.lr-space-city-shell .sc-kicker,#space.lr-space-city-shell .sc-lobby-section-head small,#space.lr-space-city-shell .sc-create-head small{font:700 9px/1.3 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.2em;color:#a48e83}
#space.lr-space-city-shell .sc-header h1{font:500 clamp(25px,7vw,34px)/1.05 Georgia,'Noto Serif SC',serif;letter-spacing:.07em;color:#62534f;margin:5px 0 7px}
#space.lr-space-city-shell .sc-header p{font:12px/1.5 'Avenir Next','Segoe UI',sans-serif;color:#96877e;margin:0;letter-spacing:.03em}
#space.lr-space-city-shell .sc-icon-btn,#space.lr-space-city-shell .sc-back{border:1px solid rgba(146,121,110,.18);border-radius:50px;background:rgba(255,255,255,.75);color:#88736c;box-shadow:0 4px 12px rgba(75,62,57,.05)}
#space.lr-space-city-shell .sc-panel{border:1px solid rgba(168,145,126,.18);border-radius:27px;background:rgba(255,252,245,.78);box-shadow:var(--island-shadow);padding:16px;margin:0 0 16px;}
#space.lr-space-city-shell .sc-lobby-new{padding:0;border:0;background:transparent;box-shadow:none;}
#space.lr-space-city-shell .sc-lobby-hero{position:relative;display:flex;min-height:360px;overflow:hidden;border-radius:32px;background:linear-gradient(135deg,#e7e5d0 0%,#d4e1cc 46%,#f4e4d8 100%);box-shadow:var(--island-shadow);border:1px solid rgba(255,255,255,.86);isolation:isolate;}
#space.lr-space-city-shell .sc-lobby-hero-art{position:absolute;inset:0;overflow:hidden;z-index:-1;}
#space.lr-space-city-shell .sc-hero-sun{position:absolute;right:13%;top:9%;width:82px;height:82px;border-radius:50%;background:#f4dba7;box-shadow:0 0 0 18px rgba(255,244,207,.28),0 0 55px rgba(255,236,186,.5)}
#space.lr-space-city-shell .sc-hero-hill{position:absolute;display:block;border-radius:48% 52% 0 0/55% 50% 0 0;bottom:-24%;width:85%;height:65%;background:#9eb790;}
#space.lr-space-city-shell .sc-hero-hill.hill-a{left:-18%;transform:rotate(-8deg);background:linear-gradient(145deg,#b9c7a0,#8da981)}
#space.lr-space-city-shell .sc-hero-hill.hill-b{right:-20%;bottom:-29%;height:72%;background:linear-gradient(145deg,#d2d6ad,#a9bd91);transform:rotate(9deg)}
#space.lr-space-city-shell .sc-hero-house{position:absolute;right:18%;bottom:22%;width:125px;height:106px;border:3px solid #725c54;border-radius:14px 14px 8px 8px;background:linear-gradient(90deg,#f4e4cd 0 48%,#ead2b5 48%);box-shadow:0 10px 0 rgba(93,84,65,.12)}
#space.lr-space-city-shell .sc-hero-house:before{content:"";position:absolute;left:-15px;top:-42px;width:145px;height:60px;background:#bd8c83;border:3px solid #725c54;clip-path:polygon(50% 0,100% 75%,92% 100%,8% 100%,0 75%);border-radius:16px}
#space.lr-space-city-shell .sc-hero-house:after{content:"";position:absolute;left:49px;bottom:0;width:27px;height:52px;border:3px solid #725c54;border-bottom:0;border-radius:18px 18px 0 0;background:#b88769}
#space.lr-space-city-shell .sc-hero-tree{position:absolute;bottom:20%;width:67px;height:102px;}
#space.lr-space-city-shell .sc-hero-tree:before{content:"";position:absolute;left:27px;bottom:0;width:16px;height:61px;border-radius:10px;background:#98775d}
#space.lr-space-city-shell .sc-hero-tree:after{content:"";position:absolute;left:0;top:0;width:67px;height:68px;border-radius:48% 52% 48% 52%;background:radial-gradient(circle at 30% 25%,#d3dda7 0 11%,transparent 13%),radial-gradient(circle at 70% 32%,#b8cb96 0 22%,transparent 24%),radial-gradient(circle at 48% 63%,#8fae81 0 43%,#789b70 75%);border:2px solid #70896a;box-shadow:inset -7px -7px rgba(76,115,72,.10)}
#space.lr-space-city-shell .sc-hero-tree.tree-a{left:12%;transform:scale(.94)}#space.lr-space-city-shell .sc-hero-tree.tree-b{right:5%;bottom:18%;transform:scale(.7)}
#space.lr-space-city-shell .sc-hero-flower{position:absolute;color:#d98da4;font-size:25px;text-shadow:0 2px rgba(255,255,255,.5)}.sc-hero-flower.flower-a{left:40%;bottom:14%}.sc-hero-flower.flower-b{right:40%;bottom:11%;font-size:18px}
#space.lr-space-city-shell .sc-lobby-hero-copy{align-self:flex-start;position:relative;z-index:2;width:min(76%,410px);padding:35px 25px 30px;background:linear-gradient(90deg,rgba(250,248,232,.88),rgba(250,248,232,.68),transparent);}
#space.lr-space-city-shell .sc-lobby-hero-copy small{font:700 9px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.2em;color:#93816e}
#space.lr-space-city-shell .sc-lobby-hero-copy h2{font:500 31px/1.35 Georgia,'Noto Serif SC',serif;letter-spacing:.06em;color:#66544d;margin:12px 0 10px}
#space.lr-space-city-shell .sc-lobby-hero-copy p{max-width:255px;font:12px/1.8 'Avenir Next','Segoe UI',sans-serif;color:#887d6f;margin:0 0 20px}
#space.lr-space-city-shell .sc-btn{border-radius:999px;font:600 12px 'Avenir Next','Segoe UI',sans-serif;padding:12px 18px;border:1px solid transparent;box-shadow:0 6px 16px rgba(81,70,57,.08)}
#space.lr-space-city-shell .sc-primary{background:linear-gradient(135deg,#c99da9,#ad8794)!important;color:#fffaf5!important;border-color:#bd96a0!important}
#space.lr-space-city-shell .sc-soft{background:#fffaf4!important;border-color:#e5d7c9!important;color:#907a70!important}
#space.lr-space-city-shell .sc-lobby-section-head{display:flex;align-items:end;justify-content:space-between;gap:12px;margin:25px 4px 13px}
#space.lr-space-city-shell .sc-lobby-section-head h2{font:500 23px Georgia,'Noto Serif SC',serif;color:#66564f;margin:5px 0 0}
#space.lr-space-city-shell .sc-lobby-section-head>span{font:10px 'Avenir Next','Segoe UI',sans-serif;color:#a49587;text-align:right}
#space.lr-space-city-shell .sc-city-list{display:grid;gap:14px;margin-top:12px}
#space.lr-space-city-shell .sc-city-card-new{display:grid;grid-template-columns:116px minmax(0,1fr);gap:0;overflow:hidden;padding:0;border-radius:23px;border:1px solid #fff;background:#fffaf3;box-shadow:0 8px 25px rgba(90,74,62,.08)}
#space.lr-space-city-shell .sc-city-card-art{position:relative;min-height:128px;overflow:hidden;background:linear-gradient(160deg,#dae4c9,#aac29b)}
#space.lr-space-city-shell .sc-city-card-art:before{content:"";position:absolute;width:170px;height:100px;left:-30px;bottom:-36px;border-radius:50%;background:#95b38c;box-shadow:72px -3px 0 #bdcda1}
#space.lr-space-city-shell .sc-card-sun{position:absolute;right:17px;top:13px;width:29px;height:29px;border-radius:50%;background:#f4dba7}
#space.lr-space-city-shell .sc-card-house{position:absolute;left:37px;bottom:28px;width:49px;height:42px;border:2px solid #79615a;border-radius:6px;background:#f4e3c9;z-index:1}
#space.lr-space-city-shell .sc-card-house:before{content:"";position:absolute;left:-7px;top:-16px;width:59px;height:22px;clip-path:polygon(50% 0,100% 78%,0 78%);background:#bd8e83;border:1px solid #79615a}
#space.lr-space-city-shell .sc-card-tree{position:absolute;left:9px;bottom:28px;width:23px;height:45px;border-bottom:0;border-radius:45%;background:radial-gradient(circle at 40% 35%,#d1dca7 0 40%,#8eaa7f 70%);z-index:1}
#space.lr-space-city-shell .sc-card-river{position:absolute;left:-10%;right:-10%;bottom:9px;height:17px;transform:rotate(-7deg);border-radius:50%;background:#92c3c8;border:2px solid rgba(255,255,255,.65)}
#space.lr-space-city-shell .sc-card-bloom{position:absolute;right:13px;bottom:29px;color:#e9a9b8;font-size:20px}
#space.lr-space-city-shell .sc-city-card-art.sc-season-autumn{background:linear-gradient(160deg,#e9d7b6,#c7a27c)}#space.lr-space-city-shell .sc-city-card-art.sc-season-winter{background:linear-gradient(160deg,#e8eeeb,#bdcfd0)}#space.lr-space-city-shell .sc-city-card-art.sc-season-summer{background:linear-gradient(160deg,#e0e5bb,#91b77e)}
#space.lr-space-city-shell .sc-city-card-copy{display:flex;flex-direction:column;justify-content:center;padding:14px 13px 5px;min-width:0}
#space.lr-space-city-shell .sc-city-card-copy small{font:700 8px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.15em;color:#ae9b8d}
#space.lr-space-city-shell .sc-city-card-copy b{font:500 18px Georgia,'Noto Serif SC',serif;color:#66544d;margin:5px 0}
#space.lr-space-city-shell .sc-city-card-copy span{font:10px 'Avenir Next','Segoe UI',sans-serif;color:#9b8d81}
#space.lr-space-city-shell .sc-city-card-actions{grid-column:2;display:flex;align-items:center;gap:8px;padding:0 12px 12px}
#space.lr-space-city-shell .sc-empty-world{padding:38px 22px;text-align:center;border:1px dashed #ddcfc0;border-radius:24px;background:rgba(255,252,244,.65)}#space.lr-space-city-shell .sc-empty-world>span{font-size:34px;color:#c6b1ba}#space.lr-space-city-shell .sc-empty-world b{display:block;font:500 19px Georgia,serif;color:#6d5a53;margin-top:8px}#space.lr-space-city-shell .sc-empty-world p{font:12px/1.7 sans-serif;color:#a09284;margin:8px auto 16px;max-width:270px}
#space.lr-space-city-shell .sc-create-new{padding:15px;border-radius:28px;background:#fffcf5}
#space.lr-space-city-shell .sc-create-head{display:flex;align-items:center;gap:13px;margin-bottom:15px}.sc-create-head>div{min-width:0;flex:1}.sc-create-head h2{font:500 22px Georgia,'Noto Serif SC',serif;margin:5px 0;color:#62534e}.sc-create-head p{font:11px/1.5 sans-serif;color:#9a8a7f;margin:0}.sc-step-pill{font:10px sans-serif;color:#ad8f96;background:#f4e8e7;border-radius:99px;padding:7px 10px;white-space:nowrap}
#space.lr-space-city-shell .sc-create-layout{display:grid;grid-template-columns:minmax(126px,.78fr) minmax(0,1.22fr);gap:12px;align-items:start}
#space.lr-space-city-shell .sc-creator-preview-card{position:sticky;top:12px;border:1px solid #e5d9dc;border-radius:23px;background:linear-gradient(165deg,#f5edf4,#eee4ef 70%,#e6dce9);padding:10px 8px 13px;min-height:310px;overflow:hidden}
#space.lr-space-city-shell .sc-creator-preview-top{display:flex;justify-content:space-between;align-items:center;font:700 7px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.12em;color:#9d8998;padding:3px 4px 9px;border-bottom:1px solid rgba(160,136,153,.2)}.sc-creator-preview-top i{font-style:normal;font-size:15px;color:#c49cae}
#space.lr-space-city-shell .sc-creator-preview{position:relative;display:grid;place-items:center;height:235px;margin:5px 0 0;overflow:visible}.sc-creator-preview:after{content:"";position:absolute;bottom:6px;left:13%;right:13%;height:17px;border-radius:50%;background:rgba(97,79,91,.12);filter:blur(7px)}
#space.lr-space-city-shell .sc-creator-preview .sc-character-animated,#space.lr-space-city-shell .sc-creator-preview .sc-character-art{width:100%!important;height:100%!important;max-width:190px!important;margin:auto;aspect-ratio:11/15!important;overflow:visible!important}
#space.lr-space-city-shell .sc-creator-preview-name{text-align:center;border-top:1px solid rgba(160,136,153,.2);padding-top:7px}.sc-creator-preview-name small{display:block;font:700 7px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.16em;color:#a78f9d}.sc-creator-preview-name b{display:block;font:500 15px Georgia,'Noto Serif SC',serif;color:#695569;margin:4px 0}.sc-creator-preview-name span{font:9px sans-serif;color:#aa9aa8}
#space.lr-space-city-shell .sc-creator-editor{min-width:0}.sc-creator-basic{display:grid;grid-template-columns:minmax(0,1fr) 76px;gap:7px}.sc-creator-basic label,.sc-create-footer label{display:grid;gap:5px;font:10px sans-serif;color:#927f78}.sc-creator-basic input,.sc-create-footer input,.sc-creator-feature-grid select{width:100%;min-width:0;border:1px solid #e5d8d1;border-radius:12px;background:#fffdf9;padding:9px 10px;color:#655651;font:12px sans-serif;outline:none}.sc-gender-switch{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:4px;background:#f4eef0;border-radius:14px;margin:10px 0}.sc-gender-switch button{border:0;border-radius:11px;padding:9px 3px;background:transparent;color:#9d8b91;font:11px sans-serif}.sc-gender-switch button.active{background:white;color:#805f72;box-shadow:0 2px 8px rgba(102,79,94,.08)}
#space.lr-space-city-shell .sc-creator-tabs{display:flex;gap:4px;border-bottom:1px solid #ede3de;padding-bottom:7px;margin-bottom:11px}.sc-creator-tabs button{flex:1;border:0;border-radius:10px;background:transparent;padding:8px 2px;color:#9d8e88;font:10px sans-serif}.sc-creator-tabs button.active{background:#f3e7eb;color:#846276;font-weight:700}
#space.lr-space-city-shell .sc-creator-controls{max-height:465px;overflow:auto;padding:0 2px 3px;scrollbar-width:thin}.sc-creator-section-title small{font:700 7px 'Avenir Next','Segoe UI',sans-serif;letter-spacing:.16em;color:#b19891}.sc-creator-section-title h3{font:500 17px Georgia,'Noto Serif SC',serif;color:#695650;margin:4px 0}.sc-creator-section-title p{font:10px/1.5 sans-serif;color:#a39389;margin:0 0 10px}.sc-creator-feature-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.sc-creator-feature-grid label{display:grid;gap:5px;font:10px sans-serif;color:#99867c}.sc-creator-feature-grid select{padding:8px 7px;font-size:10px}
#space.lr-space-city-shell .sc-creator-slider{display:block;margin:11px 1px}.sc-creator-slider span{display:flex;justify-content:space-between;font:10px sans-serif;color:#8e7b73}.sc-creator-slider b{font-weight:500;color:#b38f9c}.sc-creator-slider input{width:100%;accent-color:#bd91a3;margin:7px 0 0}
#space.lr-space-city-shell .sc-creator-color-block{margin:10px 0 4px}.sc-creator-color-block>span{display:block;font:10px sans-serif;color:#98847d;margin-bottom:7px}.sc-creator-color-row{display:flex;gap:8px;flex-wrap:wrap;padding:8px 0 5px}.sc-creator-swatch{width:22px;height:22px;border:3px solid #fff;border-radius:50%;background:var(--swatch);box-shadow:0 0 0 1px #d9ccc6}.sc-creator-swatch.active{box-shadow:0 0 0 2px #a77e91,0 2px 8px rgba(101,73,88,.15)}
#space.lr-space-city-shell .sc-creator-slot-tabs{display:flex;gap:5px;overflow:auto;margin:10px 0;padding:3px 0 7px}.sc-creator-slot-tabs button{flex:none;border:1px solid #e8dcd5;background:#fffaf7;border-radius:99px;padding:7px 11px;color:#9a827f;font:10px sans-serif}.sc-creator-slot-tabs button.active{background:#e9d8df;border-color:#d5b8c4;color:#785a6b}
#space.lr-space-city-shell .sc-creator-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.sc-creator-item{border:1px solid #eadfdb;background:#fffdfa;border-radius:13px;padding:5px;min-width:0;text-align:center;color:#7d6965}.sc-creator-item.active{border:1.5px solid #c199aa;background:#fbf2f5;box-shadow:0 3px 10px rgba(157,112,136,.08)}.sc-creator-item-art{height:86px;display:grid;place-items:center;overflow:hidden}.sc-creator-item-art .sc-cloth-model-preview{width:61px!important;height:83px!important}.sc-creator-item b{display:block;font:600 9px/1.35 sans-serif;margin:3px 0;white-space:normal}.sc-creator-item small{font:8px sans-serif;color:#b19e97}
#space.lr-space-city-shell .sc-create-footer{display:flex;align-items:end;justify-content:space-between;gap:12px;margin-top:15px;padding-top:13px;border-top:1px solid #eee3dc}.sc-create-footer>div{min-width:0;flex:1}.sc-create-footer>div>small{display:block;font:700 7px sans-serif;letter-spacing:.16em;color:#b0998e;margin-bottom:5px}.sc-create-footer .sc-btn{white-space:nowrap;font-size:10px;padding:11px 13px}
#space.lr-space-city-shell .sc-creator-contacts{padding-top:13px}.sc-creator-contacts[hidden]{display:none!important}.sc-create-contact-actions{display:flex;justify-content:space-between;gap:8px;margin-top:15px}.sc-creator-contacts .sc-choice{border:1px solid #e8ddd7;border-radius:13px;background:#fffdf9;padding:11px;color:#7d6b64;font:11px sans-serif}
/* The map is a walkable scenic canvas, not a catalogue grid. */
#space.lr-space-city-shell .sc-world-head{padding:5px 1px 10px}.sc-world-title b{font:500 19px Georgia,'Noto Serif SC',serif!important;color:#68574f!important}.sc-world-title small{font:9px sans-serif!important;color:#a39285!important}
#space.lr-space-city-shell .sc-statusline{border:0;border-radius:99px;background:rgba(255,255,255,.65);padding:9px 13px;color:#8a7b70;box-shadow:inset 0 0 0 1px rgba(255,255,255,.8);font:10px sans-serif}
#space.lr-space-city-shell .sc-tabs{gap:7px;padding-bottom:11px}.sc-tabs button{border:1px solid rgba(174,152,133,.2)!important;border-radius:99px!important;background:rgba(255,252,246,.8)!important;color:#9a887b!important;padding:9px 13px!important;font:10px sans-serif!important}.sc-tabs button.active{background:#b08c96!important;border-color:#b08c96!important;color:#fff!important}
#space.lr-space-city-shell .sc-map-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 3px 10px;color:#7b6b5f;font:11px sans-serif}.sc-map-meta span:last-child{display:flex;align-items:center;gap:6px}.sc-small-select{border:1px solid #e4d7ca!important;border-radius:99px!important;background:#fffaf3!important;padding:7px 11px!important;color:#8d776d!important;font:10px sans-serif!important}
#space.lr-space-city-shell .sc-town-map{position:relative!important;isolation:isolate!important;width:100%!important;height:clamp(620px,164vw,790px)!important;min-height:620px!important;max-height:790px!important;overflow:hidden!important;border:7px solid #fffaf1!important;border-radius:32px!important;background-color:#d7e1bf!important;background-size:100% 100%!important;box-shadow:0 16px 38px rgba(82,94,65,.17),inset 0 0 0 1px rgba(108,132,89,.22)!important;image-rendering:auto!important}
#space.lr-space-city-shell .sc-town-map:before{content:"";position:absolute;inset:9px;border:1px solid rgba(255,255,255,.62);border-radius:24px;z-index:1;pointer-events:none;box-shadow:inset 0 0 45px rgba(255,255,255,.08)}
#space.lr-space-city-shell .sc-map-river{display:none!important}.sc-road{z-index:1!important}.sc-map-decor{z-index:2!important}.sc-map-fx{z-index:5!important;opacity:.35!important}
#space.lr-space-city-shell #scBuildings{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;overflow:visible!important;pointer-events:none!important;z-index:4!important;padding:0!important}
#space.lr-space-city-shell .sc-building-wrap-illustrated{position:absolute!important;left:var(--x)!important;top:var(--y)!important;transform:translate(-50%,-50%)!important;width:var(--sc-building-width,152px)!important;height:172px!important;display:block!important;pointer-events:none!important;z-index:var(--sc-building-depth,1)!important}
#space.lr-space-city-shell .sc-building-wrap-illustrated .sc-building{position:absolute!important;inset:0!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;flex-direction:column!important;gap:3px!important;width:100%!important;height:100%!important;min-height:0!important;padding:0 2px 3px!important;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#66564d!important;transform:none!important;overflow:visible!important;pointer-events:auto!important}
#space.lr-space-city-shell .sc-building-art{display:grid!important;place-items:center!important;width:100%!important;height:130px!important;filter:drop-shadow(0 9px 5px rgba(62,72,49,.16))!important;}
#space.lr-space-city-shell .sc-building-art img{width:100%!important;height:100%!important;object-fit:contain!important;image-rendering:auto!important;filter:saturate(.97)!important;}
#space.lr-space-city-shell .sc-building b{display:block!important;min-height:0!important;max-width:100%!important;padding:5px 11px!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:99px!important;background:rgba(255,251,241,.92)!important;box-shadow:0 4px 10px rgba(76,63,52,.12)!important;color:#736158!important;font:600 10px/1.2 'Avenir Next','Segoe UI',sans-serif!important;text-align:center!important;white-space:nowrap!important;overflow-wrap:normal!important;}
#space.lr-space-city-shell .sc-building small{font:8px sans-serif!important;color:#8c8473!important;text-shadow:0 1px 3px rgba(255,255,255,.8)!important}
#space.lr-space-city-shell .sc-building-delete{position:absolute!important;right:0!important;top:0!important;border-radius:50%!important;z-index:9!important}
#space.lr-space-city-shell #scSprites{position:absolute!important;inset:0!important;z-index:7!important;pointer-events:none!important;overflow:visible!important}
#space.lr-space-city-shell .sc-sprite{position:absolute!important;transform:translate(-50%,-50%)!important;width:72px!important;height:102px!important;pointer-events:auto!important;background:transparent!important;border:0!important;overflow:visible!important;z-index:8!important;animation:scResidentBob 3.8s ease-in-out infinite;animation-delay:var(--sc-walk-delay,0s)}
#space.lr-space-city-shell .sc-sprite .sc-character-animated,#space.lr-space-city-shell .sc-sprite .sc-character-art{display:block!important;width:100%!important;height:100%!important;aspect-ratio:11/15!important;overflow:visible!important}
#space.lr-space-city-shell .sc-sprite-label{position:absolute!important;left:50%!important;bottom:-8px!important;transform:translateX(-50%)!important;white-space:nowrap!important;border:1px solid rgba(255,255,255,.92)!important;border-radius:99px!important;background:rgba(255,251,243,.94)!important;box-shadow:0 3px 9px rgba(82,67,53,.12)!important;color:#77655c!important;padding:4px 9px!important;font:9px sans-serif!important}
@keyframes scResidentBob{0%,100%{margin-top:0}50%{margin-top:-3px}}
#space.lr-space-city-shell .sc-map-help{text-align:center;color:#9d8c7e;font:10px/1.6 sans-serif;margin:10px auto 13px}
#space.lr-space-city-shell .sc-control-panel{border:1px solid #e7d9cb!important;border-radius:22px!important;background:rgba(255,251,243,.92)!important;box-shadow:0 6px 18px rgba(75,62,48,.07)!important;padding:12px!important}
#space.lr-space-city-shell .sc-dpad button{border:1px solid #d9c8c2!important;border-radius:11px!important;background:linear-gradient(145deg,#fffdfa,#f3e9e7)!important;color:#8d7282!important;box-shadow:0 3px 0 #dccbc5!important}
#space.lr-space-city-shell .sc-shortcuts{gap:8px!important}.sc-shortcuts button{border:1px solid #eaded4!important;border-radius:15px!important;background:#fffaf4!important;color:#8b746e!important;font:11px sans-serif!important;padding:13px 7px!important;box-shadow:0 4px 12px rgba(91,75,59,.06)}
#space.lr-space-city-shell .sc-mini-panel{border-radius:23px!important;background:#fffaf4!important}.sc-panel-head h2,.sc-view-head h2{font:500 21px Georgia,'Noto Serif SC',serif!important;color:#6a5851!important}
#space.lr-space-city-shell .sc-interior{padding-bottom:20px}.sc-room{height:clamp(440px,110vw,650px)!important;border:8px solid #fffaf2!important;border-radius:25px!important;background-color:#f0e6d9!important;box-shadow:0 14px 32px rgba(83,67,51,.13)!important;image-rendering:auto!important}.sc-room:after{height:12%!important;background:linear-gradient(180deg,#bb9b81,#a98270)!important;border-top:5px solid #98765f!important;border-radius:0 0 14px 14px}.sc-furniture{border:1px solid rgba(255,255,255,.8)!important;border-radius:15px!important;background:#fff6e9!important;box-shadow:0 7px 12px rgba(95,72,52,.12)!important;color:#79645b!important;font:10px sans-serif!important}.sc-room-person{width:64px!important;height:87px!important}.sc-room-person svg{width:100%;height:100%}
#space.lr-space-city-shell .sc-modal{backdrop-filter:blur(12px)!important;background:rgba(64,53,50,.28)!important}.sc-sheet{border:1px solid #e6d9cf!important;border-radius:28px 28px 0 0!important;background:#fffaf3!important;box-shadow:0 -12px 35px rgba(62,49,44,.12)!important}.sc-close{border-radius:50%!important;background:#f7efeb!important;border:0!important}
#space.lr-space-city-shell .sc-resident-avatar{border:1px solid #eee2d8!important;border-radius:16px!important;background:#f7edf0!important}.sc-resident-avatar svg{image-rendering:auto!important}.sc-resident-card,.sc-family-card,.sc-rel-card{border:1px solid #eaded4!important;border-radius:17px!important;background:#fffaf4!important}
@media(max-width:520px){#space.lr-space-city-shell .sc-create-layout{grid-template-columns:122px minmax(0,1fr);gap:9px}#space.lr-space-city-shell .sc-creator-preview-card{min-height:290px;padding:8px 6px 10px}#space.lr-space-city-shell .sc-creator-preview{height:218px}#space.lr-space-city-shell .sc-creator-controls{max-height:430px}#space.lr-space-city-shell .sc-town-map{height:clamp(620px,168vw,760px)!important}.sc-building-wrap-illustrated{--sc-building-width:132px!important;height:154px!important}.sc-building-art{height:112px!important}.sc-sprite{width:62px!important;height:84.55px!important}.sc-lobby-hero{min-height:340px!important}.sc-lobby-hero-copy{width:78%!important;padding:28px 20px!important}.sc-lobby-hero-copy h2{font-size:27px!important}}
@media(max-width:360px){#space.lr-space-city-shell .sc-create-layout{grid-template-columns:105px minmax(0,1fr);gap:7px}.sc-creator-preview{height:200px!important}.sc-creator-preview-card{min-height:270px!important}.sc-creator-item-art{height:75px!important}.sc-lobby-hero-copy{width:85%!important}}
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
    const hairColors=['#493d4c','#5b473b','#3a4652','#80624e','#6b4a5a','#a16e48','#34323e','#9a7560'];
    const tops=['#c4a4d3','#9eb9cf','#c5a58f','#b4c49f','#d5a5b0','#d0b776','#8c9daf','#c7b7a0'];
    (world.residents||[]).forEach(r=>{
      r.outfit={...clone(DEFAULT_OUTFIT),...(r.outfit||{})};
      r.outfit.customColors={...(r.outfit.customColors||{})};
      r.gender=String(r.gender||r.personaSnapshot?.gender||r.sourceSnapshot?.gender||'');
      // Gender-aware wardrobe catalogs: keep saved looks, replacing only items unavailable to this style set.
      normalizeOutfitForGender(r);
      [['top','topColor'],['bottom','bottomColor'],['dress','topColor'],['outer','outerColor'],['shoes','shoeColor'],['accessory','accessoryColor']].forEach(([slot,key])=>{if(r.outfit[key]&&r.outfit[key]!==DEFAULT_OUTFIT[key]&&!r.outfit.customColors[slot])r.outfit.customColors[slot]=r.outfit[key]});
      if(!Array.isArray(r.outfit.accessoryLayers))r.outfit.accessoryLayers=(r.outfit.accessory&&r.outfit.accessory!=='acc-none')?[r.outfit.accessory]:[];
      else r.outfit.accessoryLayers=[...new Set(r.outfit.accessoryLayers.filter(v=>typeof v==='string'&&v&&v!=='acc-none'))];
      if(r.outfit.accessory&&r.outfit.accessory!=='acc-none'&&!r.outfit.accessoryLayers.includes(r.outfit.accessory))r.outfit.accessoryLayers.push(r.outfit.accessory);
      r.outfit.accessory='acc-none';
      if(!Number.isFinite(Number(r.age)))r.age=24;
      if(!r._spaceCityStyleMigratedV10){
        const savedDay=r.wardrobe?.dayOutfit||{};const savedSleep=r.wardrobe?.sleepOutfit||{};const legacyDayColor=['topColor','bottomColor','outerColor','shoeColor','accessoryColor'].some(k=>savedDay[k]&&savedDay[k]!==DEFAULT_OUTFIT[k]);const legacySleepColor=!!savedSleep.topColor&&savedSleep.topColor!==DEFAULT_OUTFIT.topColor;const hasCustomColor=Object.keys(r.outfit.customColors||{}).length>0||Object.keys(savedDay.customColors||{}).length>0||Object.keys(savedSleep.customColors||{}).length>0||legacyDayColor||legacySleepColor;const dayDefault=!savedDay.top||(savedDay.top==='top-knit'&&savedDay.bottom==='bottom-pants'&&!savedDay.dress&&(!savedDay.outer||savedDay.outer==='outer-none')&&!(savedDay.accessoryLayers||[]).length);const sleepDefault=!savedSleep.top||(savedSleep.top==='top-tee'&&savedSleep.bottom==='bottom-shorts'&&!Object.keys(savedSleep.customColors||{}).length&&!legacySleepColor);const untouched=(r.outfit.top==='top-knit'&&r.outfit.bottom==='bottom-pants'&&(!r.outfit.dress)&&(!r.outfit.outer||r.outfit.outer==='outer-none')&&(!r.outfit.accessoryLayers||!r.outfit.accessoryLayers.length)&&!hasCustomColor&&dayDefault&&sleepDefault&&!(r.wardrobe?.presets||[]).length);
        if(untouched){const seedStyle=[...(String(r.name||'')+'|'+String(r.id||''))].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,29);const female=/女|female|woman/i.test(String(r.gender||''));const ts=female?['top-blouse','top-cardigan','top-lace','top-knit','top-shirt','top-hoodie','top-offshoulder','top-sweater','top-denim','top-turtleneck']:['top-shirt','top-tee','top-knit','top-hoodie','top-sweater','top-turtleneck','top-polo','top-vest','top-denim','top-sweatshirt'];const bs=female?['bottom-pleated','bottom-jeans','bottom-wide','bottom-skirt','bottom-shorts','bottom-flare','bottom-tailored','bottom-long-skirt']:['bottom-pants','bottom-jeans','bottom-wide','bottom-cargo','bottom-shorts','bottom-tailored','bottom-jogger','bottom-flare'];const ds=['dress-simple','dress-knit','dress-shirt','dress-floral','dress-summer','dress-pinafore','dress-party','dress-long','dress-satin','dress-collar'];const os=['outer-none','outer-cardigan','outer-denim','outer-jacket','outer-coat','outer-trench','outer-blazer','outer-puffer','outer-fleece'];const ss=['shoes-sneaker','shoes-canvas','shoes-boots','shoes-sandal','shoes-loafer','shoes-maryjane','shoes-heels','shoes-leather','shoes-platform'];r.outfit.top=ts[seedStyle%ts.length];r.outfit.bottom=bs[(seedStyle+3)%bs.length];r.outfit.dress='';r.outfit.lowerWearMode='bottom';if(female&&seedStyle%5===0){r.outfit.dress=ds[(seedStyle+5)%ds.length];r.outfit.top='';r.outfit.lowerWearMode='dress'}r.outfit.outer=os[(seedStyle+7)%os.length];r.outfit.shoes=ss[(seedStyle+11)%ss.length];r.outfit.customColors={...(r.outfit.customColors||{})};r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe.sleepOutfit){r.wardrobe.sleepOutfit.top='top-tee';r.wardrobe.sleepOutfit.bottom='bottom-shorts';r.wardrobe.sleepOutfit.dress='';r.wardrobe.sleepOutfit.lowerWearMode='bottom';}}
        r._spaceCityStyleMigratedV10=true;
      }
      normalizeOutfitForGender(r);
      r._pixelLookVersion=8;
      if(!r._pixelLookMigratedV8){
      // Hair choices must be derived from this resident after gender/outfit are normalized.
      const hairStyles=residentHairCatalog(r).map(([id])=>id);
      const seed=[...(String(r.name||'')+'|'+String(r.id||''))].reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,17);
      const isDefaultHair=r.outfit.hair==='hair-wave'&&r.outfit.hairColor==='#493d4c';
      const isDefaultTop=r.outfit.topColor==='#c4a4d3';
      if(isDefaultHair){r.outfit.hair=hairStyles[seed%hairStyles.length];r.outfit.hairColor=hairColors[(seed+2)%hairColors.length]}
      if(isDefaultTop)r.outfit.topColor=tops[(seed+3)%tops.length];
      if(!r.outfit.faceShape)r.outfit.faceShape=['oval','round','soft-square'][seed%3];
      if(!r.outfit.eyeShape)r.outfit.eyeShape=['almond','round','narrow','down'][seed%4];
      if(!r.outfit.browShape)r.outfit.browShape=['soft','straight','arched'][seed%3];
      if(!r.outfit.bodyShape)r.outfit.bodyShape=/女|female|woman/i.test(String(r.gender||r.personaSnapshot?.gender||''))?'feminine':/男|male|man/i.test(String(r.gender||r.personaSnapshot?.gender||''))?'masculine':'balanced';
      // Legacy saves may contain both a default pants slot and a stale dress slot.
      // The explicit lowerWearMode prevents the stale layer from covering jeans.
      const normalizeWearMode=(look)=>{
        if(!look||typeof look!=='object')return look;
        const hasDress=/^dress-/.test(String(look.dress||''));
        // A non-empty dress item is the chosen lower-body outfit. Old saves could
        // retain lowerWearMode='bottom', causing the label to say '背带裙' while
        // the preview/map silently rendered the old top and trousers instead.
        if(hasDress){look.lowerWearMode='dress';look.top='';}
        else look.lowerWearMode='bottom';
        return look;
      };
      normalizeWearMode(r.outfit);
      if(r.wardrobe){
        if(r.wardrobe.dayOutfit){
          r.wardrobe.dayOutfit={...clone(r.outfit),...r.wardrobe.dayOutfit};
          r.wardrobe.dayOutfit.customColors={...(r.wardrobe.dayOutfit.customColors||{})};
          [['top','topColor'],['bottom','bottomColor'],['dress','topColor'],['outer','outerColor'],['shoes','shoeColor'],['accessory','accessoryColor']].forEach(([slot,key])=>{if(r.wardrobe.dayOutfit[key]&&r.wardrobe.dayOutfit[key]!==DEFAULT_OUTFIT[key]&&!r.wardrobe.dayOutfit.customColors[slot])r.wardrobe.dayOutfit.customColors[slot]=r.wardrobe.dayOutfit[key]});
          normalizeWearMode(r.wardrobe.dayOutfit);
          if(isDefaultHair){r.wardrobe.dayOutfit.hair=r.outfit.hair;r.wardrobe.dayOutfit.hairColor=r.outfit.hairColor}
          if(isDefaultTop)r.wardrobe.dayOutfit.topColor=r.outfit.topColor;
        }
        if(r.wardrobe.sleepOutfit){
          r.wardrobe.sleepOutfit.customColors={...(r.wardrobe.sleepOutfit.customColors||{})};
          if(r.wardrobe.sleepOutfit.topColor&&r.wardrobe.sleepOutfit.topColor!==DEFAULT_OUTFIT.topColor&&!r.wardrobe.sleepOutfit.customColors.sleep)r.wardrobe.sleepOutfit.customColors.sleep=r.wardrobe.sleepOutfit.topColor;
          ['hair','hairColor','faceShape','eyeShape','browShape','bodyShape','eyeColor','eyeSize','eyeSpacing','eyeHeight','eyeTilt','eyeRoundness','browAngle','browHeight','browThickness','noseWidth','noseLength','noseBridge','lipFullness','noseStyle','mouthStyle','faceWidth','jawWidth','cheekFullness','chinLength','mouthWidth','bodyWidth','bodyHeight','shoulderWidth','chestWidth','waistWidth','hipWidth','armWidth','thighWidth','legLength'].forEach(k=>{if(r.wardrobe.sleepOutfit[k]===undefined||isDefaultHair&&['hair','hairColor'].includes(k))r.wardrobe.sleepOutfit[k]=r.outfit[k]});
          normalizeWearMode(r.wardrobe.sleepOutfit);
        }
      }
      r._pixelLookVersion=8;
      r._pixelLookMigratedV8=true;
      }
      // Reconcile all saved looks on every world open, including worlds which
      // already passed V8. Keep the resident's visible outfit and the day look
      // in sync so the closet, map and interior all render the same clothes.
      const enforceWearMode=(look)=>{
        if(!look||typeof look!=='object')return;
        if(/^dress-/.test(String(look.dress||''))){look.lowerWearMode='dress';look.top='';}
        else look.lowerWearMode='bottom';
      };
      enforceWearMode(r.outfit);
      enforceWearMode(r.wardrobe?.dayOutfit);
      enforceWearMode(r.wardrobe?.sleepOutfit);
      const localHour=new Date(Number(world?.worldNow)||now()).getHours();
      if(r.wardrobe&&r.wardrobe.auto!==false&&r.kind==='user'){
        // The player's current visible fit is the source of truth on load.
        // Save it back into the active schedule so the next routine tick cannot
        // silently replace a newly selected dress/top on the map.
        const visible=clone(r.outfit);delete visible.isSleeping;
        if(r.outfit.isSleeping)r.wardrobe.sleepOutfit=visible;
        else r.wardrobe.dayOutfit=visible;
      }else if(r.wardrobe&&r.wardrobe.auto!==false&&localHour>=7&&localHour<22){
        r.wardrobe.dayOutfit=clone(r.outfit);
      }
    });
  }
  function spriteFrame(r,frameOverride=0){
    if(window.LRSpaceCityAvatarArt?.renderFrame)return window.LRSpaceCityAvatarArt.renderFrame(r,frameOverride);
    return '<span class="sc-character-art" role="img" aria-label="SPACE CITY 居民"></span>';
  }
  const ANIMATED_POSES=new Set(['idle','walk','run','wave','hug','sit','read','dance','sleep','work','eat','talk','shop']);
  function spriteSignature(r){
    const m=r?.motion||{};
    return [r?.pose||'idle',r?.expression||'neutral',r?.age||24,r?.gender||'',m.action||'',m.facing||'down',JSON.stringify(r?.outfit||{})].join('|');
  }
  function sprite(r){
    if(window.LRSpaceCityAvatarArt?.render)return window.LRSpaceCityAvatarArt.render(r,0);
    return spriteFrame(r,0);
  }
  function cityMapBackdropSvg(area='中心城区',season='spring',weather='sunny'){
    const palettes={
      spring:{land:'#f5f0dc',grass:'#b9ca9b',grass2:'#d4d9ad',grass3:'#dfe2bd',water:'#9fc8cd',waterHi:'#e0eee5',road:'#dfc9a7',roadEdge:'#a88d72',accent:'#e4a9bd',leaf:'#8faa7b',leaf2:'#c3d09d'},
      summer:{land:'#f0edcf',grass:'#9cbd85',grass2:'#c4d394',grass3:'#dbe0ae',water:'#8fc1c7',waterHi:'#d7ece6',road:'#dec49a',roadEdge:'#a27f60',accent:'#f0c77c',leaf:'#6f9d67',leaf2:'#a9c681'},
      autumn:{land:'#f3e6d1',grass:'#c4ad83',grass2:'#d9bd91',grass3:'#e5d0a9',water:'#9fbfbe',waterHi:'#e4e9dd',road:'#ddc09d',roadEdge:'#a47d63',accent:'#d98f76',leaf:'#ad8058',leaf2:'#d3a66b'},
      winter:{land:'#f0eee6',grass:'#bdc9bd',grass2:'#d6dcd0',grass3:'#e4e8df',water:'#a9c8d0',waterHi:'#edf3ee',road:'#ddd9cf',roadEdge:'#a7a398',accent:'#d6b1bd',leaf:'#879c98',leaf2:'#c0ccc2'}
    };
    const c=palettes[season]||palettes.spring;
    let body='';
    // Portrait island terrain with softly layered meadow shelves and hand-painted edge contours.
    body+=artPath('M0 0 C105 23 188 8 270 22 C356 39 423 12 510 18 C605 24 681 4 760 0 L760 1200 L0 1200 Z',c.land,'none',0);
    body+=artPath('M-35 85 C74 34 167 52 225 99 C279 142 331 152 396 116 C475 72 565 57 632 103 C686 138 732 138 792 108 L792 280 C721 314 662 299 606 262 C538 217 474 217 405 260 C324 310 252 297 187 248 C119 198 56 199 -35 241 Z',c.grass,'none',0);
    body+=artPath('M-35 835 C48 787 128 786 202 827 C276 868 345 884 415 842 C486 799 561 781 634 825 C698 863 747 864 795 838 L795 1040 C722 1072 648 1055 583 1013 C507 965 441 965 370 1009 C287 1062 208 1047 135 1005 C66 966 18 975 -35 1002 Z',c.grass2,'none',0);
    body+=artPath('M0 1080 C99 1036 171 1050 243 1082 C317 1114 410 1125 485 1092 C564 1056 666 1061 760 1103 L760 1200 L0 1200 Z',c.grass3,'none',0);
    // Subtle cliff rims and meadow terraces add the soft diorama depth of a cozy island town.
    body+=artLine('M10 275 C88 248 151 253 211 292 M549 286 C621 253 690 260 748 289 M12 1031 C92 1000 160 1008 221 1040 M537 1038 C613 1003 690 1011 750 1043','#8fa77c',5,'opacity=".62"');
    body+=artLine('M18 285 C92 261 151 266 205 302 M553 298 C621 267 687 274 739 300 M20 1042 C93 1014 157 1020 214 1051 M544 1050 C613 1020 684 1027 738 1052','#e3e5c7',3,'opacity=".9"');
    // Curving river forms a recognizable central landmark; the bends leave space for a wooden bridge.
    body+=artPath('M-60 480 C60 420 126 436 200 490 C276 547 335 568 414 529 C495 489 545 438 622 455 C687 470 724 516 820 484 L820 634 C738 660 676 622 610 594 C542 565 493 589 431 632 C336 698 263 677 180 617 C100 560 44 558 -60 620 Z',c.waterHi,'none',0);
    body+=artPath('M-60 503 C57 450 124 464 192 514 C268 569 334 594 410 555 C494 512 551 466 619 480 C685 494 732 542 820 511 L820 601 C732 630 676 592 609 565 C542 539 495 558 436 598 C337 665 272 645 192 588 C111 531 51 532 -60 590 Z',c.water,'none',0);
    body+=artLine('M-30 520 C55 476 121 488 187 533 C265 588 334 612 412 575 C492 537 551 487 619 501 C684 515 730 558 790 536',c.waterHi,6,'opacity=".9"');
    body+=artLine('M-16 576 C62 548 111 551 178 591 M541 576 C598 552 652 559 719 592','#f4f6e8',3,'opacity=".58"');
    // Natural walking trails connect houses, shops, the bridge and the lower plaza.
    const trail='M-20 355 C82 327 154 338 222 378 C294 422 359 431 424 397 C499 358 564 333 633 367 C694 397 745 398 790 374';
    body+=artLine(trail,c.roadEdge,43);body+=artLine(trail,c.road,34);body+=artLine(trail,'#f7ecd7',2.5,'stroke-dasharray="9 17"');
    const lowerTrail='M-26 910 C73 864 145 873 216 911 C285 948 356 954 426 914 C500 872 565 865 633 902 C695 935 749 929 791 906';
    body+=artLine(lowerTrail,c.roadEdge,39);body+=artLine(lowerTrail,c.road,31);body+=artLine(lowerTrail,'#f7ecd7',2,'stroke-dasharray="9 17"');
    body+=artLine('M74 -20 C104 88 103 195 76 293 C52 382 53 458 99 516 M698 -15 C673 97 676 205 706 303 C735 393 730 469 682 522',c.roadEdge,27);
    body+=artLine('M74 -20 C104 88 103 195 76 293 C52 382 53 458 99 516 M698 -15 C673 97 676 205 706 303 C735 393 730 469 682 522',c.road,19);
    body+=artLine('M74 -20 C104 88 103 195 76 293 C52 382 53 458 99 516 M698 -15 C673 97 676 205 706 303 C735 393 730 469 682 522','#fff2dc',2,'stroke-dasharray="8 15"');
    // Lower meadow footpaths wind around gardens and the resident square.
    body+=artLine('M102 690 C158 735 210 772 271 794 C339 817 411 801 471 759 C536 714 594 705 669 744',c.roadEdge,28);
    body+=artLine('M102 690 C158 735 210 772 271 794 C339 817 411 801 471 759 C536 714 594 705 669 744',c.road,21);
    // Lily pond and quiet garden beds outside the main river bend.
    body+=artPath('M38 680 C70 635 157 631 205 664 C252 698 244 754 195 779 C132 812 51 788 28 741 C16 716 20 696 38 680 Z','#a8cbd0','#8daea2',3);
    body+=artPath('M53 693 C90 665 151 664 187 688 C215 710 205 744 173 759 C124 784 65 762 47 731 C39 716 42 703 53 693 Z','#8ebcc2','none',0);
    body+=artLine('M58 709 C93 688 145 688 176 705 M72 744 C105 761 146 760 174 743','#d9ede5',4,'opacity=".8"');
    for(const [x,y] of [[95,714],[146,739],[176,704]])body+=artPath(`M${x-8} ${y} Q${x} ${y-7} ${x+8} ${y} Q${x+3} ${y+8} ${x-5} ${y+6}Z`,'#8ca97e','#6f8d72',1.2);
    // Small planted beds frame the plaza without obstructing the resident walk lanes.
    const bed=(x,y,scale=1)=>{
      body+=`<g transform="translate(${x} ${y}) scale(${scale})">`;
      body+=artPath('M4 32 C10 7 55 -2 78 12 C94 23 82 49 53 52 C26 55 -1 49 4 32Z','#91a97d','#708b69',2.4);
      body+=artPath('M10 30 C23 11 50 6 72 19 C65 37 35 44 13 39Z','#c0cd9c','none',0);
      body+=artLine('M17 37 Q35 20 55 25 M38 42 Q51 22 71 22','#78956d',2);
      for(const [fx,fy,col] of [[24,15,c.accent],[50,11,'#f3dfb6'],[65,28,'#e7a8b5']]){
        body+=artPath(`M${fx} ${fy+7} C${fx-8} ${fy+3} ${fx-5} ${fy-6} ${fx} ${fy-4} C${fx+4} ${fy-9} ${fx+10} ${fy-1} ${fx+5} ${fy+6}Z`,col,'#a77c7d',1.1);
        body+=artPath(`M${fx+1} ${fy+1} Q${fx+4} ${fy-3} ${fx+6} ${fy+1} Q${fx+4} ${fy+4} ${fx+1} ${fy+1}Z`,'#fff0d0','none',0);
      }
      body+='</g>';
    };
    bed(35,130,.95);bed(575,140,.9);bed(24,955,1.05);bed(596,965,.95);bed(315,760,.75);
    // Mature trees with layered canopies and soft highlights.
    const tree=(x,y,k=1,col=c.leaf)=>{
      body+=`<g transform="translate(${x} ${y}) scale(${k})">`;
      body+=artPath('M43 97 C48 78 47 59 41 44 L59 44 C54 63 56 80 65 97Z','#987557','#715b4b',2.5);
      body+=artPath('M49 59 C22 63 8 48 16 29 C21 15 37 13 47 26 C50 7 72 0 85 15 C101 15 111 32 102 47 C94 64 69 67 49 59Z',col,'#718866',3);
      body+=artPath('M29 34 C31 22 43 21 48 31 C54 17 72 13 82 25 C91 24 99 32 94 42 C83 48 67 46 58 39 C49 52 33 49 29 34Z',c.leaf2,'none',0);
      body+=artLine('M30 32 Q38 23 47 35 M64 22 Q76 16 85 30 M69 49 Q81 42 94 45','#e5edcd',2.1,'opacity=".75"');
      if(season==='spring')body+=artPath('M22 24 C15 16 23 8 29 14 C33 4 42 9 40 18 C36 27 28 29 22 24Z',c.accent,'none',0);
      if(season==='autumn')body+=artPath('M71 33 C78 23 90 27 88 37 C84 45 74 45 71 33Z',c.accent,'none',0);
      if(season==='winter')body+=artPath('M18 23 Q48 2 79 18 Q93 25 101 39 Q80 31 66 37 Q45 23 18 23Z','#eef1e8','#d3ddd5',1.5);
      body+='</g>';
    };
    tree(82,92,.8);tree(174,174,.56);tree(536,91,.75);tree(636,177,.56);tree(64,852,.7);tree(174,1010,.52);tree(544,855,.75);tree(651,1012,.54);tree(337,102,.44);
    // Wooden arched bridge sits over the river; planks, railings and stone abutments are individually drawn.
    body+=artPath('M292 535 C317 495 353 479 381 480 C411 480 445 497 467 535 L460 570 C431 552 329 552 300 570Z','#b78e69','#765b4c',3.8);
    body+=artPath('M296 527 C326 500 350 490 381 490 C414 491 438 504 464 528 L455 543 C430 523 331 522 305 545Z','#ead1a9','#94745c',2.8);
    body+=artLine('M305 526 Q381 472 455 526 M316 523 L316 540 M338 506 L338 535 M360 494 L360 531 M383 490 L383 530 M406 495 L406 533 M429 508 L429 537 M448 522 L448 541','#87694f',2.5);
    body+=artPath('M286 559 Q302 548 315 557 L317 580 Q299 586 287 575Z','#b9a58c','#827363',2);
    body+=artPath('M446 557 Q460 548 476 559 L474 575 Q459 585 444 580Z','#b9a58c','#827363',2);
    // Riverbank reeds, stepping stones, tiny mushrooms and benches.
    for(const [rx,ry] of [[24,475],[45,502],[720,454],[739,480],[230,621],[520,621]]){
      body+=artLine(`M${rx} ${ry+20} Q${rx-5} ${ry+2} ${rx-2} ${ry-13} M${rx} ${ry+20} Q${rx+7} ${ry+2} ${rx+12} ${ry-10} M${rx} ${ry+20} L${rx+1} ${ry-18}`,'#789b78',2.6);
      body+=artPath(`M${rx-5} ${ry-8} Q${rx-10} ${ry-19} ${rx-3} ${ry-22} Q${rx+4} ${ry-18} ${rx-5} ${ry-8}Z M${rx+5} ${ry-5} Q${rx+9} ${ry-18} ${rx+15} ${ry-18} Q${rx+15} ${ry-7} ${rx+5} ${ry-5}Z`,'#b7c88d','#7e946e',1.3);
    }
    body+=artPath('M528 735 C550 719 596 718 618 735 L610 748 C584 755 548 753 528 735Z','#a97e60','#72574c',2.3);
    body+=artPath('M537 729 L541 711 M605 730 L610 710 M543 720 Q574 706 605 720','#d6b58d','#856a54',2.3);
    body+=artPath('M112 1128 C123 1110 150 1109 162 1128 C161 1146 121 1147 112 1128Z','#b68c70','#7a5d51',2.2);
    body+=artPath('M124 1125 Q138 1118 152 1125','#e1c49c','none',0);
    // District-specific center landmark subtly changes the island identity.
    if(area==='河畔公园'){
      body+=artPath('M274 170 C314 130 433 129 477 170 C510 202 492 260 441 277 C371 300 284 269 263 220 C255 201 260 183 274 170Z','#d8e1c2','#9bad87',3);
      body+=artPath('M315 183 C350 158 412 159 439 185 C463 207 450 238 416 249 C370 260 319 236 304 208Z','#9fc8cd','#84aaab',2.3);
      body+=artPath('M356 194 C375 181 399 181 413 194 C427 207 418 222 400 224 C378 226 355 213 356 194Z','#e6f0e6','none',0);
    }else if(area==='生活街区'){
      body+=artPath('M272 171 C312 136 433 137 478 173 C510 205 487 257 438 271 C367 289 287 267 265 221 C257 201 260 183 272 171Z','#e4d2b5','#b89d7e',3);
      body+=artPath('M294 196 Q372 160 456 195 M291 221 Q373 261 460 222','#fff0d8',4,'opacity=".8"');
      body+=artPath('M344 167 Q371 149 398 166 L392 187 L349 188Z','#d9af9d','#a27a69',1.8);
    }else if(area==='文创街区'){
      body+=artPath('M270 177 C313 138 432 139 477 179 C504 205 487 254 439 270 C373 292 289 266 266 224 C256 205 258 189 270 177Z','#e2d0d9','#ac93a2',3);
      body+=artPath('M321 190 C340 165 369 165 381 186 C392 208 373 228 350 225 C325 224 309 206 321 190Z','#dba8bb','#a67a91',2);
      body+=artPath('M410 186 Q436 172 454 190 L448 216 Q430 227 414 214Z','#b8c8ba','#8a9d8d',1.7);
    }
    // Season-specific ground dressing and weather atmosphere.
    if(season==='spring'){
      for(const [x,y] of [[246,340],[515,330],[201,875],[570,875],[350,1080],[680,690]])body+=artPath(`M${x} ${y} C${x-10} ${y-11} ${x-4} ${y-19} ${x+2} ${y-12} C${x+12} ${y-21} ${x+16} ${y-6} ${x+6} ${y+1} C${x+10} ${y+11} ${x-4} ${y+14} ${x} ${y+5} C${x-12} ${y+11} ${x-16} ${y-2} ${x} ${y-9}Z`,c.accent,'#c28e9e',1.1);
    }
    if(season==='summer'){
      for(const [x,y] of [[230,316],[532,322],[225,880],[550,875]])body+=artPath(`M${x} ${y} C${x-10} ${y-24} ${x-3} ${y-39} ${x+3} ${y-25} C${x+14} ${y-40} ${x+18} ${y-18} ${x+4} ${y-11} C${x+12} ${y+3} ${x-6} ${y+9} ${x} ${y}Z`,'#6f9c65','none',0);
    }
    if(season==='autumn'){
      for(const [x,y] of [[242,360],[520,347],[221,884],[560,890],[394,1067],[680,710]])body+=artPath(`M${x} ${y} Q${x-11} ${y-10} ${x-3} ${y-20} Q${x+1} ${y-12} ${x+7} ${y-21} Q${x+16} ${y-6} ${x+4} ${y+2} Q${x-3} ${y+8} ${x} ${y+15} Q${x-7} ${y+7} ${x} ${y}Z`,c.accent,'#b67c5f',1.2);
    }
    if(season==='winter'){
      body+=artPath('M0 0 L760 0 L760 34 C600 49 520 30 390 42 C250 53 105 35 0 49Z','rgba(255,255,255,.42)','none',0);
      body+=artPath('M0 1040 C130 1024 210 1047 310 1055 C430 1068 544 1038 650 1048 L760 1072 L760 1200 L0 1200Z','rgba(246,249,246,.48)','none',0);
    }
    if(weather==='rain')body+=artPath('M0 0 L760 0 L760 1200 L0 1200Z','rgba(97,126,140,.12)','none',0);
    if(weather==='snow'){
      for(let i=0;i<36;i++){const x=(i*137+29)%744,y=(i*83+41)%1170;body+=artPath(`M${x} ${y+4} C${x-2} ${y-1} ${x+2} ${y-5} ${x+5} ${y-1} C${x+8} ${y+4} ${x+3} ${y+7} ${x} ${y+4}Z`,'#fffdf5','#dce5e0',.8);}
    }
    return vectorData(vectorSvg('0 0 760 1200',body),'city-map:'+area+':'+season+':'+weather+':portrait-v1');
  }

  function mapDecorSvgData(type='tree',season='spring'){
    const palettes={spring:['#567f59','#78a873','#b7cb86','#eab6c5'],summer:['#3e7048','#5c965d','#92b877','#eed48d'],autumn:['#926347','#bd8751','#d7a45e','#d98c72'],winter:['#607783','#8ca7ad','#c1d0cb','#f1eee4']};
    const [dark,mid,light,accent]=palettes[season]||palettes.spring;
    const ink='#5d554f';let body='';
    if(type==='tree')body=[
      artPath('M42 91 C38 79 39 68 43 56 C35 58 27 54 24 46 C31 45 35 47 40 49 C30 40 30 29 38 22 C43 30 46 35 47 43 C49 29 57 19 66 17 C67 28 64 37 58 46 C68 39 78 39 85 44 C79 54 70 58 59 58 C65 67 66 80 62 91 Z',mid,ink,3),
      artPath('M48 91 C49 78 50 66 50 52 C53 66 53 80 55 91 Z','#946d53',ink,2),
      artPath('M35 43 C39 37 45 36 49 40 M59 29 C63 32 64 37 62 42 M26 51 C32 54 36 53 40 50', 'none',light,3),
      artPath('M47 18 C50 9 57 5 64 7 C66 14 61 20 55 22 Z',accent,'none',0)
    ].join('');
    else if(type==='flower')body=[
      artPath('M46 84 C43 70 47 58 50 44 C54 60 54 71 53 84 Z','#73936a',ink,2),
      artPath('M49 63 C38 51 28 52 23 58 C31 68 41 69 49 63 M52 70 C63 56 73 56 78 62 C70 73 60 76 52 70','#91ab78',ink,2),
      artPath('M17 90 C20 78 31 75 50 77 C69 74 81 79 84 90 C68 97 32 97 17 90 Z','#a97e68',ink,3),
      artPath('M49 45 C39 36 41 26 49 23 C55 30 55 38 49 45 M49 45 C53 31 64 26 71 33 C69 43 59 48 49 45 M49 45 C36 49 26 43 30 34 C39 31 47 37 49 45 M49 45 C49 56 40 62 32 56 C33 47 40 42 49 45 M49 45 C58 55 70 55 73 47 C67 38 57 38 49 45 Z',accent,ink,2),
      artPath('M46 43 C46 36 52 33 57 37 C59 43 54 48 49 48 Z','#f4dfaa',ink,1.5)
    ].join('');
    else if(type==='lamp')body=[
      artPath('M39 89 C45 81 45 58 44 42 L57 42 C56 61 57 81 64 89 Z','#77818a',ink,3),
      artPath('M24 40 C28 28 34 19 49 16 C64 19 71 28 76 40 C62 47 39 47 24 40 Z','#d5b98e',ink,3),
      artPath('M33 34 C38 25 44 22 50 22 C58 24 63 29 67 35 C58 39 42 39 33 34 Z','#ffe7b4','#a58967',2),
      artPath('M28 93 C36 86 63 86 71 93 C62 99 38 99 28 93 Z','#7e6a61',ink,2),
      artLine('M42 27 C46 22 54 22 59 27','#fff4d8',2)
    ].join('');
    else if(type==='bench')body=[
      artPath('M13 48 C17 38 30 34 49 36 C68 34 82 38 87 48 L83 57 C63 62 34 62 16 57 Z','#b9855e',ink,3),
      artPath('M17 62 C33 66 68 66 84 62 L81 76 C62 82 36 82 19 76 Z','#8e624b',ink,3),
      artPath('M24 76 C24 83 22 87 20 92 M76 76 C76 83 78 87 80 92','#755342',5),
      artLine('M24 46 C40 42 63 42 77 46 M25 67 C42 70 61 70 76 67','#e3b58a',2)
    ].join('');
    else if(type==='bush')body=[
      artPath('M12 82 C7 70 14 59 25 56 C21 43 30 33 42 36 C47 20 62 19 68 34 C82 29 91 42 84 54 C96 62 91 78 81 83 C61 91 31 91 12 82 Z',mid,ink,3),
      artPath('M24 58 C30 44 40 45 46 53 M53 43 C62 34 73 41 73 51 M31 74 C44 64 53 67 59 77 M63 75 C72 65 81 68 83 74','none',light,4),
      artPath('M37 48 C41 39 48 38 53 43 C50 51 43 53 37 48 Z',accent,'none',0)
    ].join('');
    else if(type==='fountain')body=[
      artPath('M12 72 C25 61 73 61 87 72 C85 87 73 94 49 94 C26 94 14 86 12 72 Z','#9bbdc1',ink,3),
      artPath('M20 71 C32 64 67 64 79 71 C65 78 34 78 20 71 Z','#d8e8de','#638b91',2),
      artPath('M45 64 C38 49 42 38 49 28 C57 38 61 50 53 64 Z','#83c5ce','#577f88',2),
      artPath('M48 28 C42 19 45 11 51 6 C58 14 57 22 52 29 Z','#cbe9e5','#729ca0',2),
      artLine('M27 68 C32 51 38 49 42 47 M62 48 C70 53 73 60 74 67','#b6e1df',3)
    ].join('');
    else body=[
      artPath('M45 89 C48 74 48 57 48 39 L58 39 C57 58 58 76 62 89 Z','#916e54',ink,3),
      artPath('M13 15 C25 4 72 4 85 15 L81 50 C62 59 36 59 17 50 Z','#e9d5b3',ink,3),
      artPath('M21 19 C36 12 63 12 77 19 L74 43 C58 49 39 49 24 43 Z',accent,ink,2),
      artLine('M31 28 C43 24 58 24 68 28 M34 37 C45 34 55 34 64 37','#fff4dd',2)
    ].join('');
    const svg=vectorSvg('0 0 100 104',body);
    return vectorData(svg,'decor:'+type+':'+season);
  }
  const MAP_DECOR={
    '中心城区':[['tree',5,16],['tree',91,18],['flower',7,79],['lamp',92,76],['bench',15,91],['bush',84,91]],
    '生活街区':[['tree',6,15],['flower',91,18],['bench',8,88],['lamp',92,83],['bush',13,46],['tree',88,53]],
    '河畔公园':[['tree',5,13],['fountain',90,20],['bench',8,86],['flower',91,84],['bush',17,18],['lamp',80,91]],
    '文创街区':[['tree',6,16],['sign',91,18],['lamp',8,88],['flower',91,86],['bench',18,14],['bush',82,50]]
  };
  function mapDecorationMarkup(area,season){
    return (MAP_DECOR[area]||MAP_DECOR['中心城区']).map(([type,x,y],i)=>`<span class="sc-map-decoration sc-decor-${type}" style="left:${x}%;top:${y}%;--sc-decor-delay:${(i*.23).toFixed(2)}s"><img src="${mapDecorSvgData(type,season)}" alt="" draggable="false"></span>`).join('');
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
  function buildingSvgMarkup(type='home'){
    const ink='#5b4650',wall=({home:'#f3e6d1',cafe:'#f5e5cf',shop:'#e8eee4',school:'#e8eadf',bakery:'#f7e7d0',library:'#eee7d8',flower:'#f4e6e9',teahouse:'#eee3cf',boutique:'#f5e5eb',gallery:'#eee8f2',cinema:'#e5e2ed',market:'#f3e6d4',apartment:'#eee9e5'}[type]||'#f6e6c8'),roof=({home:'#a97c78',cafe:'#c58e78',shop:'#8eaa9d',school:'#8b9eae',bakery:'#d59c77',library:'#9a947d',flower:'#c28ba0',teahouse:'#a58f70',boutique:'#bf8fa5',gallery:'#a698b3',cinema:'#70718f',market:'#ca956a',apartment:'#9b95aa'}[type]||'#a97772'),wood='#956c58',glass='#a9cbd0';
    const accent={home:'#d7a8b0',cafe:'#cf987b',shop:'#9fbab1',park:'#84a77e',school:'#9aaac0',studio:'#b29ab1',bakery:'#d59a7d',library:'#9e987c',flower:'#d9a9bc',teahouse:'#b49a78',pier:'#8fb6bd',plaza:'#96b58b',boutique:'#c99db2',gallery:'#b3a5bd',cinema:'#6b7189',market:'#d3a06f',apartment:'#a6a1bb'}[type]||'#b59aaa';
    let body='';
    if(type==='park'||type==='plaza'){
      body+=artPath('M21 118 C18 88 33 64 56 58 C55 37 74 19 94 24 C114 11 139 27 138 48 C160 57 166 84 148 101 C153 121 132 135 111 132 L50 132 C34 132 24 127 21 118 Z','#90ad79',ink,4);
      body+=artPath('M75 127 C81 105 80 83 78 62 L99 62 C96 88 98 108 106 127 Z','#977452',ink,3);
      body+=artPath('M13 136 C39 119 139 119 165 136 C151 151 39 153 13 136 Z','#d9c7a5',ink,3);
      body+=artLine('M39 84 C48 64 62 62 73 72 M112 59 C127 49 141 57 146 71 M46 111 C65 99 82 103 94 112','#d7e1bd',3);
    }else if(type==='pier'){
      body+=artPath('M10 115 C33 101 140 101 169 115 L162 143 C126 155 56 155 17 143 Z','#a98768',ink,4);
      body+=artPath('M23 110 C31 76 49 48 87 42 C126 45 151 75 158 110 Z','#a8cbd0',ink,3);
      body+=artLine('M35 99 C61 77 119 77 145 99 M51 68 C69 57 109 57 128 69','#fff0d6',3);
      body+=artPath('M87 44 C83 26 96 12 107 5 C120 22 112 37 101 46 Z','#d4dce0',ink,2);
    }else{
      // Main facade, deep eaves and a softly curved shingled roof.
      const roofSilhouette=({home:'M5 61 Q31 21 63 16 Q88 -3 116 16 Q154 20 175 61 Q141 52 90 54 Q39 52 5 61Z',cafe:'M4 59 Q18 38 43 36 Q57 17 90 21 Q124 17 138 36 Q162 38 176 59 Q135 54 90 55 Q45 54 4 59Z',shop:'M8 56 L25 30 L155 30 L172 56 Q130 50 90 52 Q48 50 8 56Z',school:'M12 58 L90 8 L168 58 L151 61 L90 29 L29 61Z',bakery:'M5 59 Q14 24 45 30 Q52 7 88 17 Q116 5 135 30 Q165 25 175 59 Q131 52 90 54 Q43 52 5 59Z',library:'M14 59 L25 35 L90 7 L155 35 L166 59 L145 59 L90 28 L35 59Z',flower:'M8 60 Q10 37 33 31 Q45 8 68 22 Q91 1 112 22 Q141 8 151 31 Q171 38 172 60 Q130 51 90 54 Q45 51 8 60Z',teahouse:'M2 60 Q45 43 45 22 Q90 -6 135 22 Q135 43 178 60 Q130 52 90 53 Q50 52 2 60Z',boutique:'M8 58 Q26 20 90 16 Q154 20 172 58 L145 55 Q90 47 35 55Z',gallery:'M9 59 L27 27 L153 27 L171 59 Q133 53 90 53 Q47 53 9 59Z',cinema:'M7 58 Q27 31 51 37 L51 22 Q90 2 129 22 L129 37 Q153 31 173 58Z',market:'M7 58 Q17 31 47 35 Q60 11 90 20 Q120 11 133 35 Q163 31 173 58Z',apartment:'M14 59 L14 32 Q90 -1 166 32 L166 59 Q130 50 90 52 Q50 50 14 59Z'}[type]||'M9 57 C27 23 59 9 90 9 C124 9 154 25 171 57 C147 51 33 51 9 57 Z');
      body+=artPath(roofSilhouette,roof,ink,5);
      body+=artPath('M14 55 C39 43 141 43 166 55 L160 68 C126 61 54 61 20 68 Z',shadeRoom(roof,18),'#77545a',3);
      for(let x=27;x<160;x+=17)body+=artLine(`M${x} 30 C${x+5} 25 ${x+9} 25 ${x+14} 30 M${x-3} 43 C${x+4} 38 ${x+10} 38 ${x+17} 43`,'#e3b9a0',2);
      body+=artPath('M19 66 C50 58 130 58 161 66 L156 142 C122 153 57 153 24 142 Z',wall,ink,5);
      body+=artPath('M25 73 C58 66 121 66 155 73 L151 134 C119 143 62 143 29 134 Z',shadeRoom(wall,-8),'#b69a7e',2);
      // Siding detail and warm timber trim.
      for(let y of [83,96,110,124])body+=artLine(`M31 ${y} C66 ${y-3} 112 ${y-3} 148 ${y}`,'#d4b995',1.8);
      body+=artPath('M14 68 C26 72 29 82 28 95 L26 138 C17 134 11 127 12 115 Z','#b68d72',ink,3);
      body+=artPath('M153 73 C166 70 170 83 168 98 L165 136 C157 139 151 133 151 121 Z','#b68d72',ink,3);
      // Left window with curved upper frame, divided panes and curtains.
      body+=artPath('M34 82 C36 72 47 66 59 68 C71 67 81 74 83 84 L81 112 C67 119 48 119 35 112 Z',wood,ink,3);
      body+=artPath('M40 84 C42 75 49 73 58 74 C68 73 75 78 77 85 L75 108 C64 113 51 113 41 108 Z',glass,'#7d9290',2);
      body+=artPath('M39 80 C31 86 31 101 39 112 L45 110 L45 77 Z','#e2aeb8','#8e6870',2);
      body+=artPath('M78 80 C86 87 86 101 78 112 L72 110 L72 77 Z','#e2aeb8','#8e6870',2);
      body+=artLine('M58 74 C57 84 57 98 58 112 M41 94 C51 92 66 92 76 94','#f3e9d7',2.4);
      body+=artLine('M46 79 C52 75 66 75 71 81','#f5ffff',2);
      // Right window and planter details.
      body+=artPath('M101 83 C104 72 113 67 125 68 C139 67 147 74 148 84 L146 112 C134 119 114 119 102 112 Z',wood,ink,3);
      body+=artPath('M108 85 C110 76 117 73 126 74 C136 73 141 79 142 85 L140 108 C129 113 117 113 109 108 Z',glass,'#7d9290',2);
      body+=artPath('M106 80 C98 86 98 101 106 112 L112 110 L112 77 Z','#e3b4bb','#8e6870',2);
      body+=artPath('M144 80 C152 87 152 101 144 112 L138 110 L138 77 Z','#e3b4bb','#8e6870',2);
      body+=artLine('M125 74 C124 85 124 98 125 112 M109 94 C119 92 132 92 141 94','#f3e9d7',2.4);
      body+=artLine('M114 79 C120 75 133 75 138 81','#f5ffff',2);
      // Arched entry door with inset panels, brass handle and stone step.
      body+=artPath('M76 140 L77 99 C78 84 85 79 92 79 C101 79 106 88 106 100 L107 141 Z',wood,ink,3);
      body+=artPath('M82 137 L83 101 C84 89 88 86 92 86 C98 86 101 92 101 102 L101 137 Z','#c18f70','#72554b',2);
      body+=artPath('M88 105 C90 99 95 99 97 105 L97 128 C94 132 90 132 88 128 Z','#d5aa84','#795f53',1.8);
      body+=artPath('M98 113 C101 110 104 112 103 116 C102 119 99 119 98 116 Z','#e8cc8b','#8a725c',1.2);
      body+=artPath('M64 141 C83 135 104 135 119 141 L116 150 C100 155 80 155 66 150 Z','#c6a080',ink,3);
      // Shop signboard and little awning vary by venue.
      body+=artPath('M57 54 C67 48 111 48 123 54 L121 70 C105 75 75 75 59 70 Z','#f5e3c8','#8c6c62',2.5);
      body+=artLine('M68 59 C81 55 99 55 112 59 M74 66 C85 64 97 64 106 66',accent,2.3);
      if(['cafe','bakery','market','boutique'].includes(type)){
        body+=artPath('M27 64 C51 58 129 58 153 64 L149 78 C121 84 58 84 31 78 Z',accent,ink,2.5);
        for(let x=39;x<150;x+=18)body+=artPath(`M${x} 63 C${x+6} 61 ${x+12} 61 ${x+16} 63 L${x+14} 78 C${x+8} 81 ${x+4} 81 ${x} 78 Z`,x%2?'#f5e4cf':'#e4b1bb','#8e6971',1.3);
      }
      if(type==='library'){body+=artPath('M22 63 L90 39 L158 63 L153 72 L90 50 L27 72Z','#d8ceb8',ink,2);body+=artPath('M37 75 L45 75 L45 130 L37 130Z','#d6c7a9','#8b7866',1.4);body+=artPath('M135 75 L143 75 L143 130 L135 130Z','#d6c7a9','#8b7866',1.4);body+=artPath('M56 77 Q90 63 124 77 L121 111 Q90 123 59 111Z','#9ebfc1',ink,2.3);body+=artPath('M75 86 L87 86 L87 109 L75 109Z','#d4a875','#795f53',1.3);body+=artPath('M92 86 L104 86 L104 109 L92 109Z','#b5a3c2','#795f53',1.3);}
      if(type==='flower'){body+=artPath('M20 72 Q90 54 160 72 L156 86 Q90 69 24 86Z','#d8b3bf',ink,2);for(const [fx,fy] of [[38,72],[62,68],[90,65],[118,68],[142,72]]){body+=artPath(`M${fx} ${fy} C${fx-7} ${fy-8} ${fx-4} ${fy-17} ${fx} ${fy-12} C${fx+4} ${fy-19} ${fx+10} ${fy-8} ${fx+4} ${fy-1}Z`,['#e9a8bd','#efd18e','#b7c9a2'][Math.floor(fx/2)%3],ink,1.2);}}
      if(type==='teahouse'){body+=artPath('M20 64 Q50 50 90 59 Q130 50 160 64 L156 74 Q90 67 24 74Z','#b99571',ink,2);body+=artPath('M143 82 Q155 72 164 85 L160 108 Q150 113 143 103Z','#e6c7a0',ink,1.8);body+=artLine('M153 76 L153 68 M145 94 L161 94','#8b6e5b',1.8);}
      if(type==='gallery'){body+=artPath('M44 83 Q90 64 136 83 L132 122 Q90 135 48 122Z','#a9c6c7',ink,2.3);body+=artPath('M59 91 L121 91 L118 116 L62 116Z','#efe3cb','#85736b',1.4);body+=artPath('M70 111 Q76 96 82 111 Q90 94 98 111 Q107 97 113 111Z','#c4a6bf','none',0);}
      if(type==='apartment'){body+=artPath('M23 64 L23 43 Q90 17 157 43 L157 64Z','#eee2d3',ink,2);for(const [xx,yy] of [[39,78],[81,78],[123,78],[39,108],[123,108]]){body+=artPath(`M${xx} ${yy} L${xx+19} ${yy} L${xx+19} ${yy+20} L${xx} ${yy+20}Z`,'#a8cbd0',ink,1.4);body+=artLine(`M${xx+9} ${yy} L${xx+9} ${yy+20}`,'#f5f0e2',1.2);}}
      if(type==='cafe'){body+=artPath('M17 66 Q90 58 163 66 L158 79 Q90 85 22 79Z','#e7c7a6',ink,2);}
      if(type==='flower'){body+=artPath('M74 51 C68 39 78 29 88 36 C95 24 108 31 107 43 C105 56 85 60 74 51Z','#e5a8bb',ink,2);}
      if(type==='bakery'){body+=artPath('M72 20 Q78 9 87 17 Q96 8 103 19 Q115 14 119 28 Q103 35 85 31Z','#edc98c',ink,1.7);}
      if(type==='cinema'){body+=artPath('M40 66 L140 66 L137 81 L43 81Z','#f1d69d',ink,2);for(let x=48;x<137;x+=15)body+=artPath(`M${x} 67 L${x+8} 67 L${x+8} 80 L${x} 80Z`,'#f7f0db','#a27d72',.8);}
      if(type==='boutique'){body+=artPath('M18 66 L162 66 L157 78 L23 78Z','#f0d9df',ink,2);}
      // Window boxes, leaves and small hand-painted florals.
      body+=artPath('M34 113 C44 109 73 109 83 113 L80 121 C66 125 50 125 37 121 Z','#a37c62',ink,2);
      body+=artPath('M101 113 C112 109 137 109 148 113 L145 121 C132 125 117 125 104 121 Z','#a37c62',ink,2);
      for(const [x,y] of [[43,110],[57,109],[71,111],[111,110],[126,109],[139,111]]){
        body+=artPath(`M${x} ${y} C${x-7} ${y-11} ${x-2} ${y-17} ${x+2} ${y-9} C${x+8} ${y-18} ${x+12} ${y-8} ${x+3} ${y} Z`,['#8fa87b','#b1bd85','#d8a6b5'][Math.floor(x)%3], '#748469',1.1);
      }
      body+=artPath('M12 146 C48 139 132 139 168 146 L166 154 C128 161 51 161 14 154 Z','#a98a72','#765b56',2.5);
    }
    if(type==='bakery')body+=artPath('M65 19 C75 11 101 11 111 19 C105 28 76 28 65 19 Z','#f2d9a6',ink,2);
    if(type==='library'){
      body+=artPath('M42 87 C49 81 55 82 60 87 L58 104 C52 108 47 107 42 103 Z','#c99b69','#76584f',1.5);
      body+=artPath('M112 87 C119 81 126 82 132 87 L130 104 C122 108 117 107 112 103 Z','#a78cab','#76584f',1.5);
    }
    if(type==='flower')body+=artPath('M81 54 C77 42 85 34 92 39 C99 31 110 37 109 48 C106 59 93 63 81 54 Z','#e9b2c3','#8a6571',2);
    if(type==='cafe'){
      body+=artPath('M145 24 C160 18 172 26 171 40 C170 53 156 57 145 49Z','#f4e2c9',ink,2.2);
      body+=artPath('M151 29 C158 23 165 28 165 36 C165 43 157 47 151 42Z','#a97968','none',0);
      body+=artLine('M157 27 Q161 19 166 23','#fff1d9',2);
    }else if(type==='school'){
      body+=artPath('M73 20 L90 2 L107 20 L103 52 L77 52Z','#e9ddc3',ink,2.5);
      body+=artPath('M86 8 L94 8 L94 32 L86 32Z','#b6c7bd',ink,1.5);
      body+=artPath('M90 3 L90 -5 L109 0 L90 6Z','#d89eaa',ink,1.5);
      body+=artPath('M79 116 Q90 106 101 116 L99 135 L81 135Z','#e7d8b5',ink,1.5);
    }else if(type==='library'){
      body+=artPath('M74 58 L90 35 L106 58Z','#e4d6bb',ink,2);
      body+=artPath('M82 58 L82 70 M90 58 L90 70 M98 58 L98 70', 'none','#8b7866',2);
      body+=artPath('M53 90 L60 86 L66 90 L65 108 L54 108Z','#c99b69','#76584f',1.3);
    }else if(type==='bakery'){
      body+=artPath('M71 19 C73 9 84 8 88 17 C96 8 107 16 104 26 C100 34 79 33 71 19Z','#e9c58f',ink,1.8);
      body+=artLine('M79 17 Q84 12 89 18 M91 19 Q97 13 101 20','#fff0ce',1.6);
    }else if(type==='boutique'){
      body+=artPath('M63 81 L63 110 M117 81 L117 110 M61 86 Q90 79 119 86', 'none','#8b6a70',2);
      body+=artPath('M70 89 L84 89 L82 108 L72 108Z','#d7a8b7',ink,1.2);
      body+=artPath('M91 87 L105 87 L103 108 L93 108Z','#a6b9ad',ink,1.2);
      body+=artPath('M58 79 Q90 70 122 79 L119 84 Q90 77 61 84Z','#f1e5d6',ink,1.3);
    }else if(type==='cinema'){
      body+=artPath('M54 57 Q90 42 126 57 L126 71 Q90 61 54 71Z','#f1d4a8',ink,2);
      for(let x=64;x<120;x+=11)body+=artPath(`M${x} 58 L${x+5} 57 L${x+5} 68 L${x} 67Z`,'#f6f0db','#a27d72',.8);
      body+=artPath('M79 88 Q90 80 101 88 L100 104 L80 104Z','#778899',ink,1.5);
    }else if(type==='teahouse'){
      body+=artPath('M139 36 C152 24 165 31 163 47 C161 60 146 62 139 52Z','#e3c7a0',ink,2);
      body+=artLine('M151 25 L151 31 M151 52 L151 61 M142 44 Q151 49 160 44','#946f5d',1.5);
    }else if(type==='apartment'){
      body+=artPath('M28 72 L28 41 Q90 18 152 41 L152 72Z','#f4ead7',ink,2);
      for(let x=43;x<146;x+=25){body+=artPath(`M${x} 84 L${x+15} 84 L${x+15} 103 L${x} 103Z`,'#a9cbd0',ink,1.5);body+=artLine(`M${x-2} 106 L${x+17} 106`,'#956e59',2);}
    }
    const svg=vectorSvg('0 0 180 170',body);
    return `<img class="sc-building-vector-art" src="${vectorData(svg,'building:'+type)}" alt="${esc(type)} illustrated venue" draggable="false">`;
  }

  function roomBackdropSvgData(type='studio'){
    const palettes={
      home:['#f7e8cc','#d6b38a','#936c5e','#dca2ad','#fff1d8'],apartment:['#f2e9df','#c4a98e','#7d6b69','#bba9c5','#fff2df'],
      cafe:['#f4e0ca','#b98a68','#78584e','#d9a16e','#fff0d9'],shop:['#e8eee5','#c6b59c','#798b83','#cf9fb0','#fff5de'],
      park:['#e0eccb','#b4c68f','#698a66','#e3bf80','#f8f0d9'],school:['#e7eee2','#c7b896','#748e83','#9ab4c4','#fff2d8'],
      studio:['#eee1e9','#bea0ad','#7a6474','#b8a6c7','#fff2df'],bakery:['#fae4ca','#c58d68','#8c5e50','#e0ae7c','#fff1d8'],
      library:['#e9e5d1','#b9a17a','#66745d','#b08d74','#fff3d9'],flower:['#f7e3e6','#c69aa0','#83916f','#e4a9bf','#fff2dd'],
      teahouse:['#e7e9d5','#bca17b','#7b7057','#cfb78e','#fff4df'],pier:['#dcebed','#a7c6c6','#718b91','#e7cda5','#fff5e1'],
      plaza:['#f0e9d3','#c9b58c','#8e805e','#a8c6c4','#fff4dd'],market:['#f8e5ca','#c79565','#795748','#e1ab74','#fff4d7'],
      boutique:['#f5e1e9','#cba3b4','#89677c','#d9b5c6','#fff1df'],gallery:['#eeeae0','#c8bdaa','#827a70','#b9a6bf','#fff4e1'],
      cinema:['#686d83','#514c65','#34384c','#c6a27b','#e6d5c0']
    };
    const [wall,floor,trim,accent,cream]=palettes[type]||palettes.studio;
    const defs=`<defs><linearGradient id="sc-wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${cream}"/><stop offset=".86" stop-color="${wall}"/><stop offset="1" stop-color="${trim}"/></linearGradient><linearGradient id="sc-floor" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${floor}"/><stop offset="1" stop-color="${shadeRoom(floor,-14)}"/></linearGradient><linearGradient id="sc-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#c8e2e3"/><stop offset=".6" stop-color="#a8cbd0"/><stop offset="1" stop-color="#f4e8d2"/></linearGradient></defs>`;
    let body='';
    body+=artPath('M18 14 C112 2 690 2 782 14 L790 438 C675 449 120 449 10 438 Z','url(#sc-wall)','#6d5458',9);
    body+=artPath('M14 351 C170 340 629 340 786 351 L792 548 C652 562 145 560 8 548 Z','url(#sc-floor)','#765a54',7);
    body+=artLine('M18 353 C196 346 611 346 782 353 M18 369 C210 362 600 362 782 369','#8f6d61',6);
    // Hand-drawn wood floor seams and grain, deliberately irregular rather than tiled blocks.
    for(let y=390;y<548;y+=34){body+=artLine(`M20 ${y} C180 ${y-5} 315 ${y+5} 430 ${y} S665 ${y-4} 780 ${y+2}`,'#a17c67',2,'opacity=".72"')}
    for(let x=80;x<780;x+=104){body+=artLine(`M${x} 374 C${x-7} 408 ${x+8} 438 ${x} 469 M${x+52} 470 C${x+45} 495 ${x+57} 520 ${x+50} 548`,'#a17c67',1.8,'opacity=".42"')}
    // Wallpaper panel seams and floral wallpaper engraving.
    for(let x=42;x<770;x+=62){body+=artLine(`M${x} 43 C${x-3} 110 ${x+4} 195 ${x} 333`,'#d8c4a7',2,'opacity=".52"')}
    for(let x=58;x<760;x+=125){body+=artPath(`M${x} 90 C${x-12} 78 ${x-8} 65 ${x} 60 C${x+9} 66 ${x+12} 79 ${x} 90 C${x-10} 100 ${x-9} 111 ${x} 117 C${x+11} 110 ${x+12} 98 ${x} 90 Z`,'none','#d5bea5',1.6,'opacity=".55"')}
    // Twin windows with sculpted frames, glass reflections and gathered curtains.
    for(const x of [72,565]){
      body+=artPath(`M${x} 83 C${x+30} 69 ${x+135} 69 ${x+166} 83 L${x+161} 237 C${x+124} 249 ${x+41} 249 ${x+5} 237 Z`,'#8d625c','#654e52',7);
      body+=artPath(`M${x+13} 95 C${x+43} 84 ${x+119} 84 ${x+153} 95 L${x+149} 221 C${x+113} 231 ${x+51} 231 ${x+17} 221 Z`,'url(#sc-glass)','#f5e8d2',7);
      body+=artPath(`M${x+17} 162 C${x+56} 151 ${x+111} 151 ${x+149} 162 L${x+149} 221 C${x+112} 230 ${x+52} 230 ${x+17} 221 Z`,'#bdd0b0','none',0);
      body+=artPath(`M${x+17} 96 C${x+37} 111 ${x+36} 139 ${x+18} 158 L${x+18} 218 C${x+5} 209 ${x+1} 190 ${x+3} 165 C${x+2} 130 ${x+4} 108 ${x+17} 96 Z`,'#d88f9d','#825b68',4);
      body+=artPath(`M${x+150} 96 C${x+130} 111 ${x+133} 139 ${x+150} 158 L${x+150} 218 C${x+164} 208 ${x+168} 188 ${x+166} 164 C${x+167} 130 ${x+163} 108 ${x+150} 96 Z`,'#d88f9d','#825b68',4);
      body+=artPath(`M${x+10} 235 C${x+55} 248 ${x+120} 248 ${x+157} 235 C${x+147} 253 ${x+27} 253 ${x+10} 235 Z`,'#f7e9d2','#8b6b61',3);
      body+=artLine(`M${x+89} 94 C${x+84} 135 ${x+84} 184 ${x+89} 224 M${x+17} 160 C${x+53} 155 ${x+114} 155 ${x+150} 160`,'#f8f0dd',5);
      body+=artPath(`M${x+35} 246 C${x+56} 237 ${x+113} 237 ${x+134} 246 C${x+121} 260 ${x+50} 260 ${x+35} 246 Z`,'#b68a70','#715a54',3);
      body+=artPath(`M${x+61} 240 C${x+67} 220 ${x+83} 218 ${x+89} 237 C${x+96} 216 ${x+110} 222 ${x+114} 240 Z`,'#76956e','#5c755e',2);
    }
    // Center mantel and fireplace, built from individually contoured illustrated paths.
    body+=artPath('M315 93 C354 79 446 79 485 93 L479 112 C430 104 370 104 321 112 Z','#b68469','#74564f',5);
    body+=artPath('M328 113 C359 104 442 104 471 113 L468 289 C426 301 371 301 331 289 Z','#e3c8a6','#74564f',6);
    body+=artPath('M349 143 C369 129 430 129 451 143 L450 270 C425 282 376 282 350 270 Z','#604b4d','#463d47',6);
    body+=artPath('M354 257 C374 236 422 235 445 257 C421 276 378 277 354 257 Z','#a57459','#4e454b',3);
    body+=artPath('M382 257 C364 236 379 220 389 206 C388 226 403 230 402 205 C423 225 420 244 403 259 Z','#f0b36e','#a56a55',2);
    body+=artPath('M390 250 C385 239 395 232 398 221 C408 237 408 245 400 253 Z','#ffe4a7','#bd8156',2);
    body+=artPath('M300 290 C352 278 449 278 500 290 L495 313 C440 325 355 325 304 313 Z','#a47d69','#674f50',5);
    body+=artLine('M322 119 C366 112 432 112 465 119 M319 133 C361 124 435 124 476 133','#f7e9d2',3);
    // wall clock, picture frame, shelf, and a warm hanging light.
    body+=artPath('M249 113 C251 88 273 83 288 98 C304 114 293 139 273 143 C254 143 245 130 249 113 Z','#ead3b5','#70565a',4);
    body+=artLine('M273 96 C269 110 270 120 281 124 M273 113 L273 99','#72575b',3);
    body+=artPath('M343 27 C376 19 423 19 456 27 L452 77 C420 85 380 85 347 77 Z','#c18b8b','#765456',4);
    body+=artPath('M357 37 C380 31 420 31 441 37 L438 68 C412 74 383 74 360 68 Z','#f4dfc9','#98706b',3);
    body+=artPath('M394 43 C386 34 373 41 380 51 C385 59 394 63 400 68 C407 61 420 53 419 45 C417 36 405 36 400 44 Z','#d78695','#995f6c',2);
    body+=artPath('M514 140 C553 132 590 132 625 140 L621 153 C585 159 550 158 517 153 Z','#966d56','#624f4c',4);
    for(const [x,c] of [[532,'#c89a83'],[563,'#9eaf9d'],[594,'#d9b77d']])body+=artPath(`M${x} 131 C${x-8} 115 ${x-4} 105 ${x+5} 102 C${x+14} 109 ${x+12} 120 ${x+7} 132 Z`,c,'#6f5a57',2);
    body+=artPath('M386 15 C392 22 407 22 414 15 L410 0 L391 0 Z','#d9b88a','#7c6756',2);
    // oval woven rug in foreground.
    body+=artPath('M167 414 C219 350 581 344 646 411 C682 455 632 515 407 522 C201 526 111 477 167 414 Z','#d9c5b6','#987f77',5);
    body+=artPath('M191 417 C244 370 555 365 620 414 C648 447 602 493 405 500 C225 503 150 466 191 417 Z','#efe2c7','#b19287',4);
    body+=artLine('M215 427 C279 392 518 390 590 425 M205 462 C293 494 525 492 620 459','#c5a4a1',3);
    body+=artPath('M354 430 C374 408 432 408 452 431 C432 454 374 454 354 430 Z','#dfabb8','#976f7e',3);
    // baseboard with carved floral trim.
    body+=artPath('M14 333 C186 324 614 324 787 333 L785 356 C620 348 186 348 14 356 Z','#bc8e75','#765b56',4);
    body+=artLine('M24 340 C180 333 621 333 777 340 M24 348 C183 342 619 342 777 348','#eed4b0',2);
    // type-specific illustrated wall features.
    if(type==='library'){
      body+=artPath('M174 68 C190 55 216 55 230 68 L229 315 C211 324 190 324 174 315 Z','#8a6a55','#594a49',4);
      for(let y of [121,178,235,289])body+=artPath(`M179 ${y} C194 ${y-5} 210 ${y-5} 225 ${y} L224 ${y+8} C207 ${y+12} 193 ${y+12} 180 ${y+8} Z`,'#b88965','#70584f',2);
      for(let x=185;x<220;x+=10)body+=artPath(`M${x} 94 C${x-3} 84 ${x+4} 78 ${x+7} 85 L${x+8} 116 C${x+4} 122 ${x-1} 119 ${x} 112 Z`,['#a7b6a7','#b88e83','#d6b57b'][Math.floor(x/10)%3],'#6e5a55',1.5);
    }else if(type==='cafe'||type==='bakery'){
      body+=artPath('M155 229 C190 212 262 212 290 229 L286 298 C244 312 190 312 159 298 Z','#9a6d56','#614d49',4);
      body+=artPath('M165 232 C196 220 250 220 280 232 L276 271 C241 281 201 281 168 271 Z','#b8d0cb','#6f7771',3);
      for(let x=181;x<267;x+=28)body+=artPath(`M${x} 247 C${x-5} 232 ${x+16} 227 ${x+21} 243 C${x+18} 256 ${x+1} 258 ${x} 247 Z`,'#e7b98a','#8f6553',2);
    }else if(type==='flower'){
      body+=artPath('M166 253 C200 238 251 239 283 253 L278 304 C240 319 203 319 169 304 Z','#9d7864','#68554f',4);
      for(let x=188;x<272;x+=27)body+=artPath(`M${x} 242 C${x-11} 228 ${x-1} 213 ${x+6} 216 C${x+13} 219 ${x+13} 234 ${x} 242 M${x+1} 228 C${x-7} 216 ${x-13} 204 ${x-5} 200 C${x+8} 202 ${x+8} 215 ${x+1} 228 Z`,'#d99eb2','#8a6670',2);
    }else if(type==='cinema'){
      body+=artPath('M185 94 C251 83 548 83 613 94 L608 251 C511 266 288 266 190 251 Z','#34384c','#232b3b',6);
      body+=artPath('M205 112 C292 101 508 101 593 112 L589 230 C499 244 302 244 210 230 Z','#8ba1b2','#d9c1b0',3);
    }
    const svg=vectorSvg('0 0 800 560',body,defs);
    return vectorData(svg,'room:'+type);
  }
  function shadeRoom(hex,delta){const n=parseInt(String(hex).replace('#',''),16);if(!Number.isFinite(n))return hex;const r=clamp((n>>16)+delta,0,255),g=clamp(((n>>8)&255)+delta,0,255),b=clamp((n&255)+delta,0,255);return '#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}
  function furnitureSvgMarkup(name){
    const n=String(name||'');const ink='#5b4750',wood='#b78562',light='#e4bb91',cream='#fff0d8';let body='';
    const wide=/床(?!头柜)|沙发|单椅|座椅|长椅|餐桌|茶桌/.test(n);
    if(/床(?!头柜)/.test(n))body=[
      artPath('M12 27 C18 16 38 11 58 12 C93 9 137 12 163 23 C170 26 172 35 168 42 L164 83 C129 93 47 94 15 83 C9 73 9 42 12 27 Z','#8f654f',ink,4),
      artPath('M18 30 C36 21 135 19 160 29 L156 78 C126 87 50 87 20 78 Z','#f1dfc5','#a7836c',3),
      artPath('M22 31 C29 24 46 23 54 29 C62 35 61 49 54 55 C43 61 28 56 23 48 Z','#fff3df','#bca08a',2.5),
      artPath('M61 29 C70 23 88 23 96 29 C104 35 103 49 96 55 C85 61 68 57 62 49 Z','#fff3df','#bca08a',2.5),
      artLine('M27 34 C35 29 46 29 51 34 M66 34 C74 29 85 29 91 34','#fffdf6',2),
      artPath('M103 29 C121 25 146 26 159 31 L156 76 C138 83 116 83 100 77 C107 63 109 45 103 29 Z','#dca0ad','#986b76',2.5),
      artPath('M111 35 C122 40 136 41 151 35 M108 48 C123 55 139 55 155 48 M105 62 C122 68 140 68 157 61','#f2ced1','#aa7781',2),
      artPath('M118 47 C125 39 139 39 145 47 C139 54 125 55 118 47 Z','#eac1c3','#b47c82',1.5),
      artPath('M14 78 C50 88 124 90 166 78 L163 89 C124 100 48 99 16 89 Z','#a77a5f',ink,3),
      artLine('M20 25 C54 13 125 14 157 24 M31 82 C68 90 117 90 150 82','#f7e7d2',2)
    ].join('');
    else if(/沙发|单椅|座椅|长椅/.test(n))body=[
      artPath('M13 39 C19 23 38 17 53 22 C78 14 113 16 132 24 C151 18 166 29 169 44 L166 79 C160 91 143 94 129 88 C93 98 51 96 29 88 C13 92 7 76 13 39 Z','#906b65',ink,4),
      artPath('M20 38 C32 27 47 28 59 34 C78 28 112 28 130 35 C144 29 157 34 161 46 L158 72 C141 82 121 82 105 76 C77 83 45 82 23 74 Z','#d8aab1','#795d5d',3),
      artPath('M29 39 C43 31 56 34 67 42 L65 68 C52 77 39 75 27 67 Z','#f1d9cf','#ae8883',2),
      artPath('M73 39 C90 33 111 34 123 41 L122 69 C106 78 87 77 72 69 Z','#f1d9cf','#ae8883',2),
      artPath('M132 40 C145 34 154 39 157 48 L155 67 C149 75 137 75 128 69 Z','#f1d9cf','#ae8883',2),
      artLine('M34 44 C44 39 53 41 59 47 M79 43 C91 39 107 40 116 45 M137 45 C144 42 150 45 153 51','#fff1e8',2.4),
      artPath('M17 75 C48 88 122 89 161 75 L159 87 C119 102 49 100 20 88 Z','#a87968',ink,3),
      artLine('M26 87 C24 94 24 98 28 102 M149 87 C151 95 151 98 147 102','#795744',4)
    ].join('');
    else if(/书架|图书墙|借阅/.test(n))body=[
      artPath('M17 12 C31 5 70 5 84 13 L82 145 C63 153 36 153 18 145 Z','#8f674f',ink,5),
      artPath('M25 21 C39 16 62 16 76 21 L74 137 C61 143 39 143 27 137 Z','#c29169','#6d554c',3),
      ...[45,78,111].map(y=>artPath(`M25 ${y} C42 ${y-4} 61 ${y-4} 76 ${y} L75 ${y+7} C59 ${y+11} 42 ${y+11} 26 ${y+7} Z`,'#9c704f','#6d554c',2)),
      ...Array.from({length:12},(_,i)=>{const x=29+(i%4)*11,y=25+Math.floor(i/4)*34,h=12+(i%3)*3;return artPath(`M${x} ${y+h} C${x-2} ${y+5} ${x+1} ${y-2} ${x+6} ${y} L${x+7} ${y+h-1} C${x+5} ${y+h+2} ${x+1} ${y+h+2} ${x} ${y+h} Z`,['#9eac9c','#d5a278','#b69fbd','#d7c18c'][i%4],'#69564f',1.5)}),
      artLine('M32 50 C42 47 59 47 69 50 M32 83 C42 80 59 80 69 83 M32 116 C42 113 59 113 69 116','#edcea6',2),
      artPath('M12 145 C33 151 69 151 89 145 L88 155 C64 162 34 162 12 155 Z','#795846',ink,2.5)
    ].join('');
    else if(/衣柜|饰品柜|展示柜|陈列架|鞋架|服装架|鲜花展示|床头柜/.test(n))body=[
      artPath('M13 21 C24 8 74 8 88 21 L83 145 C63 155 35 155 17 145 Z','#a97a5b',ink,5),
      artPath('M22 28 C37 18 63 18 78 28 L74 136 C60 143 39 143 25 136 Z','#d7b18b','#76594e',3),
      artLine('M49 27 C49 65 50 101 49 138 M29 61 C41 57 58 57 71 61 M29 96 C42 92 57 92 70 96','#8c6654',3),
      artPath('M32 54 C28 67 35 80 43 82 C48 70 43 58 32 54 Z','#d69eb1','#76585e',2),
      artPath('M57 54 C53 65 58 78 66 80 C72 68 68 57 57 54 Z','#9dbbc0','#5d7477',2),
      artPath('M44 102 C40 91 45 86 51 86 C58 87 61 94 57 103 Z','#e1c18a','#8b705a',2),
      artLine('M30 37 C43 31 59 31 71 37 M30 126 C44 131 58 131 70 126','#f5e0c2',2),
      artPath('M40 75 C42 68 47 66 49 73 C52 66 57 69 58 76 C53 82 45 82 40 75 Z','#d6b47d','#87694f',1.5)
    ].join('');
    else if(/桌|台|工作台|料理台|茶炉|收银台|售票亭|菜单/.test(n))body=[
      artPath('M9 35 C26 17 151 17 169 35 L165 56 C126 68 51 68 13 56 Z','#d8ae81',ink,5),
      artPath('M16 51 C53 65 124 66 162 51 L156 132 C124 145 51 145 22 132 Z','#98694f',ink,4),
      artPath('M24 67 C58 77 118 77 151 67 L148 120 C115 132 62 132 28 120 Z','#b98762','#72554c',2),
      artPath('M34 37 C42 25 54 24 63 36 C72 25 86 26 95 37 C82 44 50 45 34 37 Z','#f2e5d0','#987968',2),
      artPath('M104 37 C111 25 124 25 131 37 C122 45 112 45 104 37 Z','#d9b7a2','#987968',2),
      artLine('M26 60 C63 74 117 73 153 60 M38 83 C49 87 58 87 68 84 M104 84 C116 87 129 86 140 82','#edcba5',2)
    ].join('');
    else if(/喷泉|花坛|盆栽|花桶|浇水|树/.test(n))body=[
      artPath('M15 106 C30 94 69 94 85 106 L78 145 C61 155 39 155 22 145 Z','#a87963',ink,4),
      artPath('M22 107 C38 100 63 100 78 107 L73 119 C58 126 41 126 27 119 Z','#caa184','#876a5c',2),
      artPath('M48 102 C41 77 42 55 49 34 C58 57 58 81 53 102 Z','#73936a',ink,2),
      artPath('M48 70 C26 62 21 48 31 42 C45 45 51 56 48 70 M52 74 C63 51 79 50 81 61 C74 75 63 80 52 74','#8eae7c',ink,2),
      artPath('M49 40 C39 30 42 18 50 15 C59 24 57 34 49 40 M49 39 C56 22 70 22 75 31 C70 43 58 45 49 39 Z','#d8a7bc',ink,2),
      artLine('M26 111 C40 117 60 117 74 111','#e8c9ab',2)
    ].join('');
    else if(/灯|钟|公告牌|画作墙|黑板|电影屏幕/.test(n))body=[
      artPath('M15 24 C34 11 68 11 85 24 L81 112 C62 124 37 124 19 112 Z','#8f6e61',ink,5),
      artPath('M24 32 C41 23 60 23 76 32 L73 103 C59 112 41 112 27 103 Z','#e8d9c3','#76605a',3),
      artPath('M33 48 C43 39 59 40 68 49 C60 66 42 69 33 48 Z','#b5c8c1','#7a7770',2),
      artLine('M33 80 C44 73 57 73 68 80 M38 91 C46 88 55 88 62 91','#b38a76',3),
      artLine('M44 119 C45 131 44 140 42 149 M56 119 C56 131 57 140 58 149','#80604e',5)
    ].join('');
    else body=[
      artPath('M17 62 C25 39 73 39 83 62 L78 127 C61 144 36 144 20 127 Z','#b18a72',ink,5),
      artPath('M26 67 C40 53 60 53 74 67 L70 113 C58 126 42 126 30 113 Z','#e6cfb2','#8a6b5b',3),
      artPath('M34 82 C41 72 58 72 65 82 M35 102 C46 108 55 108 65 102','#b98478',2)
    ].join('');
    const viewBox=wide?'0 0 180 110':'0 0 100 170';
    const svg=vectorSvg(viewBox,body);
    return `<img class="sc-furniture-vector-art" src="${vectorData(svg,'furniture:'+n)}" alt="${esc(n)} 插画" draggable="false">`;
  }

  function furnitureList(type){
    const lists={
      home:[['床',24,64],['床头柜',75,52],['餐桌',75,77],['书架',24,34],['盆栽',91,73]],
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
  function renderCityList(){
    const box=$('scCityList');if(!box)return;
    box.innerHTML=worlds.length?worlds.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map((w,i)=>{
      const residents=(w.residents||[]).length,season=w.settings?.season||'spring';
      return `<article class="sc-city-card sc-city-card-new"><div class="sc-city-card-art sc-season-${esc(season)}"><span class="sc-card-sun"></span><span class="sc-card-house"></span><span class="sc-card-tree"></span><span class="sc-card-river"></span><span class="sc-card-bloom">✿</span></div><div class="sc-city-card-copy"><small>MY LITTLE WORLD · ${String(i+1).padStart(2,'0')}</small><b>${esc(w.name)}</b><span>${residents} 位居民 · ${esc(dateLabel(w.worldNow||w.createdAt))}</span></div><div class="sc-city-card-actions"><button class="sc-btn sc-primary" data-sc-action="enter-city" data-id="${esc(w.id)}">继续生活 <span>→</span></button><button class="sc-btn sc-soft" data-sc-action="export-one" data-id="${esc(w.id)}">备份</button></div></article>`;
    }).join(''):'<div class="sc-empty-world"><span>☁</span><b>这里还没有小镇</b><p>创建你的居民，挑选喜欢的穿搭，去一座全新的小岛生活吧。</p><button class="sc-btn sc-primary" data-sc-action="new-city">创建我的第一座小镇</button></div>';
  }
  function renderContactChoices(){
    const box=$('scContactChoices');if(box){const list=people();box.innerHTML=list.length?list.map(p=>`<label class="sc-choice"><input type="checkbox" value="${esc(p.id)}"><span><b>${esc(p.name)}</b><br><small>${esc(p.role||'主页 CHAR')}</small></span></label>`).join(''):'<div class="sc-note">现在可以先独自开始生活，之后再从主页邀请 CHAR 加入。</div>'}
    const sel=$('scPersonaSelect');if(sel){sel.innerHTML='<option value="">自定义居民</option>'+personas().map(p=>`<option value="${esc(p.id)}">${esc(p.name||'未命名自设')}</option>`).join('');}
  }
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
  function createCity(){
    const setup=creatorDraft||createCreatorDraft();
    const name=($('scNewCityName')?.value||'').trim()||'云朵岛';
    const playerSetup={name:($('scPlayerName')?.value||userName()||'我').trim(),gender:setup.gender||'female',age:clamp($('scPlayerAge')?.value||setup.age||24,1,100),outfit:clone(setup.outfit||DEFAULT_OUTFIT)};
    const ids=[...document.querySelectorAll('#scContactChoices input:checked')].map(x=>x.value);
    const w=worldTemplate(name,ids,'',playerSetup);
    worlds.push(w);activeId=w.id;world=w;
    persist().then(ok=>{if(ok){renderCityList();openWorld(w.id);notify('小镇已经准备好，欢迎回家！')}else notify('小镇创建失败，请检查浏览器存储。')});
  }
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
    const mapHeight=Math.max(660,Math.min(790,640+buildings.length*7));
    if(town){
      town.dataset.area=activeArea;
      town.dataset.season=world.settings.season||world.map.season||'spring';
      town.dataset.weather=world.settings.weather||world.map.weather||'sunny';
      town.style.setProperty('background-image',`url("${cityMapBackdropSvg(activeArea,world.settings.season||'spring',world.settings.weather||'sunny')}")`,'important');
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
      const defaultPositions=[[22,22],[50,20],[78,24],[22,66],[50,70],[78,66],[34,43],[67,45],[50,88]];
      b.innerHTML=buildings.map((item,index)=>{
        const pos=defaultPositions[index%defaultPositions.length];
        const px=clamp(Number(item.x)||pos[0],21,79),py=clamp(Number(item.y)||pos[1],16,78);
        const width=buildings.length>6?132:152;
        return `<div class="sc-building-wrap sc-building-wrap-illustrated" data-sc-building-wrap="${esc(item.id)}" style="--x:${px}%;--y:${py}%;--sc-building-width:${width}px;--sc-building-depth:${index%3}">
          <button class="sc-building" data-sc-building="${esc(item.id)}" aria-label="进入${esc(item.name)}">
            <span class="sc-building-art">${buildingSvgMarkup(resolveBuildingType(item))}</span>
            <b>${esc(item.name)}</b><small>${esc(item.open||'全天')}</small>
          </button>
          ${isUserCreatedBuilding(item)?`<button class="sc-building-delete" data-sc-action="delete-building" data-id="${esc(item.id)}" aria-label="删除${esc(item.name)}">×</button>`:''}
        </div>`;
      }).join('');
      b.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;pointer-events:none;z-index:4;';
      b.querySelectorAll('.sc-building-wrap').forEach(w=>{w.style.pointerEvents='none'});
      b.querySelectorAll('.sc-building').forEach(btn=>{btn.style.pointerEvents='auto'});
      b.querySelectorAll('.sc-building-delete').forEach(btn=>{btn.style.pointerEvents='auto'});
    }
    cacheLivingMapLayout();
    const sprites=$('scSprites');
    sprites.innerHTML=world.residents.map((r,i)=>{
      const saved=r.position||{x:24+(i%4)*18,y:56+Math.floor(i/4)*9};
      const p={x:clamp(saved.x,10,90),y:clamp(saved.y,36,89)};
      return `<button class="sc-sprite" style="left:${p.x}%;top:${p.y}%;--sc-walk-delay:${(i*.35).toFixed(2)}s" data-sc-resident="${esc(r.id)}" data-sc-render-key="${esc(spriteSignature(r))}" aria-label="${esc(r.name)}">${sprite(r)}<span class="sc-sprite-label">${esc(r.name)}</span></button>`;
    }).join('');
    fillController();
  }
  function renderLatestLogs(){const box=$('scLatestLogs');if(!box||!world)return;box.innerHTML=(world.logs||[]).slice(0,3).map(l=>`<div class="sc-log"><b>${esc(l.title)}</b><small>${esc(timeLabel(l.at))} · ${esc(l.kind||'生活')}</small><p>${esc(l.detail)}</p></div>`).join('')||'<div class="sc-note">居民正在熟悉这座城市。</div>'}
  function fillController(){const s=$('scControllerSelect');if(!s||!world)return;s.innerHTML=world.residents.map(r=>`<option value="${esc(r.id)}">${esc(r.name)} · ${r.kind==='user'?'用户':r.kind==='char'?'CHAR':'NPC'}</option>`).join('');controlResidentId=world.currentController||world.residents.find(r=>r.kind==='user')?.id||world.residents[0]?.id||'';s.value=controlResidentId}
  function enterInterior(id){const b=world.map.buildings.find(x=>x.id===id);if(!b)return;interiorBuildingId=id;world.currentLocation=id;const moving=currentResident(controlResidentId);if(moving){moving.buildingId=id;moving.status='在 '+b.name+' 活动';moveResident(moving,50,83);moving.roomPosition={x:50,y:91};livingMotion(moving).occupiedFurniture='';setResidentAction(moving,'idle','neutral',moving.status)}persist();$('space').classList.add('sc-city-immersive');$('scWorld').hidden=true;$('scInterior').hidden=false;$('scInteriorName').textContent=b.name;const roomType=resolveBuildingType(b);const room=$('scRoom');room.dataset.buildingType=roomType;room.dataset.buildingId=b.id;room.style.setProperty('background-image',`url("${roomBackdropSvgData(roomType)}")`,'important');room.style.setProperty('background-size','100% 100%','important');room.style.setProperty('background-position','center','important');room.style.setProperty('background-repeat','no-repeat','important');$('scRoomFurniture').innerHTML=furnitureList(roomType).map((f,i)=>{const x=Number.isFinite(Number(f[1]))?f[1]:18+(i%3)*32;const y=Number.isFinite(Number(f[2]))?f[2]:38+Math.floor(i/3)*28;return `<button class="sc-furniture" style="left:${x}%;top:${y}%" data-sc-furniture="${esc(f[0])}" aria-label="与${esc(f[0])}互动"><span class="sc-furniture-art">${furnitureSvgMarkup(f[0])}</span><span class="sc-furniture-label">${esc(f[0])}</span></button>`}).join('');renderInteriorResidents();} 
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
  function clothingArt(slot,item,color,baseResident){
    if(window.LRSpaceCityAvatarArt?.thumbnail)return window.LRSpaceCityAvatarArt.thumbnail(baseResident,slot,item,color);
    return '<span class="sc-cloth-model-preview">'+sprite(baseResident)+'</span>';
  }
  function closetModal(id,slot='hair'){
    const r=currentResident(id||selectedResidentId);if(!r)return;
    const previousSlot=closetSlot,previousResident=$('scModalBody')?.dataset?.closetResident||'';
    const sheetBefore=$('scModal')?.querySelector('.sc-sheet');const previousScroll=sheetBefore?.scrollTop||0;
    const preserveScroll=previousSlot===slot&&previousResident===r.id;
    selectedResidentId=r.id;closetSlot=slot;
    const genderKey=residentGenderKey(r);
    const cats=[['hair','发型','✦'],['top','上衣','▱'],['bottom','下装','▤'],...(genderKey==='male'?[]:[['dress','连衣裙','♧']]),['outer','外套','◇'],['shoes','鞋履','⌑'],['accessory','配饰','✧'],['sleep','睡衣','☾'],['face','捏脸','☻']];
    if(genderKey==='male'&&closetSlot==='dress')closetSlot='top';
    const activeCat=cats.find(c=>c[0]===closetSlot)||cats[0];
    const selectedItem=closetSlot==='sleep'?(r.wardrobe.sleepOutfit?.sleepwear||'sleep-set'):(r.outfit[closetSlot]||'');
    const selectedAccessories=new Set([...(r.outfit.accessoryLayers||[]),...(r.outfit.accessory&&r.outfit.accessory!=='acc-none'?[r.outfit.accessory]:[])]);
    const itemIsSelected=item=>closetSlot==='accessory'?selectedAccessories.has(item):selectedItem===item;
    const colorKey={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[closetSlot];
    const colorOutfit=closetSlot==='sleep'?(r.wardrobe.sleepOutfit||r.outfit):r.outfit;const selectedColorItem=closetSlot==='accessory'?[...selectedAccessories][0]||'acc-earrings':(closetSlot==='sleep'?(colorOutfit.sleepwear||'sleep-set'):selectedItem);const currentColor=closetSlot==='face'?(r.outfit.skin||SKIN_TONES[1]):closetSlot==='hair'?(r.outfit.hairColor||'#493d4c'):(colorOutfit.customColors?.[closetSlot]||window.LRSpaceCityAvatarArt?.defaultColor?.(closetSlot,selectedColorItem)||colorOutfit[colorKey]||COLORS[0]);
    const wardrobeItems=wardrobeCatalog(closetSlot,r);
    const thumbnailColor=closetSlot==='hair'?currentColor:'';
    const choices=wardrobeItems.map(([item,label])=>{const active=itemIsSelected(item);return `<button class="sc-clothes-item ${active?'active':''}" data-sc-cloth="${item}" data-slot="${closetSlot}"><span class="sc-cloth-thumb">${clothingArt(closetSlot,item,thumbnailColor,r)}</span><span class="sc-cloth-name">${esc(label)}</span><span class="sc-cloth-check">${closetSlot==='accessory'?(active?'✓ 已佩戴':'＋ 叠戴'):(active?'✓':'试穿')}</span></button>`}).join('');
    const previewSprite=closetSlot==='sleep'?sprite({...r,outfit:{...(r.wardrobe.sleepOutfit||r.outfit),isSleeping:true}}):sprite(r);
    const faceGroups=[['faceShape','脸型',[['oval','鹅蛋脸'],['round','圆脸'],['soft-square','柔和方脸']]],['eyeShape','眼型',[['almond','杏眼'],['round','圆眼'],['narrow','细长眼'],['down','下垂眼']]],['browShape','眉形',[['soft','自然眉'],['straight','平眉'],['arched','弯眉']]],['noseStyle','鼻型',[['soft','柔和鼻'],['tiny','小巧鼻'],['straight','直鼻']]],['mouthStyle','唇形',[['natural','自然唇'],['soft','柔和唇'],['full','饱满唇']]],['bodyShape','体型预设',[['balanced','自然匀称'],['slim','纤细'],['feminine','柔和曲线'],['masculine','结实轮廓'],['full','丰盈']]]];
    const faceEditor=faceGroups.map(([key,label,opts])=>`<div class="sc-face-feature"><b>${label}</b><div>${opts.map(([v,n])=>`<button class="${(r.outfit[key]||DEFAULT_OUTFIT[key]||'auto')===v?'active':''}" data-sc-face-feature="${key}" data-sc-face-value="${v}">${n}</button>`).join('')}</div></div>`).join('');
    const ageBand=Number(r.age)<=12?'儿童':Number(r.age)<=19?'青少年':Number(r.age)<=34?'青年':Number(r.age)<60?'成年':'老年';
    const genderRaw=String(r.gender||'').trim();const genderIsMale=/男/.test(genderRaw)||/^(male|man|boy|m)$/i.test(genderRaw);const genderIsFemale=/女/.test(genderRaw)||/^(female|woman|girl|f)$/i.test(genderRaw);const genderLabel=genderIsMale?'男性':genderIsFemale?'女性':'自动适配';
    const rangeField=(key,label,min,max,step,defaultValue=1)=>`<div class="sc-face-feature"><b>${label} · ${Number(r.outfit[key]??defaultValue).toFixed(2)}</b><input class="sc-face-range" data-sc-face-range="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${Number(r.outfit[key]??defaultValue)}"></div>`;
    const faceRanges=`<div class="sc-face-range-groups"><section class="sc-face-range-section"><h4>五官精细调整</h4><div class="sc-face-range-grid">${rangeField('eyeSize','眼睛大小',.72,1.42,.04,1.22)}${rangeField('eyeSpacing','眼距',.72,1.32,.04)}${rangeField('eyeHeight','眼睛高度',-18,18,1,0)}${rangeField('eyeTilt','眼尾倾斜',-10,10,1,0)}${rangeField('eyeRoundness','眼型圆润度',.68,1.42,.04,1)}${rangeField('browAngle','眉毛角度',-10,10,1,0)}${rangeField('browHeight','眉眼距离',-16,16,1,0)}${rangeField('browThickness','眉毛粗细',.55,1.65,.05,1)}${rangeField('noseWidth','鼻翼宽度',.65,1.5,.05,1)}${rangeField('noseLength','鼻梁长度',.68,1.42,.04,1)}${rangeField('noseBridge','鼻梁高度',.7,1.3,.025,1)}${rangeField('lipFullness','唇部饱满度',.65,1.55,.05,1)}${rangeField('faceWidth','脸部宽度',.82,1.2,.02)}${rangeField('jawWidth','下颌宽度',.82,1.2,.02)}${rangeField('cheekFullness','脸颊饱满度',.75,1.3,.025)}${rangeField('chinLength','下巴长度',.8,1.25,.025)}${rangeField('mouthWidth','嘴唇宽度',.75,1.3,.025)}</div></section><section class="sc-face-range-section"><h4>身体比例调整</h4><div class="sc-face-range-grid">${rangeField('bodyWidth','整体体型宽度',.78,1.26,.02)}${rangeField('bodyHeight','身高比例',.88,1.14,.02)}${rangeField('shoulderWidth','肩宽',.78,1.24,.02)}${rangeField('chestWidth','胸围',.78,1.24,.02)}${rangeField('waistWidth','腰围',.78,1.28,.02)}${rangeField('hipWidth','胯宽',.78,1.28,.02)}${rangeField('armWidth','手臂围度',.78,1.28,.02)}${rangeField('thighWidth','腿部围度',.78,1.28,.02)}${rangeField('legLength','腿长',.86,1.16,.02)}</div></section></div>`;
    const eyeColors=['#51404d','#4d6d69','#6688a6','#8c6c98','#9a7155','#3b526f'];
    const eyePalette=`<div class="sc-face-feature"><b>瞳色</b><div class="sc-color-row">${eyeColors.map(c=>`<button class="sc-color-swatch ${String(r.outfit.eyeColor||'#51404d')===c?'active':''}" style="--swatch:${c};background:${c}" data-sc-eye-color="${c}" aria-label="瞳色 ${c}"></button>`).join('')}</div></div>`;
    const genderEditor=`<div class="sc-face-feature"><b>人物性别</b><div><button class="${genderIsFemale?'active':''}" data-sc-body-gender="女性">女性</button><button class="${genderIsMale?'active':''}" data-sc-body-gender="男性">男性</button><button class="${!genderIsMale&&!genderIsFemale?'active':''}" data-sc-body-gender="">自动</button></div></div>`;
    const ageStages=[['child','儿童',9],['teen','青少年',16],['young','青年',25],['adult','成年',42],['elder','老年',68]];
    const ageEditor=`<div class="sc-face-feature"><b>年龄阶段</b><div>${ageStages.map(([v,n,a])=>`<button class="${ageBand===n?'active':''}" data-sc-age-stage="${v}">${n}</button>`).join('')}</div></div>`;
    const itemChoices=closetSlot==='face'?`<div class="sc-face-editor"><div class="sc-face-feature sc-face-body-summary"><b>人物基底自动适配</b><p>${genderLabel} · ${ageBand} · ${Number(r.age)||24} 岁</p><small>按性别与年龄阶段切换独立人物轮廓；脸部、肩胸腰胯、四肢围度与身高参数会实时调整身体轮廓和服装版型；每个角色的表情会继续使用自己的五官。</small></div>${genderEditor}${ageEditor}${faceEditor}${faceRanges}${eyePalette}<p class="sc-note">表情会沿用这张脸的眼型、眉形、瞳色和脸型，只改变五官状态；不会用 Emoji 替换人物脸部。</p></div>`:choices;
    const outfitLabel=closetSlot==='accessory'?[...selectedAccessories].map(id=>wardrobeLabel(id)).filter(Boolean).join(' + ')||'自定义搭配':(wardrobeItems.find(([key])=>key===selectedItem)?.[1]||wardrobeLabel(selectedItem)||'自定义搭配');
    $('scModalTitle').textContent=r.name+' · Q版人物衣柜';$('scModalKicker').textContent='CHIBI CHARACTER · STYLE STUDIO';$('scModal').hidden=false;openModal='衣柜';
    $('scModalBody').dataset.closetResident=r.id;
    $('scModalBody').innerHTML=`<div class="sc-modal-content sc-closet-content sc-character-atelier" data-active-slot="${esc(closetSlot)}">
      <section class="sc-closet-stage"><div class="sc-closet-stage-top"><span>CHIBI CHARACTER · LIVE FITTING</span><span class="sc-closet-live">${genderKey==='male'?'♂ MEN STUDIO':genderKey==='female'?'♀ WOMEN STUDIO':'✦ MIXED STUDIO'} · LIVE PREVIEW</span></div><div class="sc-closet-mirror"><div class="sc-closet-mirror-glow"></div><div class="sc-closet-avatar">${previewSprite}</div><div class="sc-closet-plinth"></div></div><div class="sc-closet-caption"><div><small>正在试穿</small><b>${esc(outfitLabel)}</b></div><span class="sc-closet-star">✧</span></div></section>
      <section class="sc-closet-section"><div class="sc-closet-section-head"><div><small>COLLECTION</small><h3>挑选单品</h3></div><span>${closetSlot==='face'?'五官与体型实时编辑':wardrobeItems.length+' 件可选'}</span></div><div class="sc-closet-categories">${cats.map(([k,n,ico])=>`<button class="${closetSlot===k?'active':''}" data-sc-slot="${k}"><i>${ico}</i><span>${n}</span></button>`).join('')}</div><div class="sc-closet-picked"><b>${activeCat[1]} · ${genderKey==='male'?'男装系列':genderKey==='female'?'女装系列':'通用系列'}</b><span>${closetSlot==='accessory'?'点选可叠戴多件配饰 · 再次点击可取下':'选择单品 · 即时试穿'}</span></div><div class="sc-clothes-grid ${closetSlot==='face'?'sc-face-grid':''}">${itemChoices}</div></section>
      <section class="sc-closet-section sc-color-section"><div class="sc-closet-section-head"><div><small>COLOR PALETTE</small><h3>${closetSlot==='face'?'肤色选择':'专属配色'}</h3></div><span>${closetSlot==='face'?SKIN_TONES.length+' 种肤色':COLORS.length+' 种颜色'}</span></div><div class="sc-color-row">${(closetSlot==='face'?SKIN_TONES:COLORS).map(c=>`<button class="sc-color-swatch ${currentColor===c?'active':''}" style="--swatch:${c};background:${c}" data-sc-color="${c}" data-slot="${closetSlot}" aria-label="选择颜色 ${c}"></button>`).join('')}${['top','bottom','dress','outer','shoes','accessory','sleep'].includes(closetSlot)?`<button type="button" class="sc-color-reset" data-sc-color-reset="${closetSlot}">原色</button>`:''}</div></section>
      <section class="sc-closet-section"><div class="sc-closet-section-head"><div><small>MY LOOKBOOK</small><h3>我的穿搭收藏</h3></div><span>${(r.wardrobe.presets||[]).length} 套</span></div><div class="sc-closet-presets">${(r.wardrobe.presets||[]).map((p,i)=>`<button class="sc-lookbook-card" data-sc-outfit-preset="${i}"><span>${sprite({...r,outfit:p.outfit})}</span><b>${esc(p.name)}</b><small>点击套用</small></button>`).join('')||'<div class="sc-closet-empty">还没有收藏穿搭。完成搭配后，可以保存到这里。</div>'}</div></section>
      <div class="sc-closet-actions"><button class="sc-btn sc-soft" data-sc-action="save-outfit">＋ 保存搭配</button><button class="sc-btn sc-soft" data-sc-action="share-outfit">分享穿搭</button><button class="sc-btn ${r.wardrobe.auto===false?'sc-soft':'sc-primary'}" data-sc-action="toggle-auto-outfit">${r.wardrobe.auto===false?'开启自动换装':'自动换装：开启'}</button></div><button class="sc-btn sc-primary sc-full sc-closet-done" data-sc-action="close-modal">完成搭配</button></div>`;
    const sheetAfter=$('scModal')?.querySelector('.sc-sheet');
    if(sheetAfter)sheetAfter.scrollTop=preserveScroll?previousScroll:0;
  }
  function applyClothing(slot,id){const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;r.outfit[slot]=id;if(slot==='dress'&&id){r.outfit.top='';r.outfit.lowerWearMode='dress';}if(slot==='bottom'&&id){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='top'&&id){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);drawClosetRefresh();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents();persist();}
  function drawClosetRefresh(){const id=$('scModalBody').dataset.closetResident;closetModal(id,closetSlot)}
  function saveOutfit(){const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;const n=prompt('给这套穿搭取个名字：','我的搭配');if(!n)return;r.wardrobe.presets=r.wardrobe.presets||[];r.wardrobe.presets.push({name:n.slice(0,30),outfit:clone(r.outfit),createdAt:now()});persist();closetModal(r.id,closetSlot);notify('穿搭已保存。')}
  function shareOutfit(){const source=currentResident($('scModalBody').dataset.closetResident);if(!source)return;const others=world.residents.filter(r=>r.id!==source.id);if(!others.length){notify('城市里暂时没有其他居民。');return}modal('分享穿搭',`<p class="sc-note">把 ${esc(source.name)} 当前的 Q 版穿搭复制给另一位居民。</p><select id="scOutfitTarget" class="sc-input">${others.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select><button class="sc-btn sc-primary sc-full" data-sc-action="apply-shared-outfit">应用这套穿搭</button>`)}
  function applySharedOutfit(){const source=selectedResidentId,target=currentResident($('scOutfitTarget')?.value);const from=currentResident(source);if(!from||!target)return;target.outfit=clone(from.outfit);normalizeOutfitForGender(target);target.wardrobe.dayOutfit=clone(from.wardrobe?.dayOutfit||from.outfit);normalizeOutfitForGender(target);target.wardrobe.sleepOutfit=clone(from.wardrobe?.sleepOutfit||from.outfit);target.wardrobe.auto=from.wardrobe?.auto!==false;target.wardrobe.presets=target.wardrobe.presets||[];target.wardrobe.presets.push({name:'来自 '+from.name+' 的穿搭',outfit:clone(from.outfit),createdAt:now()});log('分享穿搭',from.name+' 把一套穿搭分享给 '+target.name+'。','wardrobe',target.id);persist();closetModal(from.id,closetSlot);notify('穿搭已分享给 '+target.name+'。')}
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
  function addResidentModal(){const contacts=people().filter(p=>!world.residents.some(r=>r.kind==='char'&&r.sourceId===p.id));const ps=personas().filter(p=>!world.residents.some(r=>r.kind==='user'&&r.sourceId===p.id));modal('添加居民',`<div class="sc-tabs-inline"><button class="active" data-sc-add-tab="npc">创建 NPC</button><button data-sc-add-tab="char">添加主页 CHAR</button><button data-sc-add-tab="persona">添加用户自设</button></div><div id="scAddResidentForm"><div class="sc-form-row"><label>居民姓名</label><input id="scNpcName" placeholder="输入姓名"></div><div class="sc-form-row"><label>年龄（固定）</label><input id="scNpcAge" type="number" min="1" max="100" value="24"></div><div class="sc-form-row"><label>人物身形倾向</label><select id="scNpcGender" class="sc-input"><option value="">自动适配</option><option value="女性">女性</option><option value="男性">男性</option></select></div><div class="sc-form-row"><label>职业 / 身份</label><input id="scNpcRole" placeholder="例如：咖啡师、学生、插画师"></div><div class="sc-form-row"><label>性格与兴趣</label><textarea id="scNpcPersonality" placeholder="例如：慢热、喜欢音乐和散步"></textarea></div><button class="sc-btn sc-primary sc-full" data-sc-action="create-npc">创建 NPC</button></div><div id="scAddCharList" hidden>${contacts.map(p=>`<button class="sc-clothes-item sc-full" data-sc-add-char="${esc(p.id)}">${esc(p.name)} · 添加为 CHAR</button>`).join('')||'<p>没有尚未加入城市的主页 CHAR。</p>'}</div><div id="scAddPersonaList" hidden>${ps.map(p=>`<button class="sc-clothes-item sc-full" data-sc-add-persona="${esc(p.id)}">${esc(p.name)} · 添加为用户角色</button>`).join('')||'<p class="sc-note">没有尚未加入城市的自设。请先在主页【自设】创建。</p>'}</div>`)}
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
  function addBuildingModal(){modal('新增城市店面',`<div class="sc-form-row"><label>店面名称</label><input id="scBuildingName" placeholder="例如：月光花房、海盐面包屋" maxlength="24"></div><div class="sc-form-row"><label>店面类型 · 决定建筑与室内风格</label><select id="scBuildingType" class="sc-input"><option value="cafe">咖啡馆 / 餐饮</option><option value="market">夜市 / 小吃街</option><option value="apartment">公寓 / 居民住宅</option><option value="bakery">面包房 / 甜品店</option><option value="flower">花店 / 植物店</option><option value="shop">生活商店</option><option value="boutique">服装精品店</option><option value="library">图书馆 / 阅读空间</option><option value="gallery">画廊 / 艺术工作室</option><option value="cinema">影院 / 娱乐</option><option value="teahouse">茶屋</option><option value="pier">码头 / 海滨设施</option><option value="plaza">广场 / 公共空间</option><option value="home">住宅</option><option value="school">学校</option><option value="studio">兴趣工作室</option><option value="park">公园</option></select></div><div class="sc-form-row"><label>店面简介</label><textarea id="scBuildingDesc" placeholder="描述这家店的特色、服务和氛围……"></textarea></div><p class="sc-note">每种类型都有独立的建筑外观、室内配色与家具组合。自建店面之后可以在地图卡片右上角删除。</p><button class="sc-btn sc-primary sc-full" data-sc-action="save-building">创建专属店面</button>`)}
  function saveBuilding(){const name=$('scBuildingName')?.value.trim();if(!name){notify('请填写店面名称。');return}const type=$('scBuildingType').value;const places=[[15,20],[48,17],[80,22],[20,69],[52,70],[83,69],[33,42],[67,43],[15,43],[84,44],[48,88],[88,88]];const used=new Set(world.map.buildings.filter(b=>(b.area||'中心城区')===(world.map.activeArea||'中心城区')).map(b=>Math.round(b.x)+','+Math.round(b.y)));const pos=places.find(p=>!used.has(p[0]+','+p[1]))||[10+Math.random()*80,15+Math.random()*70];const icons={home:'⌂',apartment:'▥',market:'♨',cafe:'☕',shop:'▣',park:'♣',school:'▤',studio:'✎',bakery:'♨',library:'▤',flower:'✿',teahouse:'茶',pier:'⚓',plaza:'✦',boutique:'◇',gallery:'▧',cinema:'▣'};const building={id:uid('building'),createdByUser:true,name,icon:icons[type]||'⌂',type,x:pos[0],y:pos[1],area:world.map.activeArea||'中心城区',desc:$('scBuildingDesc').value.trim(),open:'全天',createdAt:now()};world.map.buildings.push(building);log('新建筑落成',name+' 已加入 '+(world.map.activeArea||'中心城区')+'。','city');closeModal();renderMap();persist();notify('「'+name+'」已创建，专属室内已准备好。')}
  function deleteBuilding(id){const b=world?.map?.buildings?.find(x=>String(x.id)===String(id));if(!b)return;if(!isUserCreatedBuilding(b)){notify('系统预设地点不能直接删除。');return}if(!confirm('确定删除自建店面「'+b.name+'」吗？店面家具布局会一起移除，居民会回到原住所。'))return;const home=world.map.buildings.find(x=>x.id==='home'&&x.id!==b.id)||world.map.buildings.find(x=>x.type==='home'&&x.id!==b.id);const homeId=home?.id||'home';world.residents.forEach(r=>{if(r.buildingId===b.id){r.buildingId=homeId;r.status='回到住所';r.roomPosition={x:50,y:78};const m=livingMotion(r);m.roomPath=[];m.roomPathIndex=0;m.roomTargetFurniture='';m.occupiedFurniture='';m.action='idle';r.pose='idle'}if(r.homeId===b.id)r.homeId=homeId;if(r.jobId===b.id)r.jobId='cafe'});(world.families||[]).forEach(f=>{if(f.sharedHomeId===b.id)f.sharedHomeId=homeId});if(world.currentLocation===b.id)world.currentLocation=homeId;world.map.buildings=world.map.buildings.filter(x=>x.id!==b.id);if(interiorBuildingId===b.id){$('scInterior').hidden=true;$('scWorld').hidden=false;interiorBuildingId=''}log('删除自建店面',b.name+' 已从 '+(b.area||'城市地图')+' 移除。','city');renderMap();renderInteriorResidents();persist();notify('店面「'+b.name+'」已删除。')}
  function editResidentModal(id){
    const r=currentResident(id);if(!r)return;
    const genderRaw=String(r.gender||'').trim();const editMale=/男/.test(genderRaw)||/^(male|man|boy|m)$/i.test(genderRaw);const editFemale=/女/.test(genderRaw)||/^(female|woman|girl|f)$/i.test(genderRaw);
    const expressions=[['neutral','自然','😐'],['happy','开心','😊'],['laugh','大笑','😆'],['shy','害羞','☺️'],['wink','眨眼','😉'],['sad','难过','🥺'],['cry','哭泣','😭'],['angry','生气','😠'],['surprised','惊讶','😲'],['sleepy','困倦','😴']];
    const poses=[['idle','站立','🧍'],['walk','行走','🚶'],['run','小跑','🏃'],['wave','挥手','👋'],['hug','拥抱','🫂'],['sit','坐下','🪑'],['read','阅读','📖'],['dance','跳舞','💃'],['sleep','睡觉','💤'],['work','工作','🧰'],['eat','用餐','🍽️'],['talk','聊天','💬'],['shop','购物','🛍️']];
    modal('编辑居民资料',`<div class="sc-outfit-preview sc-profile-preview" id="scEditPreview">${sprite(r)}</div><div class="sc-form-row"><label>姓名</label><input id="scEditName" value="${esc(r.name)}"></div><div class="sc-form-row"><label>固定年龄</label><input id="scEditAge" type="number" min="1" max="100" value="${r.age}"></div><div class="sc-form-row"><label>性别 / 人物基底</label><select id="scEditGender" class="sc-input"><option value="" ${!r.gender?'selected':''}>自动适配</option><option value="女性" ${editFemale?'selected':''}>女性</option><option value="男性" ${editMale?'selected':''}>男性</option></select></div><div class="sc-form-row"><label>职业 / 身份</label><input id="scEditRole" value="${esc(r.role||'')}"></div><div class="sc-form-row"><label>性格与兴趣</label><textarea id="scEditPersonality">${esc(r.personality||'')}</textarea></div><section class="sc-expression-panel"><div class="sc-profile-pick-head"><b>人物表情</b><small>点击即时预览并保存</small></div><div class="sc-profile-expression-grid">${expressions.map(([v,n,ico])=>`<button class="sc-profile-option ${r.expression===v?'active':''}" data-sc-expression="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div><div class="sc-profile-pick-head"><b>人物动作</b><small>点击即时预览并保存</small></div><div class="sc-profile-pose-grid">${poses.map(([v,n,ico])=>`<button class="sc-profile-option ${r.pose===v?'active':''}" data-sc-pose="${v}" data-sc-id="${esc(id)}"><span>${ico}</span><b>${n}</b></button>`).join('')}</div></section><button class="sc-btn sc-primary sc-full" data-sc-action="save-resident" data-id="${esc(id)}">保存资料</button>`);
  }
  function saveResident(id){const r=currentResident(id);if(!r)return;r.name=$('scEditName').value.trim()||r.name;r.age=clamp($('scEditAge').value,1,100)||r.age;r.gender=$('scEditGender')?.value||'';r.role=$('scEditRole').value.trim();r.personality=$('scEditPersonality').value.trim();log('居民资料更新',r.name+' 的资料已由用户更新。','resident',r.id);closeModal();renderResidents();renderMap();persist()}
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
    case 'new-city':$('scCreatePanel').hidden=false;$('scLobby').hidden=true;renderContactChoices();resetCreator();bindCreator();break;case 'cancel-create':$('scCreatePanel').hidden=true;$('scLobby').hidden=false;break;case 'create-city':createCity();break;case 'enter-city':openWorld(id);break;case 'export-one':exportBackup(id);break;case 'back-lobby':clearInterval(tickTimer);stopLivingLoop();persist();world=null;$('space').classList.remove('sc-city-immersive');$('scWorld').hidden=true;$('scInterior').hidden=true;$('scLobby').hidden=false;renderCityList();break;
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
      const cloth=e.target.closest?.('[data-sc-cloth]');if(cloth){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const slot=cloth.dataset.slot,item=cloth.dataset.scCloth;if(slot==='sleep'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.sleepwear=item;if(r.outfit.isSleeping)r.outfit.sleepwear=item}else if(slot==='accessory'){r.outfit.accessoryLayers=Array.isArray(r.outfit.accessoryLayers)?r.outfit.accessoryLayers:[];if(item==='acc-none')r.outfit.accessoryLayers=[];else r.outfit.accessoryLayers=r.outfit.accessoryLayers.includes(item)?r.outfit.accessoryLayers.filter(x=>x!==item):[...r.outfit.accessoryLayers,item];r.outfit.accessory='acc-none';}else{r.outfit[slot]=item;if(slot==='dress'&&item){r.outfit.top='';r.outfit.lowerWearMode='dress';}if(slot==='bottom'&&item){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='top'&&item){r.outfit.dress='';r.outfit.lowerWearMode='bottom';}if(slot==='hair'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.hair=item;}if(slot==='outer'&&item==='outer-none')r.outfit.outer='outer-none';}if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe.sleepOutfit)r.wardrobe.sleepOutfit.lowerWearMode=r.outfit.lowerWearMode||'bottom';closetModal(r.id,closetSlot);persist();renderMap();renderResidents();refreshLivingDom()}return}
      const bodyGender=e.target.closest?.('[data-sc-body-gender]');if(bodyGender){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const previousShape=r.outfit.bodyShape;r.gender=bodyGender.dataset.scBodyGender||'';if(previousShape==='masculine'||previousShape==='feminine')r.outfit.bodyShape=r.gender==='男性'?'masculine':r.gender==='女性'?'feminine':'balanced';normalizeOutfitForGender(r);if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);closetModal(r.id,'face');persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const ageStageButton=e.target.closest?.('[data-sc-age-stage]');if(ageStageButton){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const ages={child:9,teen:16,young:25,adult:42,elder:68};r.age=ages[ageStageButton.dataset.scAgeStage]||24;closetModal(r.id,'face');persist();renderMap();renderResidents()}return}
      const faceFeature=e.target.closest?.('[data-sc-face-feature]');if(faceFeature){const r=currentResident($('scModalBody').dataset.closetResident);if(r){r.outfit[faceFeature.dataset.scFaceFeature]=faceFeature.dataset.scFaceValue;if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe?.sleepOutfit){['faceShape','eyeShape','browShape','bodyShape','eyeColor','eyeSize','eyeSpacing','eyeHeight','eyeTilt','eyeRoundness','browAngle','browHeight','browThickness','noseWidth','noseLength','noseBridge','lipFullness','noseStyle','mouthStyle','faceWidth','jawWidth','cheekFullness','chinLength','mouthWidth','bodyWidth','bodyHeight','shoulderWidth','chestWidth','waistWidth','hipWidth','armWidth','thighWidth','legLength'].forEach(k=>r.wardrobe.sleepOutfit[k]=r.outfit[k])}closetModal(r.id,'face');persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const eyeColor=e.target.closest?.('[data-sc-eye-color]');if(eyeColor){const r=currentResident($('scModalBody').dataset.closetResident);if(r){r.outfit.eyeColor=eyeColor.dataset.scEyeColor;if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);closetModal(r.id,'face');persist();renderMap();renderResidents()}return}
      const colorReset=e.target.closest?.('[data-sc-color-reset]');if(colorReset){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const slot=colorReset.dataset.scColorReset;const keys={top:['topColor',r.outfit.top],bottom:['bottomColor',r.outfit.bottom],dress:['topColor',r.outfit.dress],outer:['outerColor',r.outfit.outer],shoes:['shoeColor',r.outfit.shoes],accessory:['accessoryColor',[...(r.outfit.accessoryLayers||[])][0]||'acc-earrings'],sleep:['topColor',r.wardrobe.sleepOutfit?.sleepwear||'sleep-set']};if(slot==='sleep'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.customColors={...(r.wardrobe.sleepOutfit.customColors||{})};delete r.wardrobe.sleepOutfit.customColors.sleep;r.wardrobe.sleepOutfit.topColor=window.LRSpaceCityAvatarArt?.defaultColor?.('sleep',keys.sleep[1])||'#d9b6c9';if(r.outfit.isSleeping){r.outfit.customColors={...(r.outfit.customColors||{})};delete r.outfit.customColors.sleep;r.outfit.topColor=r.wardrobe.sleepOutfit.topColor;}}else{r.outfit.customColors={...(r.outfit.customColors||{})};delete r.outfit.customColors[slot];const [key,item]=keys[slot]||[];if(key)r.outfit[key]=window.LRSpaceCityAvatarArt?.defaultColor?.(slot,item)||r.outfit[key];if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);}closetModal(r.id,closetSlot);persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const color=e.target.closest?.('[data-sc-color]');if(color){const r=currentResident($('scModalBody').dataset.closetResident);if(r){const key={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor',face:'skin'}[color.dataset.slot];if(color.dataset.slot==='sleep'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit.customColors={...(r.wardrobe.sleepOutfit.customColors||{}),sleep:color.dataset.scColor};r.wardrobe.sleepOutfit[key]=color.dataset.scColor;if(r.outfit.isSleeping){r.outfit[key]=color.dataset.scColor;r.outfit.customColors={...(r.outfit.customColors||{}),sleep:color.dataset.scColor}}}else{r.outfit[key]=color.dataset.scColor;if(['top','bottom','dress','outer','shoes','accessory'].includes(color.dataset.slot))r.outfit.customColors={...(r.outfit.customColors||{}),[color.dataset.slot]:color.dataset.scColor};if(color.dataset.slot==='hair'||color.dataset.slot==='face'){r.wardrobe.sleepOutfit=r.wardrobe.sleepOutfit||clone(r.outfit);r.wardrobe.sleepOutfit[key]=color.dataset.scColor;}if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit)}closetModal(r.id,closetSlot);persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const slot=e.target.closest?.('[data-sc-slot]');if(slot){const id=$('scModalBody').dataset.closetResident;closetModal(id,slot.dataset.scSlot);return}
      const preset=e.target.closest?.('[data-sc-outfit-preset]');if(preset){const r=currentResident($('scModalBody').dataset.closetResident);const p=r?.wardrobe?.presets?.[Number(preset.dataset.scOutfitPreset)];if(r&&p){r.outfit=clone(p.outfit);normalizeOutfitForGender(r);if(r.wardrobe.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);closetModal(r.id,closetSlot);persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()}return}
      const addtab=e.target.closest?.('[data-sc-add-tab]');if(addtab){const tab=addtab.dataset.scAddTab;$('scAddResidentForm').hidden=tab!=='npc';$('scAddCharList').hidden=tab!=='char';$('scAddPersonaList').hidden=tab!=='persona';document.querySelectorAll('[data-sc-add-tab]').forEach(x=>x.classList.toggle('active',x===addtab));return}
      const addchar=e.target.closest?.('[data-sc-add-char]');if(addchar){addChar(addchar.dataset.scAddChar);return}const addpersona=e.target.closest?.('[data-sc-add-persona]');if(addpersona){addPersona(addpersona.dataset.scAddPersona);return}
    });
    document.addEventListener('input',e=>{const range=e.target.closest?.('[data-sc-face-range]');if(!range)return;const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;r.outfit[range.dataset.scFaceRange]=Number(range.value);const preview=$('scModalBody')?.querySelector('.sc-closet-avatar');if(preview)preview.innerHTML=sprite(r);const valueLabel=range.closest('.sc-face-feature')?.querySelector('b');if(valueLabel)valueLabel.textContent=valueLabel.textContent.split(' · ')[0]+' · '+Number(range.value).toFixed(2)});
    document.addEventListener('change',e=>{const range=e.target.closest?.('[data-sc-face-range]');if(!range)return;const r=currentResident($('scModalBody').dataset.closetResident);if(!r)return;r.outfit[range.dataset.scFaceRange]=Number(range.value);if(r.wardrobe?.auto!==false)r.wardrobe.dayOutfit=clone(r.outfit);if(r.wardrobe?.sleepOutfit)r.wardrobe.sleepOutfit[range.dataset.scFaceRange]=Number(range.value);persist();renderMap();renderResidents();if(!$('scInterior').hidden)renderInteriorResidents()});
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
    try{await loadWorlds();migrateOldCities();if(worlds.length&&!activeId)activeId=worlds[0].id;buildMarkup();bind();bindCreator();renderCityList();$('scLobby').hidden=false;$('scCreatePanel').hidden=true;$('scWorld').hidden=true;$('scInterior').hidden=true;document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));$('space').classList.add('active');document.body.classList.remove('launcher-open');document.body.classList.add('lr-space-standalone');const nav=document.querySelector('.nav');if(nav)nav.style.setProperty('display','none','important');$('systemAppbar')?.classList.add('show');$('systemAppTitle').textContent='SPACE CITY';window.scrollTo(0,0);try{window.dispatchEvent(new CustomEvent('lr-space-v2-ready'))}catch(_){}if(worlds.length&&!worlds.some(w=>w.id===REGISTRY_ID)){for(const w of worlds)try{await idbPut(w)}catch(_){}try{await writeRegistry()}catch(_){}}}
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
