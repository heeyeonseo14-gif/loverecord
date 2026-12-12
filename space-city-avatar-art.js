/* LOVE RECORD · SPACE CITY · CHIBI ART ATELIER 4.0
 * Original layered vector artwork. Every garment, hair part and accessory is an
 * independently rendered SVG path layer; no flattened character images, no pixel art.
 */
(()=>{
  'use strict';
  const VERSION=40;
  if(window.LRSpaceCityAvatarArt?.version===VERSION)return;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valid=v=>/^#[0-9a-f]{6}$/i.test(String(v||''));
  const safe=(v,f)=>valid(v)?v:f;
  const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const tint=(h,n)=>'#'+rgb(safe(h,'#c6a9d7')).map(v=>clamp(v+n,0,255).toString(16).padStart(2,'0')).join('');
  const uri=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
  const INK='#3c3042',INK_SOFT='#66536c';
  const PALETTE={
    'top-tee':'#f0dce9','top-shirt':'#f3e8df','top-knit':'#d7c0e4','top-hoodie':'#bfa5db','top-cardigan':'#dfc6d7','top-sweater':'#c9b8d7','top-blouse':'#f0cbd2','top-turtleneck':'#a99abb','top-offshoulder':'#e7b9ce','top-sailor':'#e8edf2','top-polo':'#abc9ba','top-vest':'#e5d2ae','top-camisole':'#e9bdce','top-lace':'#f0e0ec','top-crop':'#cbb0df','top-sports':'#a5cbd3','top-sweatshirt':'#b8adc9','top-denim':'#91a9c7','top-wrap':'#d8a9bb','top-tweed':'#c2a98e','top-puff':'#edc7c7','top-varsity':'#8299b8','top-overshirt':'#a6b49d','top-halfzip':'#c3b395',
    'bottom-pants':'#73809a','bottom-jeans':'#829fc0','bottom-wide':'#9b879f','bottom-cargo':'#8b9b80','bottom-pleated':'#d7b7d0','bottom-shorts':'#d8c1a8','bottom-skirt':'#d9b2c9','bottom-leggings':'#5f5a6c','bottom-culottes':'#d8cbbb','bottom-flare':'#7890b0','bottom-tailored':'#6d7189','bottom-long-skirt':'#b9a0cd','bottom-micro':'#e3bacb','bottom-jogger':'#92a9bf','bottom-tiered-skirt':'#d1a5b7','bottom-pleated-trousers':'#818ba0','bottom-ribbon-shorts':'#e8c0c4',
    'dress-simple':'#eadbcc','dress-knit':'#b5a1c9','dress-shirt':'#e8e4de','dress-floral':'#e1b7c8','dress-summer':'#e9c3bf','dress-pinafore':'#8295b2','dress-party':'#c5a4d4','dress-long':'#a899bd','dress-satin':'#d9aebe','dress-collar':'#e8d8b8','dress-knitmaxi':'#a99ab6','dress-ribbon':'#e8b3c3','dress-corset':'#c59aaa',
    'outer-jacket':'#78839a','outer-coat':'#a77f77','outer-trench':'#d9c99e','outer-cardigan':'#c6add2','outer-denim':'#8ba3c3','outer-puffer':'#a9a7bc','outer-blazer':'#777185','outer-fleece':'#e9ded0','outer-varsity':'#8098b5','outer-leather':'#5f535c','outer-hooded':'#a99cc2',
    'shoes-sneaker':'#eeeaf2','shoes-canvas':'#f0e6dc','shoes-boots':'#78615b','shoes-sandal':'#c49b8e','shoes-loafer':'#827184','shoes-maryjane':'#a77d97','shoes-heels':'#c694a6','shoes-leather':'#65565b','shoes-platform':'#958499',
    'acc-star':'#efd080','acc-hat':'#d7c39d','acc-beret':'#cba9bd','acc-bag':'#aa8877','acc-purse':'#e5d2bf','acc-backpack':'#8796aa','acc-necklace':'#d9bc7d','acc-scarf':'#d0a9bd','acc-ribbon':'#e59eb5','acc-flower':'#f4ddd4','acc-earrings':'#e1c47c','acc-glasses':'#716678','acc-watch':'#b08e7e','acc-bowtie':'#d2a8bd',
    'sleep-set':'#d9c6e0'
  };
  const colorFor=(o,slot,id)=>safe(o?.customColors?.[slot]||PALETTE[id]||o?.[{top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot]]||'',({top:'#d5bfdf',bottom:'#8290a8',dress:'#eadbcc',outer:'#c6add2',shoes:'#eeeaf2',accessory:'#d9bc7d',sleep:'#d9c6e0'}[slot]||'#d5bfdf'));
  const skinFor=o=>safe(o?.skin,'#f4d4c2');
  const hairFor=o=>safe(o?.hairColor,'#594b61');
  const male=r=>{const g=String(r?.gender||'');return /男/.test(g)||/^(male|man|boy|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine')};
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  const bodyArchetype=r=>ageStage(r?.age)+'-'+(male(r)?'male':'female');
  const defs=`<defs>
    <linearGradient id="skin" x1=".15" y1="0" x2=".8" y2="1"><stop stop-color="var(--skin-hi,#fff0e3)"/><stop offset=".58" stop-color="var(--skin,#f4d4c2)"/><stop offset="1" stop-color="var(--skin-low,#dcae9e)"/></linearGradient>
    <linearGradient id="hair" x1=".2" y1="0" x2=".82" y2="1"><stop stop-color="var(--hair-hi,#b4a2c2)"/><stop offset=".42" stop-color="var(--hair,#594b61)"/><stop offset="1" stop-color="var(--hair-low,#302a38)"/></linearGradient>
    <linearGradient id="cloth" x1=".12" y1="0" x2=".85" y2="1"><stop stop-color="var(--cloth-hi,#fff5fb)"/><stop offset=".52" stop-color="var(--cloth,#d5bfdf)"/><stop offset="1" stop-color="var(--cloth-low,#9b83ae)"/></linearGradient>
    <linearGradient id="shoe" x1="0" y1="0" x2=".1" y2="1"><stop stop-color="var(--shoe-hi,#fff)"/><stop offset=".72" stop-color="var(--shoe,#eeeaf2)"/><stop offset="1" stop-color="var(--shoe-low,#aaa0b2)"/></linearGradient>
    <radialGradient id="iris" cx=".35" cy=".25" r=".8"><stop stop-color="var(--eye-hi,#b8a3d5)"/><stop offset=".55" stop-color="var(--eye,#77618f)"/><stop offset="1" stop-color="var(--eye-low,#44364f)"/></radialGradient>
    <linearGradient id="blush" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f39ca8" stop-opacity=".2"/><stop offset="1" stop-color="#ef8b9a" stop-opacity=".52"/></linearGradient>
  </defs>`;
  const path=(d,fill='none',stroke=INK,sw=3,extra='')=>`<path d="${d}" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`:''}${extra?` ${extra}`:''}/>`;
  const line=(d,stroke=INK_SOFT,sw=1.8,extra='')=>path(d,'none',stroke,sw,extra);
  const svg=(content,vars='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="300" viewBox="0 0 220 300" preserveAspectRatio="xMidYMid meet" style="${vars}">${defs}${content}</svg>`;
  const image=(klass,content,r,slot,id)=>`<img class="sc-avatar-layer ${klass}" src="${uri(svg(content,variables(r,slot,id)))}" alt="${esc(klass.replace('sc-avatar-',''))}" draggable="false" decoding="async">`;
  function variables(r,slot,id){const o=r?.outfit||{},c=colorFor(o,slot,id),sk=skinFor(o),h=hairFor(o),e=safe(o.eyeColor,'#77618f');return `--cloth:${c};--cloth-hi:${tint(c,34)};--cloth-low:${tint(c,-34)};--skin:${sk};--skin-hi:${tint(sk,22)};--skin-low:${tint(sk,-30)};--hair:${h};--hair-hi:${tint(h,48)};--hair-low:${tint(h,-36)};--shoe:${c};--shoe-hi:${tint(c,40)};--shoe-low:${tint(c,-42)};--eye:${e};--eye-hi:${tint(e,50)};--eye-low:${tint(e,-38)}`;}

  function hairBack(r){
    const id=String(r?.outfit?.hair||'hair-wave').replace(/^hair-/,'').toLowerCase();let s='';
    const long=/long|wave|curl|layer|middle|curtain|hime|ponytail|twin|braid|halfup|fishtail|wolf|mullet|french/.test(id);
    const veryLong=/long|wave|curl|layer|middle|curtain|hime|fishtail|french/.test(id);
    if(long){
      s+=path('M48 91 C35 62 42 29 69 16 C93 1 133 9 157 30 C178 49 180 80 166 111 C158 135 167 158 177 181 C181 200 169 214 153 202 C142 192 144 169 145 150 C132 175 122 192 108 195 C91 190 88 169 93 151 C80 176 66 192 52 187 C35 178 40 155 48 137 C35 123 37 105 48 91Z','url(#hair)',INK,4);
      s+=line('M57 104 C52 132 55 164 64 177 M163 100 C170 133 166 169 157 190',tint(hairFor(r?.outfit),42),2.4);
      if(/wave|curl|french/.test(id)){
        s+=path('M48 144 C29 151 35 184 49 194 C62 192 67 181 62 169 C58 159 60 151 68 145Z M169 142 C190 151 185 184 170 195 C157 191 153 180 158 168 C162 158 159 150 151 145Z','url(#hair)',INK,3);
        s+=line('M44 165 Q44 182 56 187 M174 164 Q175 182 163 188',tint(hairFor(r?.outfit),45),2);
      }
    }else{
      s+=path('M48 91 C35 62 42 29 69 16 C93 1 133 9 157 30 C178 49 180 80 166 111 C160 130 148 142 134 141 L83 142 C64 139 51 125 48 109Z','url(#hair)',INK,4);
      if(/bob|airy|korean|hime|shortlayer/.test(id)){
        s+=path('M48 86 C37 103 39 135 54 153 C65 164 76 156 77 145 L73 102Z M164 83 C179 102 179 136 164 153 C153 164 142 156 141 145 L145 102Z','url(#hair)',INK,3.4);
        s+=line('M53 111 Q50 137 63 151 M159 110 Q166 137 153 151',tint(hairFor(r?.outfit),42),2);
      }else if(/two-block|undercut|crew|buzz/.test(id)){
        s+=path('M48 80 Q40 104 49 125 Q60 139 68 127 L66 87Z M166 80 Q176 104 167 125 Q156 139 148 127 L150 87Z','url(#hair)',INK,3.1);
      }
    }
    if(/ponytail|tie/.test(id)){
      s+=path('M149 39 C177 25 194 48 184 77 C179 98 190 119 181 140 C174 153 161 149 158 135 C166 111 157 86 149 68Z','url(#hair)',INK,3.6);
      s+=line('M163 55 Q180 78 173 124',tint(hairFor(r?.outfit),45),2.2);
      s+=path('M143 43 Q156 31 167 43 Q166 55 154 57Z','#e7c57f',INK,1.7);
    }
    if(/twin/.test(id)){
      s+=path('M54 39 C28 18 12 39 23 64 C31 81 48 82 61 64Z M166 39 C192 18 208 39 197 64 C189 81 172 82 159 64Z','url(#hair)',INK,3.5);
      s+=line('M29 42 Q31 64 48 70 M191 42 Q189 64 172 70',tint(hairFor(r?.outfit),42),2);
    }
    if(/bun|halfup/.test(id)){
      s+=path('M85 24 C77 5 95 -5 113 2 C132 9 134 27 120 38 C104 46 89 38 85 24Z','url(#hair)',INK,3.5);
      s+=line('M92 13 Q109 1 124 15',tint(hairFor(r?.outfit),40),2.2);
    }
    if(/braid|fishtail/.test(id)){
      s+=path('M165 91 C184 107 180 120 168 133 C184 145 176 159 163 169 C178 181 165 195 151 190 C140 184 148 172 158 166 C143 155 151 142 164 132 C151 120 154 105 165 91Z','url(#hair)',INK,3.1);
      s+=line('M164 105 L174 120 L161 135 L173 151 L157 169',tint(hairFor(r?.outfit),45),2.3);
    }
    return s;
  }

  function bodyLayer(r){
    const o=r?.outfit||{},sk=skinFor(o),isM=male(r),bw=clamp(Number(o.bodyWidth)||1,.82,1.2),aw=clamp(Number(o.armWidth)||1,.82,1.2),stage=ageStage(r?.age);
    let s='';
    // neck and shoulders are rounded, short and softly connected to the head.
    s+=path('M94 143 C99 151 121 151 126 143 L128 166 C121 174 99 174 92 166Z','url(#skin)',INK,3.1);
    // arms: tapered sleeves remain independent clothing layers; skin peeks at the hands.
    s+=path('M75 161 C61 161 55 171 53 185 C50 199 48 211 55 218 C61 223 71 218 73 210 L83 179Z','url(#skin)',INK,3.2);
    s+=path('M145 161 C159 161 165 171 167 185 C170 199 172 211 165 218 C159 223 149 218 147 210 L137 179Z','url(#skin)',INK,3.2);
    s+=path('M55 207 C46 207 43 219 51 225 C58 231 71 227 72 218 C72 211 64 207 55 207Z M165 207 C174 207 177 219 169 225 C162 231 149 227 148 218 C148 211 156 207 165 207Z','url(#skin)',INK,2.7);
    s+=line('M53 216 Q55 219 54 222 M59 216 Q61 220 60 224 M65 215 Q67 219 66 222 M167 216 Q165 219 166 222 M161 216 Q159 220 160 224 M155 215 Q153 219 154 222',tint(sk,-22),1.05);
    // compact legs, with a natural gap and rounded calves.
    s+=path('M84 207 C91 211 101 212 108 207 L108 257 C103 265 88 265 82 257Z M112 207 C119 212 129 211 136 207 L138 257 C132 265 117 265 112 257Z','url(#skin)',INK,3.1);
    s+=line('M91 222 Q88 239 91 253 M127 222 Q130 239 127 253',tint(sk,-24),1.6);
    if(stage==='child')s+=line('M96 155 Q110 160 124 155',tint(sk,28),1.3);
    const scaleX=clamp(bw*(isM?1.04:1),.84,1.2),scaleY=clamp(Number(o.bodyHeight)||1,.88,1.13);
    return `<g transform="translate(110 0) scale(${scaleX},${scaleY}) translate(-110 0)">${s}</g>`;
  }

  function faceLayer(r){
    const o=r?.outfit||{},sk=skinFor(o),hair=hairFor(o),isM=male(r),eye=safe(o.eyeColor,isM?'#6b5964':'#77618f');
    const fw=clamp(Number(o.faceWidth)||1,.88,1.16),jaw=clamp(Number(o.jawWidth)||1,.86,1.16),chin=clamp(Number(o.chinLength)||1,.86,1.16),cheek=clamp(Number(o.cheekFullness)||1,.86,1.18);
    const eyeSize=clamp(Number(o.eyeSize)||1.04,.78,1.3),spacing=clamp(Number(o.eyeSpacing)||1,.84,1.2),eyeHeight=clamp(Number(o.eyeHeight)||0,-8,8),tilt=clamp(Number(o.eyeTilt)||0,-8,8);
    const eyeShape=String(o.eyeShape||(isM?'almond':'round')),eyeRound=clamp(Number(o.eyeRoundness)||1,.68,1.42),browShape=String(o.browShape||'soft'),browAngle=clamp(Number(o.browAngle)||0,-10,10),browHeight=clamp(Number(o.browHeight)||0,-16,16),browThickness=clamp(Number(o.browThickness)||1,.55,1.65);
    const noseWidth=clamp(Number(o.noseWidth)||1,.65,1.5),noseLength=clamp(Number(o.noseLength)||1,.68,1.42),noseBridge=clamp(Number(o.noseBridge)||1,.7,1.3),lipFullness=clamp(Number(o.lipFullness)||1,.65,1.55),noseStyle=String(o.noseStyle||'soft'),mouthStyle=String(o.mouthStyle||'natural');
    const faceShape=String(o.faceShape||(isM?'soft-square':'round')),jawExtra=(jaw-1)*8,cheekExtra=(cheek-1)*6,chinExtra=(chin-1)*6;
    let s=`<g transform="translate(110 0) scale(${fw*1.10},1) translate(-110 0)">`;
    let face='M54 69 C57 39 80 25 110 25 C140 25 163 42 166 72 C169 98 159 131 145 147 C135 159 123 165 110 165 C97 165 85 159 75 147 C61 131 51 98 54 69Z';
    if(faceShape==='heart')face='M54 67 C58 38 82 25 104 31 Q110 35 116 31 C139 25 162 39 166 68 C169 99 151 133 110 166 C69 133 51 99 54 67Z';
    if(faceShape==='soft-square')face=`M57 65 Q65 28 110 27 Q155 28 163 65 L159 116 Q151 151 ${110+jawExtra} ${165+chinExtra} Q${69-jawExtra} 151 61 116Z`;
    if(faceShape==='oval')face=`M55 67 C59 37 82 24 110 25 C138 24 161 39 165 68 C167 106 151 147 110 ${165+chinExtra} C69 147 53 106 55 67Z`;
    if(faceShape==='round')face=`M53 73 C55 40 80 24 110 25 C140 24 165 40 167 73 C169 108 153 144 130 157 C118 164 102 164 90 157 C67 144 51 108 53 73Z`;
    s+=path(face,'url(#skin)',INK,3.3);
    // Gentle jaw shadow and warm blush; no sticker-like circles.
    s+=path('M65 116 C72 138 89 153 110 157 C131 153 148 138 155 116 C151 142 134 159 110 162 C86 159 69 142 65 116Z',tint(sk,-12),'none',0,'opacity=".12"');
    s+=path(`M60 ${113-cheekExtra} C66 ${105-cheekExtra} 80 ${106-cheekExtra} 86 114 C87 123 77 130 67 126 C60 123 57 118 60 ${113-cheekExtra}Z`,'url(#blush)','none',0,isM?'opacity=".28"':'');
    s+=path(`M134 ${114-cheekExtra} C140 ${106-cheekExtra} 154 ${105-cheekExtra} 160 113 C163 118 160 123 153 126 C143 130 133 123 134 ${114-cheekExtra}Z`,'url(#blush)','none',0,isM?'opacity=".28"':'');
    // Ears sit partially under the hair silhouette.
    s+=path('M56 86 C42 78 39 93 45 106 C49 114 56 113 62 105Z M164 86 C178 78 181 93 175 106 C171 114 164 113 158 105Z','url(#skin)',INK,2.7);
    s+=line('M51 94 Q55 91 57 100 M169 94 Q165 91 163 100',tint(sk,-24),1.3);
    const cy=clamp(96-eyeHeight/3,88,105),gap=(spacing-1)*7,scale=eyeSize*(isM?.84:1);
    const makeEye=(cx,shift=0)=>{
      const y=cy+shift,dx=17.6*scale,dy=19.5*scale;
      const shapeY=(eyeShape==='narrow'?.73:eyeShape==='almond'?.86:eyeShape==='down'?.96:1.08)*eyeRound*(isM?.96:1);
      const rotate=clamp(tilt*(cx<110?-1:1)*.32,-4,4);
      let e=`<g transform="translate(${cx} ${y}) rotate(${rotate}) scale(1 ${shapeY}) translate(${-cx} ${-y})">`;
      // soft almond-round sclera, with a confident upper lash rather than glasses-like rings.
      e+=path(`M${cx-dx} ${y+2} C${cx-dx+1} ${y-10} ${cx-8} ${y-18} ${cx+1} ${y-18} C${cx+12} ${y-18} ${cx+dx} ${y-10} ${cx+dx} ${y+2} C${cx+dx-3} ${y+14} ${cx+8} ${y+dy} ${cx} ${y+dy} C${cx-10} ${y+dy} ${cx-dx+2} ${y+13} ${cx-dx} ${y+2}Z`,'#fffaf8','none',0);
      e+=path(`M${cx-12} ${y-5} C${cx-10} ${y-15} ${cx-2} ${y-17} ${cx+5} ${y-12} C${cx+13} ${y-7} ${cx+13} ${y+7} ${cx+8} ${y+15} C${cx+3} ${y+22} ${cx-8} ${y+18} ${cx-12} ${y+8} C${cx-15} ${y+1} ${cx-15} ${y-1} ${cx-12} ${y-5}Z`,'url(#iris)','#59445f',.65);
      e+=path(`M${cx-5} ${y-1} C${cx-1} ${y-8} ${cx+5} ${y-5} ${cx+6} ${y+3} C${cx+7} ${y+11} ${cx+3} ${y+16} ${cx} ${y+14} C${cx-5} ${y+12} ${cx-8} ${y+6} ${cx-5} ${y-1}Z`,tint(eye,-32),'none',0);
      e+=path(`M${cx-8} ${y-10} C${cx-4} ${y-16} ${cx+3} ${y-14} ${cx+3} ${y-7} C${cx} ${y-3} ${cx-5} ${y-4} ${cx-8} ${y-10}Z`,'#fffdfd','none',0);
      e+=path(`M${cx+7} ${y+6} C${cx+10} ${y+2} ${cx+13} ${y+6} ${cx+11} ${y+10} C${cx+8} ${y+13} ${cx+5} ${y+10} ${cx+7} ${y+6}Z`,'#fffdfd','none',0);
      // tiny four-point sparkle, kept restrained to retain a gentle expression.
      e+=path(`M${cx+1} ${y+1} L${cx+3} ${y+5} L${cx+7} ${y+7} L${cx+3} ${y+9} L${cx+1} ${y+13} L${cx-1} ${y+9} L${cx-5} ${y+7} L${cx-1} ${y+5}Z`,'#fff0bc','none',0,'opacity=".92"');
      e+=line(`M${cx-dx-1} ${y+1} C${cx-12} ${y-17} ${cx+9} ${y-22} ${cx+dx+2} ${y-3}`,INK,isM?2.55:3.15);
      e+=line(`M${cx+dx-1} ${y-4} L${cx+dx+5} ${y-8}`,INK,isM?1.45:2.1);
      e+=line(`M${cx-8} ${y+dy+2} Q${cx} ${y+dy+4} ${cx+8} ${y+dy+1}`,tint(sk,-24),1.1);
      return e+'</g>';
    };
    const left=82-gap,right=138+gap;
    // Brows remain separate adjustable features.
    const by=cy-28+browHeight,curve=browShape==='straight'?0:browShape==='arched'?-6:-3;
    s+=line(`M${left-14} ${by+browAngle/3} Q${left} ${by+curve} ${left+13} ${by-browAngle/3}`,tint(hairFor(o),-10), (isM?2.7:2.25)*browThickness);
    s+=line(`M${right-13} ${by-browAngle/3} Q${right} ${by+curve} ${right+14} ${by+browAngle/3}`,tint(hairFor(o),-10), (isM?2.7:2.25)*browThickness);
    s+=makeEye(left,0)+makeEye(right,tilt/3);
    // delicate nose and a small curved smile; no heart-shaped mouth.
    const noseW=(noseStyle==='tiny'?1.25:2.0)*noseWidth,noseY=125+(noseLength-1)*5,noseDrop=(noseBridge-1)*2;
    s+=path(`M${110-noseW} ${noseY} Q110 ${noseY+1.5+noseDrop} ${110+noseW} ${noseY}`,'none',tint(sk,-38),noseStyle==='straight'?1.25:1.05);
    const mw=clamp(Number(o.mouthWidth)||1,.7,1.3)*4.2*lipFullness;
    if(mouthStyle==='full')s+=path(`M${110-mw} 140 Q110 146 ${110+mw} 140 Q110 148 ${110-mw} 140Z`,'#bd7183','none',0);
    else s+=line(`M${110-mw} 140 Q110 ${isM?143:144} ${110+mw} 140`,isM?'#985f69':'#985b69',isM?1.8:2.0);
    if(o.freckles===true)s+=path('M73 125 Q76 122 78 126 Q77 129 74 129Z M83 127 Q86 124 88 128 Q87 131 84 131Z M132 127 Q135 124 137 128 Q136 131 133 131Z M142 125 Q145 122 147 126 Q146 129 143 129Z','#ad7c76','none',0);
    if(r?.expression==='happy')s+=path('M101 137 Q110 132 119 137 Q114 152 110 151 Q105 151 101 137Z','#a85f70','none',0);
    if(r?.expression==='sad')s+=line('M69 69 Q78 64 85 69 M135 69 Q142 64 151 69',INK,2.1);
    s+='</g>';
    return s;
  }

  function hairFront(r){
    const o=r?.outfit||{},id=String(o.hair||'hair-wave').replace(/^hair-/,'').toLowerCase(),h=hairFor(o),bright=tint(h,46);let s='';
    const maleStyle=/two-block|comma|parted|textured|crew|buzz|undercut|slick|fringe|permshort|short|mullet/.test(id);
    // Each fringe has a distinct outer contour and strand flow.
    if(/comma/.test(id)){
      s+=path('M48 86 C43 48 63 15 99 10 C132 4 166 29 170 66 C160 60 151 54 144 46 C150 69 139 88 122 96 C126 75 120 59 110 50 C103 75 88 91 70 96 C73 79 69 67 62 61 C59 74 54 82 48 86Z','url(#hair)',INK,4);
      s+=path('M108 17 C128 13 150 28 149 49 C147 66 133 73 120 76 C137 53 128 34 108 17Z','url(#hair)',INK,2.4);
    }else if(/two-block/.test(id)){
      s+=path('M48 88 C43 52 61 18 96 11 C128 4 162 25 170 63 C160 55 150 51 141 49 C143 68 132 82 115 91 C120 72 113 57 105 50 C98 72 82 87 65 91 C68 78 65 66 59 61 C57 75 53 83 48 88Z','url(#hair)',INK,4);
      s+=line('M65 42 Q83 22 105 21 M115 26 Q140 30 153 49 M75 52 Q86 37 94 35',bright,2.5);
    }else if(/parted|sidepart|slick/.test(id)){
      s+=path('M48 86 C45 51 68 17 102 12 C134 8 162 28 170 60 C155 51 139 46 124 48 C114 62 100 76 80 85 C83 68 77 58 68 53 C63 68 56 79 48 86Z','url(#hair)',INK,4);
      s+=line('M68 43 C90 22 117 18 143 31 M79 55 Q99 39 111 36',bright,2.5);
    }else if(/crew|buzz|undercut/.test(id)){
      s+=path('M48 86 C45 53 68 19 104 13 C139 9 164 33 169 67 C151 48 127 42 106 46 C85 50 69 70 48 86Z','url(#hair)',INK,4);
      s+=line('M66 50 Q93 22 124 27 M115 25 Q140 30 154 47',bright,2.1);
    }else if(/fringe|textured|permshort|mullet|wolf|messy/.test(id)){
      s+=path('M48 88 C42 52 63 18 100 11 C135 5 166 30 171 68 C158 58 151 55 144 51 C145 71 131 88 115 94 C122 73 113 61 105 54 C97 77 81 91 63 96 C68 78 61 67 56 62 C55 76 52 84 48 88Z','url(#hair)',INK,4);
      s+=line('M66 42 Q83 24 102 21 M111 24 Q139 29 154 50 M80 54 Q91 42 96 37',bright,2.5);
      if(/textured|permshort|messy/.test(id))s+=line('M57 66 Q66 49 76 44 M89 69 Q98 51 110 45 M122 67 Q132 49 142 45',bright,2);
    }else if(/hime/.test(id)){
      s+=path('M47 86 C43 49 64 15 101 10 C139 7 166 33 171 69 C155 54 146 48 136 45 C137 70 126 83 112 89 C115 73 107 61 101 54 C91 76 78 89 60 92Z','url(#hair)',INK,4);
      s+=line('M66 39 Q86 20 108 20 M121 23 Q148 32 157 53',bright,2.4);
    }else if(/airy|air$|bob|korean|shortlayer|pixie/.test(id)){
      s+=path('M48 88 C43 48 64 15 102 10 C139 7 166 34 171 69 C160 59 151 53 143 48 C146 68 136 86 119 94 C123 75 114 60 106 52 C98 73 83 89 65 94 C68 76 63 65 56 59 C55 74 52 82 48 88Z','url(#hair)',INK,4);
      s+=line('M66 39 Q87 20 107 20 M119 24 Q146 32 158 53',bright,2.4);
      if(/airy|air$/.test(id))s+=path('M63 82 C71 66 80 54 88 49 C93 69 84 88 71 97Z M100 79 C111 62 118 56 124 51 C129 71 119 89 108 97Z','url(#hair)',INK,2.4);
    }else if(/wave|curl|long|layer|middle|curtain|braid|ponytail|halfup/.test(id)){
      s+=path('M48 88 C43 48 64 15 102 10 C139 7 166 34 171 69 C158 56 149 51 140 46 C144 70 133 89 116 96 C120 75 110 61 103 52 C94 76 80 91 62 96 C68 76 61 63 55 58 C54 73 51 82 48 88Z','url(#hair)',INK,4);
      s+=line('M66 39 Q87 20 107 20 M119 24 Q146 32 158 53 M78 56 Q89 42 97 38',bright,2.4);
      if(/curtain|middle/.test(id))s+=path('M106 16 C120 34 119 61 108 82 C103 68 99 48 100 29Z','url(#hair)',INK,2.4);
    }else{
      s+=path('M48 88 C44 51 66 17 103 11 C140 7 166 34 171 69 C157 56 147 51 139 47 C142 69 132 88 115 95 C119 74 111 59 103 51 C94 74 79 90 62 95 C67 77 61 65 55 59 C54 74 51 82 48 88Z','url(#hair)',INK,4);
      s+=line('M67 39 Q87 21 108 20 M120 24 Q146 32 158 53',bright,2.4);
    }
    // Fine separated strands and soft reflected highlights give hair volume, not a helmet cap.
    s+=line('M58 64 Q66 42 82 31 M89 30 Q101 23 112 24 M134 30 Q151 40 158 58',tint(h,58),2.1,'opacity=".78"');
    s+=line('M68 76 Q77 61 84 55 M119 73 Q132 60 138 52',tint(h,-22),1.25,'opacity=".62"');
    if(/twin|ponytail|bun|halfup/.test(id))s+=path('M146 31 Q154 19 163 26 Q164 36 154 41Z','#e8c77e',INK,1.6);
    return s;
  }

  function topLayer(r,id){
    const c=colorFor(r?.outfit||{},'top',id),hi=tint(c,42),mid=tint(c,15),lo=tint(c,-34);let s='';
    const sleeveL='M78 160 C67 156 59 161 55 174 C52 185 57 194 68 192 L83 177Z',sleeveR='M142 160 C153 156 161 161 165 174 C168 185 163 194 152 192 L137 177Z';
    const torso='M79 157 C92 151 128 151 141 157 C148 170 147 198 143 216 C124 223 96 223 77 216 C73 197 72 171 79 157Z';
    const rib=(y)=>line(`M81 ${y} Q110 ${y+5} 139 ${y}`,lo,1.7);
    const sleeves=(fill='url(#cloth)')=>path(sleeveL,fill,INK,3.1)+path(sleeveR,fill,INK,3.1);
    const body=(fill='url(#cloth)')=>path(torso,fill,INK,3.3);
    const cuffs=()=>line('M58 184 Q65 190 72 185 M148 185 Q155 190 162 184',lo,2);
    if(/hoodie/.test(id)){
      s+=path('M91 159 C84 143 94 132 110 132 C126 132 136 143 129 159 L124 168 L96 168Z',lo,INK,3);
      s+=sleeves()+body()+path('M78 205 Q110 214 142 205 L142 216 Q110 225 78 216Z',lo,INK,1.8);
      s+=path('M88 184 C96 178 124 178 132 184 L136 202 Q110 210 84 202Z',mid,INK,1.9);
      s+=line('M101 160 Q96 175 99 182 M119 160 Q124 175 121 182',lo,1.9);
      s+=path('M98 162 L103 181 M122 162 L117 181','none',hi,1.5)+path('M92 185 Q110 191 128 185','none',hi,1.25);
      s+=path('M105 188 Q110 185 115 188 L115 193 Q110 196 105 193Z','#eedcc3',lo,1);
      s+=line('M80 211 Q110 218 140 211',hi,1.3);
    }else if(/knit/.test(id)){
      s+=sleeves()+body();
      s+=path('M94 157 Q110 167 126 157 L122 176 Q110 184 98 176Z',lo,INK,1.5);
      // Cable-knit columns and ribbed cuffs are drawn as textile detail, not a flat print.
      s+=line('M89 180 C83 187 96 191 90 198 C84 205 98 209 92 216 M101 179 C95 187 108 191 102 198 C96 205 109 209 104 216 M116 179 C122 187 109 191 116 198 C122 205 109 209 116 216 M130 180 C136 187 123 192 130 198 C136 205 123 209 128 216',hi,1.8);
      s+=line('M80 211 Q110 219 140 211 M58 184 Q65 190 72 185 M148 185 Q155 190 162 184',lo,2.1);
      s+=line('M83 183 Q88 187 92 183 M128 183 Q132 187 137 183',tint(c,55),1.1);
    }else if(/sweater/.test(id)){
      s+=path('M77 159 C63 153 53 164 55 184 L62 198 Q72 202 82 190Z M143 159 C157 153 167 164 165 184 L158 198 Q148 202 138 190Z','url(#cloth)',INK,3.4);
      s+=path('M80 157 Q110 148 140 157 L145 214 Q110 226 75 214Z','url(#cloth)',INK,3.4);
      s+=path('M96 153 Q110 160 124 153 L123 168 Q110 176 97 168Z',lo,INK,2);
      s+=line('M84 178 Q110 188 136 178 M81 190 Q110 201 139 190 M80 203 Q110 214 140 203',hi,1.6);
      s+=line('M58 187 Q67 194 76 188 M144 188 Q153 194 162 187 M78 212 Q110 223 142 212',lo,2.2);
      s+=line('M91 180 Q87 190 91 199 M129 180 Q133 190 129 199',tint(c,-12),1.05);
    }else if(/varsity/.test(id)){
      s+=path('M78 160 C64 153 54 164 55 184 L64 199 L84 180Z M142 160 C156 153 166 164 165 184 L156 199 L136 180Z','url(#cloth)',INK,3.2)+path('M80 157 Q110 150 140 157 L145 216 Q110 225 75 216Z','url(#cloth)',INK,3.3);
      s+=path('M95 158 L110 176 L125 158 L120 193 L110 202 L100 193Z','#fff7ed',INK,1.7);
      s+=line('M110 176 L110 218',lo,2.2)+line('M79 204 Q110 215 141 204',hi,2);
      s+=path('M82 178 Q92 173 99 180 L98 195 L82 195Z',hi,lo,1.4)+path('M121 180 Q130 173 138 178 L138 195 L122 195Z',lo,hi,1.4);
      s+=line('M58 184 Q66 190 73 185 M147 185 Q154 190 162 184',hi,2.5)+line('M80 211 Q110 221 140 211',lo,2.2);
      s+=path('M126 164 Q135 158 140 168 L135 181 L125 178Z','#f5e3cf',INK,1.2);
    }else if(/crop/.test(id)){
      s+=sleeves()+path('M79 157 Q110 151 141 157 L142 195 Q110 203 78 195Z','url(#cloth)',INK,3.2);
      s+=path('M94 157 Q110 165 126 157 L121 175 L110 181 L99 175Z',hi,INK,1.6);
      s+=line('M79 193 Q110 201 141 193',lo,2.5)+line('M84 186 Q110 192 136 186',hi,1.2);
      s+=path('M99 199 Q110 204 121 199', 'none',tint(c,-25),1.0);
    }else if(/shirt/.test(id)||/overshirt/.test(id)){
      s+=sleeves()+body();
      s+=path('M94 157 L110 171 L126 157 L120 184 L110 191 L100 184Z','#fff8f0',tint(c,-24),2);
      s+=path('M109 170 L112 170 L113 216 L109 216Z',lo,'none',0);
      s+=path('M82 180 Q91 175 98 181 L97 194 L82 194Z',mid,tint(c,-20),1.3)+path('M122 181 Q130 175 138 180 L138 194 L123 194Z',hi,tint(c,-20),1.3);
      [180,190,200,209].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#fff3dc',lo,.7));
      s+=line('M82 211 Q110 218 138 211',hi,1.5)+cuffs();
      if(/overshirt/.test(id))s+=line('M86 164 L86 210 M134 164 L134 210',tint(c,-26),1.3);
    }else if(/cardigan/.test(id)){
      s+=sleeves()+body();
      s+=path('M80 158 L108 176 L98 215 L80 218 L76 166Z',hi,INK,1.8)+path('M140 158 L112 176 L122 215 L140 218 L144 166Z',lo,INK,1.8);
      s+=path('M101 171 L110 180 L119 171 L114 190 L110 197 L106 190Z','#f8edf2',tint(c,-15),1.2);
      [184,195,206].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#f4dfc3',tint(c,-25),.8));
      s+=rib(213);
    }else if(/blouse|puff|lace/.test(id)){
      s+=path('M80 160 C64 147 55 164 57 179 C58 192 68 197 80 185Z','url(#cloth)',INK,3.1)+path('M140 160 C156 147 165 164 163 179 C162 192 152 197 140 185Z','url(#cloth)',INK,3.1)+body();
      s+=path('M95 158 Q110 167 125 158 L120 175 L110 182 L100 175Z','#fff8f4',tint(c,-20),1.7);
      s+=path('M103 174 Q96 166 93 175 Q95 183 107 181 Q110 189 113 181 Q126 183 127 175 Q123 166 117 174 L110 179Z',hi,tint(c,-18),1.1);
      s+=line('M63 184 Q70 190 77 183 M143 183 Q150 190 157 184',hi,2.1);
      if(/lace/.test(id)){s+=line('M88 188 Q110 196 132 188 M86 197 Q110 205 134 197',tint(c,50),1.1);}
      s+=rib(214);
    }else if(/turtleneck/.test(id)){
      s+=sleeves()+body();
      s+=path('M95 147 Q110 153 125 147 L124 168 Q110 176 96 168Z',lo,INK,2.2);
      s+=line('M97 154 Q110 160 123 154 M97 160 Q110 166 123 160',hi,1.4)+rib(213);
    }else if(/offshoulder/.test(id)){
      s+=path('M76 171 C63 165 58 175 61 188 C64 199 72 198 82 190Z','url(#cloth)',INK,3)+path('M144 171 C157 165 162 175 159 188 C156 199 148 198 138 190Z','url(#cloth)',INK,3)+body();
      s+=path('M82 160 Q110 176 138 160 L135 174 Q110 188 85 174Z',hi,INK,2);
      s+=line('M82 174 Q110 189 138 174',tint(c,-24),1.4)+rib(213);
    }else if(/sailor/.test(id)){
      s+=sleeves()+body();
      s+=path('M79 158 L110 184 L141 158 L132 190 L110 207 L88 190Z','#f7f0e6',INK,2.5);
      s+=line('M84 165 L110 191 L136 165 M91 173 L110 192 L129 173',tint(c,-25),2);
      s+=path('M102 186 Q110 178 118 186 L116 200 L104 200Z','#cb8da7',INK,1.5);
      s+=path('M110 188 Q119 183 119 191 Q115 197 110 195 Q105 197 101 191 Q102 183 110 188Z','#f7d5df',INK,1.2)+rib(214);
    }else if(/polo/.test(id)){
      s+=sleeves()+body();
      s+=path('M95 158 L110 171 L125 158 L120 178 L110 185 L100 178Z','#fff7ee',tint(c,-24),1.7);
      s+=path('M109 171 L112 171 L113 191 L109 191Z',lo,'none',0);
      [179,187].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#fff0d7',lo,.7));rib(213);
    }else if(/vest/.test(id)){
      s+=path('M86 157 C93 152 127 152 134 157 L145 216 Q110 223 75 216Z','url(#cloth)',INK,3.2);
      s+=path('M94 157 L110 178 L126 157 L120 199 L110 207 L100 199Z',lo,INK,2);
      s+=path('M101 181 Q110 176 119 181 L117 194 Q110 199 103 194Z',mid,INK,1.2);
      s+=line('M110 177 L110 217',hi,1.5)+rib(213);
    }else if(/camisole/.test(id)){
      s+=path('M87 157 Q90 150 95 157 L99 170 Q92 176 85 169Z M125 157 Q130 150 133 157 L135 169 Q128 176 121 170Z',hi,INK,2.3);
      s+=path('M84 166 Q110 175 136 166 L140 216 Q110 224 80 216Z','url(#cloth)',INK,3.2);
      s+=line('M84 211 Q110 218 140 211',hi,1.5);
    }else if(/tweed/.test(id)){
      s+=sleeves()+body();
      s+=path('M94 157 L110 172 L126 157 L120 185 L110 193 L100 185Z','#fff7ef',INK,1.8);
      s+=line('M80 177 Q110 184 140 177 M79 190 Q110 197 141 190 M78 207 Q110 214 142 207',hi,1.8);
      [187,197,207].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#d4bc94',INK,.7));
    }else if(/wrap/.test(id)){
      s+=sleeves()+body();
      s+=path('M80 159 Q107 165 139 183 L124 199 L81 174Z',hi,INK,2)+path('M140 159 Q112 170 82 201 L94 217 L142 184Z',lo,INK,2);
      s+=path('M100 194 Q110 187 120 194 L127 201 Q119 212 110 210 Q101 212 93 201Z',mid,INK,1.5);
      s+=line('M92 204 Q110 213 128 204',hi,1.6);
    }else if(/sports/.test(id)){
      s+=sleeves()+body();
      s+=path('M76 165 Q110 177 144 165 L142 181 Q110 193 78 181Z',tint(c,-18),INK,1.6);
      s+=line('M83 171 Q110 182 137 171 M83 180 Q110 191 137 180','#fff8f2',2.2)+rib(213);
    }else if(/sweatshirt/.test(id)){
      s+=path('M76 160 Q64 157 58 170 L56 192 Q65 198 79 188Z M144 160 Q156 157 162 170 L164 192 Q155 198 141 188Z','url(#cloth)',INK,3)+body();
      s+=path('M81 158 Q110 166 139 158 L141 173 Q110 181 79 173Z',hi,INK,1.5);
      s+=path('M96 183 Q110 177 124 183 L124 198 Q110 204 96 198Z',mid,'none',0);
      s+=line('M80 211 Q110 219 140 211',lo,2)+rib(216);
    }else if(/denim/.test(id)){
      s+=sleeves()+body();
      s+=path('M95 157 L110 172 L125 157 L120 188 L110 194 L100 188Z','#edf0f3',tint(c,-30),1.8);
      s+=line('M84 163 L84 211 M136 163 L136 211',lo,1.3);
      s+=path('M83 182 Q92 179 99 183 L98 197 L83 197Z',hi,lo,1.3)+path('M121 183 Q129 179 137 182 L137 197 L122 197Z',hi,lo,1.3);
      [179,190,201].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#f8e2bd',lo,.7));
      s+=rib(214);
    }else if(/halfzip/.test(id)){
      s+=sleeves()+body();
      s+=path('M94 149 Q110 155 126 149 L124 169 Q110 176 96 169Z',lo,INK,2);
      s+=line('M110 169 L110 202',tint(c,-28),2.2)+path('M106 177 L114 177 L114 185 L106 185Z','#e8d3ab',INK,1);
      s+=line('M80 211 Q110 218 140 211',hi,1.5);
    }else{
      s+=sleeves()+body();
      // Basic tee is intentionally clean: neckline, inset shoulder seams and a tiny pocket.
      s+=path('M94 157 Q110 166 126 157', 'none',hi,2.4);
      s+=path('M124 177 Q131 173 137 178 L137 191 L124 191Z','none',hi,1.2);
      s+=path('M80 211 Q110 219 140 211','none',lo,1.4);
    }
    s+=line('M79 161 Q85 167 86 176 M141 161 Q135 167 134 176',hi,1.2,'opacity=".8"');
    s+=line('M83 201 Q110 208 137 201',hi,1.15,'opacity=".72"');
    return s;
  }

  function bottomLayer(r,id){
    const c=colorFor(r?.outfit||{},'bottom',id),hi=tint(c,40),lo=tint(c,-32);let s='';
    if(/skirt|pleated|micro|tiered/.test(id)){
      const long=/long|tiered/.test(id),mini=/micro/.test(id),hem=long?264:mini?239:248;
      s+=path(`M80 210 Q110 219 140 210 C149 223 158 ${hem-8} 160 ${hem-3} Q110 ${hem+9} 60 ${hem-3} C62 ${hem-8} 71 223 80 210Z`,'url(#cloth)',INK,3.1);
      s+=line(`M61 ${hem-6} Q110 ${hem+2} 159 ${hem-6}`,hi,2);
      if(/pleated/.test(id)||/tiered/.test(id)){
        s+=line(`M84 219 Q77 231 74 ${hem-8} M96 221 Q91 233 90 ${hem-7} M110 222 L110 ${hem-7} M124 221 Q129 233 130 ${hem-8} M136 219 Q144 231 147 ${hem-8}`,lo,1.8);
        s+=line(`M88 220 Q84 232 84 ${hem-8} M102 222 Q101 235 102 ${hem-7} M118 222 Q119 235 118 ${hem-7} M132 220 Q137 232 137 ${hem-8}`,hi,1.25);
      }
      if(/tiered/.test(id))s+=line(`M65 ${hem-22} Q110 ${hem-12} 155 ${hem-22} M62 ${hem-13} Q110 ${hem-2} 158 ${hem-13}`,hi,1.8);
      if(/ribbon/.test(id))s+=path('M103 225 Q94 216 91 224 Q94 234 108 231 Q110 240 114 231 Q128 234 129 224 Q125 216 116 225 L110 229Z','#f4d0dc',INK,1.4);
      s+=line('M70 222 Q76 231 73 241 M150 222 Q144 231 147 241',hi,1.1);
    }else if(/shorts/.test(id)){
      s+=path('M80 210 Q110 219 140 210 L146 243 Q130 247 117 242 L110 229 L103 242 Q89 247 74 243Z','url(#cloth)',INK,3.2);
      s+=line('M110 219 L110 231 M80 237 Q91 242 103 237 M117 237 Q131 242 141 237',hi,1.5);
      if(/ribbon/.test(id))s+=path('M102 220 Q94 213 91 220 Q94 228 108 227 Q110 233 114 227 Q128 228 129 220 Q125 213 116 220 L110 224Z','#f4d0dc',INK,1.2);
    }else{
      const wide=/wide|culottes/.test(id),cargo=/cargo/.test(id),flare=/flare/.test(id),jog=/jogger/.test(id),tailor=/tailored|trousers/.test(id);
      const left=wide?'M80 211 Q95 218 108 213 L107 259 Q100 267 85 264 Q77 260 76 250Z':'M81 211 Q94 219 108 213 L107 258 Q103 265 89 264 Q80 261 79 251Z';
      const right=wide?'M112 213 Q126 218 140 211 L144 250 Q143 260 135 264 Q120 267 113 259Z':'M112 213 Q126 219 139 211 L141 251 Q140 261 131 264 Q117 265 113 258Z';
      s+=path(left,'url(#cloth)',INK,3.1)+path(right,'url(#cloth)',INK,3.1);
      s+=line('M89 224 Q94 241 91 257 M131 224 Q126 241 129 257',hi,1.5);
      s+=line('M110 217 L110 241',lo,1.1);
      if(/jeans/.test(id)){
        s+=path('M83 219 Q93 215 103 220 L101 231 Q92 234 83 229Z M117 220 Q127 215 137 219 L137 229 Q128 234 119 231Z','none',hi,1.3);
        s+=line('M86 222 L99 226 M121 226 L134 222',tint(c,55),1);
      }
      if(cargo)s+=path('M80 235 Q92 232 101 237 L100 251 Q90 255 80 250Z M120 237 Q130 232 140 235 L141 250 Q131 255 120 251Z',lo,INK,1.5)+line('M84 240 Q91 244 97 240 M124 240 Q131 244 137 240',hi,1.1);
      if(flare)s+=path('M80 247 Q94 250 107 246 L107 265 Q91 270 77 263Z M113 246 Q127 250 141 247 L144 263 Q129 270 113 265Z',hi,INK,1.5);
      if(jog)s+=path('M80 249 Q94 253 107 249 L107 260 Q94 266 81 259Z M113 249 Q126 253 140 249 L140 259 Q127 266 113 260Z',lo,INK,1.5);
      if(tailor)s+=line('M88 220 Q98 225 104 221 M116 221 Q124 225 133 220 M94 240 L93 256 M126 240 L127 256',hi,1.25);
      s+=line('M82 216 Q110 224 138 216',tint(c,-24),1.2);
    }
    return s;
  }

  function dressLayer(r,id){
    const c=colorFor(r?.outfit||{},'dress',id),hi=tint(c,42),lo=tint(c,-34);let s='';
    s+=path('M80 159 Q110 150 140 159 L151 181 Q143 192 136 188 L157 254 Q110 269 63 254 L84 188 Q77 192 69 181Z','url(#cloth)',INK,3.3);
    if(/pinafore/.test(id)){
      s+=path('M86 159 L100 156 L103 189 L83 248 L68 252 L83 184Z M134 159 L120 156 L117 189 L137 248 L152 252 L137 184Z',lo,INK,1.9);
      s+=path('M96 157 Q110 151 124 157 L121 178 Q110 184 99 178Z',hi,INK,1.5);
      s+=path('M102 182 Q110 178 118 182 L120 211 Q110 216 100 211Z',lo,INK,1.3);
    }
    if(/shirt|collar/.test(id))s+=path('M94 157 L110 175 L126 157 L120 187 L110 194 L100 187Z','#fff7ed',INK,2)+line('M110 176 L110 215',lo,1.4);
    if(/floral|summer/.test(id)){
      [[85,210],[137,204],[101,238],[123,247],[110,222],[94,187],[132,225]].forEach(([x,y],i)=>{
        const col=i%2?'#f8e4df':'#f7dfe8';s+=path(`M${x} ${y} q-6 -8 -10 -2 q0 7 9 8 q-4 7 2 9 q7 -4 1 -13Z`,col,'none',0)+path(`M${x} ${y+3} q-5 6 -8 3`,'none','#92ad91',1.4);
      });
    }
    if(/party|satin|corset/.test(id)){
      s+=path('M88 161 Q110 175 132 161 L126 184 Q110 194 94 184Z',hi,'none',0)+line('M91 190 Q102 205 94 242 M129 190 Q118 205 126 242',hi,2.2);
    }
    if(/ribbon/.test(id))s+=path('M103 181 Q91 169 88 180 Q91 193 107 188 Q110 199 114 188 Q130 193 132 180 Q128 169 117 181 L110 187Z','#f4d0dc',INK,1.4);
    if(/knit/.test(id))for(let y=205;y<247;y+=10)s+=line(`M80 ${y} Q110 ${y+7} 140 ${y}`,hi,1.5);
    if(/corset/.test(id))s+=line('M94 186 L100 224 M126 186 L120 224 M110 187 L110 229',lo,1.6);
    s+=line('M68 247 Q110 260 152 247',hi,2.1)+line('M75 252 Q110 263 145 252',lo,1.05);
    return s;
  }

  function outerLayer(r,id){
    const c=colorFor(r?.outfit||{},'outer',id),hi=tint(c,42),lo=tint(c,-38);let s='';
    const sleeves='M78 160 C62 156 52 170 56 188 L69 200 L86 177Z M142 160 C158 156 168 170 164 188 L151 200 L134 177Z';
    const torso='M81 157 Q110 149 139 157 L150 216 Q110 228 70 216Z';
    s+=path(sleeves,'url(#cloth)',INK,3.4)+path(torso,'url(#cloth)',INK,3.4);
    if(/coat|trench/.test(id)){
      s+=path('M91 156 L110 177 L129 156 L145 216 L130 222 L110 191 L90 222 L75 216Z',hi,INK,2);
      s+=path('M94 159 L110 177 L100 194 L87 214 L75 215Z',lo,INK,1.7)+path('M126 159 L110 177 L120 194 L133 214 L145 215Z',hi,INK,1.7);
      s+=line('M82 216 Q110 225 138 216',lo,2)+line('M91 164 L110 179 L129 164',hi,1.4);
      s+=path('M105 192 Q110 188 115 192 L114 207 L106 207Z',lo,INK,1.1);
      if(/trench/.test(id))s+=path('M80 192 Q110 201 140 192 L139 201 Q110 211 81 201Z',hi,INK,1.6)+path('M107 194 Q110 190 113 194 L113 203 L107 203Z','#e8d4b2',INK,1);
    }else if(/varsity/.test(id)){
      s+=path('M93 156 L110 175 L127 156 L121 190 L110 199 L99 190Z','#fff5ed',INK,1.8);
      s+=line('M110 177 L110 219',lo,2.3)+line('M76 204 Q110 216 144 204',hi,2);
      s+=path('M81 181 Q91 177 99 182 L98 197 L81 197Z',hi,INK,1.3)+path('M121 182 Q130 177 139 181 L139 197 L122 197Z',lo,INK,1.3);
      s+=path('M121 164 Q134 155 140 166 L134 181 L122 179Z','#f6e8d4',INK,1.2);
    }else if(/blazer/.test(id)){
      s+=path('M91 157 L110 177 L129 157 L126 183 L110 199 L94 183Z','#fff7ef',INK,1.6);
      s+=path('M80 158 L101 178 L96 209 L75 216Z',hi,INK,1.7)+path('M140 158 L119 178 L124 209 L145 216Z',lo,INK,1.7);
      s+=line('M110 178 L110 221',lo,1.5)+path('M83 193 Q92 189 99 194 L98 204 L82 204Z','none',hi,1.3)+path('M121 194 Q129 189 138 193 L138 204 L122 204Z','none',hi,1.3);
      [201,211].forEach(y=>s+=path(`M108 ${y} Q110 ${y-2} 112 ${y} Q110 ${y+2} 108 ${y}Z`,'#e8d5b9',INK,.6));
    }else if(/denim/.test(id)){
      s+=path('M94 157 L110 174 L126 157 L119 191 L110 198 L101 191Z','#edf0f4',INK,1.7);
      s+=line('M82 164 L82 213 M138 164 L138 213',lo,1.4)+line('M77 206 Q110 219 143 206',hi,1.5);
      s+=path('M80 183 Q91 179 99 184 L98 198 L80 198Z',hi,lo,1.2)+path('M121 184 Q130 179 140 183 L140 198 L122 198Z',hi,lo,1.2);
    }else if(/puffer|fleece/.test(id)){
      s+=path('M82 160 Q110 150 138 160 L146 217 Q110 230 74 217Z','url(#cloth)',INK,3.6);
      [177,191,205].forEach(y=>s+=line(`M78 ${y} Q110 ${y+11} 142 ${y}`,hi,2.1));
      s+=line('M110 165 L110 220',lo,1.5)+path('M101 165 Q110 171 119 165',hi,INK,1.4);
    }else if(/hooded/.test(id)){
      s+=path('M88 160 C79 139 94 129 110 129 C126 129 141 139 132 160 L126 169 L94 169Z',lo,INK,3);
      s+=line('M100 161 Q95 178 99 190 M120 161 Q125 178 121 190',hi,2)+path('M89 191 Q110 183 131 191 L135 207 Q110 214 85 207Z',hi,INK,1.3);
    }else{
      s+=path('M94 157 L110 175 L126 157 L120 188 L110 196 L100 188Z',hi,INK,1.7);
      s+=line('M110 177 L110 221',lo,1.8)+line('M78 212 Q110 221 142 212',hi,1.7);
      if(/leather|jacket/.test(id))s+=line('M89 170 L99 190 M131 170 L121 190',lo,2.2)+path('M96 203 L124 203', 'none',hi,1.3);
      if(/cardigan/.test(id))s+=line('M94 165 L86 217 M126 165 L134 217',hi,1.3);
    }
    return s;
  }

  function shoesLayer(r,id){
    const c=colorFor(r?.outfit||{},'shoes',id),hi=tint(c,38),lo=tint(c,-42);let s='';
    s+=path('M83 250 Q95 255 106 250 L108 263 Q105 274 91 276 L72 273 Q70 267 76 259Z M114 250 Q125 255 137 250 L144 259 Q150 267 148 273 L129 276 Q115 274 112 263Z','#f6edf0',INK,2.5);
    if(/boots/.test(id)){
      s+=path('M77 252 Q92 258 107 252 L109 270 Q102 280 87 279 L69 275 Q69 266 77 252Z M113 252 Q128 258 143 252 L151 275 Q133 280 118 279 Q111 270 113 252Z','url(#shoe)',INK,3.3);
      s+=line('M74 265 Q91 270 108 265 M112 265 Q130 270 147 265',lo,2)+line('M86 256 L88 270 M98 258 L99 272 M121 258 L122 272 M134 256 L133 270',hi,1.4);
    }else if(/maryjane|heels|loaf|leather/.test(id)){
      s+=path('M76 260 Q92 265 108 258 L110 270 Q103 278 88 277 L70 273Z M112 258 Q128 265 144 260 L150 273 Q132 278 117 277 L110 270Z','url(#shoe)',INK,3.2);
      s+=line('M78 269 Q94 274 107 268 M113 268 Q127 274 142 269',lo,1.8);
      if(/maryjane/.test(id))s+=line('M80 260 Q93 267 105 260 M115 260 Q127 267 140 260',INK,2.2);
      else s+=line('M86 263 Q94 268 102 263 M118 263 Q127 268 135 263',hi,1.5);
    }else if(/sandal/.test(id)){
      s+=path('M75 261 Q93 257 108 262 L111 274 Q91 279 71 274Z M112 262 Q127 257 145 261 L149 274 Q129 279 109 274Z','#d8c3b7',INK,2.8);
      s+=line('M79 258 Q95 270 104 260 M80 266 Q94 275 106 266 M116 260 Q128 270 141 258 M114 266 Q127 275 140 266',c,3);
    }else{
      s+=path('M74 259 Q92 266 108 258 L111 272 Q103 279 87 277 L69 273Z M112 258 Q128 266 145 259 L151 273 Q133 279 117 277 L110 272Z','url(#shoe)',INK,3.1);
      s+=path('M70 269 Q89 276 110 269 L110 276 Q89 282 69 275Z M110 269 Q131 276 151 269 L151 275 Q131 282 110 276Z',lo,INK,1.3);
      s+=line('M83 260 L101 269 M88 257 L105 266 M119 266 L137 257 M116 269 L134 260','#fffdf9',2);
      if(/canvas/.test(id))s+=line('M72 271 Q91 278 108 270 M113 270 Q130 278 149 271','#fff',1.2);
      if(/platform/.test(id))s+=line('M70 269 Q90 276 110 268 M111 268 Q131 276 150 269',lo,3.2);
    }
    s+=line('M74 274 Q91 280 109 274 M112 274 Q131 280 149 274',tint(c,-46),1.05);
    return s;
  }

  function accessoryLayer(r,id){
    const c=colorFor(r?.outfit||{},'accessory',id),hi=tint(c,34);let s='';
    if(id==='acc-star')s+=path('M158 30 L164 39 L174 40 L167 48 L169 59 L158 54 L149 60 L151 49 L144 42 L155 40Z','#f2d27e',INK,1.9)+path('M158 37 L161 43 L166 44 L161 48 L161 53 L157 49 L152 49 L155 45Z','#fff3c5','none',0);
    if(id==='acc-ribbon')s+=path('M54 26 C38 11 24 24 37 39 C45 46 53 39 62 34 C72 43 87 43 91 31 C92 17 73 13 63 27 L62 36Z',c,INK,2.7)+path('M58 27 Q66 23 69 31 Q66 42 59 37Z',hi,INK,1.2);
    if(id==='acc-flower')s+=path('M57 23 C47 7 35 19 48 31 C31 38 43 50 57 40 C58 56 75 52 70 37 C87 31 77 16 64 27 C63 12 51 11 57 23Z',c,INK,2.1)+path('M55 29 Q63 24 68 31 Q67 39 59 39 Q51 36 55 29Z','#f4d895',INK,1.1);
    if(id==='acc-hat'||id==='acc-beret')s+=path('M55 37 C60 12 88 2 114 9 C135 14 149 27 145 43 C120 52 79 50 55 43Z',c,INK,3)+line('M59 40 Q105 51 142 39',hi,2.2);
    if(id==='acc-glasses')s+=path('M64 91 Q70 84 88 87 Q96 89 95 102 Q94 115 79 116 Q64 115 63 103Z M125 87 Q143 84 156 91 L157 103 Q156 115 141 116 Q126 115 125 102Z','none',c,2.5)+line('M95 96 Q110 92 125 96',c,2.2);
    if(id==='acc-necklace')s+=line('M88 164 Q89 184 110 188 Q131 184 132 164',c,2.4)+path('M110 185 Q101 194 110 201 Q119 194 110 185Z',hi,INK,1.2);
    if(id==='acc-scarf')s+=path('M91 159 Q110 171 129 159 L126 181 Q110 190 94 181Z',c,INK,2.5)+path('M119 178 Q132 182 130 197 L121 215 L112 211 L119 190Z',hi,INK,2);
    if(id==='acc-earrings')s+=path('M44 100 Q36 108 44 118 Q52 111 48 101Z M176 100 Q184 108 176 118 Q168 111 172 101Z',c,INK,1.7);
    if(id==='acc-bowtie')s+=path('M102 174 Q86 159 82 174 Q86 188 106 182 Q110 194 114 182 Q134 188 138 174 Q134 159 118 174 L110 180Z',c,INK,1.9);
    if(id==='acc-bag'||id==='acc-purse')s+=line('M151 165 Q178 144 184 166',tint(c,-25),2.7)+path('M157 167 Q174 160 185 173 L182 218 Q168 224 154 217Z',c,INK,2.8)+path('M164 180 Q171 174 178 180 L177 189 L164 189Z',hi,INK,1.1);
    if(id==='acc-backpack')s+=path('M66 162 Q55 171 59 196 L67 214 L83 209 L81 173Z M154 162 Q165 171 161 196 L153 214 L137 209 L139 173Z',tint(c,-25),INK,2.2)+path('M77 164 Q110 152 143 164 L145 210 Q110 222 75 210Z',c,INK,3)+path('M91 184 Q110 178 129 184 L128 201 Q110 208 92 201Z',tint(c,-20),INK,1.5)+line('M99 188 Q110 184 121 188',hi,1.3);
    if(id==='acc-watch')s+=path('M146 190 Q152 186 156 190 L156 204 Q151 209 146 204Z',c,INK,1.3)+path('M147 192 Q152 190 155 193 L154 201 L148 201Z',hi,'none',0);
    if(!s&&id) return '';
    return s;
  }

  function makeFrame(r){
    const o=r?.outfit||{},layers=[];
    layers.push(image('sc-avatar-hair-back',hairBack(r),r,'hair',o.hair||'hair-wave'));
    layers.push(image('sc-avatar-body',bodyLayer(r),r,'skin','body'));
    if(o.isSleeping&&o.sleepwear){
      const sid=String(o.sleepwear);
      if(/nightgown|robe|floral/.test(sid))layers.push(image('sc-avatar-dress',dressLayer(r,sid.includes('floral')?'dress-floral':'dress-simple'),r,'dress','dress-simple'));
      else {layers.push(image('sc-avatar-bottom',bottomLayer(r,'bottom-shorts'),r,'bottom','bottom-shorts'));layers.push(image('sc-avatar-top',topLayer(r,sid==='sleep-cloud'?'top-hoodie':'top-tee'),r,'top','top-tee'));}
    }else{
      const mode=o.lowerWearMode||(/^dress-/.test(String(o.dress||''))?'dress':'bottom');
      if(mode==='dress'&&o.dress)layers.push(image('sc-avatar-dress',dressLayer(r,o.dress),r,'dress',o.dress));
      else {if(o.bottom)layers.push(image('sc-avatar-bottom',bottomLayer(r,o.bottom),r,'bottom',o.bottom));if(o.top)layers.push(image('sc-avatar-top',topLayer(r,o.top),r,'top',o.top));}
      if(o.outer&&o.outer!=='outer-none')layers.push(image('sc-avatar-outer',outerLayer(r,o.outer),r,'outer',o.outer));
    }
    if(o.shoes)layers.push(image('sc-avatar-shoes',shoesLayer(r,o.shoes),r,'shoes',o.shoes));
    layers.push(image('sc-avatar-face',faceLayer(r),r,'skin','face'));
    layers.push(image('sc-avatar-hair-front',hairFront(r),r,'hair',o.hair||'hair-wave'));
    const accessories=[...(Array.isArray(o.accessoryLayers)?o.accessoryLayers:[]),...(o.accessory&&o.accessory!=='acc-none'?[o.accessory]:[])];
    [...new Set(accessories)].forEach(id=>{const art=accessoryLayer(r,id);if(art)layers.push(image('sc-avatar-accessory',art,r,'accessory',id));});
    const stage=ageStage(r?.age),scaleY=clamp(Number(o.bodyHeight)||1,.9,1.12)*(stage==='child'?.94:stage==='teen'?.98:1);
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${bodyArchetype(r)}" role="img" aria-label="${esc(r?.name||'SPACE CITY 居民')}" style="--sc-doll-tilt:0deg;--sc-body-scale-y:${scaleY}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){const action=String(r?.motion?.action||r?.pose||'idle'),safeAction=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';return `<span class="sc-character-animated sc-motion-${safeAction}">${makeFrame(r,frame)}</span>`;}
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
  function defaultColor(slot,item){return colorFor({},slot,item);}
  function diagnostics(r){return {format:'original-layered-vector-chibi',usesCharacterPng:false,usesCanvasPng:false,usesGeometricAssembly:false,usesPixelRendering:false,version:VERSION,bodyArchetype:bodyArchetype(r),ageStage:ageStage(r?.age),gender:male(r)?'male':'female',layers:['hair-back','body','bottom/dress','top','outer','shoes','face','hair-front','accessory']};}
  window.LRSpaceCityAvatarArt={version:VERSION,render,renderFrame:r=>makeFrame(r),thumbnail,defaultColor,clearCache(){},ageStage,bodyArchetype,diagnostics};
})();
