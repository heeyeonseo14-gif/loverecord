/* LOVE RECORD · SPACE CITY · PIXEL PEOPLE ATELIER 2.0
 * Rebuilt character renderer. Every character part is an independently rendered,
 * path-based SVG layer with a hard-edged pixel-art silhouette. No PNG sprites,
 * no canvas rasterization, and no geometric-shape assembly.
 */
(()=>{
  'use strict';
  const VERSION=21;
  if(window.LRSpaceCityAvatarArt?.version===VERSION)return;
  const cache=new Map();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hexOK=v=>/^#[0-9a-f]{6}$/i.test(String(v||''));
  const safe=(v,f='#c99eb3')=>hexOK(v)?String(v):f;
  const rgb=(h)=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const tint=(h,n)=>'#'+rgb(safe(h)).map(x=>clamp(x+n,0,255).toString(16).padStart(2,'0')).join('');
  const dataUri=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  const path=(d,fill,stroke='',sw=1)=>`<path d="${d}" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter"`:''}/>`;
  const line=(d,stroke,sw=1)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter" stroke-linecap="square"/>`;
  const svg=(inner)=>`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="72" viewBox="0 0 64 96" shape-rendering="crispEdges" style="image-rendering:pixelated">${inner}</svg>`;
  const img=(klass,src,alt)=>`<img class="sc-avatar-layer ${klass}" src="${src}" alt="${esc(alt)}" draggable="false" decoding="async" loading="eager">`;
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  const isMale=r=>{const g=String(r?.gender||'').trim();return /男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine')};
  const bodyArchetype=r=>ageStage(r?.age)+'-'+(isMale(r)?'male':'female');
  const skinFor=o=>safe(o?.skin,'#efc6a8');
  const hairFor=o=>safe(o?.hairColor,'#51404e');
  const colorFor=(o,slot,item)=>{
    const custom=o?.customColors?.[slot];
    const key={top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];
    const palettes={
      'top-tee':'#f1e8dc','top-shirt':'#f4eee1','top-knit':'#c3a7ca','top-hoodie':'#9dbbd0','top-cardigan':'#d7afc0','top-sweater':'#b9a4bd','top-blouse':'#e8b7b2','top-turtleneck':'#68758f','top-offshoulder':'#d9a9b8','top-sailor':'#e9e5d8','top-polo':'#a9bd9c','top-vest':'#dfc18c','top-camisole':'#e4a9b5','top-lace':'#eee0d8','top-crop':'#bba3ce','top-sports':'#8eb9c7','top-sweatshirt':'#a8a2b7','top-denim':'#7796b7','top-wrap':'#c98d98','top-tweed':'#b99c86','top-puff':'#e9c9c6','top-varsity':'#61728f','top-overshirt':'#84977d','top-halfzip':'#b8a37c',
      'bottom-pants':'#66748e','bottom-jeans':'#7899bb','bottom-wide':'#9a746b','bottom-cargo':'#9aa887','bottom-pleated':'#887d9b','bottom-shorts':'#d9c18e','bottom-skirt':'#d4a8bd','bottom-leggings':'#4a4d5a','bottom-culottes':'#ddd2c3','bottom-flare':'#657b9b','bottom-tailored':'#555967','bottom-long-skirt':'#b59abf','bottom-micro':'#e5b0bb','bottom-jogger':'#8ea9c3','bottom-tiered-skirt':'#c38e9d','bottom-pleated-trousers':'#78859b','bottom-ribbon-shorts':'#dfb8ae',
      'dress-simple':'#ead9c9','dress-knit':'#aa91b8','dress-shirt':'#e9e2d9','dress-floral':'#d6a6b8','dress-summer':'#e3b0ad','dress-pinafore':'#687b9a','dress-party':'#b99bc7','dress-long':'#8f819c','dress-satin':'#d7a9b7','dress-collar':'#e4c998','dress-knitmaxi':'#9a8aa8','dress-ribbon':'#e0a6b2','dress-corset':'#b8879b',
      'outer-jacket':'#65758c','outer-coat':'#9b716a','outer-trench':'#d7c08d','outer-cardigan':'#b9a2c5','outer-denim':'#7896b2','outer-puffer':'#a09bad','outer-blazer':'#545866','outer-fleece':'#e5d9c8','outer-varsity':'#7897b7','outer-leather':'#514b55','outer-hoodie':'#ad9dc1','outer-hooded':'#ad9dc1',
      'shoes-sneaker':'#eee9df','shoes-canvas':'#e8dfd2','shoes-boots':'#63514c','shoes-sandal':'#b58872','shoes-loafer':'#6e6172','shoes-maryjane':'#8e6e80','shoes-heels':'#bd8a9a','shoes-leather':'#574b4a','shoes-platform':'#827286',
      'acc-hat':'#d3b681','acc-beret':'#c8a0b5','acc-bag':'#a77e6a','acc-purse':'#dfcbb3','acc-backpack':'#78869b','acc-necklace':'#d2b36d','acc-scarf':'#c99eb3','acc-ribbon':'#d98ea5','acc-flower':'#f0d7d0','acc-earrings':'#d5b96c','acc-glasses':'#716574','acc-watch':'#a98776','acc-bowtie':'#c99eb3','acc-belt':'#8c6e60','sleep-set':'#d8c3dc'
    };
    return safe(custom||palettes[item]||o?.[key]||({top:'#c3a7ca',bottom:'#687b98',dress:'#ead9c9',outer:'#b9a2c5',shoes:'#eee9df',accessory:'#d5b96c',sleep:'#d8c3dc'}[slot]||'#c3a7ca'));
  };
  function hairBack(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-short').replace('hair-',''),h=hairFor(o),dark=tint(h,-38),light=tint(h,35);let s='';
    const long=/long|wave|curl|braid|fishtail|ponytail|twin|hime|wolf|mullet|french|low-tie|layered|middle|curtain|halfup/.test(id);
    if(long)s+=path('M19 15 L22 8 L28 5 L38 6 L44 12 L46 23 L45 39 L48 53 L43 57 L39 51 L39 34 L24 34 L24 51 L19 57 L15 52 L18 37 L17 24Z',dark,'#453b4a',1.5);
    else s+=path('M19 18 L19 12 L24 7 L30 5 L39 7 L44 12 L45 21 L42 26 L39 19 L24 19 L22 27 L18 24Z',dark,'#453b4a',1.5);
    if(id==='ponytail'||id==='highponytail')s+=path('M40 11 L47 9 L51 14 L50 29 L47 40 L43 38 L46 25 L43 18Z',h,'#453b4a',1.2)+path('M45 17 L48 19 L47 29',light);
    if(id==='twin')s+=path('M20 13 L15 12 L12 18 L14 29 L19 27 L18 19Z M43 13 L49 12 L52 18 L50 29 L45 27 L46 19Z',h,'#453b4a',1.2);
    if(id==='bun'||id==='highbun')s+=path(id==='highbun'?'M25 7 L25 2 L30 0 L37 1 L41 6 L38 11 L29 12Z':'M26 7 L25 3 L30 1 L36 2 L40 7 L37 11 L29 11Z',h,'#453b4a',1.2)+path('M29 4 L35 3 L37 6',light);
    if(id==='lowbun')s+=path('M25 29 L27 26 L36 26 L39 31 L37 37 L28 36Z',h,'#453b4a',1.2);
    if(id==='braid'||id==='frenchbraid'||id==='fishtail')s+=path('M42 28 L47 33 L45 39 L49 44 L45 49 L48 54 L43 58 L39 53 L42 48 L39 44 L43 39 L40 34Z',h,'#453b4a',1)+path('M43 34 L46 38 L42 42 L46 47 L42 51',light);
    if(id==='mullet'||id==='wolf')s+=path('M20 22 L16 33 L18 43 L22 48 L23 37 L25 30 L39 30 L42 38 L43 49 L47 43 L46 31 L43 22Z',h,'#453b4a',1);
    if(id==='halfup')s+=path('M25 6 L30 3 L38 6 L41 11 L37 15 L27 14Z',light);
    s+=path('M22 13 L25 9 L31 8 L37 9',light);
    return dataUri(svg(s));
  }
  function hairFront(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-short').replace('hair-',''),h=hairFor(o),dark=tint(h,-38),light=tint(h,38);let s='';
    const sidePart=['sidepart','parted','comma','curtain','middle','koreanc','airy','air','two-block','two-blocks','textured','layered','shortlayer','fringe','crew','permshort','undercut','slick','messy','medium-messy','wolf','wave','longcurl','frenchcurl','hime'].some(x=>id.includes(x));
    if(['buzz','crew'].includes(id))s+=path('M20 16 L20 11 L25 7 L31 6 L39 8 L44 13 L44 17 L39 14 L25 14Z',h,'#453b4a',1.2);
    else if(['ponytail','highponytail','lowponytail','twin','bun','highbun','lowbun','braid','frenchbraid','fishtail'].includes(id))s+=path('M20 18 L20 12 L25 7 L31 6 L39 8 L44 13 L44 19 L40 16 L37 13 L31 15 L25 13 L23 20Z',h,'#453b4a',1.3);
    else if(['hime'].includes(id))s+=path('M19 16 L20 11 L25 7 L31 6 L39 8 L44 13 L45 22 L42 18 L39 16 L36 23 L32 18 L28 23 L24 17 L21 22Z',h,'#453b4a',1.3);
    else if(['wave','longcurl','frenchcurl','curl'].includes(id))s+=path('M19 17 L20 11 L25 7 L31 5 L39 7 L44 12 L45 19 L41 20 L40 16 L36 18 L34 14 L30 18 L27 14 L23 19Z',h,'#453b4a',1.3)+path('M21 14 L25 9 L29 9 M34 9 L39 11',light);
    else s+=path('M19 17 L20 11 L25 7 L31 5 L39 7 L44 12 L45 19 L41 18 L38 15 L35 18 L32 14 L28 19 L25 15 L22 20Z',h,'#453b4a',1.3);
    if(['two-block','comma','parted','sidepart','curtain','middle','airy','air','koreanc','textured','fringe','messy','medium-messy','shortlayer','layered','wolf','mullet','permshort','undercut','slick'].includes(id)){
      if(id==='comma')s+=path('M31 10 L36 11 L39 15 L38 20 L34 23 L32 19 L35 16 L34 13Z',h);
      else if(id==='airy'||id==='air')s+=path('M25 10 L27 8 L29 12 L28 19 L25 21Z M33 9 L35 8 L38 13 L39 20 L36 21Z',h)+line('M27 12 L27 17 M36 12 L37 17',light,.7);
      else if(id==='textured'||id==='permshort')s+=path('M21 13 L24 7 L27 10 L30 6 L33 10 L37 7 L43 14 L40 17 L36 14 L32 17 L28 13 L24 18Z',h)+path('M24 10 L27 8 L29 10 M34 10 L38 9',light);
      else if(id==='undercut')s+=path('M21 14 L25 8 L32 6 L40 9 L44 14 L40 16 L36 13 L31 16 L26 13 L23 18Z',h)+path('M19 18 H22 V23 H19Z M42 18 H45 V23 H42Z',dark);
      else if(['curtain','middle','airy','air'].includes(id))s+=path('M30 9 L27 12 L25 18 L28 21 L31 16 L32 12 L34 16 L37 21 L40 18 L37 12 L34 9Z',h);
      else if(id==='two-block')s+=path('M20 16 L21 10 L26 7 L32 6 L39 8 L44 13 L43 18 L39 14 L34 13 L30 17 L26 13 L23 19Z',h);
      else if(id==='parted'||id==='sidepart')s+=path('M21 15 L25 9 L32 7 L39 9 L43 14 L39 15 L35 12 L31 16 L27 14 L23 19Z',h);
      else s+=path('M20 16 L24 9 L30 7 L36 8 L43 14 L40 17 L36 13 L33 18 L29 14 L25 19Z',h);
    }
    if(id==='bob'||id==='koreanc')s+=path('M18 18 L20 25 L18 31 L22 33 L24 26 L24 18Z M42 18 L44 25 L46 31 L42 33 L40 26 L40 18Z',h,'#453b4a',1);
    if(id==='short'||id==='pixie'||id==='crew'||id==='buzz')s+=path('M22 22 L24 26 L22 28 L20 25Z M40 21 L42 24 L41 28 L39 25Z',dark);
    if(['long','wave','curl','middle','curtain','hime','layered','frenchcurl','longcurl'].includes(id))s+=path('M19 25 L21 31 L21 42 L18 45 L17 33Z M43 25 L45 33 L45 43 L42 45 L42 31Z',h,'#453b4a',1);
    if(id==='hime')s+=path('M18 24 L23 25 L23 40 L19 40Z M41 24 L46 25 L45 40 L41 40Z',dark);
    if(id==='messy'||id==='medium-messy')s+=path('M21 10 L24 5 L28 8 L31 4 L34 8 L39 7 L44 13 L40 16 L36 12 L32 16 L28 12 L23 17Z',h,'#453b4a',1.1);
    s+=path('M24 10 L28 8 L31 9 M35 9 L39 11',light);
    return dataUri(svg(s));
  }
  function bodyLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),shade=tint(skin,-31),light=tint(skin,25),stage=ageStage(r?.age),male=isMale(r),shape=String(o.bodyShape||'balanced');
    const preset={slim:{body:.91,arm:.9,leg:.92},feminine:{body:1.01,arm:.94,leg:.98},masculine:{body:1.08,arm:1.12,leg:1.02},full:{body:1.13,arm:1.12,leg:1.03},balanced:{body:1,arm:1,leg:1}}[shape]||{body:1,arm:1,leg:1};
    const genderBody=male?1.035:.985,bodyW=clamp((Number(o.bodyWidth)||1)*preset.body*genderBody,.78,1.3),armW=clamp((Number(o.armWidth)||1)*preset.arm*(male?1.06:.97),.78,1.3),legW=clamp((Number(o.thighWidth)||1)*preset.leg,.78,1.3),leg=clamp(Number(o.legLength)||1,.86,1.16);
    const child=stage==='child',teen=stage==='teen',stageScale=child?.9:teen?.96:1,bodyDx=Math.round((bodyW-1)*5),armDx=Math.round((armW-1)*2),legBottom=clamp(82+(leg-1)*10+(child?-2:0),76,87);
    const shoulder=male?14:13,waist=male?10:9,hip=male?11:10;
    const torso=path(`M${32-shoulder+bodyDx} 33 L${32+shoulder+bodyDx} 33 L${32+waist+bodyDx} 49 L${32+hip+bodyDx} 61 H${32-hip+bodyDx} L${32-waist+bodyDx} 49Z`,skin,'#765b57',1.2);
    const leftArm=path(`M${32-shoulder+bodyDx} 37 L${32-shoulder+4+bodyDx} 36 L${25+bodyDx} 43 L${24+armDx} 57 L${22+armDx} 63 L${17+armDx} 62 L${16+armDx} 57 L${19+armDx} 42Z`,skin,'#765b57',1.2);
    const rightArm=path(`M${32+shoulder+bodyDx} 37 L${32+shoulder-4+bodyDx} 36 L${39+bodyDx} 43 L${40-armDx} 57 L${42-armDx} 63 L${47-armDx} 62 L${48-armDx} 57 L${45-armDx} 42Z`,skin,'#765b57',1.2);
    const legs=path(`M${24+bodyDx} 58 H${31+bodyDx} V${legBottom-5} L${29+bodyDx} ${legBottom+2} H${24+bodyDx}Z M${33+bodyDx} 58 H${40+bodyDx} V${legBottom+2} H${35+bodyDx} L${33+bodyDx} ${legBottom-5}Z`,skin,'#765b57',1.1);
    const details=path('M25 42 H27 V49 H25Z M39 42 H41 V49 H39Z',light)+path('M25 63 H29 V70 H27Z M35 63 H39 V70 H37Z',shade)+path('M29 36 H35 V38 H29Z',light);
    const body=`${torso}${leftArm}${rightArm}${legs}${details}`;
    return dataUri(svg(`<g transform="translate(32 0) scale(${stageScale*bodyW},1) translate(-32 0)">${body}</g>`));
  }
  function faceLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),shade=tint(skin,-19),light=tint(skin,22),eye=safe(o.eyeColor,'#51404d'),hair=hairFor(o),male=isMale(r);
    const shape=String(o.faceShape||'oval'),stage=ageStage(r?.age);
    const fw=clamp(Number(o.faceWidth)||1,.82,1.2),jaw=clamp(Number(o.jawWidth)||1,.82,1.2),cheek=clamp(Number(o.cheekFullness)||1,.75,1.3),chin=clamp(Number(o.chinLength)||1,.8,1.25);
    const eyeSize=clamp(Number(o.eyeSize)||1.05,.72,1.42),eyeRound=clamp(Number(o.eyeRoundness)||1,.68,1.42),gap=clamp(Number(o.eyeSpacing)||1,.72,1.32),eyeHeight=clamp(Number(o.eyeHeight)||0,-8,8),eyeTilt=clamp(Number(o.eyeTilt)||0,-8,8);
    const browY=Math.round(clamp(Number(o.browHeight)||0,-16,16)/5),browAngle=clamp(Number(o.browAngle)||0,-10,10),browWidth=clamp(Number(o.browThickness)||1,.55,1.65),noseW=clamp(Number(o.noseWidth)||1,.65,1.5),noseLength=clamp(Number(o.noseLength)||1,.68,1.42),noseBridge=clamp(Number(o.noseBridge)||1,.7,1.3),mouthW=clamp(Number(o.mouthWidth)||1,.75,1.3),lip=clamp(Number(o.lipFullness)||1,.65,1.55);
    const left=28-Math.round(3*(gap-1)),right=36+Math.round(3*(gap-1)),y=20+Math.round(eyeHeight/3),outline='#795e59',browColor=tint(hair,-8),irisDark=tint(eye,-32),noseScale=o.noseStyle==='tiny'?.78:o.noseStyle==='straight'?1.08:1;
    const spread=Math.round((fw-1)*5+(cheek-1)*2),jawShift=Math.round((jaw-1)*3+(male?.5:0)),chinDrop=Math.round((chin-1)*3);
    let head='M24 8 H39 L43 12 V22 L41 27 L36 32 L32 34 L28 32 L23 28 L20 22 V13Z';
    if(shape==='round')head='M24 8 H39 L44 13 V22 L42 28 L37 33 L32 34 L27 33 L22 28 L19 22 V13Z';
    if(shape==='soft-square')head='M24 8 H39 L43 12 V23 L40 29 L36 32 H28 L24 29 L20 23 V12Z';
    if(shape==='heart')head='M24 8 H39 L43 12 V20 L40 26 L36 31 L32 34 L28 31 L24 26 L20 20 V12Z';
    if(shape==='long')head='M24 7 H39 L43 12 V23 L41 29 L36 34 L32 36 L28 34 L23 29 L20 23 V12Z';
    if(spread||jawShift||chinDrop){
      const top=24-spread,rightTop=39+spread,leftJaw=28-jawShift,rightJaw=36+jawShift;
      head=`M${top} 8 H${rightTop} L${43+spread} 12 V22 L${41+jawShift} 28 L${rightJaw} ${32+chinDrop} L32 ${34+chinDrop} L${leftJaw} ${32+chinDrop} L${23-jawShift} 28 L${20-spread} 22 V13Z`;
    }
    const eyeYLeft=y+Math.round(eyeTilt/8),eyeYRight=y-Math.round(eyeTilt/8);
    const eyeParts=(x,yy)=>{
      const round=String(o.eyeShape||'almond')==='round',narrow=String(o.eyeShape||'')==='narrow',down=String(o.eyeShape||'')==='down';
      const h=round?4:narrow?2:3,w=Math.max(2,Math.round(2*eyeSize));
      const shapePath=down
        ?`M${x-w} ${yy} L${x-1} ${yy+1} H${x+1} L${x+w} ${yy+2} V${yy+h} H${x-w+1}Z`
        :`M${x-w} ${yy+1} L${x-1} ${yy} H${x+1} L${x+w} ${yy+1} V${yy+h} H${x-w+1}Z`;
      return path(shapePath,'#fff0df',outline,.65)+
        path(`M${x-1} ${yy+1} H${x+1} V${yy+h} H${x-1}Z`,eye)+
        path(`M${x} ${yy+1} H${x+1} V${yy+h-1} H${x}Z`,irisDark)+
        path(`M${x-1} ${yy+1} H${x} V${yy+2} H${x-1}Z`,'#fffaf2')+
        path(`M${x-w} ${yy+h} H${x+w-1} V${yy+h+1} H${x-w}Z`,tint(skin,-5));
    };
    const brow=(x,yy,flip)=>{
      const lift=Math.round(browAngle/6)*(flip?-1:1),thick=Math.max(1,Math.round(browWidth*.65));
      return path(`M${x-2} ${yy-3+browY+lift} H${x+1} L${x+2} ${yy-2+browY+lift} H${x-2}Z`,browColor)+
        (thick>1?path(`M${x-1} ${yy-2+browY+lift} H${x+2} V${yy-1+browY+lift} H${x-1}Z`,browColor):'');
    };
    const noseX=32+Math.round((noseW-1)*2),noseDrop=Math.max(1,Math.round(2*noseLength*noseScale)),bridge=clamp(noseBridge,.7,1.3),mouthHalf=Math.max(2,Math.round(2.2*mouthW)),lipHeight=Math.max(1,Math.round(lip*.45));
    let s='';
    // Small ears, a clean face silhouette, and soft contour shading.
    s+=path('M20 17 H22 V22 H20 L19 20 V19Z M42 17 H44 V20 L43 22 H42Z',tint(skin,-3),outline,.75);
    s+=path(head,skin,outline,1.05);
    s+=path('M21 15 H22 V20 H21Z M42 15 H43 V20 H42Z',tint(skin,8));
    s+=path('M22 27 H24 V29 H26 V31 H29 V32 H35 V31 H38 V29 H40 V27 H41 V29 L36 33 H28 L23 29Z',shade);
    s+=path('M25 11 H28 V12 H26 V14 H24 V13Z M37 12 H40 V14 H38 V15 H37Z',light);
    // Natural, low-opacity cheek tint: no heavy rectangular blush marks.
    s+=`<path d="M23 24 H26 V25 H23Z M38 24 H41 V25 H38Z" fill="#d98789" opacity=".20"/>`;
    s+=path('M24 25 H25 V26 H24Z M39 25 H40 V26 H39Z','#df9694');
    // Fine brows and compact layered eyes, with a single catchlight in each iris.
    s+=brow(left,eyeYLeft,0)+brow(right,eyeYRight,1);
    s+=eyeParts(left,eyeYLeft)+eyeParts(right,eyeYRight);
    if(!male){
      s+=line(`M${left-2} ${eyeYLeft+1} L${left-3} ${eyeYLeft} M${right+2} ${eyeYRight+1} L${right+3} ${eyeYRight}`,outline,.65);
      s+=path(`M${left-1} ${eyeYLeft+4} H${left+1} V${eyeYLeft+5} H${left-1}Z M${right-1} ${eyeYRight+4} H${right+1} V${eyeYRight+5} H${right-1}Z`,tint(skin,15));
    }
    // A tiny nose tip and light bridge, avoiding a blocky rectangular nose.
    s+=path(`M${noseX} 23 H${noseX+1} V${23+noseDrop} H${noseX}Z`,tint(skin,-8))+
      path(`M${noseX+1} ${24+noseDrop} H${noseX+2} V${25+noseDrop} H${noseX+1}Z`,tint(skin,-18))+
      path(`M${noseX-1} 23 H${noseX} V${24+Math.round(bridge/2)} H${noseX-1}Z`,tint(skin,24));
    // Small cupid's bow and a softly highlighted lower lip.
    s+=path(`M${32-mouthHalf} 29 H31 V28 H32 V29 H33 V28 H${32+mouthHalf} V29 H${33+mouthHalf} V30 H${32-mouthHalf}Z`,o.mouthStyle==='full'?'#a96775':'#986b72')+
      path(`M31 30 H33 V${30+lipHeight} H31Z`,tint('#bd8183',4))+
      path('M31 30 H32 V31 H31Z','#f4c5ba');
    if(stage==='elder')s+=line('M24 17 H25 M39 17 H40 M27 30 H28 M36 30 H37',tint(skin,-13),.6);
    if(stage==='child')s+=path('M28 32 H29 V33 H28Z M35 32 H36 V33 H35Z','#e4a3a0');
    if(o.freckles===true)s+=path('M24 25 H25 V26 H24Z M27 26 H28 V27 H27Z M37 26 H38 V27 H37Z M40 25 H41 V26 H40Z',tint(skin,-20));
    const expression=String(r?.expression||'neutral');
    if(expression==='happy')s+=path('M30 29 H31 V30 H33 V29 H34 V30 H33 V31 H31 V30 H30Z','#a55d70')+path('M27 24 H28 V25 H27Z M36 24 H37 V25 H36Z','#e58e8d');
    if(expression==='sad'||expression==='sleepy')s+=line(`M${left-2} ${eyeYLeft+1} H${left+2} M${right-2} ${eyeYRight+1} H${right+2}`,outline,.8);
    if(expression==='surprised')s+=path('M31 28 H33 V31 H31Z','#a55d70');
    if(male&&stage==='adult'&&o.facialHair==='light-stubble')s+=path('M28 32 H36 V33 H28Z',tint(skin,-17));
    return dataUri(svg(s));
  }
  function topLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'top',id),hi=tint(c,30),mid=tint(c,9),lo=tint(c,-34),edge='#5b5364';let s='';
    const shape=String(o.bodyShape||'balanced'),male=isMale(r),profile={slim:.94,feminine:1.02,masculine:1.08,full:1.13,balanced:1}[shape]||1,genderProfile=male?1.045:.985;
    const width=clamp(((Number(o.shoulderWidth)||1)*.38+(Number(o.chestWidth)||1)*.36+(Number(o.waistWidth)||1)*.26)*profile*genderProfile,.78,1.3);
    const add=(d,fill=c,stroke=edge,sw=1.2)=>{s+=path(d,fill,stroke,sw)};
    const is=(re)=>re.test(id);
    if(is(/top-hoodie|hoodie/)){
      add('M22 35 L27 32 H37 L42 35 L49 42 L46 50 L42 48 L43 64 H21 L22 48 L18 50 L15 42Z');
      add('M26 34 L28 30 H36 L38 34 L36 41 H28Z',lo,edge,.9);add('M27 42 H37 V55 H27Z',lo);add('M28 48 H36 V54 H28Z',mid);add('M21 60 H43 V64 H21Z',lo);
    }else if(is(/top-knit/)){
      add('M21 36 L27 34 H37 L43 36 L48 43 L45 51 L42 49 V64 H22 V49 L19 51 L16 43Z');
      add('M27 35 H37 V39 H27Z',hi);add('M22 60 H42 V64 H22Z',lo);add('M20 45 H23 V58 H20Z M41 45 H44 V58 H41Z',lo);
      for(let y=43;y<=58;y+=3)s+=line(`M25 ${y} H27 M37 ${y} H39`,hi,.8);
      add('M29 39 H35 V41 H29Z',mid,'',0);
    }else if(is(/top-sweater/)){
      add('M20 34 L26 32 H38 L44 34 L50 43 L46 52 L42 49 L44 65 H20 L22 49 L18 52 L14 43Z');
      add('M27 33 H37 V40 H27Z',lo);add('M20 59 L44 59 V65 H20Z',lo);add('M22 45 H24 V56 H22Z M40 45 H42 V56 H40Z',hi);
      for(let y=45;y<=56;y+=4)s+=line(`M25 ${y} H28 M36 ${y} H39`,hi,.8);
    }else if(is(/top-cardigan/)){
      add('M21 35 L27 33 H37 L43 35 L48 42 L45 50 L42 48 V64 H22 V48 L19 50 L16 42Z');
      add('M27 35 L32 41 L29 48 L27 64 H22 V44Z',hi);add('M37 35 L32 41 L35 48 L37 64 H42 V44Z',lo);add('M31 43 H33 V45 H31Z M31 50 H33 V52 H31Z M31 57 H33 V59 H31Z',edge);
      add('M22 61 H42 V64 H22Z',lo);
    }else if(is(/top-blouse|top-puff/)){
      add('M23 36 L27 34 H37 L41 36 L47 38 L49 47 L44 50 L41 45 V63 H23 V45 L20 50 L15 47 L17 38Z');
      add('M22 37 L25 38 L25 47 L21 48 L18 43Z',hi);add('M42 37 L39 38 L39 47 L43 48 L46 43Z',hi);
      add('M28 35 L32 41 L36 35 L35 44 H29Z','#f3e7dc');add('M23 60 H41 V63 H23Z',lo);
      s+=line('M18 45 H21 M43 45 H46 M27 50 H37',hi,.8);
    }else if(is(/top-turtleneck/)){
      add('M21 37 L26 35 H38 L43 37 L48 43 L45 50 L42 48 V64 H22 V48 L19 50 L16 43Z');
      add('M27 31 H37 V40 H27Z',lo);add('M28 32 H36 V35 H28Z',hi);add('M22 61 H42 V64 H22Z',lo);
    }else if(is(/top-offshoulder/)){
      add('M21 39 L26 38 H38 L43 39 L49 44 L46 51 L42 48 V64 H22 V48 L18 51 L15 44Z');
      add('M26 38 L29 42 H35 L38 38 L36 45 H28Z',hi);add('M22 44 H42 V47 H22Z',lo);add('M20 48 H23 V55 H20Z M41 48 H44 V55 H41Z',hi);
    }else if(is(/top-sailor/)){
      add('M21 36 L27 34 H37 L43 36 L48 42 L45 50 L42 48 V63 H22 V48 L19 50 L16 42Z');
      add('M24 36 L32 43 L40 36 L38 46 L32 51 L26 46Z','#ece7df');add('M31 47 H33 V57 H31Z','#aa7c99');add('M22 60 H42 V63 H22Z',lo);
    }else if(is(/top-vest|top-camisole|top-lace|top-crop|top-sports/)){
      if(is(/top-camisole/)){
        add('M26 38 L28 36 H30 L31 42 H33 L34 36 H36 L38 38 L41 43 L39 58 H25 L23 43Z');add('M28 36 L29 33 H31 L32 40 L33 40 L34 33 H36 L37 36',c,edge,1.1);add('M25 55 H39 V58 H25Z',lo);
      }else if(is(/top-vest/)){
        add('M25 35 H39 L42 41 L40 62 H24 L22 41Z');add('M27 35 L32 44 L37 35 L35 48 H29Z',lo);add('M26 58 H38 V62 H26Z',hi);
      }else if(is(/top-lace/)){
        add('M24 36 H40 L44 42 L41 62 H23 L20 42Z');add('M27 36 L32 42 L37 36 L36 45 H28Z','#f2e2e3');add('M24 48 L27 51 L30 48 L33 51 L36 48 L39 51 V55 H24Z','#f3dfe4','',0);add('M23 60 H41 V63 H23Z',hi);
      }else if(is(/top-sports/)){
        add('M25 35 H39 L43 40 L41 60 H23 L21 40Z');add('M27 36 H29 V43 H27Z M35 36 H37 V43 H35Z',lo);add('M24 55 H40 V60 H24Z',lo);add('M27 48 H37 V51 H27Z',hi);
      }else{
        add('M25 37 H39 L42 42 L40 55 H24 L22 42Z');add('M25 52 H39 V56 H25Z',lo);add('M24 43 H40 V45 H24Z',hi);
      }
    }else if(is(/top-shirt|top-denim|top-overshirt/)){
      add('M21 35 L27 33 H37 L43 35 L49 42 L46 50 L42 48 V63 H22 V48 L18 50 L15 42Z');
      add('M27 35 L32 42 L29 49 L27 63 H22 V44Z',hi);add('M37 35 L32 42 L35 49 L37 63 H42 V44Z',mid);
      add('M28 36 L32 41 L36 36 L35 44 H29Z','#f4eadd');add('M31 44 H33 V59 H31Z',lo);add('M24 47 H28 V51 H24Z M36 47 H40 V51 H36Z',lo);
      add('M24 48 H28 V50 H24Z M36 48 H40 V50 H36Z',hi);
      for(let y=48;y<=56;y+=4)add(`M31 ${y} H33 V${y+1} H31Z`,hi,'',0);
    }else if(is(/top-polo/)){
      add('M21 36 L27 34 H37 L43 36 L48 42 L45 49 L42 47 V63 H22 V47 L19 49 L16 42Z');add('M27 35 L32 41 L37 35 L35 45 H29Z',hi);add('M31 44 H33 V52 H31Z',lo);add('M22 60 H42 V63 H22Z',lo);
    }else if(is(/top-wrap/)){
      add('M22 35 L27 33 H37 L42 35 L48 42 L45 50 L42 48 V63 H22 V48 L19 50 L16 42Z');add('M26 35 L37 35 L34 45 L42 56 L38 60 L23 43Z',hi);add('M38 38 L28 53 L24 59 L22 55 L32 40Z',lo);add('M31 54 H33 V58 H31Z',hi);
    }else if(is(/top-tweed/)){
      add('M22 36 L27 34 H37 L42 36 L48 42 L45 49 L42 47 V56 H22 V47 L19 49 L16 42Z');add('M27 35 L32 41 L37 35 L35 44 H29Z','#eee2d7');add('M22 53 H42 V57 H22Z',lo);add('M25 45 V52 M39 45 V52',hi,.0);
      s+=line('M24 48 H27 M37 48 H40 M24 54 H40',hi,.8)+path('M31 47 H33 V49 H31Z M31 53 H33 V55 H31Z',edge);
    }else if(is(/top-halfzip/)){
      add('M21 35 L27 33 H37 L43 35 L48 42 L45 50 L42 48 V64 H22 V48 L19 50 L16 42Z');add('M27 33 H37 V40 H27Z',lo);add('M31 39 H33 V55 H31Z',hi);add('M30 53 H34 V56 H30Z',edge);add('M22 61 H42 V64 H22Z',lo);
    }else if(is(/top-varsity/)){
      add('M21 35 L27 33 H37 L43 35 L49 42 L45 51 L41 48 V64 H23 V48 L19 51 L15 42Z');add('M21 39 H25 V61 H21Z',hi);add('M39 39 H43 V61 H39Z',lo);add('M30 36 H34 V64 H30Z',lo);add('M22 60 H42 V64 H22Z',hi);s+=line('M22 48 H26 M38 48 H42',hi,.8);
    }else if(is(/top-sweatshirt/)){
      add('M20 35 L26 33 H38 L44 35 L49 42 L45 51 L42 49 V64 H22 V49 L18 51 L15 42Z');add('M27 34 H37 V38 H27Z',lo);add('M22 59 H42 V64 H22Z',lo);add('M18 45 H22 V53 H18Z M42 45 H46 V53 H42Z',lo);
    }else if(is(/top-tee/)){
      add('M22 36 L27 34 H37 L42 36 L47 42 L44 49 L41 47 V62 H23 V47 L20 49 L17 42Z');
      add('M27 35 H37 V38 H27Z',hi);add('M23 59 H41 V62 H23Z',lo);add('M25 44 H27 V53 H25Z',mid);
    }else{
      add('M21 36 L27 34 H37 L43 36 L48 42 L45 50 L42 48 V63 H22 V48 L19 50 L16 42Z');add('M22 39 H42 V43 H22Z',hi);add('M22 59 H42 V63 H22Z',lo);
    }
    return dataUri(svg(`<g transform="translate(32 0) scale(${width},1) translate(-32 0)">${s}</g>`));
  }
  function bottomLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'bottom',id),hi=tint(c,28),lo=tint(c,-35),edge='#575361';let s='';
    if(/skirt|micro|long-skirt|tiered/.test(id)||id==='bottom-pleated'){
      const hem=/long/.test(id)?84:/tiered/.test(id)?84:72;
      s=path(`M23 57 H41 L45 ${hem} H19Z`,c,edge,1.4)+path(`M22 ${hem-4} H42 L44 ${hem} H20Z`,lo)+path('M25 59 H39 M32 60 V69',hi,.8);
      if(/pleated/.test(id))s+=line('M26 60 L24 70 M29 60 L28 71 M35 60 L36 71 M38 60 L40 70',hi,.9);
      if(/tiered/.test(id))s+=path('M21 70 H43 V73 H21Z M20 78 H44 V81 H20Z',hi);
      if(/ribbon/.test(id))s+=path('M30 59 L32 57 L34 59 L32 62Z','#ead2bd');
    }else if(/shorts/.test(id)){
      s=path('M22 57 H42 L43 73 H34 L32 66 L29 73 H21Z',c,edge,1.4)+path('M22 68 H29 L29 72 H22Z M35 68 H42 V72 H35Z',lo)+line('M32 58 V67',hi,.8);
    }else{
      const wide=/wide|culottes/.test(id),cargo=/cargo/.test(id),flare=/flare/.test(id),width=wide?4:0;
      s=path(`M22 57 H42 L43 ${wide?81:82} L39 84 H34 L32 68 L29 84 H24 L21 81Z`,c,edge,1.4)+
        path(`M23 60 H${29-width} L28 80 H24Z`,hi)+path(`M35 60 H${41+width} L40 80 H36Z`,lo)+line('M32 59 V68',hi,.8)+path('M24 80 H29 V83 H24Z M35 80 H40 V83 H35Z',lo);
      if(/jeans/.test(id))s+=line('M23 61 L27 66 M41 61 L37 66 M29 68 H35',tint(c,45),.8)+path('M26 59 H29 V61 H26Z M35 59 H38 V61 H35Z',lo);
      if(cargo)s+=path('M22 67 H27 V74 H22Z M37 67 H42 V74 H37Z',lo,edge,.7)+line('M23 69 H26 M38 69 H41',hi,.7);
      if(/tailored|pleated/.test(id))s+=line('M27 59 V78 M37 59 V78',hi,.7)+path('M29 58 H35 V61 H29Z',lo);
      if(flare)s+=path('M24 76 H29 L30 83 H22Z M35 76 H40 L42 83 H34Z',hi);
    }
    const genderHip=isMale(r)?1:1.035;const width=clamp(((Number(o.hipWidth)||1)*.65+(Number(o.thighWidth)||1)*.35)*genderHip,.78,1.3);
    return dataUri(svg(`<g transform="translate(32 0) scale(${width},1) translate(-32 0)">${s}</g>`));
  }
  function dressLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'dress',id),hi=tint(c,28),lo=tint(c,-34),edge='#5c5361';let s=path('M25 36 H39 L43 42 L41 49 L46 81 L18 81 L23 49 L21 42Z',c,edge,1.5)+path('M25 39 H39 L41 45 H23Z',hi)+path('M23 76 H41 L43 81 H21Z',lo);
    if(/shirt|collar/.test(id))s+=path('M27 36 L32 41 L37 36 L35 45 H29Z','#f4eadd',edge,.8)+path('M31 45 V66 H33 V45Z',lo)+path('M28 38 H36 V40 H28Z',hi);
    if(/floral/.test(id))s+=path('M24 56 H26 V58 H24Z M37 60 H39 V62 H37Z M29 68 H31 V70 H29Z M34 51 H36 V53 H34Z','#f7e6d7')+path('M25 58 H26 V61 H25Z M38 62 H39 V65 H38Z','#88a17d');
    if(/pinafore/.test(id))s+=path('M25 37 H28 V53 H36 V37 H39 L42 77 H22Z',lo)+path('M25 40 H39 V44 H25Z',hi);
    if(/party|satin/.test(id))s+=path('M31 43 H33 V69 H31Z',hi)+path('M21 69 H43 V73 H21Z',hi);
    if(/ribbon/.test(id))s+=path('M29 45 L32 42 L35 45 L32 49Z','#f5e2d2')+path('M31 50 H33 V56 H31Z',hi);
    if(/knit/.test(id))s+=line('M24 55 H27 M37 55 H40 M25 62 H28 M36 62 H39',hi,.8);
    const width=clamp((Number(o.hipWidth)||1)*.28+(Number(o.shoulderWidth)||1)*.36+(Number(o.waistWidth)||1)*.36,.78,1.28);
    return dataUri(svg(`<g transform="translate(32 0) scale(${width},1) translate(-32 0)">${s}</g>`));
  }
  function outerLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'outer',id),hi=tint(c,27),lo=tint(c,-34),edge='#514d5a';let s=path('M21 36 H43 L49 43 L46 51 L43 49 V66 H21 V49 L18 51 L15 43Z',c,edge,1.5)+path('M22 39 H27 V64 H22Z',hi)+path('M37 39 H42 V64 H37Z',lo)+path('M30 39 H34 V65 H30Z',lo);
    if(/coat|trench/.test(id))s=path('M21 35 H43 L49 43 L46 51 L43 49 V82 H21 V49 L18 51 L15 43Z',c,edge,1.5)+path('M26 38 L32 45 L38 38 L36 57 H28Z',hi)+path('M21 75 H43 V82 H21Z',lo)+line('M32 46 V78',hi,.8);
    if(/denim/.test(id))s+=path('M26 39 H29 V65 H26Z M35 39 H38 V65 H35Z',lo)+path('M23 51 H28 V55 H23Z M36 51 H41 V55 H36Z',hi);
    if(/varsity/.test(id))s+=path('M18 42 H22 V61 H18Z M42 42 H46 V61 H42Z',hi)+path('M21 62 H43 V66 H21Z',hi);
    if(/puffer/.test(id))s+=path('M21 45 H43 V48 H21Z M20 53 H44 V56 H20Z M21 61 H43 V64 H21Z',hi)+path('M25 38 H28 V64 H25Z M36 38 H39 V64 H36Z',lo);
    if(/blazer/.test(id))s+=path('M25 36 L32 43 L29 51 L26 48Z M39 36 L32 43 L35 51 L38 48Z',hi)+path('M28 54 H30 V57 H28Z M34 54 H36 V57 H34Z',lo);
    if(/hood/.test(id))s+=path('M25 34 H39 L42 40 L38 44 H26 L22 40Z',lo,edge,.8)+path('M28 42 H30 V50 H28Z M34 42 H36 V50 H34Z',hi);
    const width=clamp((Number(o.shoulderWidth)||1)*.5+(Number(o.waistWidth)||1)*.5,.78,1.28);
    return dataUri(svg(`<g transform="translate(32 0) scale(${width},1) translate(-32 0)">${s}</g>`));
  }
  function shoesLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'shoes',id),hi=tint(c,27),lo=tint(c,-32),edge='#51464d';let s='';
    if(/boots/.test(id))s=path('M23 78 H29 V87 H31 V91 H21 V87 H22Z M35 78 H41 V87 H42 V91 H32 V87 H35Z',c,edge,1.2)+path('M21 88 H31 V91 H21Z M32 88 H42 V91 H32Z',lo)+path('M24 80 H28 V86 H24Z M36 80 H40 V86 H36Z',hi);
    else if(/heels/.test(id))s=path('M23 82 H29 L30 87 H33 L32 91 H21 L22 88Z M35 82 H41 L42 87 H44 L43 91 H32 L34 88Z',c,edge,1.2)+path('M22 89 H32 V91 H22Z M33 89 H43 V91 H33Z',lo);
    else if(/sandal/.test(id))s=path('M22 84 H30 L31 90 H21Z M34 84 H42 L43 90 H33Z',c,edge,1.1)+line('M23 83 L28 88 M29 83 L24 89 M35 83 L40 88 M41 83 L36 89',lo,1);
    else s=path('M22 82 H29 L31 86 L30 90 H20 L21 87Z M35 82 H42 L43 87 L44 90 H33 L33 86Z',c,edge,1.2)+path('M21 88 H31 V91 H20Z M33 88 H44 V91 H33Z',lo)+path('M23 84 H28 V86 H23Z M36 84 H41 V86 H36Z',hi);
    if(/maryjane/.test(id))s+=line('M23 85 H29 M35 85 H41',hi,1);
    if(/loafer|leather/.test(id))s+=line('M23 85 H28 M36 85 H41',hi,.8);
    if(/platform/.test(id))s+=path('M20 89 H31 V92 H20Z M33 89 H44 V92 H33Z',lo);
    return dataUri(svg(s));
  }
  function accessoryLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'accessory',id),hi=tint(c,34),lo=tint(c,-30);let s='';
    if(id==='acc-glasses')s=path('M22 17 H29 V22 H22Z M35 17 H42 V22 H35Z', 'none',lo,1.1)+line('M29 19 H35',lo,1)+path('M24 18 H26 V19 H24Z M37 18 H39 V19 H37Z',hi);
    if(id==='acc-hat'||id==='acc-beret')s=path(id==='acc-beret'?'M20 9 L24 4 L33 2 L42 6 L44 11 L40 13 L23 13Z':'M19 10 L22 5 L31 3 L41 6 L45 12 L19 13Z',c,'#51464d',1.1)+path('M23 10 H41 V12 H23Z',lo)+path('M27 6 H35 V7 H27Z',hi);
    if(id==='acc-ribbon')s=path('M24 9 L29 7 L31 11 L28 15 L23 13Z M40 9 L35 7 L33 11 L36 15 L41 13Z M30 10 H34 V14 H30Z',c,'#765b65',.8)+path('M25 10 H28 V11 H25Z M36 10 H39 V11 H36Z',hi);
    if(id==='acc-flower')s=path('M31 7 H33 V10 H36 V12 H33 V15 H31 V12 H28 V10 H31Z',c,'#8d7180',.7)+path('M31 10 H33 V12 H31Z','#e5c477');
    if(id==='acc-earrings')s=path('M20 22 H22 V25 H20Z M42 22 H44 V25 H42Z',c)+path('M20 25 H22 V28 H20Z M42 25 H44 V28 H42Z',hi);
    if(id==='acc-necklace')s=line('M27 34 L29 39 H35 L37 34',c,1)+path('M31 39 H33 V42 H31Z',hi);
    if(id==='acc-scarf')s=path('M27 34 H37 L39 39 H25Z',c,'#514d5a',.8)+path('M35 39 H38 V49 H35Z',lo);
    if(id==='acc-watch')s=path('M16 54 H19 V59 H16Z',c,'#51464d',.7);
    if(id==='acc-bag'||id==='acc-purse')s=path('M43 47 H48 V57 H43Z',c,'#51464d',.8)+line('M44 47 L45 43 H47 L48 47',lo,.8)+path('M44 50 H47 V51 H44Z',hi);
    if(id==='acc-backpack')s=path('M19 38 H23 V58 H19Z M41 38 H45 V58 H41Z',lo)+path('M20 42 H44 V61 H20Z',c,'#51464d',1)+path('M24 46 H40 V53 H24Z',lo)+path('M29 47 H35 V49 H29Z',hi);
    if(id==='acc-bowtie')s=path('M27 36 L31 37 L31 40 L27 41 L25 39Z M37 36 L33 37 L33 40 L37 41 L39 39Z M31 37 H33 V41 H31Z',c,'#51464d',.7);
    if(id==='acc-belt')s=path('M22 57 H42 V59 H22Z M31 56 H34 V60 H31Z',lo);
    return s?dataUri(svg(s)):'';
  }
  function outfitLayers(r){
    const o=r?.outfit||{},list=[];
    if(o.isSleeping&&o.sleepwear){
      const id=String(o.sleepwear),c=colorFor(o,'sleep',id),hi=tint(c,26),lo=tint(c,-28);
      if(/nightgown|robe|floral/.test(id)){
        let d=path('M25 36 H39 L42 43 L40 50 L45 82 H19 L24 50 L22 43Z',c,'#5c5361',1.4)+path('M24 75 H40 L43 82 H21Z',lo);
        if(/robe/.test(id))d+=path('M27 36 L32 42 L37 36 L35 48 H29Z',hi)+line('M32 45 V80',lo,1)+path('M23 54 H28 V59 H23Z M36 54 H41 V59 H36Z',lo);
        if(/floral/.test(id))d+=path('M25 56 H27 V58 H25Z M36 62 H38 V64 H36Z M29 70 H31 V72 H29Z',hi)+path('M26 58 H27 V60 H26Z M37 64 H38 V66 H37Z', '#8ba27d');
        list.push(img('sc-avatar-dress',dataUri(svg(d)),'睡衣裙'));
      }else{
        list.push(img('sc-avatar-top',topLayer({...r,outfit:{...o,topColor:c,customColors:{...(o.customColors||{}),top:c}}},id==='sleep-tee'?'top-tee':id==='sleep-cloud'?'top-hoodie':'top-knit'),'睡衣上装'));
        list.push(img('sc-avatar-bottom',bottomLayer({...r,outfit:{...o,bottomColor:c,customColors:{...(o.customColors||{}),bottom:c}}},id==='sleep-shorts'?'bottom-shorts':'bottom-pants'),'睡衣下装'));
        if(id==='sleep-cloud')list.push(img('sc-avatar-sleep-detail',dataUri(svg(path('M27 49 H30 V47 H34 V49 H37 V52 H27Z',hi))),'云朵图案'));
      }
    }
    else{
      const mode=o.lowerWearMode||(/^dress-/.test(String(o.dress||''))?'dress':'bottom');
      if(mode==='dress'&&o.dress)list.push(img('sc-avatar-dress',dressLayer(r,o.dress),'连衣裙'));
      else {if(o.bottom)list.push(img('sc-avatar-bottom',bottomLayer(r,o.bottom),'下装'));if(o.top)list.push(img('sc-avatar-top',topLayer(r,o.top),'上衣'));}
      if(o.outer&&o.outer!=='outer-none')list.push(img('sc-avatar-outer',outerLayer(r,o.outer),'外套'));
    }
    if(o.shoes)list.push(img('sc-avatar-shoes',shoesLayer(r,o.shoes),'鞋履'));
    return list;
  }
  function makeFrame(r){
    const o=r?.outfit||{},layers=[];
    layers.push(img('sc-avatar-hair-back',hairBack(r),'发型后层'));
    layers.push(img('sc-avatar-body',bodyLayer(r),'人物身体'));
    layers.push(img('sc-avatar-face',faceLayer(r),'人物面容'));
    layers.push(...outfitLayers(r));
    layers.push(img('sc-avatar-hair-front',hairFront(r),'发型前层'));
    const accessory=[...(Array.isArray(o.accessoryLayers)?o.accessoryLayers:[]),...(o.accessory&&o.accessory!=='acc-none'?[o.accessory]:[])];
    [...new Set(accessory)].forEach(id=>{const a=accessoryLayer(r,id);if(a)layers.push(img('sc-avatar-accessory',a,'配饰'));});
    const artWidth=clamp(Number(o.bodyWidth)||1,.78,1.26),ageHeight={child:.88,teen:.95,young:1,adult:1,elder:.97}[ageStage(r?.age)]||1,artHeight=clamp((Number(o.bodyHeight)||1)*ageHeight,.78,1.14);
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${bodyArchetype(r)}" role="img" aria-label="${esc(r?.name||'SPACE CITY 居民')}" style="--sc-doll-tilt:0deg;--sc-body-scale:${artWidth};--sc-body-scale-y:${artHeight}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){const action=String(r?.motion?.action||r?.pose||'idle');const safeAction=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';return `<span class="sc-character-animated sc-motion-${safeAction}">${makeFrame(r,frame)}</span>`;}
  function thumbnail(r,slot,item,color){
    const copy=JSON.parse(JSON.stringify(r||{}));copy.outfit={...(copy.outfit||{})};
    if(slot==='hair'){copy.outfit.hair=item;if(color)copy.outfit.hairColor=color;}
    else if(slot==='sleep'){copy.outfit={...(copy.wardrobe?.sleepOutfit||copy.outfit),isSleeping:true,sleepwear:item};}
    else if(slot==='dress'){copy.outfit.dress=item;copy.outfit.top='';copy.outfit.lowerWearMode='dress';if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),dress:color};}
    else if(slot==='accessory'){copy.outfit.accessoryLayers=item==='acc-none'?[]:[item];copy.outfit.accessory='acc-none';if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),accessory:color};}
    else {copy.outfit[slot]=item;if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),[slot]:color};if(slot==='top'||slot==='bottom'){copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';}}
    copy.motion={...(copy.motion||{}),action:'idle',facing:'down'};copy.pose='idle';
    return `<span class="sc-cloth-model-preview">${render(copy,0)}</span>`;
  }
  const defaultColor=(slot,item)=>colorFor({},slot,item);
  function clearCache(){cache.clear();}
  function diagnostics(r){return {format:'hand-authored-pixel-path-svg-layers',usesCharacterPng:false,usesCanvasPng:false,usesGeometricAssembly:false,version:VERSION,bodyArchetype:bodyArchetype(r),ageStage:ageStage(r?.age),gender:isMale(r)?'male':'female',layers:['hair-back','body','face','clothing','shoes','hair-front','accessories']};}
  window.LRSpaceCityAvatarArt={version:VERSION,render,renderFrame:(r)=>makeFrame(r),thumbnail,defaultColor,clearCache,ageStage,bodyArchetype,diagnostics};
})();
