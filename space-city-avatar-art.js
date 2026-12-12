/* LOVE RECORD · SPACE CITY · CHIBI FASHION ATELIER 3.1
 * Hand-illustrated, layered vector character system.
 * The character is drawn as separate SVG vector layers (never a flattened PNG).
 * Silhouettes are custom Bézier paths with contour work, fabric folds and trims;
 * no pixel rendering or primitive-shape character assembly is used.
 */
(()=>{
  'use strict';
  const VERSION=31;
  if(window.LRSpaceCityAvatarArt?.version===VERSION)return;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hexOK=v=>/^#[0-9a-f]{6}$/i.test(String(v||''));
  const safe=(v,f='#c9a9d8')=>hexOK(v)?String(v):f;
  const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const tint=(h,n)=>'#'+rgb(safe(h)).map(x=>clamp(x+n,0,255).toString(16).padStart(2,'0')).join('');
  const dataUri=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
  const OUT='#302533', SOFT='#715a69';
  const defs=`<defs>
    <linearGradient id="skin" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="var(--skin-light,#fff0df)"/><stop offset=".62" stop-color="var(--skin,#f4cdb6)"/><stop offset="1" stop-color="var(--skin-shade,#dda995)"/></linearGradient>
    <linearGradient id="fabric" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="var(--cloth-hi,#fff4fa)"/><stop offset=".48" stop-color="var(--cloth,#c8addb)"/><stop offset="1" stop-color="var(--cloth-low,#8e779f)"/></linearGradient>
    <linearGradient id="hair" x1=".15" y1="0" x2=".8" y2="1"><stop stop-color="var(--hair-hi,#d9b8ee)"/><stop offset=".42" stop-color="var(--hair,#9876b6)"/><stop offset="1" stop-color="var(--hair-low,#5e4b7a)"/></linearGradient>
    <linearGradient id="shoe" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--shoe-hi,#fff)"/><stop offset=".65" stop-color="var(--shoe,#e6ddec)"/><stop offset="1" stop-color="var(--shoe-low,#a99caf)"/></linearGradient>
    <filter id="softShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>`;
  const p=(d,fill,stroke=OUT,sw=3,extra='')=>`<path d="${d}" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`:''}${extra?` ${extra}`:''}/>`;
  const l=(d,stroke=OUT,sw=2,extra='')=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${extra?` ${extra}`:''}/>`;
  const svg=(inner,rootAttrs='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="240" viewBox="0 0 160 240" preserveAspectRatio="xMidYMid meet" ${rootAttrs}>${defs}${inner}</svg>`;
  const img=(klass,src,alt)=>`<img class="sc-avatar-layer ${klass}" src="${src}" alt="${esc(alt)}" draggable="false" decoding="async" loading="eager">`;
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  const isMale=r=>{const g=String(r?.gender||'').trim();return /男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine')};
  const bodyArchetype=r=>ageStage(r?.age)+'-'+(isMale(r)?'male':'female');
  const skinFor=o=>safe(o?.skin,'#f2cbb5');
  const hairFor=o=>safe(o?.hairColor,'#9876a8');
  const PALETTE={
    'top-tee':'#e8d9ed','top-shirt':'#f1e9df','top-knit':'#c9aedb','top-hoodie':'#b59bd1','top-cardigan':'#d6b9cb','top-sweater':'#bba8ca','top-blouse':'#efc7c9','top-turtleneck':'#8d83a5','top-offshoulder':'#dfaebe','top-sailor':'#e8e4dd','top-polo':'#9ebca9','top-vest':'#dfc49a','top-camisole':'#e6b4c2','top-lace':'#eee0e9','top-crop':'#c4a8d6','top-sports':'#8fbac4','top-sweatshirt':'#aba2c4','top-denim':'#829cbd','top-wrap':'#cb95a9','top-tweed':'#b7a08a','top-puff':'#edc7c4','top-varsity':'#667995','top-overshirt':'#92a38d','top-halfzip':'#b9a78b',
    'bottom-pants':'#65718b','bottom-jeans':'#7998bb','bottom-wide':'#927c94','bottom-cargo':'#899b7d','bottom-pleated':'#cba9c4','bottom-shorts':'#d5b995','bottom-skirt':'#d4a6bf','bottom-leggings':'#514e5d','bottom-culottes':'#d7cbbd','bottom-flare':'#667e9e','bottom-tailored':'#626477','bottom-long-skirt':'#ae96c2','bottom-micro':'#e2b3c3','bottom-jogger':'#8aa3bd','bottom-tiered-skirt':'#c995a8','bottom-pleated-trousers':'#75839a','bottom-ribbon-shorts':'#dfb5ad',
    'dress-simple':'#ead9c9','dress-knit':'#aa91b8','dress-shirt':'#e9e2d9','dress-floral':'#d8aabd','dress-summer':'#e4b4b2','dress-pinafore':'#71849f','dress-party':'#b99bc7','dress-long':'#9685aa','dress-satin':'#d7a9b7','dress-collar':'#e5cda8','dress-knitmaxi':'#9a8aa8','dress-ribbon':'#e3aab7','dress-corset':'#b9899d',
    'outer-jacket':'#68758b','outer-coat':'#9f786f','outer-trench':'#d6c08e','outer-cardigan':'#bda5cc','outer-denim':'#8099b8','outer-puffer':'#a09bad','outer-blazer':'#686273','outer-fleece':'#e5d9c8','outer-varsity':'#7897b7','outer-leather':'#544b58','outer-hoodie':'#aa9ac1','outer-hooded':'#aa9ac1',
    'shoes-sneaker':'#f1eaf1','shoes-canvas':'#eee5dc','shoes-boots':'#68534e','shoes-sandal':'#bd927f','shoes-loafer':'#766577','shoes-maryjane':'#9a718b','shoes-heels':'#c28b9e','shoes-leather':'#594c50','shoes-platform':'#8a788e',
    'acc-star':'#e6c277','acc-hat':'#d3b681','acc-beret':'#c8a0b5','acc-bag':'#a77e6a','acc-purse':'#dfcbb3','acc-backpack':'#78869b','acc-necklace':'#d2b36d','acc-scarf':'#c99eb3','acc-ribbon':'#d98ea5','acc-flower':'#f0d7d0','acc-earrings':'#d5b96c','acc-glasses':'#716574','acc-watch':'#a98776','acc-bowtie':'#c99eb3','acc-belt':'#8c6e60','sleep-set':'#d8c3dc'
  };
  function colorFor(o,slot,item){const custom=o?.customColors?.[slot];const key={top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];return safe(custom||PALETTE[item]||o?.[key]||({top:'#c9aedb',bottom:'#71819a',dress:'#ead9c9',outer:'#bda5cc',shoes:'#eeeaf0',accessory:'#d5b96c',sleep:'#d8c3dc'}[slot]||'#c9aedb'));}
  function vars(r,slot,id){const o=r?.outfit||{},c=colorFor(o,slot,id),skin=skinFor(o),h=hairFor(o);return `style="--cloth:${c};--cloth-hi:${tint(c,43)};--cloth-low:${tint(c,-42)};--skin:${skin};--skin-light:${tint(skin,25)};--skin-shade:${tint(skin,-30)};--hair:${h};--hair-hi:${tint(h,52)};--hair-low:${tint(h,-48)};--shoe:${c};--shoe-hi:${tint(c,42)};--shoe-low:${tint(c,-48)}"`;}
  function layer(inner,r,slot,id){return dataUri(svg(inner,vars(r,slot,id)));}

  // Back hair: silhouette first, then individual flowing locks and strand highlights.
  function hairBack(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-wave').replace(/^hair-/,'').toLowerCase();let s='';
    const long=/long|wave|curl|frenchcurl|middle|curtain|hime|layered|lowponytail|ponytail|highponytail|twin|braid|fishtail|halfup|tie|wolf|mullet/.test(id);
    const short=/two-block|comma|parted|sidepart|textured|crew|buzz|fringe|permshort|slick|undercut|short|pixie/.test(id);
    s+=p('M25 84 C17 70 19 50 28 36 C39 18 59 9 80 10 C105 8 126 22 135 43 C143 61 140 80 134 93 C128 108 115 117 101 119 L59 119 C43 116 31 105 25 91Z','url(#hair)',OUT,4.2);
    if(long){
      s+=p('M29 70 C17 82 13 105 17 126 C18 145 26 159 38 164 C48 158 47 141 42 125 C37 109 39 91 47 76Z','url(#hair)',OUT,3.7);
      s+=p('M131 69 C143 83 147 105 143 127 C141 146 134 159 122 164 C112 157 113 140 118 124 C123 108 121 91 113 76Z','url(#hair)',OUT,3.7);
      s+=l('M26 94 C24 119 28 145 36 154 M134 93 C137 119 132 145 124 154',tint(hairFor(o),42),2.6);
      if(/wave|curl|longcurl|frenchcurl/.test(id)){
        s+=p('M19 113 C10 122 17 145 28 151 C34 146 34 138 30 129 C26 124 25 117 29 110Z M141 111 C151 123 145 146 133 152 C127 146 127 137 131 128 C135 122 135 116 131 109Z','url(#hair)',OUT,2.6);
      }
    }else if(/bob|koreanc|airy|air$/.test(id)){
      s+=p('M28 70 C20 87 21 107 28 120 C32 127 40 129 45 123 C42 108 42 92 48 78Z','url(#hair)',OUT,3.4);
      s+=p('M132 70 C140 87 139 107 132 120 C128 127 120 129 115 123 C118 108 118 92 112 78Z','url(#hair)',OUT,3.4);
      s+=l('M31 91 Q28 108 37 119 M129 91 Q132 108 123 119',tint(hairFor(o),40),2.2);
    }else if(short){
      s+=p('M27 70 C22 82 23 95 30 104 C36 110 41 106 43 99 L43 76Z M133 70 C138 82 137 95 130 104 C124 110 119 106 117 99 L117 76Z','url(#hair)',OUT,3.1);
    }
    if(/ponytail|tie/.test(id)){
      s+=p('M119 36 C135 29 146 42 144 60 C142 80 151 98 145 118 C141 134 131 139 125 128 C130 111 126 95 123 80 C120 61 112 53 105 51Z','url(#hair)',OUT,3.7);
      s+=l('M130 51 C139 74 139 100 137 119',tint(hairFor(o),42),2.5);
      s+=p('M112 42 Q122 33 131 40 Q132 49 122 53Z','#e7c27f',OUT,1.8);
    }
    if(/highponytail/.test(id))s+=p('M109 22 C121 4 144 7 150 24 C153 40 137 50 118 41Z','url(#hair)',OUT,3.6);
    if(id==='twin'){
      s+=p('M32 28 C14 11 4 28 10 48 C14 63 29 66 39 51 C41 41 38 33 32 28Z M128 27 C146 10 156 28 150 48 C146 63 131 66 121 51 C119 41 122 33 128 27Z','url(#hair)',OUT,3.8);
      s+=l('M17 31 Q12 43 23 54 M143 31 Q148 43 137 54',tint(hairFor(o),42),2.1);
    }
    if(/bun|halfup/.test(id)){
      s+=p('M56 18 C47 7 58 -4 74 1 C89 4 94 18 84 28 C74 36 60 30 56 18Z','url(#hair)',OUT,3.6);
      s+=l('M62 9 Q76 1 85 13',tint(hairFor(o),46),2.2);
    }
    if(/highbun/.test(id))s+=p('M61 15 C56 1 69 -6 82 0 C96 7 93 19 84 27 C73 31 63 24 61 15Z','url(#hair)',OUT,3.6);
    if(/lowbun/.test(id))s+=p('M63 101 C59 91 68 85 81 88 C94 91 97 103 88 111 C77 118 66 112 63 101Z','url(#hair)',OUT,3.2);
    if(/braid|fishtail/.test(id)){
      s+=p('M128 78 C144 91 142 105 132 115 C145 126 139 138 128 146 C140 158 129 169 117 164 C109 157 115 148 123 143 C111 135 116 124 128 116 C117 106 118 91 128 78Z','url(#hair)',OUT,3.1);
      s+=l('M127 91 L136 105 L126 120 L136 135 L124 150',tint(hairFor(o),42),2.4);
    }
    s+=l('M40 31 C53 15 76 12 95 19',tint(hairFor(o),54),3.1);
    s+=l('M31 49 Q36 34 49 26',tint(hairFor(o),36),2.1);
    return layer(s,r,'hair',id);
  }

  function bodyLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),male=isMale(r),stage=ageStage(r?.age);
    const sw=clamp(Number(o.bodyWidth)||1,.9,1.12),arm=clamp(Number(o.armWidth)||1,.88,1.16),leg=clamp(Number(o.thighWidth)||1,.88,1.18);
    let s='';
    s+=p('M68 119 C72 125 88 125 92 119 L94 143 C90 151 70 151 66 143Z','url(#skin)',OUT,3);
    // small soft arms, hands and short legs; deliberately rounded chibi anatomy.
    s+=p(`M55 139 C44 138 38 146 34 158 C29 172 25 ${181+3*(arm-1)} 29 188 C32 195 42 196 46 189 C51 181 54 169 62 158Z`,'url(#skin)',OUT,3.4);
    s+=p(`M105 139 C116 138 122 146 126 158 C131 172 135 ${181+3*(arm-1)} 131 188 C128 195 118 196 114 189 C109 181 106 169 98 158Z`,'url(#skin)',OUT,3.4);
    s+=p('M30 181 C27 185 27 191 31 195 C35 199 43 197 45 191 C47 186 43 181 38 180Z M115 191 C117 198 126 199 130 194 C134 189 131 182 126 180 C120 179 114 184 115 191Z','url(#skin)',OUT,2.8);
    s+=p(`M62 181 C58 196 57 211 58 226 C59 233 68 235 74 231 C78 218 80 202 81 185Z M81 185 C83 203 84 219 88 231 C94 235 103 233 103 226 C103 211 101 196 98 181Z`,'url(#skin)',OUT,3.2);
    s+=l('M67 195 C65 207 65 219 67 226 M92 195 C94 208 95 218 94 226',tint(skin,-25),2.1);
    s+=p('M62 139 C70 145 91 145 98 139','none',tint(skin,-26),1.8);
    if(stage==='child')s+=l('M67 148 C73 151 87 151 93 148',tint(skin,28),1.5);
    const shape=String(o.bodyShape||'balanced');
    const scaleX=clamp(sw*(male?1.025:1),.88,1.16);
    return layer(`<g transform="translate(80 0) scale(${scaleX},1) translate(-80 0)">${s}</g>`,r,'skin','body');
  }

  function faceLayer(r){
    const o=r?.outfit||{},skin=skinFor(o),hair=hairFor(o),eye=safe(o.eyeColor,'#66517c'),male=isMale(r),
      faceWidth=clamp(Number(o.faceWidth)||1,.86,1.18),jaw=clamp(Number(o.jawWidth)||1,.86,1.18),cheek=clamp(Number(o.cheekFullness)||1,.8,1.2),chin=clamp(Number(o.chinLength)||1,.82,1.2),
      eyeSize=clamp(Number(o.eyeSize)||1.08,.75,1.45),spacing=clamp(Number(o.eyeSpacing)||1,.8,1.22),eyeHeight=clamp(Number(o.eyeHeight)||0,-8,8),eyeTilt=clamp(Number(o.eyeTilt)||0,-8,8),
      browHeight=clamp(Number(o.browHeight)||0,-12,12),browAngle=clamp(Number(o.browAngle)||0,-10,10),lip=clamp(Number(o.lipFullness)||1,.7,1.5),nose=clamp(Number(o.noseWidth)||1,.7,1.4),mouthWidth=clamp(Number(o.mouthWidth)||1,.7,1.4);
    const faceRx=50*faceWidth,faceY=38, bottom=137+5*(chin-1), jawRx=43*jaw;
    let s='';
    const faceShape=String(o.faceShape||'oval');
    const cheekPush=5*(cheek-1),jawPush=6*(jaw-1),chinY=7*(chin-1);
    const cheekX=5*(cheek-1),jawX=7*(jaw-1),chinDrop=7*(chin-1);
    let facePath=`M${30-cheekX} 48 C${40-cheekX} 32 57 28 80 29 C103 28 ${120+cheekX} 36 ${130+cheekX} 52 C${136+cheekX} 72 ${132+cheekX} 94 ${126+jawX} 110 C119 129 ${100+jawX} ${139+chinDrop} 80 ${141+chinDrop} C${60-jawX} ${139+chinDrop} 41 129 ${34-cheekX} 110 C${28-cheekX} 94 ${24-cheekX} 70 ${30-cheekX} 48Z`;
    if(faceShape==='round')facePath=`M${29-cheekX} 51 C${22-cheekX} 72 ${25-cheekX} 105 ${42-jawX} 126 C${54-jawX} 139 ${67-jawX/2} ${142+chinDrop} 80 ${142+chinDrop} C${93+jawX/2} ${142+chinDrop} ${106+jawX} 139 ${118+jawX} 126 C${135+cheekX} 105 ${138+cheekX} 72 ${131+cheekX} 51 C118 32 102 27 80 29 C58 27 42 32 ${29-cheekX} 51Z`;
    if(faceShape==='soft-square')facePath=`M${32-cheekX} 48 C42 32 58 29 80 29 C102 29 118 32 ${128+cheekX} 48 L${132+jawX} 91 C${130+jawX} 116 ${111+jawX} 136 ${91+jawX} ${140+chinDrop} L${69-jawX} ${140+chinDrop} C${49-jawX} 136 ${30-jawX} 116 ${28-cheekX} 91Z`;
    if(faceShape==='heart')facePath=`M${29-cheekX} 50 C${35-cheekX} 31 55 26 69 33 C75 35 78 39 80 42 C86 34 96 27 109 32 C129 39 ${138+cheekX} 62 ${132+cheekX} 87 C125 114 101 135 80 ${142+chinDrop} C59 135 35 114 28 87 C23 68 23 58 ${29-cheekX} 50Z`;
    if(faceShape==='long')facePath=`M${33-cheekX} 48 C43 30 59 26 80 27 C101 26 117 30 ${127+cheekX} 48 C${134+cheekX} 73 ${131+jawX} 105 124 122 C114 139 98 ${146+chinDrop} 80 ${147+chinDrop} C62 ${146+chinDrop} 46 139 36 122 C29 105 ${26-cheekX} 73 ${33-cheekX} 48Z`;
    s+=`<g transform="translate(80 0) scale(${faceWidth},1) translate(-80 0)">`;
    s+=p(facePath,'url(#skin)',OUT,4.1);
    s+=p(`M${31-cheekPush} 93 C${35-cheekPush} 113 ${50-cheekPush} 128 68 132 C87 138 ${110+cheekPush} 128 ${120+cheekPush} 109 C115 131 101 ${139+chinY} 80 ${141+chinY} C58 ${140+chinY} 39 128 33 113Z`,tint(skin,-10),'none',0,'opacity=".18"');
    // ears tucked into the silhouette
    s+=p('M28 83 C18 76 13 85 17 99 C20 108 27 108 32 101Z','url(#skin)',OUT,3)+p('M132 83 C142 76 147 85 143 99 C140 108 133 108 128 101Z','url(#skin)',OUT,3);
    // cheek bloom is softly shaped rather than a flat sticker ellipse.
    s+=p('M34 105 C38 96 54 96 61 104 C65 112 58 122 47 123 C37 123 31 115 34 105Z','#ee8f9c','none',0,'opacity=".34"');
    s+=p('M99 104 C106 96 122 97 126 106 C129 116 121 123 110 123 C100 122 94 113 99 104Z','#ee8f9c','none',0,'opacity=".34"');
    const eyeY=83-Math.round(eyeHeight/3),gap=(spacing-1)*7,eyeScale=eyeSize;
    const eyeOne=(cx,cy,flip)=>{
      const eyeType=String(o.eyeShape||'large-round');
      const maleFactor=male?.93:1;
      const dx=19*eyeScale*maleFactor*(eyeType==='narrow'?.88:1),dy=22*eyeScale*(eyeType==='round'?1.12:eyeType==='narrow'?.82:1);
      const lift=eyeType==='down'?3:0;
      let e='';
      e+=p(`M${cx-dx} ${cy+3+lift} C${cx-dx+2} ${cy-13} ${cx-7} ${cy-22} ${cx+2} ${cy-21} C${cx+14} ${cy-21} ${cx+dx} ${cy-11} ${cx+dx} ${cy+4} C${cx+dx-2} ${cy+dy} ${cx-7} ${cy+dy+4} ${cx-dx} ${cy+3+lift}Z`,'#fffaf8',OUT,3.6);
      e+=p(`M${cx-11} ${cy-9} C${cx-7} ${cy-19} ${cx+7} ${cy-18} ${cx+12} ${cy-7} C${cx+15} ${cy+3} ${cx+11} ${cy+16} ${cx+2} ${cy+18} C${cx-8} ${cy+18} ${cx-14} ${cy+6} ${cx-11} ${cy-9}Z`,eye,OUT,1.6);
      e+=p(`M${cx-7} ${cy-7} C${cx-3} ${cy-14} ${cx+6} ${cy-12} ${cx+8} ${cy-3} C${cx+9} ${cy+5} ${cx+5} ${cy+13} ${cx-1} ${cy+13} C${cx-8} ${cy+11} ${cx-10} ${cy+1} ${cx-7} ${cy-7}Z`,tint(eye,-32),'none',0);
      e+=p(`M${cx-7} ${cy-10} C${cx-2} ${cy-15} ${cx+3} ${cy-12} ${cx+4} ${cy-6} C${cx+1} ${cy-2} ${cx-5} ${cy-3} ${cx-7} ${cy-10}Z`,'#fffdfb','none',0);
      e+=p(`M${cx+5} ${cy+5} C${cx+8} ${cy+2} ${cx+11} ${cy+4} ${cx+10} ${cy+8} C${cx+8} ${cy+11} ${cx+5} ${cy+9} ${cx+5} ${cy+5}Z`,'#fffdfb','none',0);
      e+=p(`M${cx-2} ${cy-1} L${cx+1} ${cy+4} L${cx+6} ${cy+5} L${cx+1} ${cy+7} L${cx-2} ${cy+12} L${cx-4} ${cy+7} L${cx-9} ${cy+5} L${cx-4} ${cy+3}Z`,'#ffe7a3','none',0,'opacity=".94"');
      e+=p(`M${cx+10} ${cy-9} Q${cx+13} ${cy-12} ${cx+15} ${cy-8} Q${cx+12} ${cy-5} ${cx+10} ${cy-9}Z`,'#fffdfb','none',0);
      // upper lash line with a delicate flick
      e+=l(`M${cx-dx-2} ${cy+1} C${cx-11} ${cy-19} ${cx+9} ${cy-25} ${cx+dx+2} ${cy-2} M${cx+dx-1} ${cy-3} L${cx+dx+7} ${cy-9}`,OUT,4.2);
      e+=l(`M${cx-10} ${cy+22} Q${cx} ${cy+26} ${cx+11} ${cy+21}`,tint(skin,-20),1.6);
      return e;
    };
    const left=54-gap,right=106+gap;
    // softly curved brows
    s+=l(`M${left-14} ${eyeY-26+browHeight/4} Q${left-2} ${eyeY-34+browAngle/3} ${left+12} ${eyeY-27+browHeight/4}`,tint(hair,-10),3.3);
    s+=l(`M${right-12} ${eyeY-27+browHeight/4} Q${right+2} ${eyeY-34-browAngle/3} ${right+14} ${eyeY-26+browHeight/4}`,tint(hair,-10),3.3);
    s+=eyeOne(left,eyeY,false)+eyeOne(right,eyeY+Math.round(eyeTilt/3),true);
    // little nose and mouth, with a small highlight on the bridge
    s+=l(`M80 ${eyeY+27} Q${80+2*nose} ${eyeY+31} 80 ${eyeY+33}`,tint(skin,-34),1.8);
    const mw=5*mouthWidth;
    s+=p(`M${80-mw} 121 Q${80-2} ${119-2*lip} 80 122 Q${80+2} ${119-2*lip} ${80+mw} 121 Q80 ${131+2*lip} ${80-mw} 121Z`,'#9c596c','none',0);
    s+=l('M76 124 Q80 126 84 124',tint('#c57a86',26),1.6);
    if(!male){s+=l('M40 118 Q49 121 57 117 M103 117 Q112 121 120 117','#e88a99',2.2,'opacity=".62"');}
    if(o.freckles===true){s+=p('M43 107 Q46 104 48 108 Q47 111 44 111Z M53 110 Q56 107 58 111 Q56 114 53 114Z M103 110 Q106 107 108 110 Q107 114 104 114Z M113 107 Q116 104 118 108 Q117 111 114 111Z','#b87571','none',0);}
    if(r?.expression==='happy')s+=p('M72 120 Q80 116 88 120 Q82 132 78 128Z','#9c596c','none',0);
    if(r?.expression==='sad')s+=l('M68 73 Q77 68 84 73 M94 73 Q101 68 110 73',OUT,2.4);
    // scale just the facial silhouette and feature assembly as a single vector group
    s+='</g>';
    return layer(s,r,'skin','face');
  }

  function hairFront(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-wave').replace(/^hair-/,'').toLowerCase(),h=hairFor(o);let s='';
    // Shared crown silhouette; fringe variants are intentionally distinct, flowing locks.
    s+=p('M25 74 C18 49 29 24 50 14 C70 4 98 8 117 22 C137 37 141 59 134 78 C128 75 124 68 121 59 C116 75 107 82 98 84 C103 70 101 61 98 52 C90 71 77 82 66 84 C71 68 70 56 67 51 C57 69 45 78 31 80 C32 70 30 65 25 74Z','url(#hair)',OUT,4.3);
    const bright=tint(h,45),dark=tint(h,-28);
    if(/airy|air$/.test(id)){
      s+=p('M30 68 C34 39 55 19 76 17 C94 17 117 33 124 55 C117 49 110 44 106 40 C107 57 99 69 90 75 C91 61 86 51 80 45 C74 62 63 75 54 78 C57 64 54 54 50 49 C46 61 39 68 30 68Z','url(#hair)',OUT,3.4);
      s+=l('M48 30 C61 20 78 18 91 25 M53 39 C62 31 68 30 73 30 M96 28 Q110 37 114 49',bright,3);
    }else if(/comma|two-block|parted|sidepart|textured|crew|buzz|fringe|permshort|slick|undercut/.test(id)){
      s+=p('M28 73 C23 48 34 24 57 15 C79 7 104 16 119 32 C113 28 105 29 99 32 C104 42 103 54 96 63 C91 53 86 47 79 44 C78 59 69 69 57 75 C58 63 54 55 48 52 C43 64 37 70 28 73Z','url(#hair)',OUT,3.6);
      s+=l('M46 31 C57 21 72 18 84 22 M91 25 Q108 31 115 46',bright,2.7);
      if(id==='comma')s+=p('M78 18 C96 17 107 28 104 43 C102 54 94 59 86 59 C96 45 91 32 78 18Z','url(#hair)',OUT,2.9);
      if(id==='two-block')s+=p('M27 68 Q21 79 26 93 Q34 91 38 77 M131 65 Q139 77 134 91 Q126 89 122 76','url(#hair)',OUT,2.6);
      if(id==='textured'||id==='fringe'||id==='permshort')s+=l('M38 48 Q44 35 53 30 M58 51 Q65 37 71 31 M82 49 Q91 36 97 32 M104 47 Q110 42 113 40',bright,2.4);
    }else if(/hime/.test(id)){
      s+=p('M28 65 C30 34 50 14 79 14 C108 14 129 34 132 64 L121 89 L119 116 L106 115 L107 75 C100 65 94 53 92 42 C83 65 69 73 57 75 C59 62 56 53 51 47 C46 60 39 68 28 72Z','url(#hair)',OUT,3.6);
      s+=l('M43 34 Q62 16 81 20 M96 21 Q116 32 122 49',bright,2.6);
    }else if(/wave|curl|longcurl|frenchcurl/.test(id)){
      s+=p('M26 72 C25 44 44 16 71 13 C101 10 126 30 131 58 C123 50 119 46 114 43 C116 61 105 75 94 81 C96 64 89 52 82 45 C78 67 65 78 50 82 C56 64 51 52 45 49 C41 62 35 69 26 72Z','url(#hair)',OUT,4);
      s+=l('M42 39 C55 22 73 17 91 24 M98 29 Q115 37 121 54 M55 53 Q60 43 67 38',bright,2.8);
    }else{
      s+=p('M27 70 C23 44 40 17 66 13 C94 8 120 25 130 50 C122 47 115 44 109 38 C109 55 101 67 92 74 C93 61 87 51 80 45 C76 61 64 74 51 78 C53 64 48 53 43 49 C40 60 34 67 27 70Z','url(#hair)',OUT,4);
      s+=l('M42 36 Q58 19 78 19 M91 20 Q111 27 121 43',bright,2.8);
    }
    if(/bob|koreanc/.test(id))s+=p('M28 68 C20 86 23 108 35 119 C42 110 42 94 38 82 M130 65 C141 86 136 109 125 119 C118 109 119 94 123 81','url(#hair)',OUT,3.5);
    if(/long|wave|curl|middle|curtain|hime|layered|longcurl|frenchcurl/.test(id))s+=p('M27 71 C16 94 22 122 34 143 C42 137 44 119 39 101 M132 69 C145 95 139 125 126 144 C119 133 118 116 123 99','url(#hair)',OUT,3.5);
    if(/messy|wolf|mullet/.test(id))s+=p('M30 55 L20 45 L31 48 L37 31 L43 42 L55 24 L61 40 L78 22 L83 41 L100 27 L103 45 L120 39 L130 58 L116 61 L106 53 L94 67 L82 54 L68 69 L56 55 L44 69Z','url(#hair)',OUT,3.2);
    // deliberate strand separations and highlights, never a single helmet-like fill
    s+=l('M42 45 Q53 27 69 25 M76 27 Q91 20 103 32 M37 59 Q44 53 47 46 M105 51 Q112 57 113 65',bright,2.7);
    s+=l('M48 58 Q53 49 58 44 M87 43 Q93 48 93 56',dark,1.8);
    return layer(s,r,'hair',id);
  }

  function topLayer(r,id){
    const o=r?.outfit||{},c=colorFor(o,'top',id),hi=tint(c,38),mid=tint(c,12),lo=tint(c,-34),male=isMale(r);let s='';
    const base='M54 139 C61 134 70 131 80 131 C91 131 101 134 107 139 L119 150 C122 154 119 164 112 169 L106 164 L108 184 C94 191 66 191 52 184 L54 164 L48 169 C41 164 38 155 42 150Z';
    const sleeve='M53 141 C44 143 39 150 40 160 C41 168 47 171 55 167 L63 151Z M107 141 C116 143 121 150 120 160 C119 168 113 171 105 167 L97 151Z';
    const body='M57 141 C66 135 94 135 103 141 L107 184 C94 190 66 190 53 184Z';
    s+=p(base,'url(#fabric)',OUT,3.8);
    const garment=/hoodie/.test(id)?'#hoodie':/cardigan/.test(id)?'#cardigan':/blouse|puff|lace/.test(id)?'#blouse':/shirt|denim|overshirt/.test(id)?'#shirt':/sailor/.test(id)?'#sailor':/tweed/.test(id)?'#tweed':/vest/.test(id)?'#vest':/offshoulder|camisole/.test(id)?'#feminine':/sweater|knit|turtleneck/.test(id)?'#knit':/polo/.test(id)?'#polo':'#tee';
    if(garment==='#hoodie'){
      s+=p('M61 140 C57 126 67 121 80 121 C94 121 103 127 99 141 L92 151 L68 151Z',lo,OUT,3.1);
      s+=p(sleeve,`url(#fabric)`,OUT,3.6)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M66 144 C71 151 89 151 94 144 L91 154 C85 159 75 159 69 154Z',lo,OUT,1.7);
      s+=p('M63 168 C69 163 91 163 97 168 L98 180 C86 186 74 186 62 180Z',mid,OUT,1.7);
      s+=l('M75 149 Q75 157 74 164 M85 149 Q85 157 86 164',lo,2)+l('M76 151 L80 160 L84 151',hi,2);
      s+=l('M60 187 Q80 193 100 187',hi,2);
    }else if(garment==='#cardigan'){
      s+=p(sleeve,'url(#fabric)',OUT,3.6)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M64 137 L79 151 L73 181 L61 190 L58 145Z',hi,OUT,2.2)+p('M96 137 L81 151 L87 181 L99 190 L102 145Z',lo,OUT,2.2);
      s+=l('M80 151 L80 190',OUT,1.6)+[159,168,177].map(y=>p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+3} 78 ${y}Z`,'#f7e7cd',tint(c,-20),.8)).join('');
      s+=l('M57 181 Q80 188 103 181',hi,2.2);
    }else if(garment==='#blouse'){
      s+=p('M54 142 C42 139 34 148 39 162 C42 173 51 173 59 165 L65 151Z',`url(#fabric)`,OUT,3.4)+p('M106 142 C118 139 126 148 121 162 C118 173 109 173 101 165 L95 151Z',`url(#fabric)`,OUT,3.4)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M66 137 C70 146 90 146 94 137 L88 152 L80 158 L72 152Z','#fff4f0',tint(c,-25),1.7);
      s+=l('M61 150 Q67 158 62 165 M99 150 Q93 158 98 165',hi,2.4);
      s+=p('M63 172 C67 166 73 169 76 175 C70 179 66 179 63 172Z',hi,'none',0)+p('M97 172 C93 166 87 169 84 175 C90 179 94 179 97 172Z',hi,'none',0);
      s+=l('M67 184 Q80 190 93 184',lo,1.8);
    }else if(garment==='#shirt'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M66 136 L80 150 L94 136 L90 158 L80 165 L70 158Z','#fff8ef',tint(c,-28),1.8);
      s+=p('M79 151 L81 151 L82 190 L79 190Z',lo,'none',0);
      s+=p('M61 164 Q68 161 73 165 L72 177 L61 176Z',mid,tint(c,-18),1.4)+p('M88 164 Q95 161 99 165 L99 177 L88 177Z',hi,tint(c,-18),1.4);
      s+=l('M62 147 Q58 158 62 165 M98 147 Q102 158 98 165',hi,2);
      [159,169,179].forEach(y=>s+=p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+2} 78 ${y}Z`,'#f7ecdc','none',0));
    }else if(garment==='#sailor'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M58 137 L80 155 L102 137 L96 161 L80 174 L64 161Z','#f7f3ec',OUT,2.5)+l('M62 143 L80 161 L98 143',tint(c,-30),2.5);
      s+=p('M74 160 Q80 154 86 160 L84 174 L76 174Z','#d78eaa',OUT,1.5)+p('M80 158 Q88 163 83 169 Q80 171 77 167Z','#f5d9e1','none',0);
      s+=l('M58 184 Q80 192 102 184',lo,2);
    }else if(garment==='#tweed'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M67 137 L80 149 L93 137 L88 156 L80 162 L72 156Z','#fff4ec',OUT,2);
      s+=l('M61 151 Q80 157 99 151 M60 160 Q80 166 100 160 M59 182 Q80 187 101 182',hi,1.8);
      [166,174].forEach(y=>s+=p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+2} 78 ${y}Z`,'#d7c3a3',tint(c,-26),.8));
    }else if(garment==='#vest'){
      s+=p(body,'url(#fabric)',OUT,3.7)+p('M67 137 L80 149 L93 137 L89 177 L80 184 L71 177Z',lo,OUT,2.3)+l('M80 150 L80 190',hi,1.5);
      s+=p('M68 174 Q80 180 92 174 L91 190 Q80 194 69 190Z',mid,OUT,1.5);
    }else if(garment==='#feminine'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M55 140 Q64 145 68 142 M105 140 Q96 145 92 142', 'none',OUT,3.2);
      s+=p('M62 138 Q80 146 98 138', 'none',hi,2.4)+p('M62 185 Q80 192 98 185',lo,'none',0);
      if(/camisole/.test(id))s+=l('M64 139 L68 153 M96 139 L92 153',OUT,2.5);
      s+=l('M67 150 Q80 158 93 150',hi,2);
    }else if(garment==='#knit'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M68 136 Q80 143 92 136 L89 149 Q80 154 71 149Z',lo,OUT,2);
      s+=l('M61 157 Q80 162 99 157 M60 168 Q80 173 100 168 M61 179 Q80 184 99 179',hi,1.8);
      s+=l('M72 153 Q68 168 72 181 M88 153 Q92 168 88 181',lo,1.5);
      s+=l('M57 181 Q80 188 103 181',hi,2.2);
    }else if(garment==='#polo'){
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M68 137 L80 148 L92 137 L87 157 L80 163 L73 157Z','#f6f0e5',OUT,2);
      s+=p('M79 151 L81 151 L82 174 L79 174Z',lo,'none',0);
      s+=l('M59 181 Q80 187 101 181',hi,2);
    }else{
      s+=p(sleeve,'url(#fabric)',OUT,3.5)+p(body,'url(#fabric)',OUT,3.7);
      s+=p('M68 137 Q80 144 92 137', 'none',hi,2.3);
      s+=l('M59 187 Q80 194 101 187',hi,2.1);
      if(/denim/.test(id)){s+=l('M62 151 L62 185 M98 151 L98 185',lo,1.5)+p('M64 157 Q70 154 73 158 L72 168 L64 168Z',mid,lo,1.2)+p('M87 157 Q93 154 96 158 L96 168 L88 168Z',hi,lo,1.2);}
      if(/tee/.test(id))s+=p('M74 155 Q80 148 86 155 Q82 165 80 165 Q77 164 74 155Z',hi,'none',0,'opacity=".9"');
    }
    // garment-specific tailoring: visible stitchwork, applique, gathers and hardware
    if(/hoodie/.test(id)){
      s+=l('M71 152 Q74 157 72 165 M89 152 Q86 157 88 165',hi,2.1)+l('M68 175 Q80 180 92 175',hi,1.5);
      s+=p('M72 176 Q80 171 88 176 L95 188 Q80 194 65 188Z','none',tint(c,-22),1.7);
      s+=l('M75 145 Q73 159 77 164 M85 145 Q87 159 83 164',tint(c,-30),1.8);
      s+=p('M78 163 Q80 160 82 163 L81 167 L79 167Z','#e9d9b7',OUT,1);
      s+=l('M54 158 Q58 162 56 168 M104 158 Q102 164 106 168 M58 181 Q62 185 62 187 M102 181 Q98 185 98 187',lo,1.5);
    }
    if(/knit|sweater|turtleneck/.test(id)){
      s+=l('M72 155 C66 163 72 171 76 176 M88 155 C94 163 88 171 84 176',hi,2.2);
      s+=l('M62 178 Q69 184 75 178 M85 178 Q92 184 98 178',lo,1.5);
    }
    if(/shirt|denim|overshirt/.test(id)){
      s+=l('M69 145 Q80 151 91 145',hi,1.8)+l('M80 155 L80 186',lo,1.4);
      s+=p('M64 174 Q68 171 73 174 L72 181 L64 181Z','none',hi,1.4)+p('M87 174 Q92 171 96 174 L96 181 L88 181Z','none',hi,1.4);
      [160,169,178].forEach(y=>s+=p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+2} 78 ${y}Z`,'#fff4df',lo,.6));
    }
    if(/lace|blouse|puff/.test(id)){
      s+=l('M56 147 Q62 141 67 148 M93 148 Q99 141 105 147',hi,2.2);
      s+=p('M74 143 Q68 138 67 144 Q70 150 78 149 Q80 154 83 149 Q91 150 94 144 Q91 137 85 143 L80 147Z','#fff0f0',tint(c,-18),1.1);
      s+=l('M59 157 Q64 163 59 169 M101 157 Q96 163 101 169',hi,2);
    }
    if(/sailor/.test(id))s+=l('M65 146 L80 160 L95 146 M68 151 L80 165 L92 151',tint(c,-38),1.4);
    if(/tweed/.test(id)){
      for(let y=153;y<183;y+=7)s+=l(`M61 ${y} L65 ${y+3} M73 ${y} L77 ${y+3} M85 ${y} L89 ${y+3} M97 ${y} L101 ${y+3}`,'#f4e1ce',.9);
    }
    if(/polo/.test(id))s+=p('M76 151 Q80 155 84 151 L84 166 L76 166Z',lo,OUT,1.1)+p('M78 160 Q80 158 82 160 Q80 164 78 160Z','#f4e2c7','none',0);
    if(/tee/.test(id))s+=l('M70 151 Q80 156 90 151',hi,2.4)+p('M76 170 Q80 166 84 170 Q82 175 80 175 Q77 175 76 170Z',hi,'none',0,'opacity=".7"');
    // sleeve cuff shaping and small fabric fold cues
    s+=l('M43 163 Q48 168 54 164 M106 164 Q112 168 117 163',lo,1.8);
    s+=l('M58 174 Q61 178 60 183 M102 174 Q99 178 100 183',hi,1.5);
    // Fine couture details: material texture, seam lines, trims and small hardware.
    if(/hoodie/.test(id)){
      s+=l('M60 185 Q80 193 100 185',tint(c,-22),1.15)+l('M66 169 Q80 166 94 169',tint(c,54),1.2);
      s+=p('M73 145 Q80 151 87 145', 'none', '#fff5ff',1.2)+p('M71 178 Q80 182 89 178','none',tint(c,54),1.2);
      s+=p('M56 152 Q60 149 63 153 L62 160 Q58 162 55 158Z',tint(c,48),tint(c,-20),1.1)+p('M97 153 Q101 149 105 152 L105 158 Q101 162 98 160Z',tint(c,48),tint(c,-20),1.1);
    }
    if(/cardigan/.test(id)){
      s+=l('M64 145 Q68 151 70 158 M96 145 Q92 151 90 158',tint(c,55),1.4);
      s+=l('M59 188 Q80 195 101 188',tint(c,-22),1.1);
      s+=p('M61 151 Q65 148 69 151 L68 158 L62 158Z','none',tint(c,52),1.2)+p('M91 151 Q95 148 99 151 L98 158 L92 158Z','none',tint(c,52),1.2);
    }
    if(/tweed/.test(id)){
      s+=l('M57 146 Q80 153 103 146 M55 179 Q80 187 105 179',tint(c,-25),1.2);
      s+=p('M74 148 L80 155 L86 148', '#fff5e9',tint(c,-25),1.05);
      [158,167,176].forEach(y=>s+=p(`M77 ${y} Q80 ${y-2} 83 ${y} Q80 ${y+2} 77 ${y}Z`,'#e9d3ae','#a99176',.7));
    }
    if(/knit|sweater/.test(id)){
      [0,1,2].forEach(i=>{const y=157+i*9;s+=l(`M67 ${y} Q71 ${y-4} 75 ${y} Q80 ${y+5} 85 ${y} Q89 ${y-4} 93 ${y}`,tint(c,48),1.5)});
      s+=l('M55 163 Q57 171 56 178 M105 163 Q103 171 104 178',tint(c,-20),1.3);
    }
    if(/denim|overshirt/.test(id)){
      s+=l('M58 145 Q63 148 67 150 M102 145 Q97 148 93 150',tint(c,48),1.3);
      s+=p('M73 156 Q80 151 87 156 L86 166 Q80 170 74 166Z',tint(c,35),tint(c,-25),1.1);
      s+=l('M66 174 L70 180 M94 174 L90 180',tint(c,-22),1.2);
    }
    if(/varsity|sports/.test(id)){
      s+=p('M72 157 Q80 151 88 157 L87 169 Q80 174 73 169Z','#f8f0df',tint(c,-25),1.3);
      s+=l('M76 160 L84 160 M80 157 L80 169',tint(c,-25),1.2);
      s+=l('M45 158 Q49 164 55 161 M105 161 Q111 164 115 158', '#fff4e4',1.4);
    }
    if(/blouse|puff|lace/.test(id)){
      s+=l('M41 160 Q43 165 47 166 Q51 167 53 163 M107 163 Q110 167 114 166 Q118 165 119 160','#fff4ed',1.5);
      s+=p('M77 151 Q80 148 83 151 L82 156 L78 156Z','#f7d5dc','#c58fa7',.8);
      s+=l('M64 183 Q80 190 96 183','#fff4ed',1.2);
    }
    if(/shirt|polo/.test(id)){
      s+=l('M62 151 Q67 154 72 153 M98 151 Q93 154 88 153',tint(c,52),1.25);
      s+=p('M74 137 L80 144 L86 137', '#fffaf0',tint(c,-20),1);
    }
    return layer(`<g transform="translate(0 138) scale(1 .9) translate(0 -138)">${s}</g>`,r,'top',id);
  }

  function bottomLayer(r,id){
    const c=colorFor(r?.outfit||{},'bottom',id),hi=tint(c,35),lo=tint(c,-36);let s='';
    if(/skirt|pleated|micro|tiered/.test(id)){
      const long=/long|tiered/.test(id),short=/micro/.test(id),hem=long?226:short?211:207;
      s+=p(`M55 181 C68 188 92 188 105 181 C112 195 119 ${hem-12} 120 ${hem-5} C94 ${hem+5} 66 ${hem+5} 40 ${hem-5} C42 ${hem-12} 48 194 55 181Z`,'url(#fabric)',OUT,3.6);
      s+=p(`M40 ${hem-5} Q80 ${hem+3} 120 ${hem-5}`, 'none',hi,2.5);
      if(/pleated/.test(id)||/tiered/.test(id)){
        [[51,66],[65,74],[80,80],[95,94],[109,109]].forEach(([a,b])=>s+=l(`M80 189 L${a} 198 L${b} ${hem-9}`,lo,1.8));
      }
      if(/tiered/.test(id))s+=l(`M44 ${hem-20} Q80 ${hem-13} 116 ${hem-20} M41 ${hem-10} Q80 ${hem-2} 119 ${hem-10}`,hi,2.3);
      if(/ribbon/.test(id))s+=p('M74 193 Q66 185 61 192 Q64 199 75 198 Q81 200 83 194 Q91 186 97 193 Q94 201 84 199Z','#f4d1dc',OUT,1.5);
      s+=l('M52 189 Q48 200 49 207 M108 189 Q112 200 111 207',hi,1.5);
    }else if(/shorts/.test(id)){
      s+=p('M55 182 C66 187 94 187 105 182 L108 211 Q96 215 85 211 L80 198 L75 211 Q63 215 52 211Z','url(#fabric)',OUT,3.6);
      s+=l('M80 188 L80 199 M57 207 Q67 211 75 207 M85 207 Q95 211 103 207',hi,1.7);
      if(/ribbon/.test(id))s+=p('M71 190 Q64 184 61 190 Q64 197 75 195 Q80 199 84 194 Q95 185 99 191 Q95 198 84 196Z','#f6d2dc',OUT,1.4);
    }else{
      const wide=/wide|culottes/.test(id),cargo=/cargo/.test(id),flare=/flare/.test(id),jog=/jogger/.test(id),tailor=/tailored/.test(id);
      const left=wide?'M55 182 C64 187 72 187 78 184 L77 219 C77 227 74 232 68 233 L54 230 C51 225 53 219 53 211Z':'M57 182 C64 188 73 188 79 184 L77 221 C77 229 73 233 67 234 L55 231 C53 226 54 216 54 207Z';
      const right=wide?'M82 184 C89 187 97 187 105 182 L107 211 C107 219 109 226 106 230 L92 233 C86 232 83 227 83 219Z':'M81 184 C87 188 96 188 103 182 L106 207 C106 216 107 226 105 231 L93 234 C87 233 83 229 83 221Z';
      s+=p(left,'url(#fabric)',OUT,3.6)+p(right,'url(#fabric)',OUT,3.6);
      s+=l('M63 193 Q67 205 64 224 M96 193 Q92 205 96 224',hi,1.7)+l('M80 188 L80 219',lo,1.5);
      if(/jeans/.test(id)){s+=l('M59 190 Q68 196 76 191 M84 191 Q93 196 101 190',hi,1.7)+p('M64 192 Q68 190 72 193 L72 202 L63 202Z',lo,OUT,1)+p('M89 193 Q93 190 97 192 L97 202 L88 202Z',lo,OUT,1);}
      if(cargo)s+=p('M54 201 Q63 198 71 202 L71 215 Q62 218 54 214Z',lo,OUT,1.8)+p('M89 202 Q97 198 106 201 L106 214 Q98 218 89 215Z',hi,OUT,1.8)+l('M57 204 Q63 207 69 204 M92 204 Q98 207 103 204',tint(c,48),1.5);
      if(tailor)s+=l('M61 190 Q67 194 74 190 M87 190 Q94 194 100 190 M67 205 L66 221 M93 205 L94 221',hi,1.3);
      if(flare)s+=p('M55 217 Q66 221 77 216 L76 234 Q65 238 53 233Z M84 216 Q96 221 106 217 L108 233 Q96 238 84 234Z',hi,OUT,1.6);
      if(jog)s+=l('M55 224 Q66 229 77 224 M84 224 Q95 229 106 224',lo,2.6);
    }
    // finish details make each lower garment read as a sewn garment, not a color patch
    if(/pleated|skirt/.test(id)){
      s+=l('M48 190 Q80 198 112 190',hi,1.8)+l('M55 195 Q53 202 55 208 M105 195 Q107 202 105 208',lo,1.2);
      if(/pleated/.test(id))s+=l('M54 192 Q58 201 61 210 M66 193 Q69 203 72 212 M78 194 Q80 203 80 213 M91 193 Q90 203 88 212 M104 192 Q101 201 99 210',tint(c,-26),2.1)+l('M58 193 Q60 201 62 207 M72 194 L75 208 M94 194 L91 208 M106 193 L103 207',hi,1.4);
    }
    if(/jeans|cargo|tailored|pants|trousers/.test(id)){
      s+=l('M61 187 Q80 194 99 187',hi,1.7)+l('M61 190 L59 197 M99 190 L101 197',lo,1.3);
      s+=p('M75 188 Q80 191 85 188 L84 194 Q80 197 76 194Z',lo,OUT,1.1);
      s+=l('M56 226 Q64 230 74 227 M86 227 Q96 230 104 226',hi,1.4);
    }
    if(/cargo/.test(id))s+=l('M56 208 L69 208 M91 208 L104 208',hi,1.2);
    // Waistband, belt loops, pocket stitching and hem finishing.
    if(/skirt|pleated|micro|tiered/.test(id)){
      s+=l('M54 187 Q80 194 106 187',tint(c,-30),1.15);
      s+=l('M45 202 Q80 212 115 202',tint(c,45),1.1);
      if(/pleated/.test(id)){
        s+=l('M48 194 Q52 199 55 205 M64 197 Q67 204 69 211 M80 198 L80 212 M96 197 Q93 204 91 211 M112 194 Q108 200 105 205',tint(c,45),1.05);
      }
      if(/tiered/.test(id))s+=l('M45 207 Q80 216 115 207',tint(c,-28),1.6);
    }else if(/pants|jeans|cargo|trousers|tailored|jogger|wide|culottes|flare/.test(id)){
      s+=l('M58 187 Q80 194 102 187',tint(c,-28),1.3);
      s+=l('M59 191 L57 198 M101 191 L103 198',tint(c,42),1.1);
      s+=p('M75 188 Q80 190 85 188 L84 194 Q80 196 76 194Z',tint(c,-20),tint(c,-40),.85);
      s+=l('M58 229 Q65 232 74 229 M86 229 Q95 232 103 229',tint(c,38),1.1);
      if(/jeans/.test(id)){
        s+=p('M58 194 Q66 190 73 194 L72 201 Q65 204 58 200Z','none',tint(c,34),1.2)+p('M87 194 Q95 190 102 194 L102 200 Q95 204 88 201Z','none',tint(c,34),1.2);
        s+=l('M62 195 L69 195 M91 195 L98 195',tint(c,45),.9);
      }
    }
    return layer(s,r,'bottom',id);
  }

  function dressLayer(r,id){
    const c=colorFor(r?.outfit||{},'dress',id),hi=tint(c,38),lo=tint(c,-34);let s='';
    s+=p('M57 140 C66 133 94 133 103 140 L114 151 C117 155 115 164 108 168 L105 162 L116 222 C94 233 66 233 44 222 L55 162 L52 168 C45 164 43 155 46 151Z','url(#fabric)',OUT,3.8);
    if(/pinafore/.test(id)){s+=p('M59 140 L67 136 L71 168 L55 215 L46 221 L53 158Z',lo,OUT,2.1)+p('M101 140 L93 136 L89 168 L105 215 L114 221 L107 158Z',hi,OUT,2.1)+p('M66 138 Q80 132 94 138 L92 156 Q80 161 68 156Z',lo,OUT,2);}
    if(/shirt|collar/.test(id)){s+=p('M66 137 L80 151 L94 137 L90 158 L80 165 L70 158Z','#fff5ec',OUT,2.2)+l('M80 153 L80 187',lo,1.6);}
    if(/floral/.test(id)){[['57','182'],['99','174'],['68','207'],['91','218'],['78','190']].forEach(([x,y])=>{s+=p(`M${x} ${y} q-7 -10 -10 -3 q1 7 10 8 q-4 7 3 9 q7 -4 0 -14Z`,'#f6d9e3','none',0)+p(`M${x} ${Number(y)+3} q-5 7 -8 3`,'none','#8ca987',1.6)});}
    if(/party|satin/.test(id)){s+=p('M65 143 Q80 153 95 143 L91 158 Q80 164 69 158Z',hi,'none',0)+l('M71 164 Q80 182 72 215 M89 164 Q80 182 88 215',hi,2.8);}
    if(/ribbon/.test(id))s+=p('M72 156 Q62 147 60 157 Q61 165 77 162 Q80 170 84 162 Q99 166 100 157 Q96 147 86 156 L80 160Z','#f6d1df',OUT,1.7);
    if(/corset/.test(id)){s+=l('M63 150 Q80 159 97 150 M64 184 Q80 191 96 184',hi,2)+l('M71 159 L75 183 M89 159 L85 183 M80 161 L80 186',lo,1.8);}
    if(/knit/.test(id))s+=l('M56 178 Q80 187 104 178 M54 190 Q80 199 106 190 M52 204 Q80 213 108 204',hi,1.7);
    // couture finishing: shaped waist seams, hem stitching, pleats and fabric highlights
    s+=l('M50 221 Q80 231 110 221',hi,2.5)+l('M54 215 Q80 224 106 215',lo,1.25);
    if(/simple|collar|shirt/.test(id))s+=l('M62 186 Q80 193 98 186 M60 194 Q80 201 100 194',hi,1.4);
    if(/floral/.test(id))s+=l('M56 160 Q62 167 58 174 M104 158 Q98 168 103 176 M62 197 Q68 204 64 213 M98 196 Q92 204 96 213',hi,1.5);
    if(/party|satin/.test(id))s+=l('M59 180 Q71 189 65 207 M101 180 Q89 189 95 207',hi,2.2,'opacity=".85"');
    if(/pinafore/.test(id))s+=p('M72 154 Q80 150 88 154 L87 180 Q80 185 73 180Z',tint(c,-16),OUT,1.2)+l('M64 181 Q80 187 96 181',hi,1.5);
    // Dressmaker details: waist darts, decorative piping, scalloped hem and fabric panels.
    s+=l('M61 163 Q68 169 67 181 M99 163 Q92 169 93 181',tint(c,-25),1.3);
    s+=l('M54 215 Q80 224 106 215',tint(c,46),1.25);
    if(/floral|summer/.test(id)){
      s+=l('M59 171 Q63 176 60 182 M101 171 Q97 176 100 182 M68 199 Q72 204 69 209 M92 199 Q88 204 91 209',tint(c,48),1.4);
      s+=p('M74 187 Q68 181 65 187 Q68 194 78 192 Q80 198 84 192 Q94 194 96 187 Q92 181 86 187 L80 190Z','#fff0f3',tint(c,-18),1);
    }
    if(/party|satin|corset/.test(id)){
      s+=l('M57 154 Q80 166 103 154',tint(c,50),1.4)+l('M62 206 Q80 215 98 206',tint(c,50),1.2);
      s+=p('M74 159 Q80 154 86 159 L84 166 L80 169 L76 166Z','#f6e3df',tint(c,-24),1.1);
    }
    if(/pinafore|collar|shirt/.test(id)){
      s+=l('M65 144 Q80 153 95 144',tint(c,55),1.3)+l('M61 187 Q80 193 99 187',tint(c,-25),1.2);
      [174,184,194].forEach(y=>s+=p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+2} 78 ${y}Z`,'#fff6e5',tint(c,-24),.55));
    }
    return layer(s,r,'dress',id);
  }

  function outerLayer(r,id){
    const c=colorFor(r?.outfit||{},'outer',id),hi=tint(c,38),lo=tint(c,-38);let s='';
    if(/coat|trench/.test(id)){
      s+=p('M54 140 C63 133 97 133 106 140 L120 154 L115 171 L107 166 L112 221 Q80 230 48 221 L53 166 L45 171 L40 154Z','url(#fabric)',OUT,3.8);
      s+=p('M66 138 L80 153 L94 138 L89 173 L80 185 L71 173Z',hi,OUT,2.2)+l('M80 154 L80 215',lo,2)+l('M51 191 Q80 199 109 191',hi,2.1);
      s+=p('M54 180 Q80 188 106 180 L109 186 Q80 196 51 186Z',lo,OUT,1.3)+p('M76 188 Q80 185 84 188 L83 195 L77 195Z','#ddc39a',OUT,1);
    }else{
      s+=p('M52 141 C60 134 71 132 80 132 C90 132 101 135 108 141 L122 153 L116 170 L105 164 L108 194 Q80 202 52 194 L55 164 L44 170 L38 153Z','url(#fabric)',OUT,3.8);
      if(/cardigan/.test(id)){s+=p('M64 137 L80 151 L73 193 L57 194 L58 151Z',hi,OUT,2)+p('M96 137 L80 151 L87 193 L103 194 L102 151Z',lo,OUT,2)+l('M80 152 L80 192',OUT,1.7);[160,171,182].forEach(y=>s+=p(`M77 ${y} Q80 ${y-2} 83 ${y} Q80 ${y+3} 77 ${y}Z`,'#f4dfbc','none',0));}
      else if(/denim/.test(id)){s+=p('M62 140 L80 151 L98 140 L94 192 L66 192Z',lo,OUT,1.8)+l('M61 150 L61 191 M99 150 L99 191 M80 152 L80 190',hi,1.7)+p('M62 160 Q70 157 74 161 L73 174 L62 174Z',hi,OUT,1.4)+p('M86 161 Q94 157 98 160 L98 174 L87 174Z',lo,OUT,1.4);}
      else if(/puffer/.test(id)){s+=l('M48 155 Q80 168 112 155 M47 166 Q80 179 113 166 M50 179 Q80 190 110 179',hi,3)+l('M63 143 Q69 169 66 194 M97 143 Q91 169 94 194',lo,2);}
      else if(/blazer/.test(id)){s+=p('M65 137 L80 153 L72 176 L60 164Z',hi,OUT,2)+p('M95 137 L80 153 L88 176 L100 164Z',lo,OUT,2)+l('M80 153 L80 194',OUT,1.4)+p('M87 178 Q92 175 96 179 L95 185 L87 185Z',hi,OUT,1.2);}
      else if(/varsity/.test(id)){s+=p('M47 152 Q54 142 61 145 L61 193 L51 194Z',hi,OUT,1.6)+p('M113 152 Q106 142 99 145 L99 193 L109 194Z',lo,OUT,1.6)+l('M80 145 L80 195',OUT,2)+l('M49 178 Q55 183 62 178 M98 178 Q105 183 111 178',hi,2.2);}
      else if(/hood/.test(id)){s+=p('M64 139 Q63 122 80 122 Q97 122 96 139 L90 152 L70 152Z',lo,OUT,2.4)+l('M75 148 L72 168 M85 148 L88 168',hi,2);}
      else {s+=p('M67 137 L80 152 L93 137 L89 172 L80 180 L71 172Z',hi,OUT,2)+l('M80 153 L80 193',lo,1.6);}
      s+=l('M53 188 Q80 198 107 188',hi,2.2);
    }
    if(/varsity/.test(id)){
      s+=p('M55 153 Q61 145 70 150 L68 160 Q60 158 55 163Z','#f4e8d9',OUT,1.5)+p('M89 150 Q99 145 105 153 L105 163 Q97 158 90 160Z','#f4e8d9',OUT,1.5);
      s+=l('M54 185 Q80 196 106 185',hi,2.1)+l('M63 145 L70 149 M97 145 L90 149',lo,1.2);
      s+=p('M63 164 Q70 159 76 164 L75 175 Q68 179 62 174Z','#f6eddf',OUT,1.3)+p('M66 166 L72 166 L69 173Z','#d6a9be','none',0);
      s+=p('M85 164 Q92 159 98 164 L99 174 Q92 179 85 175Z','#f6eddf',OUT,1.3)+l('M89 168 L95 168 M92 165 L92 172',c,1.2);
      s+=l('M52 156 Q57 160 62 157 M98 157 Q103 160 108 156',hi,1.6);
    }
    if(/denim/.test(id))s+=l('M58 175 Q63 180 70 176 M90 176 Q97 180 102 175 M61 185 Q80 193 99 185',hi,1.4);
    if(/puffer/.test(id))s+=l('M52 155 Q80 166 108 155 M52 169 Q80 180 108 169 M53 183 Q80 194 107 183',tint(c,50),1.7);
    if(/blazer/.test(id))s+=p('M86 176 Q91 174 96 177 L95 186 L87 186Z','none',hi,1.5)+p('M66 176 Q70 174 74 177 L73 186 L65 186Z','none',hi,1.5);
    if(/coat|trench/.test(id))s+=l('M55 210 Q80 218 105 210 M58 201 Q80 208 102 201',hi,1.5);
    // Outerwear finishing: lapel edge, double stitching, hardware and real pocket flaps.
    if(/blazer|coat|trench|jacket|leather/.test(id)){
      s+=l('M64 143 L73 157 L68 171 M96 143 L87 157 L92 171',tint(c,52),1.45);
      s+=l('M57 194 Q80 202 103 194',tint(c,-25),1.2);
      s+=p('M56 178 Q64 181 70 178 L70 188 Q63 192 56 188Z','none',tint(c,38),1.35)+p('M90 178 Q97 181 104 178 L104 188 Q97 192 90 188Z','none',tint(c,38),1.35);
      [161,173,185].forEach(y=>s+=p(`M78 ${y} Q80 ${y-2} 82 ${y} Q80 ${y+2} 78 ${y}Z`,'#f4e5c9',tint(c,-25),.8));
    }
    if(/puffer/.test(id)){
      s+=l('M55 151 Q80 163 105 151 M54 166 Q80 178 106 166 M55 181 Q80 193 105 181',tint(c,52),1.15);
      s+=l('M78 145 L78 193 M82 145 L82 193',tint(c,-30),.9);
    }
    return layer(s,r,'outer',id);
  }

  function shoesLayer(r,id){
    const c=colorFor(r?.outfit||{},'shoes',id),hi=tint(c,42),lo=tint(c,-40);let s='';
    // Short illustrated socks are a separate visual component of the footwear styling.
    if(/sneaker|canvas|maryjane|loafer/.test(id)){
      s+=p('M58 204 Q65 208 75 204 L76 222 Q67 227 56 222Z M85 204 Q95 208 103 204 L104 222 Q93 227 84 222Z','#f8f1f4',OUT,2.4);
      s+=l('M58 212 Q66 216 76 212 M84 212 Q94 216 103 212',tint(c,10),1.8)+l('M60 217 Q67 220 75 217 M85 217 Q94 220 101 217',tint(c,-12),1.1);
    }
    if(/boots/.test(id)){
      s+=p('M55 213 C59 218 72 218 76 212 L78 228 Q76 237 68 238 L49 237 Q47 231 52 225Z M84 212 C88 218 101 218 105 213 L108 225 Q113 231 111 237 L92 238 Q84 237 82 229Z','url(#shoe)',OUT,3.4);
      s+=l('M53 227 Q65 231 77 227 M84 227 Q96 231 108 227',lo,2.2)+l('M57 220 L58 229 M101 220 L102 229',hi,2);
    }else if(/maryjane|heels|loaf|leather/.test(id)){
      s+=p('M56 218 C62 219 70 219 76 216 L79 226 C77 235 70 237 63 237 L49 236 Q48 231 53 225Z M84 216 C90 219 99 219 104 218 L108 225 Q113 231 111 236 L97 237 Q86 237 82 226Z','url(#shoe)',OUT,3.4);
      s+=l('M55 228 Q65 231 77 227 M84 227 Q96 231 106 228',lo,2);
      if(/maryjane/.test(id))s+=l('M58 220 Q66 226 75 220 M88 220 Q97 226 105 220',OUT,2.4);
      else s+=l('M61 222 Q66 224 71 222 M91 222 Q96 224 101 222',hi,1.8);
    }else if(/sandal/.test(id)){
      s+=p('M55 220 Q65 217 76 221 L79 233 Q66 238 50 234Z M84 221 Q95 217 105 220 L110 234 Q94 238 81 233Z','#dfc8bb',OUT,3);
      s+=l('M57 219 Q66 225 75 220 M59 226 Q67 231 75 225 M86 220 Q95 225 104 219 M85 225 Q94 231 102 226',c,3);
    }else{
      s+=p('M55 215 Q65 220 76 216 L79 227 Q77 236 68 237 L49 236 Q47 231 52 225Z M84 216 Q95 220 105 215 L108 225 Q113 231 111 236 L92 237 Q84 236 81 227Z','url(#shoe)',OUT,3.4);
      s+=p('M50 229 Q64 233 78 228 L78 234 Q65 240 49 235Z M82 228 Q97 233 111 229 L112 235 Q96 240 82 235Z',lo,OUT,1.7);
      s+=l('M58 219 L71 227 M62 217 L74 224 M88 224 L99 217',hi,2.1)+l('M59 222 L72 228 M89 228 L101 222',OUT,1.4);
      if(/canvas/.test(id))s+=l('M51 232 Q64 237 77 232 M84 232 Q98 237 110 232','#fff',1.6);
    }
    if(/sneaker|canvas/.test(id)){
      s+=p('M58 231 Q65 228 72 231 Q71 236 62 235Z','#fffdf8',tint(c,-15),1.1)+p('M90 231 Q97 228 104 231 Q103 236 94 235Z','#fffdf8',tint(c,-15),1.1);
      s+=l('M56 234 Q65 239 77 234 M84 234 Q96 239 107 234','#fff',1.7);
    }
    if(/maryjane/.test(id))s+=p('M61 218 Q66 214 72 218 Q69 223 63 222Z','#fff1ee',OUT,1.1)+p('M90 218 Q96 214 102 218 Q99 223 93 222Z','#fff1ee',OUT,1.1);
    if(/boots/.test(id))s+=l('M55 216 Q66 221 77 216 M84 216 Q95 221 106 216',hi,2)+l('M60 229 L60 234 M99 229 L99 234',lo,1.4);
    // Fine shoe construction: layered soles, toe caps, eyelets and stitched edges.
    s+=l('M51 233 Q64 239 78 233 M82 233 Q96 239 110 233',tint(c,-48),1.05);
    if(/sneaker|canvas/.test(id)){
      s+=l('M59 219 L74 225 M61 216 L75 222 M86 222 L100 216 M86 225 L101 219','#fffdf7',1.2);
      s+=p('M56 225 Q65 229 76 225 M85 225 Q96 229 105 225','none',tint(c,35),1.15);
    }
    if(/maryjane/.test(id))s+=l('M59 221 Q66 225 75 221 M85 221 Q95 225 104 221',tint(c,35),1.1);
    return layer(s,r,'shoes',id);
  }

  function accessoryLayer(r,id){
    const c=colorFor(r?.outfit||{},'accessory',id),hi=tint(c,35),lo=tint(c,-30);let s='';
    if(id==='acc-star')s=p('M115 35 L120 40 L127 39 L123 46 L126 53 L119 51 L113 56 L113 48 L107 44 L115 42Z','#f1d17c',OUT,2.2)+p('M117 42 L120 45 L123 44 L121 47 L122 50 L119 48 L116 50 L117 46 L114 45Z','#fff1bd','none',0);
    if(id==='acc-ribbon')s=p('M33 27 C23 15 11 20 16 33 C20 41 31 38 39 33 C46 40 57 40 61 32 C66 18 52 16 42 27 L39 35Z',c,OUT,2.4)+p('M37 28 Q42 26 43 32 Q42 39 38 37Z',hi,OUT,1.5);
    if(id==='acc-flower')s=p('M36 24 C27 13 18 22 29 31 C16 35 24 47 36 39 C37 52 51 50 48 37 C61 31 54 19 43 27 C43 14 31 14 36 24Z',c,OUT,2)+p('M35 29 Q41 25 45 31 Q44 39 38 39 Q32 36 35 29Z','#f6d98e',OUT,1.3);
    if(id==='acc-beret'||id==='acc-hat')s=p('M26 33 C30 13 55 7 75 15 C89 20 96 31 91 39 C76 45 44 44 28 39Z',c,OUT,3)+l('M31 35 Q60 43 89 34',hi,2.3)+p('M65 14 Q71 7 77 11 Q76 17 69 18Z',hi,OUT,1.5);
    if(id==='acc-glasses')s=p('M34 77 Q39 72 54 75 Q59 77 58 89 Q57 99 45 99 Q32 98 32 86Z M101 75 Q116 72 122 77 L124 86 Q124 98 111 99 Q99 99 98 89Z','none',c,3)+l('M58 82 Q80 76 98 82',c,2.5);
    if(id==='acc-necklace')s=l('M62 143 Q63 161 80 164 Q97 161 98 143',c,2.8)+p('M80 161 Q73 168 80 174 Q87 168 80 161Z',hi,OUT,1.5);
    if(id==='acc-scarf')s=p('M61 137 Q80 150 99 137 L96 156 Q80 165 64 156Z',c,OUT,2.4)+p('M91 151 Q98 154 99 166 L93 183 L86 181 L90 161Z',hi,OUT,2);
    if(id==='acc-earrings')s+=p('M22 93 Q18 100 24 106 Q30 102 27 94Z M133 93 Q139 100 133 106 Q127 102 130 94Z',c,OUT,1.8);
    if(id==='acc-bowtie')s=p('M68 143 Q56 132 54 143 Q57 154 75 150 Q80 159 85 150 Q103 154 106 143 Q103 132 92 143 L80 148Z',c,OUT,2)+p('M77 143 Q80 138 84 143 L83 151 L77 151Z',hi,OUT,1.2);
    if(id==='acc-bag'||id==='acc-purse')s+=l('M112 153 Q132 137 138 155',tint(c,-20),3)+p('M119 155 Q133 150 141 161 L139 194 Q128 200 116 193Z',c,OUT,3)+p('M123 166 Q129 160 135 166 L134 174 L124 174Z',hi,OUT,1.2);
    if(id==='acc-backpack')s=p('M45 144 Q34 148 36 166 L39 193 L56 194 L58 158Z M115 144 Q126 148 124 166 L121 193 L104 194 L102 158Z',lo,OUT,2.3)+p('M48 148 Q80 135 112 148 L113 189 Q80 199 47 189Z',c,OUT,3)+p('M59 164 Q80 157 101 164 L101 181 Q80 187 59 181Z',lo,OUT,1.8)+l('M69 170 Q80 166 91 170',hi,1.5);
    if(id==='acc-watch')s+=p('M114 165 Q120 162 123 167 L122 181 Q116 185 112 180Z',c,OUT,1.5)+p('M115 168 Q119 165 121 169 L120 177 L115 177Z',hi,'none',0);
    return s?layer(s,r,'accessory',id):'';
  }

  function outfitLayers(r){
    const o=r?.outfit||{},list=[];
    if(o.isSleeping&&o.sleepwear){
      const id=String(o.sleepwear);
      if(/nightgown|robe|floral/.test(id))list.push(img('sc-avatar-dress',dressLayer(r,id.includes('floral')?'dress-floral':'dress-simple'),'睡衣裙'));
      else {list.push(img('sc-avatar-bottom',bottomLayer(r,'bottom-shorts'),'睡衣短裤'));list.push(img('sc-avatar-top',topLayer(r,id==='sleep-cloud'?'top-hoodie':'top-tee'),'睡衣上衣'));}
    }else{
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
    layers.push(...outfitLayers(r));
    layers.push(img('sc-avatar-face',faceLayer(r),'人物面容'));
    layers.push(img('sc-avatar-hair-front',hairFront(r),'发型前层'));
    const accessories=[...(Array.isArray(o.accessoryLayers)?o.accessoryLayers:[]),...(o.accessory&&o.accessory!=='acc-none'?[o.accessory]:[])];
    [...new Set(accessories)].forEach(id=>{const a=accessoryLayer(r,id);if(a)layers.push(img('sc-avatar-accessory',a,'配饰'));});
    const bodyWidth=clamp(Number(o.bodyWidth)||1,.86,1.16),stage=ageStage(r?.age),height=stage==='child'?.97:stage==='teen'?.99:1;
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${bodyArchetype(r)}" role="img" aria-label="${esc(r?.name||'SPACE CITY 居民')}" style="--sc-doll-tilt:0deg;--sc-body-scale:${bodyWidth};--sc-body-scale-y:${height}">${layers.join('')}</span>`;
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
  function clearCache(){}
  function diagnostics(r){return {format:'hand-illustrated-layered-vector-chibi-svg',usesCharacterPng:false,usesCanvasPng:false,usesGeometricAssembly:false,usesPixelRendering:false,version:VERSION,bodyArchetype:bodyArchetype(r),ageStage:ageStage(r?.age),gender:isMale(r)?'male':'female',layers:['hair-back','body','face','clothing','shoes','hair-front','accessories']};}
  window.LRSpaceCityAvatarArt={version:VERSION,render,renderFrame:r=>makeFrame(r),thumbnail,defaultColor,clearCache,ageStage,bodyArchetype,diagnostics};
})();
