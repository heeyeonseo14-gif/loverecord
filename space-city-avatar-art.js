/* LOVE RECORD · SPACE CITY · ANIME CHIBI VECTOR ATELIER V25
 * Fully layered, editable SVG-path character art. No character PNGs, canvas
 * rasterization, bitmap standees, or primitive-shape character assembly.
 * Every garment remains a separately wearable vector layer.
 */
(()=>{
  'use strict';
  const VERSION=25;
  if(window.LRSpaceCityAvatarArt?.version===VERSION)return;
  const cache=new Map();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hexOK=v=>/^#[0-9a-f]{6}$/i.test(String(v||''));
  const safe=(v,f='#c99eb3')=>hexOK(v)?String(v):f;
  const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const tint=(h,n)=>'#'+rgb(safe(h)).map(x=>clamp(x+n,0,255).toString(16).padStart(2,'0')).join('');
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  const isMale=r=>{const g=String(r?.gender||'').trim();return /男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine')};
  const bodyArchetype=r=>ageStage(r?.age)+'-'+(isMale(r)?'male':'female');
  const skinFor=o=>safe(o?.skin,'#f1c9ac');
  const hairFor=o=>safe(o?.hairColor,'#51404e');
  const colorFor=(o,slot,item)=>{
    const key={top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];
    const custom=o?.customColors?.[slot];
    const palette={
      'top-tee':'#f2e9e2','top-shirt':'#eee5d8','top-knit':'#c3a7ca','top-hoodie':'#9dbbd0','top-cardigan':'#d7afc0','top-sweater':'#b9a4bd','top-blouse':'#e8b7b2','top-turtleneck':'#68758f','top-offshoulder':'#d9a9b8','top-sailor':'#e9e5d8','top-polo':'#a9bd9c','top-vest':'#dfc18c','top-camisole':'#e4a9b5','top-lace':'#eee0d8','top-crop':'#bba3ce','top-sports':'#8eb9c7','top-sweatshirt':'#a8a2b7','top-denim':'#7796b7','top-wrap':'#c98d98','top-tweed':'#b99c86','top-puff':'#e9c9c6','top-varsity':'#61728f','top-overshirt':'#84977d','top-halfzip':'#b8a37c',
      'bottom-pants':'#66748e','bottom-jeans':'#7899bb','bottom-wide':'#9a746b','bottom-cargo':'#9aa887','bottom-pleated':'#887d9b','bottom-shorts':'#d9c18e','bottom-skirt':'#d4a8bd','bottom-leggings':'#4a4d5a','bottom-culottes':'#ddd2c3','bottom-flare':'#657b9b','bottom-tailored':'#555967','bottom-long-skirt':'#b59abf','bottom-micro':'#e5b0bb','bottom-jogger':'#8ea9c3','bottom-tiered-skirt':'#c38e9d','bottom-pleated-trousers':'#78859b','bottom-ribbon-shorts':'#dfb8ae',
      'dress-simple':'#ead9c9','dress-knit':'#aa91b8','dress-shirt':'#e9e2d9','dress-floral':'#d6a6b8','dress-summer':'#e3b0ad','dress-pinafore':'#687b9a','dress-party':'#b99bc7','dress-long':'#8f819c','dress-satin':'#d7a9b7','dress-collar':'#e4c998','dress-knitmaxi':'#9a8aa8','dress-ribbon':'#e0a6b2','dress-corset':'#b8879b',
      'outer-jacket':'#65758c','outer-coat':'#9b716a','outer-trench':'#d7c08d','outer-cardigan':'#b9a2c5','outer-denim':'#7896b2','outer-puffer':'#a09bad','outer-blazer':'#545866','outer-fleece':'#e5d9c8','outer-varsity':'#7897b7','outer-leather':'#514b55','outer-hoodie':'#ad9dc1','outer-hooded':'#ad9dc1',
      'shoes-sneaker':'#eee9df','shoes-canvas':'#e8dfd2','shoes-boots':'#63514c','shoes-sandal':'#b58872','shoes-loafer':'#6e6172','shoes-maryjane':'#8e6e80','shoes-heels':'#bd8a9a','shoes-leather':'#574b4a','shoes-platform':'#827286',
      'acc-hat':'#d3b681','acc-beret':'#c8a0b5','acc-bag':'#a77e6a','acc-purse':'#dfcbb3','acc-backpack':'#78869b','acc-necklace':'#d2b36d','acc-scarf':'#c99eb3','acc-ribbon':'#d98ea5','acc-flower':'#f0d7d0','acc-earrings':'#d5b96c','acc-glasses':'#716574','acc-watch':'#a98776','acc-bowtie':'#c99eb3','acc-belt':'#8c6e60','sleep-set':'#d8c3dc'
    };
    return safe(custom||palette[item]||o?.[key]||({top:'#c3a7ca',bottom:'#687b98',dress:'#ead9c9',outer:'#b9a2c5',shoes:'#eee9df',accessory:'#d5b96c',sleep:'#d8c3dc'}[slot]||'#c3a7ca'));
  };
  const defs=`<defs>
    <linearGradient id="skin" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#fff0df"/><stop offset=".48" stop-color="#f5d3bc"/><stop offset="1" stop-color="#d99f8e"/></linearGradient>
    <linearGradient id="hair" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".36" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#211d2b" stop-opacity=".38"/></linearGradient>
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#322b45" stop-opacity=".24"/></linearGradient>
    <radialGradient id="iris" cx=".34" cy=".22" r=".82"><stop stop-color="#fff" stop-opacity=".8"/><stop offset=".2" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="#241b36" stop-opacity=".05"/><stop offset="1" stop-color="#161322" stop-opacity=".5"/></radialGradient>
    <filter id="softShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="1.4"/></filter>
  </defs>`;
  const svg=inner=>`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="768" viewBox="0 0 128 192" preserveAspectRatio="xMidYMid meet">${defs}${inner}</svg>`;
  const uri=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(s).replace(/>\s+</g,'><'));
  const P=(d,fill,stroke='#66515b',sw=1.5,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const L=(d,stroke='#ffffff',sw=1.2,opacity=1)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
  const I=(cls,s,alt)=>`<img class="sc-avatar-layer ${cls}" src="${uri(s)}" alt="${esc(alt)}" draggable="false" decoding="async" loading="eager">`;
  const clip=(id)=>`<clipPath id="${id}"><path d="M34 40 C31 24 43 15 63 15 C85 15 97 28 94 51 L91 68 C89 84 78 95 64 96 C48 95 37 83 35 68Z"/></clipPath>`;
  function hairBack(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-short').replace(/^hair-/,'').toLowerCase(),c=hairFor(o),d=tint(c,-38),h=tint(c,26);let s='';
    const long=/long|wave|curl|braid|fishtail|ponytail|twin|hime|wolf|mullet|french|low-tie|layered|middle|curtain|halfup/.test(id);
    if(long){
      s+=P('M34 47 C28 29 34 13 49 9 C65 2 88 10 94 27 C101 45 94 72 99 96 C102 117 94 135 83 140 C78 122 81 102 76 88 L51 89 C48 107 51 125 39 140 C27 133 27 114 30 94 C32 75 25 62 34 47Z',d,'#4a3947',2.2);
      s+=P('M34 48 C31 29 40 14 54 12 C48 25 45 43 48 63 C51 85 48 110 39 128 C35 105 38 82 33 68Z',c,'none',0);
      s+=P('M84 19 C97 39 88 67 94 91 C98 112 94 125 85 134 C87 109 82 91 81 72 C78 49 78 31 84 19Z',tint(c,-18),'none',0);
      s+=L('M37 47 C36 75 42 99 35 121',h,2,.68)+L('M87 42 C87 70 93 98 89 118',h,1.8,.54);
      s+=L('M43 31 C39 55 47 77 43 101',tint(c,34),1.1,.48)+L('M50 20 C46 43 53 61 50 83',tint(c,20),.9,.38)+L('M79 23 C84 48 80 68 85 91',tint(c,38),1.2,.42)+L('M91 55 C94 76 95 94 91 110',tint(c,24),.9,.38);
    }else{
      s+=P('M34 49 C27 30 35 13 50 8 C68 2 89 11 94 28 C99 43 94 60 88 69 L40 70 C32 64 29 57 34 49Z',d,'#493844',2.1);
      s+=P('M37 45 C35 26 47 13 61 11 C53 20 51 34 52 47 C48 53 43 58 39 61Z',c,'none',0);
      s+=L('M45 22 C53 14 67 12 77 17',h,2,.62)+L('M39 34 C42 25 48 20 54 17',tint(c,36),1.05,.52)+L('M55 13 Q67 7 78 15',tint(c,24),.85,.38);
    }
    if(/ponytail|highponytail|lowponytail/.test(id)){
      s+=P(/low/.test(id)?'M86 36 C104 40 108 63 102 88 C98 105 90 115 83 113 C87 94 91 76 86 60Z':'M85 20 C105 15 112 30 108 50 C105 67 94 76 88 70 C96 53 95 36 85 20Z',c,'#493844',2);
      s+=L('M93 36 C101 52 97 75 91 90',h,2,.7);
    }
    if(/twin/.test(id))s+=P('M35 26 C20 18 15 32 19 49 C22 61 31 65 36 59 C29 49 30 36 35 26Z M92 25 C108 18 113 33 109 49 C106 62 97 66 92 58 C99 47 98 36 92 25Z',c,'#493844',2);
    if(/koreanc/.test(id))s+=P('M34 43 C25 50 24 61 31 70 C35 75 40 73 40 67 C35 62 35 54 42 49Z M89 43 C98 50 99 61 92 70 C88 75 83 73 83 67 C88 62 88 54 81 49Z',c,'#493844',1.7)+L('M31 60 Q28 67 35 71 M92 60 Q95 67 88 71',tint(c,30),1.2,.6);
    if(/braid|frenchbraid|fishtail/.test(id))s+=P('M39 60 C24 74 29 93 35 102 C27 115 33 131 44 136 C48 125 42 116 47 105 C39 95 42 85 47 76Z M88 60 C103 75 99 94 93 103 C101 116 95 131 84 136 C80 125 86 116 81 105 C89 95 86 85 81 76Z',c,'#493844',1.8);
    if(/bun|highbun/.test(id))s+=P('M43 15 C40 3 54 -1 66 2 C81 4 87 17 79 25 C68 34 48 29 43 15Z',c,'#493844',2);
    if(/lowbun/.test(id))s+=P('M46 81 C44 70 54 65 65 67 C78 69 82 82 73 91 C62 100 48 94 46 81Z',c,'#493844',1.8);
    if(long)s+=L('M32 63 C31 83 34 101 32 116 M39 70 C42 90 40 108 36 124 M94 62 C91 83 97 100 93 117 M87 71 C84 91 88 108 85 124',tint(c,20),1,.42)+L('M45 91 C47 108 44 121 40 132 M82 91 C80 108 84 121 88 132',tint(c,38),.8,.42);
    s+=L('M38 34 C39 22 48 13 58 10 M57 14 Q72 6 83 18',h,1.4,.42)+L('M35 51 Q32 63 36 73 M90 48 Q95 59 91 70',tint(c,38),.8,.4);
    if(/wave|curl|longcurl|frenchcurl|perm/.test(id))s+=L('M34 82 C24 94 40 102 31 116 C24 128 34 135 42 128 M92 82 C102 94 86 102 95 116 C102 128 92 135 84 128',tint(c,28),1.35,.7)+L('M36 90 Q31 98 37 105 M90 90 Q95 98 89 105',tint(c,14),.9,.55);
    if(/layered|wolf|mullet/.test(id))s+=P('M35 91 L28 118 Q34 132 41 135 L48 111Z M86 91 L100 118 Q94 132 87 135 L80 111Z',tint(c,-12),'none',0);
    return s;
  }
  function hairFront(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-wave').replace(/^hair-/,'').toLowerCase(),c=hairFor(o),h=tint(c,34),d=tint(c,-22);let s='';
    const male=isMale(r);
    let cap='M32 49 C28 28 38 12 54 9 C73 2 91 16 95 34 C97 45 91 51 88 55 C83 44 80 41 74 40 C67 48 59 49 53 42 C48 50 41 53 32 57Z';
    if(/bob|koreanc/.test(id))cap='M32 47 C26 26 39 10 57 8 C79 5 96 20 95 41 C95 46 93 50 90 53 C85 46 79 42 73 39 C68 44 63 46 58 43 C52 40 47 43 42 49 C38 52 35 53 32 54Z';
    if(/buzz|crew/.test(id))cap='M34 42 C33 25 44 13 61 11 C79 10 91 20 93 39 L85 39 C76 32 65 32 57 37 C49 40 42 42 34 46Z';
    if(/hime/.test(id))cap='M32 48 C27 25 41 9 59 8 C80 5 96 20 95 41 L89 58 C81 48 79 44 74 40 C65 47 58 46 52 41 C45 50 39 53 32 57Z';
    if(/curtain|middle|airy|air/.test(id))cap='M32 47 C28 26 39 11 56 8 C77 4 94 18 95 40 C88 34 82 31 76 29 C71 40 69 48 65 58 C61 48 57 38 53 31 C47 40 41 45 32 54Z';
    if(/comma/.test(id))cap='M32 47 C28 27 39 11 57 8 C76 6 94 19 95 40 C87 34 80 31 74 31 C75 41 72 50 63 56 C61 45 65 35 61 29 C54 42 43 48 32 54Z';
    if(/wave|curl|longcurl|frenchcurl|perm|wolf|mullet/.test(id))cap='M32 48 C26 31 31 14 49 8 C66 1 88 8 95 27 C100 42 93 52 88 57 C84 49 82 43 77 39 C73 47 68 49 63 43 C58 51 52 49 48 43 C43 50 38 54 32 56Z';
    if(/slick/.test(id))cap='M31 43 C34 20 48 8 68 9 C82 9 93 18 96 33 C83 23 70 24 58 33 C47 40 39 42 31 43Z';
    if(/messy|textured|fringe|shortlayer|two-block|undercut|permshort|medium-messy/.test(id))cap='M32 47 C26 29 35 13 52 8 C70 2 91 12 96 30 L91 45 L83 35 L76 42 L68 32 L59 43 L50 34 L43 49Z';
    if(/sidepart|parted/.test(id))cap='M32 46 C28 25 42 10 59 8 C78 5 94 19 96 39 C88 34 83 30 78 28 C70 27 65 32 59 39 C50 47 42 49 32 54Z';
    if(/two-block|undercut/.test(id))cap='M32 43 C33 24 45 10 62 8 C81 6 94 20 96 38 L87 36 L82 44 L75 34 L67 43 L59 32 L51 45 L43 36 L38 47Z';
    if(/textured|fringe|permshort/.test(id))cap='M32 47 C27 28 37 12 53 8 C71 2 91 13 96 30 L90 43 L85 34 L79 45 L72 34 L65 44 L57 34 L49 46 L42 36 L37 51Z';
    if(/wolf|mullet/.test(id))cap='M32 47 C27 28 36 12 53 8 C72 2 91 12 96 31 L90 44 L83 35 L76 43 L68 32 L60 44 L51 34 L43 49Z';
    s+=P(cap,c,'#493844',2.1);
    if(/long|wave|curl|longcurl|frenchcurl|layered|curtain|middle|hime|wolf|mullet|bob|koreanc/.test(id)){
      s+=P('M32 44 C27 55 29 67 34 75 C38 80 42 75 41 68 L40 49Z M89 43 C96 57 94 70 88 78 C83 82 80 75 82 68 L82 48Z',c,'#493844',1.8);
    }
    if(/airy|air/.test(id))s+=P('M45 17 C48 13 53 14 56 20 C58 27 55 37 50 44 C46 38 44 27 45 17Z M63 14 C69 12 74 18 74 25 C74 34 71 41 66 45 C62 37 61 24 63 14Z M78 18 C84 19 86 27 84 34 C82 39 79 43 76 45 C73 35 74 24 78 18Z',tint(c,6),'none',0)+L('M48 19 Q51 29 49 39 M65 17 Q68 28 66 40 M80 21 Q82 29 79 38',tint(c,36),.85,.7);
    else if(/curtain|middle/.test(id))s+=P('M58 15 C52 21 47 31 45 42 C50 40 55 33 60 25 C62 35 64 41 66 48 C70 37 73 28 76 20 C70 15 64 13 58 15Z',tint(c,8),'none',0);
    else if(/comma/.test(id))s+=P('M62 15 C73 12 80 19 81 29 C82 39 76 46 68 48 C74 39 73 32 67 28 C64 25 61 20 62 15Z',tint(c,12),'none',0);
    else if(/ponytail|highponytail|lowponytail|twin|bun|highbun|lowbun|braid|frenchbraid|fishtail/.test(id))s+=P('M34 44 C37 26 49 15 63 14 C78 13 90 26 92 42 L82 37 C74 31 68 33 62 39 C54 32 45 39 34 47Z',tint(c,5),'none',0);
    else if(/buzz|crew/.test(id))s+=P('M36 34 C43 18 55 13 68 15 C78 16 85 23 89 34 C75 29 63 28 52 33 C46 36 41 37 36 34Z',tint(c,7),'none',0);
    else if(/sidepart|parted/.test(id))s+=P('M36 40 C42 20 57 12 73 16 C81 18 86 23 91 34 C83 29 76 28 69 31 C59 35 51 47 36 48Z',tint(c,9),'none',0)+L('M68 17 Q63 28 60 41',d,1,.7);
    else if(/two-block|undercut/.test(id))s+=P('M34 42 C39 22 52 14 67 14 C80 14 88 23 91 39 L84 34 L76 42 L68 31 L59 42 L51 34 L43 46Z',tint(c,8),'none',0);
    else if(/textured|fringe|permshort|medium-messy|wolf|mullet/.test(id))s+=P('M34 43 C39 23 52 13 66 14 C81 14 89 25 92 41 L84 35 L77 44 L70 32 L62 44 L55 34 L47 46 L40 38Z',tint(c,8),'none',0);
    else s+=P('M35 42 C38 23 51 13 65 14 C80 14 88 26 91 41 C82 37 77 34 71 30 C66 41 60 45 56 38 C51 47 43 49 35 42Z',tint(c,8),'none',0);
    if(/halfup/.test(id))s+=P('M53 16 C51 4 69 2 77 11 C81 16 76 24 67 26 C59 26 54 22 53 16Z',c,'#493844',1.5)+P('M61 20 L67 23 L73 20 L70 27 L64 29 L58 26Z',tint(c,25),'#493844',.8);
    s+=L('M42 27 C49 17 58 14 66 16',h,1.55,.66)+L('M70 18 C80 21 84 28 86 34',h,1.35,.58)+L('M39 34 C43 24 51 18 58 16 M62 14 Q74 11 82 22 M46 43 Q51 35 56 30 M74 29 Q81 34 84 42',tint(c,48),.65,.36);
    s+=L('M39 46 Q43 26 57 18 M53 42 Q58 29 64 23 M74 20 Q87 27 91 43',tint(c,43),.82,.52)+L('M37 57 Q34 71 39 82 M91 58 Q95 70 90 82',tint(c,30),.82,.5);
    if(/messy|medium-messy|wolf/.test(id))s+=L('M35 43 L41 30 L47 36 L54 24 L61 33 M68 22 L74 33 L82 28 L89 42',h,1.5,.65);
    s+=L('M37 40 C40 29 46 20 53 17',tint(c,42),1.1,.56)+L('M49 45 C53 34 59 24 64 20',tint(c,34),.95,.48)+L('M70 19 C78 23 84 30 88 39',tint(c,36),1.05,.48)+L('M83 43 Q88 50 86 61',tint(c,24),.9,.38);
    if(/koreanc/.test(id)){s+=P('M34 44 C28 51 29 64 35 71 C39 76 43 71 41 64 C38 57 39 51 44 46Z M89 44 C95 51 94 64 88 71 C84 76 80 71 82 64 C85 57 84 51 79 46Z',tint(c,-5),'#554453',1.15)+L('M35 61 Q35 69 39 71 M90 61 Q90 69 86 71',tint(c,37),.9,.75)+L('M49 31 Q56 20 63 17 M66 18 Q75 22 81 31',tint(c,38),.8,.54)+L('M48 39 Q54 33 58 25 M70 25 Q76 31 80 38',tint(c,44),.75,.55);}
    else if(/long|wave|curl|bob|hime/.test(id))s+=L('M36 54 Q32 66 37 75 M91 53 Q96 65 90 75',tint(c,28),1.1,.5);
    return s;
  }
  function bodyLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),shade=tint(skin,-30),light=tint(skin,25),male=isMale(r),stage=ageStage(r?.age);
    const preset={slim:.88,feminine:1.0,masculine:1.08,full:1.16,balanced:1}[String(o.bodyShape||'balanced')]||1;
    const bw=clamp((Number(o.bodyWidth)||1)*preset*(male?1.03:.98),.78,1.25),sw=clamp(Number(o.shoulderWidth)||1,.78,1.28),hw=clamp(Number(o.hipWidth)||1,.78,1.28),aw=clamp(Number(o.armWidth)||1,.78,1.28),leg=clamp(Number(o.legLength)||1,.86,1.16),child=stage==='child';
    let s='';
    s+=P('M46 119 C46 132 45 146 45 165 C45 174 49 179 56 179 C61 179 63 174 63 166 L64 139 C65 151 66 164 67 171 C68 179 74 182 80 179 C85 176 85 170 83 162 L78 119Z',skin,'#815d59',1.8);
    s+=P('M45 77 C39 78 34 83 32 92 L25 119 C23 125 26 130 31 130 C36 130 38 125 40 120 L48 100Z M82 77 C89 78 94 84 96 92 L103 117 C105 124 102 129 97 130 C92 130 90 125 88 119 L80 99Z',skin,'#815d59',1.8);
    s+=P('M45 75 C49 72 56 71 64 71 C72 71 79 73 83 76 L81 120 C76 126 52 126 47 120Z',skin,'#815d59',1.8);
    s+=P('M48 80 C53 75 58 75 64 76 C70 75 75 77 78 81 L76 118 C67 122 58 122 51 118Z',`url(#skin)`,'none',0);
    s+=P('M48 86 C45 99 42 110 37 120 L33 121 C39 103 40 89 48 86Z',light,'none',0);
    s+=P('M80 86 C86 99 89 110 94 120 L98 121 C92 103 90 89 80 86Z',shade,'none',0);
    s+=P('M48 169 C51 167 59 168 63 171 L63 181 C61 186 48 187 43 184 C42 179 44 172 48 169Z M68 171 C73 168 80 169 83 172 C87 178 86 184 83 186 C75 188 68 185 66 181Z',skin,'#815d59',1.5)+P('M25 118 C23 121 24 127 28 130 C31 132 36 129 37 125 L36 119Z M91 119 L90 125 C91 130 96 132 100 129 C104 126 105 121 102 118Z',skin,'#815d59',1.05)+L('M27 125 Q29 128 31 128 M31 124 Q33 128 35 127 M94 127 Q96 128 98 125 M97 127 Q100 128 102 125',shade,.72,.65);
    s+=L('M47 83 C52 79 57 79 61 81 M68 81 C73 79 77 81 80 84',light,1.6,.7)+L('M48 86 Q54 91 62 90 M66 90 Q74 91 80 86',shade,.7,.28);
    s+=P('M61 70 C60 76 60 80 64 82 C68 80 68 76 67 70Z',skin,'#815d59',1.2);
    const scale=`translate(64 96) scale(${bw*(child?.94:1)*sw} 1) translate(-64 -96)`;
    return `<g transform="${scale}">${s}</g>`;
  }
  function faceLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),shade=tint(skin,-24),hair=hairFor(o),male=isMale(r),stage=ageStage(r?.age);
    const fw=clamp(Number(o.faceWidth)||1,.82,1.2),jaw=clamp(Number(o.jawWidth)||1,.82,1.2),cheek=clamp(Number(o.cheekFullness)||1,.75,1.3),chin=clamp(Number(o.chinLength)||1,.8,1.25);
    const eyeSize=clamp(Number(o.eyeSize)||.94,.72,1.42),gap=clamp(Number(o.eyeSpacing)||1,.72,1.32),eRound=clamp(Number(o.eyeRoundness)||1,.68,1.42),eY=clamp(Number(o.eyeHeight)||0,-18,18)*.36,tilt=clamp(Number(o.eyeTilt)||0,-10,10)*.26;
    const browH=clamp(Number(o.browHeight)||0,-16,16)*.28,browA=clamp(Number(o.browAngle)||0,-10,10)*.14,browT=clamp(Number(o.browThickness)||1,.55,1.65);
    const noseW=clamp(Number(o.noseWidth)||1,.65,1.5),noseL=clamp(Number(o.noseLength)||1,.68,1.42),mouthW=clamp(Number(o.mouthWidth)||1,.75,1.3),lip=clamp(Number(o.lipFullness)||1,.65,1.55);
    const spread=(fw-1)*16+(cheek-1)*5,jawX=(jaw-1)*10,chinY=(chin-1)*9;
    let s=`<defs><linearGradient id="faceSkinTone" x1="0" y1="0" x2=".88" y2="1"><stop stop-color="${tint(skin,27)}"/><stop offset=".48" stop-color="${skin}"/><stop offset="1" stop-color="${tint(skin,-22)}"/></linearGradient><radialGradient id="faceGlow"><stop stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
    s+=P('M35 51 C30 46 29 54 32 62 C33 67 36 68 39 65Z M93 51 C98 46 99 54 96 62 C95 67 92 68 89 65Z',tint(skin,-3),'#9d7169',1.05);
    let face=`M${43-spread} 34 C${42-spread} 23 52 17 64 17 C78 17 ${87+spread} 25 ${86+spread} 39 C${87+jawX} 57 ${83+jawX} 72 ${75+jawX/2} 82 C70 ${90+chinY} 58 ${90+chinY} 53 82 C45 72 ${41-jawX} 58 ${43-spread} 34Z`;
    if(stage==='child')face=face.replace('17 C','18 C');
    s+=P(face,`url(#faceSkinTone)`,'#966d65',1.35);
    s+=P('M41 39 C43 28 52 22 62 22',tint(skin,30),'none',0)+P('M85 39 C84 28 77 23 69 22',tint(skin,25),'none',0)+L('M42 60 Q44 74 54 81 M86 60 Q84 74 74 81',tint(skin,-12),.65,.32)+L('M55 27 Q64 23 73 27',tint(skin,32),.7,.36);
    s+=`<ellipse cx="64" cy="49" rx="26" ry="21" fill="url(#faceGlow)" opacity=".34"/>`;
    s+=P('M37 58 C40 70 47 78 55 82 C48 77 43 68 42 57Z',shade,'none',0)+P('M91 58 C88 70 81 78 73 82 C80 77 85 68 86 57Z',shade,'none',0);
    const lx=52-(gap-1)*11,rx=76+(gap-1)*11,yy=53+eY;
    function eye(x,side){
      const w=9.4*eyeSize,h=(7.6+eRound*2.2)*eyeSize,y=yy+(side==='L'?tilt:-tilt),x1=x-w,x2=x+w;
      let shape=String(o.eyeShape||'almond');let eyePath;
      if(shape==='round')eyePath=`M${x1} ${y} C${x1+1} ${y-h*1.05} ${x2-1} ${y-h*1.05} ${x2} ${y} C${x2-1} ${y+h*1.1} ${x1+1} ${y+h*1.1} ${x1} ${y}Z`;
      else if(shape==='narrow')eyePath=`M${x1} ${y} C${x1+4} ${y-h*.65} ${x2-4} ${y-h*.65} ${x2} ${y} C${x2-4} ${y+h*.7} ${x1+4} ${y+h*.7} ${x1} ${y}Z`;
      else if(shape==='down')eyePath=`M${x1} ${y-h*.2} C${x1+4} ${y-h*.95} ${x2-2} ${y-h*.45} ${x2} ${y+h*.3} C${x2-4} ${y+h*1.0} ${x1+3} ${y+h*.85} ${x1} ${y-h*.2}Z`;
      else eyePath=`M${x1} ${y} C${x1+3} ${y-h} ${x2-3} ${y-h} ${x2} ${y} C${x2-3} ${y+h*.92} ${x1+3} ${y+h*.92} ${x1} ${y}Z`;
      let a=P(eyePath,'#fffaf4','#644b59',1.15);
      a+=`<defs><clipPath id="eyeclip${side}"><path d="${eyePath}"/></clipPath><linearGradient id="eyegrad${side}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${tint(safe(o.eyeColor,'#66547f'),64)}"/><stop offset=".34" stop-color="${safe(o.eyeColor,'#66547f')}"/><stop offset="1" stop-color="${tint(safe(o.eyeColor,'#66547f'),-42)}"/></linearGradient><radialGradient id="eyeshine${side}" cx=".28" cy=".2"><stop stop-color="#fff" stop-opacity=".98"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
      a+=`<g clip-path="url(#eyeclip${side})">`;
      a+=`<ellipse cx="${x}" cy="${y+1.2}" rx="${w*.53}" ry="${h*.77}" fill="url(#eyegrad${side})" stroke="#594052" stroke-width=".55"/>`;
      a+=`<ellipse cx="${x}" cy="${y+2.7}" rx="${w*.205}" ry="${h*.43}" fill="#191525"/>`;
      a+=`<ellipse cx="${x}" cy="${y+4.7}" rx="${w*.33}" ry="${h*.18}" fill="#171323" opacity=".22"/>`;
      for(let k=-3;k<=3;k++)a+=`<path d="M${x+k*w*.12} ${y+1} l${k*.38} ${h*.38}" stroke="${tint(safe(o.eyeColor,'#66547f'),-18)}" stroke-width=".5" opacity=".72"/>`;
      a+=`<path d="M${x-w*.48} ${y-h*.12} Q${x} ${y-h*.98} ${x+w*.48} ${y-h*.08}" fill="none" stroke="#38263d" stroke-width=".72" opacity=".85"/>`;
      a+=`<ellipse cx="${x-w*.18}" cy="${y-h*.22}" rx="${w*.22}" ry="${h*.23}" fill="#fff"/>`;
      a+=`<ellipse cx="${x+w*.2}" cy="${y+h*.16}" rx="${w*.09}" ry="${h*.1}" fill="#fff" opacity=".9"/>`;
      a+=`<ellipse cx="${x-w*.35}" cy="${y-h*.18}" rx="${w*.31}" ry="${h*.3}" fill="url(#eyeshine${side})"/>`;
      a+=`<path d="M${x-w*.52} ${y+h*.55} Q${x} ${y+h*.95} ${x+w*.52} ${y+h*.52}" fill="none" stroke="#fff" stroke-width=".55" opacity=".45"/>`;
      a+='</g>';
      a+=L(`M${x-w*.92} ${y-h*.12} Q${x-w*.45} ${y-h*1.16} ${x+w*.34} ${y-h*.78} Q${x+w*.7} ${y-h*.5} ${x+w*.88} ${y-h*.08}`,'#463047',1.25);
      a+=L(`M${x-w*.78} ${y-h*.42} l-2.1 -2.2 M${x-w*.5} ${y-h*.78} l-1.5 -2.3 M${x+w*.48} ${y-h*.7} l1.6 -2 M${x+w*.78} ${y-h*.32} l2 -1.5`,'#463047',.72,.9);
      a+=L(`M${x-w*.3} ${y+h*.96} Q${x} ${y+h*1.08} ${x+w*.3} ${y+h*.93}`,tint(skin,-15),.65,.68)+L(`M${x-w*.86} ${y-h*.1} l-2.3 -1.6 M${x-w*.72} ${y-h*.55} l-1.5 -2.1 M${x+w*.7} ${y-h*.42} l2.0 -1.7`, '#493347',.7,.82);
      return a;
    }
    const browColor=tint(hair,-12);
    s+=P(`M${lx-8} ${yy-13+browH} Q${lx-1} ${yy-18+browH-browA} ${lx+8} ${yy-13+browH} Q${lx+1} ${yy-14+browH} ${lx-8} ${yy-13+browH}Z`,browColor,'none',0)+P(`M${rx-8} ${yy-13+browH} Q${rx+1} ${yy-18+browH+browA} ${rx+8} ${yy-13+browH} Q${rx-1} ${yy-14+browH} ${rx-8} ${yy-13+browH}Z`,browColor,'none',0);
    s+=L(`M${lx-6} ${yy-15+browH} Q${lx} ${yy-17+browH} ${lx+6} ${yy-15+browH} M${rx-6} ${yy-15+browH} Q${rx} ${yy-17+browH} ${rx+6} ${yy-15+browH}`,tint(hair,22),.48,.58);
    if(browT>1.12)s+=L(`M${lx-7} ${yy-14+browH} Q${lx} ${yy-18+browH} ${lx+7} ${yy-14+browH} M${rx-7} ${yy-14+browH} Q${rx} ${yy-18+browH} ${rx+7} ${yy-14+browH}`,browColor,.55);
    s+=eye(lx,'L')+eye(rx,'R');
    s+=L(`M${lx-8} ${yy-7} Q${lx} ${yy-12} ${lx+7} ${yy-7} M${rx-7} ${yy-7} Q${rx} ${yy-12} ${rx+8} ${yy-7}`,tint(hair,18),.65,.55)+L(`M${lx-6} ${yy+8} Q${lx} ${yy+12} ${lx+6} ${yy+8} M${rx-6} ${yy+8} Q${rx} ${yy+12} ${rx+6} ${yy+8}`,tint(skin,-15),.55,.45);
    s+=`<ellipse cx="${lx-8}" cy="${yy+12}" rx="5.2" ry="2.2" fill="#e58f98" opacity=".20"/><ellipse cx="${rx+8}" cy="${yy+12}" rx="5.2" ry="2.2" fill="#e58f98" opacity=".20"/>`;
    s+=L('M45 62 Q47 59 50 60 M78 60 Q81 59 83 62',tint(skin,-12),.55,.44)+L('M55 85 Q59 87 63 86 M66 86 Q70 87 73 85',tint(skin,-18),.48,.3);
    s+=`<ellipse cx="49" cy="72" rx="7.2" ry="3.5" fill="#e98d9e" opacity=".13"/><ellipse cx="79" cy="72" rx="7.2" ry="3.5" fill="#e98d9e" opacity=".13"/><ellipse cx="47" cy="70" rx="3.2" ry="1.15" fill="#ffd5d8" opacity=".32"/><ellipse cx="81" cy="70" rx="3.2" ry="1.15" fill="#ffd5d8" opacity=".32"/>`;
    s+=L(`M64 ${66+noseL*1.1} q${(noseW-1)*2} 2 2 1`,tint(skin,-23),.85,.8)+`<ellipse cx="64" cy="${68+noseL*1.1}" rx="1.3" ry=".8" fill="${tint(skin,-18)}" opacity=".65"/>`;
    const mw=4.4*mouthW,ml=lip*.8;
    if(r?.expression==='happy'||r?.expression==='laugh')s+=P(`M${64-mw} 75 Q64 ${82+ml} ${64+mw} 75 Q64 80 ${64-mw} 75Z`,'#a95f70','#87515f',.8)+P('M60 76 Q64 78 68 76', '#fff0e8','none',0);
    else if(r?.expression==='sad')s+=L(`M${64-mw} 79 Q64 76 ${64+mw} 79`,'#965e70',1.4);
    else if(r?.expression==='surprised')s+=`<ellipse cx="64" cy="78" rx="2.6" ry="3.3" fill="#a45e70"/>`;
    else s+=L(`M${64-mw} 77 Q64 ${78+ml} ${64+mw} 77`,'#985b6c',1.3);
    s+=L('M59 81 Q64 83 69 81','#fff0e7',.8,.8);
    if(o.freckles===true)s+=`<g fill="#9e7167" opacity=".5"><circle cx="46" cy="68" r=".8"/><circle cx="50" cy="70" r=".7"/><circle cx="78" cy="70" r=".7"/><circle cx="82" cy="68" r=".8"/></g>`;
    if(stage==='elder')s+=L('M47 48 Q50 46 53 48 M75 48 Q78 46 81 48',tint(skin,-25),.65,.55);
    if(male&&o.facialHair==='light-stubble')s+=`<path d="M49 76 Q64 89 79 76" fill="none" stroke="${tint(skin,-32)}" stroke-width="1" opacity=".4"/>`;
    s+=L('M58 88 Q64 90 70 88',tint(skin,34),.7,.6)+L('M61 91 Q64 92 67 91',tint(skin,-20),.42,.34);
    return `<defs>${clip('faceclip')}</defs>${s}`;
  }
  function topLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'top',id),hi=tint(c,30),lo=tint(c,-36),edge='#5c4d63';const male=isMale(r);let s='';
    let sleeve='M43 78 C36 79 33 84 30 94 L25 113 C29 119 35 120 39 115 L47 98Z M85 78 C92 79 95 84 98 94 L103 113 C99 119 93 120 89 115 L81 98Z';
    if(/puff|blouse/.test(id))sleeve='M43 78 C32 77 28 84 28 95 C30 104 37 108 42 104 L49 91Z M85 78 C96 77 100 84 100 95 C98 104 91 108 86 104 L79 91Z';
    let torso='M45 86 C52 82 75 82 83 86 C87 91 87 105 85 132 C75 139 52 139 43 132 C41 108 41 95 45 86Z';
    if(/oversize|hoodie|sweatshirt|sweater/.test(id))torso='M42 85 C51 80 77 80 86 85 C92 92 91 111 90 137 C79 144 49 144 38 137 C37 112 37 96 42 85Z';
    if(/camisole|vest/.test(id)){sleeve='';torso='M49 86 C55 82 73 82 79 86 L83 132 C74 137 53 137 45 132Z';}
    if(/offshoulder/.test(id))torso='M44 88 C52 81 75 81 84 88 L85 132 C75 139 52 139 43 132Z';
    if(/crop/.test(id))torso='M45 86 C52 82 75 82 83 86 C87 91 87 104 85 117 C75 123 52 123 43 117 C41 105 41 94 45 86Z';
    s+=`<defs><linearGradient id="fabricTone" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${hi}"/><stop offset=".48" stop-color="${c}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>`;
    s+=P(sleeve,'url(#fabricTone)',edge,1.35)+P(torso,'url(#fabricTone)',edge,1.4);
    s+=P('M47 92 C54 89 74 89 81 92 L79 130 C70 134 57 134 49 130Z',`url(#cloth)`,'none',0);
    s+=P('M44 130 C54 136 75 136 84 130 L84 137 C73 143 53 143 43 137Z',lo,'none',0);
    s+=L('M43 96 Q39 110 42 124 M85 96 Q89 110 86 124',hi,.9,.4)+L('M49 94 Q64 90 79 94',hi,.75,.52)+L('M48 134 Q64 139 80 134',edge,.6,.52)+L('M47 136 Q64 141 81 136',hi,.52,.65)+L('M45 89 Q48 86 52 85 M83 89 Q80 86 76 85',hi,.8,.62)+L('M30 111 Q34 114 39 112 M89 112 Q94 114 98 111',edge,.65,.45)+L('M51 103 Q53 112 52 121 M77 103 Q75 112 76 121',lo,.55,.28);
    if(/shirt|overshirt|denim/.test(id)){s+=P('M54 86 L64 96 L74 86 L70 105 L64 101 L58 105Z','#f8f1e8',edge,1)+L('M64 100 L64 134',lo,1.2)+`<g fill="#f6e8d1"><circle cx="64" cy="108" r="1"/><circle cx="64" cy="118" r="1"/><circle cx="64" cy="128" r="1"/></g>`;}
    if(/hoodie|hooded/.test(id)){s+=P('M47 88 C47 75 55 71 64 72 C74 71 81 77 81 88 C74 95 54 95 47 88Z',lo,edge,1.15)+P('M53 111 C54 107 74 107 75 111 L74 123 C68 127 59 127 54 123Z',lo,edge,.75)+L('M59 94 L58 102 M69 94 L70 102',hi,1);}
    if(/sports/.test(id))s+=P('M49 85 L55 85 L59 105 L53 110Z M79 85 L73 85 L69 105 L75 110Z',lo,'none',0)+L('M51 116 Q64 120 77 116',hi,1.1,.8);
    if(/crop/.test(id))s+=L('M46 117 Q64 122 82 117',hi,1.1,.85)+L('M52 93 Q64 97 76 93',hi,.65,.6);
    if(/vest/.test(id))s+=P('M54 87 L64 98 L74 87 L72 120 L64 127 L56 120Z','none',hi,.9)+L('M64 101 V129',lo,.9,.7);
    if(/knit|sweater|cardigan/.test(id)){for(let y=88;y<123;y+=6)s+=L(`M48 ${y} Q54 ${y+1} 59 ${y} M69 ${y} Q75 ${y+1} 80 ${y}`,hi,.75,.7);if(/cardigan/.test(id))s+=L('M64 84 L64 126',lo,1.2);}
    if(/sailor/.test(id))s+=P('M48 88 L64 99 L80 88 L75 108 L64 116 L53 108Z','#f7f0e7',edge,1.1)+L('M64 90 L64 104', '#b1a0b5',1.2);
    if(/turtleneck|halfzip/.test(id))s+=P('M53 82 Q64 87 75 82 L74 94 Q64 99 54 94Z',lo,edge,1.2);
    if(/lace/.test(id))for(let x=49;x<82;x+=5)s+=`<path d="M${x} 103 q2 -3 4 0 q-2 4 -4 0" fill="none" stroke="${hi}" stroke-width="1"/>`;
    if(/blouse|puff/.test(id)){s+=P('M49 87 Q64 95 79 87 L76 94 Q64 100 52 94Z','#fff1ec',edge,.8)+P('M62 94 L64 99 L66 94 L64 110Z',hi,'none',0)+L('M31 103 Q35 97 40 99 M88 99 Q93 97 97 103',tint(c,42),1,.65);}
    if(/tweed/.test(id)){s+=P('M45 92 Q64 98 83 92 L82 137 Q64 143 46 137Z','none',hi,.7)+P('M49 111 H58 V122 H49Z',lo,edge,.65)+P('M70 111 H79 V122 H70Z',lo,edge,.65)+`<g fill="${hi}"><circle cx="64" cy="108" r="1.2"/><circle cx="64" cy="118" r="1.2"/><circle cx="64" cy="128" r="1.2"/></g>`;}
    if(/overshirt/.test(id)){s+=P('M47 104 L59 106 L58 118 L46 116Z',lo,edge,.7)+P('M69 106 L81 104 L82 116 L70 118Z',lo,edge,.7)+L('M49 107 H56 M72 107 H79',hi,.8);}
    if(/cardigan/.test(id)){s+=P('M49 86 L64 101 L58 111 L48 98Z',hi,edge,.8)+P('M79 86 L64 101 L70 111 L80 98Z',lo,edge,.8)+L('M64 101 V138',lo,1)+`<g fill="${hi}"><circle cx="64" cy="111" r="1"/><circle cx="64" cy="121" r="1"/><circle cx="64" cy="131" r="1"/></g>`;}
    if(/varsity/.test(id))s+=P('M42 79 L48 78 L50 128 L43 128Z',hi,'none',0)+P('M79 78 L86 79 L85 128 L78 128Z',lo,'none',0)+L('M46 120 H82',hi,1.1);
    if(/wrap/.test(id))s+=P('M49 79 L79 113 L72 124 L46 96Z',hi,'none',0)+L('M73 111 L83 119',edge,1);
    if(/tweed/.test(id)||/polo/.test(id))for(let y=89;y<123;y+=5)s+=L(`M47 ${y} H81`,hi,.55,.55);
    s+=L('M46 91 Q49 94 50 100 M82 91 Q79 94 78 100',lo,.75,.5)+L('M48 123 Q64 127 80 123',edge,.65,.5)+L('M46 126 Q64 131 82 126',hi,.6,.52)+`<path d="M46 132 l3 1 M53 134 l3 1 M69 134 l3 -1 M77 132 l3 -1" stroke="${hi}" stroke-width=".75" stroke-linecap="round" opacity=".8" fill="none"/>`;
    const scale=clamp((Number(o.shoulderWidth)||1)*.4+(Number(o.chestWidth)||1)*.35+(Number(o.waistWidth)||1)*.25,.82,1.22);
    return `<g transform="translate(64 0) scale(${scale} 1) translate(-64 0)">${s}</g>`;
  }
  function bottomLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'bottom',id),hi=tint(c,28),lo=tint(c,-34),edge='#514b60';let s='';
    const skirt=/skirt|micro|tiered/.test(id)||id==='bottom-pleated';
    if(skirt){const long=/long/.test(id),hem=long?179:154; s+=P(`M45 122 C53 125 75 125 83 122 C88 132 91 ${hem-7} 93 ${hem} C76 ${hem+5} 51 ${hem+5} 35 ${hem} C37 ${hem-5} 40 134 45 122Z`,c,edge,1.8)+P(`M41 ${hem-8} Q64 ${hem-2} 87 ${hem-8} L93 ${hem} Q64 ${hem+5} 35 ${hem}Z`,lo,'none',0);
      if(/pleated/.test(id))for(let x=42;x<=85;x+=9)s+=L(`M${x} 130 L${x-4} ${hem-3}`,hi,1,.85);
      if(!/pleated/.test(id))s+=L(`M43 132 Q45 149 41 ${hem-5} M85 132 Q83 149 87 ${hem-5}`,hi,.8,.45);
      if(/tiered/.test(id))s+=L(`M39 ${hem-28} Q64 ${hem-24} 89 ${hem-28} M37 ${hem-15} Q64 ${hem-10} 91 ${hem-15}`,hi,1.4,.8);
      if(/ribbon/.test(id))s+=P('M60 129 L64 125 L68 129 L64 135Z','#f6dfd0',edge,.8);
    }else if(/shorts/.test(id)){s+=P('M44 121 C54 125 74 125 84 121 L86 155 L68 158 L64 143 L59 158 L42 155Z',c,edge,1.8)+L('M64 127 L64 143',hi,1.2)+L('M44 151 H59 M68 151 H85',lo,1.1);}
    else{
      const wide=/wide|culottes/.test(id),cargo=/cargo/.test(id),flare=/flare/.test(id);s+=P(`M44 121 C54 125 74 125 84 121 L82 169 C82 176 75 180 67 177 L64 146 L60 177 C52 180 45 176 45 169Z`,c,edge,1.8);
      s+=P('M48 128 C53 130 57 130 61 129 L58 168 L51 169Z',hi,'none',0)+P('M69 129 C74 130 78 130 80 128 L77 169 L70 169Z',lo,'none',0)+L('M64 128 L64 145',hi,1.1);
      if(wide)s+=P('M46 154 C50 159 56 159 60 154 L59 177 C50 180 44 176 44 169Z',hi,'none',0)+P('M68 154 C73 159 80 159 83 154 L84 169 C82 176 75 180 67 177Z',lo,'none',0);
      if(cargo)s+=P('M45 145 L56 146 L56 157 L44 157Z',lo,edge,.8)+P('M72 146 L84 145 L84 157 L72 157Z',lo,edge,.8);
      if(flare)s+=P('M47 161 L60 161 L59 180 L42 182Z M68 161 L81 161 L86 182 L69 180Z',hi,'none',0);
      if(/jeans/.test(id))s+=L('M48 130 L55 137 M80 130 L73 137 M53 131 H59',tint(c,42),1,.8);
      s+=L('M46 127 Q64 132 82 127 M48 132 Q50 149 48 166 M80 132 Q78 149 80 166',hi,.75,.5)+L('M57 137 Q58 151 56 165 M71 137 Q70 151 72 165',lo,.65,.42)+L('M45 143 Q48 144 51 143 M77 143 Q80 144 83 143',hi,.65,.38)+L('M47 169 Q53 172 60 169 M68 169 Q76 172 82 169',lo,.75,.5)+`<path d="M47 126 l4 1 M55 128 l4 1 M69 128 l4 -1 M77 126 l4 -1" stroke="${hi}" stroke-width=".65" stroke-dasharray="1.4 2" fill="none" opacity=".75"/>`;
    }
    const scale=clamp((Number(o.hipWidth)||1)*.55+(Number(o.thighWidth)||1)*.45,.8,1.25);
    return `<g transform="translate(64 0) scale(${scale} 1) translate(-64 0)">${s}</g>`;
  }
  function dressLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'dress',id),hi=tint(c,30),lo=tint(c,-32),edge='#5b4b60';let s='';
    s+=P('M45 86 C53 82 75 82 83 86 L91 109 C93 132 99 159 103 176 C78 183 49 183 25 176 C30 155 35 132 37 109Z',c,edge,1.9);
    s+=P('M46 91 C55 88 72 88 81 91 L86 108 C72 115 54 115 42 108Z',`url(#cloth)`,'none',0)+P('M27 168 Q64 175 101 168 L103 176 Q64 185 25 176Z',lo,'none',0);
    if(/shirt|collar/.test(id))s+=P('M53 85 L64 96 L75 85 L71 106 L64 102 L57 106Z','#fff6eb',edge,1.1)+L('M64 91 V144',lo,1);
    if(/pinafore/.test(id))s+=P('M48 87 L54 87 L58 123 L70 123 L74 87 L80 87 L86 116 L44 116Z',lo,edge,1)+P('M55 113 H73 V121 H55Z',hi,'none',0);
    if(/floral/.test(id))for(const [x,y] of [[43,126],[75,139],[56,156],[84,162],[49,170]])s+=`<g transform="translate(${x} ${y})"><path d="M0 -3 C-5 -7 -7 -1 -2 1 C-7 5 -2 8 1 3 C5 8 9 3 4 0 C9 -4 4 -8 1 -3Z" fill="${hi}" opacity=".9"/><circle r="1.3" fill="#e6c47b"/></g>`;
    if(/party|satin/.test(id))s+=L('M64 94 Q73 125 64 158',hi,2,.8)+P('M28 151 Q64 163 100 151 L103 176 Q64 184 25 176Z',hi,'none',0);
    if(/ribbon/.test(id))s+=P('M58 107 L64 101 L70 107 L64 114Z','#f7e4d8',edge,.8)+L('M64 114 V127',hi,1.2);
    if(/knit/.test(id))for(let y=119;y<168;y+=8)s+=L(`M39 ${y} Q64 ${y+4} 89 ${y}`,hi,.75,.6);
    if(/corset/.test(id))s+=L('M49 83 L53 108 M79 83 L75 108 M64 89 V109',lo,1.3);
    return s;
  }
  function outerLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'outer',id),hi=tint(c,28),lo=tint(c,-34),edge='#514b5b';let s=P('M43 76 C36 78 31 85 29 95 L24 119 C28 125 35 125 40 119 L47 97Z M85 76 C92 78 97 85 99 95 L104 119 C100 125 93 125 88 119 L81 97Z',c,edge,1.7)+P('M45 86 C52 81 77 81 84 86 L89 137 C78 145 49 145 39 137Z',c,edge,1.8);
    s+=P('M46 91 L58 103 L54 122 L43 110Z',hi,'none',0)+P('M82 91 L70 103 L74 122 L85 110Z',lo,'none',0)+L('M64 103 V135',lo,1.1);
    if(/coat|trench/.test(id)){s+=P('M47 87 L64 106 L81 87 L86 177 L41 177Z',c,edge,1.8)+P('M58 103 L64 110 L70 103 L74 135 L64 148 L54 135Z',hi,edge,1)+L('M64 111 V170',lo,1.1)+P('M44 126 H84 V132 H44Z',lo,'none',0);}
    if(/denim/.test(id))s+=L('M48 83 L48 126 M80 83 L80 126',lo,1.2)+P('M41 110 H51 V118 H41Z M77 110 H87 V118 H77Z',hi,edge,.8);
    if(/varsity/.test(id))s+=L('M43 80 L43 130 M85 80 L85 130',hi,2)+P('M44 124 H84 V131 H44Z',lo,'none',0);
    if(/puffer/.test(id))for(let y=90;y<128;y+=11)s+=L(`M40 ${y} Q64 ${y+7} 88 ${y}`,hi,2,.8);
    if(/blazer/.test(id))s+=P('M46 77 L64 96 L57 111 L49 91Z',hi,edge,1)+P('M82 77 L64 96 L71 111 L79 91Z',lo,edge,1)+P('M72 112 L78 115 L74 121 L68 118Z','#d6bb88','none',0);
    if(/hood/.test(id))s+=P('M47 78 C47 61 57 60 64 61 C74 60 82 65 81 78 C74 86 54 86 47 78Z',lo,edge,1.2);
    s+=P('M43 124 Q64 130 85 124 L85 132 Q64 139 43 132Z',lo,'none',0);
    return s;
  }
  function shoesLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'shoes',id),hi=tint(c,30),lo=tint(c,-30),edge='#554651';let s='';
    if(/boots/.test(id))s+=P('M45 164 C50 168 56 167 60 165 L60 180 C58 187 42 188 39 183 L42 175Z M68 165 C74 167 80 168 84 164 L88 175 L91 183 C86 188 70 187 68 180Z',c,edge,1.5)+P('M39 181 H60 V187 H39Z M68 181 H91 V187 H68Z',lo,edge,1);
    else if(/heels/.test(id))s+=P('M45 170 C50 172 56 172 60 170 L63 181 L58 184 H39 L42 179Z M68 170 C73 172 79 172 83 170 L86 179 L91 184 H72 L67 181Z',c,edge,1.4)+L('M59 181 L60 187 M69 181 L68 187',edge,1.2);
    else if(/sandal/.test(id))s+=P('M45 170 C52 172 56 172 61 170 L62 184 H40Z M67 170 C73 172 79 172 83 170 L88 184 H67Z',c,edge,1.3)+L('M43 174 L58 181 M48 171 L57 182 M72 172 L83 181 M78 171 L85 180',hi,1.5);
    else s+=P('M44 168 C50 171 56 170 61 168 L63 180 Q61 185 56 186 H39 Q37 181 42 176Z M67 168 C72 170 78 171 84 168 L87 176 Q92 181 89 186 H72 Q67 185 66 180Z',c,edge,1.5)+P('M39 181 Q50 184 63 181 L63 186 H39Z M66 181 Q78 184 90 181 L90 186 H66Z',lo,edge,.8)+L('M45 174 L55 179 M72 174 L83 179',hi,1.4);
    if(/maryjane/.test(id))s+=L('M43 175 Q51 180 59 175 M70 175 Q78 180 86 175',hi,1.4);
    if(/loafer|leather/.test(id))s+=L('M44 175 Q52 178 59 175 M71 175 Q79 178 86 175',lo,1);
    if(/platform/.test(id))s+=P('M38 182 Q50 185 63 182 V188 H38Z M66 182 Q78 185 91 182 V188 H66Z',lo,edge,.8);
    if(/sneaker|canvas/.test(id))s+=P('M48 170 Q52 168 56 171 L57 179 L48 180Z M74 171 Q78 168 82 170 L81 180 L72 179Z',hi,edge,.55)+L('M45 175 L50 180 M50 174 L55 179 M73 179 L78 174 M78 180 L83 175',lo,.9,.9)+L('M41 184 H61 M69 184 H88',tint(c,42),.7,.8)+L('M47 182 Q52 184 59 182 M72 182 Q79 184 85 182',hi,.65,.7);
    return s;
  }
  function accessoryLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'accessory',id),hi=tint(c,36),lo=tint(c,-24);let s='';
    if(id==='acc-glasses')s+=`<g fill="none" stroke="${lo}" stroke-width="1.6"><path d="M42 48 Q51 44 59 48 L58 58 Q51 62 44 57Z M69 48 Q77 44 86 48 L84 57 Q77 62 70 58Z M59 51 Q64 48 69 51"/></g>`;
    if(id==='acc-hat'||id==='acc-beret')s+=P('M31 24 C34 10 52 4 68 9 C83 13 92 22 90 30 C75 25 52 27 31 31Z',c,'#554454',1.6)+L('M39 23 Q60 11 81 20',hi,1.7,.8);
    if(id==='acc-ribbon')s+=P('M88 31 C76 19 70 24 76 36 L91 42Z M89 31 C100 19 107 25 100 37 L91 42Z',c,'#735665',.9)+P('M87 35 Q92 29 96 35 L95 43 Q91 46 87 42Z',hi,'#735665',.9)+L('M91 43 Q84 50 83 56 M94 43 Q99 49 98 55',tint(c,30),1,.75);
    if(id==='acc-flower')s+=`<g transform="translate(39 27)"><path d="M0 -8 C-8 -13 -12 -3 -4 1 C-12 9 -2 13 2 5 C9 13 16 5 7 1 C15 -7 5 -13 0 -8Z" fill="${c}" stroke="#866274" stroke-width="1"/><circle r="2.5" fill="#e6c47b"/></g>`;
    if(id==='acc-earrings')s+=`<g fill="none" stroke="${c}" stroke-width="1.7"><path d="M33 58 Q28 66 34 70 Q40 66 35 60 M94 58 Q99 66 93 70 Q87 66 92 60"/></g><circle cx="34" cy="70" r="2" fill="${hi}"/><circle cx="93" cy="70" r="2" fill="${hi}"/>`;
    if(id==='acc-necklace')s+=L('M48 123 Q64 146 80 123',c,1.7)+P('M64 142 L68 147 L64 153 L60 147Z',hi,lo,.8);
    if(id==='acc-scarf')s+=P('M46 73 Q64 84 82 73 L86 89 Q64 98 42 89Z',c,'#57495c',1.3)+P('M72 88 L81 90 L82 119 L73 122Z',lo,'#57495c',1);
    if(id==='acc-watch')s+=P('M27 113 L35 113 L36 123 L28 123Z',c,'#57495c',.8)+`<circle cx="32" cy="118" r="2.6" fill="${hi}"/>`;
    if(id==='acc-bag'||id==='acc-purse')s+=L('M86 88 Q102 100 100 123',lo,2)+P('M90 111 Q98 105 104 112 L106 140 Q98 146 88 140Z',c,'#554651',1.2)+L('M92 118 H102',hi,1);
    if(id==='acc-backpack')s+=P('M36 78 Q30 87 33 112 L42 121 L48 115 L45 87Z',lo,'#554651',1.2)+P('M37 89 Q48 80 56 88 L58 120 Q47 126 39 119Z',c,'#554651',1.2)+P('M39 99 H54 V111 H39Z',lo,'#554651',.8);
    if(id==='acc-bowtie')s+=P('M53 77 L63 80 L62 90 L52 88 L47 83Z M75 77 L65 80 L66 90 L76 88 L81 83Z',c,'#554651',.8)+P('M62 79 H66 V89 H62Z',hi,'#554651',.6);
    if(id==='acc-belt')s+=P('M43 122 Q64 126 85 122 L85 128 Q64 132 43 128Z',lo,'none',0)+P('M61 122 H67 V130 H61Z',hi,c,.8);
    return s;
  }
  function outfitLayers(r){
    const o=r?.outfit||{},list=[];
    if(o.isSleeping&&o.sleepwear){const id=String(o.sleepwear),c=colorFor(o,'sleep',id);if(/nightgown|robe|floral/.test(id))list.push(I('sc-avatar-dress',P('M45 77 C53 72 75 72 83 77 L88 104 L96 174 Q64 183 32 174 L40 104Z',c,'#665365',1.7)+P('M45 80 Q64 92 83 80 L77 121 Q64 126 51 121Z',tint(c,28),'none',0),'睡衣裙'));else{const temp={...r,outfit:{...o,topColor:c,bottomColor:c,customColors:{...(o.customColors||{}),top:c,bottom:c}}};list.push(I('sc-avatar-top',topLayer(temp,id==='sleep-tee'?'top-tee':'top-knit'),'睡衣上装'));list.push(I('sc-avatar-bottom',bottomLayer(temp,id==='sleep-shorts'?'bottom-shorts':'bottom-pants'),'睡衣下装'));}}
    else {const mode=o.lowerWearMode||(/^dress-/.test(String(o.dress||''))?'dress':'bottom');if(mode==='dress'&&o.dress)list.push(I('sc-avatar-dress',dressLayer(r,o.dress),'连衣裙'));else{if(o.bottom)list.push(I('sc-avatar-bottom',bottomLayer(r,o.bottom),'下装'));if(o.top)list.push(I('sc-avatar-top',topLayer(r,o.top),'上衣'));}if(o.outer&&o.outer!=='outer-none')list.push(I('sc-avatar-outer',outerLayer(r,o.outer),'外套'));}
    if(o.shoes)list.push(I('sc-avatar-shoes',shoesLayer(r,o.shoes),'鞋履'));
    return list;
  }
  function makeFrame(r){
    const o=r?.outfit||{},layers=[];
    layers.push(I('sc-avatar-hair-back',hairBack(r),'发型后层'));
    layers.push(I('sc-avatar-body',bodyLayer(r),'人物身体'));
    layers.push(I('sc-avatar-face',faceLayer(r),'人物面容'));
    layers.push(...outfitLayers(r));
    layers.push(I('sc-avatar-hair-front',hairFront(r),'发型前层'));
    const accessories=[...(Array.isArray(o.accessoryLayers)?o.accessoryLayers:[]),...(o.accessory&&o.accessory!=='acc-none'?[o.accessory]:[])];
    [...new Set(accessories)].forEach(id=>{const art=accessoryLayer(r,id);if(art)layers.push(I('sc-avatar-accessory',art,'独立配饰'));});
    const width=clamp(Number(o.bodyWidth)||1,.78,1.26),height=clamp(Number(o.bodyHeight)||1,.88,1.14),ageHeight={child:.92,teen:.97,young:1,adult:1,elder:1}[ageStage(r?.age)]||1;
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${bodyArchetype(r)}" role="img" aria-label="${esc(r?.name||'SPACE CITY 居民')}" style="--sc-body-scale:${width};--sc-body-scale-y:${height*ageHeight}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){const action=String(r?.motion?.action||r?.pose||'idle');const safeAction=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';return `<span class="sc-character-animated sc-motion-${safeAction}">${makeFrame(r,frame)}</span>`;}
  function thumbnail(r,slot,item,color){
    const copy=JSON.parse(JSON.stringify(r||{}));copy.outfit={...(copy.outfit||{})};
    if(slot==='hair'){copy.outfit.hair=item;if(color)copy.outfit.hairColor=color;}
    else if(slot==='sleep'){copy.outfit={...(copy.wardrobe?.sleepOutfit||copy.outfit),isSleeping:true,sleepwear:item};}
    else if(slot==='dress'){copy.outfit.dress=item;copy.outfit.top='';copy.outfit.lowerWearMode='dress';if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),dress:color};}
    else if(slot==='accessory'){copy.outfit.accessoryLayers=item==='acc-none'?[]:[item];copy.outfit.accessory='acc-none';if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),accessory:color};}
    else{copy.outfit[slot]=item;if(color)copy.outfit.customColors={...(copy.outfit.customColors||{}),[slot]:color};if(slot==='top'||slot==='bottom'){copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';}}
    copy.motion={...(copy.motion||{}),action:'idle',facing:'down'};copy.pose='idle';return `<span class="sc-cloth-model-preview">${render(copy,0)}</span>`;
  }
  const defaultColor=(slot,item)=>colorFor({},slot,item);
  function clearCache(){cache.clear();}
  function diagnostics(r){return {format:'smooth-bezier-svg-layered-anime-chibi',usesCharacterPng:false,usesCanvasPng:false,usesGeometricAssembly:false,version:VERSION,bodyArchetype:bodyArchetype(r),ageStage:ageStage(r?.age),gender:isMale(r)?'male':'female',layers:['hair-back','body','face','independent-top-bottom-or-dress','outerwear','shoes','hair-front','accessories']};}
  window.LRSpaceCityAvatarArt={version:VERSION,render,renderFrame:r=>makeFrame(r),thumbnail,defaultColor,clearCache,ageStage,bodyArchetype,diagnostics};
})();
