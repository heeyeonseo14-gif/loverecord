/* LOVE RECORD SPACE CITY · Character Creator V6
 * Demographic body bases + pixel-custom face + transparent raster wardrobe assets.
 * SVG is retained only for legacy hair silhouettes; clothing, shoes and accessories
 * are loaded from independent PNG art layers, never drawn as runtime geometric clothing.
 */
(()=>{
  'use strict';
  if(window.LRSpaceCityAvatarArt?.version===6)return;
  const cache=new Map();
  const GARMENT_DIR='./assets/space-city/characters/garments/';
  const BODY_DIR='./assets/space-city/characters/bodies/';
  const BOTTOM_DIR='./assets/space-city/characters/bottoms/';
  const SHOE_DIR='./assets/space-city/characters/shoes/';
  const ACCESSORY_DIR='./assets/space-city/characters/accessories/';
  const faceCache=new Map();
  const RASTER_TOP={
    'top-tee':'top-crop-knit.png','top-shirt':'top-sailor.png','top-knit':'top-lace-knit.png','top-hoodie':'top-dark-knit.png',
    'top-cardigan':'top-bow-cardigan.png','top-sweater':'top-frill-blouse.png','top-blouse':'top-bow-blouse.png','top-turtleneck':'top-vest-lace.png',
    'top-offshoulder':'top-offshoulder.png','top-sailor':'top-sailor.png','top-polo':'top-collar-blouse.png','top-vest':'top-argyle-vest.png',
    'top-camisole':'top-bardot.png','top-bardot':'top-offshoulder-dark.png','top-frill-blouse':'top-frill-blouse.png','top-vest-lace':'top-vest-lace.png','top-bow-cardigan':'top-bow-cardigan.png','top-puff-blouse':'top-puff-blouse.png','top-lace-knit':'top-lace-knit.png','top-collar-blouse':'top-collar-blouse.png','top-ribbon-blouse':'top-ribbon-blouse.png','top-bow-blouse':'top-bow-blouse.png','top-lace':'top-lace-shirt.png','top-crop':'top-crop-knit.png','top-sports':'top-dark-knit.png',
    'top-sweatshirt':'top-dark-knit.png','top-denim':'top-vest-lace.png'
  };
  const DRESS_PARTS={
    'dress-simple':['top-bow-blouse','bottom-skirt'],'dress-knit':['top-lace-knit','bottom-long-skirt'],
    'dress-shirt':['top-sailor','bottom-pleated'],'dress-floral':['top-frill-blouse','bottom-skirt'],
    'dress-summer':['top-bardot','bottom-long-skirt'],'dress-pinafore':['top-vest-lace','bottom-skirt'],
    'dress-party':['top-bow-cardigan','bottom-pleated'],'dress-long':['top-collar-blouse','bottom-long-skirt'],
    'dress-satin':['top-bardot','bottom-long-skirt'],'dress-collar':['top-puff-blouse','bottom-skirt'],
    'dress-knitmaxi':['top-lace-knit','bottom-long-skirt'],'dress-ribbon':['top-ribbon-blouse','bottom-pleated']
  };
  const RASTER_OUTER={
    'outer-jacket':'outer-blazer-vest.png','outer-coat':'outer-knit-coat.png','outer-cardigan':'outer-knit-coat.png',
    'outer-denim':'outer-blazer-vest.png','outer-puffer':'top-dark-knit.png','outer-blazer':'outer-blazer-vest.png',
    'outer-hooded':'top-dark-knit.png','outer-varsity':'top-argyle-vest.png','outer-trench':'outer-knit-coat.png','outer-fleece':'top-lace-knit.png'
  };
  const garmentAsset=(slot,id)=>{const file=(slot==='top'?RASTER_TOP[id]:slot==='outer'?RASTER_OUTER[id]:null);return file?GARMENT_DIR+file:''};
  const safeColor=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):fallback;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shade=(hex,amount)=>{
    const n=parseInt(hex.slice(1),16),c=[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,v+amount)));
    return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
  };
  const svgData=(key,inner,extra='')=>{
    if(cache.has(key))return cache.get(key);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="1080" viewBox="0 0 420 1080" shape-rendering="crispEdges"><defs>
      <linearGradient id="fabric" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${extra.light||'#fff5f4'}"/><stop offset=".42" stop-color="${extra.base||'#c7a5ca'}"/><stop offset="1" stop-color="${extra.dark||'#765d83'}"/></linearGradient>
      <linearGradient id="fabricSoft" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${extra.light||'#fff5f4'}"/><stop offset=".58" stop-color="${extra.base||'#c7a5ca'}"/><stop offset="1" stop-color="${extra.dark||'#765d83'}"/></linearGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff2cf"/><stop offset=".45" stop-color="#c59b61"/><stop offset="1" stop-color="#75533a"/></linearGradient>
      <pattern id="thread" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M1 1 Q5 4 2 10 M7 1 Q11 5 8 11" fill="none" stroke="${extra.thread||'#fff9ef'}" stroke-opacity=".56" stroke-width="1.8"/><path d="M4 0 L5 12" stroke="${extra.dark||'#765d83'}" stroke-opacity=".18" stroke-width="1"/></pattern>
      <filter id="softShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
      </defs>${inner}</svg>`;
    const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    if(cache.size>500)cache.delete(cache.keys().next().value);
    cache.set(key,uri);return uri;
  };
  const img=(klass,src,alt='',style='')=>`<img class="${klass}" src="${src}" alt="${esc(alt)}" ${style?`style="${style}"`:''} draggable="false" decoding="async">`;
  const tintStyle=hex=>{
    const color=safeColor(hex,'#c4a4d3');
    const n=parseInt(color.slice(1),16),r=((n>>16)&255)/255,g=((n>>8)&255)/255,b=(n&255)/255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    let h=0;if(d){if(max===r)h=60*(((g-b)/d)%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}if(h<0)h+=360;
    const delta=((h-282+540)%360)-180;
    return `filter:hue-rotate(${Math.round(delta)}deg) saturate(1.08)`;
  };
  const skinIndex=o=>{
    const hex=safeColor(o.skin,'#edc5a8').toLowerCase();
    const tones=['#f9dfc8','#edc5a8','#d9a782','#bd8968','#91634d','#704b3d'];
    let best=1,dist=Infinity;
    tones.forEach((c,i)=>{const a=parseInt(c.slice(1),16),b=parseInt(hex.slice(1),16);const d=Math.pow(((a>>16)&255)-((b>>16)&255),2)+Math.pow(((a>>8)&255)-((b>>8)&255),2)+Math.pow((a&255)-(b&255),2);if(d<dist){dist=d;best=i}});
    return best;
  };
  const ageStage=age=>{const n=Number(age)||24;return n<=12?'child':n<=19?'teen':n<=34?'young':n<60?'adult':'elder'};
  function bodyArchetype(r){
    const age=ageStage(r?.age);
    const g=String(r?.gender||'').trim();
    const male=/男/.test(g)||/^(male|man|boy|masculine|m)$/i.test(g)||(!g&&r?.outfit?.bodyShape==='masculine');
    if(age==='elder')return male?'elder-male':'elder-female';
    return age+'-'+(male?'male':'female');
  }
  function faceArt(r){
    const o=r?.outfit||{};
    const key=[r?.expression||'neutral',o.faceShape||'oval',o.eyeShape||'almond',o.browShape||'soft',o.eyeColor||'#51404d',o.eyeSize||1,o.eyeSpacing||1,o.noseStyle||'soft',o.mouthStyle||'natural',ageStage(r?.age)].join('|');
    if(faceCache.has(key))return faceCache.get(key);
    const c=document.createElement('canvas');c.width=140;c.height=360;
    const ctx=c.getContext('2d');if(!ctx)return '';
    ctx.imageSmoothingEnabled=false;
    const px=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))};
    const eye=safeColor(o.eyeColor,'#51404d'),outline='#594653',white='#fff0e8',iris=safeColor(o.eyeColor,'#51404d'),shine='#fffdf8',blush='#e9a1a4';
    const expr=String(r?.expression||'neutral');
    const stage=ageStage(r?.age);
    const scale=Number(o.eyeSize)||1,spacing=Number(o.eyeSpacing)||1;
    const cx=70, yEye=31, dx=12*spacing;
    const ageEye=stage==='child'?1.12:stage==='teen'?1.05:stage==='elder'?.96:1;
    const eyeW=expr==='surprised'?9:Math.max(5,Math.round(7*scale*ageEye));
    const eyeH=expr==='sleepy'?2:Math.max(2,Math.round((o.eyeShape==='round'?5:o.eyeShape==='narrow'?2.5:3.5)*scale*ageEye));
    const closed=['happy','laugh','sleepy'].includes(expr);
    const wink=expr==='wink';
    const sad=['sad','cry'].includes(expr), angry=expr==='angry';
    // Eyebrows are separate pixel clusters, so the chosen brow style remains recognizable across expressions.
    const browY=25;
    for(const side of [-1,1]){
      const ex=cx+side*dx;
      if(o.browShape==='straight'){
        px(ex-eyeW/2,browY,eyeW,1.6,outline);
      }else if(o.browShape==='arched'){
        px(ex-eyeW/2+1,browY+1,2,1,outline);px(ex-1,browY-1,3,1,outline);px(ex+eyeW/2-2,browY+1,2,1,outline);
      }else{
        px(ex-eyeW/2,browY+1,2,1,outline);px(ex-1,browY,3,1,outline);px(ex+eyeW/2-2,browY+1,2,1,outline);
      }
      if(angry){px(ex-eyeW/2,browY,3,2,outline);px(ex+eyeW/2-2,browY+1,2,1,outline)}
      if(sad){px(ex-eyeW/2,browY+1,2,1,outline);px(ex+eyeW/2-3,browY-1,3,1,outline)}
      const isWink=wink&&side===1;
      if(closed||isWink){
        px(ex-eyeW/2,yEye+1,eyeW,1.5,outline);px(ex-eyeW/2+2,yEye-1,2,1,outline);
      }else{
        const h=expr==='surprised'?6:eyeH;
        px(ex-eyeW/2,yEye,eyeW,h,white);
        px(ex-eyeW/2+1,yEye+1,Math.max(2,eyeW-2),Math.max(2,h-1),iris);
        px(ex-1,yEye+1,2,Math.max(2,h-1),outline);
        px(ex-1,yEye,2,2,shine);
        if(o.eyeShape==='down')px(ex-eyeW/2,yEye+h-1,2,1,outline);
        else px(ex+eyeW/2-2,yEye+h-1,2,1,outline);
        px(ex-eyeW/2-1,yEye,1,1,outline);px(ex+eyeW/2,yEye,1,1,outline);
      }
      if(stage==='elder'){
        px(ex-eyeW/2-1,yEye+eyeH+3,3,1,'#b98f84');
        px(ex+eyeW/2-2,yEye+eyeH+4,3,1,'#b98f84');
      }
    }
    // Nose: small highlights/shadows, not a generic emoji mark.
    const nose=o.noseStyle||'soft';
    if(nose==='straight'){px(69,37,2,4,'#c98f83');px(70,40,2,1,'#f8d5c7')}
    else if(nose==='tiny'){px(69,39,2,1,'#ca998d')}
    else {px(69,38,2,2,'#c99589');px(70,40,2,1,'#f6d7ca')}
    // Expression-specific mouth pixel clusters; the same face identity is preserved.
    const mouthY=48;
    if(expr==='surprised'){
      px(67,mouthY-2,6,2,outline);px(66,mouthY,2,4,outline);px(72,mouthY,2,4,outline);px(68,mouthY+1,3,2,'#a85f67');
    }else if(expr==='laugh'){
      px(65,mouthY-1,10,2,outline);px(66,mouthY+1,8,4,'#a95e68');px(68,mouthY+2,4,1,'#fff0e8');
    }else if(sad){
      px(66,mouthY+1,2,1,outline);px(68,mouthY,4,1,outline);px(72,mouthY+1,2,1,outline);
    }else if(expr==='angry'){
      px(66,mouthY,8,2,outline);px(68,mouthY+2,4,1,'#9b5a64');
    }else if(expr==='shy'){
      px(67,mouthY,6,1,outline);px(69,mouthY+1,2,1,'#c47f82');
    }else{
      const lipWidth=o.mouthStyle==='full'?10:8;
      px(70-lipWidth/2,mouthY,lipWidth,1.5,outline);px(68,mouthY+1,4,1,o.mouthStyle==='soft'?'#d9a0a0':'#d28e8e');
      if(o.mouthStyle==='full'){px(68,mouthY+2,4,1,'#bd7785');px(69,mouthY,2,1,'#fff0e8')}
    }
    // Soft blush, with the amount tied to expression.
    if(['shy','happy','laugh','cry'].includes(expr)){
      px(48,39,7,2,blush);px(85,39,7,2,blush);
      if(expr==='shy'||expr==='laugh'){px(50,41,4,1,'#e6a0a7');px(86,41,4,1,'#e6a0a7')}
    }
    if(expr==='cry'){
      px(54,36,2,5,'#91bdd8');px(86,36,2,5,'#91bdd8');px(54,41,3,3,'#b7dced');px(85,41,3,3,'#b7dced');
    }
    if(stage==='elder'){
      px(54,20,4,1,'#b98f84');px(82,20,4,1,'#b98f84');px(60,52,2,1,'#b98f84');px(78,52,2,1,'#b98f84');
    }
    if(o.faceShape==='round'){
      px(47,43,3,2,'#e6b5a4');px(90,43,3,2,'#e6b5a4');
    }else if(o.faceShape==='soft-square'){
      px(51,50,2,2,'#d7a496');px(87,50,2,2,'#d7a496');
    }
    const uri=c.toDataURL('image/png');if(faceCache.size>180)faceCache.delete(faceCache.keys().next().value);faceCache.set(key,uri);return uri;
  }
  function hairSvg(id,color,phase='both'){
    const h=safeColor(color,'#493d4c'),dark=shade(h,-38),light=shade(h,32),mid=shade(h,12),type=String(id||'hair-wave').replace(/^hair-/,'');
    const long=['long','wave','curl','tie','ponytail','highponytail','lowponytail','twin','halfup','braid','frenchbraid','wolf','mullet','hime','fishtail','longcurl','messy','lowbun'].includes(type);
    let back='';
    if(phase!=='front'){
      if(long){
        back=`<path d="M111 153 C82 101 95 41 158 21 C221 0 291 31 302 91 C310 135 295 171 315 226 C328 265 318 333 299 383 C289 405 269 414 259 394 C276 344 270 300 255 262 C238 218 235 177 237 145 C212 164 178 164 154 144 C148 193 151 257 132 308 C124 332 125 373 139 400 C114 413 91 398 85 369 C75 315 89 257 103 210Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M115 164 C101 103 126 47 177 29 C142 89 148 136 158 175 C151 248 128 316 115 362 C103 335 108 256 115 164Z" fill="${h}"/><path d="M270 70 C305 127 276 203 289 262 C301 314 294 359 277 386 C277 326 256 277 252 224 C245 165 251 112 270 70Z" fill="${mid}"/><path d="M139 70 C166 37 207 25 239 42 M129 103 C141 81 153 69 168 60 M277 121 C286 162 281 190 286 215 M105 194 Q92 267 116 345 M125 187 Q111 271 132 347 M289 191 Q309 267 286 352 M272 186 Q288 265 270 343" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" opacity=".82"/>`;
      }else{
        back=`<path d="M111 144 C92 91 103 38 153 19 C211 -3 281 22 300 75 C312 111 299 160 288 185 C274 163 264 150 247 143 C218 159 168 157 145 139 C133 151 126 169 118 187Z" fill="${dark}" stroke="#493d4c" stroke-width="7" stroke-linejoin="round"/><path d="M125 75 C148 25 218 17 260 44 C281 59 287 82 286 105 C257 80 225 73 198 78 C171 83 151 91 125 108Z" fill="${h}"/><path d="M132 57 C163 25 219 25 254 47 M123 129 Q112 169 128 197 M142 118 Q128 163 142 188 M279 119 Q298 154 286 193" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      }
      let style='';
      if(type==='bob'||type==='short'||type==='pixie'||type==='sidepart'||type==='shortlayer'){
        style=`<path d="M111 109 C91 144 105 195 126 221 L145 198 L141 140 C165 115 238 113 266 142 L265 202 L289 224 C310 177 314 127 291 86 C265 40 155 34 111 109Z" fill="${h}" stroke="#493d4c" stroke-width="6" stroke-linejoin="round"/><path d="M132 119 C151 86 170 73 195 70 M244 76 C267 83 279 99 285 116" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='tie'||type==='ponytail'||type==='highponytail'||type==='lowponytail'){
        const y=type==='highponytail'?20:type==='lowponytail'?132:72;
        style=`<path d="M270 ${y+7} C320 ${y-20} 348 ${y+12} 345 ${y+68} C341 ${y+118} 319 ${y+166} 295 ${y+190} C298 ${y+131} 288 ${y+91} 271 ${y+46}Z" fill="${dark}" stroke="#493d4c" stroke-width="6"/><path d="M286 ${y+20} C319 ${y+30} 328 ${y+68} 315 ${y+106}" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='twin'){
        style=`<path d="M120 83 C81 50 61 102 75 165 C85 208 112 223 136 194 L145 128Z M278 83 C317 50 339 102 325 165 C315 208 288 223 264 194 L255 128Z" fill="${dark}" stroke="#493d4c" stroke-width="6"/><path d="M82 130 Q102 160 111 190 M326 130 Q306 160 297 190" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      }else if(type==='bun'||type==='highbun'||type==='lowbun'||type==='halfup'){
        style=`<path d="M163 32 C151 -3 175 -17 207 -12 C245 -7 252 31 230 52 C210 70 174 58 163 32Z" fill="${h}" stroke="#493d4c" stroke-width="6"/><path d="M178 22 Q203 -2 227 20" fill="none" stroke="${light}" stroke-width="8" stroke-linecap="round"/>`;
      }else if(type==='hime'){
        style=`<path d="M119 118 Q93 163 112 254 L147 272 L151 145Z M270 117 Q307 168 291 254 L256 272 L251 145Z" fill="${h}" stroke="#493d4c" stroke-width="6"/>`;
      }else if(type==='braid'||type==='frenchbraid'||type==='fishtail'){
        style=`<path d="M112 152 C95 205 117 258 143 289 C166 261 157 216 143 184Z M278 152 C303 208 281 258 257 289 C233 261 244 216 257 184Z" fill="${dark}" stroke="#493d4c" stroke-width="5"/><path d="M124 183 Q151 194 136 218 Q119 239 145 250 M268 183 Q241 194 256 218 Q273 239 247 250" fill="none" stroke="${light}" stroke-width="9" stroke-linecap="round"/>`;
      }
      back+=style;
    }
    let front='';
    if(phase!=='back'){
      // A crown and fringe that stop above the eyes, leaving the entire face readable.
      front=`<path d="M111 84 C100 48 129 18 176 13 C229 4 286 29 302 73 C309 84 304 92 292 99 C270 84 254 78 236 85 C224 75 212 68 201 68 C185 76 169 85 151 95 C137 86 124 82 111 84Z" fill="${h}" stroke="#493d4c" stroke-width="6" stroke-linejoin="round"/><path d="M145 84 Q163 65 185 70 Q201 72 211 83 Q226 68 245 75 Q262 79 277 91 Q259 89 246 97 Q229 85 214 97 Q198 85 181 98 Q163 86 145 94Z" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/><path d="M127 88 C144 52 171 35 199 35 M213 34 C246 37 269 54 285 82 M150 77 Q172 55 194 56 M226 57 Q250 54 270 71 M164 82 Q182 73 195 80 M226 78 Q240 72 254 84 M188 91 Q201 81 212 88 M232 88 Q245 85 256 94" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round"/>`;
      if(type==='curtain'||type==='middle')front+=`<path d="M181 68 Q169 80 158 93 M236 67 Q250 80 263 93" fill="none" stroke="${h}" stroke-width="17" stroke-linecap="round"/><path d="M181 71 Q172 83 162 91 M236 71 Q247 83 259 91" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>`;
      else if(type==='sidepart')front+=`<path d="M122 90 Q151 38 196 36 Q168 64 158 109 M205 39 Q256 37 286 83 Q260 70 236 96" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
      else front+=`<path d="M126 88 Q143 70 162 73 Q153 92 148 105 M251 74 Q274 76 289 93 Q274 96 264 108" fill="${h}" stroke="#493d4c" stroke-width="4" stroke-linejoin="round"/>`;
    }
    return svgData('hair:'+phase+':'+id+':'+h,back+front,{base:h,light,dark});
  }
  function makeFrame(r,frame=0){
    const o={...(r?.outfit||{})};
    const action=r?.motion?.action||r?.pose||'idle';
    const hairBack=hairSvg(o.hair,o.hairColor,'back');
    const hairFront=hairSvg(o.hair,o.hairColor,'front');
    const skin=skinIndex(o);
    const archetype=bodyArchetype(r);
    const base=BODY_DIR+archetype+'-skin-'+skin+'.png';
    const layers=[];
    layers.push(img('sc-avatar-layer sc-avatar-hair-back',hairBack,'发型后层'));
    layers.push(img('sc-avatar-layer sc-avatar-body',base,r?.name||'SPACE CITY 居民'));
    const face=faceArt(r);if(face)layers.push(img('sc-avatar-layer sc-avatar-face',face,'自定义五官与当前表情','transform:scale(1,1);transform-origin:50% 0'));
    if(o.isSleeping&&o.sleepwear){
      const sleepId=String(o.sleepwear);
      const bottomId=/nightgown|robe|cloud|floral/.test(sleepId)?'bottom-long-skirt':'bottom-jogger';
      layers.push(img('sc-avatar-layer sc-avatar-bottom',BOTTOM_DIR+bottomId+'.png','睡衣下装',tintStyle(o.bottomColor||o.topColor)));
      const sleepTop=garmentAsset('top','top-knit');
      if(sleepTop)layers.push(img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',sleepTop,'睡衣上装',tintStyle(o.topColor)));
    }else{
      const lowerMode=o.lowerWearMode||(/^(dress-)/.test(String(o.dress||''))?'dress':'bottom');
      if(lowerMode==='dress'&&/^dress-/.test(String(o.dress||''))){
        const parts=DRESS_PARTS[o.dress]||DRESS_PARTS['dress-simple'];
        const bottomId=parts[1]||'bottom-skirt';
        layers.push(img('sc-avatar-layer sc-avatar-bottom',BOTTOM_DIR+bottomId+'.png','连衣裙裙摆',tintStyle(o.bottomColor||o.topColor)));
        const bodice=garmentAsset('top',parts[0]);
        if(bodice)layers.push(img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',bodice,'连衣裙上身',tintStyle(o.topColor)));
      }else{
        if(o.bottom)layers.push(img('sc-avatar-layer sc-avatar-bottom',BOTTOM_DIR+o.bottom+'.png','下装',tintStyle(o.bottomColor)));
        if(o.top){const asset=garmentAsset('top',o.top);if(asset)layers.push(img('sc-avatar-layer sc-avatar-top sc-avatar-raster-garment',asset,'像素素材上衣',tintStyle(o.topColor)));}
      }
      if(o.outer&&o.outer!=='outer-none'){const asset=garmentAsset('outer',o.outer);if(asset)layers.push(img('sc-avatar-layer sc-avatar-outer sc-avatar-raster-garment',asset,'外套',tintStyle(o.outerColor)));}
    }
    if(o.shoes){const shoe=SHOE_DIR+o.shoes+'.png';layers.push(img('sc-avatar-layer sc-avatar-shoes',shoe,'鞋子',tintStyle(o.shoeColor)));}
    // Hair fringe sits above the brows but below glasses and other face accessories.
    layers.push(img('sc-avatar-layer sc-avatar-hair-front',hairFront,'发型前层'));
    const accessories=Array.isArray(o.accessoryLayers)&&o.accessoryLayers.length?o.accessoryLayers:[o.accessory];
    accessories.filter(x=>x&&x!=='acc-none').forEach(item=>{
      const src=ACCESSORY_DIR+item+'.png';
      layers.push(img('sc-avatar-layer sc-avatar-accessory sc-avatar-accessory-'+String(item).replace(/[^a-z0-9-]/gi,''),src,item,tintStyle(o.accessoryColor)));
    });
    const tilt=(action==='walk'||action==='run')?(frame%2===0?'-0.5deg':'0.5deg'):'0deg';
    const alt=esc(r?.name||'SPACE CITY 居民');
    const small=archetype.startsWith('child-'),teen=archetype.startsWith('teen-'),male=archetype.endsWith('-male'),elder=archetype.startsWith('elder-');
    const clothX=small?.76:teen?.91:male?1.12:elder?1.04:1;
    const clothY=small?.88:teen?.95:1;
    const shape=String(o.bodyShape||'balanced');
    const shapeScale=shape==='feminine'?1.025:shape==='masculine'?1.055:shape==='slim'?.94:shape==='full'?1.08:1;
    const bodyX=Math.max(.82,Math.min(1.18,(Number(o.bodyWidth)||1)*shapeScale));
    const bodyY=Math.max(.9,Math.min(1.1,Number(o.bodyHeight)||1));
    return `<span class="sc-character-art sc-character-facing-${esc(r?.motion?.facing||'down')} sc-body-${archetype}" role="img" aria-label="${alt}" style="--sc-doll-tilt:${tilt};--sc-body-scale:${bodyX};--sc-body-scale-y:${bodyY};--sc-clothes-scale-x:${clothX};--sc-clothes-scale-y:${clothY}">${layers.join('')}</span>`;
  }
  function render(r,frame=0){
    const action=String(r?.motion?.action||r?.pose||'idle');
    const safeAction=/^(idle|walk|run|wave|hug|sit|read|dance|sleep|work|eat|talk|shop)$/.test(action)?action:'idle';
    return `<span class="sc-pixel-animated sc-motion-${safeAction}">${makeFrame(r,frame)}</span>`;
  }
  function thumbnail(r,slot,item,color){
    const copy=JSON.parse(JSON.stringify(r||{}));copy.outfit={...(copy.outfit||{})};
    const colorKey={hair:'hairColor',top:'topColor',bottom:'bottomColor',dress:'topColor',outer:'outerColor',shoes:'shoeColor',accessory:'accessoryColor',sleep:'topColor'}[slot];
    if(colorKey&&color)copy.outfit[colorKey]=color;
    if(slot==='sleep'){
      copy.outfit={...(copy.wardrobe?.sleepOutfit||copy.outfit),isSleeping:true};copy.outfit.sleepwear=item;
    }else if(slot==='dress'){
      copy.outfit.dress=item;copy.outfit.top='';copy.outfit.lowerWearMode='dress';
    }else if(slot==='top'){
      copy.outfit.top=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';
    }else if(slot==='bottom'){
      copy.outfit.bottom=item;copy.outfit.dress='';copy.outfit.lowerWearMode='bottom';
    }else if(slot==='accessory'){
      copy.outfit.accessoryLayers=item==='acc-none'?[]:[...new Set([...(copy.outfit.accessoryLayers||[]),item])];copy.outfit.accessory='acc-none';
    }else copy.outfit[slot]=item;
    copy.motion={...(copy.motion||{}),action:'idle',facing:'down'};copy.pose='idle';
    return `<span class="sc-cloth-model-preview">${render(copy,0)}</span>`;
  }
  window.LRSpaceCityAvatarArt={version:6,render,renderFrame:(r,f=0)=>makeFrame(r,f),thumbnail,clearCache:()=>{cache.clear();faceCache.clear()},ageStage,bodyArchetype};
})();
